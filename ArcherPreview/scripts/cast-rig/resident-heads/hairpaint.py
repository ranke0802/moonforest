# hairpaint.py NAME : the hair of the drawing (front, left, back, right: bent onto the model by w/warp2.py) on the hair of the model, and on nothing else. -> w/NAME-hair.npz (colour R,G,B and how much of it, by texel)
from base import *
from cast import CAST
from texmap import texmap,hairmask
from scipy.spatial import cKDTree
who=sys.argv[1];C=CAST[who];H=Head(C['head']);T=2048;H.tex=cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA);h,Q,p,n=texmap(H,T);m=hairmask(H.tex,h,p,C);W=np.load('w/%s-warped.npz'%who);N=1024;K=N/1.04
P=p[m].astype(float);Nn=n[m].astype(float);col=np.zeros((len(P),3));sw=np.zeros(len(P));fw=[]
for k,y in(('front',0),('left',90),('back',180),('right',-90)):
    R=rot(y);X=(P-[0,.5,0])@R.T;Y=(H.P-[0,.5,0])@R.T;S=2;Z,_,_=ras(np.stack([Y[:,0]*K*S+N*S/2,N*S/2-Y[:,1]*K*S,Y[:,2]],1),H.F,N*S,N*S);u,v=X[:,0]*K+N/2,N/2-X[:,1]*K;zi=cv2.dilate(Z.astype('f4'),np.ones((3,3)));zz=zi[np.clip((v*S).astype(int),0,N*S-1),np.clip((u*S).astype(int),0,N*S-1)];seen=X[:,2]>zz-.012
    a=W[k+'_h'];im=W[k];lum=im@LUM;a=a&~(cv2.dilate((lum>C.get('hairlum',165)).astype('u1'),np.ones((5,5)))>0);core=cv2.erode(a.astype('u1'),cv2.getStructuringElement(2,(9,9)));
    # what hangs loose at the sides of the two side pictures did not find its place: front and back have it
    ins=cv2.GaussianBlur(core.astype('f4'),(0,0),1.5)
    if k in('left','right'):sk=cv2.morphologyEx(core,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(61,61)));ins*=cv2.GaussianBlur(sk.astype('f4'),(0,0),6)
    q=np.stack([u,v],1).astype('f4');g=lambda A,i=cv2.INTER_CUBIC:np.concatenate([cv2.remap(A,q[j:j+30000][None,:,0]-.5,q[j:j+30000][None,:,1]-.5,i,borderMode=cv2.BORDER_REPLICATE)[0] for j in range(0,len(q),30000)])
    f=np.clip((Nn@R.T)[:,2],0,1);w=ss(.12,.5,f)*f**5*(1.25 if k=='front' else 1.)*seen*ss(.3,.95,g(ins,cv2.INTER_LINEAR))*(1. if k in('front','back') else .8);# (the same picture without its lines: closed over, then soft)
    ha=a.astype('u1');inside=np.where(a[...,None],im,np.array([68,78,106])).astype('u1');low_=cv2.GaussianBlur(cv2.morphologyEx(inside,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(13,13))),(0,0),7)
    fw.append((w,g(im.astype('f4')).astype(float)[:,::-1],g(low_.astype('f4')).astype(float)[:,::-1]))
ws=np.stack([a[0] for a in fw],1);so=np.sort(ws,1);sw=so[:,-1];wp=(ws/np.maximum(sw,1e-12)[:,None])**2;wp/=wp.sum(1,keepdims=True)+1e-12;soft=sum(b[2]*wp[:,[i]] for i,b in enumerate(fw));best=ws.argmax(1);line=np.stack([b[1]-b[2] for b in fw],1)[np.arange(len(P)),best]
# one picture a place. Where two claim it alike their lines cross and break: there only the tone stays, and the form's own lines (the ink) do the drawing
sure=ss(.05,.38,1-so[:,-2]/np.maximum(sw,1e-12))*ss(.004,.05,sw);firm=ss(.58,.80,np.maximum(np.where((best==0)&(ws[:,0]>.004),Nn[:,2],0),np.where((best==2)&(ws[:,2]>.004),-Nn[:,2],0)));side_=np.maximum(np.where((best==1)&(ws[:,1]>.004),Nn[:,0],0),np.where((best==3)&(ws[:,3]>.004),-Nn[:,0],0));firm=np.maximum(firm,ss(.50,.72,side_)*C.get('sides',0));sure=np.maximum(sure,firm);nw_=C['new'];beard=(P[:,1]<nw_['eye']-.2*(nw_['eye']-nw_['chin']))&(P[:,2]>nw_['front']-.30)&C.get('beard',False);sure=np.where(beard,np.maximum(sure,.9*ss(.004,.02,sw)),sure);line*=sure[:,None]*C.get('ink',1.)
# short dark pieces standing alone go too: a lock's line is long
LI=np.zeros((T,T),'f4');LI[m]=line@LUM[::-1];dk=(LI<-7).astype('u1');nn_,lab,st_,_=cv2.connectedComponentsWithStats(dk,connectivity=8);long_=np.hypot(st_[:,2],st_[:,3]);short=(long_<C.get('short',110));short[0]=0;kill=cv2.GaussianBlur(cv2.dilate(short[lab].astype('u1'),np.ones((5,5))).astype('f4'),(0,0),1.3);line*=(1-np.clip(kill*1.3,0,1)[m]*(1-np.maximum(firm,beard)))[:,None];print('lines kept on %.2f of it, short pieces gone'%(sure>.5).mean(),int(short.sum()))
col=(soft+line)*sw[:,None]
has=ss(0.00002,.0006,sw);c=col/np.maximum(sw,1e-9)[:,None];good=sw>.0006
# the rest takes the tone that lies next to it, without its lines
i=np.flatnonzero(good)[::7];t=cKDTree(P[i]);dd,j=t.query(P[~good] if (~good).any() else P[:1],k=40);cc=soft[i][j];l=cc@LUM[::-1];o=np.argsort(l,1)[:,14:30];fill=np.take_along_axis(cc,o[...,None],1).mean(1);full=c.copy();full[~good]=fill;mix=np.where(good)[0]
full=np.where(good[:,None],c*has[:,None]+full*(1-has[:,None]),full)
print('painted by the drawing %.2f of the hair, tone R,G,B'%good.mean(),np.median(full[good],0).round());full=full*np.array(C.get('hair',(1,1,1)))
out=np.zeros((T,T,3),'f4');out[m]=full;ma=m.astype('f4');np.savez_compressed('w/%s-hair.npz'%who,c=out.clip(0,255).round().astype('u1'),m=m,g=np.where(m,0,0).astype('u1'))
t2=H.tex.copy();t2[m]=out[m][:,::-1].clip(0,255);H.tex=t2;grid([[view([H],y,q_,s,a,600,light=.0) for y,q_,s,a in((0,0,1.02,(0,.5,0)),(45,0,1.02,(0,.5,0)),(90,0,1.02,(0,.5,0)))],[view([H],y,q_,s,a,600,light=.0) for y,q_,s,a in((180,0,1.02,(0,.5,0)),(-45,0,1.02,(0,.5,0)),(-135,20,1.02,(0,.5,0)))]],'w/%s-hair.jpg'%who)
