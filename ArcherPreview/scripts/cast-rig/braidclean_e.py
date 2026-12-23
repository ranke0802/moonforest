# braidclean_e.py in.png out.png : pixel noise on Elena's braid (where the painting shows cloth between the locks) made one soft shade of hair;
# and two stray flecks on her dress and strap (body picture) painted over
import pickle,numpy as np,cv2,sys
from j_touch import texels
M=pickle.load(open('e-mesh.pkl','rb'));S=M['head'];T=cv2.imread('e-tex-head.png');pt=np.rint(S['part']).astype(int);pos,nor,prt=texels(S,T,pt==9);ok=~np.isnan(pos[...,0])
g=T.astype('f4');flt=cv2.GaussianBlur(ok.astype('f4'),(0,0),1);med3=cv2.medianBlur(T,3).astype("f4");hf=np.abs(g-med3).max(-1)*ok;den=cv2.blur((hf>22).astype("f4"),(11,11));bad=(den>.12)&ok
bad=cv2.dilate(bad.astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))>0;bad&=ok;print('noisy texels',bad.sum(),'of',ok.sum())
good=ok&~bad;hair=good&(T.max(-1)>150);K=cv2.GaussianBlur;w=hair.astype('f4');fill=K(g*w[...,None],(0,0),9)/np.maximum(K(w,(0,0),9),1e-3)[...,None];md=cv2.medianBlur(T,21).astype('f4');fill=np.minimum(fill,md*.35+fill*.65)
a=K(bad.astype('f4'),(0,0),1.6)[...,None];O=T.copy();o=(g*(1-a)+fill*a).clip(0,255).astype('u1');O[ok]=o[ok];cv2.imwrite('e-tex-head.png',O);cv2.imwrite('/tmp/bad.jpg',cv2.resize((bad*255).astype('u1'),(700,700)))
