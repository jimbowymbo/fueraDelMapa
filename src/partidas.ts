// Pasar partidas guardadas de un dispositivo a otro, sin servidor: «Exportar partidas» da un código de texto
// (y, según el navegador, compartir o guardar en archivo); «Importar partidas» lo pega o abre el archivo en el otro.
// El código es FDM1. + base64url(deflate(JSON {v:1, h:{hueco: partida}})); FDM0. si el navegador no sabe comprimir.
import type { Juego } from './motor/juego';
import { carta } from './carta';

const HUECOS = 4, CLAVE = (n: number) => 'fdm.partida.' + n;

const TX: Record<string, Record<string, string>> = {
  es: {
    exp: 'Exportar partidas', imp: 'Importar partidas',
    expTexto: 'Este código lleva tus partidas guardadas (%1). En el otro dispositivo abre el juego, entra en <b>Cargar partida</b> y elige <b>Importar partidas</b>.',
    nada: 'En este dispositivo no hay ninguna partida guardada.',
    copiar: 'Copiar código', copiado: 'Código copiado.', noCopia: 'No se ha podido copiar: mantén pulsado el código y cópialo a mano.',
    compartir: 'Enviar…', archivo: 'Guardar archivo', cerrar: 'Cerrar', cancelar: 'Cancelar',
    impTexto: 'Pega aquí el código que has copiado en el otro dispositivo, o abre el archivo de partidas.',
    pegar: 'Pegar', abrir: 'Abrir archivo', importar: 'Importar', siImportar: 'Sí, importar',
    malo: 'Ese código no es de partidas de «Fuera del mapa» o está incompleto.',
    confirma: 'Se van a poner estas partidas:', sustituye: 'Lo que haya ahora en esos huecos de este dispositivo se perderá.',
    hecho: 'Partidas importadas. Ya puedes cargarlas.', hueco: 'Hueco %1: %2', vacio: 'vacío',
  },
  en: {
    exp: 'Export saves', imp: 'Import saves',
    expTexto: 'This code holds your saved games (%1). On the other device open the game, go to <b>Load game</b> and choose <b>Import saves</b>.',
    nada: 'There are no saved games on this device.',
    copiar: 'Copy code', copiado: 'Code copied.', noCopia: 'Could not copy: press and hold the code and copy it by hand.',
    compartir: 'Send…', archivo: 'Save file', cerrar: 'Close', cancelar: 'Cancel',
    impTexto: 'Paste the code you copied on the other device here, or open the saves file.',
    pegar: 'Paste', abrir: 'Open file', importar: 'Import', siImportar: 'Yes, import',
    malo: 'That code is not a «Fuera del mapa» save, or it is incomplete.',
    confirma: 'These saves will be added:', sustituye: 'Whatever is in those slots on this device now will be lost.',
    hecho: 'Saves imported. You can load them now.', hueco: 'Slot %1: %2', vacio: 'empty',
  },
};

const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const de64 = (s: string) => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); };
const pasa = async (b: Uint8Array, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(t)).arrayBuffer());

export async function codifica(h: Record<string, unknown>) {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, h }));
  if (typeof CompressionStream === 'undefined') return 'FDM0.' + b64(json);
  return 'FDM1.' + b64(await pasa(json, new CompressionStream('deflate-raw')));
}
export async function descodifica(codigo: string): Promise<Record<string, any> | null> {
  try {
    const c = codigo.replace(/\s+/g, ''), m = /FDM([01])\.([A-Za-z0-9_-]+)/.exec(c); if (!m) return null;
    let b = de64(m[2]); if (m[1] === '1') b = await pasa(b, new DecompressionStream('deflate-raw'));
    const d = JSON.parse(new TextDecoder().decode(b)); if (d?.v !== 1 || typeof d.h !== 'object') return null;
    return d.h;
  } catch { return null; }
}

export function preparaPartidas(juego: Juego) {
  const t = () => TX[juego.idioma] ?? TX.es;
  const F = (s: string, ...a: string[]) => a.reduce((r, v, i) => r.replace('%' + (i + 1), v), s);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const lugar = (g: any) => juego.T(juego.datos.pantallas[g?.estado?.pantalla]?.nombre ?? '');
  const valida = (g: any) => g && typeof g === 'object' && g.estado && typeof g.estado.pantalla === 'string' && juego.datos.pantallas[g.estado.pantalla] && Array.isArray(g.estado.inv) && typeof g.x === 'number' && typeof g.y === 'number';

  juego.partidas = {
    exporta: async () => {
      const T = t(), h: Record<string, unknown> = {};
      for (let n = 1; n <= HUECOS; n++) { try { const g = JSON.parse(localStorage.getItem(CLAVE(n)) ?? 'null'); if (g) h[n] = g; } catch { /* hueco roto: se salta */ } }
      const n = Object.keys(h);
      if (!n.length) { carta(`<h2>${T.exp}</h2><p>${T.nada}</p><div class="botones"><button type="button" data-cierra>${T.cerrar}</button></div>`); return; }
      const codigo = await codifica(h), lista = n.map((k) => F(T.hueco, k, lugar(h[k]))).join(', ');
      const puedeEnviar = typeof navigator.share === 'function';
      const c = carta(`<h2>${T.exp}</h2><p>${F(T.expTexto, esc(lista))}</p><textarea class="codigo" readonly rows="4" spellcheck="false">${codigo}</textarea><p class="estado"></p>
        <div class="botones"><button type="button" class="copiar">${T.copiar}</button>${puedeEnviar ? `<button type="button" class="enviar">${T.compartir}</button>` : ''}<button type="button" class="archivo">${T.archivo}</button><button type="button" class="seg" data-cierra>${T.cerrar}</button></div>`);
      const ta = c.$<HTMLTextAreaElement>('textarea'), estado = c.$('.estado');
      ta.addEventListener('focus', () => ta.select());
      c.$('.copiar').onclick = async () => {
        try { await navigator.clipboard.writeText(codigo); estado.textContent = T.copiado; }
        catch { ta.focus(); ta.select(); try { estado.textContent = document.execCommand('copy') ? T.copiado : T.noCopia; } catch { estado.textContent = T.noCopia; } }
      };
      c.velo.querySelector<HTMLElement>('.enviar')?.addEventListener('click', () => { void navigator.share({ title: 'Fuera del mapa', text: codigo }).catch(() => {}); });
      c.$('.archivo').onclick = () => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([codigo + '\n'], { type: 'text/plain' }));
        a.download = 'fuera-del-mapa-partidas.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      };
    },
    importa: () => {
      const T = t(), puedePegar = typeof navigator.clipboard?.readText === 'function';
      const c = carta(`<h2>${T.imp}</h2><p>${T.impTexto}</p><textarea class="codigo" rows="4" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="FDM1.…"></textarea><p class="estado"></p>
        <div class="botones">${puedePegar ? `<button type="button" class="pegar">${T.pegar}</button>` : ''}<button type="button" class="abrir">${T.abrir}</button><button type="button" class="importar">${T.importar}</button><button type="button" class="seg" data-cierra>${T.cancelar}</button></div>
        <input type="file" accept=".txt,.fdm,text/plain" hidden>`);
      const ta = c.$<HTMLTextAreaElement>('textarea'), estado = c.$('.estado'), fichero = c.$<HTMLInputElement>('input[type=file]');
      c.velo.querySelector<HTMLElement>('.pegar')?.addEventListener('click', async () => { try { ta.value = await navigator.clipboard.readText(); } catch { ta.focus(); } });
      c.$('.abrir').onclick = () => fichero.click();
      fichero.onchange = async () => { const f = fichero.files?.[0]; if (f) ta.value = await f.text(); };
      c.$('.importar').onclick = async () => {
        const h = await descodifica(ta.value), buenos = h ? Object.entries(h).filter(([k, g]) => +k >= 1 && +k <= HUECOS && valida(g)) : [];
        if (!buenos.length) { estado.textContent = T.malo; return; }
        const lista = buenos.map(([k, g]) => `<li>${esc(F(T.hueco, k, lugar(g)))}${localStorage.getItem(CLAVE(+k)) ? ' ⚠' : ''}</li>`).join('');
        const pisa = buenos.some(([k]) => localStorage.getItem(CLAVE(+k)));
        c.cierra();
        const d = carta(`<h2>${T.imp}</h2><p>${T.confirma}</p><ul>${lista}</ul>${pisa ? `<p class="nota">⚠ ${T.sustituye}</p>` : ''}<p class="estado"></p>
          <div class="botones"><button type="button" class="si">${T.siImportar}</button><button type="button" class="seg" data-cierra>${T.cancelar}</button></div>`);
        d.$('.si').onclick = () => {
          try { for (const [k, g] of buenos) localStorage.setItem(CLAVE(+k), JSON.stringify(g)); }
          catch { d.$('.estado').textContent = T.malo; return; }
          d.cierra(); carta(`<h2>${T.imp}</h2><p>${T.hecho}</p><div class="botones"><button type="button" data-cierra>${T.cerrar}</button></div>`);
        };
      };
    },
  };
}
