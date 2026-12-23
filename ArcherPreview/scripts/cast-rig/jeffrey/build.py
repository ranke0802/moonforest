# build.py : Jeffrey with the new head: neck down into the scarf, picture of its own (1024), weights; leaves new.pkl and sheet.png
from gh import *
import pickle,xatlas
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt
rm=lambda i,X,Y,f=cv2.INTER_LINEAR:(lambda n:(lambda r:r.reshape(-1,*r.shape[2:])[:len(X)])(cv2.remap(i,np.resize(X.astype('f4'),(n,1024)),np.resize(Y.astype('f4'),(n,1024)),f)))(-(-len(X)//1024))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
D=pickle.load(open('low.pkl','rb'));V,F,N,NS,skin=D['V'].astype(float),D['F'],D['N'].astype(float),D['NS'].astype(float),D['skin'];S,EYE,MID,Z0,eye=(D[k] for k in('S','EYE','MID','Z0','eye'));U=lambda P:(P-[MID,EYE,Z0])/S+[0,eye,0]
# ---- the neck: its open end, taken down inside the scarf
def ends(F):
    E={};
    for t in F:
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):E[(a,b)]=E.get((a,b),0)+1
    rim={a:b for (a,b) in E if (b,a) not in E};loops=[];left=dict(rim)
    while left:
        a=next(iter(left));L=[a]
        while left and L[-1] in left:
            b=left.pop(L[-1])
            if b==L[0]:break
            L.append(b)
        loops.append(L)
    return sorted(loops,key=len)
for it in range(12):
    loops=ends(F);on=np.zeros(len(V),bool);on[loops[-1]]=1;b3=on[F].all(1)
    if not b3.any():break
    F=F[~b3];skin=skin[~b3]
print('rim cleaned',it)
loops.sort(key=len);L=loops[-1];print('open ends',[len(l) for l in loops],V[L].min(0).round(3),V[L].max(0).round(3))
for l in loops[:-1]:
    if len(l)==3:F=np.concatenate([F,[[l[1],l[0],l[2]]]]);skin=np.r_[skin,U(V[l].mean(0)[None])[0,1]<.3]
R=V[L].copy()
for i in range(2):R=(R+(np.roll(R,1,0)+np.roll(R,-1,0))/2)/2
R[:,1]=V[L][:,1].min()-.004;V[L]=R
from scipy.sparse import coo_matrix,diags
E3=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);A3=coo_matrix((np.ones(len(E3)*2),(np.r_[E3[:,0],E3[:,1]],np.r_[E3[:,1],E3[:,0]])),shape=(len(V),)*2).tocsr();A3.data[:]=1;A3=diags(1/np.maximum(np.asarray(A3.sum(1)).ravel(),1))@A3;ns_=(U(V)[:,1]<.135)&(U(V)[:,2]<.13);ns_[L]=0;hh=np.zeros(len(V),bool);hh[F[~skin].ravel()]=1;ns_&=~hh
for i in range(12):V[ns_]=(.4*V+.6*(A3@V))[ns_]
cen=R.mean(0);hwx,hwz=np.ptp(R[:,0])/2,np.ptp(R[:,2])/2;rings=[];C0=len(V);extra=[]
for y,k,z,x in((1.522,1.05,-.012,.0),(1.499,1.22,-.024,.002),(1.480,(.090/hwx,.066/hwz),-.030,.004),(1.466,(.130/hwx,.096/hwz),-.046,.004)):
    kx,kz=k if isinstance(k,tuple) else (k,k);q=(R-cen)*[kx,0,kz]
    if y<1.47:
        # the floor of the scarf: nearly square, out to its walls
        an_=np.arctan2(q[:,2]/.100,q[:,0]/.135);rr=(np.abs(np.cos(an_))**4+np.abs(np.sin(an_))**4)**-.25;q=np.stack([np.cos(an_)*rr*.135,0*rr,np.sin(an_)*rr*.100],1)
    q=q+[x+MID+.004,0,z];q[:,1]=y;rings.append(q);extra.append(q)
V2=np.concatenate([V]+extra);nF=[];n=len(L);ids=[np.array(L)]+[C0+i*n+np.arange(n) for i in range(4)]
for A,B in zip(ids[:-1],ids[1:]):
    for i in range(n):j=(i+1)%n;nF+=[(A[j],A[i],B[i]),(A[j],B[i],B[j])]
F2=np.concatenate([F,np.array(nF)]);skin2=np.r_[skin,np.ones(len(nF),bool)]
fn=np.cross(V2[F2[:,1]]-V2[F2[:,0]],V2[F2[:,2]]-V2[F2[:,0]]);rad=V2[F2].mean(1)-[MID,0,-.015];print('neck faces outward',((fn*rad)[len(F):,[0,2]].sum(1)>0).mean())
NN=np.zeros_like(V2);
for k in range(3):np.add.at(NN,F2[:,k],fn)
NN/=np.linalg.norm(NN,axis=1,keepdims=True)+1e-12;u=U(V2);sv=np.zeros(len(V2));np.maximum.at(sv,F2.ravel(),np.repeat(skin2,3));hv=np.zeros(len(V2));np.maximum.at(hv,F2.ravel(),np.repeat(~skin2,3));fw=(sv>0)*(hv<1)*ss(.0,.1,u[:,2])*ss(.60,.52,u[:,1])*ss(.09,.13,u[:,1]);Nn=NN.copy();Nn[:len(V)]=N;Nn[:len(V)]=Nn[:len(V)]*(1-.85*fw[:len(V),None])+NS*.85*fw[:len(V),None];Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12;NN=Nn;NN[L]=(NN[L]*[1,.2,1]);NN/=np.linalg.norm(NN,axis=1,keepdims=True)+1e-12
# hair and skin do not share a corner: each has its own picture; the shading may stay joined
# ---- the sheet: the face as seen round the front, ears and neck, hair
T=1024;c=V2[F2].mean(1);uc=U(c);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
th=lambda P:np.arctan2(P[:,0],P[:,2]+.06);ang=th(uc);nr=fn[:,0]*np.sin(ang)+fn[:,2]*np.cos(ang)
face=skin2&(uc[:,1]>.095)&(uc[:,1]<.70)&(np.abs(ang)<1.02)&(nr>.12)&(np.abs(U(V2)[F2][:,:,0]).max(1)<.232)&(U(V2)[F2][:,:,1].min(1)>.094)&(U(V2)[F2][:,:,1].max(1)<.702);print('face',face.sum(),'other skin',(skin2&~face).sum(),'hair',(~skin2).sum())
FW,FH=520,470;a=th(u);fx=(np.sin(a*.75)/np.sin(1.12*.75));fy=(.70-u[:,1])/(.70-.095);uvf=np.stack([6+(fx*.5+.5)*(FW-12),6+fy*(FH-12)],1)/T
cuv=np.zeros((len(F2),3,2));cuv[face]=uvf[F2[face]];print('face px/mm',round((FH-12)/((.70-.095)*S*1000),2))
def pack(sel,w,h):
    f=F2[sel];use,inv=np.unique(f,return_inverse=True);P=V2[use].astype('f4');f=inv.reshape(-1,3).astype('u4');lo,hi=100.,9000.;best=None
    A0=xatlas.Atlas();A0.add_mesh(P,f,NN[use].astype('f4'));co=xatlas.ChartOptions();co.max_iterations=3;co.normal_deviation_weight=1.2;co.max_cost=4
    for it in range(9):
        t=(lo*hi)**.5;A=xatlas.Atlas();A.add_mesh(P,f,NN[use].astype('f4'));po=xatlas.PackOptions();po.padding=3;po.texels_per_unit=t;po.resolution=min(w,h);po.create_image=False;po.bruteForce=False;A.generate(co,po)
        if A.atlas_count==1 and A.width<=w and A.height<=h:lo=t;best=(t,A[0],A.width,A.height)
        else:hi=t
    t,(vm,ix,uv),W_,H_=best;print('packed',len(f),'px/mm',round(t/1000,2),W_,H_);return ix,uv*[W_,H_]
o=np.flatnonzero(skin2&~face);ix,uv=pack(o,FH,FH);cuv[o]=(uv[ix]+[FW,0])/T
for sd in(0,1):
    o=np.flatnonzero(~skin2&((uc[:,0]>.02)==bool(sd)));ix,uv=pack(o,T//2,T-FH-2);cuv[o]=(uv[ix]+[sd*T//2,FH+2])/T
# ---- what lies under each texel
I=np.arange(len(F2)*3).reshape(-1,3);pix=np.concatenate([cuv.reshape(-1,2)*T,np.zeros((len(F2)*3,1))],1);_,Q,b=ras(pix,I,T,T);hit=Q>=0;tq=Q[hit];bb=b[hit];pos=(V2[F2[tq]]*bb[...,None]).sum(1);nor=(NN[F2[tq]]*bb[...,None]).sum(1);nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-9;isk=skin2[tq]
H=Head();hp,hf,hu,hs=D['hiV'].astype(float),D['hiF'],D['hiU'],D['hiskin'];tex=cv2.GaussianBlur(H.tex,(0,0),1.6)
# samples all over the generated head, and the nearest of the same kind
tri=hp[hf];ar=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1);rng=np.random.RandomState(1);nS=1600000;k=np.sort(rng.choice(len(hf),nS,p=ar/ar.sum()));r1,r2=np.sqrt(rng.rand(nS)),rng.rand(nS);w=np.stack([1-r1,r1*(1-r2),r1*r2],1);sp=(tri[k]*w[...,None]).sum(1);su=(hu[hf[k]]*w[...,None]).sum(1);raw=(H.P[hf[k]]*w[...,None]).sum(1);sc=samp(tex,su.reshape(1600,-1,2)).reshape(-1,3).astype(float);sk=hs[k]
col=np.zeros((len(pos),3));rw=np.zeros((len(pos),3));dist=np.zeros(len(pos))
for kind in(True,False):
    m=isk==kind;s=np.flatnonzero(sk==kind);d,i=cKDTree(sp[s]).query(pos[m],k=4,workers=2);wt=1/(d+2e-4);wt/=wt.sum(1,keepdims=True);col[m]=(sc[s][i]*wt[...,None]).sum(1);rw[m]=(raw[s][i]*wt[...,None]).sum(1);dist[m]=d[:,0]
# the face: read straight through its own drawing-board from the generated head, not from scattered samples
hu_=U(hp);ha=th(hu_);hx=np.sin(ha*.75)/np.sin(1.12*.75);hy=(.70-hu_[:,1])/(.70-.095);kq=4;ht=hf[hs&(np.abs(ha[hf]).max(1)<1.12)];Zq,Tq,bq=ras(np.stack([(6+(hx*.5+.5)*(FW-12))*kq,(6+hy*(FH-12))*kq,hu_[:,2]*1000],1),ht,FW*kq,FH*kq);dq=samp(H.tex,at(hu,ht,Tq,bq)).astype('f4');ok=(Tq>=0).astype('f4');ws=cv2.resize(ok,(FW,FH),interpolation=cv2.INTER_AREA);dq=cv2.resize(dq*ok[...,None],(FW,FH),interpolation=cv2.INTER_AREA)/np.maximum(ws,1e-3)[...,None]
yy_,xx_=np.nonzero(hit);fm_=face[tq]&(yy_<FH)&(xx_<FW);good=np.zeros(len(tq),bool);good[fm_]=ws[yy_[fm_],xx_[fm_]]>.6;col[good]=dq[yy_[good],xx_[good]]
up=U(pos);x,y,z=up.T;KF=2600;bx=(-.26,.26,.17,.62);wf_,hf_=int((bx[1]-bx[0])*KF),int((bx[3]-bx[2])*KF);ry=H.P[:,1]-.078*H.P[:,0];Zf,Tf,bf=ras(np.stack([(H.P[:,0]-bx[0])*KF,(bx[3]-ry)*KF,H.P[:,2]*KF],1),hf,wf_,hf_);fp=samp(H.tex,at(H.U,hf,Tf,bf)).astype('f4');fp=cv2.GaussianBlur(fp,(0,0),KF/(((FH-12)/(.70-.095)))*.42);cv2.imwrite('fp.png',fp)
f2=face[tq]&(x>bx[0])&(x<bx[1])&(y>bx[2])&(y<bx[3]);col[f2]=rm(fp,(x[f2]-bx[0])*KF-.5,(bx[3]-y[f2])*KF-.5);
LW=np.array([.114,.587,.299]);lum=col@LW
# ---- skin: one clean colour; eyes, brows and mouth as they were drawn; everything baked in goes
SK=np.array([133,165,211.]);med=np.array([123,162,216.])
box=lambda x0,x1,y0,y1,e=.012:ss(x0-e,x0,x)*ss(x1+e,x1,x)*ss(y0-e,y0,y)*ss(y1+e,y1,y)
isf=face[tq]
oval=lambda cx,cy,rx,ry:ss(1.12,.98,((np.abs(x-cx)/rx)**2.4+(np.abs(y-cy)/ry)**2.4));eyes=np.maximum(oval(-.139,.458,.080,.044),oval(.117,.458,.080,.044));seg=lambda a,c,w:(lambda t:ss(w+.006,w,np.hypot(x-a[0]-t*(c[0]-a[0]),y-a[1]-t*(c[1]-a[1]))))(np.clip(((x-a[0])*(c[0]-a[0])+(y-a[1])*(c[1]-a[1]))/((c[0]-a[0])**2+(c[1]-a[1])**2),0,1));brows=np.maximum(seg((-.215,.516),(-.075,.474),.017),seg((.022,.476),(.165,.518),.017))*(col@LW<140);mouth=np.maximum(box(-.095,.095,.222,.268),0);lip=box(-.04,.04,.198,.214,.006)
feat=np.maximum(np.maximum(eyes,brows),mouth)*isf
rat=col/med;drawn=ss(.93,.80,(col@LW)/(med@LW));white=ss(1.10,1.22,rat[:,0])
base=np.tile(SK,(len(pos),1));shade=np.ones(len(pos));shade-=.10*ss(.125,.085,y)*(z<.24);shade-=.05*ss(.62,.72,y)  # under the jaw, under the hair
shade*=1-.5*ss(1.500,1.478,pos[:,1]);base=base*shade[:,None]*(np.array([.965,.985,1.])[None]*(1-shade[:,None])*1.2+(1-(1-shade[:,None])*1.2))
o=base.copy();e=(feat*np.maximum(np.maximum(drawn,white*eyes),0))[:,None]
# inside the eye everything is his: white, iris, lash; its bounds from the drawing itself
o=o*(1-e)+np.clip(col*[1.02,1.0,.99],0,255)*e
l=(lip*isf*ss(.99,.90,(col@LW)/(med@LW)))[:,None];o=o*(1-.7*l)+col*.7*l
ear=(np.abs(x)>.225)&isk&(y>.27);ek=(ear*ss(.90,.72,(col@LW)/(med@LW))*.55)[:,None];o=np.where(isk[:,None],o*(1-ek)+col*1.05*ek,o)
np.savez('dbg.npz',x=x,y=y)
# ---- nose: two nostrils and the shade under the tip, the same on both sides (the ridge lines are the game's: nose-line.js)
nx=MIDN=-.006;ns=lambda cx,cy,rx,ry:np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2)**1.5)
und=ns(nx,.300,.040,.014)*isf*(z>.2);o=o*(1-.16*und[:,None]*np.array([1,.8,.6]))
for sd in(1,-1):q=(ns(nx+sd*.0165,.3005-.15*np.abs(x-nx-sd*.0165),.0105,.0042)*isf*(z>.2)*.85)[:,None];o=o*(1-q)+np.array([62,84,128.])*q
# ---- hair: the portrait's own colour; its strands and lights laid on from the front, the rest from the generated picture
HM=np.array([42,56,76.]);HT=np.array([62,70,86.]);lr=np.clip(lum/(HM@LW),.35,1.9);hair=HT*np.clip(1+(lr-1)*1.25,.5,1.55)[:,None]
pf=cv2.imread('port-front.png').astype('f4');kk=700.;X,Y=(rw[:,0]+.475)*kk-.5,(1.02-rw[:,1])*kk-.5;g=rm(pf,X,Y).astype(float)
# seen from the front: nothing before it
W0,H0=int(.95*kk),int(1.05*kk);zb,_,_=ras(np.stack([(H.P[:,0]+.475)*kk,(1.02-H.P[:,1])*kk,H.P[:,2]*kk],1),hf,W0,H0);hid=rm(zb,X,Y,cv2.INTER_NEAREST)/kk-rw[:,2]
gl=g@LW;g=g*.45+HT*(gl/(HT@LW))[:,None]*.55;inh=ss(118,100,gl)*ss(26,36,gl)*(np.abs(g[:,2]-g[:,0])<40)*(g[:,2]-g[:,1]<23);sm=cv2.GaussianBlur(((pf@LW<118)&(pf@LW>30)).astype('f4'),(0,0),3.0);inh*=ss(.84,.98,rm(sm,X,Y))
wf=ss(.18,.50,nor[:,2])*ss(.03,.012,hid)*inh
# lights for the sides and the back, in the portrait's manner: patches with torn ends round the crown
an=np.arctan2(rw[:,0],rw[:,2]+.02);r2=np.random.RandomState(7);kn=720;j=r2.randn(kn);j=np.convolve(np.r_[j,j,j],np.exp(-np.linspace(-2,2,9)**2),'same')[kn:2*kn];j/=j.std();j2=np.convolve(np.r_[j,j,j],np.exp(-np.linspace(-2,2,61)**2),'same')[kn:2*kn];j2/=j2.std();ii=((an/(2*np.pi)+.5)*kn).astype(int)%kn
hi=.655+.035*j2[ii]+.018*j[ii];ln=.050+.022*j[(ii*3+91)%kn];band=ss(hi-ln-.010,hi-ln+.010,rw[:,1])*ss(hi+ln*.8+.012,hi+ln*.8-.008,rw[:,1])*(j2[(ii+260)%kn]>-.7)*ss(-.3,.25,nor[:,1]+.55)
hair=hair*(1+.17*band*(1-wf))[:,None]
st=j[((an/(2*np.pi)+.5)*kn*2.0+rw[:,1]*30).astype(int)%kn];hair*=(1+.035*np.clip(st,-1.5,1.5)*(1-wf))[:,None]
hair=hair*(1-wf[:,None])+g*wf[:,None]
o=np.where(isk[:,None],o,hair)
ct=np.bincount(tq,minlength=len(F2));print('triangles without a texel',(ct==0).sum());im=np.zeros((T,T,3));im[hit]=o
i=edt(~hit,return_distances=False,return_indices=True);im=im[i[0],i[1]];sheet=im.clip(0,255).astype('u1');cv2.imwrite('sheet.png',sheet)
# ---- weights: the head itself on its bone, the neck between head, neck and chest
yy=V2[:,1];hd=ss(1.545,1.572,yy);hd=np.where((hv>0)|(u[:,1]>.13),1.,hd);ch=ss(1.522,1.488,yy);nk=np.clip(1-hd-ch,0,1);w=np.stack([hd,nk,ch*(1-hd)],1);w/=w.sum(1,keepdims=True)
pickle.dump(dict(V=V2,F=F2,N=NN,cuv=cuv,w=w,skin=skin2,U=u),open('new.pkl','wb'));print('head triangles',len(F2))
