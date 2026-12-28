import sys;sys.path.insert(0,'/home/claude/heads2')
from base import *
for w,e in(('orban',.525),('smith',.555),('valtan',.50)):
    H=Head(HERE+'/%s-tripo.glb'%w);H.tex=cv2.resize(H.tex,(2048,2048),interpolation=cv2.INTER_AREA)
    a=(0,e-.02,0);r=[lined(view([H],0,0,.5,a,1000,light=0),.5,a,.05),lined(view([H],90,0,.7,(0,.45,-.1),1000,light=.15),.7,(0,.45,-.1),.05)];cv2.imwrite('w/fg-%s.jpg'%w,np.concatenate(r,1),[1,88])
