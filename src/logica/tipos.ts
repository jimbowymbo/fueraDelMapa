// Tipos de los datos del juego. Todo el contenido vive en public/datos; aquí no hay cadenas de texto.
export type Dir = 'abajo' | 'arriba' | 'izq' | 'der';
export type Cmd =
  | { decir: string; quien?: string }
  | { dar: string }
  | { quitar: string }
  | { set: string; valor?: boolean }
  | { ir: string }
  | { si: string; entonces: Cmd[]; sino?: Cmd[] }
  | { dialogo: string }
  | { sonido: string }
  | { primerplano: string }
  | { muerte: string }
  | { anim: string }
  | { sube: Paso[] } // Elio sube por puntos (x, y, escala total[, orden de dibujo]) sin mirar el suelo pisable
  | { baja: true } // deshace la última subida
  | { salta: [number, number] | [number, number, number] } // Elio aparece en (x, y[, escala total]) sin andar (de un túnel a otro); sin escala vuelve a la de la pantalla y cierra la subida
  | { esperar: number }
  | { estatua: string[] } // los actores se vuelven de piedra y caen a su sitio de estatua (ActorDef.piedra)
  | { disco: true | 'ofrenda' | 'premio' } // puerta redonda (Pantalla.disco): se abre; 'ofrenda' deja el objeto en su bandeja; 'premio' Elio recoge lo de dentro
  | { gira: string } // espejo giratorio (Pantalla.espejos): pasa a su siguiente objetivo y se mira por dónde va la luz
  | { apunta: string } // Elio dice hacia dónde mira ahora ese espejo (Pantalla.espejos.textos.apunta)
  | { rueda: string } // Elio va a la rueda (Pantalla.ruedas) y la gira; «vuelven» = todas a su sitio; «fin» = Elio vuelve al suelo
  | { cartel: string }
  /** Enseña una pieza de decorado marcada con `muestra` (y esconde las otras) hasta salir de la pantalla; no cambia el estado. */
  | { muestra: string }
  /** Elio y el barquero suben a la barca y esta se aleja por el agua (Pantalla.travesia); solo dibujo, no cambia el estado. */
  | { travesia: true }
  /** Un PNJ cruza la pantalla andando hasta (x, y): entra por una puerta (desde) o se va. `arte`: hoja que usa mientras anda. */
  | { camina: string; x: number; y: number; desde?: [number, number]; arte?: string }
  /** Escena corta delante del jugador: oculta los actores de `oculta` y enseña los planos uno tras otro. El estado final lo ponen los comandos siguientes. */
  | { pelicula: Plano[]; oculta?: string[] }
  | { fin: true | string };
export interface Punto {
  id: string; nombre: string; /** Otro nombre mientras se cumple la condición (p. ej. «desconocida» → «Vera Alcotán» al presentarse). */ nombreSi?: { si: string; nombre: string }; rect: [number, number, number, number]; ir: [number, number]; dir?: Dir;
  cursor: 'mirar' | 'coger' | 'hablar' | 'usar' | 'salir';
  si?: string; sprite?: { arte: string; x: number; y: number; base?: number };
  /** Salida: hacia dónde apunta la flecha (si falta, se deduce de la posición). */ flecha?: 'izq' | 'der' | 'arriba' | 'abajo';
  mirar: Cmd[]; usar?: Cmd[]; con?: Record<string, Cmd[]>;
}
export interface ActorDef { id: string; arte: string; x: number; y: number; color: number; si?: string; base?: number; escala?: number; /** dibujado en espejo (mira al otro lado) */ espejo?: boolean;
  /** Sombras propias `[dx, dy, ancho]` desde el punto de apoyo, en unidades de la hoja (p. ej. una por bota), en vez de la elipse única. */ sombras?: [number, number, number][];
  /** Otra hoja mientras se cumple `si` (p. ej. el Notario sin la llave del archivo); cambia en el acto, sin salir de la pantalla. */ arteSi?: { si: string; arte: string };
  /** Figura etérea (el espíritu de Amaro): translúcida, flota sobre su sitio y, al aparecer delante del jugador, sube despacio desde abajo. */ etereo?: boolean;
  /** Hecho estatua: con `si` cumplido está en el suelo (x, y = punto de apoyo), de piedra y girado `giro` grados. */ piedra?: { si: string; x: number; y: number; giro: number; vx?: number } }
export interface Pantalla {
  id: string; nombre: string; fondo: string; mascara: string; musica?: string;
  /** Ruedas que Elio gira: `rect` de la rueda (se rota la elipse inscrita) y `pie` = dónde se planta. Con `abiertas` cumplida se ven giradas. */
  ruedas?: { abiertas: string; lista: Record<string, { rect: [number, number, number, number]; pie: [number, number] }> };
  /** Espejos que Elio gira uno a uno. La luz entra por `origen`, da en `primero` y sigue al objetivo de cada espejo (otro espejo, «puerta» o
   *  «pudo», el espejo del centro, que se la traga). Si llega a la puerta tras pasar por `orden`, se pone `ok`; si llega por otro camino, la puerta
   *  la rechaza y todos vuelven al objetivo 0. La posición de cada espejo vive en Estado.giros y se olvida al salir de la pantalla. */
  espejos?: Espejos;
  capas?: string[]; luz?: number[]; escala: { y0: number; e0: number; y1: number; e1: number; tramos?: [number, number][] };
  /** `escalera`: al llegar andando, Elio baja por estos puntos (como los de «sube», de arriba abajo) hasta la entrada. */
  entradas: Record<string, { x: number; y: number; dir: Dir; escalera?: Paso[] }>;
  puntos: Punto[]; actores?: ActorDef[]; alEntrar?: Cmd[];
  vigias?: { si: string; lista: { x: number; y: number; cx: number; base: number; b: string; f: string }[] }; // estatuas que giran mientras Elio no las mira: «b» de espaldas, «f» de frente; la pose que mira al camino es la del fondo
  decorado?: { arte: string; x: number; y: number; si?: string; base?: number; aparece?: boolean; retira?: boolean; anima?: Tira; /** Oculta hasta el comando `muestra`. */ muestra?: boolean; vuelo?: Tira & { arte: string; s: number; pts: [number, number][] } }[]; // aparece: se materializa al cumplirse «si» delante del jugador; retira: al dejar de cumplirse delante del jugador, sube y se deshace en motas (cadenas que se recogen); anima: tira de n fotogramas en horizontal; vuelo: al dejar de cumplirse «si» delante del jugador, la pieza echa a volar (arte aleteando por la curva pts durante s segundos)
  /** Suelo pisable que solo existe mientras se cumple `si` (un puente que sale): polígonos que se suman a la máscara. */
  suelos?: { si: string; pol: [number, number][] }[];
  /** Puerta redonda (centro x, y y radio r) que se abre con el comando `disco`: el objeto `llave` gira en el ojo, los `cerrojos` se recogen, el
   *  disco gira en el sitio `giro` radianes, se hunde y rueda `dx` hacia un lado, recortado por su hueco. Con `si` cumplido ya está abierta;
   *  cerrada, se ve la del fondo. `ofrenda`: lo que se deja delante (x centro, y base) y ahí se queda. `premio`: lo que hay en la cámara
   *  hasta que está en la bolsa; Elio lo recoge desde `ir`. */
  disco?: { si: string; x: number; y: number; r: number; dx: number; giro?: number; camara: string; arte: string;
    llave?: { obj: string; arte: string }; cerrojos?: { arte: string; en: [number, number][] };
    ofrenda?: { arte: string; x: number; y: number }; premio?: { obj: string; arte: string; x: number; y: number; ir: [number, number] } };
  /** Viaje en barca (comando `travesia`). `agua`: el fondo sin la barca; `barca` y `borda` (su costado de este lado, que tapa las piernas) se
   *  alejan juntos con quienes van dentro, con los pies en `elio` y `pasajero.en`, hasta quedar en `destino` al tamaño `escala`. */
  travesia?: { agua: string; barca: string; borda: string; elio: [number, number]; pasajero: { id: string; en: [number, number] }; destino: [number, number]; escala: number };
  /** Luz según el estado: la primera que se cumple multiplica los colores del fondo y la luz de los personajes (sala a oscuras, etc.). */
  luces?: { si: string; luz: number[] }[];
}
export interface Espejos {
  ok: string; origen: [number, number]; primero: string; orden: string[]; puerta: [number, number]; pudo: [number, number];
  /** `cristal`: donde da la luz; `arte`: hoja de fotogramas (capa_*: x, y, base, fw, fh, n, pasos fotogramas de un objetivo al siguiente). */
  lista: Record<string, { cristal: [number, number]; base: number; arte: string; objetivos: string[] }>;
  textos: { abre: string[]; rechaza: string[]; apunta: Record<string, string> };
}
export interface Objeto { nombre: string; nombreSi?: { si: string; nombre: string }; icono: string; /** Otro icono mientras se cumple la condición (carta abierta, mapa sin lacre). */ iconoSi?: { si: string; icono: string }; mirar: Cmd[]; con?: Record<string, Cmd[]>;
  /** Usar el objeto sobre el propio Elio (ponerse la capa, embrazar el escudo, copiar la pose de la estatuilla). */ elio?: Cmd[] }
export interface Opcion { texto: string; si?: string; unaVez?: boolean; hacer: Cmd[]; ir?: string }
export interface Dialogo { inicio: string; nodos: Record<string, Opcion[]> }
export interface Datos {
  inicio: { pantalla: string; inventario: string[] };
  pantallas: Record<string, Pantalla>; objetos: Record<string, Objeto>; dialogos: Record<string, Dialogo>;
  genericos: { noFunciona: string[]; nadaQueHacer: string[] };
}
export interface Estado {
  pantalla: string; inv: string[]; vars: Record<string, boolean>;
  dlg: { id: string; nodo: string } | null; usadas: Record<string, boolean>; n: number;
  /** Posición (índice del objetivo) de cada espejo giratorio de la pantalla actual; falta = 0. */
  giros?: Record<string, number>;
}
export type Evento =
  | { t: 'decir'; quien: string; clave: string }
  | { t: 'inv'; inv: string[] } | { t: 'refrescar'; vars: Record<string, boolean> }
  | { t: 'ir'; pantalla: string; desde: string }
  | { t: 'sonido'; id: string } | { t: 'primerplano'; arte: string }
  | { t: 'muerte'; clave: string } | { t: 'anim'; id: string } | { t: 'sube'; pts: Paso[] } | { t: 'baja' } | { t: 'salta'; pos: number[] } | { t: 'esperar'; ms: number } | { t: 'estatua'; ids: string[] } | { t: 'disco'; fase: true | 'ofrenda' | 'premio' } | { t: 'rueda'; id: string } | { t: 'espejos'; id: string; desde: number; hasta: number; fin?: 'abre' | 'rechaza' }
  | { t: 'dialogo' } | { t: 'fin'; final?: string } | { t: 'cartel'; clave: string } | { t: 'muestra'; arte: string } | { t: 'travesia' }
  | { t: 'camina'; id: string; x: number; y: number; desde?: [number, number]; arte?: string }
  | { t: 'pelicula'; planos: Plano[]; oculta?: string[] };
export type Accion =
  | { t: 'punto'; id: string; modo: 'usar' | 'mirar' }
  | { t: 'con'; obj: string; punto: string }
  | { t: 'combinar'; a: string; b: string }
  | { t: 'mirarObj'; obj: string }
  | { t: 'elio'; obj: string }
  | { t: 'opcion'; i: number };

/** Plano de una película: hoja `arte` (como la de un actor) con los pies en (x, y), que puede ir hasta `a` en `ms`; `cuadros` se alternan a `fps`.
 *  `s` multiplica la escala de la pantalla (como `escala` del actor), `bote` la hace andar y `espejo` la voltea. */
export interface Plano { arte: string; x: number; y: number; a?: [number, number]; ms: number; s?: number; cuadros?: number[]; fps?: number; bote?: boolean; espejo?: boolean; sonido?: string;
  /** `arte` es una tira de decorado (n fotogramas con la paleta de la pantalla), sin escalar. */ n?: number;
  /** Orden de dibujo si no es el de los pies (p. ej. delante de una capa del fondo). */ orden?: number }
/** Animación en tira: n fotogramas en horizontal a fps por segundo. */
export interface Tira { n: number; fps: number }
/** Punto de una subida por escalera: x, y, escala total y, opcional, el orden de dibujo (y del pie que tapa o no tapa a Elio). */
export type Paso = [number, number, number, number?];
