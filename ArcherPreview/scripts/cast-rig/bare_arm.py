# bare_arm.py : Joachim's left arm before Elena ties her ribbon round it (user 2026-12-23: he wore it at their first meeting).
#   python3 bare_arm.py <folder with j1_*.bin and jibm.json (scripts/cast-rig/bare-arm-dump.mjs)> <joachim body picture, png> <out.json>
# The ribbon is part of the body's one mesh, and there is no sleeve under it. Written down here: which triangles are ribbon,
# and the same triangles as sleeve: the ends of the knot laid flat on the arm, the picture taken from the plain sleeve below.
# src/v03/party/bare-arm.js swaps them in. To be run again whenever joachim.glb is packed anew (tests/v04-bare-arm.test.js says so).
import json,sys
import numpy as np
from PIL import Image
D,TEX,OUT=sys.argv[1:4]
P=np.fromfile(D+'/j1_POSITION.bin','<f4').reshape(-1,3).astype(float);UV=np.fromfile(D+'/j1_TEXCOORD_0.bin','<u2').reshape(-1,2)/65535.
I=np.fromfile(D+'/j1_INDEX.bin','<u2').reshape(-1,3).astype(int);J=np.fromfile(D+'/j1_JOINTS_0.bin','u1').reshape(-1,4);W=np.fromfile(D+'/j1_WEIGHTS_0.bin','u1').reshape(-1,4)
T=np.asarray(Image.open(TEX).convert('RGB')).astype(int);n=T.shape[0]
d=json.load(open(D+'/jibm.json'));M=np.array(d['m']).reshape(-1,4,4).transpose(0,2,1);at={k:np.linalg.inv(m)[:3,3] for k,m in zip(d['names'],M)}
A,F=at['mixamorig:LeftArm'],at['mixamorig:LeftForeArm'];ax=(F-A)/np.linalg.norm(F-A);S=.01 # the file is in hundredths of a metre
band=(W*(J==d['names'].index('cloth_band'))).sum(1)/255
B=np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.45,.45,.1],[.1,.45,.45],[.45,.1,.45],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]])
q=np.clip((np.einsum('sk,tkc->tsc',B,UV[I])*n).astype(int),0,n-1);c=T[q[...,1],q[...,0]];violet=(c[...,2]>c[...,1]+12)&(c[...,0]>c[...,1]+5)
along=lambda p:(p-A)@ax
def out(p):v=(p-A)-along(p)[...,None]*ax;return np.linalg.norm(v,axis=-1),v
ctr=P[I].mean(1);t=along(ctr);r,_=out(ctr);near=(t>.02*S)&(t<.2*S)&(r<.14*S)&(ctr[:,0]>.1*S)
rv,_=out(P);tied=(band[I]>.02).any(1);R=near&((violet.mean(1)>=.28)|(tied&(violet.any(1)|(rv[I].max(1)>.074*S)))|((t>.14*S)&violet.any(1)))
# The leather edge under the ribbon goes with it, or the sleeve would end in its teeth.
own=np.isin(J[np.arange(len(J)),W.argmax(1)],[d['names'].index(k) for k in ('mixamorig:LeftArm','cloth_band')])
R|=near&own[I].all(1)&(t>.105*S)&(t<.172*S)
ribbon=np.where(R)[0];used=np.unique(I[ribbon]);shared=np.isin(used,np.unique(I[~R]));tail=band[used]>.02
e1=np.cross(ax,[0,0,1.]);e1/=np.linalg.norm(e1);e2=np.cross(ax,e1)
rad,off=out(P[used]);h=along(P[used]);ang=np.arctan2(off@e2,off@e1)
# The rims of the hole, above and below, and between them a smooth sleeve: nothing stands farther off the arm than that.
top=shared&(h<.115*S);foot=shared&(h>.15*S)
def rim(sel,x):
    k=np.argsort(np.abs(np.angle(np.exp(1j*(ang[sel]-x)))))[:5];return np.median(rad[sel][k]),np.median(h[sel][k])
low,high=np.percentile(h[top],10),np.percentile(h[foot],60)
pos=P[used].copy();moved=np.zeros(len(used),bool)
for i in range(len(used)):
    if shared[i]:continue
    (ra,ha),(rb,hb)=rim(top,ang[i]),rim(foot,ang[i]);hh=min(max(h[i],ha),hb) if tail[i] or rad[i]>.068*S else h[i];k=min(max((hh-ha)/max(hb-ha,1e-9),0),1);most=min(ra+(rb-ra)*k,.066*S)
    if rad[i]<=most+.001*S and hh==h[i]:continue
    pos[i]=A+ax*hh+(np.cos(ang[i])*e1+np.sin(ang[i])*e2)*most;moved[i]=True
# A quiet place of the sleeve: where a window of the picture below the ribbon changes least.
below=near&~tied&(t>.15*S)&~violet.any(1);best=None;w=14
for tri in np.where(below)[0]:
    u,v=(UV[I[tri]].mean(0)*n).astype(int)
    if u<w or v<w or u>=n-w or v>=n-w:continue
    win=T[v-w:v+w,u-w:u+w].reshape(-1,3);mean=win.mean(0)
    if mean.sum()>260 or mean[0]<mean[2]-4:continue
    s=win.std(0).sum()+np.abs(win.astype(int)-mean).max()*.5+abs(mean.sum()-205)*.02
    if best is None or s<best[0]:best=(s,u,v,mean)
print('sleeve patch',best)
hn=(along(pos)-low)/max(high-low,1e-9)
uv=np.stack([best[1]+np.sin(ang)*w*.7,best[2]+(np.clip(hn,0,1)*2-1)*w*.7],1)/n
_,o2=out(pos);nor=o2/np.maximum(np.linalg.norm(o2,axis=1,keepdims=True),1e-12)
row={int(v):i for i,v in enumerate(used)}
json.dump({'triangles':int(len(I)),'vertices':int(len(P)),'ribbon':[int(x) for x in ribbon],'corners':[row[int(v)] for v in I[ribbon].ravel()],'from':[int(v) for v in used],
 'arm':[int(x) for x in moved],'position':[round(float(x),7) for x in pos.ravel()],'normal':[round(float(x),3) for x in nor.ravel()],'uv':[round(float(x),5) for x in uv.ravel()]},open(OUT,'w'),separators=(',',':'))
print('ribbon triangles',len(ribbon),'vertices',len(used),'moved',int(moved.sum()),'shared',int(shared.sum()))
