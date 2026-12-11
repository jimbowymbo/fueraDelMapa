# Panel 5 de la intro: Nadaquever igual que en el juego

1. `nb3.py salida.png prompt1.txt fondo_plaza.png fondo_molino.png fondo_mojon.png` (fondos del juego en RGB): vista general con los edificios de la plaza, el molino y el mojón.
2. `nb3.py salida2.png prompt2.txt salida.png`: solo luz de amanecer.
3. `ajusta.py salida2.png intro_5.png`: recorte a 1280×800, baño cálido y bruma por código.
4. `python3 herramientas/pintados.py <carpeta con intro_5.png> intro_5` escribe `arte-manual/fondo_intro_5`.

Modelo `google/nano-banana-3/edit` (clave en FAL_KEY). Coste: 0,105 $ en dos llamadas.
