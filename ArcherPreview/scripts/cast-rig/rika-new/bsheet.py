# bsheet.py OUTDIR [game] : her faces of the fight (battle.py) as a film over the face she has, as sheet.py makes it for the calm ones: one picture, a net over the eyes, a finer one over the mouth that opens with
# the chin (jaw.py), and what the chin moves of her own skin. -> OUTDIR/faces.png, faces.json. For the page: only these six and the lids. `game`: these and all that sheet.py makes for her talks, on one
# picture and one net a part (living-face.js holds one sheet a person).
import os,sys,json
import numpy as np,cv2
import battle as B,faces as F,jaw as JW,lips as LP
from faces import N,G,S,Y,XX,K,V,MODEL,BASE,SKIN,OWN,curve,EYES,MOUTH
make=F.make
OUT=sys.argv[1];GAME='game' in sys.argv[2:];W=int(os.environ.get('WIDE','1724' if GAME else '1160'))
REG=dict(eyes=(140,206,890,542),mouth=(388,648,636,808) if GAME else (400,668,624,806));FINE=dict(eyes=float(os.environ.get('FE','.67' if GAME else '.76')),mouth=float(os.environ.get('FM','1.2' if GAME else '1.7')),lid=.56 if GAME else .50,talk=.76);LIFT=dict(eyes=.0004,mouth=.0005)
FEEL=B.NAMES;LID=['closed','half','low']
# what she needs for talks and scenes (sheet.py)
TALK,LOOK,SAY=(['smile','warm','sad','worried','angry','pain','surprised','tired'],['raise','left','right'],['A','E','O','e','o','S','s']) if GAME else ([],[],[])
hole=np.zeros((N,N),'f4')
for e in K['eyes']:u,l=curve(e['up']),curve(e['lo']);x0,x1=e['x'];hole=np.maximum(hole,((Y>u[None]-6)&(Y<l[None]+3)&(XX>x0)&(XX<x1)&(l[None]-u[None]>5)).astype('f4'))
HM=np.zeros((N,N),'f4');[cv2.fillPoly(HM,[np.array(q)],1.) for q in K['hair']];cv2.fillPoly(HM,[np.array([(520,150),(700,150),(668,214),(632,244),(600,258),(560,256),(536,236)])],1.);HM=1-np.minimum(1,G(cv2.dilate(HM,np.ones((5,5))),3))
WING=np.ones((N,N),'f4')
for e in K['eyes']:
    out=e['x'][0] if e['out']<0 else e['x'][1];d=(XX-out)*e['out'];WING=np.minimum(WING,np.where((Y>372)&(Y<452),1-np.clip((d+1)/8,0,1),1))
WING=G(WING,1.2)
def frame(r,soft=14):x0,y0,x1,y1=r;return np.clip(np.minimum(np.minimum(XX-x0,x1-XX),np.minimum(Y-y0,y1-Y))/soft,0,1)
def new(o,thr=3.,grow=9):return np.minimum(1,G(cv2.dilate((G(np.abs(o-BASE).max(2),1.)>thr).astype('f4'),np.ones((grow,grow))),2.5)*1.35)
pics=[]
def cell(reg,name,rgb,al,fine=None):x0,y0,x1,y1=REG[reg];rgb=rgb if rgb.shape[0]==y1-y0 else rgb[y0:y1,x0:x1];im=np.dstack([rgb,al[y0:y1,x0:x1]*255]).astype('f4');f=FINE[fine or('lid' if name.startswith('lid-') else reg)];pics.append((reg,name,cv2.resize(im,(round((x1-x0)*f),round((y1-y0)*f)),interpolation=cv2.INTER_AREA).clip(0,255).round().astype('u1')))
def part_(o,reg):x0,y0,x1,y1=REG[reg];return o[y0:y1,x0:x1].astype('f4')
def together(made,al):
    zone=np.max(list(al.values()),0);return np.maximum(zone,cv2.morphologyEx((zone>.5).astype('f4'),cv2.MORPH_CLOSE,np.ones((9,9))))
open_=np.minimum(1,G(cv2.dilate(hole,np.ones((5,5))),2.)*1.3);# (one after another, and of each only its own part is kept: twenty whole pictures were 860 MB)
made,al,most={},{},np.zeros((N,N),'f4')
for n in TALK+LOOK+FEEL+LID:
    o=make(n,EYES);a_=np.maximum(new(o),open_);made[n]=part_(o,'eyes')
    if n in LID or n=='pain':al[n]=a_
    if GAME or n in FEEL:most=np.maximum(most,a_)
    del o,a_
# the mark under her left eye is the model's own, always: a drawing never lies on it (mole.py; what the drawings are made of has none, or it would go with the cheek)
import mole
MX,MY=mole.MARK['at'];FREE=S(8.5,12.5,np.hypot(XX-MX,Y-MY))
zone=together({},dict(all=most))*frame(REG['eyes'])*HM*WING*FREE
wide=np.maximum(WING,F.TAIL)
for n in FEEL:cell('eyes',n,made[n],zone)
if GAME:
    full=np.maximum(together({},dict(all=most))*WING,np.maximum(al['closed'],al['pain'])*F.TAIL)*frame(REG['eyes'])*HM*FREE   # a shut eye goes as far as the tips
    for n in TALK+LOOK+['closed']:cell('eyes',n,made[n],full if n in('closed','pain') else zone,'talk')
for n in LID:cell('eyes','lid-'+n,made[n],al[n]*frame(REG['eyes'])*HM*FREE*(wide if n=='closed' else WING))
def covers():
    # how much of the mark any drawing of the eyes covers (0..1)
    x0,y0,x1,y1=REG['eyes'];q=[]
    for part,n,im in pics:
        if part=='eyes':h,w=im.shape[:2];a,b=(int((v-o)*e/l) for v,o,e,l in((MY-3,y0,h,y1-y0),(MX-3,x0,w,x1-x0)));c,d=(int(np.ceil((v-o)*e/l))+1 for v,o,e,l in((MY+3,y0,h,y1-y0),(MX+3,x0,w,x1-x0)));q.append(im[a:c,b:d,3].max()/255)
    return float(max(q))
COVERS=covers();print('of the mark a drawing covers at most %.3f'%COVERS)
# the mouth: one outline for all of its drawings
xm_,ym_,hw_=JW.JAW['mouth'];u_,v_=XX-xm_,Y-ym_;ZONE=(np.clip((104-np.abs(u_))/9,0,1)*np.clip((v_+42)/8,0,1)*np.clip((64-v_)/9,0,1));ZONE=np.clip(G(ZONE,1.5),0,1)*frame(REG['mouth'],6)
MZONE=ZONE
if GAME:
    said,most={},np.zeros((N,N),'f4')
    for n in TALK+SAY:
        if n!='tired':o=make(n,MOUTH);said[n]=part_(o,'mouth');most=np.maximum(most,new(o,2.5,11))
    MT=together({},dict(all=most))*frame(REG['mouth']);MZONE=np.maximum(ZONE,MT)
    for n,o in said.items():cell('mouth',n,o,MT,'talk')
# ----- the nets (sheet.py)
g=np.isfinite(SKIN);Z=np.where(g,SKIN,0).astype('f4');small=cv2.resize(Z,(N//4,N//4),interpolation=cv2.INTER_NEAREST);u8=(np.clip(small/.17,0,1)*255).astype('u1');calm=cv2.resize(cv2.medianBlur(u8,31).astype('f4')/255*.17,(N,N),interpolation=cv2.INTER_LINEAR);g&=~((Z>calm+.006)&(XX>170)&(XX<850)&(Y>215)&(Y<620));Z=np.where(g,Z,0).astype('f4');z=Z.copy()
for s in(3,9,27,80):w=G(g,s);q=G(Z*g,s)/np.maximum(w,1e-6);z=np.where(~g&(w>.02)&(z==0),q,z)
top=np.where(np.isfinite(OWN[1])&(OWN[1]<z+.0095)&(HM>.5)&(OWN[1]<calm+.013),OWN[1],z).astype('f4');k=V.KX;ib=MODEL.ib['mixamorig:Head']
def front(size,soft):r=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(size,size));e=cv2.erode(cv2.dilate(z,r),r);return np.maximum(G(e,soft),0)
FRONT=dict(eyes=front(27,3),mouth=front(33,4));gy,gx=np.gradient(G(FRONT['mouth'],4));NR=np.dstack([-gx*k,gy*k,np.ones_like(gx)]);NR/=np.linalg.norm(NR,axis=2,keepdims=True)
def lines(*parts):
    q=[parts[0][0]]
    for a_,b_,st in parts:n_=max(1,round((b_-a_)/st));q+=[a_+(b_-a_)*(i+1)/n_ for i in range(n_)]
    return np.array(q)
x0,y0,x1,y1=REG['eyes'];m0,n0,m1,n1=REG['mouth'];ym=JW.JAW['mouth'][1];xm=JW.JAW['mouth'][0]
GRID=dict(eyes=(lines((x0,424,9),(424,592,24),(592,872,9),(872,x1-1,17)),lines((y0,346,18),(346,436,8),(436,490,11),(490,y1-1,18))) if GAME else (lines((x0,424,10),(424,592,28),(592,872,10),(872,x1-1,18)),lines((y0,346,20),(346,436,8.2),(436,490,11),(490,y1-1,18))),
 mouth=(lines((m0,453,9),(453,570,6.5),(570,m1-1,9)),lines((n0,ym-14,9.3),(ym-14,ym,4.7),(ym,ym+32,4.6),(ym+32,n1-1,7.8))))
def raised(P_xy,zz,low,over,lx,ly,reg,ix,iy):
    # higher where lashes or skin would come through between the corners of the net
    x0,y0,x1,y1=REG[reg];nx,ny=len(lx)-1,len(ly)-1;mx=np.interp(np.arange(x0,x1),lx,np.arange(nx+1)).astype('f4')[None].repeat(y1-y0,0);my=np.interp(np.arange(y0,y1),ly,np.arange(ny+1)).astype('f4')[:,None].repeat(x1-x0,1);X_=np.clip(ix-x0,0,x1-x0-1);Y_=np.clip(iy-y0,0,y1-y0-1)
    for _ in range(80):
        d=np.maximum(over-cv2.remap(zz.astype('f4'),mx,my,cv2.INTER_LINEAR),0)
        if d.max()<4e-5:break
        for j in range(ny+1):
            for i in range(nx+1):
                w=d[Y_[max(j-1,0),i]:Y_[min(j+1,ny),i]+1,X_[j,max(i-1,0)]:X_[j,min(i+1,nx)]+1].max()
                if w>0:zz[j,i]+=w*.4
    return zz
SKINJ=JW.jaw(MODEL)   # what the open mouth moves of her own skin (n*3, metres)
def net(reg):
    x0,y0,x1,y1=REG[reg];lx,ly=GRID[reg];nx,ny=len(lx)-1,len(ly)-1;gx,gy=np.meshgrid(lx,ly);ix,iy=gx.round().astype(int),gy.round().astype(int);al=np.max([cv2.resize(im[...,3],(x1-x0,y1-y0)) for q,n,im in pics if q==reg],0) if reg!='mouth' else MZONE[y0:y1,x0:x1]*255;low=FRONT[reg];zz=low[iy,ix].astype(float)
    over=np.where(cv2.dilate((al>3).astype('u1'),np.ones((3,3)))>0,top[y0:y1,x0:x1],-9)+.00010;zz=raised(None,zz,low,over,lx,ly,reg,ix,iy);X_=np.clip(ix-x0,0,x1-x0-1);Y_=np.clip(iy-y0,0,y1-y0-1)
    P=np.dstack([V.MID[0]+(gx+.5-N/2)/k,V.MID[1]+(N/2-gy-.5)/k,zz]).reshape(-1,3);nn=NR[iy,ix].reshape(-1,3);P=P+nn*LIFT[reg];I=[]
    for j in range(ny):
        for i in range(nx):
            if al[Y_[j,i]:Y_[j+1,i]+1,X_[j,i]:X_[j,i+1]+1].max()<3:continue
            a=j*(nx+1)+i;I+=[[a,a+nx+1,a+1],[a+1,a+nx+1,a+nx+2]]
    I=np.array(I);us=np.unique(I);to=np.full(len(P),-1);to[us]=np.arange(len(us));I=to[I];Q=P[us];nn=nn[us];U=np.c_[(gx.reshape(-1)[us]-x0)/(x1-x0),(gy.reshape(-1)[us]-y0)/(y1-y0)];turn=ib[:3,:3]
    p=(np.c_[Q,np.ones(len(Q))]@ib.T)[:,:3];q=nn@np.linalg.inv(ib[:3,:3]);q/=np.linalg.norm(q,axis=1,keepdims=True);o=dict(p=p,n=q,u=U,i=I,P=Q)
    print('net',reg,len(Q),'corners',len(I),'triangles')
    if reg=='mouth':
        # d: with the chin all the way down. Formed on the skin as it then lies, seen from the front: never under it
        D=JW.moved(Q);h=MODEL.head;head=dict(h);head['P']=h['P']+SKINJ;fw=np.cross(h['P'][h['F'][:,1]]-h['P'][h['F'][:,0]],h['P'][h['F'][:,2]]-h['P'][h['F'][:,0]]);keep=(fw[:,2]>0)&(h['P'][h['F']].mean(1)[:,2]>.03)&JW.skin(MODEL)[h['F']].all(1);from look import cam,draw
        _,dz,_,_=draw(head,cam(),V.MID,V.SPAN,N,keep=keep);dz=np.where(np.isfinite(dz),dz,-9).astype('f4')
        for _ in range(60):
            R=Q+D;fake=dict(P=R,U=np.zeros((len(R),2)),F=I.astype('i4'),T=np.zeros((4,4,3),'u1'));_,fz,ID,Wt=draw(fake,cam(),V.MID,V.SPAN,N);on=ID>=0;gap=np.where(on,dz+.00030-fz,-1);bad=gap>4e-5
            if not bad.any():break
            up=np.zeros(len(R))
            for c in range(3):np.maximum.at(up,I[ID[bad]][:,c],gap[bad]*(Wt[bad][:,c]>.15))
            D[:,2]+=up*.6
        print('  mouth open: raised at most %.2f mm, left under the skin %d points, %.2f mm'%((D[:,2]-JW.moved(Q)[:,2]).max()*1000,bad.sum(),gap.max()*1000))
        # c: lips together (the drawing of an open mouth pressed to one line): rows of the opening come to the line, the skin round it follows less and less
        X=JW.px(Q[:,0]);R=JW.py(Q[:,1]);t=R-ym;a=np.abs(X-xm)/K['mouth'][2];SQ=float(os.environ.get('PRESS','.10'));up,lo=np.array([[-200,-46,-16,0,34,80,200],[-200,-46,-16*SQ,0,34*SQ,80,200]]);new_=np.interp(t,up,lo);r2=ym+new_;P2=Q.copy();P2[:,1]=V.MID[1]+(N/2-r2-.5)/k;zf=G(FRONT['mouth'],1.5);zc=cv2.remap(np.maximum(zf,np.where(top<z+.0095,top,0)).astype('f4'),X.astype('f4').reshape(-1,1),r2.astype('f4').reshape(-1,1),1).ravel();P2[:,2]=np.maximum(zc+LIFT['mouth'],zc+.0004);C=P2-Q
        o['d']=D@turn.T;o['c']=C@turn.T
    return o
del made
NETS={r_:net(r_) for r_ in REG}
# ----- the mouths: each is drawn as it is seen when it is open (lips.py), and goes back through the way that its places in the net go
AT=dict(shout=.50,roar=1.,teeth=.14,effort=.16)
def bare(im):
    # her skin without the mouth and the rose of her lips
    h=np.clip((100-np.abs(u_))/6,0,1)*np.clip((v_+34)/6,0,1)*np.clip((56-v_)/6,0,1);ws=((h<.01)&(np.abs(u_)<150)&(v_>-90)&(v_<110)).astype('f4');f=None
    for g_ in(34,14):w=G(ws,g_)[...,None];q=G(im*ws[...,None],g_)/np.maximum(w,1e-5);f=q if f is None else np.where(w>.05,q,f)
    h=G(h,2)[...,None];return im*(1-h)+G(f,3)*h
GROUND=bare(BASE)
def opened(name,ss_=3):
    x0,y0,x1,y1=REG['mouth'];w,h=round((x1-x0)*FINE['mouth'])*ss_,round((y1-y0)*FINE['mouth'])*ss_;gx,gy=np.meshgrid(x0+(np.arange(w,dtype='f4')+.5)*(x1-x0)/w-.5,y0+(np.arange(h,dtype='f4')+.5)*(y1-y0)/h-.5)
    # the net's own way there, straight within each of its triangles as it is drawn
    lx,ly=GRID['mouth'];nx,ny=len(lx),len(ly);cx,cy=np.meshgrid(lx,ly);zz=FRONT['mouth'][cy.round().astype(int),cx.round().astype(int)];D=JW.moved(np.stack([V.MID[0]+(cx+.5-N/2)/k,V.MID[1]+(N/2-cy-.5)/k,zz],-1).reshape(-1,3)).reshape(ny,nx,3)*k*AT[name]
    i=np.clip(np.searchsorted(lx,gx[0],'right')-1,0,nx-2);j=np.clip(np.searchsorted(ly,gy[:,0],'right')-1,0,ny-2);s_=((gx[0]-lx[i])/(lx[i+1]-lx[i]))[None];t_=((gy[:,0]-ly[j])/(ly[j+1]-ly[j]))[:,None]
    def go(c):a,b,d_,e=(D[...,c][np.ix_(q,r)] for q,r in((j,i),(j,i+1),(j+1,i),(j+1,i+1)));one=s_+t_<=1;return np.where(one,a+(b-a)*s_+(d_-a)*t_,e+(d_-e)*(1-s_)+(b-e)*(1-t_))
    qx=gx+go(0);qy=gy-go(1);m,o,al=LP.layers(name);u=((qx-LP.BOX[0]+0.)*LP.Q).astype('f4');v=((qy-LP.BOX[1]+0.)*LP.Q).astype('f4');take=lambda im,e:cv2.remap(im,u,v,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=e);pre=take(np.dstack([o*al[...,None],al]).astype('f4'),(0,0,0,0));mm=take(m.astype('f4'),(1,1,1));g_=cv2.remap(GROUND.astype('f4'),gx,gy,cv2.INTER_LINEAR);r=g_*mm*(1-pre[...,3:])+pre[...,:3]
    r=np.dstack([r,cv2.remap((ZONE*255).astype('f4'),gx,gy,cv2.INTER_LINEAR)]);return cv2.resize(r,(w//ss_,h//ss_),interpolation=cv2.INTER_AREA).clip(0,255).round().astype('u1')
o=make('focus',MOUTH);cell('mouth','focus',o*ZONE[...,None]+BASE*(1-ZONE[...,None]),ZONE)
for n in AT:pics.append(('mouth',n,opened(n)))
skin=np.median(BASE[540:600,470:540].reshape(-1,3),0).astype('u1');cells={};x=y=h=0;out=[]
for reg,n,im in sorted(pics,key=lambda q:-q[2].shape[0]):
    a,b=im.shape[:2]
    if x+b+4>W:x=0;y+=h;h=0
    out.append((reg,n,im,x+2,y+2));x+=b+4;h=max(h,a+4)
H=int(np.ceil((y+h)/4)*4);A=np.zeros((H,W,4),'u1');A[...,:3]=skin
for reg,n,im,x,y in out:
    a,b=im.shape[:2];A[y-2:y+a+2,x-2:x+b+2]=cv2.copyMakeBorder(im,2,2,2,2,cv2.BORDER_REPLICATE);A[y-2:y,x-2:x+b+2,3]=0;A[y+a:y+a+2,x-2:x+b+2,3]=0;cells.setdefault(reg,{})[n]=[round(x/W,5),round(y/H,5),round(b/W,5),round(a/H,5)]
if GAME:cells['eyes']['half']=cells['eyes']['lid-half']
calm_=np.minimum(1,G(cv2.dilate((A[...,3]>0).astype('f4'),np.ones((13,13))),2.)*1.02)[...,None];A[...,:3]=(A[...,:3]*calm_+skin*(1-calm_)).round();A[...,:3][calm_[...,0]<.02]=skin
os.makedirs(OUT,exist_ok=True);cv2.imwrite(OUT+'/faces.png',A)
(ax,ay,_),(bx,by,_)=K['iris'];eye=np.array([V.MID[0]+((ax+bx)/2+.5-N/2)/k,V.MID[1]+(N/2-(ay+by)/2-.5)/k,(FRONT['eyes'][ay,ax]+FRONT['eyes'][by,bx])/2,1]);ahead=ib[:3,:3]@np.array([0,0,1.]);ahead/=np.linalg.norm(ahead)
def row(v,d):return [float(('%.'+str(d)+'f')%q) for q in np.asarray(v).ravel()]
sheets={r_:dict(p=row(o['p'],5),n=row(o['n'],2),u=row(o['u'],4),i=o['i'].ravel().tolist(),**({'d':row(o['d'],5),'c':row(o['c'],5)} if 'd' in o else {})) for r_,o in NETS.items()}
far=np.linalg.norm(SKINJ,axis=1);on=np.flatnonzero(far>3e-5);key,first=np.unique(np.round(MODEL.head['P'][on]*2e4).astype(int),axis=0,return_index=True);on=on[first];print('skin that the chin takes along:',len(on),'places, most %.1f mm'%(far.max()*1000))
J=dict(**(dict(mark=dict(at=[MX,MY],covered=round(COVERS,3))) if GAME else {}),eye=row((ib@eye)[:3],5),ahead=row(ahead,4),cells=cells,sheets=sheets,jaw=dict(p=row((np.c_[MODEL.head['P'][on],np.ones(len(on))]@ib.T)[:,:3],5),d=row(SKINJ[on]@ib[:3,:3].T,5)));json.dump(J,open(OUT+'/faces.json','w'),separators=(',',':'));print('atlas',W,H,{r_:list(c) for r_,c in cells.items()},'json',os.path.getsize(OUT+'/faces.json'))
import resource;print('largest: %d MB'%(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024))
