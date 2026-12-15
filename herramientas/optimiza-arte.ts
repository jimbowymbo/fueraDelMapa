// Recomprime sin pérdida los PNG de public/arte (oxipng): mismos índices de paleta, grises de 8 bits (lo único que admite src/motor/png.ts).
// Cada archivo se comprueba píxel a píxel contra el original antes de sustituirlo. Se ejecuta tras genera-arte.ts (npm run arte).
import { losslessCompressPng } from '@napi-rs/image';
import { PNG } from 'pngjs';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'arte');
const archivos = readdirSync(dir).filter((f) => f.endsWith('.png'));
let antes = 0, despues = 0, cambiados = 0, n = 0;
const cola = [...archivos];
async function trabaja() {
  for (let f; (f = cola.pop()); ) {
    const ruta = join(dir, f), orig = readFileSync(ruta); antes += orig.length; despues += orig.length;
    const nuevo = Buffer.from(await losslessCompressPng(orig, { bitDepthReduction: false, colorTypeReduction: false, paletteReduction: false, grayscaleReduction: false, fixErrors: true }));
    if (nuevo.length >= orig.length) continue;
    const a = PNG.sync.read(orig), b = PNG.sync.read(nuevo);
    if (nuevo[24] !== 8 || nuevo[25] !== 0 || nuevo[28] !== 0 || a.width !== b.width || a.height !== b.height || Buffer.compare(a.data, b.data) !== 0) { console.error('NO se sustituye (cambiaría los píxeles o el formato):', f); continue; }
    writeFileSync(ruta, nuevo); despues -= orig.length - nuevo.length; cambiados++;
  }
  n++;
}
await Promise.all(Array.from({ length: 4 }, trabaja));
console.log(`arte optimizado: ${cambiados}/${archivos.length} PNG, ${(antes / 1e6).toFixed(1)} → ${(despues / 1e6).toFixed(1)} MB`);
