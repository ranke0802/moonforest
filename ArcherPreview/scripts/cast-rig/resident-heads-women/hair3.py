# hair3.py NAME [--look] : the hair of the generated head painted: tone and shine from the drawings (four sides), the lines between the locks from the model's own grooves and, where a drawing lies true, from it. Only hair changes. -> w/NAME-paint.png, w/NAME-hairmask.npy
from base import *
from texmap import texmap
from people import P as PEOPLE
from groove import field
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt
import time;t0=time.time();tick=lambda s:print('%5.1fs'%(time.time()-t0),s,flush=True)
who=sys.argv[1];C=PEOPLE[who];H=Head(HERE+'/'+C['head']);T=2048;H.tex=cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA);h,Q,p,n=texmap(H,T);F=H.F;nw=C['new'];u=nw['eye']-nw['chin'];rgb=H.tex[...,::-1].astype(float);tick('read')
# ---- which texels are hair: by colour; what is painted on the face itself (brows, eyes, mouth) is not
m=h&C['hair'](rgb);skin=h&(rgb[...,0]>225)&(p[...,2]>nw['front']-.75*u)&(rgb@LUM[::-1]>160)
g=140;lo=np.array([nw['mid']-.35,nw['chin']-.1]);ij=((p[...,:2][skin]-lo)/.7*g).astype(int);ok_=((ij>=0)&(ij<g)).all(1);ij=ij[ok_];zz=p[...,2][skin][ok_];num=np.zeros((g,g),'f4');den=np.zeros((g,g),'f4');np.add.at(num,(ij[:,1],ij[:,0]),zz);np.add.at(den,(ij[:,1],ij[:,0]),1.);zs=np.zeros((g,g),'f4');hv=np.zeros((g,g),'f4');w0=(den>0).astype('f4');v0=num/np.maximum(den,1)
for sg in(.8,2,4,8):w1=cv2.GaussianBlur(w0,(0,0),sg);k1=np.clip(w1*6,0,1)*(1-hv);zs+=cv2.GaussianBlur(v0*w0,(0,0),sg)/np.maximum(w1,1e-5)*k1;hv+=k1
zs/=np.maximum(hv,1e-4);at_=np.clip((p[...,:2]-lo)/.7*g-.5,0,g-1).astype('f4');zt=cv2.remap(zs,at_[...,0],at_[...,1],cv2.INTER_LINEAR);dz=p[...,2]-zt
for x,y,rx,ry in C['keep']:
    if y<nw['eye']-.05:m[(((p[...,0]-x)/rx)**2+((p[...,1]-y)/ry)**2<1)&(p[...,2]>nw['front']-.8*u)]=0;continue
    m[(((p[...,0]-x)/rx)**2+((p[...,1]-y)/ry)**2<1)&(dz<(C.get('browgap',.0025) if ry<.041 else .0085))&((rgb@LUM[::-1])<(C.get('keepdark',999) if ry<.041 else 999))&(p[...,2]>nw['front']-.8*u)]=0
lashes=cv2.dilate((h&(rgb@LUM[::-1]<88)).astype('u1'),np.ones((15,15)))>0
for x,y,rx,ry in C['eyes']:m[(((p[...,0]-x)/rx/1.15)**2+((p[...,1]-y-.01)/ry/1.05)**2<1)&(p[...,2]>nw['front']-.8*u)&(lashes|(rgb@LUM[::-1]<125))]=0
if 'nothair' in C:m&=~C['nothair'](p)
if C['other'] is not None:m&=~C['other'](rgb)
m=cv2.morphologyEx(m.astype('u1'),cv2.MORPH_CLOSE,np.ones((5,5)))>0;m&=h
nc,lab,s_,_=cv2.connectedComponentsWithStats(m.astype('u1'),connectivity=4);ok=s_[:,4]>40;ok[0]=0;m=ok[lab]
# small pieces by the eyes that hang together with no lock are lashes, not hair
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
tn=np.bincount(Q[h],minlength=len(F));tm=np.bincount(Q[m],minlength=len(F))/np.maximum(tn,1);ht=np.flatnonzero(tm>.5);_,wv=weld(H.P,2e-6);GG=wv[F[ht]];e_=np.concatenate([GG[:,[0,1]],GG[:,[1,2]]]);_,c_=cc(coo_matrix((np.ones(len(e_)),(e_[:,0],e_[:,1])),shape=(wv.max()+1,)*2),False);cn=np.bincount(c_[GG[:,0]],minlength=c_.max()+1);alone=np.zeros(len(F),bool);alone[ht]=cn[c_[GG[:,0]]]<150;alone|=(tm<=.5);ey=np.zeros(m.shape,bool)
for x,y,rx,ry in C['eyes']:ey|=(((p[...,0]-x)/rx/1.45)**2+((p[...,1]-y-.01)/ry/1.6)**2<1)&(p[...,1]<y+ry*1.05)
for x,y,rx,ry in C['keep']:
    if ry<.043 and y>nw['eye']:ey|=((p[...,0]-x)/rx/1.15)**2+((p[...,1]-y)/ry/1.15)**2<1
kl_=m&ey&alone[np.maximum(Q,0)]&(p[...,2]>nw['front']-.8*u);m&=~kl_;print('lashes taken for hair, given back: texels',int(kl_.sum()));np.save('w/%s-hairmask.npy'%who,m);tick('hair %.2f of it'%(m.sum()/h.sum()))
# ---- grooves: how much of the surface near a place stands above it (metres on the body)
S=C['S'];V=H.P*S;e=V[F];a=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2
ff='w/%s-field.npz'%who
if os.path.exists(ff) and '--fresh' not in sys.argv:fl=dict(np.load(ff))
else:
    X=p[h].astype(float)*S;N=n[h].astype(float);fl={}
    for r,step in((.0025,.0005),(.006,.0011),(.014,.0024)):v=np.zeros((T,T),'f4');v[h]=field(e,a,X,N,r,step);fl['r%d'%round(r*1e4)]=v;tick('groove %g mm'%(r*1000))
    np.savez(ff,**fl)
G=lambda x,s:cv2.GaussianBlur(np.asarray(x,'f4'),(0,0),s)
P=p[m].astype(float);N=n[m].astype(float);q={k:v[m].astype(float) for k,v in fl.items()};line=ss(*C.get('thinline',(.19,.29)),q['r25']);near=ss(.05,.30,q['r140'])
# crumbs of a line go: a groove is long
LI=np.zeros((T,T),'f4');LI[m]=line;nc,lab,s_,_=cv2.connectedComponentsWithStats((LI>.25).astype('u1'),connectivity=8);big=np.hypot(s_[:,2],s_[:,3])>=26;big[0]=1;kl=cv2.dilate((~big[lab]).astype('u1'),np.ones((5,5)))>0;line=line*~kl[m]
# ---- the four drawings: laid over by their outer edge, then bent by the edges of the hair
from scipy.optimize import minimize
NN=1024;SP=1.04;K=NN/SP;hm3=m.astype('f4')[...,None];fw=[];sheets=[]
for k,y in(('front',0),('left',90),('back',180),('right',-90)):
    im=cv2.imread('%s-%s.png'%(who,k));im=cv2.resize(im,(NN,NN),interpolation=cv2.INTER_AREA);bg=np.median(im[:20,:20],(0,1));d=(np.abs(im.astype(float)-bg).max(-1)>14).astype('u1');nc,l,st_,_=cv2.connectedComponentsWithStats(d);d=(l==1+st_[1:,4].argmax()).astype('u1')
    R=rot(y);Y=(H.P-[0,.5,0])@R.T;Z,Qv,Bv=ras(np.stack([Y[:,0]*K+NN/2,NN/2-Y[:,1]*K,Y[:,2]],1),F,NN,NN);on=(Qv>=0).astype('u1');uv=(H.U[F[np.maximum(Qv,0)]]*Bv[...,None]).sum(-2);mh=(samp(hm3,uv)[...,0]>.5)&(on>0)
    B1,B2=[cv2.resize(G(z,6),(256,256),interpolation=cv2.INTER_AREA) for z in(d,on)];tr=lambda q_,c=512,k_=100:np.array([[q_[0],0,c-c*q_[0]+q_[2]*k_],[0,q_[1],c-c*q_[1]+q_[3]*k_]],'f4')
    ax=lambda z:(np.flatnonzero(z.any(0))[[0,-1]],np.flatnonzero(z.any(1))[[0,-1]]);(x0,x1),(y0,y1)=ax(d);(X0,X1),(Y0,Y1)=ax(on);s0=(X1-X0)/(x1-x0);s1=(Y1-Y0)/(y1-y0);i0=[s0,s1,((X0+X1)/2-512-s0*((x0+x1)/2-512))/100,((Y0+Y1)/2-512-s1*((y0+y1)/2-512))/100]
    f=lambda q_:float(((cv2.warpAffine(B1,tr(q_,128,25),(256,256))-B2)[:232]**2).mean());o=minimize(f,i0,method='Nelder-Mead',options=dict(maxiter=300));w=cv2.warpAffine(im,tr(o.x),(NN,NN),flags=cv2.INTER_CUBIC,borderValue=tuple(bg.tolist()));dm=cv2.warpAffine(d,tr(o.x),(NN,NN))>0
    if k=='front':cv2.imwrite('w/%s-front.png'%who,w)
    dh=C['draw'](w[...,::-1].astype(float))&dm;dh=cv2.morphologyEx(cv2.morphologyEx(dh.astype('u1'),cv2.MORPH_OPEN,np.ones((3,3))),cv2.MORPH_CLOSE,np.ones((7,7)))>0
    # what is seen of the model with its own light, and the drawing: both as edges of hair plus darkness between locks
    lm=samp(np.concatenate([fl['r60'][...,None],fl['r140'][...,None]],-1),uv);gm=np.where(mh,255-190*np.clip(ss(.03,.3,lm[...,0]),0,1),0.)
    wl=w.astype(float)@LUM;ref=G(np.where(dh,wl,0),14)/np.maximum(G(dh,14),1e-3);gd=np.where(dh,(255+(np.minimum(wl-ref,0))*3).clip(65,255),0.)
    yy,xx=np.mgrid[0:NN,0:NN].astype('f4');flw=np.zeros((NN,NN,2),'f4')
    for sg,win,lim,sm in((9,91,34,26),(4,71,12,24),(2,61,5,22)):
        o_=cv2.remap(gd.astype('f4'),xx+flw[...,0],yy+flw[...,1],cv2.INTER_LINEAR);f_=cv2.calcOpticalFlowFarneback(G(gm,sg).clip(0,255).astype('u1'),G(o_,sg).clip(0,255).astype('u1'),None,.5,4,win,4,7,1.5,cv2.OPTFLOW_FARNEBACK_GAUSSIAN);f_=np.clip(G(f_,sm),-lim,lim);flw=f_+np.stack([cv2.remap(flw[...,i],xx+f_[...,0],yy+f_[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for i in(0,1)],-1)
    w_=cv2.remap(w,xx+flw[...,0],yy+flw[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);d_=cv2.remap(dh.astype('u1'),xx+flw[...,0],yy+flw[...,1],cv2.INTER_NEAREST)>0;iou=lambda a_,b_:(a_&b_).sum()/max((a_|b_).sum(),1);print('  ',k,'edge fit',o.x.round(3),'hair overlap %.3f -> %.3f'%(iou(dh,mh),iou(d_,mh)))
    core=cv2.erode(d_.astype('u1'),cv2.getStructuringElement(2,(9,9)))>0;ii=edt(~core,return_distances=False,return_indices=True);fill=w_[ii[0],ii[1]];soft=cv2.GaussianBlur(fill,(0,0),2.);w2=np.where(core[...,None],w_,soft).astype('u1');low=G(cv2.morphologyEx(w2,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(17,17))),6)
    sheets.append(np.hstack([w,np.where(mh[...,None],w2,gm[...,None].astype('u1'))]))
    Xs=(P-[0,.5,0])@R.T;us=(Xs[:,0]*K+NN/2).astype('f4');vs=(NN/2-Xs[:,1]*K).astype('f4');zi=cv2.dilate(Z.astype('f4'),np.ones((3,3)));zz=zi[np.clip(vs.astype(int),0,NN-1),np.clip(us.astype(int),0,NN-1)];vis=Xs[:,2]>zz-.010
    # what hangs loose and thin does not lie true: tone only, no lines of the drawing there
    wide=G(cv2.morphologyEx(cv2.morphologyEx((d_&mh).astype('u1'),cv2.MORPH_CLOSE,np.ones((9,9))),cv2.MORPH_OPEN,cv2.getStructuringElement(2,(45,45))),5)
    def g_(A,it=cv2.INTER_CUBIC):return np.concatenate([cv2.remap(A,us[None,j:j+30000]-.5,vs[None,j:j+30000]-.5,it,borderMode=cv2.BORDER_REPLICATE)[0] for j in range(0,len(us),30000)]).astype(float)
    fc=np.clip((N@R.T)[:,2],0,1);sure=g_(G(cv2.dilate(d_.astype('u1'),np.ones((5,5))),2),1);fw.append((ss(.18,.50,fc)*fc**3*vis*ss(.3,.9,sure)*(1.35 if y==0 else 1.),g_(w2.astype('f4')),g_(low.astype('f4')),ss(.5,1.,g_(wide,1))))
tick('drawings');cv2.imwrite('w/%s-reg.jpg'%who,cv2.resize(np.vstack([np.hstack(sheets[:2]),np.hstack(sheets[2:])]),None,fx=.45,fy=.45,interpolation=cv2.INTER_AREA))
ws=np.stack([z[0] for z in fw],1);best=ws.argmax(1);so=np.sort(ws,1);top=so[:,-1];wp=(ws/np.maximum(top,1e-9)[:,None])**4;wp/=wp.sum(1,keepdims=True)+1e-9;tone=sum(z[2]*wp[:,[i]] for i,z in enumerate(fw));ln=np.stack([z[1]-z[2] for z in fw],1)[np.arange(len(P)),best];lead=1-so[:,-2]/np.maximum(top,1e-9);keep=ss(.06,.34,lead)*ss(.08,.26,top)*C.get('lines',(1.,.45,.8,.45))[0]
keep*=np.array(C.get('trust',(1.,.55,.85,.55)))[best]*np.stack([z[3] for z in fw],1)[np.arange(len(P)),best];has=ss(.07,.24,top);good=top>.24;i_=np.flatnonzero(good)[::11];t=cKDTree(P[i_]);dd,j=t.query(P[~good],k=24);r=tone[i_][j];lm=r@LUM;o=np.argsort(lm,1)[:,6:16];med=np.median(tone[good],0);tn=tone.copy();tn[~good]=np.take_along_axis(r,o[...,None],1).mean(1)*.3+med*.7;tone=tone*has[:,None]+tn*(1-has[:,None])
wide_=np.stack([z[3] for z in fw],1)[np.arange(len(P)),best]*has;tone=tone*(.35+.65*wide_)[:,None]+med*(.65*(1-wide_))[:,None]
tl=(tone@LUM)/(med@LUM);tl=1+(tl-1)*wide_;tl=np.where(tl<1,1-ss(.08,.40,1-tl)*C.get('shade',.14),np.minimum(tl,1.26))[:,None];tone=med*tl*(1-.3*ss(1.02,1.2,tl))+tone*.3*ss(1.02,1.2,tl)   # (skin beside a lock tints nothing)
want=np.array(C.get('tone',med[::-1]),float)[::-1];k=want/med;print('hair of the drawings R,G,B',med[::-1].round(),'made',want[::-1].round(),'| seen by a drawing %.2f, its lines on %.2f'%(good.mean(),(keep>.4).mean()))
INK=np.array(C['ink'],float)[::-1];drawn=(tone+ln*keep[:,None])*k
# the grain of the drawings' paper goes, the edges of shine and shade stay
DI=np.zeros((T,T,3),'f4');DI[m]=drawn;f_=edt(~m,return_distances=False,return_indices=True);DI=DI[f_[0],f_[1]].clip(0,255).astype('u1')
for _ in range(3):DI=cv2.bilateralFilter(DI,9,16,4)
drawn=DI[m].astype(float);al=C.get('groove',.80)*(1-.55*keep);c=drawn*(1-C.get('near',.06)*near*(1-.6*keep))[:,None];col=c+(np.minimum(INK,c)-c)*(al*line)[:,None]
out=H.tex.astype('f4').copy();mk=np.clip(G(m,.7)/np.maximum(G(h,.7),1e-3),0,1)*m;full=out.copy();full[m]=col;out=out*(1-mk[...,None])+full*mk[...,None]
ii=edt(~h,return_distances=False,return_indices=True);ds=edt(~h);rim=(~h)&(ds<9);out[rim]=out[ii[0][rim],ii[1][rim]];out=out.clip(0,255).round().astype('u1');cv2.imwrite('w/%s-paint.png'%who,out);tick('painted')
if '--look' in sys.argv:
    H.tex=out;a=(0,.5,0);grid([[view([H],y,0,1.04,a,640,light=.0,back=1.) for y in(0,45,90)],[view([H],y,q_,1.04,a,640,light=.0,back=1.) for y,q_ in((180,0),(-45,0),(20,55))]],'w/%s-paint.jpg'%who);tick('look')
