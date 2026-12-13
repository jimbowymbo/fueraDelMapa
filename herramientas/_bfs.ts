import { aplicar, acciones, clave } from '../src/logica/logica';
import type { Estado } from '../src/logica/tipos';
import { cargaDatos } from './carga-datos';
const { datos } = cargaDatos();
const [inv, vars] = [["acuarela","bota","caja","compas","contrato","cuaderno","cuerda","dado","dedal","escudo","formulario","fulgencio","guardapelo","insignia","lupa","mapa_nadaquever","mapa_sellado","mochila","pan","pluma","sal","salvoconducto","sapo","sello_entintado","tinta"],["aduana","alc_luz","alc_mapa","alcalde_convencido","bodega_abierta","bota_sacada","caja_abierta","capa_cogida","cartel_profeta","clausula_vista","cogida_caja","cogido_atizador","cogido_pan","cogido_tintero","cogido_vinagre","contratado","dado_ganado","dado_mirado","encargo","frase_cofradia","fulgencio_reducido","gargolas_vencidas","golem_vencido","guardapelo_cogido","impreso_dado","intro","lente_limpia","llegada","lleva_capa","lleva_escudo","mapa_dibujado","oferta_porteo","papeleta_cogida","paso_libre","pose_heroe","rail_libre","ruta_copiada","sabe_avales","sabe_dado","salvo_dado","sello_cogido","tampon_ok","tarro_cogido","trastienda","trol_pagado","turno_cogido","vela_cogida","vera_fuera","vista_plaza_gremio","vista_puerta_ciudad"]];
const s0: Estado = { pantalla: 'alcalde', inv, vars: Object.fromEntries(vars.map((v) => [v, true])), usadas: {}, dlg: null } as any;
const vistos = new Set([clave(s0)]); const cola = [s0]; const vs = new Set<string>();
while (cola.length && vistos.size < 200000) { const u = cola.shift()!; for (const a of acciones(datos, u)) { const t = aplicar(datos, u, a).estado; const k = clave(t); if (!vistos.has(k)) { vistos.add(k); cola.push(t); Object.keys(t.vars).forEach((v) => vs.add(v)); } } }
console.log(vistos.size, [...vs].filter((v) => !vars.includes(v)).sort().join(' '));
