# undent.py : her left shoulder as the right one is: the cloth no longer gives way where the plait lay. w/herbalist-b5.pkl -> w/herbalist-b6.pkl
from base import *
import pickle
q=pickle.load(open('w/herbalist-l3.pkl','rb'));u=np.unique(q['F'][q['mirror']]);n=len(q['P']);b4=pickle.load(open('w/herbalist-b4.pkl','rb'))['parts']['body'];D=pickle.load(open('w/herbalist-b5.pkl','rb'));b=D['parts']['body'];assert len(b['P'])==n+len(u)
d=q['P'][u]*[-1,1,1]-b4['P'][n:];print('dent, mm: most %.1f, corners %d'%(np.linalg.norm(d,axis=1).max()*1000,(np.linalg.norm(d,axis=1)>5e-4).sum()));b['P'][n:]=b['P'][n:]+d;pickle.dump(D,open('w/herbalist-b6.pkl','wb'))
