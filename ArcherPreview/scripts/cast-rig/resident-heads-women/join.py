# join.py : Jena's plait (plait.py) onto the head's part of the model, its strands drawn on the tile that headthin.py kept free, in the manner of drawhair.py. w/herbalist-qSTAGE.pkl + w/herbalist-STAGE-drawn.png -> w/herbalist-jSTAGE.pkl/.png ; the body without the lump -> w/herbalist-jbody.pkl
import sys;stage=sys.argv[1];sys.argv=['drawhair.py','herbalist',stage];exec(open('/home/claude/heads3/drawhair.py').read())
from plait import build,curve
from groove import field
from scipy.spatial import cKDTree
q=pickle.load(open(O+'-q%s.pkl'%stage,'rb'));t=q['tile'];pl=pickle.load(open(O+'-plait.pkl','rb'));T=2048;out=cv2.imread(O+'-%s-drawn.png'%stage).astype('f4')
# ---- the tile: u round the strand, v half a turn, two of them
P,N,U,F,K,SS=build();lu=int(np.linalg.norm(t[1]-t[0])*T);lv=int(np.linalg.norm(t[3]-t[0])*T);Mg=.02;M=(slice(None),);nu,nv=lu*2,lv
uu,vv=np.meshgrid((np.arange(nu)+.5)/nu,(np.arange(nv)+.5)/nv,indexing='ij');cols=[]
e=P[F].astype(float);ar=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2;fu=U[F]
for half in(0,1):
    # the middle of the plait stands for all of it
    on=(fu[:,0,2]==half)&(np.abs(SS[F].mean(1)-.42)<.20);kk=[k for k in range(3)];best=None
    for k in kk:
        i=np.flatnonzero(on&(K==k))
        if len(i)>=2*12*9-1:best=i;break
    if best is None:best=np.flatnonzero(on)
    A=np.c_[fu[best][...,:2].reshape(-1,2)*[nu,nv],np.zeros(len(best)*3)];_,Qt,Bt=ras(A,np.arange(len(best)*3).reshape(-1,3),nu,nv);Qt,Bt=Qt.T,Bt.transpose(1,0,2)   # [u,v]
    ok=Qt>=0;X=np.zeros((nu,nv,3));Nn=X.copy();f=F[best];X[ok]=(P[f[Qt[ok]]]*Bt[ok][...,None]).sum(1);Nn[ok]=(N[f[Qt[ok]]]*Bt[ok][...,None]).sum(1);Nn/=np.linalg.norm(Nn,axis=-1,keepdims=True)+1e-9;print('tile',half,'covered %.3f'%ok.mean())
    D3={r:np.zeros((nu,nv)) for r in(.006,.014,.032)}
    for r,st in((.006,.0012),(.014,.0024),(.032,.005)):D3[r][ok]=field(e,ar,X[ok],Nn[ok],r,st);D3[r]=cv2.GaussianBlur(D3[r].astype('f4'),(0,0),2.5,borderType=cv2.BORDER_REFLECT)
    rng=np.random.default_rng(11+half);wr=lambda n,s:np.pad(n,((60,60),(0,0)),mode='wrap')
    def st_(cell,long):
        n=rng.random((nu,nv));n=wr(n,0);n=cv2.GaussianBlur(n.astype('f4'),(0,0),sigmaX=long*nv,sigmaY=cell*nu)[60:-60];n+=0;return (np.argsort(np.argsort(n.ravel()))/n.size).reshape(nu,nv)
    fi,mi,wi=st_(.0065,.17),st_(.016,.25),st_(.045,.3);s=(vv%.5)/.5;ny=D['shine'][0]+np.abs(s-.5)/.10*D['shine'][1]
    oth=K!=K[best[0]];from thinlib import apart
    ds=np.full((nu,nv),9.);sub=(slice(None,None,2),slice(None,None,2));near_=np.zeros((nu,nv),bool);near_[sub]=1;ds2=apart(X[near_],P[F[oth]].astype(float)).reshape(np.zeros((nu,nv))[sub].shape);ds=cv2.resize(ds2.astype('f4'),(nv,nu),interpolation=cv2.INTER_LINEAR)
    c=paint(base,fi.ravel(),mi.ravel(),wi.ravel(),D3[.006].ravel()*.6,(D3[.014]*.95).ravel(),(D3[.032]*.62).ravel(),ny.ravel()).reshape(nu,nv,3);ln=(1-ss(.0005,.0013,ds))[...,None]*.9;sh=(1-ss(.0030,.0062,ds+(mi-.5)*.003))[...,None];c=c*(1-sh*(1-np.array(D['shade'])));c=c*(1-ln)+np.array([84,52,38.])*ln;cols.append(c)
tile=np.stack(cols,0)   # half,u,v,3
h0,wd=t[0]*T,(t[1]-t[0]);R=np.array([t[1]-t[0],t[3]-t[0]]).T*T;Ri=np.linalg.inv(R);x0,y0=np.floor(t.min(0)*T-5).astype(int);x1,y1=np.ceil(t.max(0)*T+5).astype(int);yy,xx=np.mgrid[y0:y1,x0:x1];g=(np.stack([xx+.5,yy+.5],-1)-h0)@Ri.T;a,b=g[...,0],np.clip(g[...,1],0,.99999);half=(b*2).astype(int);v=(b*2-half-Mg)/(1-2*Mg);u=a%1
im=np.zeros(xx.shape+(3,),'f4')
for hh in(0,1):
    r=cv2.remap(np.pad(tile[hh],((4,4),(0,0),(0,0)),mode='wrap').astype('f4'),(np.clip(v,0,1)*nv-.5).astype('f4'),(u*nu-.5+4).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);im[half==hh]=r[half==hh]
near=(g[...,0]>-.02)&(g[...,0]<1.02)&(g[...,1]>-.012)&(g[...,1]<1.012);out[y0:y1,x0:x1][near]=im[near][:,::-1]
cv2.imwrite(O+'-j%s.png'%stage,out.clip(0,255).round().astype('u1'))
# ---- the plait among the head's triangles
# the side hair ended in splinters under the ear, where the generated plait had been cut off: its lower edge runs into the root of the plait now
h_=q['parts']['head'];Ph=h_['P'].astype(float);Fh=h_['F'];tc=np.median(np.stack([samp(out,(h_['U'][Fh]*np.array(z)[None,:,None]).sum(1)) for z in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1);isbow=tc[:,0]>tc[:,1]-14;_,wh=np.unique(np.round(Ph/2e-6).astype(np.int64),axis=0,return_inverse=True);wh=wh.ravel();no=np.zeros(wh.max()+1,bool);no[wh[Fh[isbow|~np.isin(h_['kind'],['back hair ','its inside'])]].ravel()]=1
i=~no[wh]&(Ph[:,0]>.045)&(Ph[:,2]>-.03);root=np.array([.122,1.580,-.010]);s=ss(1.606,1.566,Ph[:,1])*ss(.045,.066,Ph[:,0])*ss(.054,.041,Ph[:,2])*.72*i;e_=np.sort(np.concatenate([wh[Fh][:,[0,1]],wh[Fh][:,[1,2]],wh[Fh][:,[2,0]]]),1);u_,c_=np.unique(e_,axis=0,return_counts=True);op=np.zeros(wh.max()+1,bool);op[u_[c_==1]]=1;op=op[wh]&i&(Ph[:,0]>.098)&(Ph[:,1]<1.604)&(Ph[:,2]<.05);from scipy.spatial import cKDTree as KD;dq=KD(Ph[op]).query(Ph)[0] if op.any() else np.full(len(Ph),9);s=np.maximum(s,(1-ss(.0,.010,dq))*.85*i*(Ph[:,1]<1.612));h_['kind']=np.where(isbow&np.isin(h_['kind'],['back hair ','its inside']),'face',h_['kind']);h_['P']=(Ph+(root-Ph)*s[:,None]).astype(h_['P'].dtype);print('run into the plait: corners',int((s>.05).sum()))
hd=q['parts']['head'];bx=(Ph[:,0]>.108)&(Ph[:,0]<.140)&(Ph[:,2]>-.012)&(Ph[:,2]<.026)&(Ph[:,1]<1.606)&~no[wh];cr=bx[Fh].all(1)&~isbow;hd['F']=hd['F'][~cr];hd['kind']=hd['kind'][~cr];print('crumbs in the root of the plait',int(cr.sum()));n0=len(hd['P']);uv=t[0]+(t[1]-t[0])*pl['U'][:,:1]+(t[3]-t[0])*((pl['U'][:,2]+Mg+pl['U'][:,1]*(1-2*Mg))/2)[:,None];add=dict(P=pl['P'],N=pl['N'],U=uv,J=pl['J'],W=pl['W'],rim=np.zeros(len(uv),bool),raw=(pl['P']-q['at'])/q['S'])
for k in add:hd[k]=np.concatenate([hd[k],add[k].astype(hd[k].dtype)])
hd['F']=np.concatenate([hd['F'],pl['F']+n0]);hd['kind']=np.concatenate([hd['kind'],np.full(len(pl['F']),'back hair ',object)]);pickle.dump(q,open(O+'-j%s.pkl'%stage,'wb'));print('head and plait: triangles',len(hd['F']),'corners',len(hd['P']))
B=pickle.load(open(O+'-full.pkl','rb'));b=B['parts']['body'];P1=pl['core'];F1=b['F'][~pl['lost']];us=np.unique(F1);to=np.full(len(P1),-1);to[us]=np.arange(len(us));B['parts']=dict(body={**{k:(P1 if k=='P' else b[k])[us] for k in('P','N','U','J','W','rim')},'F':to[F1]});pickle.dump(B,open(O+'-jbody.pkl','wb'));print('body: triangles',len(b['F']),'->',len(F1))
# (kind face for the bow: the bow is kept as it is painted when uq.py shares blocks)
