# nose3.py : from ridge.pkl: the two ridge lines in the space of the Head joint -> jeffrey-nose.json, nose.pkl
from gh import *
import pickle
S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575;rows,crest,dep,hv,k=pickle.load(open('ridge.pkl','rb'));g=(rows[:,0]<.409);r=rows[g];cr=crest[g]
gx=cv2.Sobel(dep,cv2.CV_64F,1,0,ksize=5)/128*k;gy=-cv2.Sobel(dep,cv2.CV_64F,0,1,ksize=5)/128*k
fx=np.polyfit(r[:,0],r[:,1],2);fc=np.polyfit(r[:,0],cr,1);M=Glb('/home/claude/faces/r3/youth.glb');ib=M.acc(M.j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)[M.names.index('mixamorig:Head')].astype(float)
tone=np.median(r[r[:,3]<.72][:,4:7],0)[::-1];print('tone rgb',tone);spec=dict(color=[round(float(c),4) for c in(tone/255)**2.2],art=1,front=.12);n=30
# seen from his right side the picture's own line shows (the module calls that side 'left': the one away from the camera), from his left its mirror
for key,mir in(('left',0),('right',1)):
    P,N,A,I=[],[],[],[]
    for i,y in enumerate(np.linspace(.409,.339,n)):
        t=i/(n-1);x=np.polyval(fx,y);c=np.polyval(fc,y);x=2*c-x if mir else x;al=np.interp(t,[0,.12,.35,.7,1],[.25,.75,1,.6,.12]);w=.0012*(1-.35*t)
        for q,a in((-1,0),(-.4,1),(.4,1),(1,0)):
            X=x+q*w;R,C=int(round((.48-y)*k)),int(round((X+.12)*k));nn=np.array([-gx[R,C],-gy[R,C],1.]);nn/=np.linalg.norm(nn);p=np.array([X*S+MID,(y-eye)*S+EYE,hv[R,C]*S+Z0])+nn*.0007;P.append((ib@np.r_[p,1])[:3]);N.append(ib[:3,:3]@nn/np.linalg.norm(ib[:3,:3]@nn));A.append(a*al)
        if i:
            for j in range(3):a_,b_=(i-1)*4+j,i*4+j;I+=[a_,b_,a_+1,a_+1,b_,b_+1]
    spec[key]=dict(p=np.round(P,5).ravel().tolist(),n=np.round(N,4).ravel().tolist(),a=np.round(A,3).tolist(),i=I)
c=np.array([float(np.mean(cr))*S+MID,1.655,.055,1]);spec['center']=np.round((ib@c)[:3],4).tolist();json.dump(spec,open('jeffrey-nose.json','w'),separators=(',',':'));pickle.dump((spec,np.linalg.inv(ib)),open('nose.pkl','wb'));print(len(json.dumps(spec)),spec['center'],spec['color'])
