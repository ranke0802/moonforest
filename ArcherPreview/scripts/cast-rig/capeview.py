import os,sys,cv2;from capeswing import *
import capeswing
kw=eval(sys.argv[1]);g=eval(sys.argv[2]);capeswing.G_.update(g);capeswing.swingpose.__defaults__=(dict(capeswing.G_),);wt=capeW(**kw);ims=[]
for t in(.08,.35,.6):
    _,_,Q=poke(wt,'Running',t);cx=Q[capeV].mean(0)
    for dg in((35,-35) if t<.5 else (35,)):u=cx[0]*np.cos(np.radians(dg))-cx[2]*np.sin(np.radians(dg));ims.append(draw(Q,dg,(u-.28,u+.28,cx[1]-.30,cx[1]+.26),k=420))
cv2.imwrite(sys.argv[3],np.hstack(ims))
