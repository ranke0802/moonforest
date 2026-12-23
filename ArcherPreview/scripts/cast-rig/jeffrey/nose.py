# nose.py : the two ridge lines of the nose for src/v03/nose-line.js, in the space of the Head joint. Each lies where the ridge ends the nose for a camera
# that stands about 40 degrees round to the other side; as long as the portrait's line and as thick, thin at both ends.
from gh import *
import pickle
d=pickle.load(open('new.pkl','rb'));V,F,N=d['V'].astype('f4'),d['F'],d['N'].astype('f4');G=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);G/=np.linalg.norm(G,axis=1,keepdims=True)+1e-12
S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575;W_=int(.10*8000);H_=int(.09*8000);x0,y1=MID-.05,1.70;Z,Q,b=ras(np.stack([(V[:,0]-x0)*8000,(y1-V[:,1])*8000,V[:,2]*8000],1),F,W_,H_);dep=cv2.GaussianBlur(np.where(Q>=0,Z,0)/8000,(0,0),9);gx=cv2.Sobel(dep,cv2.CV_64F,1,0,ksize=5)/128*8000;gy=-cv2.Sobel(dep,cv2.CV_64F,0,1,ksize=5)/128*8000
Y=lambda u:EYE+(u-eye)*S;M=Glb('/home/claude/faces/r3/youth.glb');ib=M.acc(M.j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)[M.names.index('mixamorig:Head')].astype(float)
spec=dict(color=[round(float(c),4) for c in (np.array([92,60,46])/255)**2.2],art=-1,front=.35);width=.00115;n=16;out={}
for key,sd in(('right',-1),('left',1)):
    pts=[]
    for u in np.linspace(.405,.322,n):
        y=Y(u);r=int((y1-y)*8000);c0=int((MID-.0010-x0)*8000);row_=dep[r-1:r+2].mean(0);lo=c0-60;crest=lo+int(np.argmax(row_[lo:lo+120]));best=crest
        for k in range(0,110):
            c=crest+sd*k;nx,nz=-gx[r,c],1.;l=np.hypot(nx,nz);yaw=np.radians(40)*-sd
            if (nx*np.sin(yaw)+nz*np.cos(yaw))/l<.10:break
            best=c
        pts.append([x0+best/8000,y,0,crest])
    pts=np.array(pts);cr=x0+pts[:,3]/8000;f=np.polyfit(pts[4:,1],cr[4:],1);xs=np.polyval(f,pts[:,1])+sd*np.interp(np.arange(n),[0,5,12,15],[.0034,.0026,.0022,.0030]);P,Nn,A,I=[],[],[],[]
    for i,(x,y) in enumerate(zip(xs,pts[:,1])):
        t=i/(n-1);w=width*(.45+.55*np.sin(np.pi*min(1,t*1.15+.08))**.7 if t<.9 else .5);al=min(1,t/.18)*min(1,(1-t)/.12+.15)
        for q,a in((-1,0),(-.35,1),(.35,1),(1,0)):
            X=x+q*w*.75;r,c=int((y1-y)*8000),int((X-x0)*8000);nn=np.array([-gx[r,c],-gy[r,c],1.]);nn/=np.linalg.norm(nn);p=np.array([X,y,dep[r,c]])+nn*.0005;P.append((ib@np.r_[p,1])[:3]);Nn.append(ib[:3,:3]@nn/np.linalg.norm(ib[:3,:3]@nn));A.append(a*al)
        if i:
            for k in range(3):a_,b_=(i-1)*4+k,i*4+k;I+=[a_,b_,a_+1,a_+1,b_,b_+1]
    out[key]=np.array(P);spec[key]=dict(p=np.round(P,5).ravel().tolist(),n=np.round(Nn,4).ravel().tolist(),a=np.round(A,3).tolist(),i=I);print(key,'from the middle mm',((xs-MID)*1000).round(1)[[0,5,10,15]])
c=np.array([MID,1.655,.055,1]);spec['center']=np.round((ib@c)[:3],4).tolist();json.dump(spec,open('jeffrey-nose.json','w'),separators=(',',':'));pickle.dump((spec,np.linalg.inv(ib)),open('nose.pkl','wb'));print(len(json.dumps(spec)),spec['center'],spec['color'])
