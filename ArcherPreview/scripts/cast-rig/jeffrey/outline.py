from gh import *
import pickle
from scipy.ndimage import distance_transform_edt as edt
d=pickle.load(open('geo2.pkl','rb'));V=d['V'].astype('f4');k=4000;W0=int(.30*k);H0=int(.34*k)
def sil(F,y):
    R=turn(V,y);Z,Q,_=ras(np.stack([(R[:,0]+.15)*k,(1.87-R[:,1])*k,R[:,2]*k],1),F.astype('i4'),W0,H0);return Q>=0
for y in(0,45,-45,90,-90):
    a,b=sil(d['F1'],y),sil(d['G'],y);x=a^b;ea=edt(~(a^cv2.erode(a.astype('u1'),np.ones((3,3),'u1')).astype(bool)));w=(ea[x].max()/k*1000) if x.any() else 0;print(y,'deg: outline differs at most %.2f mm; area %.3f %%'%(w,100*x.sum()/a.sum()))
