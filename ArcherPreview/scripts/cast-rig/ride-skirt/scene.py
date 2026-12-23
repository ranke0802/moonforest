# scene.py TAG: from the game's own bodies to one box round her hips: horse and front rider over all moments, her legs, the skirt.
import numpy as np,json,subprocess,struct,sys
from load import load
tag=sys.argv[1];MOM=['stand']+['walk%d'%i for i in range(8)]+['gallop%d'%i for i in range(10)]+['idle%d'%i for i in range(14)]
def wr(f,a,t):a=np.ascontiguousarray(np.asarray(a),dtype=t).ravel();f.write(struct.pack('i',len(a)));f.write(a.tobytes())
a=load(tag,'stand')
def frame(d):
    # her own frame as the skin has it: across the hips, up as the hips stand
    H=d['joints']['mixamorig:Hips'];s=np.linalg.norm(H[:3,0]);h=H[:3,3];l,r=(d['joints']['mixamorig:%sUpLeg'%q][:3,3] for q in('Left','Right'));x=l-r;x/=np.linalg.norm(x);u=np.array([0,1.,0]);R=H[:3,:3]/s
    # which axis of the hips joint is up in the bind pose: the joint is upright there (no turn)
    return h,R,s
o=np.array([-.62,-.98,-.92]);h=.0125;n=np.array([100,112,140])
G=[];G2=[];legs=[];up=[]
for m in MOM:
    d=load(tag,m,a) if m!='stand' else a;c,R,s=frame(d);T=lambda p:((p-c)@R)/s
    g=[];
    for name,p,t in d['horse']:
        if 'reins' in name:continue
        g.append((T(p),t))
    G.append(g);G2.append([(T(p),t) for name,p,t in d['joachim'] if 'aura' not in name])
    J=lambda q:T(d['joints']['mixamorig:'+q][:3,3][None])[0]
    legs.append([[J(s_+q) for q in('UpLeg','Leg','Foot','ToeBase')] for s_ in('Left','Right')]);up.append(R.T@np.array([0,1,0]))
legs=np.array(legs);up=np.array(up);print('legs move',(legs.max(0)-legs.min(0)).max(),'up',up.min(0).round(3),up.max(0).round(3))
def sdf(sets,out):
    with open('/tmp/s.bin','wb') as f:
        wr(f,[*o,h,*n],'f4')
        for g in sets:
            for p,t in g:
                c=p[t];k=((c.max(1)>o)&(c.min(1)<o+h*n)).all(1)|True
                wr(f,p,'f4');wr(f,t,'i4')
    subprocess.run(['./sdf','/tmp/s.bin','/tmp/s.out'],check=True);return np.fromfile('/tmp/s.out','f4')
H=sdf(G,'h');Jo=sdf(G2,'j') if G2[0] else np.full(n.prod(),.2,'f4')
np.savez(f'scene-{tag}.npz',H=H,J=Jo,o=o,h=h,n=n,legs=legs,up=up,seat_h=np.concatenate([p for p,t in G[0]]),seat_ht=np.concatenate([t+sum(len(q) for q,_ in G[0][:i]) for i,(p,t) in enumerate(G[0])]),
 seat_j=np.concatenate([p for p,t in G2[0]]) if G2[0] else np.zeros((0,3)),seat_jt=np.concatenate([t+sum(len(q) for q,_ in G2[0][:i]) for i,(p,t) in enumerate(G2[0])]) if G2[0] else np.zeros((0,3),int))
