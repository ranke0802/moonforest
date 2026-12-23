# cape_right.py : the right front of Elena's cape, which the plait hides in the painting, made from the left front (user 2026-12-23: the plait
# swings now, and what lay behind it was torn). The left cloth is mirrored with its own painting and laid over; the old cloth under it goes in
# under the new and takes the dress's colour. Once per mesh. In and out: e-mesh.pkl, e-tex-body.png
import pickle,sys,numpy as np,cv2
from scipy.spatial import cKDTree
import capew
from j_touch import texels
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);T=cv2.imread('e-tex-body.png')
if S.get('caperight'):raise SystemExit('done before')
P,I,pt=S['P'],S['i'],np.rint(S['part']).astype(int);CX=.003;TOP=1.316;SIDE=(92,112)
be=capew.belong(S);vi=capew.violet(S);cc=P[I].mean(1);ang=lambda p,s:np.degrees(np.arctan2(s*(p[:,0]-CX),p[:,2]+.012));bf=be[I].mean(1)
vf=vi[I].mean(1);bow=(np.abs(cc[:,0]-CX)<.058)&(cc[:,1]>1.266);cape=(pt[I[:,0]]==1)&(cc[:,1]<TOP)&(cc[:,1]>1.09)&~bow
L=cape&(vf>.5)&(cc[:,0]>CX+.01)&(ang(cc,1)<SIDE[1])
# (the stitches are white and so were not found: whatever lies in the cloth belongs to it)
vv=cKDTree(P[np.unique(I[L])]);miss=cape&~L&(cc[:,0]>CX+.03)&(cc[:,0]>.052+.05*ss(1.20,1.262,cc[:,1])*0)&(ang(cc,1)<SIDE[1])&(cc[:,1]<1.262)&(cc[:,1]>1.105);dd,_=vv.query(cc,k=4);miss&=(dd[:,3]<.016)&(np.hypot(cc[:,0],cc[:,2])>.088+.04*(cc[:,0]/np.hypot(cc[:,0],cc[:,2]))**2);print('stitched faces',miss.sum());L|=miss
# the edge of the left front, seen from ahead: how near the middle the cloth comes at each height
ys=np.arange(1.11,1.31,.01);ex=np.array([np.percentile(P[I[L]].reshape(-1,3)[(np.abs(P[I[L]].reshape(-1,3)[:,1]-y)<.012)&(P[I[L]].reshape(-1,3)[:,2]>.02)][:,0],1) for y in ys]);print('edge',dict(zip(ys.round(2),ex.round(3))))
f=I[L];u,ix=np.unique(f,return_inverse=True);f=ix.reshape(-1,3);mir=lambda p:np.c_[2*CX-p[:,0],p[:,1:]]
new={q:S[q][u].copy() for q in('P','N','rest','W','uv','clean','syn','part','capeout')}
for q in('P','rest'):new[q]=mir(new[q])
new['N'][:,0]*=-1;w=new['W'].copy()
for a,b in ((n,n.replace('Left','Right')) for n in nm if n.startswith('Left')):w[:,nm.index(a)]=S['W'][u][:,nm.index(b)];w[:,nm.index(b)]=S['W'][u][:,nm.index(a)]
new['W']=w;new['capeout'][:]=True
# at the top and at the side it runs into the cloth that is there
cp2=np.isin(pt[I[:,0]],(1,12))&(cc[:,1]<TOP)&(cc[:,1]>1.09)&~bow;R=cp2&(cc[:,0]<CX-.01)&(ang(cc,-1)<SIDE[1])&((vf>.3)|(-cc[:,0]>np.interp(cc[:,1],ys,ex)-CX*2));R&=~((cc[:,0]>-.027)&(cc[:,1]>1.19));old=np.unique(I[R])
A=P[I[cape&(cc[:,0]<CX)&(vf>.5)]];smp=np.concatenate([np.einsum('nkd,k->nd',A,np.array(k,float)) for k in((1,0,0),(0,1,0),(0,0,1),(.33,.33,.34),(.5,.5,0),(0,.5,.5),(.5,0,.5),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))]);tr=cKDTree(smp)
p=new['P'];keep=1-ss(SIDE[0]-22,SIDE[1]-4,ang(p,-1));keep*=ss(TOP-.002,TOP-.030,p[:,1]);keep*=np.maximum(ss(.058,.090,CX-p[:,0]),ss(1.268,1.240,p[:,1]));d,k=tr.query(p,k=6);g=np.exp(-(d/.006)**2)+1e-9;q=(smp[k]*g[...,None]).sum(1)/g.sum(1)[:,None];r0=np.hypot(p[:,0],p[:,2]+.012)
out=np.c_[p[:,0],np.zeros(len(p)),p[:,2]+.012];out/=np.linalg.norm(out,axis=1,keepdims=True);gap=((q-p)*out).sum(1);mv=out*(gap*(1-keep)+.0012*ss(0,.3,1-keep))[:,None];new['P']=p+mv;new['rest']=new['rest']+mv;print('gap mm',np.percentile(gap*1000,[5,50,95]).round(1),'at the seams',np.percentile(gap[keep<.3]*1000,[5,50,95]).round(1))
# the old cloth: in under the new one, more the further from the seams
v=np.zeros(len(P),bool);v[old]=1;pv=P[old];kp=(1-ss(SIDE[0]-26,SIDE[1]-6,ang(pv,-1)))*ss(TOP,TOP-.022,pv[:,1])*np.maximum(ss(.058,.080,CX-pv[:,0]),ss(1.268,1.250,pv[:,1]));tn=cKDTree(new['P']);o2=np.c_[pv[:,0],np.zeros(len(pv)),pv[:,2]+.012];o2[:,0]*=ss(35,80,ang(pv,-1));o2/=np.linalg.norm(o2,axis=1,keepdims=True);d,k=tn.query(pv,k=3);rn=np.hypot(new['P'][k][...,0],new['P'][k][...,2]+.012).min(1);ro=np.hypot(pv[:,0],pv[:,2]+.012);kp*=~((pv[:,0]>-.032)&(pv[:,1]>1.185)&(pv[:,1]<1.275));inw=np.maximum(0,ro-(rn-.010))*kp;P[old]-=o2*inw[:,None];S['rest'][old]-=o2*inw[:,None];
for _ in range(4):
    pv=P[old];d,k=tn.query(pv,k=8);nn=new['N'][k].mean(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-6);h=((pv[:,None]-new['P'][k])*nn[:,None]).sum(2).max(1);t=np.maximum(0,h+.008)*(kp>.3)*(d[:,0]<.045)*kp;P[old]-=o2*t[:,None];S['rest'][old]-=o2*t[:,None]
S['capeout'][old[kp>.35]]=False;print('old cloth',len(old),'in by mm',np.percentile(inw*1000,[50,95]).round(1))
# further in than a finger's breadth from the opening the old cloth goes altogether: the plain bodice is behind it
tn=cKDTree(new['P']);dn,_=tn.query(cc,k=1);inner=cp2&(cc[:,0]<CX-np.interp(cc[:,1],ys,ex)-.014)&(ang(cc,-1)<SIDE[0]-3)&(cc[:,1]>1.10)&(cc[:,1]<TOP-.022)&~((cc[:,0]>-.092)&(cc[:,1]>1.248))&((vf>.3)|(pt[I[:,0]]==12)|(dn<.030)&(np.hypot(cc[:,0],cc[:,2])>.100));print('old faces out',inner.sum())
# ... and in the dress's colour where it is out of the cape; so are the shreds between the cape and the belt
pos,nor,prt=texels(S,T,np.isin(pt,(1,12))&(P[:,1]>1.05)&(P[:,1]<1.33)&(P[:,0]<.02));ok=~np.isnan(pos[...,0]);tp=pos[ok].astype(float);c=T[ok].astype(float);cream=np.median(c[(np.abs(tp[:,1]-1.09)<.012)&(tp[:,0]>-.0)&(tp[:,2]>.06)&(c.mean(1)>190)],0) if 1 else 0
o=len(P)
for q in new:S[q]=np.concatenate([S[q],new[q]]).astype(S[q].dtype)
S['i']=np.vstack([I[~inner],f[:,::-1]+o]).astype('i4');S['caperight']=1
x,y=tp[:,0],tp[:,1];k2=(1-ss(44,58,ang(tp,-1)))*ss(1.264,1.254,y)*(x<CX-.012)*(y>1.05)*~((x>-.027)&(y>1.19));mid=np.interp(y,[1.08,1.10,1.12,1.14,1.16,1.18,1.20,1.22],[-.007,-.019,-.0295,-.038,-.047,-.053,-.059,-.065]);off=np.abs(x-mid);on=(y<1.215)&(y>1.06)&(off<.017)
viol=(c[:,0]>c[:,1]-3)&(c[:,2]-c[:,0]<40);white=(c.min(1)>205)&(y>1.11);dark=(c.mean(1)<190)&(y<1.112)&(y>1.074)&(x<mid-.016)&(x>-.12);m=(((viol|white|(c.mean(1)<150))&(k2>.4)&(y>1.10))|dark)&~on;print('cream',cream,'texels',m.sum());pale=(np.abs(x)<.045)&(tp[:,2]>.06)&(c.min(1)>185)&~viol&~m;yy=np.arange(1.07,1.27,.012);row=np.array([np.median(c[pale&(np.abs(y-q)<.012)],0) for q in yy]);print('pale',row.round()[::4].tolist());c[m]=np.stack([np.interp(y[m],yy,row[:,q]) for q in range(3)],1)
# her strap goes on under the cloth
st=(y>1.132)&(y<1.215)&(off<.0125)&(tp[:,2]>.03)&(x<-.03);lea=np.median(c[(y>1.085)&(y<1.14)&(off<.009)&(c[:,2]-c[:,0]>42)&(c.mean(1)<165)],0);e=ss(.0088,.0112,off[st])[:,None];c[st]=lea*(1-e)+lea*.45*e;print('strap',lea,st.sum())
T[ok]=c.clip(0,255).astype('u1');cv2.imwrite('e-tex-body.png',T);
# the strap itself, laid on the dress from where it is whole up to under the cloth
A=P[I[~inner&np.isin(pt[I[:,0]],(1,18))&(cc[:,2]>.03)&(cc[:,0]<.02)&(cc[:,0]>-.10)&(cc[:,1]>1.09)&(cc[:,1]<1.24)]];rg=np.random.default_rng(3).dirichlet((1,1,1),40);sp=np.einsum('nkd,mk->nmd',A,rg).reshape(-1,3);nt=cKDTree(new['P'][:,:2])
mx=lambda q:np.interp(q,[1.08,1.10,1.12,1.14,1.16,1.18,1.20,1.22],[-.007,-.019,-.0295,-.038,-.047,-.053,-.059,-.065]);Y=np.arange(1.118,1.207,.0145);co=np.array([-.0122,-.0092,.0092,.0122]);br=(y>1.095)&(y<1.125)&(off<.007)&(c[:,2]-c[:,0]>35)&(tp[:,2]>.05);z0=np.array([np.percentile(tp[br&(np.abs(y-q)<.008)][:,2],85) for q in(1.103,1.117)]);d,k=nt.query([[mx(1.20)-.006,1.20]],k=5);z1=new['P'][k[0],2].min()-.014;zz=np.interp(Y,[1.117,1.145,1.165,1.20,1.22],[z0[1]+.0012,z0[1]*.72+z1*.28+.002,z0[1]*.45+z1*.55+.002,z1,z1-.003]);print('strap from',z0,'to',z1)
PP=S['P'];q_=(np.isin(np.rint(S['part']),(1,12)))&(np.arange(len(PP))<len(P))&(PP[:,1]>1.120)&(PP[:,1]<1.225)&(PP[:,2]>.02)&(np.abs(PP[:,0]-mx(PP[:,1])+.004)<.024);lim=np.interp(PP[:,1],Y,zz)-.003;over=q_&(PP[:,2]>lim);dz=np.where(over,PP[:,2]-lim,0);S['P'][:,2]-=dz;S['rest'][:,2]-=dz;print('pressed under the strap',over.sum(),(dz.max()*1000).round(1),'mm')
print('strap z',zz.round(3))
uvt=(S['uv']*[T.shape[1],T.shape[0]]).astype(int);flat=T.astype(float);cand=np.flatnonzero((np.rint(S['part'])==1)&(S['P'][:,1]>1.02)&(S['P'][:,1]<1.14)&(S['P'][:,0]>-.12)&(S['P'][:,0]<.05));pick=lambda col:cand[np.argmin([np.abs(flat[v_-2:v_+3,u_-2:u_+3].reshape(-1,3)-col).mean() if min(u_,v_)>3 and max(u_,v_)<2044 else 999 for u_,v_ in uvt[cand]])];ua,ub=S['uv'][pick(lea)],S['uv'][pick(lea*.42)];V=[];UV=[];F_=[]
for a_,b_,uq in((0,1,ub),(1,2,ua),(2,3,ub)):
    for j_,y_ in enumerate(Y):
        for c_ in(a_,b_):V.append([mx(y_)+co[c_],y_+co[c_]*.42,zz[j_]-(.0014 if c_ in(0,3) else 0)]);UV.append(uq)
        if j_:n_=len(V);F_+=[[n_-4,n_-3,n_-2],[n_-3,n_-1,n_-2]]
V=np.array(V);d,k=nt.query(V[:,:2]);cov=d<.010;V[cov,2]=np.minimum(V[cov,2],new['P'][k[cov],2]-.003);o=len(S['P']);m_=len(V);wv=np.zeros((m_,S['W'].shape[1]));wv[:,nm.index('Spine2')]=1;ex_=dict(P=V,rest=V,N=np.tile([-.35,.1,.93],(m_,1)),W=wv,uv=np.array(UV),clean=np.zeros(m_),syn=np.repeat(np.median(S['syn'],0)[None],m_,0),part=np.full(m_,1.),capeout=np.zeros(m_,bool))
for q,v_ in ex_.items():S[q]=np.concatenate([S[q],v_]).astype(S[q].dtype)
S['i']=np.vstack([S['i'],np.array(F_)+o]).astype('i4');pickle.dump(M,open('e-mesh.pkl','wb'));print('body now',len(S['P']),len(S['i']))
