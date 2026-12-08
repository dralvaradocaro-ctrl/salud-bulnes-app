import { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PatientData } from '@/types/protocol';
import { cn } from '@/lib/utils';
import { PACIENTE_SOLO_UBICACION } from '@/lib/featureFlags';
import PatientLocationFields, { describePatientLocation, isPatientLocationComplete } from '@/components/hospitalizados/PatientLocationFields';

export interface PatientIdentity {
  service: string;
  sala: string;
  bedCode: string;
  name: string;
  rut: string;
}

interface DemographicStepProps {
  data: PatientData;
  onUpdate: (field: keyof PatientData, value: number | string) => void;
  onNext: () => void;
  identity?: PatientIdentity;
  onIdentityChange?: (identity: PatientIdentity) => void;
  locations?: Record<string, string>[];
  loadingLocations?: boolean;
}

export function DemographicStep({ data, onUpdate, onNext, identity, onIdentityChange, locations = [], loadingLocations = false }: DemographicStepProps) {
  const [altura, setAltura] = useState<number>(0);

  // Calcular IMC automáticamente cuando cambia peso o altura
  useEffect(() => {
    if (data.peso > 0 && altura > 0) {
      const imcCalculado = parseFloat((data.peso / (altura * altura)).toFixed(1));
      onUpdate('imc', imcCalculado);
    }
  }, [data.peso, altura]);

  // La ubicación se pliega sola al elegir la cama y queda resumida en una línea.
  const locationComplete = Boolean(identity && isPatientLocationComplete(identity));
  const [locationOpen, setLocationOpen] = useState(!locationComplete);
  useEffect(() => { if (locationComplete) setLocationOpen(false); }, [locationComplete]);
  const place = identity && locationComplete ? describePatientLocation(identity, locations) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-xl font-bold text-foreground">Datos Demográficos</h2>
        <p className="text-sm text-muted-foreground">Si no tiene peso o talla exactos, use una estimación.</p>
      </div>

      {identity && onIdentityChange && (
        // Opcional: si se completa aquí, "Guardar e imprimir" guarda directo en la cama sin volver a preguntar.
        <details open={locationOpen} onToggle={(e) => setLocationOpen((e.currentTarget as HTMLDetailsElement).open)} className="group rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span className="min-w-0 truncate">
              <span className={place && !locationOpen ? 'hidden sm:inline' : ''}>{PACIENTE_SOLO_UBICACION ? 'Ubicación del paciente' : 'Identificación del paciente'}</span>
              {place && !locationOpen
                ? <span className="font-bold text-slate-900 sm:ml-2">{[place.servicio, place.cama].filter(Boolean).join(' · ')}</span>
                : <span className="ml-1 font-normal text-slate-400">· opcional, para guardar en la cama e imprimir</span>}
            </span>
            <span className="flex flex-none items-center gap-2">
              {locationComplete && <span className="hidden rounded-full sm:inline bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Completa</span>}
              {locationComplete && !locationOpen && <span className="text-[11px] font-semibold text-blue-700">Cambiar</span>}
              <span className="text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
            </span>
          </summary>
          <div className="mt-2.5">
            <PatientLocationFields compact value={identity} onChange={onIdentityChange} locations={locations} loading={loadingLocations} />
          </div>
        </details>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
        <div className="space-y-1.5">
          <Label htmlFor="edad">Edad (años)</Label>
          <Input
            id="edad"
            type="number"
            value={data.edad || ''}
            onChange={(e) => onUpdate('edad', parseFloat(e.target.value) || 0)}
            placeholder="Ej: 65"
            min="0"
            max="120"
          />
        </div>

        <div className="order-last col-span-2 space-y-1.5 sm:order-none sm:col-span-1">
          <Label>Sexo</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={data.sexo === 'masculino' ? 'default' : 'outline'}
              className={cn(
                'flex-1',
                data.sexo === 'masculino' && 'bg-primary hover:bg-primary/90'
              )}
              onClick={() => onUpdate('sexo', 'masculino')}
            >
              Masculino
            </Button>
            <Button
              type="button"
              variant={data.sexo === 'femenino' ? 'default' : 'outline'}
              className={cn(
                'flex-1',
                data.sexo === 'femenino' && 'bg-primary hover:bg-primary/90'
              )}
              onClick={() => onUpdate('sexo', 'femenino')}
            >
              Femenino
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="peso">Peso (kg)</Label>
          <Input
            id="peso"
            type="number"
            value={data.peso || ''}
            onChange={(e) => onUpdate('peso', parseFloat(e.target.value) || 0)}
            placeholder="Ej: 70"
            min="0"
            step="0.1"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="altura">Talla (metros)</Label>
          <Input
            id="altura"
            type="number"
            value={altura || ''}
            onChange={(e) => setAltura(parseFloat(e.target.value) || 0)}
            placeholder="Ej: 1.70"
            min="0"
            max="3"
            step="0.01"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="imc">IMC <span className="font-normal text-muted-foreground">(automático)</span></Label>
          <Input
            id="imc"
            type="number"
            value={data.imc || ''}
            onChange={(e) => onUpdate('imc', parseFloat(e.target.value) || 0)}
            placeholder="Peso y talla"
            min="0"
            step="0.1"
            className="bg-muted"
          />
          <p className="text-xs text-muted-foreground">
            {data.imc > 0 && (
              <span className="font-medium">
                {data.imc < 18.5 && '⚠️ Bajo peso'}
                {data.imc >= 18.5 && data.imc < 25 && '✓ Normal'}
                {data.imc >= 25 && data.imc < 30 && '⚠️ Sobrepeso'}
                {data.imc >= 30 && '⚠️ Obesidad'}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <Button onClick={onNext} size="lg">
          Siguiente
        </Button>
      </div>
    </div>
  );
}
