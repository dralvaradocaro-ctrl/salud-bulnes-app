import { PACIENTE_SOLO_UBICACION } from '@/lib/featureFlags';
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calculator, AlertCircle, CheckCircle2, Info, CircleHelp, ChevronLeft } from 'lucide-react';
import { ayudaImc, referenciaImc } from '@/lib/nrsImc';
import { nrsWeightScore, nrsBmiScore, nrsFormalTotal, retainHigherNutrition } from '@/lib/nrsFormal';
import CalculatorWrapper from '../calculator/CalculatorWrapper';
import HospitalLocationIndexDialog from '@/components/hospitalizados/HospitalLocationIndexDialog';
import { nrsEvaluation, savePendingClinicalResult } from '@/lib/hospitalNrsRegistry';

// Justificaciones de muy alto riesgo por indicación médica (protocolo local HCSFB).
// Si el clínico marca al menos una, el paciente se categoriza como muy alto riesgo
// con plazo 24–48 h y el resto del NRS-2002 deja de aplicar.
const MEDICAL_HIGH_RISK_REASONS = [
  'Cirugía mayor reciente o programada (cabeza/cuello, esofágica, gástrica, pancreática, hepatobiliar)',
  'Politraumatizado o quemado grave (>20% SCT)',
  'Sepsis grave o shock séptico',
  'Pancreatitis aguda grave',
  'Insuficiencia orgánica aguda descompensada (hepática, renal o respiratoria)',
  'Cáncer en curso de quimio/radioterapia con compromiso de la ingesta',
  'ACV agudo con disfagia documentada',
  'Ayuno o ingesta nula > 5 días',
  'IMC < 18,5 con descompensación clínica aguda',
  'Soporte nutricional especializado en curso (nutrición parenteral o enteral)',
  'Otra indicación médica explícita del clínico tratante',
];

// Despliegue suave de paneles de ayuda: anima alto + opacidad al abrir/cerrar.
function Collapse({ open, reduced, children }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="collapse"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={reduced ? { duration: 0 } : { height: { duration: 0.26, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.18 } }}
          style={{ overflow: 'hidden' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ScreeningQuestionHelp({ question, children }) {
  const HelpIcon = question === 4 ? Info : CircleHelp;
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`Ayuda para responder la pregunta ${question}`}
            onClick={() => setOpen(true)}
            className="shrink-0 rounded-full p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <HelpIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          collisionPadding={16}
          className={`max-h-[var(--radix-tooltip-content-available-height)] overflow-y-auto text-sm leading-relaxed ${question === 4 ? 'w-[32rem] max-w-[calc(100vw-2rem)] p-4' : 'max-w-sm'}`}
        >
          {children}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default function NRS2002Calculator({ onApplyResult }) {
  const [paso, setPaso] = useState(0);
  const [formalStep, setFormalStep] = useState(0);
  const [impairedCondition, setImpairedCondition] = useState(false);
  const changeFormalStep = next => {
    setImcCalcTarget(null);
    setShowWeightHelper(false);
    setShowIntakeHelp(false);
    setFormalStep(next);
  };
  const reducirMovimiento = useReducedMotion();
  const irPaso = next => {
    setImcCalcTarget(null);
    setShowWeightHelper(false);
    setShowIntakeHelp(false);
    setPaso(next);
  };
  // Paso 0: muy alto riesgo por indicación médica (corta el protocolo si aplica).
  const [medicalHighRisk, setMedicalHighRisk] = useState(null); // null | true | false
  const [medicalReasons, setMedicalReasons] = useState([]);
  const [nutritionalException, setNutritionalException] = useState(null); // null | 'si' | 'no'
  const [registryPrompt, setRegistryPrompt] = useState(null);
  const requestHospitalIndex = payload => setRegistryPrompt(payload);

  // Mini calculadora de IMC: aparece en dos lugares (Q1 del tamizaje y en la
  // evaluación formal). `imcCalcTarget` marca quién la abrió para que el botón
  // "Usar resultado" sepa a dónde aplicar.
  const [imcCalcTarget, setImcCalcTarget] = useState(null); // null | 'q1' | 'estado'
  const [imcMode, setImcMode] = useState('calculo');
  const [referencia, setReferencia] = useState({ campo: 'talla', valor: '' });
  const equivalencia = referenciaImc(referencia.campo, referencia.valor);
  const valorReferencia = campo => referencia.campo === campo
    ? referencia.valor
    : equivalencia ? equivalencia[campo].toFixed(1).replace('.', ',') : '';
  const [imcWeight, setImcWeight] = useState(''); // kg
  const [imcHeight, setImcHeight] = useState(''); // cm

  // Apoyos para el Estado Nutricional: % de baja de peso (con tiempo) e ingesta.
  // Ambos permiten "Aplicar" el resultado al estado nutricional (como el IMC).
  const [showWeightHelper, setShowWeightHelper] = useState(false);
  const [showIntakeHelp, setShowIntakeHelp] = useState(false);
  const [pesoHabitual, setPesoHabitual] = useState(''); // kg
  const [pesoActual, setPesoActual] = useState('');     // kg
  const [weightMonths, setWeightMonths] = useState(''); // '' | '1' | '2' | '3'
  const [intakeSel, setIntakeSel] = useState(null);     // null | 0 | 1 | 2 | 3
  const pesoLossPct = (() => {
    const hab = Number(String(pesoHabitual).replace(',', '.'));
    const act = Number(String(pesoActual).replace(',', '.'));
    if (!Number.isFinite(hab) || !Number.isFinite(act) || hab <= 0 || act <= 0) return null;
    return ((hab - act) / hab) * 100;
  })();
  // Puntaje de estado nutricional sugerido por la baja de peso + tiempo.
  const weightStatus = nrsWeightScore(pesoLossPct, weightMonths);
  const STATUS_LABEL = ['Sin deterioro (0 pts)', 'Deterioro leve (1 pt)', 'Deterioro moderado (2 pts)', 'Deterioro grave (3 pts)'];
  const { imc: imcValue, bajoLimite } = ayudaImc(imcWeight, imcHeight);
  const bmiScore = nrsBmiScore(imcValue, impairedCondition);
  const suggestedNutritionalCategory = bmiScore === null ? null : { value: bmiScore, label: STATUS_LABEL[bmiScore] };
  const applyImcResult = () => {
    if (imcValue == null) return;
    if (imcCalcTarget === 'q1') {
      setScreeningAnswers(prev => ({ ...prev, lowIMC: bajoLimite }));
    } else if (imcCalcTarget === 'estado' && suggestedNutritionalCategory) {
      setFullScore(prev => ({ ...prev, nutritionalStatus: retainHigherNutrition(prev.nutritionalStatus, bmiScore) }));
    }
    setImcCalcTarget(null);
  };

  // Panel reutilizable de mini-calculadora IMC.
  const renderImcPanel = (target) => {
    if (imcCalcTarget !== target) return null;
    return (
      <div className="mt-3 space-y-3 rounded-lg border border-blue-200 bg-white p-3">
        {target === 'q1' && <>
          <div className="flex flex-wrap gap-2" aria-label="Tipo de ayuda para IMC">
            {[['calculo', 'Tengo peso y talla'], ['tabla', 'No tengo los datos']].map(([modo, texto]) => <Button key={modo} type="button" size="sm" variant={imcMode === modo ? 'default' : 'outline'} aria-pressed={imcMode === modo} onClick={() => setImcMode(modo)}>{texto}</Button>)}
          </div>
          {imcMode === 'tabla' && <div className="space-y-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-950">
            <p className="font-semibold">Referencia para IMC 20,5 kg/m²</p>
            <p>Ingresa peso o talla: el otro cuadro se completa automáticamente.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[['peso', 'Peso (kg)', 'Ej.: 59,2'], ['talla', 'Talla (cm)', 'Ej.: 170']].map(([campo, etiqueta, ejemplo]) => <label key={campo} className="block font-medium">
                <span className="flex items-center justify-between gap-2">{etiqueta}{equivalencia && referencia.campo !== campo && <span className="text-xs font-normal text-blue-700">Calculado · límite</span>}</span>
                <input type="text" inputMode="decimal" value={valorReferencia(campo)} onChange={e => setReferencia({ campo, valor: e.target.value })} placeholder={ejemplo} className={`mt-1 h-10 w-full rounded-md border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 ${equivalencia && referencia.campo !== campo ? 'border-violet-400 bg-violet-100 font-bold text-violet-950' : 'border-blue-200 bg-white'}`} />
              </label>)}
            </div>
            {equivalencia && <div className="space-y-3 rounded-lg border border-violet-300 bg-violet-50 p-3">
              <p className="font-bold text-violet-950">¿Se acerca {referencia.campo === 'talla' ? 'este peso' : 'esta talla'} al del paciente?</p>
              <p className="text-xs text-violet-900">Compara con el dato del paciente, no solo con su apariencia. El valor violeta es un límite de referencia.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => { setScreeningAnswers(prev => ({ ...prev, lowIMC: true })); setImcCalcTarget(null); }}>
                  {referencia.campo === 'talla' ? 'Más delgado' : 'Más alto'}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => { setScreeningAnswers(prev => ({ ...prev, lowIMC: false })); setImcCalcTarget(null); }}>
                  {referencia.campo === 'talla' ? 'Más robusto' : 'Más bajo'}
                </Button>
              </div>
            </div>}
            <p className="text-xs">Equivalencia a IMC 20,5; no estima una medida real. Los valores mostrados están redondeados: si está cerca del límite, usa peso y talla para calcular.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setImcCalcTarget(null)}>Cerrar ayuda</Button>
          </div>}
        </>}
        {(target !== 'q1' || imcMode === 'calculo') && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label className="text-[11px] text-slate-600">Peso (kg)</Label>
          <input
            type="text"
            inputMode="decimal"
            value={imcWeight}
            onChange={e => setImcWeight(e.target.value)}
            placeholder="Ej: 68"
            className="mt-0.5 w-full h-8 rounded-md border border-slate-200 px-2 text-sm focus:border-blue-400 focus:outline-none"
          />
        </div>
        <div>
          <Label className="text-[11px] text-slate-600">Talla (cm)</Label>
          <input
            type="text"
            inputMode="decimal"
            value={imcHeight}
            onChange={e => setImcHeight(e.target.value)}
            placeholder="Ej: 170"
            className="mt-0.5 w-full h-8 rounded-md border border-slate-200 px-2 text-sm focus:border-blue-400 focus:outline-none"
          />
        </div>
        <div className={`px-2 py-1.5 rounded-md text-center min-w-[90px] ${
          imcValue == null ? 'bg-slate-100 text-slate-400' :
          imcValue < 18.5 ? 'bg-red-100 text-red-800 border border-red-300' :
          imcValue < 20.5 ? 'bg-amber-100 text-amber-800 border border-amber-300' :
          'bg-emerald-100 text-emerald-800 border border-emerald-300'
        }`}>
          <div className="text-[9px] uppercase tracking-wide opacity-70">IMC</div>
          <div className="text-base font-bold leading-tight">{imcValue == null ? '—' : imcValue.toFixed(2).replace('.', ',')}</div>
          <div className="text-[9px] opacity-80">
            {imcValue == null ? '' : imcValue < 18.5 ? '< 18,5' : imcValue < 20.5 ? '< 20,5' : '≥ 20,5'}
          </div>
        </div>
        <Button
          size="sm"
          onClick={applyImcResult}
          disabled={imcValue == null || (target === 'estado' && bmiScore === null)}
          className="h-9"
          title={target === 'q1' ? 'Aplica el resultado a la pregunta 1' : 'Aplica la categoría sugerida al Estado Nutricional'}
        >{target === 'q1' ? 'Aplicar respuesta y cerrar' : 'Aplicar resultado y cerrar'}</Button>
        </div>
        {target === 'q1' && <p className="text-sm font-semibold" aria-live="polite">{bajoLimite === null ? 'Respuesta pendiente: completa peso y talla.' : `Respuesta sugerida: ${bajoLimite ? 'Sí, IMC < 20,5' : 'No, IMC ≥ 20,5'}.`}</p>}
        {target === 'estado' && (
          <div className="space-y-2 text-xs text-slate-600">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={impairedCondition} onChange={e => setImpairedCondition(e.target.checked)} />
              Confirmo compromiso del estado general.
            </label>
            <p>{suggestedNutritionalCategory
              ? `Sugerencia: ${suggestedNutritionalCategory.label}. Se conserva el mayor puntaje entre las ayudas aplicadas.`
              : 'El criterio por IMC requiere compromiso del estado general. Revisa también pérdida de peso e ingesta; el IMC aislado no define el puntaje.'}</p>
          </div>
        )}
        </>}
      </div>
    );
  };

  const [screeningAnswers, setScreeningAnswers] = useState({
    lowIMC: null,
    weightLoss: null,
    reducedIntake: null,
    severeIllness: false
  });
  
  const [fullScore, setFullScore] = useState({
    nutritionalStatus: null,
    diseaseSeverity: null,
    age: null
  });
  
  const [showFullAssessment, setShowFullAssessment] = useState(false);

  const screeningComplete = Object.values(screeningAnswers).every(v => v !== null);
  const needsFullAssessment = Object.values(screeningAnswers).some(v => v === true);
  useEffect(() => {
    if (screeningComplete && needsFullAssessment) {
      setShowFullAssessment(true);
      irPaso(3);
    }
  }, [screeningComplete, needsFullAssessment]);
  const screeningSummary = {
    'IMC < 20,5 kg/m²': screeningAnswers.lowIMC === null ? 'No contestado' : screeningAnswers.lowIMC ? 'Sí' : 'No',
    'Pérdida de peso últimos 3 meses': screeningAnswers.weightLoss === null ? 'No contestado' : screeningAnswers.weightLoss ? 'Sí' : 'No',
    'Disminución de ingesta última semana': screeningAnswers.reducedIntake === null ? 'No contestado' : screeningAnswers.reducedIntake ? 'Sí' : 'No',
    'Paciente gravemente enfermo': screeningAnswers.severeIllness === null ? 'No contestado' : screeningAnswers.severeIllness ? 'Sí' : 'No'
  };

  const calculateTotalScore = () => nrsFormalTotal(fullScore);

  const getInterpretation = (total) => {
    if (total >= 3) {
      return {
        level: 'Alto Riesgo Nutricional',
        color: 'text-red-700 bg-red-50 border-red-200',
        icon: AlertCircle,
        action: 'Derivación a Nutrición prioritaria',
        timing: 'Protocolo local: 48–72 horas hábiles desde el ingreso',
        details: [
          'Evaluación nutricional completa',
          'Definición de intervención o soporte nutricional',
          'Monitoreo estrecho de ingesta'
        ]
      };
    } else {
      return {
        level: 'Riesgo Nutricional Bajo',
        color: 'text-amber-700 bg-amber-50 border-amber-200',
        icon: Info,
        action: 'Requiere evaluación nutricional precoz',
        timing: 'Protocolo local: 5–7 días hábiles desde el ingreso',
        details: [
          'Mantener vigilancia clínica',
          'Repetir tamizaje semanalmente y antes si hay deterioro o cambios en la ingesta',
          'Evaluación según criterio y demanda del equipo de nutrición'
        ]
      };
    }
  };

  const resetCalculator = () => {
    setPaso(0);
    setFormalStep(0);
    setImpairedCondition(false);
    setMedicalHighRisk(null);
    setMedicalReasons([]);
    setNutritionalException(null);
    setScreeningAnswers({
      lowIMC: null,
      weightLoss: null,
      reducedIntake: null,
      severeIllness: false
    });
    setFullScore({
      nutritionalStatus: null,
      diseaseSeverity: null,
      age: null
    });
    setShowFullAssessment(false);
    setImcMode('calculo');
    setReferencia({ campo: 'talla', valor: '' });
    setImcWeight('');
    setImcHeight('');
    setImcCalcTarget(null);
    setShowWeightHelper(false);
    setShowIntakeHelp(false);
    setPesoHabitual('');
    setPesoActual('');
    setWeightMonths('');
    setIntakeSel(null);
    setRegistryPrompt(null);
  };

  // Datos antropométricos para el impreso — sólo aparecen si el clínico
  // ingresó peso y talla en la mini-calc IMC.
  const anthroForPrint = (() => {
    const w = parseFloat(String(imcWeight).replace(',', '.'));
    const hCm = parseFloat(String(imcHeight).replace(',', '.'));
    if (!w || !hCm || w <= 0 || hCm <= 0) return null;
    const hM = hCm > 3 ? hCm / 100 : hCm;
    return {
      'Peso de ingreso': `${w} kg`,
      'Talla de ingreso': hCm > 3 ? `${hCm} cm` : `${hCm} m`,
      'IMC calculado': `${(w / (hM * hM)).toFixed(1)} kg/m²`,
    };
  })();

  const toggleReason = (reason) => {
    setMedicalReasons(prev => prev.includes(reason)
      ? prev.filter(r => r !== reason)
      : [...prev, reason]
    );
  };

  const totalScore = calculateTotalScore();
  const interpretation = showFullAssessment && totalScore !== null ? getInterpretation(totalScore) : null;
  const isExceptionCutoff = nutritionalException === 'no';
  const isMedicalHighRiskCutoff = nutritionalException === 'si' && medicalHighRisk === true;
  const shouldShowMedicalHighRisk = nutritionalException === 'si';
  const shouldShowNrsScreening = shouldShowMedicalHighRisk && medicalHighRisk === false;
  const printOnly = isExceptionCutoff || isMedicalHighRiskCutoff;

  const resultData = (() => {
    if (isExceptionCutoff) {
      return {
        score: '—',
        label: 'No corresponde aplicar tamizaje',
        interpretation: 'Excepción registrada: no corresponde aplicar NRS-2002 en este paciente.',
        recommendations: [
          'Imprimir constancia del resultado de excepción',
          'Mantener registro en ficha clínica según protocolo local',
          'Si cambia la condición clínica o deja de aplicar la excepción, reevaluar necesidad de tamizaje nutricional',
        ],
      };
    }

    // Caso prioritario: muy alto riesgo por indicación médica → termina el protocolo.
    if (isMedicalHighRiskCutoff) {
      return {
        score: '★',
        label: 'Muy alto riesgo por indicación médica',
        interpretation: 'Muy Alto Riesgo Nutricional (por indicación médica) - Derivación a Nutrición prioritaria. Plazo: 24-48 horas hábiles.',
        recommendations: [
          'Evaluación nutricional completa dentro de 24–48 horas hábiles',
          'Definición de intervención o soporte nutricional especializado',
          'Monitoreo estrecho de ingesta y tolerancia',
          ...(medicalReasons.length > 0
            ? medicalReasons.map(r => `Justificación: ${r}`)
            : ['Justificación: muy alto riesgo por indicación médica consignado por clínico tratante']),
        ],
      };
    }

    if (screeningComplete && !needsFullAssessment) {
      return {
        score: 0,
        label: 'Tamizaje inicial negativo',
        interpretation: 'Tamizaje inicial negativo. Repetir semanalmente y ante cambios clínicos.',
        recommendations: [
          'Mantener vigilancia clínica',
          'Repetir tamizaje semanalmente y antes si hay deterioro o cambios en la ingesta',
          'Solicitar evaluación nutricional según criterio clínico'
        ]
      };
    }

    if (interpretation) {
      return {
        score: totalScore,
        label: `Puntaje NRS-2002 (${fullScore.nutritionalStatus} + ${fullScore.diseaseSeverity} + ${fullScore.age})`,
        interpretation: `${interpretation.level} - ${interpretation.action}. ${interpretation.timing}`,
        recommendations: interpretation.details
      };
    }

    return null;
  })();

  const inputsData = (() => {
    if (isExceptionCutoff) {
      return {
        'Evaluación nutricional': 'No corresponde (excepción)',
        'Resultado': 'Tamizaje no aplicado',
      };
    }

    if (isMedicalHighRiskCutoff) {
      return {
        'Evaluación nutricional': 'Sí corresponde evaluar',
        'Muy alto riesgo por indicación médica': 'Sí',
        'Justificaciones': medicalReasons.length > 0 ? medicalReasons.join(' · ') : 'Consignar en ficha clínica',
        ...(anthroForPrint || {}),
      };
    }

    if (screeningComplete && !needsFullAssessment) {
      return {
        'Evaluación nutricional': 'Sí corresponde evaluar',
        'Muy alto riesgo por indicación médica': 'No',
        ...screeningSummary,
        'Resultado tamizaje': 'Normal',
        ...(anthroForPrint || {}),
      };
    }

    if (showFullAssessment && totalScore !== null) {
      return {
        'Evaluación nutricional': 'Sí corresponde evaluar',
        'Muy alto riesgo por indicación médica': 'No',
        ...screeningSummary,
        'Resultado tamizaje': 'Alterado',
        'Estado nutricional': `${fullScore.nutritionalStatus} puntos`,
        'Severidad enfermedad': `${fullScore.diseaseSeverity} puntos`,
        'Edad': fullScore.age === 1 ? '≥ 70 años' : '< 70 años',
        ...(anthroForPrint || {}),
      };
    }

    return null;
  })();

  return (<>
    <CalculatorWrapper
      title="NRS-2002"
      description="Nutritional Risk Screening - Tamizaje Nutricional"
      icon={Calculator}
      gradientFrom="green"
      gradientTo="emerald"
      inputs={inputsData}
      result={resultData}
      onCalculate={() => resultData}
      onReset={resetCalculator}
      printOnly={printOnly}
      requestRecordLocation
      onRecordResult={requestHospitalIndex}
      embeddedPatientContext={Boolean(onApplyResult)}
      defaultMode="registro"
    >

      <div className="space-y-6">

        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" disabled={paso === 0} onClick={() => irPaso(paso - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Volver atrás</Button>
          <p className="text-sm text-slate-600" aria-live="polite">{['1. Aplicación del tamizaje', '2. Riesgo por indicación médica', '3. Tamizaje inicial', '4. Evaluación formal'][paso]}</p>
        </div>
        <AnimatePresence mode="wait" initial={false}>
        <motion.div key={paso} initial={{ opacity: 0, x: reducirMovimiento ? 0 : 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reducirMovimiento ? 0 : -18 }} transition={{ duration: reducirMovimiento ? 0 : 0.2 }} className="space-y-6">
        {/* Excepción de evaluación nutricional */}
        {paso === 0 && (
        <div className="rounded-xl p-5 border-2 border-slate-200 bg-white">
          <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
            <span className="bg-slate-700 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm">0</span>
            Excepción de evaluación nutricional
          </h4>
          <p className="text-xs text-slate-600 mb-3">
            ¿Corresponde evaluación nutricional para este paciente? Si <strong>Sí</strong>, se aplica el tamizaje NRS-2002 a continuación. Si es una <strong>excepción</strong>, no corresponde aplicarlo.
          </p>
          <div className="flex flex-wrap gap-2 [&>button]:h-auto [&>button]:min-h-8 [&>button]:whitespace-normal [&>button]:py-1.5 [&>button]:text-left">
            <Button
              variant={nutritionalException === 'si' ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setNutritionalException('si'); irPaso(1); }}
              className={nutritionalException === 'si' ? 'bg-slate-700 hover:bg-slate-800' : ''}
            >Sí, aplicar tamizaje</Button>
            <Button
              variant={nutritionalException === 'no' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setNutritionalException('no');
                setMedicalHighRisk(null);
                setMedicalReasons([]);
                setShowFullAssessment(false);
              }}
            >No corresponde (excepción)</Button>
          </div>
          {nutritionalException === 'no' && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Tamizaje detenido por excepción.</p>
              <p className="mt-1">No se mostrarán las etapas siguientes. Completa nombre y RUT arriba para imprimir la constancia.</p>
            </div>
          )}
        </div>

        )}

        {/* Etapa 1: Muy alto riesgo por indicación médica (corta el protocolo) */}
        {paso === 1 && shouldShowMedicalHighRisk && (
        <div className={`rounded-xl p-5 border-2 ${medicalHighRisk === true ? 'bg-red-50 border-red-300' : 'bg-white border-slate-200'}`}>
          <h4 className="font-bold text-slate-900 mb-3 flex flex-wrap items-center gap-2">
            <span className="bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm">0</span>
            Muy alto riesgo por indicación médica
            <span className="text-[10px] uppercase tracking-wide bg-red-100 text-red-800 px-1.5 py-0.5 rounded border border-red-300">Protocolo local · plazo 24-48 h</span>
          </h4>
          <p className="text-xs text-slate-600 mb-3">
            Si el clínico determina que el paciente tiene <strong>muy alto riesgo nutricional por indicación médica</strong>,
            se deriva a Nutrición en 24-48 horas hábiles y el resto del NRS-2002 no se aplica.
          </p>
          <div className="flex flex-wrap gap-2 mb-3 [&>button]:h-auto [&>button]:min-h-8 [&>button]:whitespace-normal [&>button]:py-1.5 [&>button]:text-left">
            <Button
              variant={medicalHighRisk === true ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setMedicalHighRisk(true);
                setShowFullAssessment(false);
              }}
              className={medicalHighRisk === true ? 'bg-red-600 hover:bg-red-700' : ''}
            >Sí, muy alto riesgo por indicación médica</Button>
            <Button
              variant={medicalHighRisk === false ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setMedicalHighRisk(false); setMedicalReasons([]); irPaso(2); }}
            >No, aplicar tamizaje NRS-2002</Button>
          </div>

          {medicalHighRisk === true && (
            <div className="bg-white rounded-lg border border-red-200 p-3">
              <p className="text-sm font-semibold text-slate-800 mb-2">Justificación (marcá al menos una):</p>
              <div className="space-y-1.5">
                {MEDICAL_HIGH_RISK_REASONS.map(reason => (
                  <label key={reason} className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer hover:bg-red-50/40 rounded px-1 py-0.5">
                    <input
                      type="checkbox"
                      checked={medicalReasons.includes(reason)}
                      onChange={() => toggleReason(reason)}
                      className="mt-0.5 accent-red-600"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
              {medicalReasons.length === 0 && (
                <p className="text-[11px] text-red-700 mt-2 italic">
                  Puedes imprimir de inmediato. Si corresponde, marca una justificación para que aparezca en el impreso.
                </p>
              )}
            </div>
          )}
        </div>
        )}

      {/* Si hay excepción o alto riesgo médico, no se muestra el resto del tamizaje */}
      {shouldShowNrsScreening && (<>
        {paso === 2 && <div className="bg-white rounded-xl p-5 border border-slate-200">
          <h4 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm">1</span>
            Tamizaje Inicial (4 preguntas)
          </h4>
          
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-lg">
              <Label className="text-sm font-semibold mb-2 block">1. ¿IMC &lt; 20,5 kg/m²?</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={screeningAnswers.lowIMC === true ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, lowIMC: true})}
                >
                  Sí
                </Button>
                <Button
                  variant={screeningAnswers.lowIMC === false ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, lowIMC: false})}
                >
                  No
                </Button>
                <button
                  type="button"
                  onClick={() => setImcCalcTarget(t => t === 'q1' ? null : 'q1')}
                  className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700 hover:text-blue-900 hover:bg-blue-100 border border-blue-300 rounded px-2 py-1"
                  title="Apoyo para responder: calcula el IMC o consulta el peso límite según talla"
                >
                  <Calculator className="h-3 w-3" />
                  Ayuda para responder
                </button>
              </div>

              <Collapse open={imcCalcTarget === 'q1'} reduced={reducirMovimiento}>{renderImcPanel('q1')}</Collapse>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg">
              <div className="mb-2 flex items-center gap-1">
                <Label className="text-sm font-semibold">2. ¿Ha perdido peso en los últimos 3 meses?</Label>
                <ScreeningQuestionHelp question={2}>
                  Pregunta: «¿Cuánto pesaba hace 3 meses y cuánto pesa ahora? ¿Ha bajado de peso en ese período?». Si hace falta, consulta al cuidador o revisa pesos previos.
                </ScreeningQuestionHelp>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={screeningAnswers.weightLoss === true ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, weightLoss: true})}
                >
                  Sí
                </Button>
                <Button
                  variant={screeningAnswers.weightLoss === false ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, weightLoss: false})}
                >
                  No
                </Button>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg">
              <div className="mb-2 flex items-center gap-1">
                <Label className="text-sm font-semibold">3. ¿Ha disminuido su ingesta alimentaria en la última semana?</Label>
                <ScreeningQuestionHelp question={3}>
                  Pregunta: «Durante la última semana, ¿ha comido menos de lo habitual? ¿Porciones más pequeñas, menos comidas o días sin comer?». Compara con lo que comía normalmente.
                </ScreeningQuestionHelp>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={screeningAnswers.reducedIntake === true ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, reducedIntake: true})}
                >
                  Sí
                </Button>
                <Button
                  variant={screeningAnswers.reducedIntake === false ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, reducedIntake: false})}
                >
                  No
                </Button>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg">
              <div className="mb-2 flex items-center gap-1">
                <Label className="text-sm font-semibold">4. ¿Está el paciente gravemente enfermo?</Label>
                <ScreeningQuestionHelp question={4}>
                  <div className="space-y-3">
                    <p className="font-semibold">¿Cuándo responder «Sí»?</p>
                    <p>En nuestro centro este perfil es excepcional: se inicia en <strong>«No»</strong>. Cambiar a <strong>«Sí»</strong> ante un cuadro crítico, según evaluación del tratante.</p>
                    <div>
                      <p className="font-semibold">Orienta a «Sí»</p>
                      <p>Shock o vasoactivos, ventilación avanzada, Glasgow ≤8 agudo, falla orgánica grave, traumatismo craneal grave o indicación de UCI. Ejemplos: cetoacidosis diabética grave y pancreatitis grave.</p>
                    </div>
                    <div>
                      <p className="font-semibold">Habitualmente «No», si está estable</p>
                      <p>Pielonefritis sin complicaciones, neumonía con poco oxígeno, insuficiencia cardíaca estable, traumatismo simple o ACV en rehabilitación e infarto tratado sin complicaciones.</p>
                    </div>
                    <p className="border-t border-current/20 pt-3">Hospitalización, antibióticos EV, oxígeno convencional, fragilidad, postración, cáncer o cuidados paliativos <strong>no bastan por sí solos</strong>.</p>
                    <p className="text-xs">Ante dudas, consultar al tratante. En fin de vida, revisar si corresponde el tamizaje. Este detecta riesgo nutricional: no exige a Enfermería definir la gravedad metabólica ni asigna 3 puntos automáticamente al responder «Sí».</p>
                  </div>
                </ScreeningQuestionHelp>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={screeningAnswers.severeIllness === true ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, severeIllness: true})}
                >
                  Sí
                </Button>
                <Button
                  variant={screeningAnswers.severeIllness === false ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScreeningAnswers({...screeningAnswers, severeIllness: false})}
                >
                  No
                </Button>
              </div>
            </div>
          </div>

          {screeningComplete && !needsFullAssessment && (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-semibold text-green-900">Sin riesgo nutricional actual</p>
                  <p className="text-sm text-green-700 mt-1">
                    Todas las respuestas son negativas. Mantener vigilancia clínica y reevaluar ante cambios.
                  </p>
                </div>
              </div>
            </div>
          )}

          {screeningComplete && needsFullAssessment && (
            <div className="mt-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-900">Tamizaje Alterado</p>
                    <p className="text-sm text-amber-700 mt-1">
                      Al menos una respuesta es positiva. Debe completarse la Etapa 2 del NRS-2002.
                    </p>
                  </div>
                </div>
              </div>
              <Button onClick={() => { setShowFullAssessment(true); irPaso(3); }} className="w-full">
                Continuar a Evaluación Formal →
              </Button>
            </div>
          )}
        </div>}

        {/* Etapa 2: Evaluación Formal */}
        {paso === 3 && showFullAssessment && (
          <div className="bg-white rounded-xl p-5 border border-slate-200">
            <h4 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="bg-purple-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm">2</span>
              Evaluación Formal Completa
            </h4>

            <div className="mb-4 grid grid-cols-3 gap-2" aria-label="Componentes de la evaluación formal">
              {[
                ['Estado nutricional', 'nutritionalStatus'],
                ['Severidad', 'diseaseSeverity'],
                ['Edad', 'age'],
              ].map(([label, field], index) => (
                <button
                  key={field}
                  type="button"
                  aria-current={formalStep === index ? 'step' : undefined}
                  onClick={() => changeFormalStep(index)}
                  className={`rounded-lg border p-2 text-left text-xs transition-colors ${formalStep === index ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="block font-semibold">{index + 1}. {label}</span>
                  <span>{fullScore[field] === null ? 'Pendiente' : `${fullScore[field]} pt${fullScore[field] === 1 ? '' : 's'}`}</span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait" initial={false}>
            <motion.div key={formalStep} initial={{ opacity: 0, x: reducirMovimiento ? 0 : 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reducirMovimiento ? 0 : -12 }} transition={{ duration: reducirMovimiento ? 0 : 0.18 }}>
              {/* Estado Nutricional */}
              {formalStep === 0 && <div>
                <p className="mb-3 text-xs text-slate-600">Selecciona el mayor grado que corresponda entre pérdida de peso, IMC e ingesta. Los criterios de este bloque no se suman; no equivale a un diagnóstico de desnutrición.</p>
                <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                  <div className="flex items-center gap-2"><Label className="font-semibold">Estado Nutricional</Label>
                    <TooltipProvider delayDuration={150}><Tooltip><TooltipTrigger asChild><button type="button" aria-label="¿Para qué sirven las ayudas?" className="rounded-full p-1 text-slate-500 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500"><CircleHelp className="h-4 w-4" /></button></TooltipTrigger><TooltipContent className="max-w-xs text-sm">Apoyos para responder las preguntas: calcula la pérdida de peso, estima la ingesta o calcula el IMC. Revisa el resultado y pulsa Aplicar para usarlo y cerrar la ayuda.</TooltipContent></Tooltip></TooltipProvider>
                  </div>
                  <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">Ayudas para responder</span>
                    <button
                      type="button"
                      onClick={() => { setShowWeightHelper(v => !v); setShowIntakeHelp(false); setImcCalcTarget(null); }}
                      aria-expanded={showWeightHelper}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide border rounded px-2 py-1 transition-colors duration-150 ${showWeightHelper ? 'bg-emerald-600 border-emerald-600 text-white' : 'text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100 border-emerald-300'}`}
                      title="Calcular el % de baja de peso con peso habitual y actual"
                    >
                      <Calculator className="h-3 w-3" />
                      % baja de peso
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowIntakeHelp(v => !v); setShowWeightHelper(false); setImcCalcTarget(null); }}
                      aria-expanded={showIntakeHelp}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide border rounded px-2 py-1 transition-colors duration-150 ${showIntakeHelp ? 'bg-amber-600 border-amber-600 text-white' : 'text-amber-700 hover:text-amber-900 hover:bg-amber-100 border-amber-300'}`}
                      title="Ejemplos para estimar la ingesta de la última semana"
                    >
                      <Info className="h-3 w-3" />
                      Ayuda ingesta
                    </button>
                    <button
                      type="button"
                      onClick={() => { setImcCalcTarget(t => t === 'estado' ? null : 'estado'); setShowWeightHelper(false); setShowIntakeHelp(false); }}
                      aria-expanded={imcCalcTarget === 'estado'}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide border rounded px-2 py-1 transition-colors duration-150 ${imcCalcTarget === 'estado' ? 'bg-blue-600 border-blue-600 text-white' : 'text-blue-700 hover:text-blue-900 hover:bg-blue-100 border-blue-300'}`}
                      title="Mini calculadora de IMC — sugiere categoría según resultado"
                    >
                      <Calculator className="h-3 w-3" />
                      Calcular IMC
                    </button>
                  </div>
                </div>

                <Collapse open={showWeightHelper} reduced={reducirMovimiento}>
                  <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                    <p className="mb-2 text-xs font-semibold text-emerald-900">Baja de peso → estado nutricional</p>
                    <div className="mb-2 grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-[11px] text-slate-600">Peso habitual (kg)</Label>
                        <input type="number" min="0" step="0.1" value={pesoHabitual} onChange={e => setPesoHabitual(e.target.value)} className="h-8 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Ej: 70" />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-600">Peso actual (kg)</Label>
                        <input type="number" min="0" step="0.1" value={pesoActual} onChange={e => setPesoActual(e.target.value)} className="h-8 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Ej: 64" />
                      </div>
                    </div>
                    <Label className="text-[11px] text-slate-600">¿En cuánto tiempo bajó?</Label>
                    <div className="mb-2 mt-1 flex flex-wrap gap-1.5">
                      {[['1', '1 mes'], ['2', '2 meses'], ['3', '3 meses']].map(([v, l]) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setWeightMonths(v)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${weightMonths === v ? 'border-emerald-500 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                        >{l}</button>
                      ))}
                    </div>
                    {pesoLossPct !== null && (
                      <p className="text-sm font-bold text-emerald-900">
                        Baja de peso: {pesoLossPct.toFixed(1)}%
                        {pesoLossPct < 0 ? ' (subió de peso)' : pesoLossPct <= 5 ? ' — ≤5%, no puntúa por peso' : !weightMonths ? ' — >5%: elige el tiempo' : ` → ${STATUS_LABEL[weightStatus]}`}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={weightStatus === null}
                      onClick={() => { setFullScore(prev => ({ ...prev, nutritionalStatus: retainHigherNutrition(prev.nutritionalStatus, weightStatus) })); setShowWeightHelper(false); }}
                      className="mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aplicar al estado nutricional
                    </button>
                    <p className="mt-2 text-[11px] text-slate-500">Se conserva el mayor puntaje de las ayudas aplicadas; no se suman entre sí. Cómo preguntar: «¿Cuánto pesaba y cuánto pesa ahora? ¿En cuánto tiempo bajó?»</p>
                  </div>
                </Collapse>

                <Collapse open={showIntakeHelp} reduced={reducirMovimiento}>
                  <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="mb-1 text-xs font-semibold text-amber-900">Ingesta de la última semana → estado nutricional</p>
                    <p className="mb-2 text-[11px] text-slate-600">Cómo preguntar: «En la última semana, ¿cuánto ha comido respecto a lo habitual? ¿Ha saltado comidas o ha estado días sin comer?»</p>
                    <div className="space-y-1.5">
                      {[
                        [0, '>75% — sin puntaje por ingesta', 'Come casi como siempre.'],
                        [1, '50-75% (leve, 1 pt)', 'Entre la mitad y tres cuartos de sus requerimientos.'],
                        [2, '25-60% (moderada, 2 pts)', 'Aproximadamente entre un cuarto y algo más de la mitad de sus requerimientos.'],
                        [3, '0-25% (grave, 3 pts)', 'Como máximo un cuarto de sus requerimientos; considera toda la semana.'],
                      ].map(([val, title, desc]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setIntakeSel(val)}
                          className={`w-full rounded-md border px-2.5 py-1.5 text-left ${intakeSel === val ? 'border-amber-500 bg-amber-100' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                        >
                          <span className="text-xs font-semibold text-slate-800">{title}</span>
                          <span className="block text-[11px] text-slate-500">{desc}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={intakeSel === null}
                      onClick={() => { setFullScore(prev => ({ ...prev, nutritionalStatus: retainHigherNutrition(prev.nutritionalStatus, intakeSel) })); setShowIntakeHelp(false); }}
                      className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aplicar al estado nutricional
                    </button>
                    <p className="mt-2 text-[11px] text-slate-500">Se conserva el mayor puntaje de las ayudas aplicadas. Si coinciden rangos, considera el mayor que corresponda.</p>
                  </div>
                </Collapse>

                <Collapse open={imcCalcTarget === 'estado'} reduced={reducirMovimiento}>{renderImcPanel('estado')}</Collapse>
                <div className="space-y-2 mt-3">
                  <button
                    onClick={() => setFullScore({...fullScore, nutritionalStatus: 0})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.nutritionalStatus === 0 ? 'bg-blue-50 border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm"><strong>Normal:</strong> Estado nutricional normal</span>
                      <Badge variant="outline">0 pts</Badge>
                    </div>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, nutritionalStatus: 1})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.nutritionalStatus === 1 ? 'bg-blue-50 border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Deterioro nutricional leve</span>
                      <Badge variant="outline">1 pt</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Pérdida de peso &gt;5% y ≤15% en 3 meses o ingesta 50-75% en última semana</p>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, nutritionalStatus: 2})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.nutritionalStatus === 2 ? 'bg-blue-50 border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Deterioro nutricional moderado</span>
                      <Badge variant="outline">2 pts</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Pérdida de peso &gt;5% en 2 meses, IMC 18,5–20,5 con compromiso del estado general o ingesta 25-60% en última semana</p>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, nutritionalStatus: 3})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.nutritionalStatus === 3 ? 'bg-blue-50 border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Deterioro nutricional grave</span>
                      <Badge variant="outline">3 pts</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Pérdida de peso &gt;5% en 1 mes, &gt;15% en hasta 3 meses, IMC &lt;18,5 con compromiso del estado general o ingesta 0-25% en última semana</p>
                  </button>
                </div>
              </div>}

              {/* Severidad de Enfermedad */}
              {formalStep === 1 && <div>
                <p className="mb-3 text-xs text-slate-600">Valora el estrés metabólico actual con el equipo tratante. Un «No» en la pregunta inicial no obliga a elegir 0 puntos aquí; un «Sí» tampoco asigna 3.</p>
                <Label className="font-semibold mb-3 block">Severidad de la Enfermedad</Label>
                <div className="space-y-2">
                  <button
                    onClick={() => setFullScore({...fullScore, diseaseSeverity: 0})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.diseaseSeverity === 0 ? 'bg-purple-50 border-purple-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm"><strong>Ausente:</strong> Requerimientos nutricionales normales</span>
                      <Badge variant="outline">0 pts</Badge>
                    </div>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, diseaseSeverity: 1})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.diseaseSeverity === 1 ? 'bg-purple-50 border-purple-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Leve</span>
                      <Badge variant="outline">1 pt</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Fractura de cadera; enfermedad crónica con complicación aguda (cirrosis, EPOC, diabetes, oncología); hemodiálisis crónica</p>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, diseaseSeverity: 2})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.diseaseSeverity === 2 ? 'bg-purple-50 border-purple-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Moderada</span>
                      <Badge variant="outline">2 pts</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Cirugía mayor abdominal, ACV agudo, neumonía grave, neoplasia hematológica</p>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, diseaseSeverity: 3})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.diseaseSeverity === 3 ? 'bg-purple-50 border-purple-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">Grave</span>
                      <Badge variant="outline">3 pts</Badge>
                    </div>
                    <p className="text-xs text-slate-600">Traumatismo craneoencefálico, trasplante medular, pacientes en cuidados intensivos (APACHE &gt;10)</p>
                  </button>
                </div>
              </div>}

              {/* Edad */}
              {formalStep === 2 && <div>
                <p className="mb-3 text-xs text-slate-600">Desde los 70 años cumplidos se suma 1 punto. Confirma la edad antes de finalizar.</p>
                <Label className="font-semibold mb-3 block">Ajuste por Edad</Label>
                <div className="space-y-2">
                  <button
                    onClick={() => setFullScore({...fullScore, age: 0})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.age === 0 ? 'bg-green-50 border-green-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm">&lt; 70 años</span>
                      <Badge variant="outline">0 pts</Badge>
                    </div>
                  </button>

                  <button
                    onClick={() => setFullScore({...fullScore, age: 1})}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      fullScore.age === 1 ? 'bg-green-50 border-green-500' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm">≥ 70 años</span>
                      <Badge variant="outline">+1 pt</Badge>
                    </div>
                  </button>
                </div>
              </div>}
            </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={formalStep === 0} onClick={() => changeFormalStep(formalStep - 1)}>
                <ChevronLeft className="mr-1 h-4 w-4" /> Atrás
              </Button>
              {formalStep < 2 && <Button type="button" disabled={fullScore[formalStep === 0 ? 'nutritionalStatus' : 'diseaseSeverity'] === null} onClick={() => changeFormalStep(formalStep + 1)}>
                {formalStep === 0 ? 'Continuar a severidad' : 'Continuar a edad'}
              </Button>}
              {formalStep === 2 && totalScore === null && <p className="text-xs text-slate-500">Completa los tres componentes para ver el resultado.</p>}
            </div>

            {/* Resultado */}
            {interpretation && formalStep === 2 && (
              <div className="mt-6">
                <div className="bg-slate-900 text-white rounded-xl p-5 mb-4">
                  <div className="text-center">
                    <p className="text-sm opacity-80 mb-1">Puntaje Total NRS-2002</p>
                    <p className="text-5xl font-bold">{calculateTotalScore()}</p>
                    <p className="text-xs opacity-70 mt-2">
                      ({fullScore.nutritionalStatus} nutricional + {fullScore.diseaseSeverity} severidad + {fullScore.age} edad)
                    </p>
                  </div>
                </div>

                {(() => {
                  const interpretation = getInterpretation(calculateTotalScore());
                  const Icon = interpretation.icon;
                  return (
                    <div className={`border-2 rounded-xl p-5 ${interpretation.color}`}>
                      <div className="flex items-start gap-3 mb-4">
                        <Icon className="h-6 w-6 mt-0.5" />
                        <div className="flex-1">
                          <h5 className="font-bold text-lg mb-1">{interpretation.level}</h5>
                          <p className="font-semibold">{interpretation.action}</p>
                          <p className="text-sm mt-1">{interpretation.timing}</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {interpretation.details.map((detail, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-sm">•</span>
                            <span className="text-sm">{detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {(screeningComplete || showFullAssessment) && (
          <Button variant="outline" onClick={resetCalculator} className="w-full">
            Reiniciar Evaluación
          </Button>
        )}
      </>)}

        </motion.div>
        </AnimatePresence>

        {/* Botón global para reiniciar también cuando se cortó el protocolo por alto riesgo médico */}
        {medicalHighRisk === true && medicalReasons.length > 0 && (
          <Button variant="outline" onClick={resetCalculator} className="w-full">
            Reiniciar Evaluación
          </Button>
        )}

        {/* Integración con formularios externos (p. ej. evaluación nutricional de Vista Hospitalizados) */}
        {onApplyResult && resultData && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3">
            <p className="text-sm font-bold text-emerald-900">Resultado: {resultData.score} · {resultData.label}</p>
            <Button type="button" onClick={() => onApplyResult(resultData)} className="bg-emerald-700 hover:bg-emerald-800">
              Usar este resultado
            </Button>
          </div>
        )}
      </div>
    </CalculatorWrapper>
    <HospitalLocationIndexDialog
      open={Boolean(registryPrompt)}
      title="Guardar tamizaje NRS-2002"
      description={PACIENTE_SOLO_UBICACION ? "Indica la sala y la cama a la que corresponde este resultado." : "Indica la cama y el paciente al que corresponde este resultado."}
      onClose={() => setRegistryPrompt(null)}
      onSave={(location) => savePendingClinicalResult({ ...location, tipo: 'nrs2002', payload: nrsEvaluation(registryPrompt?.result, registryPrompt?.inputs) })}
      onCompleted={(context) => {
        // Se cierra el diálogo antes de imprimir: si queda abierto, entra en la hoja.
        const print = registryPrompt?.print;
        setRegistryPrompt(null);
        window.setTimeout(() => print?.(context), 60);
      }}
    />
  </>
  );
}
