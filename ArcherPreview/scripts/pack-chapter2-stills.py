# The pictures of chapter 2's told scenes for the title's gallery (src/v03/data/chapter2/pages.js).
# python3 scripts/pack-chapter2-stills.py <pictures: <scene id>.webp|png|jpg, 16:9> [<out: public/assets/chapter2-stills>] [<table: src/v03/data/chapter2/stills.js>]
# Each becomes <scene id>-<first 8 letters of its SHA-256>.webp, 1280 x 720, and the same with "-s", 400 x 225, for the grid. A picture that is a WebP of 1280 x 720 already is taken as it is, byte for byte.
# Only the scenes that lie in <pictures> are made anew (their older files go); the table is written from what then lies in <out>.
import hashlib,io,os,re,sys
from PIL import Image
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=sys.argv[1];out=sys.argv[2] if len(sys.argv)>2 else os.path.join(HERE,'public/assets/chapter2-stills');table=sys.argv[3] if len(sys.argv)>3 else os.path.join(HERE,'src/v03/data/chapter2/stills.js')
pages=re.findall(r"\['(c2-[a-z-]+)',\d+\]",open(os.path.join(HERE,'src/v03/data/chapter2/pages.js'),encoding='utf-8').read())
os.makedirs(out,exist_ok=True)
def webp(im,q):b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);return b.getvalue()
def fit(im,w,h):
    W,H=im.size;k=min(W/w,H/h);x,y=(W-w*k)/2,(H-h*k)/2;return im.resize((w,h),Image.LANCZOS,box=(x,y,x+w*k,y+h*k))
for name in sorted(os.listdir(src)):
    id,ext=os.path.splitext(name)
    if ext not in('.webp','.png','.jpg'):continue
    if id not in pages:print('no page:',name);continue
    raw=open(os.path.join(src,name),'rb').read();im=Image.open(io.BytesIO(raw)).convert('RGB');q=82
    if ext=='.webp' and im.size==(1280,720) and len(raw)<=150e3:big=raw
    else:
        im=fit(im,1280,720);big=webp(im,q)
        while len(big)>130e3 and q>70:q-=3;big=webp(im,q)
    small=webp(fit(im,400,225),76);h=hashlib.sha256(big).hexdigest()[:8]
    for old in os.listdir(out):
        if re.fullmatch(re.escape(id)+r'-[0-9a-f]{8}(-s)?\.webp',old):os.remove(os.path.join(out,old))
    for tail,data in(('',big),('-s',small)):open(os.path.join(out,f'{id}-{h}{tail}.webp'),'wb').write(data)
    print(f'{id}-{h}.webp',len(big),'small',len(small),'' if big is raw else f'q{q}')
have={}
for f in os.listdir(out):
    m=re.fullmatch(r'(c2-[a-z-]+)-([0-9a-f]{8})\.webp',f)
    if m:have[m[1]]=m[2]
head=open(os.path.join(HERE,'src/v03/data/chapter2/stills.js'),encoding='utf-8').read().split('export default')[0]
open(table,'w',encoding='utf-8').write(head+'export default Object.freeze({\n'+''.join(f" '{id}':'{have[id]}',\n" for id in pages if id in have)+'});\n')
PAINTED=('c2-excuse','c2-rain')  # told with a painting, which is their page
print(len(have),'of',len(pages)-len(PAINTED),'pages have their picture; none yet:',' '.join(id for id in pages if id not in have and id not in PAINTED) or '-')
