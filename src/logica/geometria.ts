// Geometría pura, compartida por el navegador y el verificador.
/** ¿Está (x, y) dentro del polígono? */
export function dentro(pol: [number, number][], x: number, y: number) {
  let si = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si; }
  return si;
}
