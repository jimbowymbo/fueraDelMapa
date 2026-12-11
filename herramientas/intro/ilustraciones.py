#!/usr/bin/env python3
"""Ilustraciones de la intro con FLUX.2 pro. Uso: gen_intro.py <salida> [id...]. Clave en FAL_KEY."""
import os, sys, json, urllib.request, concurrent.futures as cf
sys.path.insert(0, '/mnt/project-files/juego/flux'); import gen
P = '/mnt/project-files/juego/flux/personajes'
ESTILO = ("Rendering style: richly detailed cartoon illustration with bold dark ink outlines, smooth cel shading, dramatic directional lighting with deep coloured shadows and warm glowing light sources, "
 "chunky detailed stone, slate, plaster and timber textures, rich saturated colours, clean surfaces without paper grain. "
 "Give it a crooked storybook look: roofs sag, walls and chimneys lean, beams bend and furniture is wonky. Slightly humorous heroic-fantasy world. "
 "Full-screen cinematic intro illustration for a classic 1990s point-and-click adventure game, wide 16:10 composition, like a storybook prologue painting. "
 "Every board, plaque, banner, label, book page and sheet is bare and blank, with no writing, letters, numbers or symbols anywhere in the image.")
DIOSES = "three referee-gods in black and white striped shirts: a severe grey-haired woman with a whistle and a rulebook, a jolly plump man with a die-shaped hat, and a thin bald man with an abacus"
ELIO = "a slim young apprentice mapmaker of about 19 with messy chestnut-brown hair, a loose green shirt with rolled sleeves, brown trousers, boots and a leather satchel"
ORSOLO = "an old bald mapmaker with a white beard, round spectacles and a wine-red waistcoat, with a plaster cast on one leg and a wooden crutch"
L = [
 {'id': 'intro_1', 'escena': f"The realm of the gods above the clouds under a deep starry cosmic sky: a colossal round table covered in green felt painted with a map of one single invented crooked continent with a river, mountains, a swamp, a forest and tiny towns, surrounded by small islands, nothing like the real Earth. Around it, {DIOSES}, huge as giants, lean over the table; the jolly one has just thrown two enormous ivory dice that tumble in mid-air above the map, casting long shadows over the tiny towns. Awe-inspiring and funny."},
 {'id': 'intro_2', 'escena': "The pompous marble hall of the Heroes' Guild with too many columns: a single tiny clerk window where a bored clerk with sleeve garters stamps a document three times; an absurdly long queue of hopeful heroes winds through the hall and out of sight: a knight in dented armour, a muscular barbarian holding a numbered ticket, a wizard with a very long beard, a nervous elf archer; towers of paperwork everywhere; a big round stained-glass window shaped like a die face lights the scene. Bureaucratic satire."},
 {'id': 'intro_3', 'ref': '/mnt/project-files/juego/flux/camara_durmiente.png', 'escena': "Redraw this vast underground chamber as a moody cinematic establishing shot from a lower, more dramatic angle: the giant stone bed with the huge body completely covered by the pale shroud, no face or hair showing, heavy chains, candles nearly burnt out, cobwebs, deep blue-green darkness and a single shaft of cold light falling on the shroud. Ominous but with a touch of humour: a tiny 'do not disturb' style blank wooden board hangs from one chain. No people other than the shrouded sleeper."},
 {'id': 'intro_4', 'escena': "Top-down view of a large old parchment map of a crooked fantasy kingdom spread on a wooden desk by candlelight: hand-drawn mountains, rivers, forests, a port city, castles and roads, a compass rose without letters, with a quill, an ink pot and brass dividers lying on it. In the middle of the map, where several roads meet in a valley, there is a conspicuously empty blank spot of bare parchment with only a small brown damp stain, the roads simply stop at its edge. Mysterious and witty."},
 # intro_5 ya no sale de aquí: se rehízo con los fondos del juego (herramientas/intro/nadaquever).
 {'id': 'intro_5', 'escena': "Dawn over a tiny crooked half-timbered village hidden in a deep green valley that no map shows: a lopsided water mill on a stream, a sagging tavern with a bare blank wooden sign, a small town square, and a narrow crooked mapmaker's workshop with a little tower and one lit attic window; morning mist, chimney smoke. In the foreground the dirt road leaves the village past a single plain smooth uncarved stone boundary marker, beyond which the road fades into blank mist. Cosy, tender, slightly humorous."},
 {'id': 'intro_6', 'refs': [f'{P}/elio/frente_quieto.png', f'{P}/orsolo.png'], 'escena': f"Interior of a cramped, crooked mapmaker's workshop full of rolled maps, shelves and a rolling ladder. Elio, the young man of image 1 ({ELIO}), sits at a tilted drawing desk by a round window, chin in hand, doodling little winged lizards in the margins of a map while gazing dreamily out of the window at far blue mountains on the horizon. Behind him, in the doorway, Orsolo, the old man of image 2 ({ORSOLO}), red-faced, waves his crutch and shouts. Warm morning light streams in. Funny and endearing. Keep both characters' faces, hair, clothes and colours exactly as in the reference images."},
]
def uno(e, salida, semilla):
    p = f"{e['escena']} {ESTILO}"; cuerpo = {'prompt': p, 'image_size': {'width': 1280, 'height': 800}, 'output_format': 'png', 'seed': semilla, 'safety_tolerance': '2'}
    refs = e.get('refs') or ([e['ref']] if e.get('ref') else [])
    if refs:
        cuerpo['image_urls'] = [gen.uri(r, (1280, 800) if e.get('ref') else None) for r in refs]; modelo = 'fal-ai/flux-2-pro/edit'
    else: modelo = 'fal-ai/flux-2-pro'
    d, u = gen.llama(modelo, cuerpo); urllib.request.urlretrieve(d['images'][0]['url'], salida)
    return {'id': e['id'], 'semilla': semilla, 'archivo': os.path.basename(salida), 'modelo': modelo, 'prompt': p, 'unidades': float(u or 0)}
if __name__ == '__main__':
    dst = sys.argv[1]; sel = sys.argv[2:]; os.makedirs(dst, exist_ok=True)
    semillas = [int(s) for s in os.environ.get('SEMILLAS', '1208,77').split(',')]
    trabajos = [(e, s) for e in L if not sel or e['id'] in sel for s in semillas]
    res = []
    with cf.ThreadPoolExecutor(6) as ex:
        fs = {ex.submit(uno, e, os.path.join(dst, f"{e['id']}_{s}.png"), s): (e['id'], s) for e, s in trabajos}
        for f in cf.as_completed(fs):
            try: r = f.result(); res.append(r); print('ok', r['archivo'], r['unidades'], flush=True)
            except BaseException as x: print('FALLO', fs[f], str(x)[:300], flush=True)
    log = os.path.join(dst, '_log.json'); prev = json.load(open(log)) if os.path.exists(log) else []
    json.dump(prev + res, open(log, 'w'), ensure_ascii=False, indent=1)
