// Paleta maestra de 256 colores. Índice 0 = transparente.
// Rampas de 8 tonos (oscuro -> claro) y rangos reservados para ciclos e interfaz.
function hsl(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
// tono, saturación, luz mínima, luz máxima, giro de tono hacia la luz
const RAMPAS: [string, number, number, number, number, number][] = [
  ['piedra', 220, 8, 14, 78, 20], ['piel', 22, 48, 28, 82, 12], ['madera', 26, 45, 12, 62, 14],
  ['hierba', 105, 45, 14, 66, -30], ['cielo', 212, 60, 28, 88, -20], ['metal', 205, 16, 16, 86, 10],
  ['magia', 275, 60, 16, 80, 30], ['teja', 8, 60, 16, 66, 16], ['oro', 44, 80, 22, 80, 12],
  ['tierra', 34, 38, 14, 68, 10], ['tela', 222, 48, 14, 66, -14], ['bosque', 140, 40, 8, 46, -30],
  ['papel', 42, 42, 36, 92, 6], ['fuego', 22, 92, 22, 76, 30], ['carmin', 345, 58, 16, 72, 10],
  ['noche', 236, 46, 5, 40, -16], ['agua', 186, 52, 16, 72, -16], ['cuero', 14, 44, 10, 52, 12],
  ['calido', 30, 12, 16, 80, 8], ['verdegris', 160, 22, 16, 70, -10], ['vino', 320, 40, 12, 58, 14],
  ['arena', 48, 44, 30, 86, 4], ['pizarra', 250, 16, 10, 60, -10], ['musgo', 78, 40, 12, 58, -14],
  ['hueso', 50, 18, 30, 92, 0], ['sombra', 260, 24, 3, 30, -20], ['oliva', 62, 34, 12, 56, -8],
];
export const INICIO_RAMPAS = 8;
export const R: Record<string, number> = {};
export const PALETA: [number, number, number][] = [];
for (let i = 0; i < 256; i++) PALETA.push([0, 0, 0]);
PALETA[1] = [8, 8, 12]; PALETA[2] = [250, 250, 245];
RAMPAS.forEach(([n, h, s, l0, l1, giro], k) => {
  const b = INICIO_RAMPAS + k * 8; R[n] = b;
  for (let i = 0; i < 8; i++) { const t = i / 7; PALETA[b + i] = hsl(h + giro * t, s * (1 - 0.25 * t * t), l0 + (l1 - l0) * t); }
});
// Rangos de ciclo de color (el motor rota estas entradas)
export const CICLOS = { agua: [224, 8], fuego: [232, 8], magia: [240, 8] } as const;
for (let i = 0; i < 8; i++) {
  const t = i / 7, o = Math.sin(t * Math.PI);
  PALETA[224 + i] = hsl(196 - 10 * o, 55, 34 + 26 * o);
  PALETA[232 + i] = hsl(14 + 34 * o, 95, 38 + 30 * o);
  PALETA[240 + i] = hsl(268 + 40 * o, 70, 36 + 34 * o);
}
// Interfaz y texto (fijos)
export const UI = { negro: 248, blanco: 249, amarillo: 250, cian: 251, verde: 252, rosa: 253, naranja: 254, gris: 255 };
PALETA[248] = [0, 0, 0]; PALETA[249] = [255, 255, 255]; PALETA[250] = [255, 232, 96]; PALETA[251] = [110, 230, 240];
PALETA[252] = [130, 235, 120]; PALETA[253] = [255, 150, 200]; PALETA[254] = [255, 170, 70]; PALETA[255] = [170, 170, 180];
