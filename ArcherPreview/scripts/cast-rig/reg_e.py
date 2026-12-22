# how the painting lies on the model: render the T pose, find the small shifts between the two
from bakelib import *
d=np.load('../tripo/bake/e.npz');P=d['POSITION'];U=d['TEXCOORD_0'];I=d['I'];tex=cv2.imread('../tripo/bake/e-tex.png')
S=2;out={}
for side,f in(('f','../tripo/out/elena_1_front_원화.png'),('b','../tripo/out/elena_2_back_원화.png')):
    a=cv2.imdecode(np.fromfile(f,'u1'),1);h,w=a.shape[:2];bg=np.median(a[:40].reshape(-1,3),0);df=np.abs(a.astype(int)-bg).sum(2);m=cv2.morphologyEx((df>26).astype('u1'),cv2.MORPH_OPEN,np.ones((3,3)));n,l,st,_=cv2.connectedComponentsWithStats(m);k=1+st[1:,4].argmax();x0,y0,bw,bh=st[k,:4]
    print(side,(w,h),'art box',x0,y0,bw,bh)
    sg=1 if side=='f' else -1;X=P[:,0]*sg;sc=bh/P[:,1].max();print('px/m by height',sc,'by width',bw/(X.max()-X.min()))
    sc=(sc+bw/(X.max()-X.min()))/2;cx=x0+bw/2-sc*(X.max()+X.min())/2;cy=y0+bh
    px=np.c_[(cx+X*sc)*S,(cy-P[:,1]*sc)*S,P[:,2]*sg];i,b,z=ras(px,I,w*S,h*S)
    uv=interp(U,I,i,b)*2048;c=sample(tex,uv[...,0],uv[...,1]);c[i<0]=bg
    A=cv2.resize(a,(w*S,h*S),interpolation=cv2.INTER_CUBIC);A2=A.copy()
    def g(im):
        q=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY);return cv2.createCLAHE(3,(12,12)).apply(q)
    inside=(i>=0).astype('f4');G1=g(c).astype('f4');G2=g(A).astype('f4');R=14;st=10;hw=26;H,W0=inside.shape
    G1=cv2.GaussianBlur(G1,(0,0),1.2);G2=cv2.GaussianBlur(G2,(0,0),1.2);gx=np.zeros((H//st+1,W0//st+1,2),'f4');gw=np.zeros(gx.shape[:2],'f4')
    for r in range(0,H,st):
        for q in range(0,W0,st):
            if inside[r,q]<.5 or r-hw-R<0 or q-hw-R<0 or r+hw+R>=H or q+hw+R>=W0:continue
            T=G1[r-hw:r+hw+1,q-hw:q+hw+1];sd=T.std()
            if sd<9:continue
            m2=cv2.matchTemplate(G2[r-hw-R:r+hw+R+1,q-hw-R:q+hw+R+1],T,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(m2)
            if v<.45 or l[0] in(0,2*R) or l[1] in(0,2*R):continue
            gx[r//st,q//st]=(l[0]-R,l[1]-R);gw[r//st,q//st]=(v-.4)*min(sd,40)
    # neighbours decide: a shift far from the local median is thrown away
    for _ in range(2):
        for r,q in np.argwhere(gw>0):
            r0,r1,q0,q1=max(0,r-4),r+5,max(0,q-4),q+5;k=gw[r0:r1,q0:q1]>0;md=np.median(gx[r0:r1,q0:q1][k],0)
            if np.abs(gx[r,q]-md).max()>2.5:gw[r,q]=0
    sg2=3.0;num=cv2.GaussianBlur(gx*gw[...,None],(0,0),sg2);den=cv2.GaussianBlur(gw,(0,0),sg2)+1e-5
    n3=cv2.GaussianBlur(gx*gw[...,None],(0,0),14);d3=cv2.GaussianBlur(gw,(0,0),14)+1e-6;far=n3/d3[...,None];mix=np.clip(den/2.0,0,1)[...,None];fg=num/den[...,None]*mix+far*(1-mix)
    fl=cv2.resize(fg,(fg.shape[1]*st,fg.shape[0]*st),interpolation=cv2.INTER_LINEAR);M=np.float32([[1,0,-st/2+.5],[0,1,-st/2+.5]]);fl=cv2.warpAffine(fl,M,(W0,H),borderMode=cv2.BORDER_REPLICATE)
    print('kept',(gw>0).sum())
    mag=np.hypot(*np.moveaxis(fl,2,0))[i>=0]/S;print('shift px median',np.median(mag),'95%',np.percentile(mag,95))
    yy,xx=np.mgrid[0:h*S,0:w*S].astype('f4');W=cv2.remap(A,xx+fl[...,0],yy+fl[...,1],cv2.INTER_LINEAR);W[i<0]=255
    cv2.imwrite(f'reg-{side}.jpg',np.hstack([c,W,A]));np.savez(f'reg-{side}.npz',fl=fl/S,cx=cx,cy=cy,sc=sc,w=w,h=h,z=z,i=i)
