# light.py IN.glb OUT.glb : her cheeks take the light as cheeks do. Where a lock of her hair goes into the skin (before the ears), the two were one net to the generator, and the corners they share look the way the
# lock does, some of them backwards: in flat paint nothing is seen of it, but in the game's stepped light there was a pale blot with hard edges before each ear. Corners of skin that look another way than the skin
# round them get a double for the skin alone, which looks as the skin does. No corner moves, no triangle comes or goes, nothing is painted; everything else is as it was.
import sys,struct,json
import numpy as np
from look import Model
ROUND=5.;FAR=np.cos(np.radians(38));KIN=np.cos(np.radians(50))
def mend(h,box=((-82,82),(1392,1530),(2,130))):
    P,N,F,U,T=h['P']*1000,h['N'],h['F'],h['U'],h['T'];f=P[F];g=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);two=np.linalg.norm(g,axis=1);g=g/np.maximum(two,1e-12)[:,None];c=f.mean(1);n=T.shape[0]
    def paint(w):q=(U[F]*np.array(w)[None,:,None]).sum(1)*n;return T[q[:,1].astype(int).clip(0,n-1),q[:,0].astype(int).clip(0,n-1)].astype(int)
    flesh=np.all([(k[:,2]>190)&(k[:,2]-k[:,0]>16)&(k[:,1]-k[:,0]>-6) for k in map(paint,((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)))],0)
    inside=np.all([(c[:,k]>box[k][0])&(c[:,k]<box[k][1]) for k in range(3)],0)
    key=np.unique(np.round(P/.02).astype(int),axis=0,return_inverse=True)[1].ravel();at=[[] for _ in range(key.max()+1)]
    ang=np.zeros((len(F),3))
    for a in range(3):u=f[:,(a+1)%3]-f[:,a];v=f[:,(a+2)%3]-f[:,a];ang[:,a]=np.arccos(np.clip((u*v).sum(1)/(np.linalg.norm(u,axis=1)*np.linalg.norm(v,axis=1)+1e-12),-1,1))
    for t in np.flatnonzero(flesh&(two>1e-6)):
        for a in range(3):at[key[F[t,a]]].append((t,a))
    new=[];F2=F.copy();made={};turn={}   # turn: corners that are the skin's alone, in their place
    # a triangle of skin whose own way is that of the skin round it, with a corner that looks elsewhere
    for t in np.flatnonzero(flesh&inside&(two>1e-6)):
        for a in range(3):
            v=F[t,a];l=np.linalg.norm(N[v])
            if N[v]@g[t]/max(l,1e-9)>FAR:continue
            s=np.zeros(3)
            for t2,a2 in at[key[v]]:
                if g[t2]@g[t]>KIN:s+=g[t2]*ang[t2,a2]
            s/=np.linalg.norm(s)+1e-12
            if s@N[v]/max(l,1e-9)>.94:continue
            k=(v,)+tuple(np.round(s*12).astype(int))
            if k not in made:made[k]=len(P)+len(new);new.append((v,s))
            F2[t,a]=made[k]
    # ----- on the cheeks themselves not even that is enough: the skin is a little dented where the lock goes in, and the step of the light drew the edges of the dent. There the direction comes from the sound skin all
    # round it (what lies between, evenly), as if the lock had never been.
    ALL=np.concatenate([P,P[[v for v,_ in new]]]) if new else P;M=np.concatenate([N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None],np.array([q for _,q in new])]) if new else N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None];K=np.concatenate([key,key[[v for v,_ in new]]]) if new else key
    n2=K.max()+1;pos=np.zeros((n2,3));pos[K]=ALL;sk=np.unique(F2[flesh]);S=np.zeros((n2,3));np.add.at(S,K[sk],M[sk]);l=np.linalg.norm(S,axis=1);S/=np.maximum(l,1e-9)[:,None];X,Y,Z=np.abs(pos[:,0]),pos[:,1],pos[:,2];cheek=(X>50)&(X<80)&(Y>1410)&(Y<1468)&(Z>10)&(Z<66)
    hurt=np.zeros(n2,bool);hurt[K[[v for v,_ in new]]]=True;hurt&=cheek&(l>1e-6);near=np.zeros(n2,bool)
    for k in np.flatnonzero(hurt):near|=np.linalg.norm(pos-pos[k],axis=1)<ROUND
    ask=near&cheek&(l>1e-6);R=S.copy();e=np.unique(np.sort(K[np.concatenate([F2[flesh][:,[0,1]],F2[flesh][:,[1,2]],F2[flesh][:,[2,0]]])],1),axis=0);e=e[(e[:,0]!=e[:,1])&(ask[e[:,0]]|ask[e[:,1]])];pull=(1/np.maximum(np.linalg.norm(pos[e[:,0]]-pos[e[:,1]],axis=1),.3))[:,None]
    for _ in range(400):
        Q=np.zeros_like(R);np.add.at(Q,e[:,0],R[e[:,1]]*pull);np.add.at(Q,e[:,1],R[e[:,0]]*pull);q=np.linalg.norm(Q,axis=1);t=ask&(q>1e-9);R[t]=Q[t]/q[t][:,None]
    w=ask.astype(float)
    # a corner that hair or cloth has a part in keeps its own direction for them: skin gets a double
    other=np.zeros(len(ALL),bool);other[F2[~flesh]]=True;twin={};evened=0
    for v in sk:
        k=K[v]
        if w[k]<=0 or M[v]@R[k]>.9998:continue
        evened+=1
        if other[v]:twin[v]=len(P)+len(new);new.append((v if v<len(P) else new[v-len(P)][0],R[k]))
        elif v>=len(P):new[v-len(P)]=(new[v-len(P)][0],R[k])
        else:turn[v]=R[k]
    if twin:
        t=np.flatnonzero(flesh)
        for i in t:
            for a in range(3):F2[i,a]=twin.get(F2[i,a],F2[i,a])
    print('light.py:',hurt.sum(),'places of her cheeks were hurt,',evened,'corners there look as the skin round them does')
    return new,F2,turn
def write(src,to,name,new,F2,turn={}):
    b=open(src,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=bytearray(b[28+n:28+n+g['buffers'][0]['byteLength']]);p=next(p for p in g['meshes'][0]['primitives'] if name in g['materials'][p['material']]['name']);KIND={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'};WIDE={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};old=np.array([v for v,_ in new],int)
    def put(i,d):
        a=g['accessors'][i];B.extend(b'\0'*(-len(B)%4));v=dict(g['bufferViews'][a['bufferView']]);v.pop('byteStride',None);v.update(byteOffset=len(B),byteLength=d.nbytes);g['bufferViews'].append(v);a.update(bufferView=len(g['bufferViews'])-1,byteOffset=0,count=len(d));B.extend(d.tobytes())
    def get(i):a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];k=WIDE[a['type']];return np.frombuffer(bytes(B),KIND[a['componentType']],a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    for kind,i in p['attributes'].items():
        d=get(i).copy();more=d[old].copy()
        if kind=='NORMAL':
            more=np.array([s for _,s in new],d.dtype)
            for v,s in turn.items():d[v]=s
        put(i,np.concatenate([d,more]))
    d=get(p['indices']);put(p['indices'],F2.reshape(-1,1).astype(d.dtype));g['buffers'][0]['byteLength']=len(B);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);B.extend(b'\0'*(-len(B)%4));open(to,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+bytes(B))
if __name__=='__main__':
    m=Model(sys.argv[1]);new,F2,turn=mend(m.head);write(sys.argv[1],sys.argv[2],'head',new,F2,turn);a=Model(sys.argv[2]).head;assert np.array_equal(a['P'][a['F']],m.head['P'][m.head['F']]) and np.array_equal(a['U'][a['F']],m.head['U'][m.head['F']]);print('light.py:',len(new),'corners of her skin have a double that looks as the skin does; triangles that use one:',(F2!=m.head['F']).any(1).sum())
