# relegs.py model.glb out.npz : the legs' weights computed anew (bone heat) on the model's own skeleton; nothing else changes.
import sys,subprocess,os
src,dst=sys.argv[1:3];argv0=sys.argv[3:];sys.argv=['x',src,'/dev/null','Casual_Walk','0','0'];exec(open(os.path.dirname(os.path.abspath(__file__))+'/look.py').read().split("if __name__")[0])
from scipy.spatial import cKDTree
bw=np.linalg.inv(IB);T=bw[:,:3,3];ix={n:i for i,n in enumerate(nm)}
W0=np.zeros((len(P),len(nm)));np.add.at(W0,(np.arange(len(P))[:,None],J),W)
_,first,inv=np.unique(np.round(P*10000).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();V=P[first];WF=inv[F];WF=WF[(WF[:,0]!=WF[:,1])&(WF[:,1]!=WF[:,2])&(WF[:,0]!=WF[:,2])]
bones=[('Hips','Spine'),('Spine','Spine1'),('Spine1','Spine2'),('Spine2','Neck')]+[(s+a,s+c) for s in('Left','Right') for a,c in(('UpLeg','Leg'),('Leg','Foot'),('Foot','ToeBase'),('ToeBase','Toe_End'),('Arm','ForeArm'),('ForeArm','Hand'),('Hand','HandMiddle1'),('HandMiddle1','HandMiddle4'))]
np.savez('h2.npz',V=V,F=WF,names=[a for a,_ in bones],heads=np.array([T[ix[a]] for a,_ in bones]),tails=np.array([T[ix[c]] for _,c in bones]))
print(subprocess.run(['/home/claude/bpyenv/bin/python','heat.py','h2.npz','h2w.npz'],capture_output=True,text=True).stdout[-300:].strip())
H=np.load('h2w.npz')['W'].astype(float);keep=[k for k,(a,_) in enumerate(bones) if 'Arm' not in a and 'Hand' not in a];H=H[:,keep];bad=H.sum(1)<1e-4;print('bad',int(bad.sum()))
if bad.any():H[bad]=H[np.where(~bad)[0][cKDTree(V[~bad]).query(V[bad])[1]]]
H/=H.sum(1,keepdims=True)
for s,sg in(('Left',np.sign(T[ix['LeftLeg'],0])),('Right',np.sign(T[ix['RightLeg'],0]))):
    c=[i for i,k in enumerate(keep) if bones[k][0].startswith(s)];H[np.ix_(V[:,0]*sg<-.02,c)]=0
H/=np.maximum(H.sum(1,keepdims=True),1e-9)
N1=np.zeros_like(W0);
for i,k in enumerate(keep):N1[:,ix[bones[k][0]]]=H[inv,i]
arm=[i for i,x in enumerate(nm) if 'Arm' in x or 'Hand' in x or 'Shoulder' in x];armw=np.zeros(len(V));np.maximum.at(armw,inv,W0[:,arm].sum(1));armw=armw[inv]
hip=T[ix['Hips'],1];k=np.clip((hip+.06-P[:,1])/.14,0,1);k=k*k*(3-2*k);k*=1-np.clip((armw-.05)/.2,0,1)
if 'skirt' in argv0:
    # A long skirt keeps its own hang; only the legs under it, close about the shins, bend as legs do.
    k=np.zeros(len(P))
    for s in('Left','Right'):
        a,b=T[ix[s+'Leg']],T[ix[s+'Foot']];u=np.clip(((P-a)@(b-a))/((b-a)@(b-a)),0,1);d=np.linalg.norm((P-(a+u[:,None]*(b-a)))[:,[0,2]],axis=1);toe=np.linalg.norm((P-(b+T[ix[s+'ToeBase']])/2)[:,[0,2]],axis=1)
        k=np.maximum(k,((P[:,1]<b[1]+.16)&(d<.085)|(P[:,1]<b[1]-.02)&(toe<.2)).astype(float))
if 'under' in argv0:
    # A skirt that ends about the knee (the innkeeper) or a boot that shows under a long one (the herbalist): what is under the hem, close round the leg's
    # own line, bends as legs do; it gives way to the skirt's hang between `low` and `high`, out of sight.   under low high near far
    D=np.full(len(P),9.);low,high,near,far=map(float,argv0[argv0.index('under')+1:][:4]);k=np.zeros(len(P));sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    for s in('Left','Right'):
        h,a,b,t=(T[ix[s+n]] for n in('UpLeg','Leg','Foot','ToeBase'));line=np.array([t,b,a,h]);y=P[:,1];x=np.interp(y,line[1:,1],line[1:,0]);z=np.interp(y,line[1:,1],line[1:,2]);f=(y>b[1]+.01)&(y<b[1]+.08)&(np.hypot(P[:,0]-x,P[:,2]-z-.03)<.12);x=x+(P[f,0].min()+P[f,0].max())/2-np.median(x[f]);z=z+(P[f,2].min()+P[f,2].max())/2-np.median(z[f]);d=np.hypot(P[:,0]-x,P[:,2]-z);D=np.minimum(D,d);toe=np.linalg.norm((P-(b+t)/2)[:,[0,2]],axis=1)
        k=np.maximum(k,np.maximum(sm(high,low,y)*sm(far,near,d),((y<b[1]-.02)&(toe<.2)).astype(float)))
if 'boots' in argv0:
    # only what is painted as boot leather, not the lining the shaft grows out of: hue between red-brown and yellow-brown
    sys.path.insert(0,os.environ.get('FACES','/home/claude/wt/scene/ArcherPreview/scripts/cast-rig/faces'));import fl;M=fl.Glb(src);c=fl.samp(M.tex,M.U[None])[0].astype(float);k*=np.clip((c[:,2]-c[:,0]-12)/18,0,1)*(c[:,1]>c[:,0])
if 'hem' in argv0:
    # corners of the hem that the auto-rig had tied to a boot hang as the cloth round them does
    low=[i for i,x in enumerate(nm) if 'Leg' in x and 'Up' not in x or 'Foot' in x or 'Toe' in x];w=W0[:,low].sum(1);cloth=(k<.01)&(D>far)&(P[:,1]<.7)&(P[:,1]>.12);bad=cloth&(w>.04);good=np.flatnonzero(cloth&(w<.02));d,i=cKDTree(P[good]*[1,.35,1]).query(P[bad]*[1,.35,1],k=12);q=1/(d+.01)**2;W0[bad]=(W0[good][i]*q[...,None]).sum(1)/q.sum(1)[:,None];k[bad]=np.maximum(k[bad],1e-3);print('hem corners',int(bad.sum()))
N1=W0*(1-k[:,None])+N1*k[:,None];o=np.argsort(-N1,1)[:,:4];w=np.take_along_axis(N1,o,1);w[w<.01]=0;w/=w.sum(1,keepdims=True)
np.savez(dst,J=o.astype(np.uint16),W=w.astype(np.float32),k=k)
