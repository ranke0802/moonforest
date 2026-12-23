# lines.py : for the review picture only: the model with one of the two nose lines as a third body (in the game nose-line.js shows the one away from the camera)
from gh import *
import pickle,base64
spec,B=pickle.load(open('nose.pkl','rb'));parts=json.load(open('parts.json'));M=Glb('/home/claude/faces/r3/youth.glb');h=M.names.index('mixamorig:Head');b64=lambda a,t:base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
for k in('left','right'):
    L=spec[k];P=np.array(L['p']).reshape(-1,3);P=(np.c_[P,np.ones(len(P))]@B.T)[:,:3];n=len(P);a=np.array(L['a']);Z=np.zeros((n,4));J=Z.copy();J[:,0]=h;Wt=Z.copy();Wt[:,0]=1;P[:,2]+=.0004;keepi=np.array(L['i']).reshape(-1,3);keepi=keepi[(a[keepi].mean(1)>.30)]
    F=np.concatenate([keepi,keepi[:,::-1]]);json.dump(parts+[dict(P=b64(P,'<f4'),N=b64(np.tile([0,.3,.95],(n,1)),'<f4'),U=b64(np.tile([.001,.001],(n,1)),'<f4'),J=b64(J,'<u2'),W=b64(Wt,'<f4'),F=b64(F,'<u2'))],open(f'parts-{k}.json','w'))
