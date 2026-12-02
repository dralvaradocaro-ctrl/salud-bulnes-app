import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Lee datos literales; nunca ejecuta el JavaScript del sitio externo.
const path = process.argv[2];
if (!path) throw new Error('Uso: node scripts/import-receta-minsal.mjs /ruta/app.js');
const source = await readFile(path, 'utf8');
const literal = '"(?:[^"\\\\]|\\\\.)*"';
const pattern = new RegExp('\\{display:(' + literal + '),condicion_de_venta:(' + literal + ')\\}', 'g');
const registros = [...source.matchAll(pattern)].map(match => ({
  nombre: JSON.parse(match[1]),
  condicionVenta: JSON.parse(match[2]),
}));
if (registros.length < 3000) throw new Error('La estructura o el tamaño de la fuente cambió; revisar antes de importar.');
const datos = {
  fuente: 'https://prescripcion-receta.minsal.cl/js/app.js',
  fechaExtraccion: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(new Date()),
  sha256: createHash('sha256').update(source).digest('hex'),
  descripcion: 'Lista incrustada para consulta de condición de venta; no representa una sincronización con el catálogo completo de Semantikos.',
  registros,
};
await writeFile(new URL('../src/data/recetaMinsal.json', import.meta.url), JSON.stringify(datos, null, 2) + '\n');
console.log(`Importados ${registros.length} registros de la lista pública MINSAL.`);
