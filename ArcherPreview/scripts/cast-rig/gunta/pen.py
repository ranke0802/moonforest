# pen.py : the head turned against the shoulders (neck .45 of it, the skull the rest): how deep hair, hat and jaw stand in collar and cape, and whether the seam opens.
from body import *
import pickle
p=pickle.load(open('/home/claude/gunta/g/parts.pkl','rb'));J=json.load(open(D+'info.json'))['parts'][0]['joints'];Hd,Nk=J.index('mixamorig:Head'),J.index('mixamorig:Neck')
from scipy.spatial import cKDTree
import struct
# joints' places where the model is bound, from the inverse binds of the file
b=open('/home/claude/gunta/keep/coachman.glb','rb').read()
out=__import__('subprocess').run(['node','-e','''
import('node:module').then(async({createRequire})=>{const R=createRequire('/home/claude/work/tools/node_modules/x.js');const {NodeIO}=await import(R.resolve('@gltf-transform/core')),{ALL_EXTENSIONS}=await import(R.resolve('@gltf-transform/extensions')),{MeshoptDecoder}=await import(R.resolve('meshoptimizer'));await MeshoptDecoder.ready;const d=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read('/home/claude/gunta/keep/coachman.glb');const s=d.getRoot().listSkins()[0],m=s.getInverseBindMatrices();const o={};s.listJoints().forEach((j,i)=>{o[j.getName()]=m.getElement(i,[])});console.log(JSON.stringify(o))})'''],capture_output=True,text=True).stdout
ib={k:np.array(v).reshape(4,4).T for k,v in json.loads(out.strip().split('\n')[-1]).items()};at=lambda n:np.linalg.inv(ib[n])[:3,3];pn,ph=at('mixamorig:Neck'),at('mixamorig:Head');print('neck',pn.round(3),'head',ph.round(3))
def rot(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]]) if ax=='y' else np.array([[1,0,0],[0,c,-s],[0,s,c]])
def pose(q,yaw,pit):
    Rn=rot('y',yaw*.45)@rot('x',pit*.35);Rh=Rn@rot('y',yaw*.55)@rot('x',pit*.65);P=q['P'].astype(float);w=np.zeros((len(P),3))
    for k in range(4):
        j=q['J'][:,k];w[:,0]+=np.where(j==Hd,q['W'][:,k],0);w[:,1]+=np.where(j==Nk,q['W'][:,k],0)
    w[:,2]=1-w[:,0]-w[:,1];n=(P-pn)@Rn.T+pn;h=(P-ph)@Rh.T+((ph-pn)@Rn.T+pn);return h*w[:,:1]+n*w[:,1:2]+P*w[:,2:]
B_,H_=p['body'],p['head'];wh=np.where(H_['J']==Hd,H_['W'],0).sum(1);c=samp(cv2.imread('/home/claude/gunta/g/head.png'),H_['U'][None].astype('f4'))[0].astype(float);F=B_['F'];res=[]
def depth(yaw,pit,sel):
    V=pose(H_,yaw,pit);W=pose(B_,yaw,pit);T=W[F];m=(T[...,1].max(1)>1.33)&(np.abs(T[...,0]).min(1)<.26);T=T[m];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    # many places on the cloth, each with its side
    u=np.array([(i/5,j/5) for i in range(6) for j in range(6-i)]);S=T[:,0,None]*(1-u.sum(1))[None,:,None]+T[:,1,None]*u[None,:,:1]+T[:,2,None]*u[None,:,1:];S_=S.reshape(-1,3);N_=np.repeat(n,len(u),0);X=V[sel];d,i=cKDTree(S_).query(X);s=((X-S_[i])*N_[i]).sum(1);deep=np.where((s<0)&(d<.03)&(-s>.7*d),-s,0);return deep*1000,X
hair=(wh>.999)&(H_['P'][:,1]<1.56)
for yaw,pit in((0,0),(40,0),(-40,0),(0,20),(0,-20),(40,20),(-40,20),(40,-20),(-40,-20),(20,10),(-20,10)):
    d,X=depth(yaw,pit,hair);k=d.argmax();print('yaw %d pitch %d'%(yaw,pit),'deepest mm',d.max().round(1),'places over 10 mm',int((d>10).sum()),'over 3',int((d>3).sum()),'at',X[k].round(3))
print('-- control: head sunk by 30 and 60 mm; and how near it comes unsunk')
P0=H_['P'].copy()
for dy in(.03,.06):
    H_['P']=P0-[0,dy,0];d,X=depth(0,0,hair);print(dy,'deepest',d.max().round(1),'over 10 mm',int((d>10).sum()))
H_['P']=P0
W=B_['P'].astype(float);T=W[F];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);c0=T.mean(1);m=(c0[:,1]>1.36)&(np.abs(c0[:,0])<.12);axis=(c0-[0.003,0,0])*[1,0,1];print('cloth round the neck looking outward',((n*axis).sum(1)>0)[m].mean().round(2))
for y,pi in((0,0),(40,0),(-40,0),(0,20),(0,-20),(40,20),(-40,-20)):
    V=pose(H_,y,pi)[hair];Wp=pose(B_,y,pi);dd,_=cKDTree(Wp[np.unique(F)]).query(V);k=dd.argmin();print(y,pi,'nearest corner of cloth mm',(dd.min()*1000).round(1),V[k].round(3),'lowest hair/jaw y',V[:,1].min().round(3))
