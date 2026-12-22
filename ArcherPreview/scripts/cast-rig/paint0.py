# first coat: what the generated sheets have, carried over by nearest surface; made places take their neighbours' paint
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle,time
from scipy.spatial import cKDTree
LN=.012;who=sys.argv[1];S=pickle.load(open(who+'-mesh.pkl','rb'));D=pickle.load(open(who+'-rig.pkl','rb'));names=list(D['F']);S0=2048
def source(m,Pw,keep=None):
    f=m.I if keep is None else m.I[keep];T=m.tex.shape[0];i,bc,_=ras(np.c_[m.U*T,np.zeros(len(m.U))],f,T,T,0);on=i>=0
    n=np.zeros((m.m,3));fn=np.cross(Pw[m.F[:,1]]-Pw[m.F[:,0]],Pw[m.F[:,2]]-Pw[m.F[:,0]])
    for k in range(3):np.add.at(n,m.F[:,k],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);w=m.w
    p=interp(Pw[w],f,i,bc)[on];nn=interp(n[w],f,i,bc)[on];return p,nn,m.tex[on].astype('f4')
from see import seen
t0=time.time();src={}
off=D['off'];H=M(who+'h.glb');B=M(who+'b.glb')
PH=D['rest'][off[0]:off[0]+H.m];PB=D['rest'][off[1]:off[1]+B.m];kh=seen(PH,H.w[H.I]);kb=seen(PB,B.w[B.I])
if who=='e':kb&=~D['floor'][off[1]:off[1]+B.m][B.w[B.I]].any(1)
# a triangle seen beside unseen ones is kept with its neighbours only if seen itself
print('seen',kh.mean().round(2),kb.mean().round(2));src['head']=source(H,PH,kh);src['body']=source(B,PB,kb);print({k:len(v[0]) for k,v in src.items()},round(time.time()-t0))
def bake(q,s):
    i,bc,_=ras(np.c_[q['uv']*S0,np.zeros(len(q['uv']))],q['i'],S0,S0,1);on=i>=0;p=interp(q['rest'],q['i'],i,bc)[on];n=interp(q['N'],q['i'],i,bc)[on];pt=np.rint(interp(q['part'][:,None],q['i'],i,bc)[on][:,0]).astype(int);cl=interp(q['clean'][:,None],q['i'],i,bc)[on][:,0];sy=interp(q['syn'],q['i'],i,bc)[on]
    lam=LN;kt=s[3];d,k=kt.query(np.c_[p,n*lam],k=4,workers=2);w=1/(d+2e-4)**2;w/=w.sum(1,keepdims=True);c=(s[2][k]*w[...,None]).sum(1)
    return i,bc,on,p,n,pt,cl,sy,c.astype('f4'),d[:,0]
def pad(img,on,n=24):
    img=img.astype('f4');mk=on.astype('f4');img[~on]=0
    for _ in range(n):
        a=cv2.blur(img*mk[...,None],(3,3));b=cv2.blur(mk,(3,3));f=(mk<.5)&(b>1e-4);img[f]=a[f]/b[f][:,None];mk[f]=1
    img[mk<.5]=np.median(img[on],0);return img
out={}
for sh in('head','body'):
    s=src[sh];s=(*s,cKDTree(np.c_[s[0],s[1]*LN]));q=S[sh];i,bc,on,p,n,pt,cl,sy,c,d=bake(q,s);print(sh,on.mean().round(2),'d',np.quantile(d,[.5,.9,.99]).round(4),round(time.time()-t0))
    if q['nsrc']:                              # the head keeps its own triangles: straight from its own sheet
        fid=i[on];k=fid<q['nsrc'];Io=H.I[D['FHi']];b_=bc[on];fc=q['i'];T_=H.tex.shape[0]
        # which corner is which: match by place
        A=D['rest'][D['off'][0]:D['off'][0]+H.m][H.w[Io]];B_=q['rest'][fc[:q['nsrc']]];d3=((A[:,:,None]-B_[:,None,:])**2).sum(-1);r0=np.array([np.diagonal(np.roll(d3,-s_,1),0,1,2).sum(1) for s_ in range(3)]).argmin(0);print('roll',np.bincount(r0))
        Uo=H.U[Io];Uo=np.take_along_axis(Uo,((np.arange(3)[None]+r0[:,None])%3)[:,:,None].repeat(2,2),1);u_,w_=b_[k][:,:1],b_[k][:,1:2];uv=Uo[fid[k],0]*(1-u_-w_)+Uo[fid[k],1]*u_+Uo[fid[k],2]*w_;c=c.copy();c[k]=sample(H.tex.astype('f4'),uv[:,0]*T_,uv[:,1]*T_);d=np.where(k,0,d)
    img=np.zeros((S0,S0,3),'f4');img[on]=c;out[sh]=dict(id=i,bc=bc,on=on,p=p,n=n,part=pt,clean=cl,syn=sy);cv2.imwrite(f'{who}-raw-{sh}.png',pad(img,on).clip(0,255)[:,:,::-1])
pickle.dump(out,open(who+'-tx.pkl','wb'),protocol=4)
