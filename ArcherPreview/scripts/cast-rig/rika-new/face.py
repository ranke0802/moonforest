# face.py : her face alone, straight from the front: 1024 points, 190 mm (5.39 a millimetre), the middle at (0, 1.455 m). What hangs before it (every lock) is gone; lashes, lids and brows that stand a little out of the skin
# belong to it. own(): paint, depth of what is seen, depth of the skin under it.
import numpy as np,cv2
from look import Model,cam,draw
N=1024;SPAN=.19;MID=np.array([0,1.455,0.]);KX=N/SPAN
G=lambda a,s:cv2.GaussianBlur(np.asarray(a,'f4'),(0,0),s)
def own(m,before=.005,round_=.0012,eyes=(345,495)):
    # before: how far out of the skin lashes stand; round_: everything else (rows outside `eyes`)
    h=m.head;P,F=h['P'],h['F'];n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;c=P[F].mean(1);ahead=(n[:,2]>-.02)&(c[:,2]>.03)
    # the farthest surface that looks ahead: her skin (and hair where nothing else is)
    back=dict(h);back['P']=P*np.array([1,1,-1]);under,z,_,_=draw(back,cam(),MID*np.array([1,1,-1]),SPAN,N,keep=ahead);skin=-z;g=np.isfinite(skin)
    calm=cv2.medianBlur(np.where(g,skin,-9).astype('f4'),5);calm=cv2.erode(cv2.dilate(calm,np.ones((3,3))),np.ones((3,3)));rows=np.arange(N)[:,None];w=np.clip(np.minimum(rows-eyes[0],eyes[1]-rows)/14.,0,1);most=np.where(w>0,cv2.dilate(calm,np.ones((17,17)))+before*w+round_*(1-w),cv2.dilate(calm,np.ones((3,3)))+round_).astype('f4')
    im,top,_,_=draw(h,cam(),MID,SPAN,N,keep=n[:,2]>-.02,most=np.where(most>-1,most,-9));hole=~np.isfinite(top);use=hole&g;im[use]=under[use];top=np.where(use,skin,top)
    # single points where two surfaces cross, and what is still open, from round about
    bad=(np.abs(im.astype(int)-cv2.medianBlur(im,5).astype(int)).max(2)>60)|~np.isfinite(top);bad[:180]=0;bad[900:]=0;im=cv2.inpaint(im,(bad*255).astype('u1'),3,cv2.INPAINT_TELEA);return im,top,skin
def seen(m):return draw(m.head,cam(),MID,SPAN,N)
if __name__=='__main__':
    import sys
    m=Model();im,top,skin=own(m);out=sys.argv[1];cv2.imwrite(out+'-own.png',im);d=(top-skin)*1000;print('stands out of the skin, mm:',np.nanpercentile(d[300:900,150:880],[50,90,99,99.9]).round(2))
    for k,(x0,x1,y0,y1) in dict(right=(150,450,240,500),left=(580,920,240,500),mouth=(380,640,640,800)).items():
        z=4;q=cv2.resize(im[y0:y1,x0:x1],None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC)
        for x in range(x0-x0%20+20,x1,20):cv2.line(q,((x-x0)*z,0),((x-x0)*z,q.shape[0]),(0,160,0) if x%100 else (0,0,220),1);cv2.putText(q,str(x),((x-x0)*z+2,12),0,.42,(0,0,200),1)
        for y in range(y0-y0%20+20,y1,20):cv2.line(q,(0,(y-y0)*z),(q.shape[1],(y-y0)*z),(0,160,0) if y%100 else (0,0,220),1);cv2.putText(q,str(y),(2,(y-y0)*z-3),0,.42,(0,0,200),1)
        cv2.imwrite(out+'-'+k+'.png',q)
