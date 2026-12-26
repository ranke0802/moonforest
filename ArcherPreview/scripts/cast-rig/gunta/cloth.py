# cloth.py : of the painted body only the clothes are kept; head, hat, hair, neck and arms are the old picture again.
import numpy as np,cv2
from scipy.ndimage import gaussian_filter as G
O='/home/claude/gunta/';Z=np.load(O+'bake.npz');a=cv2.imread('/home/claude/npcfaces/d/driver/tex0.png').astype('f4');b=cv2.imread(O+'body.png').astype('f4');P=Z['pa'];ok=np.isfinite(P[...,0]);ha=np.nan_to_num(Z['ha'])
rb,rg,l=a[...,2]-a[...,0],a[...,2]-a[...,1],a@np.array([.114,.587,.299],'f4');skin=(rg>22)&(rb>48)&(l>112)
keep=(ha>.35)|skin;keep=cv2.dilate(cv2.morphologyEx(keep.astype('u1'),cv2.MORPH_OPEN,np.ones((5,5))),np.ones((9,9))).astype('f4');keep=np.maximum(G(keep,2),((ha>.35)&ok).astype('f4'))[...,None]
o=a*keep+b*(1-keep);cv2.imwrite(O+'body-cloth.png',o.clip(0,255).round().astype('u1'));print('old kept',keep[ok].mean())
