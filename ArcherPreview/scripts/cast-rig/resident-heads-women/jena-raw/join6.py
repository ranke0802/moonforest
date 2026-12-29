# join6.py STAGE : Jena's plait and loose hair to the head's triangles, their lobes painted on the tile as cel.py paints the head. w/herbalist-STAGE.pkl + -STAGE-cel.png -> w/herbalist-j6.pkl/.png
from cel import *
from plait import build,curve
from groove import field
from thinlib import apart
stage=sys.argv[1];O='w/herbalist';q=pickle.load(open(O+'-%s.pkl'%stage,'rb'));t=q['tile'];T=2048;out=cv2.imread(O+'-%s-cel.png'%stage).astype('f4');TN=TONES['herbalist'];Mg=.02
P,N,U,F,K,SS=build(12,9);lu=int(np.linalg.norm(t[1]-t[0])*T);lv=int(np.linalg.norm(t[3]-t[0])*T);nu,nv=lu*2,lv
uu,vv=np.meshgrid((np.arange(nu)+.5)/nu,(np.arange(nv)+.5)/nv,indexing='ij');cols=[];fu=U[F]
for half in(0,1):
    on=(fu[:,0,2]==half)&(np.abs(SS[F].mean(1)-.62)<.20);best=None
    for k in range(3):
        i=np.flatnonzero(on&(K==k))
        if len(i)>=2*12*9-1:best=i[:2*12*9] if len(i)<4*12*9-1 else i[:2*12*9];break
    if best is None:best=np.flatnonzero(on)
    A=np.c_[fu[best][...,:2].reshape(-1,2)*[nu,nv],np.zeros(len(best)*3)];_,Qt,Bt=ras(A,np.arange(len(best)*3).reshape(-1,3),nu,nv);Qt,Bt=Qt.T,Bt.transpose(1,0,2);ok=Qt>=0;X=np.zeros((nu,nv,3));f=F[best];X[ok]=(P[f[Qt[ok]]]*Bt[ok][...,None]).sum(1);print('tile',half,'covered %.3f'%ok.mean())
    oth=K!=K[best[0]];sub=(slice(None,None,2),slice(None,None,2));near_=np.zeros((nu,nv),bool);near_[sub]=1;sm=P[F[oth]].astype(float);cb=X[ok].mean(0);sm=sm[np.linalg.norm(sm.mean(1)-cb,axis=1)<.12];ds=cv2.resize(apart(X[near_],sm).reshape(np.zeros((nu,nv))[sub].shape).astype('f4'),(nv,nu),interpolation=cv2.INTER_LINEAR)
    # across the lobe: 0 at its middle, 1 at its sharp edge ; along: v
    ac=np.abs(np.cos(uu*2*np.pi));sd=np.sign(np.cos(uu*2*np.pi));wob=.5+.5*np.sin(ac*sd*9+half*2)
    cav=.20*(1-ss(.0010,.0050,ds+.0010*(wob-.5)))+.14*ss(.56,.68,vv+.03*wob)+.14*ss(.07,.0,vv)
    gr=1-ss(.0004,.0012,ds)
    fi=np.zeros_like(uu)
    for c0,a,b_,wd in((.42,.06,.44,.013),(-.34,.18,.56,.011)):
        x_=ac*sd-c0-.10*np.sin(vv*4);fi=np.maximum(fi,ss(wd*1.6,wd*.5,np.abs(x_)/np.maximum(.25+ss(a,a+.12,vv)*ss(b_,b_-.12,vv),.25))*ss(a,a+.05,vv)*ss(b_,b_-.05,vv))
    # one light on the lobe, its ends in points
    xx_=ac*sd;e=np.minimum(((xx_-.12)/.15)**2+((vv-.29)/.125)**2,np.minimum(((xx_+.20)/.09)**2+((vv-.25)/.075)**2,((xx_-.42)/.055)**2+((vv-.25)/.06)**2))-1;e=e*.25;cols.append(paint(TN,cav.ravel(),gr.ravel(),e.ravel(),fi.ravel()).reshape(nu,nv,3))
tile=np.stack(cols,0);h0=t[0]*T;Ri=np.linalg.inv(np.array([t[1]-t[0],t[3]-t[0]]).T*T);x0,y0=np.maximum(np.floor(t.min(0)*T-5).astype(int),0);x1,y1=np.ceil(t.max(0)*T+5).astype(int);yy,xx=np.mgrid[y0:y1,x0:x1];g=(np.stack([xx+.5,yy+.5],-1)-h0)@Ri.T;a,b=g[...,0],np.clip(g[...,1],0,.99999);half=(b*2).astype(int);v=(b*2-half-Mg)/(1-2*Mg);u=a%1;im=np.zeros(xx.shape+(3,),'f4')
for hh in(0,1):r=cv2.remap(np.pad(tile[hh],((4,4),(0,0),(0,0)),mode='wrap').astype('f4'),(np.clip(v,0,1)*nv-.5).astype('f4'),(u*nu-.5+4).astype('f4'),cv2.INTER_AREA if False else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);im[half==hh]=r[half==hh]
near=(g[...,0]>-.02)&(g[...,0]<1.02)&(g[...,1]>-.012)&(g[...,1]<1.012);out[y0:y1,x0:x1][near]=im[near][:,::-1];cv2.imwrite(O+'-j6.png',out.clip(0,255).round().astype('u1'));cv2.imwrite('/home/claude/agents/jenabody/tile.jpg',cv2.resize(np.concatenate(list(tile[...,::-1]),1).clip(0,255).astype('u1'),None,fx=1.5,fy=1.5))
h=q['parts']['head']
_,Qb,_=ras(np.c_[h['U']*T,np.zeros(len(h['U']))],h['F'],T,T);cb=np.median(np.stack([samp(out,(h['U'][h['F']]*np.array(z)[None,:,None]).sum(1)) for z in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1);mb=h['P'][h['F']].mean(1);isb=(cb[:,0]>cb[:,1]+3)&(mb[:,2]<.03)&(mb[:,1]<1.61);_,wb=weld(h['P'],2e-6);Gb=wb[h['F']]
for _ in range(4):v_=np.zeros(wb.max()+1);np.add.at(v_,Gb[isb].ravel(),1);isb|=((v_[Gb]>0).sum(1)==3)&(mb[:,2]<-.012)&(mb[:,1]<1.592)
tb=(Qb>=0)&isb[np.maximum(Qb,0)];od=tb&(out[...,0]<out[...,1]+2);od=(cv2.dilate(od.astype('u1'),np.ones((5,5)))>0)&tb;out[od]=np.median(out[tb&~od],0);print('bow: texels',int(tb.sum()),'straw',int(od.sum()));cv2.imwrite(O+'-j6.png',out.clip(0,255).round().astype('u1'))
# folded triangles of the generated lashes, laid flat on the lids, back side out: gone (the lid lies under them)
from people import P as PE
import lashes as LS
fP=h['P'][h['F']].astype(float);gn=np.cross(fP[:,1]-fP[:,0],fP[:,2]-fP[:,0]);gn/=np.linalg.norm(gn,axis=1,keepdims=True)+1e-15;rw=(fP.mean(1)-q['at'])/q['S'];bk=(h['kind']=='face')&(gn[:,2]<-.02)&(LS.near(PE['herbalist'],rw[:,0],rw[:,1])<1.05)&(rw[:,2]>.1)&((samp(out,h['U'][h['F']].mean(1)).astype(float)@LUM)>125);print('lash folds gone',int(bk.sum()));h['F']=h['F'][~bk];h['kind']=h['kind'][~bk]
n0=len(h['P']);kl=np.zeros(len(h['F']),int);hc=samp(cv2.imread(O+'-%s-cel.png'%stage),h['U'][h['F']].mean(1)).astype(float);hm=np.load(O+'-%s-lines.npz'%stage)['hair'].astype('f4')[...,None];kl[samp(hm,h['U'][h['F']].mean(1))[:,0]<.4]=1;m=h['P'][h['F']].mean(1);kl[(hc[:,0]>hc[:,1]+3)&(m[:,2]<.03)&(m[:,1]<1.61)]=2
pl=pickle.load(open(O+'-plait4p.pkl','rb'));# the first of the plait stays under the knot of the bow, none of it in its folds
kr=ss(.060,.028,pl['s']*float(curve()[0][-1]))[:,None];pl['P']=(pl['P']+kr*np.array([.003,-.0045,.0085])).astype(pl['P'].dtype)
tl=pickle.load(open(O+'-rb4p.pkl','rb'))['tail'];uvt=lambda U:t[0]+(t[1]-t[0])*U[:,:1]+(t[3]-t[0])*((U[:,2]+Mg+U[:,1]*(1-2*Mg))/2)[:,None];o=np.argsort(-tl['W'],1)[:,:4]
for d_ in(dict(P=pl['P'],N=pl['N'],U=uvt(pl['U']),J=pl['J'],W=pl['W'],F=pl['F']),dict(P=tl['P'],N=tl['N'],U=uvt(tl['U']),J=o,W=(lambda v:v/v.sum(1,keepdims=True))(np.take_along_axis(tl['W'],o,1)),F=tl['F'])):
    n=len(h['P']);h['F']=np.concatenate([h['F'],d_['F']+n]);h['kind']=np.concatenate([h['kind'],np.full(len(d_['F']),'back hair ',object)]);kl=np.r_[kl,np.full(len(d_['F']),kl.max()+1)]
    for k in('P','N','U','J','W'):h[k]=np.concatenate([h[k],np.asarray(d_[k]).astype(h[k].dtype)])
    h['rim']=np.r_[h['rim'],np.zeros(len(d_['P']),bool)];h['raw']=np.concatenate([h['raw'],np.zeros((len(d_['P']),3))])
q['kl']=kl;pickle.dump(q,open(O+'-j6.pkl','wb'));B=pickle.load(open(O+'-b8.pkl','rb'))['parts']['body'];os.makedirs('w/bin-6',exist_ok=True)
for kk,p in(('body',B),('head',h)):
    for k_,ty in dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4').items():
        v=np.asarray(p[k_]);R_=16384 if kk=='head' else 8192;v=np.round(v.astype(float)*R_)/R_ if k_=='P' else v;np.ascontiguousarray(v,ty).tofile('w/bin-6/%s.%s'%(kk,k_))
print('kinds',np.bincount(kl),'body',len(B['F']),'head',len(h['F']),'all',len(B['F'])+len(h['F']))
