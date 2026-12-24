# review pictures only: the model with the lines that show from one yaw baked in as a third body
from gh import *
import base64
w=json.load(open('lines-w.json'));parts=json.load(open('parts.json'));M=Glb('/home/claude/faces/r3/youth.glb');h=M.names.index('mixamorig:Head');b64=lambda a,t:base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
for nm,rows in(('L',(1,3)),('R',(0,2))):
    P,F,n=[],[],0
    for k in rows:
        r=w['rows'][k];a=np.array(r['a']);i=np.array(r['i']);i=i[a[i].min(1)>(.12 if k>1 else .3)];p=np.array(r['p']);P.append(p);F+=[i+n,i[:,::-1]+n];n+=len(p)
    P=np.concatenate(P);F=np.concatenate(F);n=len(P);Z=np.zeros((n,4));J=Z.copy();J[:,0]=h;W=Z.copy();W[:,0]=1
    json.dump(parts+[dict(P=b64(P,'<f4'),N=b64(np.tile([0,.3,.95],(n,1)),'<f4'),U=b64(np.tile([.001,.001],(n,1)),'<f4'),J=b64(J,'<u2'),W=b64(W,'<f4'),F=b64(F,'<u2'))],open(f'parts-{nm}.json','w'))
