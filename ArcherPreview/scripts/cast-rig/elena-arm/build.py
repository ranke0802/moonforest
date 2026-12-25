# build.py [OUT.glb] : 위팔 소매와 망토의 살 붙임을 새로 만들어 work.json + *.bin
import json,struct,subprocess,sys,os
from be import *
SRC='/home/claude/ranke0802/moonforest/ArcherPreview/src/v03/models/apprentice-elena-head2.glb'
ss=lambda a,c,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(c-a),0,1));unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
OUT=sys.argv[1] if len(sys.argv)>1 else 'try.glb';CUT=11.9
P=b.P.copy();N=b.N.copy();N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;uv=b.uv.copy();I=b.i.copy()
NEWJ=[];J=list(b.J)
def joint(name,parent,pos):
    M=np.eye(4);M[:3,3]=pos;L=np.linalg.inv(b.bind[b.ix[parent]])@M;from scipy.spatial.transform import Rotation as Q;sc=np.linalg.norm(L[:3,:3],axis=0);assert abs(sc-1).max()<1e-3,sc
    NEWJ.append(dict(name=name,parent=parent,t=L[:3,3].tolist(),r=Q.from_matrix(L[:3,:3]).as_quat().tolist(),ibm=np.linalg.inv(M).T.ravel().tolist()));J.append(name)
for s,L in(('Left','L'),('Right','R')):
    A=b.bind[b.ix[s+'Arm']][:3,3]
    for n in('u0','u1','u2','u3'):joint('arm_'+n+L,s+'Arm',A)
    joint('arm_de'+L,s+'Shoulder',A)
ix={n:i for i,n in enumerate(J)};W=np.c_[b.W,np.zeros((len(P),len(NEWJ)))]
RSLEEVE=float(os.environ.get('RS','4.7'));touched=np.zeros(len(P),bool)
# ---- 소매
def sleeve(s,Lt,comp,sg):
    global I
    A,E=[b.bind[b.ix[s+k]][:3,3] for k in('Arm','ForeArm')];u=unit(E-A);L1=100*np.linalg.norm(E-A);f=np.array([0,0,1.]);f=unit(f-(f@u)*u);o=np.cross(f,u);o*=np.sign(o[0]*sg)
    m=np.flatnonzero(l==comp);tm=100*(P[m]-A)@u;flat=m[tm<12.6]
    # 종이 색 기둥: uv가 망토색 자리인 것 = 자른 줄보다 위의 면이 쓰는 점
    F=np.flatnonzero(l[I[:,0]]==comp);tf=100*((P[I[F]]-A)@u);top=F[tf.max(1)<13.3];rest=F[tf.max(1)>=13.3];pur=np.unique(I[top]);cream=np.unique(I[rest]);assert not np.intersect1d(pur,cream).size
    print(s,'걷어 낸 점',len(pur),'면',len(top))
    c12=cream[100*(P[cream]-A)@u<13.3]                     # 소매색의 맨 윗줄(기둥마다 하나, 그림 이음매에서 둘)
    # 기둥: 그림 속 줄(uv 섬) 안에서 아래로 이어지는 점들
    FR=I[rest];nb={}
    for t in FR:
        for a in t:nb.setdefault(a,set()).update(t)
    rows=[];tc=100*(P-A)@u
    order=[]
    # 섬마다 그림 방향으로 늘어놓는다
    from scipy.sparse.csgraph import connected_components as cc
    g=coo_matrix((np.ones(len(FR)*2),(np.r_[FR[:,0],FR[:,1]],np.r_[FR[:,1],FR[:,2]])),(len(P),len(P)));_,isl=cc(g,directed=False)
    cols=[]
    for q in np.unique(isl[c12]):
        r0=c12[isl[c12]==q];ph=np.arctan2((P[r0]-A)@o,(P[r0]-A)@f);  # 앞 0, 바깥 90
        # 원둘레를 따라 정렬: 그림에서 줄의 방향으로
        d=uv[r0]-uv[r0].mean(0);w_=np.linalg.svd(d,full_matrices=False)[2][0];r0=r0[np.argsort(d@w_)];cols.append(r0)
    # 아래 줄 17, 22, 28: 같은 섬에서 가장 가까운 그림 방향의 점
    def below(v,tlo,thi):
        c=cream[(isl[cream]==isl[v])&(tc[cream]>tlo)&(tc[cream]<thi)];return c
    out=[]
    for r0 in cols:
        lev=[r0]
        for lo,hi in((15,18.6),(19.5,24.5),(25,30),(30.5,36.8)):
            c=below(r0[0],lo,hi);d=uv[c]-uv[c].mean(0);w_=np.linalg.svd(uv[r0]-uv[r0].mean(0),full_matrices=False)[2][0];c=c[np.argsort(d@w_)]
            lev.append(c)
        assert len(lev[1])==len(lev[2])==len(lev[3]),[len(x) for x in lev]
        out.append(lev)
    return dict(A=A,E=E,u=u,f=f,o=o,L1=L1,pur=pur,top=top,rest=rest,cols=out,tc=tc,s=s,L=Lt,sg=sg,comp=comp)

ROWS=[(-2.6,(1.8,1.6,1.8,2.2)),(.9,(2.0,2.4,3.8,4.8)),(4.9,(2.7,3.05,5.3,6.0)),(8.9,(4.1,3.5,5.1,4.9)),(12.5,(4.2,3.7,5.0,4.8)),(14.7,(4.4,3.9,5.3,5.0)),(17.,(4.2,3.9,5.3,5.1)),(22.,(3.6,3.7,4.5,3.6))]
def radius(q,ph):   # 앞 바깥 뒤 안, 각에 따라 타원으로 잇는다
    a,b_,c,d=q;x,y=np.cos(ph),np.sin(ph);X=np.where(x>0,a,c);Y=np.where(y>0,b_,d);return 1/np.sqrt((x/X)**2+(y/Y)**2)
def chain(t,L1,Lt,s):
    w=np.zeros((len(t),len(J)));js=[ix['arm_'+n+Lt] for n in('u0','u1','u2','u3')]+[ix[s+'Arm']];x=4*np.clip((t-1.5)/(L1-4.5),0,1);i=np.clip(np.floor(x).astype(int),0,3);f=x-i;a=np.array(js);np.add.at(w,(np.arange(len(t)),a[i]),1-f);np.add.at(w,(np.arange(len(t)),a[i+1]),f);return w
def build(S):
    A,u,f,o,tc,s,Lt=(S[k] for k in('A','u','f','o','tc','s','L'));tc=tc.copy();free=list(S['pur']);tris=[]
    pool=list(np.concatenate([c[0] for c in S['cols']]))+free;r17=np.concatenate([c[1] for c in S['cols']]);r22=np.concatenate([c[2] for c in S['cols']])
    old,uv0=P.copy(),uv.copy();polar=lambda v:(lambda q:(np.arctan2(q@o,q@f),100*np.linalg.norm(q-(q@u)[...,None]*u,axis=-1)))(old[v]-A);gone=set(pool[:len(pool)-len(free)]);fresh12=[]
    def take(k):
        q=np.array(pool[-k:]);del pool[-k:];return q
    for c in S['cols']:   # 그림이 한 점으로 뭉친 줄(왼팔 한 조각): 아래 줄들을 이어 자리를 만든다. 늘어선 방향도 아래 줄에 맞춘다
        g0,a,d_=c[0],c[1],c[2];n0=old[a[-1]]-old[a[0]]
        if (old[g0[-1]]-old[g0[0]])@n0<0:c[0]=g0=g0[::-1]
        if np.ptp(uv0[g0],axis=0).max()*2048<20:
            g0=c[0]=g0[np.argsort((old[g0]-old[g0].mean(0))@n0)];k=((S['tc'][a]-S['tc'][g0].mean())/(S['tc'][d_]-S['tc'][a]))[:,None];e=uv0[a]+(uv0[a]-uv0[d_])*k;f_=np.linspace(0,1,len(a));uv0[g0]=np.stack([np.interp(np.linspace(0,1,len(g0)),f_,e[:,q]) for q in(0,1)],1);print('그림 자리를 이음',len(g0))
    for c in S['cols']:   # 옛 줄의 둘레 자리(0..1)로 그림 자리를 읽는다
        g0,a=c[0],c[1];ar=lambda q:(lambda d:d/d[-1])(np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]);x,y=ar(old[g0]),ar(old[a]);v=take(len(a));P[v]=np.stack([np.interp(y,x,old[g0][:,q]) for q in range(3)],1);uv[v]=np.stack([np.interp(y,x,uv0[g0][:,q]) for q in(0,1)],1);tc[v]=np.interp(y,x,S['tc'][g0]);fresh12.append(v)
    # polar는 새 줄 12의 지금 자리를 읽어야 한다
    old=P.copy();W12={}
    for c,v in zip(S['cols'],fresh12):c[0]=v;touched[v]=1;W[v]=0;W[v,ix[s+'Arm']]=1
    r12=np.concatenate(fresh12)
    # 보이는 소매의 줄: 지금보다 좁은 곳만 넓힌다(좁아지는 점은 없다)
    for v,(t0,q) in((r12,ROWS[4]),(r17,ROWS[6]),(r22,ROWS[7])):
        ph,r=polar(v);n=np.maximum(r,radius(q,ph));P[v]+=((np.cos(ph)[:,None]*f+np.sin(ph)[:,None]*o)*((n-r)/100)[:,None]);touched[v]|=(n-r)>1e-6
    for c in S['cols']:
        r0,a17,a22,a28,_=c;ph,_=polar(r0);base=np.stack([uv[r0],uv[a17],uv[a22],uv[a28]]);ts=np.stack([tc[r0],tc[a17],tc[a22],tc[a28]])
        def uv_at(t):   # 그림의 줄을 따라 t cm 자리
            out=np.zeros((len(r0),2))
            for k in range(len(r0)):out[k]=[np.interp(t if np.isscalar(t) else t[k],ts[:,k],base[:,k,q]) for q in(0,1)]
            return out
        made={}
        for t0,q in ROWS[:4]+ROWS[5:6]:
            v=take(len(r0));c_=A+u*t0/100;rr=radius(q,ph);P[v]=c_+(np.cos(ph)[:,None]*f+np.sin(ph)[:,None]*o)*(rr/100)[:,None];touched[v]=1
            uv[v]=uv_at(t0) if t0>12.5 else uv_at(2*tc[r0]-t0);W[v]=chain(np.full(len(v),t0),S['L1'],Lt,s);made[t0]=v
        seq=[made[-2.6],made[.9],made[4.9],made[8.9],r0,made[14.7],a17]
        for x,y in zip(seq[:-1],seq[1:]):
            for k in range(len(x)-1):tris+=[[x[k],x[k+1],y[k]],[x[k+1],y[k+1],y[k]]]
    for v in(r12,r17):   # 비틀림을 나눈다: 팔 뼈 하나에 매달렸던 몫만
        k=W[v][:,ix[s+'Arm']].copy();w=W[v];w[:,ix[s+'Arm']]=0;W[v]=w+chain(tc[v],S['L1'],Lt,s)*k[:,None];touched[v]=1
    tris=np.array(tris);rows=gone|set(r17);keep=np.array([not all(x in rows for x in t) for t in I[S['rest']]])
    print(s,'띠',(~keep).sum(),'면 걷고, 새 면',len(tris),'남은 점',len(pool))
    c_=P[tris].mean(1)-A;c_-=(c_@u)[:,None]*u;nn=np.cross(P[tris[:,1]]-P[tris[:,0]],P[tris[:,2]]-P[tris[:,0]]);flip=(nn*c_).sum(1)<0;tris[flip]=tris[flip][:,::-1]
    S['tris']=tris;S['drop']=np.r_[S['top'],S['rest'][~keep]];S['smooth']=np.concatenate([np.unique(tris),r22]);touched[r22]=1
    for v in pool:P[v]=P[r12[0]];uv[v]=uv[r12[0]];W[v]=W[r12[0]];touched[v]=1
def normals(vs):
    w=weld(P);n=np.zeros((w.max()+1,3));sl=np.isin(l[I[:,0]],(1,33));F=I[sl];x=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3):np.add.at(n,w[F[:,k]],x)
    N[vs]=unit(n[w[vs]])
def write():
    o4=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o4,1);w4/=w4.sum(1,keepdims=True);q=np.floor(w4*255).astype(int);q[np.arange(len(q)),0]+=255-q.sum(1);j4=np.where(q>0,o4,0)
    g=b.g;prim=[p for p in g.j['meshes'][0]['primitives'] if g.j['materials'][p['material']]['name'].endswith('body')][0]
    def raw(k,dt,c):
        a=g.j['accessors'][prim['attributes'][k]];v=g.j['bufferViews'][a['bufferView']];z=np.dtype(dt).itemsize;return np.ndarray((len(P),c),dt,g.b,v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',z*c),z)).copy()
    p,n,u_,j_,w_=raw('POSITION','f4',3),raw('NORMAL','i1',4),raw('TEXCOORD_0','u2',2),raw('JOINTS_0','u1',4),raw('WEIGHTS_0','u1',4);t=touched
    p[t]=P[t];n[t,:3]=np.round(N[t]*127);u_[t]=np.round(uv[t].clip(0,1)*65535);j_[t]=j4[t];w_[t]=q[t]
    os.makedirs('w',exist_ok=True);w={}
    for k,a in(('POSITION',p),('NORMAL',n),('TEXCOORD_0',u_),('JOINTS_0',j_),('WEIGHTS_0',w_),('indices',I.astype('u2').ravel())):np.ascontiguousarray(a).tofile('w/'+k);w[k]='w/'+k
    w['joints']=NEWJ;json.dump(w,open('w/work.json','w'));print('바뀐 점',int(t.sum()),'면',len(b.i),'->',len(I));np.save('w/touched.npy',t);r=subprocess.run(['node','patch.mjs',SRC,'w/work.json',OUT],capture_output=True,text=True);print(r.stdout,r.stderr[-800:])
