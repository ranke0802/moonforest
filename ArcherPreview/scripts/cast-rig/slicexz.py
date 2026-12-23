# slicexz.py who out y.. : cuts across the head, seen from above (front below)
import sys,pickle,numpy as np,cv2
who,out=sys.argv[1:3];D=pickle.load(open(who+'-rig.pkl','rb'));Q=D['rest'];col=dict(skull=(60,60,220),shell=(200,120,60),strand=(60,160,60),ear=(0,0,0),braidm=(200,0,200),panel=(0,160,0),head=(80,80,140),tips=(60,0,60));ims=[]
for y in map(float,sys.argv[3:]):
    im=np.full((640,640,3),255,'u1');P=lambda a:(int(320+a[0]*2000),int(260+a[1]*2000))
    for k,c in col.items():
        if k not in D['F']:continue
        T=Q[np.asarray(D['F'][k]).reshape(-1,3)];s=T[:,:,1]-y;m=(s.min(1)<0)&(s.max(1)>0)
        for t,u in zip(T[m],s[m]):
            pts=[]
            for i,j in((0,1),(1,2),(2,0)):
                if u[i]*u[j]<0:f=u[i]/(u[i]-u[j]);q=t[i]+(t[j]-t[i])*f;pts.append((q[0],q[2]))
            if len(pts)==2:cv2.line(im,P(pts[0]),P(pts[1]),c,2)
    for g in np.arange(-.14,.15,.02):cv2.putText(im,'%g'%round(g*1000),(int(320+g*2000)-8,12),0,.35,(0,0,0),1);cv2.putText(im,'%g'%round(g*1000),(0,int(260+g*2000)+4),0,.35,(0,0,0),1)
    cv2.putText(im,'y %g'%y,(560,30),0,.5,(0,0,0),1);ims.append(im)
cv2.imwrite(out,np.vstack([np.hstack(ims[:3]),np.hstack(ims[3:6])]) if len(ims)==6 else np.hstack(ims))
