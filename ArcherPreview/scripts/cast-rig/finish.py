# finish.py e|j : simplify -> atlas -> paint from the generated sheets -> glb (tex-*.png are written for later passes)
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle,xatlas,fast_simplification as fs,time
from scipy.spatial import cKDTree
who=sys.argv[1];D=pickle.load(open(who+'-rig.pkl','rb'));Q,rest,COL,F,W=[D[k] for k in('Q','rest','COL','F','W')]
TR=dict(e=dict(head=15500,cap=330,hair=9500,skull=9999,ear=9999,braidm=9999,shell=99999,strand=9999,body=15000,arm=1900,collar=256,neck=192,sleeve=999,lining=999,behind=999,hand=9999),j=dict(head=9800,cap=200,hair=7000,body=18500,arm=0,collar=0,neck=0,skull=9999,clip=9999,tips=9999,ear=9999,panel=99999))[who];GR=dict(head=('head','cap','hair','skull','braidm','shell','strand','clip','tips','ear','panel'),body=('body','arm','collar','neck','sleeve','lining','hand','behind'))
sheets={}
def simp(f,n):
    u,i=np.unique(f,return_inverse=True);i=i.reshape(-1,3);v=Q[u].astype('f4')
    if len(i)<=n*1.02:return u,Q[u],i
    v2,f2=fs.simplify(v,i.astype('i4'),target_reduction=1-n/len(i),agg=2)
    return u,v2,f2
T0=time.time()
for sh,parts in GR.items():
    V=[];FF=[];S=[];J=[];o=0
    for p in parts:
        if p not in F or not len(F[p]):continue
        u,v2,f2=simp(F[p],TR[p]);kt=cKDTree(Q[u]);d,i=kt.query(v2,k=4);w=1/(d+1e-5)**2;w/=w.sum(1,keepdims=True)
        w=np.where(d[:,:1]<1e-6,[[1,0,0,0]],w);V.append(v2);FF.append(f2+o);o+=len(v2);J.append((W[u][i]*w[...,None]).sum(1));S.append((rest[u][i]*w[...,None]).sum(1)+(v2-(Q[u][i]*w[...,None]).sum(1)))
        S[-1]=np.c_[S[-1],np.full(len(v2),(dict(hair=9,clip=0,shell=13,strand=11,braidm=9,behind=12,skull=7,sleeve=2,lining=8,hand=10,tips=14,ear=15,panel=16).get(p,list(F).index(p)))),(D['clean'][u][i]*w).sum(1),(COL[u][i]*w[...,None]).sum(1)]
    V,FF,S,J=np.vstack(V),np.vstack(FF),np.vstack(S),np.vstack(J)
    # rigid pieces stay rigid after the thinning
    n=np.zeros_like(V);fn=np.cross(V[FF[:,1]]-V[FF[:,0]],V[FF[:,2]]-V[FF[:,0]]);a=np.linalg.norm(fn,axis=1);fnu=fn/np.maximum(a,1e-12)[:,None]
    ang=lambda i,j,k:np.arccos(np.clip(((V[FF[:,j]]-V[FF[:,i]])*(V[FF[:,k]]-V[FF[:,i]])).sum(1)/np.maximum(np.linalg.norm(V[FF[:,j]]-V[FF[:,i]],axis=1)*np.linalg.norm(V[FF[:,k]]-V[FF[:,i]],axis=1),1e-12),-1,1))
    for i,j,k in((0,1,2),(1,2,0),(2,0,1)):np.add.at(n,FF[:,i],fnu*ang(i,j,k)[:,None])
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    a=xatlas.Atlas();a.add_mesh(V.astype('f4'),FF.astype('u4'),n.astype('f4'));co=xatlas.ChartOptions();co.max_iterations=4;co.max_cost=5.5;co.normal_seam_weight=.6;co.normal_deviation_weight=.9
    po=xatlas.PackOptions();po.resolution=2048;po.padding=5;po.bilinear=True;po.create_image=False;a.generate(co,po);vm,idx,uv=a[0]
    print(sh,'tris',len(FF),'verts',len(V),'->',len(vm),'charts',a.chart_count,a.width,a.height,'atl',a.atlas_count,'util',np.round(a.utilization,2),round(time.time()-T0))
    assert (np.sort(vm[idx],1)==np.sort(FF,1)).all()
    sheets[sh]=dict(nsrc=len(F['head']) if sh=='head' and len(F['head'])<=TR['head']*1.02 else 0,P=V[vm],N=n[vm],rest=S[vm,:3],part=S[vm,3],clean=S[vm,4],syn=S[vm,5:8],W=J[vm],i=idx.astype(int),uv=uv,V=V,F=FF)
pickle.dump(sheets,open(who+'-mesh.pkl','wb'))
