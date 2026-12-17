/**
 * Importa el flujo de lentes en NNA entregado por el usuario (PDF de dos páginas).
 * No agrega criterios clínicos ni atribuye al documento autores, fecha o aprobación.
 * node --env-file=.env scripts/create-flujo-lentes-nna-v1.mjs [--apply]
 */
import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const APPLY = process.argv.includes('--apply');
const CATEGORY_ID = '696ea6ff245ef362de4f431e';
const TOPIC_ID = '380f6cec-2913-4da7-923a-f50ed62ed9d2';
const RELATED_ID = 'd4d5f0b5-c80f-47d0-87a2-2b821d6643ac';
const NAME = 'Vicios de refracción en NNA: flujo de derivación para lentes ópticos';
const PDF_PATH = new URL('../data/pdf-inbox/flujo-lentes-vicios-refraccion-nna.pdf', import.meta.url);
const STORAGE_PATH = 'protocolos/policlinico/flujo-lentes-vicios-refraccion-nna.pdf';
const db = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

const content_blocks = [
  {
    id: 'lentes-nna-resumen', type: 'text', tab: 'Derivación', order: 10,
    title: 'Evaluación inicial', color: 'sky', layout_position: 'main',
    content: 'Niño, niña o adolescente con sospecha de problema de refracción o necesidad de lentes. Evaluación por médico o profesional UAPO: identificar edad, curso y antecedentes de atención por JUNAEB para definir la vía de derivación e informar a la familia.',
  },
  {
    id: 'lentes-nna-flujo', type: 'mermaid', tab: 'Derivación', order: 20,
    title: 'Flujo según edad y criterio de derivación', color: 'sky', layout_position: 'main',
    content: `flowchart TD
      A["NNA con sospecha de problema de refracción o necesidad de lentes"] --> B["Evaluación por médico o profesional UAPO: edad, curso y atención previa por JUNAEB"]
      B --> C{"¿Cursa 1° básico y corresponde a primera evaluación JUNAEB?"}
      C -->|Sí| D["Derivar a JUNAEB"]
      C -->|No| E{"¿Fue evaluado previamente por JUNAEB?"}
      E -->|Sí| F["JUNAEB para control, si corresponde a su cobertura"]
      E -->|No| G{"¿Cumple 15 años durante el año en curso o es mayor de 15 años?"}
      G -->|Sí| H["Programa de Resolutividad / UAPO: casos específicos, sujetos a disponibilidad de financiamiento para lentes"]
      G -->|No| I["Resto de casos no cubiertos por JUNAEB ni Resolutividad"]
      I --> J["Emitir interconsulta en Rayen a Oftalmología del HCHM y mantener al paciente en lista de espera"]`,
  },
  {
    id: 'lentes-nna-edades', type: 'table', tab: 'Derivación', order: 30,
    title: 'Resumen práctico por edad', color: 'sky', layout_position: 'main',
    headers: ['Grupo de edad / condición', 'Destino de derivación', 'Criterio'],
    rows: [
      ['1° básico', 'JUNAEB', 'Primera consulta oftalmológica.'],
      ['Escolares previamente evaluados por JUNAEB', 'JUNAEB', 'Controles de pacientes ya evaluados en años anteriores, si corresponde a su cobertura.'],
      ['Niños y adolescentes que cumplen 15 años durante el año o mayores de 15 años', 'Programa de Resolutividad / UAPO', 'Casos específicos, sujetos a financiamiento para lentes.'],
      ['Menores de 15 años no cubiertos por JUNAEB', 'HCHM – Oftalmología', 'Emitir IC en Rayen.'],
      ['Otros casos no cubiertos por las vías anteriores', 'HCHM – Oftalmología', 'Mantener derivación y lista de espera.'],
    ],
  },
  {
    id: 'lentes-nna-medico', type: 'criteria', tab: 'Responsabilidades', order: 40,
    title: 'Médico o profesional UAPO', color: 'blue', layout_position: 'main',
    items: ['Evaluar al niño o niña.', 'Identificar edad, curso y antecedentes de atención por JUNAEB.', 'Definir la vía de derivación correspondiente.', 'Informar a la familia el destino de su atención.'],
  },
  {
    id: 'lentes-nna-some', type: 'criteria', tab: 'Responsabilidades', order: 50,
    title: 'SOME', color: 'teal', layout_position: 'main',
    items: ['Apoyar la orientación de las familias.', 'Identificar y entregar listados de interconsultas pendientes.', 'Evitar rechazar como no pertinentes las IC correspondientes a esta población.'],
  },
  {
    id: 'lentes-nna-regulador', type: 'criteria', tab: 'Responsabilidades', order: 60,
    title: 'Médico regulador', color: 'amber', layout_position: 'main',
    items: ['Revisar las interconsultas emitidas.', 'Gestionar su envío a lista de espera mediante interoperabilidad MLE.', 'Realizar el proceso dentro del plazo establecido de 10 días desde la emisión de la IC, según la instrucción comunicada en el documento.'],
  },
  {
    id: 'lentes-nna-fuente', type: 'text', tab: 'Documento', order: 70,
    title: 'Documento fuente', color: 'slate', layout_position: 'main',
    content: 'Flujo de derivación de niños, niñas y adolescentes con problemas de viciorefracción e indicación de lentes ópticos. PDF original de dos páginas, disponible en «Abrir PDF». El documento no consigna fecha, autores ni vigencia. El diagrama de esta ficha integra el criterio de mayores de 15 años incluido en la tabla de la segunda página.',
  },
];

async function main() {
  const bytes = await readFile(PDF_PATH);
  const { data: existing, error: findError } = await db.from('topics').select('id,name,published_date').eq('id', TOPIC_ID).maybeSingle();
  if (findError) throw findError;
  const { data: duplicates, error: duplicateError } = await db.from('topics').select('id,name').eq('category_id', CATEGORY_ID).ilike('name', '%refracción%');
  if (duplicateError) throw duplicateError;
  if (duplicates.some(topic => topic.id !== TOPIC_ID)) throw new Error('Ya existe un tema de refracción en Policlínico; revisar antes de insertar.');
  const { data: related, error: relatedError } = await db.from('topics').select('id,name,related_topics').eq('id', RELATED_ID).single();
  if (relatedError) throw relatedError;
  const { data: publicFile } = db.storage.from('files').getPublicUrl(STORAGE_PATH);
  const now = new Date().toISOString();
  const payload = {
    id: TOPIC_ID, name: NAME, title: NAME, category_id: CATEGORY_ID,
    subcategory: 'Oftalmología', status: 'published', order: 120,
    description: 'Derivación de niños, niñas y adolescentes con vicios de refracción e indicación de lentes ópticos: JUNAEB, Programa de Resolutividad / UAPO y Oftalmología HCHM.',
    tipo_contenido: ['flujo_local'], clasificacion_ges: 'No GES', has_local_protocol: false,
    tags: ['Flujo local', 'Oftalmología', 'Pediatría', 'NNA', 'viciorefracción', 'vicios de refracción', 'lentes ópticos', 'JUNAEB', 'UAPO', 'Resolutividad', 'HCHM', 'derivación'],
    published_date: existing?.published_date || now, last_updated: now,
    layout_mode: 'protocol', content_blocks, protocol_file_url: publicFile.publicUrl,
    protocol_objective: 'Orientar la derivación de NNA con problemas de refracción e indicación de lentes ópticos según edad, curso y cobertura.',
    related_topics: [{ topic_id: related.id, label: `${related.name} (otra población)` }],
    related_tools: [],
  };
  console.log(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', topic: NAME, id: TOPIC_ID, category: 'Policlínico / Oftalmología', blocks: content_blocks.length, sourceSha256: createHash('sha256').update(bytes).digest('hex'), existing: Boolean(existing) }, null, 2));
  if (!APPLY) return;

  const { error: uploadError } = await db.storage.from('files').upload(STORAGE_PATH, bytes, { contentType: 'application/pdf', upsert: true });
  if (uploadError) throw uploadError;
  const result = existing
    ? await db.from('topics').update(payload).eq('id', TOPIC_ID).select('id,name').single()
    : await db.from('topics').insert(payload).select('id,name').single();
  if (result.error) throw result.error;

  // Add a clearly scoped pediatric cross-reference without replacing adult GES content.
  const related_topics = [...(related.related_topics || []).filter(link => link.topic_id !== TOPIC_ID), { topic_id: TOPIC_ID, label: 'Lentes en NNA: flujo de derivación pediátrica', type: 'flujo_local' }];
  const { error: linkError } = await db.from('topics').update({ related_topics }).eq('id', RELATED_ID);
  if (linkError) throw linkError;

  const { data: saved, error: verifyError } = await db.from('topics').select('id,name,content_blocks,protocol_file_url,status').eq('id', TOPIC_ID).single();
  if (verifyError) throw verifyError;
  if (JSON.stringify(saved.content_blocks) !== JSON.stringify(content_blocks)) {
    // JSONB may reorder object keys; compare block content through normalized keys.
    for (const block of content_blocks) {
      const actual = saved.content_blocks.find(value => value.id === block.id);
      if (!actual || Object.entries(block).some(([key, value]) => JSON.stringify(actual[key]) !== JSON.stringify(value))) throw new Error(`Verificación fallida: ${block.id}`);
    }
  }
  const response = await fetch(saved.protocol_file_url);
  if (!response.ok) throw new Error(`PDF inaccesible: ${response.status}`);
  const uploaded = Buffer.from(await response.arrayBuffer());
  if (!uploaded.equals(bytes)) throw new Error('El PDF publicado difiere del original.');
  console.log(JSON.stringify({ saved: saved.id, status: saved.status, pdfVerified: true, url: `/TopicDetail?id=${saved.id}` }, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
