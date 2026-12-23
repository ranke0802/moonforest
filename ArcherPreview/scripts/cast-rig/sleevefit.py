# sleevefit.py : the inner side of Elena's sleeves lies flat between arm and skirt (2026-12-23). The cone of the sleeve had been cut round, so with the arm hanging
# its inner third stood 3 to 5 cm in the skirt and in the bag's scroll. What is squeezed is what was inside the skirt anyway: from ahead, from the side and
# from behind she looks as painted. In glbout.py after the sleeves' weights; the points move, nobody's weights do.
import os
import numpy as np
from sleevew import bones,SIDES,ss
# metres from the forearm's middle line toward the body: where the cloth begins to give way, and the most that is left of it
FROM,MOST=.017,.031
# what nobody sees is thinner than what covers it (poke.py): her arm in the sleeve to just above the cuff, the sleeve under the cape; and the cuff keeps
# clear of the wrist on its outer side too, where it lay on the skin
ARM,UPPER,CUFF=[float(x) for x in os.environ.get('SLEEVE','.012,.66,.026').split(',')]
def room(P,R,pt,m,s,l,sg,A,E,ua,u):
    def pull(k,ax,o,new):
        p=R[k]-o;t=p@ax;q=p-t[:,None]*ax;r=np.linalg.norm(q,axis=1)+1e-9;d=q*(new(t,r)/r-1)[:,None];P[k]+=d;R[k]+=d
    k=np.flatnonzero((pt==22)&(R[:,0]*sg>0));pull(k,u,E,lambda t,r:np.where(r>ARM,ARM+(r-ARM)*ss(.13,.185,t),r))
    up=m[(R[m]-E)@ua<-.02];pull(up,ua,E,lambda t,r:r*(1-(1-UPPER)*ss(-.035,-.085,t)*ss(-.24,-.17,t)))
    k=m[((R[m]-E)@u>.05)];lin=(pt[k]==8)*.002;pull(k,u,E,lambda t,r:np.maximum(r,r+(CUFF-lin-r)*ss(.07,.13,t)*(r<CUFF-lin)))
def fit(B,BB,name):
    P,R,pt=B['P'],B['rest'],np.rint(B['part']).astype(int)
    for s,l,sg in SIDES:
        A,E,H,ua,u,b=bones(BB,name,s);n=np.array([-sg,0,0.]);n-=n@u*u;n/=np.linalg.norm(n);m=np.flatnonzero(np.isin(pt,(2,8))&(R[:,0]*sg>0));p=R[m]-E;t=p@u;e=p@n;w=ss(-.075,.045,t);inner=(pt[m]==8)*.0025
        e2=np.where(e>FROM,FROM+(MOST-inner-FROM)*np.tanh((e-FROM)/(MOST-inner-FROM)),e);d=(e2-e)*w;P[m]+=n*d[:,None];R[m]+=n*d[:,None]
        room(P,R,pt,m,s,l,sg,A,E,ua,u)
        print('sleeve',l,'drawn in',(d<-.002).sum(),'corners, most %.1f cm'%(-d.min()*100))
