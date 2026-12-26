# lines.py : the fine lines of the portrait (brow, corners of the eyes, under them, cheeks, round the mouth) as thin ribbons on the face (src/v03/face-line.js), faint and near only.
import sys,json;sys.path.insert(0,'/home/claude/ranke0802/moonforest/ArcherPreview/scripts/cast-rig/castfaces')
from flib import *
from scipy.interpolate import CubicSpline
P=load('driver');K=8;X0,X1,Y0,Y1=-70,72,1470,1620;im,z,nn,ids=front(P,X0,X1,Y0,Y1,K,zmin=20,mats=['-head']);q=next(p for p in P if '-head' in p.material);G=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s);kn=np.isfinite(z).astype('f4');zs=G(np.where(kn>0,z,0),3)/np.maximum(G(kn,3),1e-3);n0=G(nn,14)
at=lambda a,x,y:a[np.clip(((Y1-y)*K).astype(int),0,a.shape[0]-1),np.clip(((x-X0)*K).astype(int),0,a.shape[1]-1)]
two=lambda p:(p,[(2-x,y) for x,y in p])
L=[([(-23,1588),(-9,1589.6),(8,1588.6),(25,1590)],.8,.42,0),([(-27,1595.6),(-10,1597.2),(9,1596),(29,1597.6)],.9,.5,0),([(-19,1603),(-4,1604.4),(9,1603.6),(22,1604.6)],.7,.38,0)]
for p,w,a in(([(-53,1557.4),(-57,1556),(-61,1553)],.7,.5),([(-52,1552.6),(-55.5,1550),(-58.5,1546.4)],.7,.42),([(-21,1547),(-32,1543),(-45,1545.6)],.8,.42),([(-17.5,1517),(-26,1509.6),(-33.5,1501),(-35.6,1493)],1.0,.62),([(-47,1513),(-49,1501),(-46.4,1489)],.8,.36)):
    for s,r in zip((-1,1),two(p)):L.append((r,w,a,s))
rows=[]
for p,w,a,sd in L:
    p=np.array(p,float);t=np.linspace(0,1,len(p));u=np.linspace(0,1,22);c=np.stack([CubicSpline(t,p[:,k])(u) for k in(0,1)],1);C=np.c_[c,at(zs,c[:,0],c[:,1])];nr=at(n0,c[:,0],c[:,1]).astype(float);nr/=np.linalg.norm(nr,axis=1,keepdims=True);tg=np.gradient(C,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);wd=np.cross(tg,nr);f=np.sin(np.pi*np.clip(u*.94+.03,0,1))**.75;V,Nn_,A,I=[],[],[],[]
    for i in range(len(u)):
        for o,k in((-1.6,0),(-.7,1),(.7,1),(1.6,0)):V.append((C[i]+wd[i]*w/2*f[i]*o+nr[i]*.45)/1000);Nn_.append(nr[i]);A.append(round(float(a*.62*k*f[i]**.6),3))
    for i in range(len(u)-1):
        for o in range(3):b=i*4+o;I+=[b,b+1,b+4,b+1,b+5,b+4]
    V=(np.c_[np.array(V),np.ones(len(V))]@q.ib.T)[:,:3];M=np.array(Nn_)@np.linalg.inv(q.ib[:3,:3]);M/=np.linalg.norm(M,axis=1,keepdims=True)
    # one in the middle shows from both sides; one of a side as far as the cheek lets it be seen
    fade=dict([('from',58),('full',59),('hold',58),('gone',80)]) if not sd else dict([('from',38),('full',39),('hold',95),('gone',115)]);rows.append(dict(side=sd or 1,shows='toward',front=1,fade=fade,p=[float('%.5g'%v) for v in V.ravel()],n=np.round(M,2).ravel().tolist(),a=A,i=I))
cn=(np.r_[1/1000,1.53,.02,1]@q.ib.T)[:3];json.dump(dict(color=[.60,.375,.27],near=4.5,far=8,center=[float('%.4g'%v) for v in cn],rows=rows),open(sys.argv[1],'w'),separators=(',',':'));print(len(rows),'lines',sum(len(r['i']) for r in rows)//3,'triangles')
