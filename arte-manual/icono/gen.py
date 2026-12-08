import os, sys, json, urllib.request
EST=("Cartoon illustration style with very bold thick dark ink outlines and cel shading, rich saturated colours, humorous heroic-fantasy 1990s adventure game. "
     "Simple, iconic, readable at tiny sizes: one big centred subject with a strong silhouette filling about 80 percent of the frame, few details, no text, no letters, no numbers, no signature.")
V={
 "a":"Square app icon: a rolled-open old parchment map seen from the front, its right edge torn off; a red dotted route line runs across the map and continues off the torn edge into empty space, ending in a big red X. The flat solid deep midnight-blue background fills the entire image edge to edge: full-bleed square, NO rounded corners, no border, no frame, no white margin.",
 "b":"Square app icon: a big golden compass rose drawn on a small torn piece of parchment, with a large red X mark, and a white quill pen crossing it diagonally. The flat solid deep midnight-blue background fills the entire image edge to edge: full-bleed square, NO rounded corners, no border, no frame, no white margin.",
 "c":"Square app icon: a worn leather boot stepping off the torn edge of an old parchment map into a starry void, a red dotted footstep trail behind it on the map. The flat solid deep midnight-blue background fills the entire image edge to edge: full-bleed square, NO rounded corners, no border, no frame, no white margin.",
 "d":"Square app icon: a folded old parchment map with a round hole torn through its middle, a curious young man's eye and messy brown hair peeking through the hole; a red dotted route line on the map. Background: solid deep teal-green square.",
}
for k in sys.argv[1:]:
    b={'prompt':V[k]+" "+EST,'image_size':{'width':1024,'height':1024},'output_format':'png','seed':int(os.environ.get('SEED','1208')),'safety_tolerance':'2'}
    r=urllib.request.Request('https://fal.run/fal-ai/flux-2-pro',json.dumps(b).encode(),{'Authorization':'Key '+os.environ['FAL_KEY'],'Content-Type':'application/json'})
    with urllib.request.urlopen(r,timeout=300) as f: d=json.load(f); u=f.headers.get('x-fal-billable-units')
    urllib.request.urlretrieve(d['images'][0]['url'],f'/home/user/icono/out/{k}{os.environ.get("SEED","")}.png'); print(k,u,flush=True)
