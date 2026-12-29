# build.py out.glb : the courier bird gets wings it can spread and a tail of its own. Until 2026-12-29 its two wing joints moved its whole back and tore the tail in two.
import sys,copy
from g import *
from scipy.spatial import cKDTree
A=p['attributes'];N=acc(A['NORMAL']).copy();UV=acc(A['TEXCOORD_0']).copy()
nm=list(names);RI,LI=nm.index('wing.R'),nm.index('wing.L')
wt=w.copy();wing=wt[:,RI]+wt[:,LI];wt[:,[RI,LI]]=0
free=wing<.02;tr=cKDTree(np.c_[V[free][:,0]*.35,V[free][:,1],V[free][:,2]*.12]);d,ix=tr.query(np.c_[V[:,0]*.35,V[:,1],V[:,2]*.12],k=14)
g_=1/(d+2e-3);g_/=g_.sum(1,keepdims=True);fill=(wt[free][ix]*g_[:,:,None]).sum(1)
for q in ('thigh.R','shin.R','paw.R','thigh.L','shin.L','paw.L','head','neck'):fill[:,nm.index(q)]=0
fill/=fill.sum(1,keepdims=True)+1e-9;wt+=fill*wing[:,None]
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
tail=ss(-V[:,2],.036,.062)*(V[:,1]<.125)*(np.abs(V[:,0])<.034)
# the folded wings, painted on its sides: drawn in under a plain flank while the real ones are out
from PIL import Image
TX=np.asarray(Image.open('bird.png').convert('RGB')).astype(float);cen=UV[I].mean(1);col=TX[np.clip((cen[:,1]*2048).astype(int),0,2047),np.clip((cen[:,0]*2048).astype(int),0,2047)]
tc=V[I].mean(1);blue=(col[:,2]>col[:,0]+4)&(tc[:,1]<.165)&(tc[:,1]>.05)&(tc[:,2]>-.052)&(tc[:,2]<.09)&(np.abs(tc[:,0])>.030)
dB=cKDTree(tc[blue]).query(V)[0];zoneV=(dB<.020)&(V[:,1]>.048)&(V[:,1]<.172)&(np.abs(V[:,0])>.018);foldw=(1-ss(dB,.011,.0195))*zoneV*(1-tail)
print('blue',blue.sum(),'zone',zoneV.sum())
nm+=['tail_1','fold.R','fold.L'];wt=np.c_[wt*(1-tail[:,None])*(1-foldw[:,None]),tail*(1-foldw),foldw*(V[:,0]<0),foldw*(V[:,0]>=0)]
nm.append('flank');wt=np.c_[wt,np.zeros(len(V))]
nm+=['hand.R','hand.L'];wt=np.c_[wt,np.zeros((len(V),2))]
piv={'wing.L':(.050,.146,.030),'tail_1':(0,.092,-.040),'fold.L':(.018,.116,.030),'flank':(0,.112,.030)};HAND=(.056,.004,.010)
# ---- paint: places in its own picture (of 1400) ----
u=lambda x,y:np.array([x/1400,y/1400])
BLUE=(u(625,900),u(715,962));DEEP=u(1272,1215);BROWN=(u(705,350),u(790,392));RIM=u(735,175);BELLY=(u(300,290),u(365,345))
# a feather's paint goes from a dark rim to its own colour inside one patch (px of 2048): rim, inner from, inner to, top, height
FE={'blue':(631.5,647,672,1906,36),'brown':(343,315,333,1602,26),'belly':(741,711,730,499,26)}
P2,N2,U2,W2,F2=[],[],[],[],[]
def feather(root,ang,length,width,paint,lift=0.,hand=0.,cup=.10,rim=RIM,rings=5,thick=.0016):
    """root: from the shoulder; ang: 0 straight out, 90 straight back; lies in the plane of the wing, tip a little down."""
    a=np.radians(ang);dr=np.array([np.cos(a),0,-np.sin(a)]);sd=np.array([np.sin(a),0,np.cos(a)]);base=len(P2)
    ts=np.array([0,.4,.80,.95,1]) if rings==5 else np.array([0,.75,1]);prof=lambda t:np.interp(t,[0,.12,.45,.78,.92,1],[.55,.74,1,1,.80,.34])
    for t in ts:
        hw=width*.5*prof(t);c=np.array(root)+dr*length*t+np.array([0,lift-cup*length*t*t,0])
        rw=min(.0030,hw*.45)
        for s,y,k in ((-hw,-.0004,1),(0,thick,0),(hw,-.0004,1),(0,-thick*.7,0)):
            P2.append(c+sd*s+np.array([0,y,0]));q_=FE[paint];U2.append(np.array([q_[0] if k else q_[1]+(q_[2]-q_[1])*.6,q_[3]+q_[4]*(.04+.92*t)])/2048);W2.append(hand)
    for r in range(rings-1):
        for k in range(4):
            a0,b0=base+r*4+k,base+r*4+(k+1)%4;F2.append((a0,b0,a0+4));F2.append((b0,b0+4,a0+4))
    for r,flip in((0,0),(rings-1,1)):
        o=base+r*4
        for k in range(1,3):F2.append((o,o+k+1,o+k) if not flip else (o,o+k,o+k+1))
hx,hy,hz=HAND
# flight feathers: seven of the hand, five of the arm
for i in range(7):
    t=i/6;feather((hx+.004+.020*(1-t),.0010*i,hz-.004-.012*t),12+66*t,.098-.022*t,.0265,'blue',lift=-.0008*i,hand=1)
for i in range(5):
    t=i/4;feather((hx-.006-.046*t,-.0006*i-.004,hz*(1-t)-.012),84+8*t,.070-.004*t,.0250,'blue',lift=-.0008*(7+i)*.6,hand=.55*max(0,1-2.2*t),cup=.16)
# what covers their roots, above and below: brown, shorter
for up in(1,-1):
    PT='brown' if up>0 else 'belly'
    for i in range(4):
        t=i/3;feather((hx+.002+.014*(1-t),up*.0035,hz-.001-.008*t),20+58*t,.047-.010*t,.0240,PT,lift=up*.0012,hand=1,cup=.06,rings=3)
    for i in range(4):
        t=i/3;feather((hx-.008-.040*t,up*.0040-.002,hz*(1-t)-.006),86+4*t,.038,.0215,PT,lift=up*.0012,hand=.5*max(0,1-2*t),cup=.10,rings=3)
# the arm along the front: a tapered roll from the shoulder over the wrist to the end of the hand
S=5;path=[((-.014,-.003,-.004),.0135,0),((.012,.001,.001),.0125,0),((hx-.012,.003,hz-.002),.0098,.25),((hx+.004,.003,hz),.0088,.75),((hx+.020,.0015,hz-.003),.0062,1),((hx+.034,-.0005,hz-.010),.0022,1)]
b0=len(P2)
for c,r,h in path:
    for k in range(S):
        q=2*np.pi*k/S;P2.append(np.array(c)+np.array([0,np.cos(q)*r*.72,np.sin(q)*r]));U2.append(BROWN[0]+(BROWN[1]-BROWN[0])*np.array([.1+.8*(c[0]+.014)/.10,.5+.4*np.cos(q)]));W2.append(h)
for r in range(len(path)-1):
    for k in range(S):
        a0,a1=b0+r*S+k,b0+r*S+(k+1)%S;F2.append((a0,a0+S,a1));F2.append((a1,a0+S,a1+S))
P2,U2,W2,F2=np.array(P2),np.array(U2),np.array(W2),np.array(F2);K=float(sys.argv[2]) if len(sys.argv)>2 else 1.
P2=P2*K
def normals(P,F):
    n=np.zeros_like(P);f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3):np.add.at(n,F[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
# faces outward: each closed piece has positive volume
def orient(P,F):
    lab=np.arange(len(P));
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    e=np.r_[F[:,:2],F[:,1:]];_,lab=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(P),)*2),directed=False)
    F=F.copy()
    for l in np.unique(lab):
        m=lab[F[:,0]]==l;t=P[F[m]];c=t.mean((0,1));t=t-c
        if np.einsum('ij,ij->i',t[:,0],np.cross(t[:,1],t[:,2])).sum()<0:F[m]=F[m][:,::-1]
    return F
F2=orient(P2,F2)
allV,allN,allU,allW,allI=[V],[N],[UV],[wt],[I]
for side,x in(('L',1),('R',-1)):
    P=P2*np.array([x,1,1]);F=F2 if x>0 else F2[:,::-1];s0=np.array(piv['wing.L'])*np.array([x,1,1]);ww=np.zeros((len(P),len(nm)));ww[:,nm.index('wing.'+side)]=1-W2;ww[:,nm.index('hand.'+side)]=W2
    allI.append(F+sum(map(len,allV)));allV.append(P+s0);allN.append(normals(P,F));allU.append(U2);allW.append(ww)
V3,N3,U3,W3,I3=[np.concatenate(q) for q in(allV,allN,allU,allW,allI)]
# the flank: what is under the folded wing, the same body there without its feathers, brown above and the belly's own colour below
C0=np.array(piv['flank']);from scipy.interpolate import RBFInterpolator
near=(dB>.013)&(V[:,1]>.046)&(V[:,1]<.168)&(tail<.02);dv=V[near]-C0;ln=np.linalg.norm(dv,axis=1);un=dv/ln[:,None]
_,pick=np.unique(np.round(un/.10),axis=0,return_index=True);RB=RBFInterpolator(un[pick],ln[pick],smoothing=2e-2,neighbors=60)
bv=np.unique(I[blue]);P,Uq,F=[],[],[]
for sg in(1,-1):
    T0=cKDTree(((V[bv]-C0)/np.linalg.norm(V[bv]-C0,axis=1)[:,None])[V[bv][:,0]*sg>0]);na,ne=13,10
    az=np.radians(np.linspace(28,176,na));el=np.radians(np.linspace(-58,56,ne));D=np.array([[[sg*np.sin(A_)*np.cos(E_),np.sin(E_),np.cos(A_)*np.cos(E_)] for A_ in az] for E_ in el]);R_=RB(D.reshape(-1,3)).reshape(ne,na);q_=T0.query(D.reshape(-1,3))[0].reshape(ne,na)
    G_=C0+D*(R_*(1.004-.05*ss(q_,.16,.30)))[...,None]
    for paint in('brown','belly'):
        ids={}
        for r in range(ne-1):
            for c_ in range(na-1):
                cs=[(r,c_),(r,c_+1),(r+1,c_+1),(r+1,c_)]
                if min(q_[k] for k in cs)>.30:continue
                m=np.mean([G_[k] for k in cs],0);isb=False
                if isb!=(paint=='brown'):continue
                fe=FE[paint];z=[]
                for k in cs:
                    if k not in ids:ids[k]=len(P);P.append(G_[k]);Uq.append([(1290+125*k[1]/(na-1))/2048,(1150-95*k[0]/(ne-1))/2048])
                    z.append(ids[k])
                F+= [(z[0],z[1],z[2]),(z[0],z[2],z[3])] if sg<0 else [(z[0],z[2],z[1]),(z[0],z[3],z[2])]
P,Uq,F=np.array(P),np.array(Uq),np.array(F)
fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);out_=((P[F].mean(1)-C0)*fn).sum(1)<0;F[out_]=F[out_][:,::-1];print('flank',len(F));ww=np.zeros((len(P),len(nm)));ww[:,nm.index('flank')]=1
I3=np.r_[I3,F+len(V3)];V3=np.r_[V3,P];N3=np.r_[N3,normals(P,F)];U3=np.r_[U3,np.array(Uq)];W3=np.r_[W3,ww]
top=np.argsort(-W3,1)[:,:4];tw=np.take_along_axis(W3,top,1);tw[tw<.004]=0;tw/=tw.sum(1,keepdims=True);top=np.where(tw>0,top,0)
# ---- joints ----
g=copy.deepcopy(j);jt=g['skins'][0]['joints'];ND=g['nodes'];byname={ND[i]['name']:i for i in jt}
def world(i):
    for q,nd in enumerate(ND):
        if i in nd.get('children',[]):return world(q)+np.array(ND[i].get('translation',[0,0,0]))
    return np.array(ND[i].get('translation',[0,0,0]),float)
TINY=.001;at={k:world(v) for k,v in byname.items()}
for side,x in(('L',1),('R',-1)):
    m=np.array([x,1,1]);at['wing.'+side]=np.array(piv['wing.L'])*m;at['hand.'+side]=at['wing.'+side]+np.array(HAND)*K*m
    ND[byname['wing.'+side]].update(translation=(at['wing.'+side]-at['spine']).tolist(),scale=[TINY]*3)
at['tail_1']=np.array(piv['tail_1']);at['flank']=C0;at['fold.L']=np.array(piv['fold.L']);at['fold.R']=at['fold.L']*np.array([-1,1,1])
for nme,par,t in(('tail_1','pelvis',at['tail_1']-at['pelvis']),('fold.R','spine',at['fold.R']-at['spine']),('fold.L','spine',at['fold.L']-at['spine']),('flank','spine',at['flank']-at['spine']),('hand.R','wing.R',np.array(HAND)*K*np.array([-1,1,1])),('hand.L','wing.L',np.array(HAND)*K)):
    ND.append({'name':nme,'translation':t.tolist(),**({'scale':[.86]*3} if nme=='flank' else {})});byname[nme]=len(ND)-1;ND[byname[par]].setdefault('children',[]).append(len(ND)-1);jt.append(len(ND)-1)
assert [ND[i]['name'] for i in jt]==nm
for a in g['animations']:
    n0=len(a['channels']);a['channels']=[c for c in a['channels'] if not ND[c['target']['node']]['name'].startswith('wing')];print(a['name'],n0,'->',len(a['channels']))
ibm=[]
for q in nm:
    m=np.eye(4);m[:3,3]=-at[q];ibm.append(m.T.reshape(-1))
# ---- write: the buffer views in use, then the new ones ----
out=bytearray();views=[]
def view(data,target=None):
    while len(out)%4:out.append(0)
    v={'buffer':0,'byteOffset':len(out),'byteLength':len(data)};
    if target:v['target']=target
    out.extend(data);views.append(v);return len(views)-1
def accessor(arr,ct,ty,target=None,mm=False):
    a={'bufferView':view(arr.tobytes(),target),'componentType':ct,'count':len(arr),'type':ty}
    if mm:a.update(min=arr.min(0).tolist() if arr.ndim>1 else [float(arr.min())],max=arr.max(0).tolist() if arr.ndim>1 else [float(arr.max())])
    return a
AC=[];add=lambda a:(AC.append(a),len(AC)-1)[1]
f=lambda x:x.astype('<f4')
g['meshes'][0]['primitives'][0]['attributes']={'POSITION':add(accessor(f(V3),5126,'VEC3',34962,True)),'NORMAL':add(accessor(f(N3),5126,'VEC3',34962)),'TEXCOORD_0':add(accessor(f(U3),5126,'VEC2',34962)),'JOINTS_0':add(accessor(top.astype('u1'),5121,'VEC4',34962)),'WEIGHTS_0':add(accessor(f(tw),5126,'VEC4',34962))}
g['meshes'][0]['primitives'][0]['indices']=add(accessor(I3.astype('<u2').reshape(-1),5123,'SCALAR',34963))
g['skins'][0]['inverseBindMatrices']=add(accessor(f(np.array(ibm)),5126,'MAT4'))
old={}
for a in g['animations']:
    used=sorted({c['sampler'] for c in a['channels']});a['samplers']=[a['samplers'][k] for k in used]
    for c in a['channels']:c['sampler']=used.index(c['sampler'])
    for s in a['samplers']:
        for k in('input','output'):
            i=s[k]
            if i not in old:
                x=acc(i);ty=j['accessors'][i]['type'];old[i]=add(accessor(x.reshape(-1) if ty=='SCALAR' else x,5126,ty,None,k=='input'))
            s[k]=old[i]
im=g['images'][0];ov=j['bufferViews'][im['bufferView']];im['bufferView']=view(bin_[ov.get('byteOffset',0):ov.get('byteOffset',0)+ov['byteLength']])
g['accessors']=AC;g['bufferViews']=views;g['buffers']=[{'byteLength':len(out)}]
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
while len(out)%4:out.append(0)
open(sys.argv[1],'wb').write(b'glTF'+struct.pack('<III',2,28+len(js)+len(out),len(js))+b'JSON'+js+struct.pack('<I',len(out))+b'BIN\0'+out)
print('triangles',len(I),'->',len(I3),'verts',len(V3),'wing',len(F2),'file','->',28+len(js)+len(out),'span',P2[:,0].max()+piv['wing.L'][0],'uint16 ok',len(V3)<65536)
np.savez('new.npz',V=V3,I=I3,J=top,W=tw,U=U3,names=nm,at=np.array([at[q] for q in nm]))
