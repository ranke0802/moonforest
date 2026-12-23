import sys,json,struct,subprocess,numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rn
from orth import load
who=sys.argv[1]
H={'guard':1.78,'boy':1.32,'girl':1.30}[who]
SRC='src-vigilante.glb' if who=='guard' else 'src-youth.glb'
CLIPS=['Idle_Stand','Casual_Walk','Talk_with_Hands_Open','Stand_and_Chat','Big_Wave_Hello','Agree_Gesture','Listening_Gesture']
L={ # left side; right side mirrors x
'guard':dict(Hips=(0,.545,-.005),Spine=(0,.60,-.005),Spine1=(0,.67,-.01),Spine2=(0,.74,-.015),Neck=(0,.85,-.02),Head=(0,.89,.0),HeadTop_End=(0,.99,0),
  Shoulder=(.03,.815,-.02),Arm=(.115,.79,-.025),ForeArm=(.183,.648,-.005),Hand=(.247,.512,.045),tip=(.272,.41,.062),UpLeg=(.062,.505,-.005),Leg=(.09,.275,.0),Foot=(.108,.06,-.025),ToeBase=(.115,.017,.035),Toe_End=(.118,.012,.08)),
'boy':dict(Hips=(0,.395,0),Spine=(0,.445,0),Spine1=(0,.51,0),Spine2=(0,.58,-.002),Neck=(0,.705,-.01),Head=(0,.755,.0),HeadTop_End=(0,.97,0),
  Shoulder=(.028,.68,-.008),Arm=(.092,.66,-.007),ForeArm=(.153,.535,.005),Hand=(.193,.445,.035),tip=(.226,.36,.048),UpLeg=(.055,.36,.002),Leg=(.076,.185,.0),Foot=(.092,.052,-.02),ToeBase=(.097,.016,.032),Toe_End=(.10,.012,.08)),
'girl':dict(Hips=(0,.435,0),Spine=(0,.485,0),Spine1=(0,.545,0),Spine2=(0,.61,-.002),Neck=(0,.72,-.01),Head=(0,.765,.0),HeadTop_End=(0,.97,0),
  Shoulder=(.028,.70,-.008),Arm=(.085,.675,-.007),ForeArm=(.140,.565,.005),Hand=(.203,.452,.035),tip=(.232,.36,.048),UpLeg=(.052,.40,.002),Leg=(.077,.21,.003),Foot=(.098,.055,-.02),ToeBase=(.104,.016,.032),Toe_End=(.106,.012,.08)),
}[who]
HEADCUT={'guard':.872,'boy':.757,'girl':.763}[who]
P,N,U,F,I,js,Bt=load(f'../out-village/m/t-{who}.glb');P=P*H
def pos(n):
    s=1
    if n.startswith('Left'):n=n[4:]
    elif n.startswith('Right'):n=n[5:];s=-1
    return np.array(L[n])*[s,1,1]*H if n in L else None
# ---- the source rig
b=open(SRC,'rb').read();n0=struct.unpack('<I',b[12:16])[0];S=json.loads(b[20:20+n0]);SB=b[28+n0:]
def acc(i):
    a=S['accessors'][i];v=S['bufferViews'][a['bufferView']];k={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];assert a['componentType']==5126,a
    return np.frombuffer(SB,np.float32,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).astype(float)
sk=S['skins'][0];J=sk['joints'];nm=[S['nodes'][i]['name'].replace('mixamorig:','') for i in J];ix={n:i for i,n in enumerate(nm)}
ibm=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);bw=np.linalg.inv(ibm);sp=bw[:,:3,3]
sr=np.array([Rn.from_matrix(m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0)).as_matrix() for m in bw])
par=np.full(len(J),-1);node2={j:i for i,j in enumerate(J)}
for i,j in enumerate(J):
    for c in S['nodes'][j].get('children',[]):
        if c in node2:par[node2[c]]=i
print('source height',sp[:,1].max().round(3),'hips',sp[ix['Hips']].round(3),'arm dir',(sp[ix['LeftForeArm']]-sp[ix['LeftArm']]).round(3))
# ---- the target's bind pose
unit=lambda v:v/np.linalg.norm(v)
def swing(a,b):
    a,b=unit(a),unit(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
prim={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head','Head':'HeadTop_End'}
for s in('Left','Right'):prim|={s+a:s+c for a,c in(('Shoulder','Arm'),('Arm','ForeArm'),('ForeArm','Hand'),('UpLeg','Leg'),('Leg','Foot'),('Foot','ToeBase'),('ToeBase','Toe_End'))}
T=np.zeros((len(J),3));R=np.zeros((len(J),3,3));order=sorted(range(len(J)),key=lambda i:0 if par[i]<0 else 1+sum(1 for _ in iter(lambda s=[i]:(s.__setitem__(0,par[s[0]]),s[0]>=0)[1],False)))
for i in order:
    n=nm[i];p=pos(n)
    if p is not None:
        T[i]=p
        if n in prim:R[i]=swing(sp[ix[prim[n]]]-sp[i],pos(prim[n])-p)@sr[i]
        elif n.endswith('Hand'):
            s=n[:-4];tip=pos(s+'tip');mid=np.mean([sp[ix[s+f'Hand{f}1']] for f in('Index','Middle','Ring','Pinky')],0)
            def frame(y,x):y=unit(y);x=unit(x-y*(x@y));return np.stack([x,y,np.cross(x,y)],1)
            A=frame(mid-sp[i],sp[ix[s+'HandIndex1']]-sp[ix[s+'HandPinky1']])
            # The four fingers stand one behind another, the first in front: the palm looks at the thigh.
            C=frame(tip-p,np.array([0,-.12,1.]))
            R[i]=C@A.T@sr[i]
        else:R[i]=R[par[i]]@sr[par[i]].T@sr[i]
    else:
        q=i
        while not nm[q].endswith('Hand') and nm[q]!='Head' and par[q]>=0:q=par[q]
        s=nm[q][:-4];k=1.
        if nm[q].endswith('Hand'):k=np.linalg.norm(pos(s+'tip')-T[q])/np.linalg.norm(sp[ix[s+'HandMiddle4']]-sp[q])
        D=R[q]@sr[q].T;T[i]=T[q]+D@(sp[i]-sp[q])*k;R[i]=D@sr[i]
np.savez(f'bind-{who}.npz',T=T,R=R,names=nm,par=par)
# ---- weights
key=np.round(P/H*20000).astype(int);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();V=P[first];WF=inv[F];WF=WF[(WF[:,0]!=WF[:,1])&(WF[:,1]!=WF[:,2])&(WF[:,0]!=WF[:,2])]
nd=lambda n:n.endswith(('_End','4')) or n=='headfront'
deform=[i for i in range(len(J)) if not nd(nm[i])]
kid={}
for i in range(len(J)):
    if par[i]>=0:kid.setdefault(par[i],[]).append(i)
def tail(i):
    if nm[i] in prim:return T[ix[prim[nm[i]]]]
    if nm[i].endswith('Hand'):return T[ix[nm[i]+'Middle1']]
    return T[kid[i][0]]
np.savez('h.npz',V=V,F=WF,names=[nm[i] for i in deform],heads=T[deform],tails=np.array([tail(i) for i in deform]))
print(subprocess.run(['/home/claude/bpyenv/bin/python','heat.py','h.npz','hw.npz'],capture_output=True,text=True).stdout[-400:])
W=np.load('hw.npz')['W'];W0=np.zeros((len(V),len(J)));W0[:,deform]=W
bad=W0.sum(1)<1e-4
if bad.any():
    t=cKDTree(V[~bad]);W0[bad]=W0[np.where(~bad)[0][t.query(V[bad])[1]]]
W0/=W0.sum(1,keepdims=True)
# The head is one piece with its helmet or hair; the collar below stays with the neck.
y=V/H;col=np.linalg.norm(y[:,[0,2]]-[0,L['Head'][2]],axis=1)
head=(y[:,1]>HEADCUT)&(np.abs(y[:,0])<.14)
if who=='girl':head|=(y[:,1]>.725)&(y[:,2]<-.055)
if who=='boy':head|=(y[:,1]>.745)&(y[:,2]<-.055)
if who=='guard':
    # His stiff collar stands round the neck and stays with the coat.
    collar=(y[:,1]>.835)&(y[:,1]<.886)&((np.abs(y[:,0])>.041)|(y[:,2]<-.03)|(y[:,2]>.045)&(y[:,1]<.862))
    head&=~collar;W0[collar,ix['Spine2']]+=W0[collar,ix['Head']]+W0[collar,ix['Neck']]*.6;W0[collar,ix['Neck']]*=.4;W0[collar,ix['Head']]=0
W0[head]=0;W0[head,ix['Head']]=1
if who=='guard':
    # The nape, between the collar and the helmet's rim, gives way little by little.
    nape=(y[:,1]>.866)&(y[:,1]<.897)&(y[:,2]<-.035);k=np.clip((y[nape,1]-.868)/.028,0,1);k=k*k*(3-2*k)
    W0[nape]=0;W0[nape,ix['Head']]=k;W0[nape,ix['Neck']]=(1-k)*.55;W0[nape,ix['Spine2']]=(1-k)*.45
# Nothing of one side follows the other side's limbs.
for s,sg in(('Left',1),('Right',-1)):
    far=y[:,0]*sg<-.012;c=[i for i in range(len(J)) if nm[i].startswith(s) and not nm[i].startswith(s+'Shoulder')];W0[np.ix_(far,c)]=0
# The coat's skirt hangs beside the hands and never follows them.
edge,top={'guard':(.165,.60),'boy':(.152,.47),'girl':(.150,.50)}[who]
arm=[i for i in range(len(J)) if 'Arm' in nm[i] or 'Hand' in nm[i]];coat=(y[:,1]<{'guard':.60,'boy':.47,'girl':.53}[who])&(np.abs(y[:,0])<np.where(y[:,1]<{'guard':.60,'boy':.47,'girl':.44}[who],edge,.099 if who=='boy' else .112));W0[np.ix_(coat,arm)]=0
lost=W0.sum(1)<1e-4;W0[lost,ix['Hips']]=1
W0/=np.maximum(W0.sum(1,keepdims=True),1e-9)
o=np.argsort(-W0,1)[:,:4];w=np.take_along_axis(W0,o,1);w[w<.01]=0;w/=w.sum(1,keepdims=True);JV,WV=o[inv],w[inv]
# ---- the clips
def smp(a,c):s=a['samplers'][c['sampler']];return acc(s['input'])[:,0],acc(s['output'])
def world(rot,hip):
    G=[None]*len(J)
    for i in order:
        l=np.eye(4);l[:3,:3]=Rn.from_quat(rot[i]).as_matrix();l[:3,3]=hip if par[i]<0 else lt[i];G[i]=l if par[i]<0 else G[par[i]]@l
    return np.array(G)
lr=np.array([R[i] if par[i]<0 else R[par[i]].T@R[i] for i in range(len(J))]);lt=np.array([T[i] if par[i]<0 else R[par[i]].T@(T[i]-T[par[i]]) for i in range(len(J))]);lq=Rn.from_matrix(lr).as_quat()
M=np.zeros((len(J),4,4));M[:,:3,:3]=R;M[:,:3,3]=T;M[:,3,3]=1;IB=np.linalg.inv(M)
leg=lambda q:np.linalg.norm(q[ix['LeftLeg']]-q[ix['LeftUpLeg']])+np.linalg.norm(q[ix['LeftFoot']]-q[ix['LeftLeg']])
ratio=leg(T)/leg(sp);sole=np.where((P[:,1]<.03*H))[0]
def skin(G,idx=slice(None)):
    X=G@IB;p=np.c_[P[idx],np.ones(len(P[idx]))];return np.einsum('nk,nkij,nj->ni',WV[idx],X[JV[idx]],p)[:,:3]
out=[];frames={}
for a in S['animations']:
    if a['name'] not in CLIPS:continue
    rot={};hip=None
    for c in a['channels']:
        t=c['target']
        if t['node'] not in node2:continue
        i=node2[t['node']]
        if t['path']=='rotation':rot[i]=smp(a,c)
        if t['path']=='translation' and nm[i]=='Hips':hip=smp(a,c)
    if hip is None:hip=(np.array([0.]),np.array(S['nodes'][J[ix['Hips']]]['translation'])[None])
    def at(tm,rot=rot,hip=hip):
        q=lq.copy()
        for i,(k,v) in rot.items():
            f=min(np.searchsorted(k,tm),len(k)-1);q[i]=v[f]
        f=min(np.searchsorted(hip[0],tm),len(hip[0])-1);return q,hip[1][f]
    end=max(k[-1] for k,_ in rot.values());low=[]
    for tm in np.linspace(0,end,24):
        q,h=at(tm);low.append(skin(world(q,h*ratio),sole)[:,1].min())
    dy=-np.median(low);print(a['name'],'ground',np.round([min(low)+dy,max(low)+dy],3),'dy',round(dy,3))
    hv=hip[1]*ratio+[0,dy,0];out.append((a['name'],rot,(hip[0],hv)));frames[a['name']]=(at,ratio,dy,end)
# ---- written out
parts=[];off=0;views=[];accs=[]
def add(x,ct,ty,mm=False,target=None):
    global off
    d=x.tobytes();v=dict(buffer=0,byteOffset=off,byteLength=len(d))
    if target:v['target']=target
    views.append(v);parts.append(d+b'\0'*(-len(d)%4));off+=len(d)+(-len(d)%4)
    a=dict(bufferView=len(views)-1,componentType=ct,count=len(x),type=ty)
    if mm:a['min']=np.atleast_1d(x.min(0)).tolist();a['max']=np.atleast_1d(x.max(0)).tolist()
    accs.append(a);return len(accs)-1
f32=lambda x:np.asarray(x,np.float32)
at_=dict(POSITION=add(f32(P),5126,'VEC3',True,34962),NORMAL=add(f32(N),5126,'VEC3',False,34962),TEXCOORD_0=add(f32(U),5126,'VEC2',False,34962),JOINTS_0=add(JV.astype(np.uint16),5123,'VEC4',False,34962),WEIGHTS_0=add(f32(WV),5126,'VEC4',False,34962))
idx=add(F.astype(np.uint32).ravel(),5125,'SCALAR',False,34963);ib=add(f32(IB.transpose(0,2,1).reshape(-1,16)),5126,'MAT4')
nodes=[dict(name='mixamorig:'+nm[i] if nm[i]!='headfront' else nm[i],translation=lt[i].tolist(),rotation=lq[i].tolist()) for i in range(len(J))]
for i in kid:nodes[i]['children']=[int(k) for k in kid[i]]
nodes+= [dict(name=f'village-{who}',mesh=0,skin=0),dict(name='Armature',children=[ix['Hips'],len(J)])]
an=[]
for name,rot,hip in out:
    ss=[];cc=[];cache={}
    def tin(k):
        kk=k.tobytes()
        if kk not in cache:cache[kk]=add(f32(k),5126,'SCALAR',True)
        return cache[kk]
    for i,(k,v) in rot.items():ss.append(dict(input=tin(k),output=add(f32(v),5126,'VEC4'),interpolation='LINEAR'));cc.append(dict(sampler=len(ss)-1,target=dict(node=int(i),path='rotation')))
    ss.append(dict(input=tin(hip[0]),output=add(f32(hip[1]),5126,'VEC3'),interpolation='LINEAR'));cc.append(dict(sampler=len(ss)-1,target=dict(node=ix['Hips'],path='translation')));an.append(dict(name=name,samplers=ss,channels=cc))
v=js['bufferViews'][js['images'][0]['bufferView']];img=Bt[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']];views.append(dict(buffer=0,byteOffset=off,byteLength=len(img)));parts.append(img+b'\0'*(-len(img)%4));off+=len(img)+(-len(img)%4)
g=dict(asset=dict(version='2.0',generator='village cast rig'),scene=0,scenes=[dict(nodes=[len(J)+1])],nodes=nodes,meshes=[dict(name=f'village-{who}',primitives=[dict(attributes=at_,indices=idx,material=0)])],skins=[dict(joints=list(range(len(J))),inverseBindMatrices=ib,skeleton=ix['Hips'])],
 materials=[dict(name=f'village-{who}',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=1))],textures=[dict(source=0)],images=[dict(mimeType='image/jpeg',bufferView=len(views)-1)],animations=an,accessors=accs,bufferViews=views,buffers=[dict(byteLength=off)])
s=json.dumps(g).encode();s+=b' '*(-len(s)%4);bb=b''.join(parts);open(f'r-{who}.glb','wb').write(struct.pack('<III',0x46546c67,2,28+len(s)+len(bb))+struct.pack('<II',len(s),0x4e4f534a)+s+struct.pack('<II',len(bb),0x4e4942)+bb)
# ---- a look at it
import cv2
uv=I[(U[:,1]*I.shape[0]).astype(int).clip(0,I.shape[0]-1),(U[:,0]*I.shape[1]).astype(int).clip(0,I.shape[1]-1)]
def shot(X,yaw,Z=520):
    c,s=np.cos(yaw),np.sin(yaw);q=X@np.array([[c,0,-s],[0,1,0],[s,0,c]]);sc=Z*.9/(H*1.12);x=Z*.35+q[:,0]*sc;yy=Z*.95-q[:,1]*sc;im=np.full((Z,int(Z*.7),3),215,np.uint8)
    tr=np.stack([x,yy],1)[F];nn=np.cross(q[F[:,1]]-q[F[:,0]],q[F[:,2]]-q[F[:,0]]);lit=.55+.45*np.clip(nn@unit(np.array([.4,.6,.7]))/np.maximum(np.linalg.norm(nn,axis=1),1e-12),0,1);col=(uv[F].mean(1)*lit[:,None])[:,::-1]
    for k in np.argsort(q[F][:,:,2].mean(1)):
        if nn[k,2]>0:cv2.fillConvexPoly(im,np.round(tr[k]*8).astype(np.int32),col[k].tolist(),cv2.LINE_8,3)
    return im
rows=[]
rows.append([shot(P,.6)]+[shot(skin(world(q,h*ratio+[0,dy,0])),yw) for (nme,fr,yw) in (('Idle_Stand',.1,.5),('Idle_Stand',.6,-2.6),('Casual_Walk',.1,1.1),('Casual_Walk',.35,.4),('Casual_Walk',.6,-.8)) for (at,ratio2,dy,end) in [frames[nme]] for (q,h) in [at(end*fr)]])
rows.append([shot(skin(world(q,h*ratio+[0,dy,0])),yw) for (nme,fr,yw) in (('Talk_with_Hands_Open',.4,.3),('Big_Wave_Hello',.4,.3),('Big_Wave_Hello',.5,-2.5),('Stand_and_Chat',.4,.4),('Listening_Gesture',.5,-.5),('Agree_Gesture',.4,.2)) for (at,ratio2,dy,end) in [frames[nme]] for (q,h) in [at(end*fr)]])
cv2.imwrite(f'v-{who}.jpg',np.concatenate([np.concatenate(r,1) for r in rows]),[1,90])
