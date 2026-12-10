// Revisa qué se mueve en las zonas animadas de los fondos (efectos.json, campo «m»: ver src/motor/mascara-efectos.ts).
// Uso: npx tsx herramientas/mascaras-efectos.ts <carpeta de salida> [pantalla ...]
// Por cada zona que se deforma escribe <pantalla>_<n>.png: a la izquierda el fondo, a la derecha lo que se mueve en rojo
// (y en gris lo que queda quieto; en el agua cuenta también la condición de color azulado del shader), con el rectángulo de la zona y un margen alrededor.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { mascaraZona, type MascaraZona } from '../src/motor/mascara-efectos';

const raiz = join(import.meta.dirname, '..'), salida = process.argv[2], solo = process.argv.slice(3);
if (!salida) throw new Error('uso: tsx herramientas/mascaras-efectos.ts <salida> [pantalla ...]');
mkdirSync(salida, { recursive: true });
const fx: Record<string, { t: string; rect?: [number, number, number, number]; m?: MascaraZona }[]> = JSON.parse(readFileSync(join(raiz, 'public/datos/efectos.json'), 'utf8'));
const MUEVE = new Set(['agua', 'cuelga', 'hierba', 'llama', 'bandera', 'lava']);
let n = 0;
for (const [id, lista] of Object.entries(fx)) {
  if (solo.length && !solo.includes(id)) continue;
  const zonas = lista.map((e, i) => [e, i] as const).filter(([e]) => MUEVE.has(e.t) && e.rect); if (!zonas.length) continue;
  const fondo = JSON.parse(readFileSync(join(raiz, 'public/datos/pantallas', id + '.json'), 'utf8')).fondo as string;
  const png = PNG.sync.read(readFileSync(join(raiz, 'arte-manual', fondo + '.png')), { skipRescale: true });
  const img = { w: png.width, h: png.height, d: new Uint8Array(png.width * png.height) }; for (let i = 0; i < img.d.length; i++) img.d[i] = png.data[i * 4];
  const pal: number[][] = JSON.parse(readFileSync(join(raiz, 'arte-manual', fondo + '.pal.json'), 'utf8'));
  for (const [e, i] of zonas) {
    const mov = new Uint8Array(1280 * 800).fill(255); if (e.m) mascaraZona(mov, img, pal, e.rect!, e.m);
    const [rx, ry, rw, rh] = e.rect!, M = 6, X0 = Math.max(0, (rx - M) * 4), Y0 = Math.max(0, (ry - M) * 4), X1 = Math.min(1280, (rx + rw + M) * 4), Y1 = Math.min(800, (ry + rh + M) * 4), W = X1 - X0, H = Y1 - Y0;
    const o = new PNG({ width: W * 2 + 4, height: H });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gx = X0 + x, gy = Y0 + y, c = pal[img.d[Math.floor(gy * img.h / 800) * img.w + Math.floor(gx * img.w / 1280)] - 1] ?? [0, 0, 0];
      const enZona = gx >= rx * 4 && gx < (rx + rw) * 4 && gy >= ry * 4 && gy < (ry + rh) * 4, marco = enZona && (gx === rx * 4 || gy === ry * 4 || gx === (rx + rw) * 4 - 1 || gy === (ry + rh) * 4 - 1);
      const pon = (px: number, r: number, g: number, b: number) => { const k = (y * o.width + px) * 4; o.data[k] = r; o.data[k + 1] = g; o.data[k + 2] = b; o.data[k + 3] = 255; };
      pon(x, c[0], c[1], c[2]);
      if (marco) pon(W + 4 + x, 255, 255, 0);
      else if (!enZona) pon(W + 4 + x, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35);
      else if (mov[gy * 1280 + gx] && (e.t !== 'agua' || (c[2] / 255 > c[0] / 255 + 0.03 && c[2] / 255 > c[1] / 255 - 0.06))) pon(W + 4 + x, c[0] * 0.45 + 140, c[1] * 0.45, c[2] * 0.45);
      else { const l = (c[0] + c[1] + c[2]) / 3; pon(W + 4 + x, l * 0.8, l * 0.8, l * 0.8); }
    }
    writeFileSync(join(salida, `${id}_${i}.png`), PNG.sync.write(o)); n++;
  }
}
console.log(`${n} zonas en ${salida}`);
