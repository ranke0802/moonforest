# wrapmap.py : which face and which place of the body every texel of a painting belongs to; and a layer of cloth laid flat (angle round her x height),
# to be mended there and put back. Used by back_e.py.
import numpy as np,cv2
def texmap(S,W,skip=None):
    # fid: face of every texel (with a rim of 2 round each island), -1 none. A face that uses the same paint as an earlier one (the mirrored cape) is left out.
    I,uv=S['i'],S['uv'];fid=np.full((W,W),-1,'i4');bar=np.zeros((W,W,3),'f4');inn=np.zeros((W,W),bool);q3=uv[I]*W-.5;ar=np.abs((q3[:,1,0]-q3[:,0,0])*(q3[:,2,1]-q3[:,0,1])-(q3[:,1,1]-q3[:,0,1])*(q3[:,2,0]-q3[:,0,0]));key=np.round(np.sort(q3.reshape(len(I),-1),1)*4).astype(int);_,first=np.unique(key,axis=0,return_index=True);one=np.zeros(len(I),bool);one[first]=1;copy=~one&(ar>1e-6)
    for f in np.flatnonzero((ar>1e-6)&one&(True if skip is None else ~skip)):
        a,b,c=q3[f];x0,y0=np.maximum(np.floor(q3[f].min(0)-2).astype(int),0);x1,y1=np.minimum(np.ceil(q3[f].max(0)+2).astype(int),W-1);X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;L=np.stack([l0,l1,1-l0-l1],-1);e=1.6/max(np.sqrt(abs(d)),1.);g=(L>-e).all(-1);ins=(L>=-1e-6).all(-1)[g];yy,xx=Y[g],X[g];new=(fid[yy,xx]<0)|(ins&~inn[yy,xx]);yy,xx=yy[new],xx[new];fid[yy,xx]=f;bar[yy,xx]=L[g][new];inn[yy,xx]|=ins[new]
    return fid,bar,inn,copy
def places(S,fid,bar,key='P'):
    ok=fid>=0;out=np.full(fid.shape+(S[key].shape[1],),np.nan,'f4');out[ok]=np.einsum('nk,nkd->nd',bar[ok],S[key][S['i'][fid[ok]]]);return out
class Layer:
    # sel: texels (mask) of one cloth; image rows go down from y1, columns run from a0 to a1 degrees (behind her in the middle if 0..360)
    def __init__(s,pos,sel,y0,y1,a0=0.,a1=360.,r=.15,mm=.6,c=(.003,-.008)):
        s.sel=sel;p=pos[sel].astype(float);s.a=np.degrees(np.arctan2(p[:,0]-c[0],p[:,2]-c[1]))%360 if a1>180 else np.degrees(np.arctan2(p[:,0]-c[0],p[:,2]-c[1]));s.y=p[:,1];s.r=np.hypot(p[:,0]-c[0],p[:,2]-c[1]);s.y0,s.y1,s.a0,s.a1=y0,y1,a0,a1;s.w=int(np.radians(a1-a0)*r/(mm*.001));s.h=int((y1-y0)/(mm*.001));s.u=(s.a-a0)/(a1-a0)*s.w-.5;s.v=(y1-s.y)/(y1-y0)*s.h-.5;s.g=(s.u>-1)&(s.u<s.w)&(s.v>-1)&(s.v<s.h)
    def grid(s):return s.a0+(np.arange(s.w)+.5)/s.w*(s.a1-s.a0),s.y1-(np.arange(s.h)+.5)/s.h*(s.y1-s.y0)
    def flat(s,vals,use=None):
        # weighted splat -> (image, how much is known)
        g=s.g if use is None else s.g&use;i=np.rint(s.v[g]).astype(int).clip(0,s.h-1),np.rint(s.u[g]).astype(int).clip(0,s.w-1);d=vals.shape[1];A=np.zeros((s.h,s.w,d));N=np.zeros((s.h,s.w));np.add.at(A,i,vals[g]);np.add.at(N,i,1.);A=cv2.GaussianBlur(A,(0,0),.7).reshape(s.h,s.w,d);N=cv2.GaussianBlur(N,(0,0),.7);return (A/np.maximum(N,1e-6)[...,None]).astype('f4'),N
    def back(s,img):
        n=len(s.u);w=1024;m=-(-n//w)*w;f=lambda v:np.pad(v,(0,m-n),mode='edge').astype('f4').reshape(-1,w);return cv2.remap(img.astype('f4'),f(s.u),f(s.v),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(m,-1)[:n]

def seen(S,hide=(),yaws=range(0,360,15),els=(-20,0,25,50),k=700.,so='/home/claude/work/head/c/orast.so'):
    # which faces an eye outside sees at all (at rest), with the parts in `hide` away: every face painted in a colour of its own
    import ctypes;L=ctypes.CDLL(so);F=lambda a:a.ctypes.data_as(ctypes.c_void_p);P,I=S['P'],S['i'];pt=np.rint(S['part'][I[:,0]]).astype(int);use=np.flatnonzero(~np.isin(pt,hide));m=len(use);n=256;pal=np.zeros((n*n,3),'u1');q=np.arange(1,n*n+1);pal[:,0],pal[:,1],pal[:,2]=q&255,q>>8&255,q>>16;pal=np.ascontiguousarray(pal.reshape(n,n,3));uv=np.repeat(np.c_[(np.arange(m)%n+.5)/n,(np.arange(m)//n+.5)/n],3,0).astype('f4');J=np.arange(m*3,dtype='i4');V=P[I[use]].reshape(-1,3);out=np.zeros(len(I));lo,hi=V.min(0)-.01,V.max(0)+.01
    for el in els:
        for yaw in yaws:
            t,e=np.radians(yaw),np.radians(el);X=V[:,0]*np.cos(t)-V[:,2]*np.sin(t);D=V[:,0]*np.sin(t)+V[:,2]*np.cos(t);Y=V[:,1]-.8;Y,D=Y*np.cos(e)-D*np.sin(e),Y*np.sin(e)+D*np.cos(e);x0,y1=X.min()-.01,Y.max()+.01;w,h=int((X.max()-x0+.01)*k),int((y1-Y.min()+.01)*k);A=np.ascontiguousarray(np.c_[(X-x0)*k,(y1-Y)*k,D*1000],'f4');Z=np.full(w*h,-9e9,'f4');C=np.zeros((h,w,3),'u1');L.orast(m,F(J),F(A),F(uv),F(pal),n,n,w,h,F(Z),F(C));i=C[...,0].astype(int)|C[...,1].astype(int)<<8|C[...,2].astype(int)<<16;i=i[i>0]-1;out[use]=np.maximum(out[use],np.bincount(i,minlength=m)[:m])
    return out/k/k
