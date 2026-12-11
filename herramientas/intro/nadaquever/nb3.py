import os,sys,json,base64,requests,io
from PIL import Image
out=sys.argv[1]; prompt=open(sys.argv[2]).read(); imgs=sys.argv[3:]
def uri(p):
    b=io.BytesIO(); Image.open(p).convert('RGB').save(b,'PNG'); return "data:image/png;base64,"+base64.b64encode(b.getvalue()).decode()
body={"prompt":prompt,"image_urls":[uri(p) for p in imgs],"output_format":"png","aspect_ratio":"auto"}
r=requests.post("https://fal.run/google/nano-banana-3/edit",headers={"Authorization":"Key "+os.environ["FAL_KEY"]},json=body,timeout=400)
print("STATUS",r.status_code)
for k,v in r.headers.items():
    if 'bill' in k.lower(): print(k,v)
j=r.json()
print({k:v for k,v in j.items() if k!='images'})
u=j['images'][0]['url']
open(out,'wb').write(base64.b64decode(u.split(',',1)[1]) if u.startswith('data:') else requests.get(u,timeout=120).content)
print('saved',Image.open(out).size)
