# glbout.py e|j out.glb [tex prefix] : the new body on the old bones and clips
import sys;sys.path.insert(0,'/home/claude/work/rig')
import pickle,json,struct,numpy as np
from g import *
who,out=sys.argv[1:3];pre=sys.argv[3] if len(sys.argv)>3 else who+'-raw';nmm={'e':'elena','j':'joachim'}[who]
r=Rig(f'/home/claude/work/models-v2/src/{nmm}-old.glb');D=pickle.load(open(who+'-rig.pkl','rb'));S=pickle.load(open(who+'-mesh.pkl','rb'));j=r.g.j;US=D.get('unit',1.0)
for a in j['animations']:a['channels']=[c for c in a['channels'] if c['target']['path']=='rotation' or c['target']['path']=='translation' and c['target']['node']==r.joints[r.ix['Hips']]]
keep=set()
for a in j['animations']:
    for s in a['samplers']:keep|={s['input'],s['output']}
if who=='e':
    # the cape's four shoulder joints
    import capew
    S['body']['W']=capew.weights(S['body']['rest'],S['body']['part'],S['body']['W'],D['name']);S['head']['W']=np.c_[S['head']['W'],np.zeros((len(S['head']['W']),4))];BB_=list(D['BB']);up_=BB_[D['name'].index('cloth_cape')]
    for n_,pa_,at_ in capew.JOINTS:M_=up_.copy();M_[:3,3]=BB_[D['name'].index(at_)][:3,3];BB_.append(M_);D['CL']=list(D['CL'])+[(n_,pa_,None)]
    D['BB']=np.array(BB_);D['name']=list(D['name'])+[j_[0] for j_ in capew.JOINTS]
bin=bytearray();bv=[];ac=[];mp={}
def raw(b):
    while len(bin)%4:bin.append(0)
    bv.append({'buffer':0,'byteOffset':len(bin),'byteLength':len(b)});bin.extend(b);return len(bv)-1
def add(a,ct,ty,**k):
    ac.append(dict(bufferView=raw(a.tobytes()),componentType=ct,count=len(a),type=ty,**k));return len(ac)-1
for i in sorted(keep):
    o=j['accessors'][i];v=j['bufferViews'][o['bufferView']];b=r.g.b;z=np.dtype(T[o['componentType']]).itemsize*C[o['type']];s=v.get('byteStride') or z;q=v.get('byteOffset',0)+o.get('byteOffset',0)
    data=b''.join(b[q+k*s:q+k*s+z] for k in range(o['count']));n={k:x for k,x in o.items() if k not in('bufferView','byteOffset')};n['bufferView']=raw(data);ac.append(n);mp[i]=len(ac)-1
for a in j['animations']:
    for s in a['samplers']:s['input']=mp[s['input']];s['output']=mp[s['output']]
# the face takes light like one smooth form, not like its small bumps
from scipy.spatial import cKDTree
hd=S['head'];pt_=np.rint(hd['part']).astype(int)
if (pt_==7).any():fs=pt_==7
else:
    sk=np.load(who+'h-skin.npy');d_,i_=cKDTree(D['Q'][D['off'][0]:D['off'][0]+len(sk)]).query(hd['P'],k=3);fs=(sk[i_].mean(1)>.6)&(d_[:,0]<.01)
cf=dict(e=np.array([0,1.475,-.01]),j=np.array([.004,1.53,.0]))[who];q_=(hd['P']-cf)*[1,.75,1];q_/=np.linalg.norm(q_,axis=1,keepdims=True);w_=(fs&(hd['P'][:,1]>dict(e=1.395,j=1.455)[who])).astype(float)[:,None];n_=hd['N']*(1-w_)+q_*w_;hd['N']=n_/np.linalg.norm(n_,axis=1,keepdims=True);print('face normals',int(w_.sum()))
prims=[];mats=[];imgs=[];tex=[]
for k,nm in enumerate(('head','body')):
    q=S[nm];P=q['P']/US;Wt=q['W'];o=np.argsort(-Wt,1)[:,:4];V=np.take_along_axis(Wt,o,1);V[V<.004]=0;V/=V.sum(1,keepdims=True)
    prims.append({'attributes':{'POSITION':add(P.astype('f4'),5126,'VEC3',min=P.astype('f4').min(0).tolist(),max=P.astype('f4').max(0).tolist()),'NORMAL':add(q['N'].astype('f4'),5126,'VEC3'),'TEXCOORD_0':add(q['uv'].astype('f4'),5126,'VEC2'),
        'JOINTS_0':add(o.astype('u1'),5121,'VEC4'),'WEIGHTS_0':add(V.astype('f4'),5126,'VEC4')},'indices':add(q['i'].astype('u4').ravel(),5125,'SCALAR'),'material':k})
    imgs.append({'mimeType':'image/png','bufferView':raw(open(f'{pre}-{nm}.png','rb').read())});tex.append({'source':k,'sampler':0});mats.append({'name':f'{nmm}-'+nm,'doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':1,'baseColorTexture':{'index':k}}})
BB=D['BB'];nold=len(r.joints)
for c,(n,par,_) in enumerate(D['CL']):
    i=nold+c;pi=D['name'].index(par);L=np.linalg.inv(BB[pi])@BB[i];R3=L[:3,:3];sc=np.linalg.norm(R3,axis=0);R3=R3/sc;t=np.trace(R3)
    # quaternion
    K=np.array([[R3[0,0]-R3[1,1]-R3[2,2],0,0,0],[R3[0,1]+R3[1,0],R3[1,1]-R3[0,0]-R3[2,2],0,0],[R3[0,2]+R3[2,0],R3[1,2]+R3[2,1],R3[2,2]-R3[0,0]-R3[1,1],0],[R3[2,1]-R3[1,2],R3[0,2]-R3[2,0],R3[1,0]-R3[0,1],t]])/3;w_,v_=np.linalg.eigh(K);qn=v_[:,-1]
    j['nodes'].append({'name':n,'translation':L[:3,3].tolist(),'rotation':qn.tolist(),'scale':sc.tolist()});ni=len(j['nodes'])-1;pn=j['skins'][0]['joints'][pi];j['nodes'][pn].setdefault('children',[]).append(ni);j['skins'][0]['joints'].append(ni)
j['skins'][0]['inverseBindMatrices']=add(np.array([np.linalg.inv(b).T for b in BB]).astype('f4'),5126,'MAT4')
# the bones' own lengths follow the new joints
for i in range(nold):
    nd=r.joints[i];pa=r.par[nd]
    if pa in r.joints:
        t=(np.linalg.inv(BB[r.joints.index(pa)])@np.r_[BB[i][:3,3],1])[:3]
        if np.abs(t-r.loc[nd][0]).max()>1e-7:j['nodes'][nd]['translation']=[float(a) for a in t]
# ---- the standing clip: as the painting stands (user 2026-12-22), with a little of the old breath left
def rot2q(R3):
    t=np.trace(R3);K=np.array([[R3[0,0]-R3[1,1]-R3[2,2],0,0,0],[R3[0,1]+R3[1,0],R3[1,1]-R3[0,0]-R3[2,2],0,0],[R3[0,2]+R3[2,0],R3[1,2]+R3[2,1],R3[2,2]-R3[0,0]-R3[1,1],0],[R3[2,1]-R3[1,2],R3[0,2]-R3[2,0],R3[1,0]-R3[0,1],t]])/3;return np.linalg.eigh(K)[1][:,-1]
nr=lambda M_:M_[:3,:3]/np.linalg.norm(M_[:3,:3],axis=0)
restq={};
for i in range(nold):
    nd=r.joints[i];pa=r.par[nd];Rp=nr(BB[r.joints.index(pa)]) if pa in r.joints else np.eye(3);restq[nd]=rot2q(Rp.T@nr(BB[i]))
legs=('UpLeg','Leg','Foot','ToeBase','Toe_End','Hips')
def calm(clip,k_all,k_leg):
    a=[q for q in j['animations'] if q['name']==clip]
    if not a:return
    a=a[0];hp=r.joints[r.ix['Hips']]
    for c in a['channels']:
        nd=c['target']['node']
        if nd not in restq:continue
        n=r.name[r.joints.index(nd)];k=k_leg if any(n.endswith(l) for l in legs) else k_all
        if 'Hand' in n and n not in('LeftHand','RightHand') or n.startswith('Bone'):k=.9
        if n in('Neck','Head') and clip!='Stand_and_Chat':k=.90
        src=r.clips[clip].get((nd,c['target']['path']))
        if src is None:continue
        ti,o=src;o=o.copy()
        if c['target']['path']=='rotation':
            # the painting's pose, and round it what the clip itself moves (its breath), by a share
            q=restq[nd];mul=lambda a,b_:np.array([a[3]*b_[0]+a[0]*b_[3]+a[1]*b_[2]-a[2]*b_[1],a[3]*b_[1]-a[0]*b_[2]+a[1]*b_[3]+a[2]*b_[0],a[3]*b_[2]+a[0]*b_[1]-a[1]*b_[0]+a[2]*b_[3],a[3]*b_[3]-a[0]*b_[0]-a[1]*b_[1]-a[2]*b_[2]])
            u_=o/np.linalg.norm(o,axis=1,keepdims=True);u_*=np.where((u_@u_[0])<0,-1,1)[:,None];me=u_.mean(0);me/=np.linalg.norm(me);
            if k_all==0.:
                w=q if me@q>=0 else -q;th=np.arccos(np.clip(me@w,-1,1));q=me if th<1e-5 else (np.sin((1-k)*th)*me+np.sin(k*th)*w)/np.sin(th);sh_=1.
            else:sh_=.55 if any(n.endswith(l) for l in legs) else .3 if n in('Neck','Head') else .55 if n.startswith('Spine') else .7
            for t in range(len(o)):
                dq=mul(np.array([-me[0],-me[1],-me[2],me[3]]),u_[t]);dq=dq if dq[3]>0 else -dq;an=np.arccos(np.clip(dq[3],-1,1))
                if an>1e-6:dq=np.r_[dq[:3]/np.sin(an)*np.sin(an*sh_),np.cos(an*sh_)]
                v=mul(q,dq);o[t]=v/np.linalg.norm(v)
            acc=add(o.astype('f4'),5126,'VEC4')
        else:
            tr=BB[r.joints.index(nd)][:3,3];o=(o-o.mean(0))*.6+tr if k_all else o*(1-k)+tr*k;acc=add(o.astype('f4'),5126,'VEC3')
        a['samplers'].append(dict(a['samplers'][c['sampler']],output=acc));c['sampler']=len(a['samplers'])-1
    print('calm',clip,k_all,k_leg)
if who=='e':calm('Idle_Stand',.72,.90);calm('Stand_and_Chat',0.,.80)
else:calm('Listening_Gesture',.72,.90);calm('Stand_and_Chat',0.,.80)
j['meshes']=[{'name':nmm,'primitives':prims}];j['materials']=mats;j['images']=imgs;j['textures']=tex;j['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}];j['accessors']=ac;j['bufferViews']=bv
while len(bin)%4:bin.append(0)
j['buffers']=[{'byteLength':len(bin)}];j.pop('extensionsUsed',None);j.pop('extensionsRequired',None);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bin))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bin))+b'BIN\0'+bytes(bin));print(out,len(bin))
