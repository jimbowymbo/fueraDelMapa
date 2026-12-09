import { Juego } from './motor/juego';
import { preparaInstalacion } from './instala';
type Carga = { suma: (u: string, n: number) => void; listo: () => void; error: (e: unknown) => void };
const pc = (window as unknown as { fdmCarga?: Carga }).fdmCarga;
const juego = new Juego(document.getElementById('juego') as HTMLCanvasElement);
juego.alTraer = (u, n) => pc?.suma(u, n);
preparaInstalacion(juego);
void juego.carga().then(() => { (window as unknown as { __fdm: Juego }).__fdm = juego; pc?.listo(); }, (e) => { console.error(e); pc?.error(e); });
