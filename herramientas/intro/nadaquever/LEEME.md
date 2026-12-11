# Panel 6 de la intro (antes 5; el 11 dic se añadió la viñeta 2): Nadaquever igual que en el juego

1. `nb3.py salida.png prompt1.txt fondo_plaza.png fondo_molino.png fondo_mojon.png` (fondos del juego en RGB): vista general con los edificios de la plaza, el molino y el mojón.
2. `nb3.py salida2.png prompt2.txt salida.png`: solo luz de amanecer.
3. `ajusta.py salida2.png intro_5.png`: recorte a 1280×800, baño cálido y bruma por código.
4. `python3 herramientas/pintados.py <carpeta con intro_5.png> intro_5` escribe `arte-manual/fondo_intro_5`.

Modelo `google/nano-banana-3/edit` (clave en FAL_KEY). Coste: 0,105 $ en dos llamadas.

## Retoque del 11 dic: el camino del mojón
5. `nb3.py v3.png prompt3.txt intro_5.png ref-mojon-juego.png` (captura de la pantalla del mojón con la barrera cerrada): dos casas, barrera cerrada y mojón al fondo del camino de la derecha. Se pega solo lo que cambió (diferencia > 60 en x ≥ 960, y 200-430).
6. `nb3.py v4.png prompt4.txt paso1.png`: quita el mojón repetido de la esquina de abajo a la derecha; se pega solo esa caja.
7. `cuantiza.py intro_5.png` en vez de pintados.py: paleta afinada con k-means para que los tejados rojos no salgan marrones.
Coste del retoque: 0,124 $ en dos llamadas.
