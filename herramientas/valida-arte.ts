// Valida los archivos de arte-manual/ que sustituyen al arte generado.
// Reglas: el nombre debe existir en el manifiesto; PNG de grises de 8 bits sin entrelazado
// (valor de gris = índice de paleta, 0 = transparente); mismas medidas que el original;
// los fondos no pueden tener píxeles transparentes y las máscaras solo usan 0 y 1.
import { PNG } from 'pngjs';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const manual = process.argv[2] ?? join(raiz, 'arte-manual'), rutaMan = join(raiz, 'public', 'arte', 'manifiesto.json');
if (!existsSync(rutaMan)) { console.error('Falta public/arte/manifiesto.json: ejecuta antes `npm run arte`.'); process.exit(1); }
const man = JSON.parse(readFileSync(rutaMan, 'utf8')) as Record<string, { archivo: string; w: number; h: number }>;
const porArchivo = new Map(Object.entries(man).map(([id, m]) => [m.archivo, { id, ...m }]));
const archivos = existsSync(manual) ? readdirSync(manual).filter((f) => f.toLowerCase().endsWith('.png')) : [];
let errores = 0;
for (const f of archivos) {
  const fallos: string[] = [], m = porArchivo.get(f), b = readFileSync(join(manual, f));
  if (!m) fallos.push('no hay ninguna pieza con ese nombre en el manifiesto');
  if (b.length < 29 || b.readUInt32BE(0) !== 0x89504e47) fallos.push('no es un PNG');
  else {
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20), bits = b[24], tipo = b[25], entrelazado = b[28];
    if (tipo !== 0 || bits !== 8) fallos.push(`debe ser de grises de 8 bits (tiene tipo de color ${tipo}, ${bits} bits)`);
    if (entrelazado) fallos.push('no puede estar entrelazado');
    if (m && (w !== m.w || h !== m.h)) fallos.push(`mide ${w}x${h} y debe medir ${m.w}x${m.h}`);
    if (!fallos.length && m) {
      const d = PNG.sync.read(b).data; let ceros = 0, fuera = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] === 0) ceros++; if (d[i] > 1) fuera++; }
      if (m.id.startsWith('fondo_') && ceros) fallos.push(`un fondo no puede tener píxeles de índice 0 (tiene ${ceros})`);
      if (m.id.startsWith('mascara_') && fuera) fallos.push(`una máscara solo usa los índices 0 y 1 (tiene ${fuera} píxeles con otros)`);
    }
  }
  console.log(fallos.length ? `MAL   ${f}: ${fallos.join('; ')}` : `bien  ${f}`); if (fallos.length) errores++;
}
console.log(`${archivos.length} archivos revisados, ${errores} con errores`);
process.exit(errores ? 1 : 0);
