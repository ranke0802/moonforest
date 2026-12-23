# neck.py FILE.glb e|j : how long the neck looks, at rest and through the clips. cm: chin to where the trapezius meets the neck, to the pit
# between the collarbones, to the line of the shoulder tips; head height for the share.
import sys,json,struct,numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
b=open(sys.argv[1],'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[20+n+8:]
CT={5126:'f4',5123:'u2',5125:'u4',5121:'u1'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];c=NC[a['type']];d=np.dtype(CT[a['componentType']]);o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0)
    if st and st!=d.itemsize*c:x=np.stack([np.frombuffer(B,d,c,o+k*st) for k in range(a['count'])])
    else:x=np.frombuffer(B,d,c*a['count'],o).reshape(-1,c)
    return x.astype(float)/(np.iinfo(d).max if a.get('normalized') else 1)
N=g['nodes'];par={c:i for i,x in enumerate(N) for c in x.get('children',[])};nm=[x.get('name','') for x in N];S=g['skins'][0];IB=acc(S['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
P=[];J=[];W=[]
for m in g['meshes']:
    for p in m['primitives']:
        a=p['attributes'];P.append(acc(a['POSITION']));J.append(acc(a['JOINTS_0']));W.append(acc(a['WEIGHTS_0']))
P=np.concatenate(P);J=np.concatenate(J).astype(int);W=np.concatenate(W)
def world(rot,tr):
    M={}
    def f(i):
        if i in M:return M[i]
        x=N[i];L=np.eye(4)
        if 'matrix' in x:L=np.array(x['matrix'],float).reshape(4,4).T
        else:
            L[:3,:3]=R.from_quat(rot.get(i,x.get('rotation',[0,0,0,1]))).as_matrix()*np.array(x.get('scale',[1,1,1]));L[:3,3]=tr.get(i,x.get('translation',[0,0,0]))
        M[i]=f(par[i])@L if i in par else L;return M[i]
    for i in range(len(N)):f(i)
    return M
def pose(clip,t):
    a=[q for q in g['animations'] if q['name']==clip][0];rot,tr={},{}
    for c in a['channels']:
        s=a['samplers'][c['sampler']];ti=acc(s['input'])[:,0];o=acc(s['output']);u=np.clip(t%ti[-1] if ti[-1]>0 else 0,ti[0],ti[-1]);k=c['target']
        if k['path']=='rotation':rot[k['node']]=Slerp(ti,R.from_quat(o))(u).as_quat() if len(ti)>1 else o[0]
        elif k['path']=='translation':tr[k['node']]=np.array([np.interp(u,ti,o[:,q]) for q in range(3)])
    return world(rot,tr)
def skin(M,ix):
    K=np.stack([M[j] for j in S['joints']])@IB;T=(K[J[ix]]*W[ix][...,None,None]).sum(1);return (T@np.c_[P[ix],np.ones(len(ix))][...,None])[:,:3,0]
who=sys.argv[2];C={'e':dict(chin=(0,1.392,.06),side=(.047,1.357,.0),pit=(0,1.317,.05),tip=(.118,1.318,.0)),'j':dict(chin=(0,1.468,.07),side=(.06,1.44,0),pit=(0,1.39,.06),tip=(.17,1.39,0))}[who]
def near(p,k=12,mask=None):
    d=np.linalg.norm(P-np.array(p),axis=1);return np.argsort(d)[:k]
if who=='e' or 1:
    f=np.where((abs(P[:,0])<.006)&(P[:,1]>C['chin'][1]-.012)&(P[:,1]<C['chin'][1]+.02)&(np.array([nm[S['joints'][q]].endswith('Head') for q in J[np.arange(len(J)),W.argmax(1)]])))[0];f=f[P[f,2]>P[f,2].max()-.02];chin=f[np.argsort(P[f,1])[:6]]
L={'chin':chin,'sideL':near(C['side']),'sideR':near((-C['side'][0],*C['side'][1:])),'pit':near(C['pit']),'tipL':near(C['tip']),'tipR':near((-C['tip'][0],*C['tip'][1:]))}
print({k:P[v].mean(0).round(3).tolist() for k,v in L.items()});top=P[:,1].max();print('top',top.round(3),'head',round((top-P[chin,1].mean())*100,1))
def row(tag,M):
    q={k:skin(M,v).mean(0) for k,v in L.items()} if M else {k:P[v].mean(0) for k,v in L.items()}
    s=(q['sideL']+q['sideR'])/2;t=(q['tipL']+q['tipR'])/2;ch=q['chin'];up=np.array([0,1.,0])
    print('%-22s side %.1f  pit %.1f  tips %.1f | straight chin-pit %.1f  tips wide %.1f  L/R tip %.1f %.1f'%(tag,(ch-s)[1]*100,(ch-q['pit'])[1]*100,(ch-t)[1]*100,np.linalg.norm(ch-q['pit'])*100,np.linalg.norm(q['tipL']-q['tipR'])*100,(ch-q['tipL'])[1]*100,(ch-q['tipR'])[1]*100))
row('bind',None)
for c in ('Idle_Stand','Stand_and_Chat','Casual_Walk','Running','Hand_on_Hip'):
    a=[q for q in g['animations'] if q['name']==c]
    if not a:continue
    T=max(acc(s['input'])[-1,0] for s in a[0]['samplers'])
    for t in np.linspace(0,T,9)[:-1][::(4 if c!='Running' else 1)]:row(c+' %.2f'%t,pose(c,t))
print('lean, degrees forward from rest: hips spine2 neck head')
M0=world({},{});ix={k:nm.index('mixamorig:'+k) for k in('Hips','Spine2','Neck','Head')}
for c in ('Casual_Walk','Running'):
    a=[q for q in g['animations'] if q['name']==c][0];T=max(acc(s['input'])[-1,0] for s in a['samplers'])
    for t in np.linspace(0,T,5)[:-1]:
        M=pose(c,t);o=[]
        for k in ix:
            D=M[ix[k]][:3,:3]@np.linalg.inv(BP[ix[k]]) if 0 else M[ix[k]][:3,:3]@np.linalg.inv(np.linalg.inv(IB[S['joints'].index(ix[k])])[:3,:3]);u=D@np.array([0,1.,0]);o.append(np.degrees(np.arctan2(u[2],u[1])).round(1))
        print(c,round(t,2),o)
