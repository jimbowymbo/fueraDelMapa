import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Juego instalable y sin conexión: tras la build escribe dist/archivos.json (ruta → [huella, bytes], lo usa la pantalla de carga)
 *  y dist/sw.js (pwa/sw.js con esa lista dentro; cambia en cuanto cambia cualquier archivo, y así el navegador ve que hay versión nueva). */
function pwa(): Plugin {
  let raiz = process.cwd(), dist = 'dist';
  return {
    name: 'fdm-pwa', apply: 'build',
    configResolved(c) { raiz = c.root; dist = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const f: Record<string, [string, number]> = {};
      const anda = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const p = path.join(d, e.name), r = path.relative(dist, p).split(path.sep).join('/');
        if (e.isDirectory()) anda(p); else if (!e.name.startsWith('.') && r !== 'sw.js' && r !== 'archivos.json') { const b = fs.readFileSync(p); f[r] = [createHash('sha1').update(b).digest('hex').slice(0, 12), b.length]; }
      } };
      anda(dist);
      const lista = JSON.stringify(f), v = createHash('sha1').update(lista).digest('hex').slice(0, 12);
      fs.writeFileSync(path.join(dist, 'archivos.json'), JSON.stringify({ v, f }));
      fs.writeFileSync(path.join(dist, 'sw.js'), fs.readFileSync(path.join(raiz, 'pwa/sw.js'), 'utf8').replace('__VERSION__', v).replace('__ARCHIVOS__', lista));
    },
  };
}
// Rutas relativas para que la build funcione servida desde cualquier carpeta.
export default defineConfig({ base: './', plugins: [pwa()], define: { __BUILD__: JSON.stringify((process.env.GITHUB_SHA ?? 'local').slice(0, 7) + ' ' + new Date().toISOString().slice(0, 16)) } });
