import os, sys, json, urllib.request, concurrent.futures as cf
KEY=os.environ["FAL_KEY"]; EP="fal-ai/stable-audio-3/small/music/text-to-audio"
BASE=("Early 1990s PC adventure game soundtrack, played by a vintage General MIDI wavetable sound module: thin synthetic sampled orchestra, "
"simple sequenced MIDI arrangement, quantized notes, dry mix, instrumental. ")
P=BASE+("Storybook prologue overture for a humorous heroic-fantasy adventure: opens mysterious and cosmic with celesta, harp glissandi and soft string pads, "
"then a cheeky pizzicato and bassoon passage, a brief low ominous horn chord, and finally a warm lilting pastoral tune on recorder and oboe that grows into a small hopeful heroic fanfare and ends on a clear final chord. 100 bpm.")
NEG="vocals, singing, speech, live orchestra, realistic recording, long reverb, applause, sound effects, noise"
def go(k):
    out=f"bruto/intro-{k}.wav"
    body={"prompt":P,"negative_prompt":NEG,"duration":62,"output_format":"wav"}
    r=urllib.request.urlopen(urllib.request.Request("https://fal.run/"+EP,data=json.dumps(body).encode(),headers={"Authorization":"Key "+KEY,"Content-Type":"application/json"}),timeout=300)
    u=r.headers.get("x-fal-billable-units"); d=json.loads(r.read())
    urllib.request.urlretrieve(d["audio"]["url"],out); return k,u,d.get("seed")
os.makedirs("bruto",exist_ok=True)
json.dump({"prompt":P,"negative":NEG},open("prompt.json","w"),ensure_ascii=False,indent=1)
with cf.ThreadPoolExecutor(4) as ex:
    for r in ex.map(go,[1,2,3,4]): print(*r,flush=True)
