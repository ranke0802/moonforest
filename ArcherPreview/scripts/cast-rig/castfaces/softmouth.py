# softmouth.py NAME… : the mouths people speak with (user 2026-12-28: "엘레나 이외 캐릭터들 말할 때 입이 너무 작위적인데", "입모양은 d안으로 가자", and of the first of these: "군타 입모양 왜케 기괴하지").
# The five that draw.py and lids.py drew were one stencil: the same dark line, the same red or black hole and white teeth on every skin. Here every colour is made out of the skin round the
# mouth. A mouth that speaks is narrower than the shut one: as wide as that it looked torn open to its corners. Within it is dark; the upper teeth are one thin row; a tongue lies low in a wide
# open one alone, hardly lighter than the dark; a half open one is a dark upper line, a thin dark gap and the shade of the lower lip, and nothing red (it looked like painted lips). 'surprised' is drawn the same way, or the
# two would change under a word. 'S', 's': 'A' and 'e' of somebody who smiles, the corners a little up. The face at rest is not touched.
#   Reads the sheet that is there (SHEET/NAME.png, unpacked; SOFT_DATA or data/cast-faces, NAME.js) and writes OUT/NAME.png, NAME.json, NAME.rects.json; soft-ship.sh packs it (mouth-atlas.mjs
#   keeps every other block of the picture as it was); mouth-measure.py measures what came out (tests/fixtures/mouth-measures.json, held by tests/v04-mouths.test.js). For another head: its
#   numbers into HEADS and FACE below, first draw.py/plain.py as ever and this over its sheet (README, 5), or drawings(ground, box, mouth, skin, wide) alone; ground: the face there without its mouth, bgr; box: its mm (x0,x1,y0,y1); mouth: middle,
#   line, half width of the SHUT mouth as it is painted, mm; wide: from cheek to cheek, mm; skin: bgr round the mouth.
import os,sys,json
import numpy as np,cv2
HERE=os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:sys.path.insert(0,HERE)
import draw as DR
from draw import Board,lay,curve,G,ss
SRC=os.path.join(HERE,'../../../src/v03/');SHEET=os.environ.get('SOFT_SHEET','/tmp/soft/sheet')+'/';OUT=os.environ.get('SOFT_OUT','/tmp/soft/out')+'/';DATA=os.environ.get('SOFT_DATA',SRC+'data/cast-faces')+'/'
# width: against the shut mouth's; tall: against its own width, at most `most` and at least `least` of the face's width; over: how much of it lies above the shut line; corner: how far the corners
# stand up, of the shut half width; round: how full it is below; teeth, tongue; half: a half open one.
SHAPES={
 'A':dict(width=.60,tall=.56,most=.112,over=.17,corner=.02,round=.8,teeth=1,tongue=1),'E':dict(width=.62,tall=.30,most=.066,over=.20,corner=.02,round=.55,teeth=1),'O':dict(width=.36,tall=.82,most=.118,over=.34,corner=0,oval=1,tongue=.75),
 'e':dict(width=.58,tall=.085,least=.018,over=.40,corner=.01,round=.4,half=1),'o':dict(width=.34,tall=.24,least=.019,over=.42,corner=0,round=.7,half=1),
 'S':dict(width=.69,tall=.40,most=.092,over=.10,corner=.09,round=.7,teeth=1,tongue=1),'s':dict(width=.66,tall=.085,least=.018,over=.30,corner=.08,round=.4,half=1),
 'surprised':dict(width=.39,tall=.84,most=.130,over=.34,corner=0,oval=1,tongue=1)}
# Of each face: how wide its cheeks are, mm (the lines and how far a mouth may open go by it).
FACE=dict(rika=87,herbalist=160,smith=150,youth=137,driver=137,valtan=143,chief=145,elder=160,innkeeper=155,vivian=128,guard=132,**{'innkeeper-head':155,'chief-head':134,'valtan-head':138,'herbalist-head':160,'elder-head':160,'halian-head':138,'sword-instructor':143,'chief-son':143,'trainee-boy':176,'trainee-girl':172})
def tones(skin):
    # skin: bgr 0..255. The colours of a mouth in that face: line, the dark within, tongue, teeth, the shade under the lower lip.
    s=np.asarray(skin,'f4');deep=1-float(s@np.array([.114,.587,.299]))/255;rgb=lambda r,g,b:s*np.array([b,g,r],'f4');light=float(np.clip(deep*1.3,.35,.6));pale=float(np.clip(1-deep*2.6,0,1))   # pale: a hole as dark as on a brown face looks like a bead on a white one
    return dict(line=rgb(.36,.235,.215),dark=rgb(.37+.09*pale,.265+.055*pale,.25+.05*pale),tongue=rgb(.56+.05*pale,.42+.04*pale,.41+.04*pale),teeth=(np.minimum(rgb(.985,.99,1.)*1.02,255)*(1-light)+np.array([204,217,230],'f4')*light)*.97,under=s*np.array([.70,.73,.82],'f4'))
def lines(v,mouth,wide,fit=1.):
    # the outline: upper and lower lip in millimetres round the middle of the shut mouth, half its width, how far up and down. fit: lower than it would be, where a beard leaves no room.
    f=SHAPES[v];mw=mouth[2];a=mw*f['width'];H=min(max(2*a*f['tall'],f.get('least',0)*wide),f.get('most',9)*wide)*fit;u=H*f['over'];o=H-u;c=f['corner']*mw
    if f.get('oval'):
        # a little fuller below than above
        th=np.linspace(np.pi,0,61);z=(u-o)/2;top=np.stack([a*np.cos(th)*(1-.05*np.sin(th)),z+H/2*np.sin(th)],1);low=np.stack([-a*np.cos(th)*(1+.02*np.sin(th)),z-H/2*np.sin(th)],1)
    else:
        r=f['round'];top=curve([(-a,c),(-a*.70,c*.40+u*.70),(-a*.30,u),(0,u*.96),(a*.30,u),(a*.70,c*.40+u*.70),(a,c)]);side=[(a,c),(a*(.86+.10*r),c*.6-o*.24),(a*(.68+.12*r),c*.2-o*.63),(a*(.36+.09*r),-o*.915)];low=curve(side+[(0,-o)]+[(-x,y) for x,y in side[::-1]])
    return top,low,a,u,o
def place(mouth,tilt):
    mx,my=mouth[:2];return lambda p:(lambda q:np.stack([mx+q[:,0]-q[:,1]*tilt,my+q[:,1]+q[:,0]*tilt],1))(np.asarray(p,float))
def paint(ground,box,mouth,skin,v,wide=140,tilt=0,fit=1.):
    # one drawing, as large as ground (bgr, DR.K points a millimetre); alpha is the caller's
    b=Board(box);im=np.asarray(ground,'f4').copy();im=cv2.resize(im,(b.w,b.h),interpolation=cv2.INTER_CUBIC) if im.shape[:2]!=(b.h,b.w) else im;R=place(mouth,tilt);f=SHAPES[v];top,low,a,u,o=lines(v,mouth,wide,fit);C=tones(skin);K=DR.K;H=u+o;W=.0080*wide;half=f.get('half')
    hole=b.poly(R(np.concatenate([top,low])));y=(b.gy-mouth[1])-(b.gx-mouth[0])*tilt;ins=np.zeros_like(im)+C['dark'];ins=ins*(1.12-.28*ss(-o*.8,u*.9,y))[...,None]
    if f.get('tongue'):
        big=f['tongue']
        # low in it, less than a third of the opening, no brighter than it must be to be seen
        tg=np.linspace(0,6.283,60);ins=lay(ins,G(b.poly(R(np.stack([np.cos(tg)*a*.58,-o*1.04+np.sin(tg)*H*.36*big],1)),.3),.25*K),C['tongue'],.92*big)
    if f.get('teeth'):
        d=max(H*.16,.0085*wide);q=top[np.abs(top[:,0])<a*.93];e=np.clip(1-(q[:,0]/(a*.94))**2,0,1);ins=lay(ins,b.poly(R(np.concatenate([q+[0,.6],np.stack([q[:,0],q[:,1]-(W*.45+d)*e**.62],1)[::-1]])),.16),C['teeth'],.95)
    im=lay(im,hole,ins)
    if half:im=lay(im,b.stroke(R(top[::6]),[.35*W,W*1.0,W*1.1,W*1.0,.35*W],.1),C['line'],.97);im=lay(im,b.stroke(R(low[::6]),[.25*W,W*.4,W*.45,W*.4,.25*W],.14),C['line'],.55)
    else:
        q=np.concatenate([top[::6],top[:1]*0+top[-1:]]) if f.get('oval') else top[::6];im=lay(im,b.stroke(R(q),[.45*W,W*.95,W,W*.95,.45*W],.1),C['line'],.97);im=lay(im,b.stroke(R(low[::6] if not f.get('oval') else np.concatenate([low[::6],low[-1:]])),[.45*W,W*.65,W*.72,W*.65,.45*W],.1),C['line'],.88)
    # the shade under the lower lip
    g=(.016 if half else .020)*wide;k=.55 if not f.get('oval') else .62;return lay(im,b.stroke(R([(-a*k,-o-g*.80),(0,-o-g),(a*k,-o-g*.80)]),[.2,W*(1.0 if half else .85),.2],.42),C['under'],.55 if half else .38)
def outline(box,mouth,wide,v,tilt,fit=1.):
    # all that a drawing covers with its own lines, 0..1: there it lies over whatever is painted, a beard too (the smith's and the guard's lower lip was cut off by theirs)
    b=Board(box);top,low=lines(v,mouth,wide,fit)[:2];R=place(mouth,tilt);W=.0080*wide;return np.maximum(b.poly(R(np.concatenate([top,low]))),np.maximum(b.stroke(R(low[::6]),[.45*W,W*1.4,W*1.6,W*1.4,.45*W],.25),b.stroke(R(top[::6]),[.45*W,W*1.4,W*1.5,W*1.4,.45*W],.25)))
def reaches(box,mouth,wide,room,v,tilt,fit):
    # whether all of the drawing lies where the sheet has a net (room: 0..1)
    m=outline(box,mouth,wide,v,tilt,fit)>.4;return bool((room[m]>.9).mean()>.995)
def drawings(ground,box,mouth,skin,wide,tilt=0,room=None,names=tuple(SHAPES)):
    # all of one face: name -> (bgr at DR.K points a millimetre, what must be drawn of it whatever the sheet covers, 0..1); and how far each had to be lowered to stay on the net (room)
    made={};fits={}
    for v in names:
        fit=1.
        while room is not None and fit>.45 and not reaches(box,mouth,wide,room,v,tilt,fit):fit-=.04
        fits[v]=round(fit,2);made[v]=(paint(ground,box,mouth,skin,v,wide,tilt,fit),outline(box,mouth,wide,v,tilt,fit))
    return made,fits
# ----- the sheets that are there -----
# Heads that were made anew have no entry in looks.py and people.py: what is needed of them here. mouth: middle, line, half width of the shut one, mm; box: what draw.py had of the face.
HEADS={'innkeeper-head':dict(mouth=(-13.8,1549.4,25.6),box=(-96,72,1518,1668),mats=['-head'],near=15,zmin=60),
 'chief-head':dict(mouth=(-.5,1623.3,26.6),box=(-70.3,65.1,1594.3,1724.4),mats=['-head'],near=10,zmin=20),
 'valtan-head':dict(mouth=(-2.0,1239.1,30.6),box=(-70.2,65.3,1209.6,1339.9),mats=['-head'],near=10,zmin=20),
 'herbalist-head':dict(mouth=(.5,1597,22),box=(-84,84,1566,1716),mats=['-head'],near=10,zmin=20),'elder-head':dict(mouth=(1,1545.3,32),box=(-82,82,1508,1662),mats=['-head'],near=10,zmin=20),
 'halian-head':dict(mouth=(1,1594.3,25.5),box=(-75,75,1562,1700),mats=['-head'],near=10,zmin=20)}
def known():
    from people import PEOPLE
    for k,v in HEADS.items():DR.LOOKS.setdefault(k,{q:o for q,o in v.items() if q not in('mats','near')});PEOPLE.setdefault(k,{q:o for q,o in v.items() if q in('mats','near')})
known()
def sheet(k):
    # as the game has it (NAME.js) or as draw.py leaves it (NAME.json)
    if os.path.exists(DATA+k+'.json'):t=open(DATA+k+'.json').read()
    else:t=open(DATA+k+'.js').read();t=t[t.index('export default')+14:].strip().rstrip(';')
    return json.loads(t),cv2.imread(SHEET+k+'.png',-1)
def numbers(k):
    # mouth, tilt and the millimetres of its cell, as draw.py person() and lids.py mouthbox() laid it out
    if k=='rika':
        import lids as L;s=L.PEOPLE['rika'];return s['mouth'][:2]+(7.75,),0,L.mouthbox(s)
    s=DR.LOOKS[k];mx,my,mw=s['mouth'];f=mw/22;x0,x1,y0,y1=s['box'];r=(max(x0,mx-mw-7),min(x1,mx+mw+7),max(y0,my-19*f),min(y1,my+9*f+1));return (mx,my,mw),0 if k in('herbalist','elder','innkeeper','guard','trainee-boy','trainee-girl','vivian') else s.get('tilt',0),tuple(round(v*DR.K)/DR.K for v in r)
def rect(c,im):h,w=im.shape[:2];return tuple(int(round(v)) for v in(c[0]*w,c[1]*h,c[2]*w,c[3]*h))
def cellof(d,im,name):x,y,w,h=rect(d['cells']['mouth'][name],im);return im[y:y+h,x:x+w].astype('f4')
def without(q):
    # the skin under the mouths: q, the three drawings of one cell. Where they are alike it is the face; elsewhere the one that shows skin there, and what none shows is filled from round about.
    P=np.stack([c[...,:3] for c in q]);al=np.max([c[...,3] for c in q],0);d=np.max([np.abs(P[i]-P[j]).max(-1) for i,j in((0,1),(0,2),(1,2))],0);h,w=d.shape;zone=cv2.morphologyEx((d>9).astype('u1'),cv2.MORPH_OPEN,np.ones((2,2)));pts=cv2.findNonZero(zone);hull=np.zeros((h,w),'u1');cv2.fillConvexPoly(hull,cv2.convexHull(pts),1);hull=cv2.dilate(hull,np.ones((5,5)))>0
    ring=(cv2.dilate(hull.astype('u1'),np.ones((9,9)))>0)&~hull&(al>200);best=P[np.argmax(P@np.array([.114,.587,.299]),0),np.arange(h)[:,None],np.arange(w)[None]];skin=np.median(P[0][ring] if ring.sum()>60 else best[al>200],0);ring=ring if ring.sum()>60 else al>200;near=np.abs(P[0]-skin).max(-1)<36;skin=np.median(P[0][ring&near],0) if (ring&near).sum()>30 else skin
    ok=np.stack([cv2.erode(((np.abs(c-skin).max(-1)<20)).astype('u1'),np.ones((5,5)))>0 for c in P]);n=ok.sum(0);mean=(P*ok[...,None]).sum(0)/np.maximum(n,1)[...,None];good=~hull|(n>0);im=np.where(hull[...,None],mean,P[0]).astype('f4')
    # evened out of the clean skin round about: the shades of the old lower lips, no darker than a cheek is, were left as a stain under a half open mouth
    trust=(good*np.exp(-(np.abs(im-skin).max(-1)/10)**2)).astype('f4')+1e-5;steps=[]
    for s in(3,8,24):g=cv2.GaussianBlur(trust,(0,0),s);steps.append((cv2.GaussianBlur(im*trust[...,None],(0,0),s)/g[...,None],np.clip(g*6,0,1)[...,None]))
    soft=steps[2][0]
    for q_,k_ in(steps[1],steps[0]):soft=q_*k_+soft*(1-k_)
    im=np.where(good[...,None],im,soft);m=cv2.GaussianBlur(hull.astype('f4'),(0,0),1.5)[...,None];return im*(1-m)+soft*m,al,skin
def netmask(d,w,h):
    u=np.array(d['sheets']['mouth']['u']).reshape(-1,2)*[w,h];m=np.zeros((h,w),'u1')
    for t in np.array(d['sheets']['mouth']['i']).reshape(-1,3):cv2.fillConvexPoly(m,np.round(u[t]*16).astype('i4'),255,cv2.LINE_AA,4)
    return m.astype('f4')/255
# The sheet lies on the face's own triangles, or close over them, and a sculpted lip or a fold between two facets dented every round mouth as soon as the head was turned (the chief's most). The
# mouth lies on a cloth of its own instead: on the skin at its edge, and where the mouth opens one even bow over lips and folds, never under them. Rika's face is flat there already.
RELIEF={'innkeeper-head':6,'driver':8,'guard':6,'trainee-boy':6,'trainee-girl':6,'vivian':5}
def bow(P,mouth):
    # an even surface through the cloth round the mouth: bent once across and once down, three quarters as slanted as the lips lie (a round mouth on a slant is a pear as soon as the head turns), laid over what stands out of it, and faded into the cloth outside the lips
    mx,my,mw=mouth;x,y=(P[:,0]-mx)/mw,(P[:,1]-my+mw*.12)/mw;d=np.hypot(x/.62,y/.52);X=np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],1);w=np.exp(-(d/1.5)**2);q=np.linalg.lstsq(X*w[:,None],P[:,2]*w,rcond=None)[0]
    q[2]=q[2]*.75 if q[2]>0 else q[2];even=X@q;inside=d<1.05;even=even+max(0,float((P[inside,2]-even[inside]).max()))*.55;k=1-ss(1.0,1.75,d);P=P.copy();P[:,2]=P[:,2]*(1-k)+np.maximum(even,P[:,2]-.4)*k;return P
def covered(al,ground,skin,box,mouth,tilt):
    # what the sheet covers: all it did and the whole of the painted line with its corners, wherever there is skin and no beard. A speaking mouth is narrower than that line, and the coachman's
    # corners stood beside it as two specks.
    b=Board(box);R=place(mouth,tilt);mw=mouth[2];x=np.linspace(-1,1,21);line=b.stroke(R(np.stack([x*(mw+3.5),3.2*x**4],1)),[6.5]*21,.9);line=cv2.resize(line,al.shape[::-1],interpolation=cv2.INTER_AREA);d=np.abs(ground-skin).max(-1);bare=cv2.erode((d<34).astype('f4'),np.ones((3,3)));h,w=al.shape
    if (line*bare).sum()<.93*line.sum():return al   # a moustache lies over the ends
    edge=np.minimum.reduce(np.broadcast_arrays(np.arange(w)[None],np.arange(w)[None][:,::-1],np.arange(h)[:,None],np.arange(h)[::-1][:,None]));return np.maximum(al,line*cv2.GaussianBlur(bare,(0,0),1.)*ss(0,4,edge)*255).astype('f4')
def smooth(k,d,box,al):
    import lids as L
    from people import PEOPLE
    s={**{q:v for q,v in PEOPLE[k].items() if q in('mats','near')},**DR.LOOKS[k]};parts=DR.load(k);DR.firm(parts,s);b=Board(box);cover=cv2.resize(al,(b.w,b.h),interpolation=cv2.INTER_LINEAR)>4;P,N,U,I,Wt=L.drape(parts,s,box,cover,DR.K,RELIEF.get(k,3),3.6,.3);P=bow(P,numbers(k)[0])
    q=max(parts,key=lambda q:q.hw.mean() if len(q.P)<4000 else 0) if len(parts)>1 else parts[0];p,n=P/1000,N;out={}
    if 'joints' not in d:p=(np.c_[p,np.ones(len(p))]@q.ib.T)[:,:3];n=N@np.linalg.inv(q.ib[:3,:3]);n/=np.linalg.norm(n,axis=1,keepdims=True)
    else:
        names=d['joints'];w=np.zeros((len(P),len(names)))
        for i,joint in enumerate(q.joints):
            if Wt[:,i].max()>.02:
                if joint not in names:names.append(joint);w=np.c_[w,np.zeros(len(P))]
                w[:,names.index(joint)]=Wt[:,i]
        top=np.argsort(-w,1)[:,:4];top=np.pad(top,((0,0),(0,4-top.shape[1])));v=np.take_along_axis(w,top,1);v[:,w.shape[1]:]=0;v/=v.sum(1,keepdims=True);out=dict(j=top.ravel().tolist(),w=np.round(v,3).ravel().tolist())
    d['sheets']['mouth']=dict(p=[float('%.4g'%v) for v in p.ravel()],n=np.round(n,2).ravel().tolist(),u=np.round(U,4).ravel().tolist(),i=np.asarray(I).ravel().tolist(),**out)
def person(k):
    d,im=sheet(k);mouth,tilt,box=numbers(k);wide=FACE[k];names=[n for n in SHAPES if n in 'AEOeo' or n in d['cells']['mouth'] or n in 'Ss' and 'smile' in d['cells']['mouth']];q=[cellof(d,im,v) for v in 'AEO'];ground,al,skin=without(q);al=covered(al,ground,skin,box,mouth,tilt) if k!='rika' else al;h,w=al.shape;b=Board(box)
    if k!='rika':smooth(k,d,box,al)
    room=cv2.resize(netmask(d,w,h),(b.w,b.h),interpolation=cv2.INTER_LINEAR)
    big=2 if k=='rika' else 1;cw,ch=(200,100) if big==2 else (w,h);a=cv2.resize(al,(cw,ch),interpolation=cv2.INTER_CUBIC) if (cw,ch)!=(w,h) else al;rows,fits=drawings(ground,box,mouth,skin,wide,tilt,room,names)
    made={n:np.dstack([cv2.resize(p,(cw,ch),interpolation=cv2.INTER_AREA),np.maximum(a,cv2.resize(own,(cw,ch),interpolation=cv2.INTER_AREA)*255)]).clip(0,255) for n,(p,own) in rows.items()}
    H,W=im.shape[:2];cells=d['cells'];px={p:{n:rect(c,im) for n,c in r.items()} for p,r in cells.items()};rects=[]
    if big==2:
        # her cells were half as fine as the face under them: three rows of two, in place of the one there was
        y0=min(r[1] for r in px['mouth'].values());atlas=np.zeros((y0+3*104+(-(y0+312))%4,W,4),'u1');atlas[:y0]=im[:y0];rects.append((0,y0,W,atlas.shape[0]-y0));spots={n:(2+(i%2)*204,y0+(i//2)*104) for i,n in enumerate(('A','E','O','e','o'))}
    else:
        # the half open ones into what is free between the others; a row more only where nothing is
        busy=np.zeros((H,W),bool);spots={n:px['mouth'][n][:2] for n in made if n in px['mouth']};NH=H
        for r in px.values():
            for x,y,cw_,ch_ in r.values():busy[max(0,y-4):y+ch_+4,max(0,x-4):x+cw_+4]=True
        for n in 'eoSs':
            if n in px['mouth'] or n not in made:continue   # drawn once already
            free=next(((x,y) for y in range(4,H-h-3,4) for x in range(4,W-w-3,4) if not busy[y:y+h,x:x+w].any()),None)
            if free is None:free=(4 if NH==H else 4+w+4+(-(w+4))%4,H);NH=H+h+4+(-(H+h+4))%4
            else:busy[max(0,free[1]-4):free[1]+h+4,max(0,free[0]-4):free[0]+w+4]=True
            spots[n]=free
        atlas=np.zeros((NH,W,4),'u1');atlas[:H]=im
        if NH>H:rects.append((0,H,W,NH-H))
    for n,(x,y) in spots.items():
        c=made[n];atlas[y:y+ch,x:x+cw]=np.round(c);px['mouth'][n]=(x,y,cw,ch);rects.append((x,y,cw,ch))
    NH=atlas.shape[0];d['cells']={p:{n:[round(x/W,5),round(y/NH,5),round(a/W,5),round(e/NH,5)] for n,(x,y,a,e) in r.items()} for p,r in px.items()}
    os.makedirs(OUT,exist_ok=True);cv2.imwrite(OUT+k+'.png',atlas);json.dump(d,open(OUT+k+'.json','w'),separators=(',',':'));json.dump(dict(old=[W,H],new=[W,NH],rects=rects),open(OUT+k+'.rects.json','w'))
    print(k,'skin #%02x%02x%02x'%tuple(int(v) for v in skin[::-1]),'cell',(cw,ch),'atlas',(W,H),'->',(W,NH),'fit',fits,'tilt',tilt,flush=True);return made,ground
if __name__=='__main__':
    for k in sys.argv[1:]:person(k)
