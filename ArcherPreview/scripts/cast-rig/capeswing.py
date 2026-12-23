# capeswing.py : her cape over the arms: two joints a side, one for the cloth before the arm, one for the cloth behind it. Each goes only the way the arm pushes it.
from capefit import *
import sys,cv2
rx=lambda a:np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);rz=lambda a:np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]])
G_=dict(gb=.95,gf=.95,ga=.9,mb=1.25,mf=1.2,sl=0.,far=0.)
# near the body the cloth goes a part of the way, with an arm held far out nearly all of it
wy=lambda ph,a,g:a+(max(g['far'],a)-a)*float(ss(.35,.95,abs(ph)))
def swingpose(clip,t,g=G_):
    w=R.world(clip,t);S_=np.einsum('jab,jbc->jac',w,R.ibm);T=nrm(w[ix['Spine2']])@nrm(bind[ix['Spine2']]).T;sc=np.linalg.norm(S_[ix['Spine2']][:3,:3],axis=0).mean();E={}
    for sd,sg in(('Left',1),('Right',-1)):
        ar,fo=ix[sd+'Arm'],ix[sd+'ForeArm'];a=lambda d:(np.arctan2(d[2],-d[1] if -d[1]>.05 else .05),np.arcsin(np.clip(d[0]*sg/np.linalg.norm(d),-1,1)))
        d0=bind[fo][:3,3]-bind[ar][:3,3];d1=T.T@(w[fo][:3,3]-w[ar][:3,3]);p0,a0=a(d0);p1,a1=a(d1);ph=p1-p0;al=a1-a0;al=np.clip(al,0,1.1)*g['ga']
        for nm,f in(('F',np.clip(ph-g['sl'],0,g['mf'])*wy(ph,g['gf'],g)),('B',np.clip(ph+g['sl'],-g['mb'],0)*wy(ph,g['gb'],g))):
            M=np.eye(4);M[:3,:3]=T@rz(sg*al)@rx(-f)*sc;M[:3,3]=w[ar][:3,3]-M[:3,:3]@bind[ar][:3,3];E[sd+nm]=M
        E[sd]=(np.degrees(ph).round(),np.degrees(a1-a0).round())
    return S_,E
KS=('LeftF','LeftB','RightF','RightB')
def skin2(S_,E,wt):
    M=np.einsum('vj,jab->vab',wt[:,:62],S_[:62])
    for k,n in enumerate(KS):M+=np.einsum('v,ab->vab',wt[:,62+k],E[n])
    H=np.c_[P,np.ones(len(P))];return np.einsum('vab,vb->va',M,H)[:,:3],M[:,:3,:3]
def capeW_old(fr=(24,52),bk=(24,50),h=(1.325,1.262,1.262,1.165),top=.60,low=.38,z0=.045):
    wt=np.c_[W62,np.zeros((len(W62),4))]
    for sg,k,nm in((1,62,'LeftArm'),(-1,64,'RightArm')):
        m=capeV&(rest[:,0]*sg>.02);x=rest[m,0]*sg;z=rest[m,2]+.012;ang=np.degrees(np.arctan2(x,abs(z)));b=ss(.02,-.03,rest[m,2]);y=rest[m,1];fa=(ss(*fr,ang)*(1-b)+ss(*bk,ang)*b)*(top*ss(h[0],h[1],y)+low*ss(h[2],h[3],y));s=ss(-z0,z0,z)
        w=wt[m].copy();w[:,ix[nm]]=0;w[:,62:]=0;w/=np.maximum(w.sum(1,keepdims=True),1e-6);w*=(1-fa)[:,None];w[:,k]=fa*s;w[:,k+1]=fa*(1-s);wt[m]=w
    return wt
import capew
def capeW(**k):return capew.weights(rest,part,W62,[n for n in R.name][:62],**k)
def poke(wt,clip,t,new=True):
    if new:S_,E=swingpose(clip,t);Q,M=skin2(S_,E,wt)
    else:S_,E=pose(clip,t);Q,M=skin(S_,E,wt)
    n=np.einsum('vab,vb->va',M,Nn);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9);T_=Q[capeF];o=Q[slv];up=rays(o,n[slv],T_,.10*sc_(Q));dn=rays(o,-n[slv],T_,.045*sc_(Q));return (np.isfinite(dn)&~np.isfinite(up)).sum(),np.isfinite(up).sum(),Q
TX=None
def draw(Q,dg,box,k=900,mesh=None):
    # the posed body with its paint, from an angle
    global TX
    if TX is None:TX=cv2.imread('e-tex-body.png')
    H_,W_=TX.shape[:2];t=np.radians(dg);u=Q[:,0]*np.cos(t)-Q[:,2]*np.sin(t);d=Q[:,0]*np.sin(t)+Q[:,2]*np.cos(t);A=np.c_[u,Q[:,1],d];x0,x1,y0,y1=box;s=k/(y1-y0);w_,h_=int((x1-x0)*s),k;C=np.full((h_,w_,3),240,'u1');tr=A[I];ok=(tr[:,:,0].max(1)>x0)&(tr[:,:,0].min(1)<x1)&(tr[:,:,1].max(1)>y0)&(tr[:,:,1].min(1)<y1);I2,tr=I[ok],tr[ok];rng=np.random.RandomState(0)
    fn=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);ar=np.linalg.norm(fn,axis=1)/2;n=np.maximum((ar*s*s*3).astype(int),5);id_=np.repeat(np.arange(len(I2)),n);r=rng.rand(len(id_),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r];q=(tr[id_]*b[:,:,None]).sum(1);t2=(S['uv'][I2][id_]*b[:,:,None]).sum(1);c=TX[np.clip((t2[:,1]*H_).astype(int),0,H_-1),np.clip((t2[:,0]*W_).astype(int),0,W_-1)].astype(float)
    sh=(.82+.18*np.clip((fn[:,1]*.5+fn[:,2]*.8)/np.maximum(ar*2,1e-12)*1.2,-1,1))[id_];c=(c*sh[:,None]).clip(0,255).astype('u1');x=((q[:,0]-x0)*s).astype(int);y=((y1-q[:,1])*s).astype(int);g=(x>=0)&(x<w_)&(y>=0)&(y<h_);o=np.argsort(q[g,2]);C[y[g][o],x[g][o]]=c[g][o];return C
if __name__=='__main__':
    cur=np.c_[W62,np.zeros((len(W62),2))];new=capeW();ts=np.linspace(0,1,9)[:8]
    for c in('Running','Casual_Walk'):
        print(c,'now',[tuple(poke(cur,c,t,False)[:2]) for t in ts]);print(c,'new',[tuple(poke(new,c,t)[:2]) for t in ts],[swingpose(c,t)[1]['Left'] for t in ts])
    rows=[]
    for t in(0.,.25,.5,.75):
        ims=[]
        for wt,nw in((cur,False),(new,True)):
            _,_,Q=poke(wt,'Running',t,nw);cx=Q[capeV].mean(0);u=lambda dg:cx[0]*np.cos(np.radians(dg))-cx[2]*np.sin(np.radians(dg))
            for dg in(0,-60,180):ims.append(draw(Q,dg,(u(dg)-.32,u(dg)+.32,cx[1]-.34,cx[1]+.18),k=430))
        rows.append(np.hstack(ims))
    cv2.imwrite('/tmp/cs.jpg',np.vstack(rows));print(rows[0].shape)
