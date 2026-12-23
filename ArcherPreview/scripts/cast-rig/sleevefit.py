# sleevefit.py : the inner side of Elena's sleeves lies flat between arm and skirt (2026-12-23). The cone of the sleeve had been cut round, so with the arm hanging
# its inner third stood 3 to 5 cm in the skirt and in the bag's scroll. What is squeezed is what was inside the skirt anyway: from ahead, from the side and
# from behind she looks as painted. In glbout.py after the sleeves' weights; the points move, nobody's weights do.
import numpy as np
from sleevew import bones,SIDES,ss
# metres from the forearm's middle line toward the body: where the cloth begins to give way, and the most that is left of it
FROM,MOST=.017,.031
def fit(B,BB,name):
    P,R,pt=B['P'],B['rest'],np.rint(B['part']).astype(int)
    for s,l,sg in SIDES:
        A,E,H,ua,u,b=bones(BB,name,s);n=np.array([-sg,0,0.]);n-=n@u*u;n/=np.linalg.norm(n);m=np.flatnonzero(np.isin(pt,(2,8))&(R[:,0]*sg>0));p=R[m]-E;t=p@u;e=p@n;w=ss(-.075,.045,t);inner=(pt[m]==8)*.0025
        e2=np.where(e>FROM,FROM+(MOST-inner-FROM)*np.tanh((e-FROM)/(MOST-inner-FROM)),e);d=(e2-e)*w;P[m]+=n*d[:,None];R[m]+=n*d[:,None]
        print('sleeve',l,'drawn in',(d<-.002).sum(),'corners, most %.1f cm'%(-d.min()*100))
