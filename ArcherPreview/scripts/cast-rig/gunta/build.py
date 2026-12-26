# build.py : net.pkl -> two nets with pictures and holds (out.json + bins, head.png, body.png) for pack.mjs, and an unpacked look at them
from body import *
import pickle,json,os
from scipy.sparse import coo_matrix,diags
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1));O='/home/claude/gunta/g/'
d=pickle.load(open(O+'net.pkl','rb'));V,raw,N,U,F,A,BF,rim=(d[k] for k in('V','raw','N','U','F','A','BF','rim'));H=Head('/home/claude/gunta/head/gunta-head-tripo.glb')
T=2048;pic=cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA)
# ---- the seam: from the ring of the new neck down to what the old one left of his skin
c=np.array([.004,0,.004]);an=lambda p:np.arctan2(p[...,2]-c[2],p[...,0]-c[0]);rv=np.unique([v for e in rim for v in e]);
_,k=np.unique(np.round(B.P[rv]*1e5).astype(int),axis=0,return_index=True);rv=rv[k];rall=B.P[rv].astype(float);y=B.P[rv][:,1];ra=an(B.P[rv]);yA=np.interp(ra,np.sort(an(V[A])),V[A][np.argsort(an(V[A]))][:,1]);ok=y<yA+.002;print('rim',len(rv),'used',ok.sum());rv=rv[ok];rv=rv[np.argsort(an(B.P[rv]))]
if ((an(V[A[1:]])-an(V[A[:-1]]))>0).mean()<.5:A=A[::-1]
A=np.roll(A,-int(np.argmin(an(V[A]))));PA=V[A];PB=B.P[rv].astype(float);n,m=len(A),len(rv)
nb=len(V);mp=PB;                       # rows: ring, half way, rim (a copy of its corners)
aA=np.unwrap(an(PA));aB=an(PB)
sidx=nb+np.arange(n);ridx=nb+n+np.arange(m);strip=[];i=j=0
# the ring again (own corners: the seam has a strip of the picture for itself)
while i<n or j<m:
    ai=aA[i] if i<n else aA[0]+2*np.pi+1e-3;a1=(aA[(i+1)%n]+(2*np.pi if i+1>=n else 0)) if i<n else 9e9;b1=(aB[(j+1)%m]+(2*np.pi if j+1>=m else 0)) if j<m else 9e9
    if a1<=b1:strip.append((sidx[i%n],sidx[(i+1)%n],ridx[j%m]));i+=1
    else:strip.append((sidx[i%n],ridx[(j+1)%m],ridx[j%m]));j+=1
strip=np.array(strip);V2=np.concatenate([V,PA,PB]);fn=np.cross(V2[strip[:,1]]-V2[strip[:,0]],V2[strip[:,2]]-V2[strip[:,0]]);out=((V2[strip].mean(1)-c)*[1,0,1]*fn).sum(1)+fn[:,1]*.03
if (out<0).mean()>.5:strip=strip[:,::-1];out=-out
print('seam',len(strip),'facing in',int((out<0).sum()));strip=strip[out>0]   # where cloth stands over the ring the second skin below does
# picture for it: the neck's own colour at the ring, going over into the one tone of his skin
lum=np.array([.114,.587,.299]);near=(raw[:,1]<.30)&(np.abs(raw[:,0])<.17)&(raw[:,2]<.15);co=samp(pic,U[None].astype('f4'))[0].astype(float);sk=(co[:,2]-co[:,0]>60)&(co@lum>140);tone=np.median(co[near&sk],0);print('new skin',tone.round(),'old',np.median(cols(B)[np.load(O+'cls.npz')['sk']>.5],(0,1)).round())
P2=np.stack([U[:,0]*T,U[:,1]*T,np.zeros(len(U))],1).astype('f4');_,Qi,_=ras(P2,F.astype('i4'),T,T);full=np.stack([H.U[:,0]*T,H.U[:,1]*T,np.zeros(len(H.U))],1).astype('f4');used=cv2.dilate((Qi>=0).astype('u1'),np.ones((7,7)));SW,SH=n+12,24
ig=cv2.integral(used);fr=ig[SH:,SW:]-ig[:-SH,SW:]-ig[SH:,:-SW]+ig[:-SH,:-SW];oy,ox=np.argwhere(fr==0)[0];cA=samp(pic,U[A][None].astype('f4'))[0].astype(float);cA=np.stack([np.convolve(np.r_[cA[-6:,k],cA[:,k],cA[:6,k]],np.ones(9)/9,'same')[6:-6] for k in range(3)],1);dk_=(cA@lum)<158;cA[dk_]=tone;print('patch',ox,oy,'ring colours',cA.min(0).round(),cA.max(0).round())
t=ss(.0,.7,np.linspace(-.2,1.2,SH))[:,None,None];col=np.stack([np.interp(np.arange(SW)-6,np.arange(n+1),np.r_[cA[:,k],cA[0,k]]) for k in range(3)],1)[None];pic[oy:oy+SH,ox:ox+SW]=(col*(1-t)+tone*t).clip(0,255).round()
uA=np.stack([(ox+6+np.arange(n)+.5)/T,np.full(n,(oy+4.)/T)],1);bi=np.interp(np.mod(aB-aA[0],2*np.pi)+aA[0],np.r_[aA,aA[0]+2*np.pi],np.arange(n+1));uB=np.stack([(ox+6+bi+.5)/T,np.full(m,(oy+SH-4.)/T)],1)
# the strip's last triangles close on the first corner: give those corners a second place at the far end
S=strip.copy();Vx,Ux,src=[],[],[]
for tr in S:
    us=[(uA[v-nb,0] if v<nb+n else uB[v-nb-n,0]) for v in tr]
    if max(us)-min(us)>n/2/T:
        for q in range(3):
            if us[q]-min(us)<n/2/T:
                v=tr[q];Vx.append(V2[v]);Ux.append([us[q]+n/T,(uA[v-nb,1] if v<nb+n else uB[v-nb-n,1])]);src.append(v);tr[q]=nb+n+m+len(Vx)-1
# under the seam a second skin goes on down inside the collar: whatever opens between the seam and the cloth shows skin
ths=np.linspace(-np.pi,np.pi,181)[:-1];hB=np.hypot(PB[:,0]-c[0],PB[:,2]-c[2]);per=lambda v,t:np.interp(t,np.r_[aB[-3:]-2*np.pi,aB,aB[:3]+2*np.pi],np.r_[v[-3:],v,v[:3]]);sm=lambda v:np.convolve(np.r_[v[-4:],v,v[:4]],np.ones(5)/5,'same')[4:-4]
hA=np.hypot(PA[:,0]-c[0],PA[:,2]-c[2]);oA=np.argsort(aA);pa=lambda v:np.interp(np.mod(ths-aA[0],2*np.pi)+aA[0],np.r_[aA[oA],aA[oA][0]+2*np.pi],np.r_[v[oA],v[oA][0]])
r0,y0=pa(hA)-.0003,pa(PA[:,1])+.004;# out to wherever the cloth begins (also where it stands higher than the ring), a little into it, then down
ga=an(rall);gr=np.hypot(rall[:,0]-c[0],rall[:,2]-c[2]);r1,y1=np.zeros(180),np.zeros(180)
for i_,t_ in enumerate(ths):
    d_=np.abs(np.angle(np.exp(1j*(ga-t_))));w_=np.exp(-(d_/.16)**2)+1e-9;hi_=d_<.30;y1[i_]=max((w_*rall[:,1]).sum()/w_.sum(),rall[d_<.13][:,1].max() if (d_<.13).any() else 0);r1[i_]=max((w_*gr).sum()/w_.sum(),gr[hi_].max() if hi_.any() else 0,r0[i_]+.004)
y1=np.maximum(sm(y1),y1)-.0015;front_=np.clip((np.sin(ths)-.72)/.2,0,1);y1=y1*(1-front_)+np.minimum(y1,y0-.012)*front_-.004*front_;y2=y1-.016
# as far as the cloth's inner side, by a ray from the middle of the neck: a millimetre short of it (his collar is one cloth thick)
Tb=B.P[BF].astype(float);tk_=(Tb[...,1].max(1)>1.36)&(np.abs(Tb[...,0]).min(1)<.13);TbF=BF[tk_];Tb=Tb[tk_]
def reach_(t_,h_):
    o_=np.array([c[0],h_,c[2]]);dv=np.array([np.cos(t_),0,np.sin(t_)]);e1,e2=Tb[:,1]-Tb[:,0],Tb[:,2]-Tb[:,0];pv=np.cross(dv,e2);de=(e1*pv).sum(1);de=np.where(np.abs(de)<1e-14,1e-14,de);tv=o_-Tb[:,0];u_=(tv*pv).sum(1)/de;qv=np.cross(tv,e1);v_=(qv@dv)/de;t__=(e2*qv).sum(1)/de;hit=(u_>=-1e-6)&(v_>=-1e-6)&(u_+v_<=1+1e-6)&(t__>.03);return t__[hit].min() if hit.any() else np.nan
h1=np.array([reach_(t_,h_) for t_,h_ in zip(ths,y1)]);h2=np.array([reach_(t_,h_) for t_,h_ in zip(ths,y2)]);print('second skin: cloth met at',np.isfinite(h1).sum(),np.isfinite(h2).sum(),'of 72; mm',np.nanmin(h1).round(3),np.nanmax(h1).round(3))
lim=.082;h1=np.where(np.isfinite(h1)&(h1<lim),h1-.0013,np.minimum(r1,lim)-.003);h2=np.where(np.isfinite(h2)&(h2<lim),h2-.0024,h1-.003);mn=lambda v:np.minimum(v,np.minimum(np.roll(v,1),np.roll(v,-1))*.35+v*.65);r1,r2=mn(h1),np.minimum(mn(h2),h1+.012)
sk_rows=[np.stack([c[0]+np.cos(ths)*a_,b_,c[2]+np.sin(ths)*a_],1) for a_,b_ in((r0,y0),(r1,y1),(r2,y2))]
Rn=(PB-c)*[1,0,1];Rn/=np.linalg.norm(Rn,axis=1,keepdims=True);nB=Rn*.9+[0,.35,0];nB/=np.linalg.norm(nB,axis=1,keepdims=True)
Vn=np.concatenate([V2]+([np.array(Vx)] if Vx else []));Nn=np.concatenate([N,N[A],nB]);Nn=np.concatenate([Nn,Nn[src]]) if src else Nn;Un=np.concatenate([U,uA,uB]+([np.array(Ux)] if Ux else []));Fn=np.concatenate([F,S])
q0=len(Vn);L_=len(ths);far=np.arctan2(sk_rows[0][:,2]-c[2],sk_rows[0][:,0]-c[0]);nr=np.stack([np.cos(far),0*far+.2,np.sin(far)],1);nr/=np.linalg.norm(nr,axis=1,keepdims=True);Vn=np.concatenate([Vn]+sk_rows);Nn=np.concatenate([Nn]+[nr]*3);Un=np.concatenate([Un]+[np.tile([(ox+n/2)/T,(oy+SH-3.)/T],(3*L_,1))]);sf=[]
for a_ in(0,1):
    for i_ in range(L_):p_,q_,u_,v_=q0+a_*L_+i_,q0+a_*L_+(i_+1)%L_,q0+(a_+1)*L_+i_,q0+(a_+1)*L_+(i_+1)%L_;sf+=[(p_,q_,u_),(q_,v_,u_)]
sf=np.array(sf);fn=np.cross(Vn[sf[:,1]]-Vn[sf[:,0]],Vn[sf[:,2]]-Vn[sf[:,0]]);
if ((Vn[sf].mean(1)-c)*[1,0,1]*fn).sum()<0:sf=sf[:,::-1]
Fn=np.concatenate([Fn,sf])
# ---- the hold
J=len(B.names);HD=B.names.index('mixamorig:Head');WB=np.zeros((len(B.P),J));np.add.at(WB,(np.repeat(np.arange(len(B.P)),4),B.J.ravel()),B.W.ravel())
for nm in('mixamorig:HeadTop_End','headfront'):WB[:,HD]+=WB[:,B.names.index(nm)];WB[:,B.names.index(nm)]=0
_,ff,ii=np.unique(np.round(Vn*1e6).astype(int),axis=0,return_index=True,return_inverse=True);ii=ii.ravel();K=len(ff);Fw=ii[Fn];e=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]);Ad=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(K,K)).tocsr();Ad.data[:]=1;Ad=diags(1/np.maximum(np.asarray(Ad.sum(1)).ravel(),1))@Ad
r=(Vn[ff]-[-.003,EYE:=1.5585-.5095*.344,.015])/.344;cc_=samp(pic,Un[ff][None].astype('f4'))[0].astype(float);dark=(cc_@lum<150)|(cc_[:,2]-cc_[:,0]<55);jaw=np.interp(r[:,1],[.10,.19,.22,.28,.35],[.22,.150,.122,.060,.050])
free=(~dark)&(r[:,1]<.335)&(r[:,2]<jaw)&(np.abs(r[:,0])<.185);free[ii[nb+n:]]=0;skirt=np.zeros(K,bool);skirt[ii[q0:]]=1
W=np.zeros((K,J));W[~free,HD]=1;W[skirt]=0
for q in range(m):W[ii[nb+n+q]]=WB[rv[q]]
g=W.copy();g[free,HD]=.8;g[free,B.names.index('mixamorig:Neck')]=.2;use=np.flatnonzero(g.sum(0)>0);w=g[:,use]
AA=Ad.tocsr()[free]
for _ in range(2500):w[free]=AA@w
W[:,use]=w
# the second skin is held as the seam above it: its top row as the ring, the others as the rim they are nearest to
def on_cloth(p_):
    # the place of the cloth beside it (barycentric on the nearest triangle), and how that is held
    t_=Tb;e0,e1,v_=t_[:,1]-t_[:,0],t_[:,2]-t_[:,0],p_-t_[:,0];d00,d01,d11,d20,d21=(e0*e0).sum(1),(e0*e1).sum(1),(e1*e1).sum(1),(v_*e0).sum(1),(v_*e1).sum(1);dn=np.maximum(d00*d11-d01*d01,1e-18);b1=np.clip((d11*d20-d01*d21)/dn,0,1);b2=np.clip((d00*d21-d01*d20)/dn,0,1);k_=np.maximum(b1+b2,1);b1/=k_;b2/=k_
    q_=t_[:,0]+e0*b1[:,None]+e1*b2[:,None];i_=((q_-p_)**2).sum(1).argmin();f_=TbF[i_];return WB[f_[0]]*(1-b1[i_]-b2[i_])+WB[f_[1]]*b1[i_]+WB[f_[2]]*b2[i_]
for i_ in range(L_):
    W[ii[q0+i_]]=W[ii[A[np.argmin(np.linalg.norm(PA-Vn[q0+i_],axis=1))]]]
    for r_ in(1,2):W[ii[q0+r_*L_+i_]]=on_cloth(Vn[q0+r_*L_+i_])
h=W[:,HD].copy();print('free corners',free.sum(),'head share at the ring',h[ii[A]].min().round(2),h[ii[A]].max().round(2))
Wn=W[ii];jn=np.argsort(-Wn,1)[:,:4];wn=np.take_along_axis(Wn,jn,1);wn/=wn.sum(1,keepdims=True);jn[wn==0]=0
# ---- pictures: what is left of his skin on the body takes the new tone; clothes painted deeper, linen as it was
a=cv2.imread(D+'tex0.png').astype('f4');b=cv2.imread('/home/claude/gunta/body-cloth.png').astype('f4');la=a@lum.astype('f4');rb,rg=a[...,2]-a[...,0],a[...,2]-a[...,1]
linen=cv2.GaussianBlur(cv2.morphologyEx(((la>150)&(rg<27)).astype('u1'),cv2.MORPH_CLOSE,np.ones((9,9))).astype('f4'),(0,0),3)[...,None];b=b*(1-linen*.75)+a*linen*.75
# cloth against cloth: what has run over an edge from the other one goes back (his collar against the cape)
def edges(im):
    q=B.P[BF].mean(1);cl=np.median(cols(B,BF),1);l_=cl@lum;cape=(l_<128)&(cl[:,2]-cl[:,0]<30);crm=(l_>150)&(cl[:,2]-cl[:,1]<27);zone=(q[:,1]>1.30)&(np.abs(q[:,0])<.15)&(q[:,2]>-.12);W_=im.shape[0];A=np.stack([B.U[:,0]*W_,B.U[:,1]*W_,np.zeros(len(B.U))],1).astype('f4');la_=im@lum.astype('f4');red=im[...,2]-im[...,1]
    for sel,good,nm in((cape&zone,lambda:(la_<118),'cape'),(crm&zone,lambda:(la_>150)&(red<27),'collar')):
        _,Qe,_=ras(A,BF[sel].astype('i4'),W_,W_);isl=Qe>=0;g_=isl&good();bad=isl&~g_;w0=cv2.erode(g_.astype('u1'),np.ones((3,3))).astype('f4');acc=np.zeros_like(im);hv=np.zeros(la_.shape,'f4')
        for sg in(3,8,20,50):
            w1=cv2.GaussianBlur(w0,(0,0),sg);v1=cv2.GaussianBlur(im*w0[...,None],(0,0),sg)/np.maximum(w1,1e-5)[...,None];k1=np.clip(w1*8,0,1)*(1-hv);acc+=v1*k1[...,None];hv+=k1
        mk=cv2.GaussianBlur(cv2.dilate(bad.astype('u1'),np.ones((5,5))).astype('f4'),(0,0),1.)*cv2.dilate(isl.astype('u1'),np.ones((5,5)))*np.clip(hv,0,1);im=im*(1-mk[...,None])+acc/np.maximum(hv,1e-4)[...,None]*mk[...,None];print('edge',nm,int(bad.sum()))
    return im.astype('f4')
b=edges(b)
m0=cv2.morphologyEx(((rg>20)&(rb>45)&(la>95)).astype('u1'),cv2.MORPH_OPEN,np.ones((5,5)));old=np.median(a[m0>0],0);m1=cv2.GaussianBlur(cv2.dilate(m0,np.ones((5,5))).astype('f4'),(0,0),1.5)[...,None];b=b*(1-m1)+(b*(tone/old))*m1;print('old skin',old.round())
# the two dabs of ink at the ends of the mouth: skin, and the line goes out thin where it was going
def dabs(pic):
    A=np.stack([Un[:,0]*T,Un[:,1]*T,np.zeros(len(Un))],1).astype('f4');_,Qf,bb=ras(A,Fn.astype('i4'),T,T);h=Qf>=0;f_=Fn[np.maximum(Qf,0)];P_=(Vn[f_]*bb[...,None]).sum(-2)*1000;X,Y,Zz=P_[...,0],P_[...,1],P_[...,2];fr=h&(Zz>40);out=pic.astype(float)
    for sx,cx_,cy_ in((-1,-31.2,1496.),(1,34.3,1497.)):
        near_=fr&(np.abs(X-cx_)<9)&(np.abs(Y-cy_)<8);r_=np.hypot((X-cx_)/5.6,(Y-cy_)/4.0);ring_=near_&(r_>1.15)&(r_<1.7)&(pic@lum>150);sk_=np.median(pic[ring_],0);a_=ss(1.15,.8,r_)*near_;out=out*(1-a_[...,None])+sk_*a_[...,None];print('mouth end',int(near_.sum()),sk_.round())
        x0,y0,x1,y1=((-26.8,1494.7,-30.6,1496.2) if sx<0 else (30.2,1495.6,34.0,1497.0));t_=np.clip(((X-x0)*(x1-x0)+(Y-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2),0,1);d_=np.hypot(X-x0-t_*(x1-x0),Y-y0-t_*(y1-y0));w_=.42*(1-t_)**.6+.06;l_=ss(w_+.22,w_-.12,d_)*near_*.8;out=out*(1-l_[...,None])+np.array([46,60,86.])*l_[...,None]
    return out.clip(0,255).round().astype('u1')
pic=dabs(pic)
cv2.imwrite(O+'head.png',pic);cv2.imwrite(O+'body.png',b.clip(0,255).round().astype('u1'))
# the light on his face, as on Jeffrey's (jeffrey/build3.py): the turn of the surface evened over the skin, corners where they were, so that a shade ends in one soft line. Ears keep theirs.
_,f3,i3=np.unique(np.round(Vn*1e6).astype(int),axis=0,return_index=True,return_inverse=True);i3=i3.ravel();K3=len(f3);Fp=i3[Fn];e=np.concatenate([Fp[:,[0,1]],Fp[:,[1,2]],Fp[:,[2,0]]]);A3=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(K3,K3)).tocsr();A3.data[:]=1
c3=samp(pic,Un[None].astype('f4'))[0].astype(float);dk3=np.zeros(K3);np.maximum.at(dk3,i3,((c3@lum<128)|(c3[:,2]-c3[:,0]<45)).astype(float));v3=(Vn[f3]-[-.003,EYE,.015])/.344;reg=(1-dk3)*(v3[:,1]<.72)*(v3[:,1]>.02)
# brows, eyes and mouth are paint on the same skin: they go with it
reg=np.maximum(reg,((v3[:,2]>.17)&(np.abs(v3[:,0])<.17)&(v3[:,1]>.22)&(v3[:,1]<.60)&(np.array([1.])>0)).astype(float)*(np.abs(v3[:,1]-.60)>.0))
B3=A3@diags(reg);B3=diags(1/np.maximum(np.asarray(B3.sum(1)).ravel(),1e-6))@B3;Np=np.zeros((K3,3));np.add.at(Np,i3,Nn);Np/=np.linalg.norm(Np,axis=1,keepdims=True)+1e-12;q3=Np.copy();on_=(reg>0)&(np.asarray((A3@diags(reg)).sum(1)).ravel()>0)
for _ in range(int(os.environ.get('CALM','140'))):q3=np.where(on_[:,None],.35*q3+.65*(B3@q3),q3)
q3/=np.linalg.norm(q3,axis=1,keepdims=True)+1e-12;ear=(np.abs(v3[:,0])>.175)&(v3[:,2]<.10)&(v3[:,1]>.33);w3=np.where(on_&~ear,.92*ss(-.06,.06,v3[:,2]),0)
Q3=Np*(1-w3[:,None])+q3*w3[:,None];Q3/=np.linalg.norm(Q3,axis=1,keepdims=True)+1e-12;mv=(w3>0)[i3];Nn=Nn.copy();Nn[mv]=Q3[i3][mv];print('light evened on',int(mv.sum()),'corners')
use=np.unique(BF);to=np.full(len(B.P),-1);to[use]=np.arange(len(use))
jb=np.argsort(-WB[use],1)[:,:4];wb=np.take_along_axis(WB[use],jb,1);wb/=wb.sum(1,keepdims=True);jb[wb==0]=0
hu=np.unique(Fn);ht=np.full(len(Vn),-1);ht[hu]=np.arange(len(hu));Vn,Nn,Un,jn,wn,Fn=Vn[hu],Nn[hu],Un[hu],jn[hu],wn[hu],ht[Fn];assert np.isfinite(wn).all()
parts=dict(body=dict(P=B.P[use],N=B.N[use],U=B.U[use],J=jb,W=wb,F=to[BF]),head=dict(P=Vn,N=Nn,U=Un,J=jn,W=wn,F=Fn))
ty=dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4')
for k,p in parts.items():
    for q,v in p.items():np.ascontiguousarray(v,ty[q]).tofile(O+k+'.'+q)
pickle.dump(parts,open(O+'parts.pkl','wb'));print({k:(len(p['P']),len(p['F'])) for k,p in parts.items()})
