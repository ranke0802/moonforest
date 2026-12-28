# facelines.py : what the drawing has on the skin of the face (wrinkles, the red of the cheeks) onto the generated face, whose skin came smooth. Eyes, brows and mouth stay as they were made.
from base import *
from texmap import texmap
def lines(pic,H,O,C,fine=1.,blush=1.,groove=.0,marks=(),lash=None):
    who=os.path.basename(O);T=pic.shape[0];h,Q,p,n=texmap(H,T);hm=np.load(O+'-hairmask.npy');nw=C['new'];N=1024;K=N/1.04;d=cv2.imread(O+'-front.png').astype('f4');u=nw['eye']-nw['chin'];G=lambda x,s:cv2.GaussianBlur(np.asarray(x,'f4'),(0,0),s)
    im=view([H],0,0,1.04,(0,.5,0),N,light=0,back=1.).astype('f4')
    # the drawing's face on the model's: places named by hand (drawing -> model, own units), a smooth bend between them
    from scipy.interpolate import RBFInterpolator
    px=lambda q:np.array([[x*K+N/2,N/2-(y-.5)*K] for x,y in q]);a=np.array(marks,float)
    yy,xx=np.mgrid[0:N,0:N].astype('f4');gx,gy=xx.copy(),yy.copy()
    if len(a):
        dst=px(a[:,2:]);src=a[:,:2];cor=np.array([[0,0],[1023,0],[0,1023],[1023,1023]],float);q=RBFInterpolator(np.r_[dst,cor],np.r_[src-dst,cor*0],kernel='thin_plate_spline',smoothing=2)(np.mgrid[0:N:16,0:N:16][::-1].reshape(2,-1).T.astype(float)).reshape(64,64,2).astype('f4');gx+=cv2.resize(q[...,0],(N,N),interpolation=cv2.INTER_CUBIC);gy+=cv2.resize(q[...,1],(N,N),interpolation=cv2.INTER_CUBIC)
    w=cv2.remap(d,gx,gy,cv2.INTER_CUBIC);sk=(w[...,2]>205)&(w[...,2]-w[...,0]>45)&(w[...,1]>150);sk=cv2.erode(cv2.morphologyEx(sk.astype('u1'),cv2.MORPH_CLOSE,np.ones((3,3))),np.ones((3,3)))>0
    loc=lambda s:G(np.where(sk[...,None],w,0),s)/np.maximum(G(sk,s),1e-3)[...,None];f=np.clip((w-loc(9))/np.maximum(loc(9),1),-.35,.06)*sk[...,None];cheek=np.clip(loc(12)/np.median(w[sk],0),.80,1.05)
    if '--facelook' in sys.argv:cv2.imwrite(O+'-face.jpg',np.hstack([w,im,w*.5+im*.5])[250:900])
    X=p;uu=(X[...,0]*K+N/2).astype('f4');vv=(N/2-(X[...,1]-.5)*K).astype('f4');s=lambda A:cv2.remap(A.astype('f4'),uu-.5,vv-.5,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    c=pic.astype(float);lm=c@LUM;skin=h&~hm&(c[...,2]>200)&(c[...,2]-c[...,0]>45)&(lm>150);on=skin&(X[...,2]>nw['front']-1.0*u)&(X[...,1]>nw['chin']);free=np.ones((T,T))
    for x,y,rx,ry in C['eyes']:free*=ss(.62,.86,np.hypot((X[...,0]-x)/rx,(X[...,1]-y)/ry))
    for x,y,rx,ry in C.get('still',[]):free*=ss(.7,1.,np.hypot((X[...,0]-x)/rx,(X[...,1]-y)/ry))
    k=on*np.clip(n[...,2],0,1)*0+on*ss(.25,.6,n[...,2])*free;k=k[...,None];r=(1+s(f)*fine)*(1+(s(cheek)-1)*blush);out=c*(1+(r-1)*k)
    if groove:q=np.load(O+'-field.npz');g=(ss(.03,.22,q['r60'])*.7+ss(.05,.3,q['r140'])*.3)*groove;g=g*skin*free;out=out*(1-g[...,None]*np.array([.62,.50,.30]))
    if lash is not None:
        # small lashes: brown instead of black, and those under the eye nearly gone
        e=np.zeros((T,T))
        for x,y,rx,ry in C['eyes']:e=np.maximum(e,1-ss(.95,1.2,np.hypot((X[...,0]-x)/rx/1.2,(X[...,1]-y)/ry/1.2)))
        ir=np.ones((T,T))
        for x,y,r_ in C['iris']:ir*=ss(.98,1.08,np.hypot(X[...,0]-x,X[...,1]-y)/r_)
        lo=out@LUM;dk=(1-ss(70,125,lo))*e*ir*h;col=np.array(lash,float)[::-1];under=ss(.0,-.012,X[...,1]-(C['eyes'][0][1]-.018));sk_=np.median(out[on],0);out=out*(1-.62*dk[...,None])+col*.62*dk[...,None];q_=dk*under*.8;out=out*(1-q_[...,None])+(sk_*.93)*q_[...,None]
    return out.clip(0,255).round().astype('u1')
