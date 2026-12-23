# align.py : the portrait laid on the head's own front view (raw, before it was set straight)
from gh import *
from PIL import Image
Pim=Image.open('/home/claude/wt/scene/ArcherPreview/src/v03/portraits/youth.webp').convert('RGBA');A=np.array(Pim)[...,3];im=np.array(Image.alpha_composite(Image.new('RGBA',Pim.size,(128,128,128,255)),Pim).convert('RGB'))[...,::-1].copy()
R=np.array([(-.06,1.0),(-.245,.945),(-.415,.51),(.405,.54),(.395,.683),(-.405,.635),(-.375,.775),(.345,.797),(0,.108),(-.135,.447),(.108,.466)]);Q=np.array([(590,48),(395,110),(248,552),(1072,480),(1052,340),(248,433),(270,290),(1000,228),(700,908),(540,595),(770,563)])/3+[180,0]
X=np.c_[R,np.ones(len(R))];C,_,_,_=np.linalg.lstsq(X,Q,rcond=None);print('residual px',np.abs(X@C-Q).max(0).round(1),C.round(1).tolist())
k=700;W0,H0=int(.95*k),int(1.05*k);H=Head()
a=np.stack([(H.P[:,0]+.475)*k,(1.02-H.P[:,1])*k,H.P[:,2]*k],1);Z,T,b=ras(a,H.F,W0,H0);fr=samp(H.tex,at(H.U,H.F,T,b));fr[T<0]=128
gx,gy=np.meshgrid((np.arange(W0)+.5)/k-.475,1.02-(np.arange(H0)+.5)/k)
def warp(C):m=np.stack([gx,gy,np.ones_like(gx)],-1)@C;return cv2.remap(im,m[...,0].astype('f4'),m[...,1].astype('f4'),cv2.INTER_CUBIC,borderValue=(128,128,128))
# finer: by the picture itself
g1=cv2.GaussianBlur(cv2.cvtColor(fr,cv2.COLOR_BGR2GRAY),(0,0),3);w0=warp(C);g2=cv2.GaussianBlur(cv2.cvtColor(w0,cv2.COLOR_BGR2GRAY),(0,0),3);M=np.eye(2,3,dtype='f4');hd=(gy>.12).astype('u1')
cc,M=cv2.findTransformECC(g1,g2,M,cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,200,1e-6),hd*255,5);print('ecc',cc,M.round(3).tolist())
w1=cv2.warpAffine(w0,M,(W0,H0),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP);fl=cv2.calcOpticalFlowFarneback(cv2.GaussianBlur(cv2.cvtColor(fr,cv2.COLOR_BGR2GRAY),(0,0),2),cv2.GaussianBlur(cv2.cvtColor(w1,cv2.COLOR_BGR2GRAY),(0,0),2),None,.5,4,31,5,7,1.5,0);fl=cv2.GaussianBlur(fl,(0,0),8);print('flow px',np.abs(fl).max().round(1),np.percentile(np.abs(fl),95).round(1))
yy,xx=np.mgrid[0:H0,0:W0].astype('f4');w2=cv2.remap(w1,xx+fl[...,0],yy+fl[...,1],cv2.INTER_LINEAR);cv2.imwrite('port-front.png',w2);np.savez('front.npz',k=k)
cv2.imwrite('al.jpg',row([fr,w2,(fr//2+w2//2)]),[1,88])
