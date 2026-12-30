# sheet.py OUTDIR : her expressions (faces.py) as a film over the face she has: one picture and two small nets just before the skin and the lashes (../head2/film.py does it for Elena; face-sheet.js draws it).
# Clear wherever her face at rest is the same. -> OUTDIR/faces.png, faces.json
import os,sys,json
import numpy as np,cv2
import faces as F
from faces import N,G,S,Y,XX,K,V,MODEL,BASE,SKIN,OWN,curve,make,EYES,MOUTH
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/rika-game/face';W=1724
# points of the 1024 picture (x0,y0,x1,y1); how fine each is kept (her face has 4.1 points a millimetre since finer.py, the picture 5.39; a blink is over before anybody sees it is softer); how far the nets lie before what is under them (m)
REG=dict(eyes=(140,206,890,542),mouth=(384,636,640,812));FINE=dict(eyes=.76,mouth=.76,lid=.56);LIFT=dict(eyes=.0004,mouth=.0004)
FEEL=['smile','warm','sad','worried','angry','pain','surprised','tired'];LOOK=['raise','left','right'];LID=['closed','half','low'];SAY=['A','E','O','e','o','S','s']
hole=np.zeros((N,N),'f4')
for e in K['eyes']:u,l=curve(e['up']),curve(e['lo']);x0,x1=e['x'];hole=np.maximum(hole,((Y>u[None]-6)&(Y<l[None]+3)&(XX>x0)&(XX<x1)&(l[None]-u[None]>5)).astype('f4'))
HM=np.zeros((N,N),'f4');[cv2.fillPoly(HM,[np.array(q)],1.) for q in K['hair']];HM=1-np.minimum(1,G(cv2.dilate(HM,np.ones((5,5))),3))
# The ends of her lashes stand free in the air beyond the corners of the eyes, up to eight millimetres before the skin, and nothing that she does moves them: they stay the model's own, or they were seen twice from the side.
WING=np.ones((N,N),'f4')
for e in K['eyes']:
    out=e['x'][0] if e['out']<0 else e['x'][1];d=(XX-out)*e['out'];WING=np.minimum(WING,np.where((Y>372)&(Y<452),1-np.clip((d+1)/8,0,1),1))
WING=G(WING,1.2)
def frame(r,soft=14):x0,y0,x1,y1=r;return np.clip(np.minimum(np.minimum(XX-x0,x1-XX),np.minimum(Y-y0,y1-Y))/soft,0,1)
def new(o,thr=3.,grow=9):return np.minimum(1,G(cv2.dilate((G(np.abs(o-BASE).max(2),1.)>thr).astype('f4'),np.ones((grow,grow))),2.5)*1.35)
pics=[]
def cell(reg,name,rgb,al):x0,y0,x1,y1=REG[reg];im=np.dstack([rgb,al*255]).astype('f4')[y0:y1,x0:x1];f=FINE['lid' if name.startswith('lid-') else reg];pics.append((reg,name,cv2.resize(im,(round((x1-x0)*f),round((y1-y0)*f)),interpolation=cv2.INTER_AREA).clip(0,255).round().astype('u1')))
# A drawing that comes in over another one has to cover all of it, or what the other one had moved shows through until the end and is gone at once: all feelings (and looks) have one and the same outline,
# that of everything any of them moves. A blink lies over whatever is there and has only its own.
def together(made,al):
    zone=np.max(list(al.values()),0);zone=np.maximum(zone,cv2.morphologyEx((zone>.5).astype('f4'),cv2.MORPH_CLOSE,np.ones((9,9))));return zone
open_=np.minimum(1,G(cv2.dilate(hole,np.ones((5,5))),2.)*1.3);made={n:make(n,EYES) for n in FEEL+LOOK+LID};al={n:np.maximum(new(o),open_) for n,o in made.items()};zone=together(made,al)*frame(REG['eyes'])*HM*WING
shut={'closed','pain'};wide=np.maximum(WING,F.TAIL);full=np.maximum(together(made,al)*WING,np.maximum(al['closed'],al['pain'])*F.TAIL)*frame(REG['eyes'])*HM   # a shut eye goes as far as the tips
for n in FEEL+LOOK+['closed']:cell('eyes',n,made[n],full if n in shut else zone)
for n in LID:cell('eyes','lid-'+n,made[n],al[n]*frame(REG['eyes'])*HM*(wide if n in shut else WING))
made={n:make(n,MOUTH) for n in FEEL+SAY if n!='tired'};al={n:new(o,2.5,11) for n,o in made.items()};zone=together(made,al)*frame(REG['mouth'])
for n,o in made.items():cell('mouth',n,o,zone)
skin=np.median(BASE[540:600,470:540].reshape(-1,3),0).astype('u1');cells={};x=y=h=0;out=[]
for reg,n,im in sorted(pics,key=lambda q:-q[2].shape[0]):
    a,b=im.shape[:2]
    if x+b+4>W:x=0;y+=h;h=0
    out.append((reg,n,im,x+2,y+2));x+=b+4;h=max(h,a+4)
H=int(np.ceil((y+h)/4)*4);A=np.zeros((H,W,4),'u1');A[...,:3]=skin
for reg,n,im,x,y in out:
    a,b=im.shape[:2];A[y-2:y+a+2,x-2:x+b+2]=cv2.copyMakeBorder(im,2,2,2,2,cv2.BORDER_REPLICATE);A[y-2:y,x-2:x+b+2,3]=0;A[y+a:y+a+2,x-2:x+b+2,3]=0;cells.setdefault(reg,{})[n]=[round(x/W,5),round(y/H,5),round(b/W,5),round(a/H,5)]
cells['eyes']['half']=cells['eyes']['lid-half']
# what is clear, and not beside anything, is plain skin: more than half of the picture, which weighs nothing then
calm_=np.minimum(1,G(cv2.dilate((A[...,3]>0).astype('f4'),np.ones((13,13))),2.)*1.02)[...,None];A[...,:3]=(A[...,:3]*calm_+skin*(1-calm_)).round();A[...,:3][calm_[...,0]<.02]=skin
os.makedirs(OUT,exist_ok=True);cv2.imwrite(OUT+'/faces.png',A)
# ----- the nets: what is seen of the face (lashes with it), evened, nowhere under it
# (a hole in the skin under her fringe shows the inside of a lock, two centimetres before it: what stands out like that from all round it is none of her face)
g=np.isfinite(SKIN);Z=np.where(g,SKIN,0).astype('f4');small=cv2.resize(Z,(N//4,N//4),interpolation=cv2.INTER_NEAREST);u8=(np.clip(small/.17,0,1)*255).astype('u1');calm=cv2.resize(cv2.medianBlur(u8,31).astype('f4')/255*.17,(N,N),interpolation=cv2.INTER_LINEAR);g&=~((Z>calm+.006)&(XX>170)&(XX<850)&(Y>215)&(Y<620));Z=np.where(g,Z,0).astype('f4');z=Z.copy()
for s in(3,9,27,80):w=G(g,s);q=G(Z*g,s)/np.maximum(w,1e-6);z=np.where(~g&(w>.02)&(z==0),q,z)
top=np.where(np.isfinite(OWN[1])&(OWN[1]<z+.0095)&(HM>.5)&(OWN[1]<calm+.013),OWN[1],z).astype('f4');k=V.KX;ib=MODEL.ib['mixamorig:Head']
# the front of it all: the eyes lie some millimetres deep between lid and cheek, the film goes across
def front(size,soft):r=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(size,size));e=cv2.erode(cv2.dilate(z,r),r);return np.maximum(G(e,soft),0)
FRONT=dict(eyes=front(27,3),mouth=front(33,4));gy,gx=np.gradient(G(FRONT['mouth'],4));NR=np.dstack([-gx*k,gy*k,np.ones_like(gx)]);NR/=np.linalg.norm(NR,axis=2,keepdims=True)
def lines(*parts):   # (from, to, step) one after another
    q=[parts[0][0]]
    for a_,b_,st in parts:n_=max(1,round((b_-a_)/st));q+=[a_+(b_-a_)*(i+1)/n_ for i in range(n_)]
    return np.array(q)
x0,y0,x1,y1=REG['eyes'];m0,n0,m1,n1=REG['mouth']
GRID=dict(eyes=(lines((x0,424,9),(424,592,24),(592,872,9),(872,x1-1,17)),lines((y0,346,18),(346,436,8),(436,490,11),(490,y1-1,18))),mouth=(lines((m0,m1-1,17)),lines((n0,n1-1,17))))
def net(reg):
    x0,y0,x1,y1=REG[reg];lx,ly=GRID[reg];nx,ny=len(lx)-1,len(ly)-1;gx,gy=np.meshgrid(lx,ly);ix,iy=gx.round().astype(int),gy.round().astype(int);al=np.max([cv2.resize(im[...,3],(x1-x0,y1-y0)) for q,n,im in pics if q==reg],0);low=FRONT[reg];zz=low[iy,ix].astype(float)
    # raised where lashes or skin would come through between its corners; what is never drawn over does not count
    over=np.where(cv2.dilate((al>3).astype('u1'),np.ones((3,3)))>0,top[y0:y1,x0:x1],-9)+.00010;mx=np.interp(np.arange(x0,x1),lx,np.arange(nx+1)).astype('f4')[None].repeat(y1-y0,0);my=np.interp(np.arange(y0,y1),ly,np.arange(ny+1)).astype('f4')[:,None].repeat(x1-x0,1);X_=np.clip(ix-x0,0,x1-x0-1);Y_=np.clip(iy-y0,0,y1-y0-1)
    for _ in range(80):
        d=np.maximum(over-cv2.remap(zz.astype('f4'),mx,my,cv2.INTER_LINEAR),0)
        if d.max()<4e-5:break
        for j in range(ny+1):
            for i in range(nx+1):
                w=d[Y_[max(j-1,0),i]:Y_[min(j+1,ny),i]+1,X_[j,max(i-1,0)]:X_[j,min(i+1,nx)]+1].max()
                if w>0:zz[j,i]+=w*.4
    P=np.dstack([V.MID[0]+(gx+.5-N/2)/k,V.MID[1]+(N/2-gy-.5)/k,zz]).reshape(-1,3);nn=NR[iy,ix].reshape(-1,3);P=P+nn*LIFT[reg];I=[]
    for j in range(ny):
        for i in range(nx):
            if al[Y_[j,i]:Y_[j+1,i]+1,X_[j,i]:X_[j,i+1]+1].max()<3:continue
            a=j*(nx+1)+i;I+=[[a,a+nx+1,a+1],[a+1,a+nx+1,a+nx+2]]
    I=np.array(I);us=np.unique(I);to=np.full(len(P),-1);to[us]=np.arange(len(us));I=to[I];high=(zz-np.maximum(low,top)[iy,ix]).reshape(-1)[us]*1000;P,nn=P[us],nn[us];U=np.c_[(gx.reshape(-1)[us]-x0)/(x1-x0),(gy.reshape(-1)[us]-y0)/(y1-y0)]
    print('net',reg,len(P),'corners',len(I),'triangles; over what is under it: middle',np.median(high).round(2),'nine of ten',np.percentile(high,90).round(2),'most',high.max().round(2),'mm');p=(np.c_[P,np.ones(len(P))]@ib.T)[:,:3];q=nn@np.linalg.inv(ib[:3,:3]);q/=np.linalg.norm(q,axis=1,keepdims=True)
    return dict(p=[float('%.5g'%v) for v in p.ravel()],n=np.round(q,2).ravel().tolist(),u=np.round(U,4).ravel().tolist(),i=I.ravel().tolist())
# the middle between her eyes and the way the face looks, seen from the head joint (eye-line.js reads both off the net for heads whose joint looks along z; hers looks along x)
(ax,ay,_),(bx,by,_)=K['iris'];eye=np.array([V.MID[0]+((ax+bx)/2+.5-N/2)/k,V.MID[1]+(N/2-(ay+by)/2-.5)/k,(FRONT['eyes'][ay,ax]+FRONT['eyes'][by,bx])/2,1]);ahead=ib[:3,:3]@np.array([0,0,1.]);ahead/=np.linalg.norm(ahead);print('eyes at',eye[:3].round(4),'the joint looks along',ahead.round(3))
J=dict(eye=[float('%.5g'%q) for q in (ib@eye)[:3]],ahead=[float('%.5g'%q) for q in ahead],cells=cells,sheets={r_:net(r_) for r_ in REG});json.dump(J,open(OUT+'/faces.json','w'),separators=(',',':'));print('atlas',W,H,{r_:list(c) for r_,c in cells.items()},'json',os.path.getsize(OUT+'/faces.json'))
# the sheet hangs from the head joint alone: so must the skin under it
h=MODEL.head;c=h['P'];hd=MODEL.joints.index('mixamorig:Head');hold=(h['W']*(h['J']==hd)).sum(1)
for r_,(x0,y0,x1,y1) in REG.items():u=(c[:,0]-V.MID[0])*k+N/2;v=N/2-(c[:,1]-V.MID[1])*k;q=(u>x0)&(u<x1)&(v>y0)&(v<y1)&(c[:,2]>.04);print('skin under the',r_,'held by the head: least',hold[q].min().round(3),'of',q.sum(),'corners')
