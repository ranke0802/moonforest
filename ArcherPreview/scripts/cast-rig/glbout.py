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
    S['body']['W']=capew.weights(S['body']['rest'],S['body']['part'],S['body']['W'],D['name'],mesh=S['body']);S['head']['W']=np.c_[S['head']['W'],np.zeros((len(S['head']['W']),4))];BB_=list(D['BB']);up_=BB_[D['name'].index('cloth_cape')]
    for n_,pa_,at_ in capew.JOINTS:M_=up_.copy();M_[:3,3]=BB_[D['name'].index(at_)][:3,3];BB_.append(M_);D['CL']=list(D['CL'])+[(n_,pa_,None)]
    D['BB']=np.array(BB_);D['name']=list(D['name'])+[j_[0] for j_ in capew.JOINTS]
if who=='e' and S['body'].get('legs'):
    # the skirt's strips (skirtw.py)
    import skirtw
    J_=skirtw.joints(D['BB'],D['name']);f0=len(D['name']);D['BB']=np.array(list(D['BB'])+[m for _,_,m in J_]);D['CL']=list(D['CL'])+[(n,p,None) for n,p,_ in J_];D['name']=list(D['name'])+[n for n,_,_ in J_];z_=lambda W:np.c_[W,np.zeros((len(W),len(J_)))];S['head']['W']=z_(S['head']['W']);S['body']['W']=skirtw.weights(S['body'],z_(S['body']['W']),D['name'],f0)
    # the plait's links and the loose locks (braidw.py)
    import braidw
    J_=braidw.joints(D['name']);f0=len(D['name']);D['BB']=np.array(list(D['BB'])+[m for _,_,m in J_]);D['CL']=list(D['CL'])+[(n,p,None) for n,p,_ in J_];D['name']=list(D['name'])+[n for n,_,_ in J_];S['body']['W']=z_(S['body']['W']);S['head']['W']=braidw.weights(S['head'],z_(S['head']['W']),D['name'],f0)
if who=='e' and S['body'].get('arms'):
    # her sleeves on her arms, and her fingers (sleevew.py)
    import sleevew
    J_=sleevew.joints(D['BB'],D['name']);f0=len(D['name']);D['BB']=np.array(list(D['BB'])+[m for _,_,m in J_]);D['CL']=list(D['CL'])+[(n,p,None) for n,p,_ in J_];D['name']=list(D['name'])+[n for n,_,_ in J_];z_=lambda W:np.c_[W,np.zeros((len(W),len(J_)))];S['head']['W']=z_(S['head']['W']);S['body']['W']=sleevew.weights(S['body'],z_(S['body']['W']),D['BB'],D['name'],f0)
    import sleevefit;sleevefit.fit(S['body'],D['BB'],D['name'])
if who=='j':
    # his leather skirt (tassetw.py)
    import tassetw
    J_=tassetw.joints(S['body'],S['body']['W'],D['name'],US);f0=len(D['name']);D['BB']=np.array(list(D['BB'])+[m for _,_,m in J_]);D['CL']=list(D['CL'])+[(n,p,None) for n,p,_ in J_];D['name']=list(D['name'])+[n for n,_,_ in J_];z_=lambda W:np.c_[W,np.zeros((len(W),len(J_)))];S['head']['W']=z_(S['head']['W']);S['body']['W']=tassetw.weights(S['body'],z_(S['body']['W']),D['name'],f0)
    # his fingertips had been joined hands and hem: a triangle between the two is nothing
    W_=S['body']['W'];h_=sum(W_[:,i] for i,n in enumerate(D['name']) if 'Hand' in n)>.5;l_=(sum(W_[:,i] for i,n in enumerate(D['name']) if n.startswith('cloth_ts') or 'UpLeg' in n or n=='Hips')>.5);I_=S['body']['i'];bad=h_[I_].any(1)&l_[I_].any(1);S['body']['i']=I_[~bad];print('between hand and hem',int(bad.sum()))
if who=='j' or S['body'].get('arms'):
    import trinketw
    trinketw.rig(S['body'],S['head'],D,who,US)
    if who=='e':
        import capelining
        capelining.follow(S['body'],list(D['name']))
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
# the whole face hangs on the head bone, down to the jaw line: half on the neck, the chin stayed behind when the head turned (user 2026-12-23)
_ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));nmx={n:i for i,n in enumerate(D['name'])};JAW=dict(e=([-.02,0,.03,.065,.1],[1.440,1.428,1.405,1.3915,1.3915]),j=([-.02,0,.047,.085,.12],[1.487,1.475,1.4425,1.430,1.430]))[who]
for sh_ in('head','body'):
    q=S[sh_];R_=q['rest'];pj=np.rint(q['part']).astype(int);W_=q['W']
    if sh_=='head':sel=(pj==7) if who=='e' else ((pj==7)|((pj==0)&((W_[:,nmx['Neck']]>.02)|(R_[:,1]<1.50))&(R_[:,2]>-.03)&(np.hypot(R_[:,0],R_[:,2]-.03)<.105)))
    else:sel=np.isin(pj,(4,5)) if who=='e' else np.zeros(len(pj),bool)
    if not sel.any():continue
    yj=np.interp(R_[sel,2],*JAW);dy=R_[sel,1]-yj
    if sh_=='head':h_=_ss(-.030,-.003,dy)
    else:h_=np.where(pj[sel]==5,.55*_ss(1.352,1.408,R_[sel,1]),0.)
    w=W_[sel].copy();old=w[:,nmx['Head']].copy();w[:,nmx['Head']]=0;su=w.sum(1);bare=su<1e-4;w[bare,nmx['Neck']]=1;w/=np.maximum(w.sum(1,keepdims=True),1e-9);w*=(1-h_)[:,None];w[:,nmx['Head']]+=h_
    if sh_=='body':
        # the neck in the collar turns half way; the collar itself a little
        nk=(pj[sel]==5);mv=(w[:,nmx['Spine2']]*np.where(nk,_ss(1.345,1.385,R_[sel,1]),.35*_ss(1.345,1.40,R_[sel,1])));w[:,nmx['Spine2']]-=mv;w[:,nmx['Neck']]+=mv
    W_[sel]=w;q['W']=W_;print('face on the head',sh_,int(sel.sum()),'was',old.mean().round(2),'now',w[:,nmx['Head']].mean().round(2))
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
_mul=lambda a,b_:np.stack([a[...,3]*b_[...,0]+a[...,0]*b_[...,3]+a[...,1]*b_[...,2]-a[...,2]*b_[...,1],a[...,3]*b_[...,1]-a[...,0]*b_[...,2]+a[...,1]*b_[...,3]+a[...,2]*b_[...,0],a[...,3]*b_[...,2]+a[...,0]*b_[...,1]-a[...,1]*b_[...,0]+a[...,2]*b_[...,3],a[...,3]*b_[...,3]-a[...,0]*b_[...,0]-a[...,1]*b_[...,1]-a[...,2]*b_[...,2]],-1)
_inv=lambda q:q*np.array([-1,-1,-1,1.])
def _sl(a,b,k):
    d=(a*b).sum(-1,keepdims=True);b=np.where(d<0,-b,b);d=np.abs(d).clip(0,1);t=np.arccos(d);s_=np.sin(t);o=np.where(s_<1e-5,a+(b-a)*k,(np.sin((1-k)*t)*a+np.sin(k*t)*b)/np.maximum(s_,1e-9));return o/np.linalg.norm(o,axis=-1,keepdims=True)
def _at(ti,o,t):
    k=np.clip(np.searchsorted(ti,t)-1,0,len(ti)-2);f=((t-ti[k])/(ti[k+1]-ti[k]))[:,None];a,b=o[k],o[k+1];b=np.where((a*b).sum(1,keepdims=True)<0,-b,b);q=a+(b-a)*f.clip(0,1);return q/np.linalg.norm(q,axis=1,keepdims=True)
def upright(clip,ks,kh,ka=1.,lim=None,top=None):
    # top: how high the upper arm may go against level (degrees); what is over it the elbow bends, so the hand still goes up and the cape stays on
    # ks: how much of the shoulders' own way is kept; the arms point where they pointed. kh: the same for neck and head
    an=[q for q in j['animations'] if q['name']==clip]
    if not an:return
    an=an[0];src=r.clips[clip];ch={(r.name[r.joints.index(c['target']['node'])],c['target']['path']):c for c in an['channels'] if c['target']['node'] in r.joints}
    def put(n,o):c=ch[(n,'rotation')];an['samplers'].append(dict(an['samplers'][c['sampler']],output=add(o.astype('f4'),5126,'VEC4')));c['sampler']=len(an['samplers'])-1
    for sd in('Left','Right'):
        a_,b_=sd+'Shoulder',sd+'Arm'
        if (a_,'rotation') not in ch or (b_,'rotation') not in ch:continue
        na,nb=r.joints[r.ix[a_]],r.joints[r.ix[b_]];ta,oa=src[(na,'rotation')];tb,ob=src[(nb,'rotation')];rq=np.asarray(restq[na],float);new=_sl(np.tile(rq,(len(oa),1)),oa/np.linalg.norm(oa,axis=1,keepdims=True),ks);put(a_,new)
        oab=_at(ta,oa,tb);nab=_at(ta,new,tb);ob_=_mul(_mul(_inv(nab),oab),ob/np.linalg.norm(ob,axis=1,keepdims=True))
        # she runs with quieter arms: their swing about its own middle is drawn in, so the cape stays on the shoulders
        if ka<1:
            sg=np.sign((ob_*ob_[:1]).sum(1,keepdims=True));sg[sg==0]=1;mq=(ob_*sg).mean(0);mq/=np.linalg.norm(mq);ob_=_sl(np.tile(mq,(len(ob_),1)),ob_*sg,ka)
        # the upper arm in the chest's own upright frame: ahead and back, and out from the side. lim: (most ahead, most back, most out, share kept)
        R0=nr(BB[r.ix['Spine2']]);v_=np.asarray(r.loc[r.joints[r.ix[sd+'ForeArm']]][0],float);v_=v_/np.linalg.norm(v_);sg_=1. if sd=='Left' else -1.
        rot=lambda q,v:v+2*np.cross(q[...,:3],np.cross(q[...,:3],np.broadcast_to(v,q[...,:3].shape))+q[...,3:4]*v)
        ang=lambda d_:(np.arctan2(d_[...,2],np.maximum(.05,-d_[...,1])),np.arcsin(np.clip(d_[...,0]*sg_,-1,1)))
        qs=_mul(nab,ob_);dm=rot(qs,v_)@R0.T;ph,al=ang(dm);p0,a0=ang(rot(_mul(restq[na][None],restq[nb][None]),v_)@R0.T)
        if 'Run' in clip or 'Walk' in clip:print(clip,sd,'swing',np.degrees([ph.min(),ph.max()]).round(),'out',np.degrees([al.min(),al.max()]).round(),'at rest',np.degrees([p0[0],a0[0]]).round())
        if lim:
            fw,bk,ou,sh=np.radians(lim[0]),np.radians(lim[1]),np.radians(lim[2]),lim[3];soft=lambda x,m_:m_*np.tanh(x/m_)
            p2=np.where(ph>0,soft(ph*sh,fw),-soft(-ph*sh,bk));a2=a0+np.where(al>a0,soft((al-a0)*.6,ou),(al-a0)*.6);d2=np.stack([np.sin(a2)*sg_,-np.cos(a2)*np.cos(p2),np.cos(a2)*np.sin(p2)],-1)
            u1,u2=dm/np.linalg.norm(dm,axis=1,keepdims=True)@R0,d2@R0;c_=np.cross(u1,u2);w_=1+(u1*u2).sum(1,keepdims=True);tq=np.c_[c_,w_];tq/=np.linalg.norm(tq,axis=1,keepdims=True);ob_=_mul(_inv(nab),_mul(tq,qs))
            ph,al=ang(rot(_mul(nab,ob_),v_)@R0.T);print('   now swing',np.degrees([ph.min(),ph.max()]).round(),'out',np.degrees([al.min(),al.max()]).round())
        if top is not None:
            qs=_mul(nab,ob_);dm=rot(qs,v_)@R0.T;dm/=np.linalg.norm(dm,axis=1,keepdims=True);el=np.degrees(np.arcsin(np.clip(dm[:,1],-1,1)));t0=top-22.;e2=np.where(el>t0,t0+22*np.tanh((el-t0)/22),el)
            if (el-e2).max()>1.5:
                hz=dm*[1,0,1];hz=hz+np.array([sg_*.25,0,.1])*np.clip((np.abs(el)-55)/25,0,1)[:,None];hz/=np.maximum(np.linalg.norm(hz,axis=1,keepdims=True),1e-6);er=np.radians(e2)[:,None];d2=np.where((el>t0)[:,None],hz*np.cos(er)+np.array([0,1.,0])*np.sin(er),dm)
                u1,u2=dm@R0,d2@R0;c_=np.cross(u1,u2);w_=1+(u1*u2).sum(1,keepdims=True);tq=np.c_[c_,w_];tq/=np.linalg.norm(tq,axis=1,keepdims=True);old_=ob_;ob_=_mul(_inv(nab),_mul(tq,qs));fc=sd+'ForeArm'
                if (fc,'rotation') in ch:
                    nf=r.joints[r.ix[fc]];tf,of=src[(nf,'rotation')];of=of/np.linalg.norm(of,axis=1,keepdims=True);nf_=_mul(_mul(_inv(_at(tb,ob_,tf)),_at(tb,old_,tf)),of);nf_*=np.cumprod(np.r_[1,np.where((nf_[1:]*nf_[:-1]).sum(1)<0,-1,1)])[:,None];put(fc,nf_)
                print('raised arm',clip,sd,'up to',el.max().round(),'->',e2.max().round())
        put(b_,ob_)
    for n_ in('Neck','Head'):
        if (n_,'rotation') in ch:nd=r.joints[r.ix[n_]];ti,o=src[(nd,'rotation')];put(n_,_sl(np.tile(np.asarray(restq[nd],float),(len(o),1)),o/np.linalg.norm(o,axis=1,keepdims=True),kh))
    print('upright',clip,ks,kh)
def carry(clip,kl=1.,hp=0.,kb=1.,lim=None):
    # The neck keeps its length when he or she runs (user 2026-12-23): the chest leans forward by a share kl of the clip's lean, and the face
    # looks hp degrees down instead of being held upright on a leaning chest (that pushes the chin forward and stretches the throat).
    # kb: the share kept of the head's own nodding.
    from scipy.spatial.transform import Rotation as Q
    an=[q for q in j['animations'] if q['name']==clip]
    if not an:return
    an=an[0];ch={(r.name[r.joints.index(c['target']['node'])],c['target']['path']):c for c in an['channels'] if c['target']['node'] in r.joints}
    def rd(i):
        a=ac[i];v=bv[a['bufferView']];ty={5126:'f4',5122:'i2',5120:'i1'}[a['componentType']];x=np.frombuffer(bytes(bin[v['byteOffset']+a.get('byteOffset',0):]),ty,a['count']*4).reshape(-1,4).astype(float);return x/{'f4':1,'i2':32767,'i1':127}[ty]
    ln='Hips Spine Spine1 Spine2 Neck Head'.split();ks={n_:r.clips[clip][(r.joints[r.ix[n_]],'rotation')][0] for n_ in ln if (n_,'rotation') in ch};T=ks['Spine'];L_={}
    for n_ in ln:
        if n_ in ks:L_[n_]=Q.from_quat(_at(ks[n_],rd(an['samplers'][ch[(n_,'rotation')]['sampler']]['output']),T))
        else:L_[n_]=Q.from_quat(np.tile(restq[r.joints[r.ix[n_]]],(len(T),1)))
    def W_():
        w,o={},None
        for n_ in ln:o=L_[n_] if o is None else o*L_[n_];w[n_]=o
        return w
    R_={n_:Q.from_matrix(nr(BB[r.ix[n_]])) for n_ in ln}
    def lean(w,n_):u=(w[n_]*R_[n_].inv()).apply([0,1.,0]);return np.degrees(np.arctan2(u[:,2],u[:,1]))
    def tilt(n_,dg):
        # turn everything from n_ upward about the world's side axis
        w=W_();pa=ln[ln.index(n_)-1];L_[n_]=w[pa].inv()*Q.from_rotvec(np.c_[np.radians(dg),0*dg,0*dg])*w[n_]
    if lim:
        # any other clip: how far the face may be raised against the chest (degrees), measured in the chest's own frame
        w=W_();up=(w['Spine2']*R_['Spine2'].inv());rel=up.inv()*(w['Head']*R_['Head'].inv());u=rel.apply([0,1.,0]);e_=-np.degrees(np.arctan2(u[:,2],u[:,1]))
        if e_.max()<lim*.8:return
        cut=np.where(e_>0,e_-lim*np.tanh(e_/lim),0);ax=up.apply([1.,0,0])
        for n_,k_ in(('Neck',.6),('Head',.4)):
            w=W_();pa=ln[ln.index(n_)-1];L_[n_]=w[pa].inv()*Q.from_rotvec(ax*np.radians(cut*k_)[:,None])*w[n_]
        for n_ in('Neck','Head'):
            if (n_,'rotation') not in ch:continue
            c=ch[(n_,'rotation')];o=L_[n_].as_quat();sg=np.cumprod(np.r_[1,np.where((o[1:]*o[:-1]).sum(1)<0,-1,1)]);o=o*sg[:,None];an['samplers'].append(dict(an['samplers'][c['sampler']],input=an['samplers'][ch[('Spine','rotation')]['sampler']]['input'],output=add(o.astype('f4'),5126,'VEC4')));c['sampler']=len(an['samplers'])-1
        print('throat',clip,'raised up to',e_.max().round(),'->',(e_-cut).max().round());return
    w=W_();l0,h0=lean(w,'Spine2'),lean(w,'Head');tilt('Spine',-(1-kl)*l0*.5);tilt('Spine1',-(1-kl)*l0*.5)
    w=W_();l1,h1=lean(w,'Spine2'),lean(w,'Head');want=hp+kb*(h0-h0.mean());nk=lean(w,'Neck');tilt('Neck',(l1+want)*.5+1-nk);w=W_();tilt('Head',want-lean(w,'Head'));w=W_()
    for n_ in('Spine','Spine1','Neck','Head'):
        c=ch[(n_,'rotation')];o=L_[n_].as_quat();sg=np.cumprod(np.r_[1,np.where((o[1:]*o[:-1]).sum(1)<0,-1,1)]);o=o*sg[:,None];an['samplers'].append(dict(an['samplers'][c['sampler']],input=an['samplers'][ch[('Spine','rotation')]['sampler']]['input'],output=add(o.astype('f4'),5126,'VEC4')));c['sampler']=len(an['samplers'])-1
    print('carry',clip,'chest',l0.round().tolist()[::6],'->',lean(w,'Spine2').round().tolist()[::6],'head',h0.round().tolist()[::6],'->',lean(w,'Head').round().tolist()[::6])
for c_ in list(r.clips):
    if c_ in('Running','Casual_Walk') or 'Run' in c_ or 'Walk' in c_:upright(c_,.15,.62,1.,((30,19,3,.55) if who=='e' else (48,46,12,.9)) if 'Run' in c_ else (26,20,3,.8) if who=='e' else None)
    elif c_ not in('Idle_Stand','Listening_Gesture','Stand_and_Chat'):upright(c_,.45,1.,top=-8. if who=='e' and not c_.startswith(('falling','Prone','Stand_Up')) else None)
def lowkick(clip,frm,top):
    # A long skirt is run in with low heels (user 2026-12-23: from behind her boots came up through the cloth). The knee's bend in the back swing is taken in
    # softly from `frm` degrees on and never goes past `top`; standing on the leg it bends less than that, so the feet keep to the ground.
    an=[q for q in j['animations'] if q['name']==clip]
    if not an:return
    an=an[0];ch={(r.name[r.joints.index(c['target']['node'])],c['target']['path']):c for c in an['channels'] if c['target']['node'] in r.joints};rot=lambda q,v:v+2*np.cross(q[...,:3],np.cross(q[...,:3],np.broadcast_to(v,q[...,:3].shape))+q[...,3:4]*v);u=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
    for sd in('Left','Right'):
        nk,nf=r.joints[r.ix[sd+'Leg']],r.joints[r.ix[sd+'Foot']];ti,o=r.clips[clip][(nk,'rotation')];o=u(np.asarray(o,float));t_=u(np.asarray(r.loc[nk][0],float));f_=u(np.asarray(r.loc[nf][0],float));s_=u(rot(o,f_));fl=np.degrees(np.arccos(np.clip((s_*t_).sum(1),-1,1)));new=np.where(fl>frm,frm+(top-frm)*np.tanh((fl-frm)/(top-frm)),fl)
        ax=np.cross(np.broadcast_to(t_,s_.shape),s_);ax/=np.maximum(np.linalg.norm(ax,axis=1,keepdims=True),1e-9);h=np.radians(new-fl)[:,None]/2;q=_mul(np.c_[ax*np.sin(h),np.cos(h)],o);q*=np.cumprod(np.r_[1,np.where((q[1:]*q[:-1]).sum(1)<0,-1,1)])[:,None]
        c=ch[(sd+'Leg','rotation')];an['samplers'].append(dict(an['samplers'][c['sampler']],output=add(q.astype('f4'),5126,'VEC4')));c['sampler']=len(an['samplers'])-1;print('knee',clip,sd,fl.min().round(),fl.max().round(),'->',new.max().round())
if who=='e':lowkick('Running',34.,float(__import__('os').environ.get('KNEE','54')))
CARRY={'e':{'Running':(.55,6.,.5),'Casual_Walk':(.5,3.,.5)},'j':{'Running':(.7,6.,.5),'Casual_Walk':(.7,3.,.5)}}[who]
for c_,a_ in CARRY.items():carry(c_,*a_)
for c_ in list(r.clips):
    if c_ not in CARRY and c_ not in('Idle_Stand' if who=='e' else 'Listening_Gesture','Stand_and_Chat') and (r.joints[r.ix['Spine']],'rotation') in r.clips[c_]:carry(c_,lim=10. if who=='e' else 14.)
if who=='e':calm('Idle_Stand',.72,.90);calm('Stand_and_Chat',0.,.80)
else:calm('Listening_Gesture',.72,.90);calm('Stand_and_Chat',0.,.80)
if who=='e' and S['body'].get('arms'):
    # the fingers close as far as each clip wants
    at_={x.get('name'):i for i,x in enumerate(j['nodes'])};qm=lambda a,b_:np.array([a[3]*b_[0]+a[0]*b_[3]+a[1]*b_[2]-a[2]*b_[1],a[3]*b_[1]-a[0]*b_[2]+a[1]*b_[3]+a[2]*b_[0],a[3]*b_[2]+a[0]*b_[1]-a[1]*b_[0]+a[2]*b_[3],a[3]*b_[3]-a[0]*b_[0]-a[1]*b_[1]-a[2]*b_[2]])
    for a in j['animations']:
        end=max(ac[q['input']]['max'][0] for q in a['samplers']);ti=add(np.array([0,end],'f4'),5126,'SCALAR',min=[0.],max=[float(end)])
        for l in'LR':
            for n_,q_ in sleevew.curl(a['name'],l).items():
                v=qm(np.array(j['nodes'][at_[n_]]['rotation']),q_);a['samplers'].append({'input':ti,'output':add(np.array([v,v],'f4'),5126,'VEC4'),'interpolation':'LINEAR'});a['channels'].append({'sampler':len(a['samplers'])-1,'target':{'node':at_[n_],'path':'rotation'}})
j['meshes']=[{'name':nmm,'primitives':prims}];j['materials']=mats;j['images']=imgs;j['textures']=tex;j['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}];j['accessors']=ac;j['bufferViews']=bv
while len(bin)%4:bin.append(0)
j['buffers']=[{'byteLength':len(bin)}];j.pop('extensionsUsed',None);j.pop('extensionsRequired',None);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bin))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bin))+b'BIN\0'+bytes(bin));print(out,len(bin))
