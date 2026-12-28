# see.py NAME full|thin out.jpg [views] : what is packed, drawn plainly
from base import *
import pickle
def load(who,stage='full'):
    d=pickle.load(open(HERE+'/w/%s-%s.pkl'%(who,stage),'rb'));out=[]
    for k in('body','head'):
        x=M_();q=d['parts'][k];x.__dict__.update(q);x.tex=cv2.imread(DUMP+d['C']['dump']+'/tex0.png') if k=='body' else cv2.imread(HERE+'/w/%s-head.png'%who);out.append(x)
    return out,d
if __name__=='__main__':
    p,_=load(sys.argv[1],sys.argv[2]);a=(0,p[1].P[:,1].max()-.17,0);s=.40
    r=[view(p,y,q,s,a,640,light=.15) for y,q in((0,0),(45,0),(90,0),(180,0))];z=[view(p,y,q,.24,(0,p[1].P[:,1].min()+.02,0),640,light=.2) for y,q in((0,10),(60,10),(180,15),(-150,25))];grid([r,z],sys.argv[3])
