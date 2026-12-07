// Decodificador mínimo de PNG de grises de 8 bits. Se decodifica a mano, sin <img> ni canvas,
// para que ningún gestor de color del navegador pueda alterar los índices de paleta.
export interface Imagen { w: number; h: number; d: Uint8Array }
export async function decodificaPNG(buf: ArrayBuffer): Promise<Imagen> {
  const b = new Uint8Array(buf), v = new DataView(buf);
  let p = 8, w = 0, h = 0; const idat: Uint8Array[] = [];
  while (p < b.length) {
    const n = v.getUint32(p), tipo = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (tipo === 'IHDR') { w = v.getUint32(p + 8); h = v.getUint32(p + 12); if (b[p + 16] !== 8 || b[p + 17] !== 0 || b[p + 20] !== 0) throw new Error('PNG no admitido: se esperan grises de 8 bits sin entrelazado'); }
    else if (tipo === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + n));
    p += 12 + n;
  }
  const crudo = new Uint8Array(await new Response(new Blob(idat as BlobPart[]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const d = new Uint8Array(w * h), paeth = (a: number, bb: number, c: number) => { const q = a + bb - c, pa = Math.abs(q - a), pb = Math.abs(q - bb), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; };
  for (let y = 0; y < h; y++) {
    const f = crudo[y * (w + 1)], o = y * (w + 1) + 1;
    for (let x = 0; x < w; x++) {
      const a = x ? d[y * w + x - 1] : 0, up = y ? d[(y - 1) * w + x] : 0, c = x && y ? d[(y - 1) * w + x - 1] : 0;
      d[y * w + x] = (crudo[o + x] + (f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : f === 4 ? paeth(a, up, c) : 0)) & 255;
    }
  }
  return { w, h, d };
}
