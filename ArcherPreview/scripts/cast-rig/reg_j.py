from bakelib import *
d=np.load('../tripo/bake/jr.npz');P=d['POSITION']*100;U=d['TEXCOORD_0'];I=d['I'];tex=cv2.imread('../tripo/bake/jr-tex.png')
a=cv2.imdecode(np.fromfile('../tripo/out/joachim_1_portrait_원화.png','u1'),1);sc=1175.;cx,cy=519.,1998.;H,W=1024,1024
g=lambda q:cv2.GaussianBlur(cv2.createCLAHE(3,(8,8)).apply(cv2.cvtColor(q,cv2.COLOR_BGR2GRAY)),(0,0),1.6).astype('f4')
px=np.c_[cx+P[:,0]*sc,cy-P[:,1]*sc,P[:,2]];i,b,z=ras(px,I,W,H);uv=interp(U,I,i,b)*4096;c=sample(tex,uv[...,0],uv[...,1]);c[i<0]=255;c=np.clip(c,0,255).astype('u1');inside=(i>=0).astype('f4')
G1=g(c);G2=g(a);yy,xx=np.mgrid[0:H,0:W].astype('f4')
def match(G2w,hw,R,st,vmin,tol,s1,s2):
    gx=np.zeros((H//st+1,W//st+1,2),'f4');gw=np.zeros(gx.shape[:2],'f4');G1p=cv2.copyMakeBorder(G1,hw+R,hw+R,hw+R,hw+R,cv2.BORDER_REPLICATE);G2p=cv2.copyMakeBorder(G2w,hw+R,hw+R,hw+R,hw+R,cv2.BORDER_REPLICATE)
    for r in range(0,H,st):
        for q in range(0,W,st):
            if inside[r,q]<.5:continue
            y=r+hw+R;x=q+hw+R;T=G1p[y-hw:y+hw+1,x-hw:x+hw+1]
            if T.std()<9:continue
            m2=cv2.matchTemplate(G2p[y-hw-R:y+hw+R+1,x-hw-R:x+hw+R+1],T,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(m2)
            if v<vmin or l[0] in(0,2*R) or l[1] in(0,2*R):continue
            gx[r//st,q//st]=(l[0]-R,l[1]-R);gw[r//st,q//st]=(v-vmin+.05)*min(T.std(),40)
    for _ in range(3):
        for r,q in np.argwhere(gw>0):
            r0,r1,q0,q1=max(0,r-4),r+5,max(0,q-4),q+5;k=gw[r0:r1,q0:q1]>0;md=np.median(gx[r0:r1,q0:q1][k],0)
            if np.abs(gx[r,q]-md).max()>tol or k.sum()<8:gw[r,q]=0
    num=cv2.GaussianBlur(gx*gw[...,None],(0,0),s1);den=cv2.GaussianBlur(gw,(0,0),s1)+1e-5;n3=cv2.GaussianBlur(gx*gw[...,None],(0,0),s2);d3=cv2.GaussianBlur(gw,(0,0),s2)+1e-6
    mix=np.clip(den/1.5,0,1)[...,None];fg=num/den[...,None]*mix+n3/d3[...,None]*(1-mix)
    fl=cv2.resize(fg,(fg.shape[1]*st,fg.shape[0]*st),interpolation=cv2.INTER_LINEAR);M=np.float32([[1,0,-st/2+.5],[0,1,-st/2+.5]]);conf=cv2.resize(den,(fg.shape[1]*st,fg.shape[0]*st));print('kept',(gw>0).sum(),'max',np.abs(gx[gw>0]).max(0));return cv2.warpAffine(fl,M,(W,H),borderMode=cv2.BORDER_REPLICATE),cv2.warpAffine(conf,M,(W,H),borderMode=cv2.BORDER_REPLICATE)
f1,_=match(G2,60,44,14,.45,9,3.5,14)
w1=cv2.remap(G2,xx+f1[...,0],yy+f1[...,1],cv2.INTER_LINEAR)
f2,conf=match(w1,26,12,9,.42,3,2.6,10)
fl=f2+cv2.remap(f1,xx+f2[...,0],yy+f2[...,1],cv2.INTER_LINEAR)
wr=cv2.remap(a,xx+fl[...,0],yy+fl[...,1],cv2.INTER_LINEAR);wr[i<0]=255
# how well it agrees in the end, locally
A=g(wr);B=G1;m=lambda q:cv2.GaussianBlur(q,(0,0),9);ma,mb=m(A),m(B);cc=(m(A*B)-ma*mb)/np.sqrt(np.maximum(m(A*A)-ma*ma,20)*np.maximum(m(B*B)-mb*mb,20))
np.savez('reg-jf.npz',fl=fl,cx=cx,cy=cy,sc=sc,w=W,h=H,cc=cc.astype('f4'),conf=conf)
cv2.imwrite('/tmp/s.jpg',np.hstack([c,wr,cv2.applyColorMap((np.clip(cc,0,1)*255).astype('u1'),2)]))
