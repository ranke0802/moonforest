# st.py : studio client. load(who,url,base,sheet,extra) ; shot(...) ; sheet
import json,urllib.request,subprocess,time,base64,io,sys
from PIL import Image,ImageDraw,ImageFont
def q(o):return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:9871/',json.dumps(o).encode()),timeout=300).read())
PAGE='ArcherPreviewSite'
def up(fresh=True):
    # one browser at a time on this machine; ours goes with the script
    fcntl.flock(_L,fcntl.LOCK_EX);atexit.register(quit)
    try:urllib.request.urlopen('http://127.0.0.1:4451/cast-studio.html')
    except Exception:subprocess.Popen(['node','/home/claude/heads3/studio/serve.mjs'],start_new_session=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:q({'js':'1'})
    except Exception:
        subprocess.Popen(['nice','-n','5','node','/home/claude/heads3/studio/d.mjs'],start_new_session=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for i in range(60):
            time.sleep(.5)
            try:q({'js':'1'});break
            except Exception:pass
        fresh=True
    if fresh:
        r=q({'goto':'http://127.0.0.1:4451/'+PAGE+'/cast-studio.html?t=%d'%time.time()});print(r) if r.get('err') or r.get('log') else 0
        for i in range(60):
            if q({'js':'document.documentElement.dataset.ready'}).get('v'):break
            time.sleep(.5)
def load(who,base,url=None,sheet=None,extra=None):
    t='?t=%d'%time.time();r=q({'js':'studio.load(%s)'%','.join(json.dumps(v) for v in(who,url and url+t,sheet and sheet+t,base,extra))})
    if r.get('err'):print(who,r['err'])
    return r
def shot(who,w=700,h=700,**o):
    q({'js':"(()=>{const c=document.getElementById('c');studio.scene.getEngine().setSize(%d,%d);c.style.width='%dpx';c.style.height='%dpx';return 1})()"%(w,h,w,h)});r=q({'js':'studio.shot(%s)'%json.dumps(dict(who=who,q=.96,**o))})
    if not str(r.get('v','')).startswith('data:'):print(who,str(r)[:400]);return Image.new('RGB',(w,h),(255,0,255))
    return Image.open(io.BytesIO(base64.b64decode(r['v'].split(',')[1]))).convert('RGB')
FT=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',s,index=1)
def sheet(path,rows,labels=None,size=26):
    w,h=rows[0][0].size;W=max(len(r) for r in rows)*w;Q=Image.new('RGB',(W,h*len(rows)),(244,240,241));d=ImageDraw.Draw(Q)
    for y,r in enumerate(rows):
        for x,im in enumerate(r):
            Q.paste(im,(x*w,y*h))
            if labels and labels[y] and x<len(labels[y]) and labels[y][x]:t=labels[y][x];b=d.textbbox((x*w+14,y*h+10),t,font=FT(size));d.rectangle((b[0]-8,b[1]-6,b[2]+8,b[3]+7),fill=(40,30,42));d.text((x*w+14,y*h+10),t,font=FT(size),fill=(244,240,241))
    Q.save(path,quality=93);print(path,Q.size)
import atexit,fcntl
_L=open('/tmp/mf-browser.lock','w')
def quit():
    try:q({'quit':1})
    except Exception:pass
    time.sleep(3)
