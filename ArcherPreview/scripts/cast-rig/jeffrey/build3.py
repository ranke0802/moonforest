# build3.py : the untouched head on his neck: weights, the way down into the scarf, a quiet light on the face. Leaves new.pkl (parts.py) and sheet.png
from gh import *
import pickle,shutil
from scipy.sparse import coo_matrix,diags
from scipy.spatial import cKDTree
d=pickle.load(open('geo2.pkl','rb'));V,N,U,G,first,inv,L=(d[k] for k in('V','N','U','G','first','inv','rim'));S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));un=(V-[MID,EYE,Z0])/S+[0,eye,0]
# the two black lines of the neck were modelled as ridges, and the cut end is a zigzag: both go, over the neck alone (behind and under the jaw), so that no ink catches there
up0=(V[first]-[MID,EYE,Z0])/S+[0,eye,0];g0=inv[G];e0=np.concatenate([g0[:,[0,1]],g0[:,[1,2]],g0[:,[2,0]]]);K0=len(first);A0_=coo_matrix((np.ones(len(e0)*2),(np.r_[e0[:,0],e0[:,1]],np.r_[e0[:,1],e0[:,0]])),shape=(K0,K0)).tocsr();A0_.data[:]=1;A0_=diags(1/np.maximum(np.asarray(A0_.sum(1)).ravel(),1))@A0_
def dl_(poly):
    q=np.array(poly);b_=np.full(K0,9.);a,c=up0[:,2],up0[:,1]
    for (a0,b0),(a1,b1) in zip(q[:-1],q[1:]):t=np.clip(((a-a0)*(a1-a0)+(c-b0)*(b1-b0))/((a1-a0)**2+(b1-b0)**2),0,1);b_=np.minimum(b_,np.hypot(a-a0-t*(a1-a0),c-b0-t*(b1-b0)))
    return b_
xx=up0[:,0];rl=np.where(xx>0,dl_([(-.012,.30),(-.018,.19),(-.032,.10),(-.047,.0)]),dl_([(-.014,.27),(-.02,.22),(-.055,.055),(-.066,0.)]));jw=np.interp(up0[:,1],[.10,.13,.18,.21,.26,.31,.36],[.19,.185,.150,.130,.100,.077,.065])
im9=cv2.imread('own.png');c9=samp(im9,U[None].astype('f4'))[0]@np.array([.114,.587,.299],'f4');dk=np.zeros(K0);np.maximum.at(dk,inv,(c9<112).astype(float));sknk=(dk<.5)&(up0[:,2]<jw-.03)&(np.abs(xx)<.2)
mk_=np.maximum(ss(.150,.085,up0[:,1])*(up0[:,2]<.125),ss(.030,.012,rl)*(np.abs(xx)>.08)*ss(.29,.24,up0[:,1]))*sknk;B0=V[first].copy();X0=B0.copy()
rm_=X0[L];zz=np.concatenate([rm_[-9:],rm_,rm_[:9]]);wn=np.hanning(15);wn/=wn.sum();X0[L]=np.stack([np.convolve(zz[:,k],wn,'same')[9:-9] for k in range(3)],1)
for i in range(120):
    Y0=X0+(A0_@X0-X0)*(.55*mk_)[:,None];Y0=Y0+(A0_@Y0-Y0)*(-.56*mk_)[:,None];Y0[L]=X0[L];X0=Y0
ab_=np.asarray(A0_.sum(1)).ravel()<.5;X0[ab_]=B0[ab_];mv0=np.linalg.norm(X0-B0,axis=1);print('neck evened: places',int((mv0>1e-5).sum()),'at most mm',(mv0*1000).max().round(1),'highest at raw y',up0[mv0>1e-5][:,1].max().round(3),'jaw and face moved',float(mv0[~sknk].max()));V=V.copy();V=X0[inv];un=(V-[MID,EYE,Z0])/S+[0,eye,0]
# small leftovers of the cap: every open end but the neck's is closed by a fan
GG=inv[G];E={}
for t in GG:
    for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):E[a,b]=1
rim={a:b for a,b in E if (b,a) not in E};onl=set(L.tolist());ex=[];left={a:b for a,b in rim.items() if a not in onl}
while left:
    a=next(iter(left));l=[a]
    while l[-1] in left:
        b=left.pop(l[-1])
        if b==l[0]:break
        l.append(b)
    if len(l)>2:ex+=[(first[l[0]],first[l[i+1]],first[l[i]]) for i in range(1,len(l)-1)]
print('closed',len(ex))
R=V[first][L];n=len(L);cen=R.mean(0);hwx,hwz=np.ptp(R[:,0])/2,np.ptp(R[:,2])/2;Rn=(R-cen)*[1,0,1];
# the columns of the way down go round evenly: angle never turning back, breadth as smooth as a neck
an0=np.unwrap(np.arctan2(Rn[:,2],Rn[:,0]));dirn=np.sign(an0[-1]-an0[0]);am=np.maximum.accumulate(an0*dirn);lin=np.linspace(am[0],am[0]+2*np.pi,n+1)[:n];am=.45*am+.55*lin
for _ in range(30):
    x_=np.r_[am[-1]-2*np.pi,am,am[0]+2*np.pi];am=.5*am+.25*(x_[:-2]+x_[2:])
rr_=np.hypot(Rn[:,0],Rn[:,2]);q_=np.linspace(0,2*np.pi,73);th_=np.mod(an0*dirn,2*np.pi);rb=np.array([np.median(rr_[np.abs(np.angle(np.exp(1j*(th_-t))))<.16]) if (np.abs(np.angle(np.exp(1j*(th_-t))))<.16).any() else rr_.mean() for t in q_]);rb[:-1]=np.convolve(np.r_[rb[-4:-1],rb[:-1],rb[:3]],np.ones(7)/7,'same')[3:-3];rb[-1]=rb[0]
rad_=np.interp(np.mod(am,2*np.pi),q_,rb);Rs=np.stack([np.cos(am*dirn)*rad_,0*am,np.sin(am*dirn)*rad_],1)
rings=[];C0=len(V)
for y,k,z,x in((1.518,1.06,-.010,.0),(1.499,1.22,-.022,.002),(1.480,(.090/hwx,.066/hwz),-.030,.004),(1.466,(.130/hwx,.096/hwz),-.046,.004)):
    kx,kz=k if isinstance(k,tuple) else (k,k);q=Rs*[kx,0,kz]
    if y<1.47:
        an=np.arctan2(q[:,2]/.100,q[:,0]/.135);rr=(np.abs(np.cos(an))**4+np.abs(np.sin(an))**4)**-.25;q=np.stack([np.cos(an)*rr*.135,0*rr,np.sin(an)*rr*.100],1)
    q=q+[cen[0]+x,0,cen[2]*(y>1.51)+z];q[:,1]=y;rings.append(q)
ids=[first[L]]+[C0+i*n+np.arange(n) for i in range(4)];nF=[]
for A,B in zip(ids[:-1],ids[1:]):
    for i in range(n):j=(i+1)%n;nF+=[(A[j],A[i],B[i]),(A[j],B[i],B[j])]
# a strip of its own for the neck's way down, in a free corner of the picture: the skin's colour just above the rim, going over into one even tone
im0=cv2.imread('own.png');T=im0.shape[0];A0=np.stack([U[:,0]*T,U[:,1]*T,np.zeros(len(U))],1).astype('f4');_,Q0,_=ras(A0,G.astype('i4'),T,T);used=cv2.dilate((Q0>=0).astype('u1'),np.ones((9,9),'u1'));SW,SH=n*2+8,28;ig=cv2.integral(used);fr=ig[SH:,SW:]-ig[:-SH,SW:]-ig[SH:,:-SW]+ig[:-SH,:-SW];oy,ox=np.argwhere(fr==0)[0] if (fr==0).any() else (None,None);print('free corner',ox,oy,SW,SH)
sk0=(im0@np.array([.114,.587,.299]))[(U[:,1]*T).astype(int).clip(0,T-1),(U[:,0]*T).astype(int).clip(0,T-1)];un0=un;cl=np.flatnonzero((sk0>150)&(un0[:,1]>.055)&(un0[:,1]<.16));cc_=im0[(U[cl,1]*T).astype(int).clip(0,T-1),(U[cl,0]*T).astype(int).clip(0,T-1)].astype(float);dd,jj=cKDTree(V[cl]).query(R+[0,.006,0],k=8);rc=(cc_[jj]).mean(1);rc=np.stack([np.convolve(np.r_[rc[-6:,k],rc[:,k],rc[:6,k]],np.ones(9)/9,'same')[6:-6] for k in range(3)],1);md=np.median(rc,0)
t_=np.clip(np.linspace(-.1,1.1,SH),0,1)[:,None,None];col_=np.stack([np.interp(np.arange(SW),np.r_[4+2*np.arange(n),4+2*n],np.r_[rc[:,k],rc[0,k]]) for k in range(3)],1)[None];im0[oy:oy+SH,ox:ox+SW]=(col_*(1-t_)+md*t_*.97).clip(0,255);cv2.imwrite('sheet.png',im0)
rings=[R.copy()]+rings;m1=n+1;rings=[np.concatenate([q,q[:1]]) for q in rings]
ids=[C0+i*m1+np.arange(m1) for i in range(5)];nF=[]
for A,B in zip(ids[:-1],ids[1:]):
    for i in range(n):nF+=[(A[i+1],A[i],B[i]),(A[i+1],B[i],B[i+1])]
V2=np.concatenate([V]+rings);U2=np.concatenate([U]+[np.stack([(ox+4+2*np.arange(m1)+.5)/T,np.full(m1,(oy+4+(SH-8)*i/4)/T)],1) for i in range(5)]);F2=np.concatenate([G]+([np.array(ex)] if ex else [])+[np.array(nF)]).astype(int)
rad=np.concatenate([(q-q[:-1].mean(0))*[1,0,1] for q in rings]);rad/=np.linalg.norm(rad,axis=1,keepdims=True);rad[:m1]=N[first[np.r_[L,L[:1]]]];N2=np.concatenate([N,rad]);nk=F2[-len(nF):];fn=np.cross(V2[nk[:,1]]-V2[nk[:,0]],V2[nk[:,2]]-V2[nk[:,0]]);print('neck faces outward',((fn*(V2[nk].mean(1)-cen))[:,[0,2]].sum(1)>0).mean())
# the light on his face: the turn of the surface evened over the skin (the shape itself stays), so that the shadow falls in one soft piece
pl=np.concatenate([first,np.arange(C0,len(V2))]);i2=np.r_[inv,len(first)+np.arange(len(V2)-C0)];i2[C0:C0+m1]=np.r_[L,L[:1]]  # the way down begins at the neck's own rim, and closes on itself: one skin
for q in range(1,5):i2[C0+q*m1+n]=i2[C0+q*m1]
FP=i2[F2];K=len(pl);e=np.concatenate([FP[:,[0,1]],FP[:,[1,2]],FP[:,[2,0]]]);A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(K,K)).tocsr();A.data[:]=1
im=cv2.imread('sheet.png').astype('f4');cu=samp(im,U2[None].astype('f4'))[0];sk=((cu@np.array([.114,.587,.299],'f4'))>120);skp=np.zeros(K);np.maximum.at(skp,i2,sk.astype(float));vp=V2[pl];up=(vp-[MID,EYE,Z0])/S+[0,eye,0]
reg=skp*(vp[:,1]<EYE+.045);D=diags(reg);B=A@D;B=B+diags(np.full(K,1e-6));B=diags(1/np.asarray(B.sum(1)).ravel())@B;Np=np.zeros((K,3));np.add.at(Np,i2,N2);Np/=np.linalg.norm(Np,axis=1,keepdims=True)+1e-12;Np[L]=np.stack([Rs[:,0],0*Rs[:,0],Rs[:,2]],1)/np.linalg.norm(Rs,axis=1,keepdims=True);q=Np.copy();still=np.zeros(K,bool);still[L]=1;still[len(first):]=1
for i in range(int(os.environ.get('CALM','140')) if 'os' in globals() else 140):q=np.where((reg[:,None]>0)&~still[:,None],.35*q+.65*(B@q),q)
q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-12;earz=np.abs(up[:,0])>.215;w=reg*(~earz)*ss(-.02,.08,up[:,2]);w=np.maximum(w,reg*ss(.24,.13,up[:,1])*(up[:,2]<.17))*.92;w[L]=1;Q=Np*(1-w[:,None])+q*w[:,None];Q/=np.linalg.norm(Q,axis=1,keepdims=True)+1e-12;mv=(w>0)[i2];N2[mv]=Q[i2][mv];print('light evened on',int((w>.5).sum()),'places')
# the hold: the head itself (hair, face, jaw, ears) wholly on its bone; the neck goes over evenly from the jaw to the chest, as a skin stretched between them would
hs=np.zeros(K);np.maximum.at(hs,i2,(~sk).astype(float));hs[len(first):]=0;jz_=np.interp(up[:,1],[.18,.21,.26,.31,.36],[.150,.130,.100,.077,.065]);h1=(up[:,1]>.335)|((up[:,1]>.17)&(up[:,2]>jz_-.012))|((up[:,2]>.115)&(up[:,1]>.095)&(vp[:,2]>.072))|((hs>0)&(up[:,1]>.17)&(np.arange(K)<len(first)));lowr=vp[:,1]<1.500
W3=np.zeros((K,3));W3[h1,0]=1;ls=ss(1.505,1.478,vp[:,1]);W3[lowr,1]=1-ls[lowr];W3[lowr,2]=ls[lowr];
# a lone corner of the head's in the midst of the neck's (a dark speck of the picture) is the neck's
nb=(A@h1.astype(float))/np.maximum(np.asarray(A.sum(1)).ravel(),1);sk_=(up[:,1]<.40)&(np.abs(up[:,0])<.2)&(up[:,2]<.09)
for _ in range(4):h1&=~(sk_&(nb<.55)&(up[:,1]<.36));nb=(A@h1.astype(float))/np.maximum(np.asarray(A.sum(1)).ravel(),1)
free=~h1&~lowr;used_=np.zeros(K,bool);used_[np.unique(FP)]=1;AA=A.copy();AA=diags(1/np.maximum(np.asarray(AA.sum(1)).ravel(),1))@AA
t0=np.clip((vp[:,1]-1.50)/.10,0,1);W3[free,0]=t0[free];W3[free,1]=1-t0[free]
for i in range(1500):W3[free]=(AA@W3)[free]
h_=W3[:,0].copy();e_=h_*h_*(3-2*h_);k_=np.where(h_<.9999,(1-e_)/np.maximum(1-h_,1e-6),0);W3[free]=np.stack([e_,W3[:,1]*k_,W3[:,2]*k_],1)[free]  # no kink where it begins and ends
W3[W3<.004]=0;W3/=np.maximum(W3.sum(1,keepdims=True),1e-9);w3=W3[i2];print('bending places',int(free.sum()),'at 1.52/1.55/1.58 m:',[round(float(np.median(W3[free&used_&(abs(vp[:,1]-y)<.006),0])),2) for y in(1.52,1.55,1.58)])
pickle.dump(dict(V=V2,F=F2,N=N2,cuv=U2[F2],w=w3,skin=None,U=(V2-[MID,EYE,Z0])/S+[0,eye,0]),open('new.pkl','wb'));print('head triangles',len(F2),'corners',len(V2))
