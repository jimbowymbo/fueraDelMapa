import { Juego } from './motor/juego';
const juego = new Juego(document.getElementById('juego') as HTMLCanvasElement);
void juego.carga().then(() => { (window as unknown as { __fdm: Juego }).__fdm = juego; });
