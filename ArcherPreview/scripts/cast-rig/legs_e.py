# legs_e.py : legs of her own under Elena's skirt (user 2026-12-23: "다리가 천처럼 휘어지는데, 골격과 근육은 골격과 근육대로, 옷은 옷대로"). The generated
# model had no legs above the shin, only cloth drawn to it, which stretched into a cone when a leg swung. Hip to boot, with a knee that bends in one
# place. Once per mesh; the skirt's own joints are skirtw.py's.
import pickle,numpy as np,cv2
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);BB=np.array(D['BB'],float);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
if S.get('legs'):raise SystemExit('done before')
P,I=S['P'],S['i'];pt=np.rint(S['part']).astype(int);W=S['W'];T=cv2.imread('e-tex-body.png').astype(float);cc=P[I].mean(1);uv=(S['uv'][I].mean(1)*2048).astype(int).clip(0,2047);col=T[uv[:,1],uv[:,0]]
J=lambda n:BB[nm.index(n)][:3,3];gone=np.zeros(len(I),bool);add={q:[] for q in('P','N','rest','W','uv','clean','syn','part')};F=[];o=len(P)
hung=W[:,[nm.index(s+b) for s in('Left','Right') for b in('Leg','Foot')]].sum(1)
u_=(S['uv']*2048).astype(int).clip(6,2041);cv=np.flatnonzero((pt==1)&(P[:,1]>.215)&(P[:,1]<.262)&(P[:,2]>-.01));sc=[np.abs(T[v-3:v+4,u-3:u+4].reshape(-1,3)-np.array([194,206,236])).mean() for u,v in u_[cv]];cu=S['uv'][cv[int(np.argmin(sc))]];print('skin',T[int(cu[1]*2048),int(cu[0]*2048)])
for s,sg in(('Left',1),('Right',-1)):
    H,K,A=J(s+'UpLeg'),J(s+'Leg'),J(s+'Foot');ax=lambda y:np.where(y[:,None]>K[1],K+(H-K)*((y-K[1])/(H[1]-K[1]))[:,None],A+(K-A)*((y-A[1])/(K[1]-A[1]))[:,None])
    c=ax(cc[:,1]);r=np.hypot(cc[:,0]-c[:,0],cc[:,2]-c[:,2]);gone|=(pt[I[:,0]]==1)&(cc[:,0]*sg>0)&(cc[:,1]>.198)&(cc[:,1]<.60)&((r<.062)|(hung[I].max(1)>.5)&(r<.095)&(cc[:,1]<.42))&~((col[:,2]-col[:,0]>45)&(col.mean(1)<150)&(cc[:,1]<.21))
    ys=np.array([.165,.20,.24,.28,.32,.36,.40,.44,.475,.505,.535,.57,.62,.68,.74,.80,.86,.905]);rx=np.array([.027,.0275,.030,.035,.0395,.042,.0425,.0415,.0425,.0445,.045,.048,.054,.061,.067,.072,.076,.074]);rz=rx*np.array([1.02,1.02,1.04,1.07,1.10,1.10,1.08,1.03,1.05,1.08,1.05,1.05,1.05,1.05,1.05,1.05,1.05,1.05]);back=np.array([0,0,-.002,-.006,-.010,-.012,-.010,-.005,.001,.004,.004,.003,.002,.002,.002,.002,.0,.0]);n=18;th=np.arange(n)*2*np.pi/n;C=ax(ys)
    for k,y in enumerate(ys):
        cz=C[k]+[0,0,back[k]];p=np.c_[cz[0]+np.sin(th)*rx[k],np.full(n,y),cz[2]+np.cos(th)*rz[k]];nn=np.c_[np.sin(th),np.zeros(n),np.cos(th)];w=np.zeros((n,W.shape[1]));t=float(ss(K[1]-.035,K[1]+.040,y));w[:,nm.index(s+'UpLeg')]=t;w[:,nm.index(s+'Leg')]=1-t
        for q,v in(('P',p),('N',nn),('rest',p),('W',w),('uv',np.repeat(cu[None],n,0)),('clean',np.zeros(n)),('syn',np.repeat(np.median(S['syn'],0)[None],n,0)),('part',np.full(n,19.))):add[q].append(v)
        if k:
            a=o-n;F+=[[a+i,a+(i+1)%n,o+(i+1)%n] for i in range(n)]+[[a+i,o+(i+1)%n,o+i] for i in range(n)]
        o+=n
gone|=(pt[I[:,0]]==1)&(cc[:,1]>.186)&(cc[:,1]<.215)&(col.mean(1)>165)&(np.abs(cc[:,0])<.17)&(np.abs(cc[:,2])<.09)
# a petticoat drawn round the legs closes the skirt inside: nothing is seen up it when she falls or sits
n=24;th=np.arange(n)*2*np.pi/n;cl=np.flatnonzero((pt==1)&(P[:,1]>.34)&(P[:,1]<.42)&(P[:,2]<-.12));sc=[np.abs(T[v-3:v+4,u-3:u+4].reshape(-1,3)-np.array([150,160,184])).mean() for u,v in u_[cl]];cp=S['uv'][cl[int(np.argmin(sc))]]
for k,(y,k_) in enumerate(((.66,.96),(.615,.72),(.60,.42),(.60,.12))):
    rr=np.array([.206,.206,.226,.205,.196,.204,.230,.203]);f=th/(2*np.pi)*8;i0=np.floor(f).astype(int)%8;t=f-np.floor(f);R=(rr[i0]*(1-t)+rr[(i0+1)%8]*t)*k_*.93;p=np.c_[np.sin(th)*R,np.full(n,y),np.cos(th)*R];w=np.zeros((n,W.shape[1]));w[:,nm.index('Hips')]=1
    for q,v in(('P',p),('N',np.tile([0,-1.,0],(n,1))),('rest',p),('W',w),('uv',np.repeat(cp[None],n,0)),('clean',np.zeros(n)),('syn',np.repeat(np.median(S['syn'],0)[None],n,0)),('part',np.full(n,20.+(k==3)))):add[q].append(v)
    if k:
        a=o-n;F+=[[a+i,a+(i+1)%n,o+(i+1)%n] for i in range(n)]+[[a+i,o+(i+1)%n,o+i] for i in range(n)]
    o+=n
F+=[[o-n,o-n+i,o-n+i+1] for i in range(1,n-1)]
print('old legs taken out',gone.sum())
for q in add:S[q]=np.concatenate([S[q]]+add[q]).astype(S[q].dtype)
if 'capeout' in S:S['capeout']=np.concatenate([S['capeout'],np.zeros(o-len(P),bool)])
F=np.array(F);A_=S['P'][F];g=np.cross(A_[:,1]-A_[:,0],A_[:,2]-A_[:,0]);out=(g*S['N'][F].mean(1)).sum(1);F[out<0]=F[out<0][:,::-1];S['i']=np.vstack([I[~gone],F]).astype('i4');u,ix=np.unique(S['i'],return_inverse=True)
for q in list(add)+(['capeout'] if 'capeout' in S else []):S[q]=S[q][u]
S['i']=ix.reshape(-1,3).astype('i4');S['legs']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('body now',len(u),len(S['i']))
