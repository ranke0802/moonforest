import json, sys, numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
# Usage: python3 verify.py <warrior-v2 .gltf> <clips .json> <pose_dump.json or .json.gz>: reconstruction error per clip.
import os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gltf_pose import GLTF, world, mat, read_pose_dump
G=GLTF(sys.argv[1])
D=json.load(open(sys.argv[2])); dump=read_pose_dump(sys.argv[3])
A=G.anim('Idle_02'); base={(n,p):v[0] for (n,p),(t,v) in A.items()}
C=np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0],[0,0,0,1]],float); Ci=np.linalg.inv(C)
def sample(ch,f):
    fr=ch['frames']; w=4 if ch['path']=='rotation' else 3; vals=np.array(ch['values']).reshape(-1,w)
    if len(fr)==1 or f<=fr[0]: return vals[0]
    if f>=fr[-1]: return vals[-1]
    k=np.searchsorted(fr,f)-1; u=(f-fr[k])/(fr[k+1]-fr[k])
    if w==4: return Slerp([0,1],R.from_quat([vals[k],vals[k+1]]))(u).as_quat()
    return vals[k]*(1-u)+vals[k+1]*u
def pose(clip,f):
    P={}
    chans={(G.idx[c['node']],c['path']):c for c in clip['channels']}
    for i in range(len(G.nodes)):
        t,q,s=G.rest[i]
        if (i,'translation') in base: t=base[(i,'translation')]
        if (i,'rotation') in base: q=base[(i,'rotation')]
        if (i,'scale') in base: s=base[(i,'scale')]
        if (i,'translation') in chans: t=sample(chans[(i,'translation')],f)
        if (i,'rotation') in chans: q=sample(chans[(i,'rotation')],f)
        P[i]=(t,q,s)
    return world(G,P)
bones=[G.idx[b] for b in dump['bones']]
W0=world(G,{i:(base.get((i,'translation'),G.rest[i][0]),base.get((i,'rotation'),G.rest[i][1]),base.get((i,'scale'),G.rest[i][2])) for i in range(len(G.nodes))})
P0=dump['check']['Idle_02@0']; K=[np.linalg.inv(np.array(P0[j]).reshape(4,4))@C@W0[n] for j,n in enumerate(bones)]
rep={}
for clip in D['clips']:
    frames=dump['clips'][clip['name']]; worst=0
    for f,fr in enumerate(frames):
        W=pose(clip,f)
        for j,n in enumerate(bones):
            ref=Ci@np.array(fr[j]).reshape(4,4)@K[j]
            worst=max(worst,np.linalg.norm(W[n][:3,3]-ref[:3,3]))
    first=pose(clip,0); last=pose(clip,clip['frames'])
    d_idle_first=max(np.linalg.norm(first[n][:3,3]-W0[n][:3,3]) for n in bones)
    d_idle_last=max(np.linalg.norm(last[n][:3,3]-W0[n][:3,3]) for n in bones)
    d_loop=max(np.linalg.norm(first[n][:3,3]-last[n][:3,3]) for n in bones)
    rep[clip['name']]=dict(maxReconErrMm=round(worst*1000,3),firstVsIdleMm=round(d_idle_first*1000,2),lastVsIdleMm=round(d_idle_last*1000,2),firstVsLastMm=round(d_loop*1000,3))
print(json.dumps(rep,indent=1))
# worst error per bone class
for clip in D['clips']:
    frames=dump['clips'][clip['name']]; w={'cloth':0,'body':0}; wb={}
    for f,fr in enumerate(frames):
        W=pose(clip,f)
        for j,n in enumerate(bones):
            ref=Ci@np.array(fr[j]).reshape(4,4)@K[j]; e=np.linalg.norm(W[n][:3,3]-ref[:3,3])
            k='cloth' if G.names[n].startswith('DEF-Cloth') else 'body'
            if e>w[k]: w[k]=e; wb[k]=G.names[n]
    print(clip['name'],{k:(round(v*1000,2),wb.get(k)) for k,v in w.items()})
