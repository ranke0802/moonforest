# jaw.py : what an open mouth moves of her: chin, lower lip and cheeks go down and a little back about a line through her ears; hair, throat and everything over the mouth stay. jaw(m) -> for the head's own
# corners how far each goes when the mouth is wide open (metres of the model, nan-free, n*3) ; film(p) the same for points of the sheet that lies over them.
import numpy as np,cv2
import face as V
N,KX=V.N,V.KX
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(v,float)-a)/(b-a),0,1))
px=lambda x:np.asarray(x)*KX+N/2-.5
py=lambda y:N/2-(np.asarray(y)-V.MID[1])*KX-.5
# mouth: middle, line, half width (picture); hinge: height and depth of the line she opens about, metres; angle: radians; back: how much of the way back that a plain turn would give; gap: rows over and under the line
# where lips part, in its middle and beside it
# room: half width and depth (points of the picture) of what opens; below: over how many rows cheek and chin come to go all the way
JAW=dict(mouth=(511.5,719,86),hinge=(1.447,.018),angle=.118,back=.42,opens=(58,32),below=80,throat=(872,955))
def share(x,y,z,J=JAW):
    # 0..1: how much of the lower jaw's turn a point of the skin takes. Nothing over the line of the lips goes, nor the corners; within the opening evenly from the upper edge to the lower lip, which hangs between the
    # corners as half an ellipse; under it the cheeks and the chin more and more, until all of the chin goes as one
    xm,ym,hw=J['mouth'];a,deep=J['opens'];X=np.abs(px(x)-xm)/a;Yp=py(y);v=Yp-ym;c=np.sqrt(np.clip(1-X*X,0,1));L=deep*c;j=np.where(v<=0,0,np.where(v<=L,v/deep,c+(1-c)*S(0,J['below'],v-L)))
    # the throat: from under the chin backwards and down it lets go
    low=1-S(J['throat'][0],J['throat'][1],Yp);under=S(.052,.094,z);return j*np.maximum(low*S(.030,.060,z),0)*np.where(Yp>872,under,1)
def moved(P,J=JAW,w=None):
    w=share(P[:,0],P[:,1],P[:,2],J) if w is None else w;a=J['angle']*w;ry,rz=P[:,1]-J['hinge'][0],P[:,2]-J['hinge'][1];return np.stack([0*a,-rz*a,ry*a*J['back']],1)
def skin(m):
    # which corners are skin: by the paint they wear, and not in the hair's own pieces
    h=m.head;T=h['T'];n=T.shape[0];U=h['U'];c=cv2.remap(cv2.blur(T,(3,3)),(U[:,0]*n-.5).astype('f4').reshape(-1,1),(U[:,1]*n-.5).astype('f4').reshape(-1,1),cv2.INTER_LINEAR).reshape(-1,3).astype(float);lum=c@[.114,.587,.299];return (lum>168)&(c[:,2]>c[:,0]+8)
def jaw(m,J=JAW):
    # together over one place: what is doubled there (a seam of the picture, light.py) goes as one
    h=m.head;P=h['P'];w=share(P[:,0],P[:,1],P[:,2],J);s=skin(m);key=np.round(P*2e4).astype('i8');_,at=np.unique(key,axis=0,return_inverse=True);at=at.ravel();k=np.zeros(at.max()+1);np.maximum.at(k,at,s.astype(float));return moved(P,J,w*k[at])
