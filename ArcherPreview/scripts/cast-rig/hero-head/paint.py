import numpy as np,cv2
from PIL import Image,ImageDraw
from glb import *;import io
d=np.load('/tmp/sheet0.npz');im=d['im'].astype(np.float32);K=d['K'];H=im.shape[0];s=H/1400
def poly(pts,g=0):
    m=np.zeros((H,H),np.uint8);cv2.fillPoly(m,[np.round(np.array(pts)*s).astype(np.int32)],255,cv2.LINE_AA)
    if g:m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*g+1,)*2))
    return m>127
eyeL=poly([(236,642),(262,628),(340,622),(420,640),(480,672),(536,744),(540,790),(510,850),(400,876),(330,850),(262,800),(240,740),(230,704)])
eyeR=poly([(816,752),(850,704),(910,664),(980,640),(1070,630),(1130,640),(1160,662),(1160,684),(1132,716),(1122,756),(1090,806),(1040,846),(960,880),(880,868),(836,810),(820,768)])
brow=np.zeros((H,H),bool)
fold=poly([(316,592),(420,610),(500,640),(536,690),(520,700),(430,640),(316,618)])|poly([(908,628),(960,618),(1010,616),(1010,634),(960,638),(908,648)])
nose=poly([(676,955),(702,955),(702,1000),(676,1000)]);mouth=poly([(596,1108),(784,1108),(784,1146),(596,1146)])
keep=eyeL|eyeR|brow|fold|nose|mouth
yy,xx=np.mgrid[0:H,0:H]/float(H)*2-1
def basis(x,y):return np.stack([np.ones_like(x),x,y,x*x,y*y],-1)
sel=(K>=0)&~cv2.dilate(keep.astype(np.uint8),np.ones((25,25))).astype(bool)
clean=sel&(poly([(330,880),(1060,880),(1040,1130),(860,1290),(700,1330),(540,1260),(350,1130)])|poly([(456,360),(500,500),(400,500)])|poly([(985,400),(1040,500),(960,510)]))
idx=np.flatnonzero(clean)[::37];X=basis(xx.ravel()[idx],yy.ravel()[idx]);Y=im.reshape(-1,3)[idx];w=np.ones(len(idx))
for _ in range(12):
    c=np.linalg.lstsq(X*w[:,None],Y*w[:,None],rcond=None)[0];r=np.linalg.norm(X@c-Y,axis=1);w=1/(1+(r/5)**2)
yc=np.clip(yy,-.5,.85);xc=np.clip(xx,-.55,.55);field=basis(xc,yc)@c;field=np.clip(field,0,255);print('field',field[1300,1000],field[600,600],'res',np.median(r))
hole=((K<0)&keep).astype(np.uint8);im=cv2.inpaint(np.clip(im,0,255).astype(np.uint8),cv2.dilate(hole,np.ones((5,5))),7,cv2.INPAINT_TELEA).astype(np.float32);diff=np.linalg.norm(im-field,axis=2);bad=((diff>13)|(K<0))&~keep
# single specks stay out; strokes with their soft rims
bad=cv2.morphologyEx(bad.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)));bad=cv2.dilate(bad,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23))).astype(bool)&~keep
# above the brows and beside the eyes nothing but skin is wanted
bad|=(yy<(505/700-1))&~keep;bad|=((xx<(228/700-1))|(xx>(1176/700-1)))&~keep
a=cv2.GaussianBlur(bad.astype(np.float32),(0,0),7.0);a=np.clip(a*2-.0,0,1);inner=cv2.distanceTransform(keep.astype(np.uint8),cv2.DIST_L2,5);a=np.maximum(a,(~keep)*0.);a=np.where(keep,np.clip(1-inner/7,0,1)*cv2.GaussianBlur((~keep).astype(np.float32),(0,0),5)*1.6,a);a=np.clip(a,0,1)[...,None]
out=im*(1-a)+field*a
# inside the kept shapes, what the hair had painted at their outer rims: the skin between lash and rim
S=3;big=Image.fromarray(np.clip(out,0,255).astype(np.uint8)).resize((H*S,H*S),Image.LANCZOS);dr=ImageDraw.Draw(big)
q=lambda P:[(x*s*S,y*s*S) for x,y in P]
def curve(P,n=24):
    P=np.array(P,float);out=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for t in np.linspace(0,1,n,endpoint=False):out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    return [tuple(v) for v in out]+[tuple(P[-1])]
ink=(33,26,30)
np.save('/tmp/field.npy',field.astype(np.float32))
import sys
exec(open('strokes.py').read())
out=np.array(big.resize((2048,2048),Image.LANCZOS))
# the shade under the jaw, a flat patch in the corner
f=mesh('Warrior_Face_Mesh');P=f['POSITION'][f['I']];n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-15
tex=np.array(Image.open(io.BytesIO(image('V6_Face_Padded_Colour'))).convert('RGB'));uv=f['TEXCOORD_3'][f['I']].mean(1);un=(n[:,1]<-.6)&(P[:,:,1].mean(1)<.83);cu=np.median(tex[(uv[un,1]*2048).astype(int),(uv[un,0]*2048).astype(int)],0);print('under',cu,un.sum())
g=np.clip((np.arange(840)/2048-.01)/.38,0,1)[None,:,None];out[1980:,:840]=np.array([237,201,181.])*(1-g)+np.array([215,152,134.])*g;Image.fromarray(out).save('/tmp/rika-face.png');Image.fromarray(out).resize((1400,1400),Image.LANCZOS).save('/tmp/rika-face.jpg',quality=94)
