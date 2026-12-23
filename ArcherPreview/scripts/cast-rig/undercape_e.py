# undercape_e.py : what lay under Elena's cape was the generated model's leftovers: when an arm lifted the cloth, shreds showed. Whatever of the body
# cannot be seen from anywhere while the cape hangs is taken out, and a plain bodice in the dress's colour stands in its place. Once per mesh.
import pickle,numpy as np,cv2
from env_j import front
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name'])
if S.get('undercape'):raise SystemExit('done before')
P,I=S['P'],S['i'];pt=np.rint(S['part']).astype(int);A=P[I];cc=A.mean(1);zone=(pt[I[:,0]]==1)&(cc[:,1]>1.085)&(cc[:,1]<1.335)&(np.abs(cc[:,0])<.27);Z=np.flatnonzero(zone);smp=np.concatenate([A[Z]@np.array(w) if 0 else np.einsum('nkd,k->nd',A[Z],np.array(w)) for w in((1/3,1/3,1/3),(.8,.1,.1),(.1,.8,.1),(.1,.1,.8))]);seen=np.zeros(len(Z),bool);best=np.full(len(Z),9.);b0=best.copy()
k=500.
for el in(-12,0,15,35,60):
    for yaw in range(0,360,15):
        a,b=np.radians(yaw),np.radians(el);f=np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)]);r=np.array([np.cos(a),0,-np.sin(a)]);u=np.cross(f,r);R=np.stack([r,u,f]);q=P@R.T;s=smp@R.T;x0=q[:,0].min()-.01;y1=q[:,1].max()+.01;w=int((q[:,0].max()+.01-x0)*k)+1;h=int((y1-q[:,1].min()+.01)*k)+1
        E=front(q,I,x0=x0,y1=y1,w=w,h=h,k=k);E=cv2.erode(E,np.ones((3,3)));d=E[np.clip(((y1-s[:,1])*k).astype(int),0,h-1),np.clip(((s[:,0]-x0)*k).astype(int),0,w-1)]-s[:,2];d=d.reshape(4,-1).min(0);best=np.minimum(best,d);b0=np.minimum(b0,d) if el>=0 else b0
gone=Z[best>.0045];rr=np.hypot(cc[:,0],cc[:,2]);inn=zone&(cc[:,1]>1.10)&(cc[:,1]<1.29)&(np.abs(cc[:,0])>.066)&(rr<.085+.047*(cc[:,0]/np.maximum(rr,1e-6))**2);sn=np.ones(len(I),bool);sn[Z]=b0<.002;gone=np.union1d(gone,np.flatnonzero(inn&~sn));print('inner sides',inn.sum(),'in the zone',len(Z),'taken out',len(gone));keep=np.ones(len(I),bool);keep[gone]=0;I=I[keep];co=np.zeros(len(P),bool);co[I[sn[keep]]]=1
# the bodice: rings (y, half width, front, back)
ring=[(1.075,.088,.050,-.066),(1.11,.090,.056,-.068),(1.15,.098,.066,-.070),(1.19,.108,.070,-.072),(1.23,.116,.066,-.074),(1.265,.120,.056,-.074),(1.295,.112,.044,-.068),(1.318,.086,.032,-.056),(1.335,.052,.020,-.042)];n=36;th=np.arange(n)*2*np.pi/n
V=[];N=[];W=[];o=len(P);F=[]
T=cv2.imread('e-tex-body.png').astype(float);uvp=(S['uv']*2048).astype(int).clip(4,2043);c=np.flatnonzero((pt==1)&(np.linalg.norm(P-np.array([.02,1.13,.10]),axis=1)<.04));sc=[np.abs(T[v-3:v+4,u-3:u+4].reshape(-1,3)-np.array([200,214,238])).mean() for u,v in uvp[c]];cu=S['uv'][c[int(np.argmin(sc))]];print('bodice colour',T[int(cu[1]*2048),int(cu[0]*2048)])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
for j,(y,wd,fz,bz) in enumerate(ring):
    cz=(fz+bz)/2;rz=(fz-bz)/2;p=np.c_[np.sin(th)*wd,np.full(n,y),cz+np.cos(th)*rz];nn=np.c_[np.sin(th)/wd,np.full(n,(j>5)*4.),np.cos(th)/rz];nn/=np.linalg.norm(nn,axis=1,keepdims=True);V.append(p);N.append(nn);w=np.zeros((n,S['W'].shape[1]));t=ss(1.09,1.20,y);w[:,nm.index('Spine2')]=t;w[:,nm.index('Spine1')]=1-t;W.append(w)
    if j:
        a0=o+(j-1)*n;b0=o+j*n
        for i in range(n):i2=(i+1)%n;F+=[[a0+i,a0+i2,b0+i],[a0+i2,b0+i2,b0+i]]
V=np.vstack(V);N=np.vstack(N);W=np.vstack(W);F=np.array(F);A_=np.concatenate([P,V])[F];g=np.cross(A_[:,1]-A_[:,0],A_[:,2]-A_[:,0]);out=(g*np.concatenate([S['N'],N])[F].mean(1)).sum(1);F[out<0]=F[out<0][:,::-1]
m=len(V);add=dict(P=V,N=N,rest=V,W=W,uv=np.repeat(cu[None],m,0),clean=np.zeros(m),syn=np.repeat(np.median(S['syn'],0)[None],m,0),part=np.full(m,18.))
for q,v in add.items():S[q]=np.concatenate([S[q],v]).astype(S[q].dtype)
S['i']=np.vstack([I,F]).astype(S['i'].dtype)
S['capeout']=np.concatenate([co,np.zeros(m,bool)])
# corners nobody uses any more go
u,ix=np.unique(S['i'],return_inverse=True)
for q in list(add)+['capeout']:S[q]=S[q][u]
S['i']=ix.reshape(-1,3).astype('i4');S['undercape']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('body now',len(u),len(S['i']))
