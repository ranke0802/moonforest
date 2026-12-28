# texmap.py : for each texel of a head's picture: where it lies (own units), its normal, its triangle; which texels are hair
from base import *
def texmap(H,T):
    Z=np.c_[H.U*T,np.zeros(len(H.U))];_,Q,B=ras(Z,H.F,T,T);h=Q>=0;f=H.F[np.maximum(Q,0)];p=(H.P[f]*B[...,None]).sum(-2).astype('f4');n=(H.N[f]*B[...,None]).sum(-2);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9;return h,Q,p,n.astype('f4')
def hairmask(tex,h,p,C):
    c=tex[...,::-1].astype(float);l=c@LUM[::-1];med=np.median(c[h&(l<110)],0);m=h&(l<135)&(np.abs(c-med).max(-1)<48);nw=C['new'];u=nw['eye']-nw['chin'];mask=m.astype('u1')
    # what is dark on the face itself, named in cast.py (keep: ellipses x,y,rx,ry in front): brows, eyes, nose and mouth; lashes are darker than any hair
    # (only what lies on the skin: a lock hanging before it is hair)
    sk=h&(c[...,0]>170)&(p[...,2]>nw['front']-.75*u);g=140;lo=np.array([nw['mid']-.35,nw['chin']-.1]);ij=((p[...,:2][sk]-lo)/.7*g).astype(int);ok_=((ij>=0)&(ij<g)).all(1);ij=ij[ok_];zz=p[...,2][sk][ok_];num=np.zeros((g,g),'f4');den=np.zeros((g,g),'f4');np.add.at(num,(ij[:,1],ij[:,0]),zz);np.add.at(den,(ij[:,1],ij[:,0]),1.);zs=np.zeros((g,g),'f4');hv=np.zeros((g,g),'f4');w0=(den>0).astype('f4');v0=num/np.maximum(den,1)
    for sg in(.8,2,4,8):w1=cv2.GaussianBlur(w0,(0,0),sg);k1=np.clip(w1*6,0,1)*(1-hv);zs+=cv2.GaussianBlur(v0*w0,(0,0),sg)/np.maximum(w1,1e-5)*k1;hv+=k1
    zs/=np.maximum(hv,1e-4);at_=np.clip((p[...,:2]-lo)/.7*g-.5,0,g-1).astype('f4');zt=cv2.remap(zs,at_[...,0],at_[...,1],cv2.INTER_LINEAR);onskin=p[...,2]<zt+C.get('onskin',.0075)
    for x,y,rx,ry in C.get('keep',[]):mask[(((p[...,0]-x)/rx)**2+((p[...,1]-y)/ry)**2<1)&onskin&(p[...,2]>nw['front']-.75*u)]=0
    mask[(l<med@LUM[::-1]-17)&(p[...,2]>nw['front']-.75*u)&(p[...,1]<nw['eye']+.2*u)&(p[...,1]>nw['chin'])]=0
    n,lab,s,_=cv2.connectedComponentsWithStats(mask,connectivity=4);ok=s[:,4]>30*(tex.shape[0]/2048)**2;ok[0]=0;ok=ok[lab]
    # slivers of skin that the generator left between the locks behind the ears
    if 'behind' in C:ok=ok|(h&(p[...,2]<C['behind'][0])&(p[...,1]>C['behind'][1]))
    return ok
if __name__=='__main__':
    from cast import CAST
    C=CAST['innkeeper'];H=Head(C['head']);T=2048;H.tex=cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA);h,Q,p,n=texmap(H,T);m=hairmask(H.tex,h,p,C);print('hair',m.sum()/h.sum());np.savez('w/texmap.npz',h=h,p=p.astype('f2'),n=n.astype('f2'),m=m);t=H.tex.copy();t[m]=t[m]//2+np.array([120,0,120],'u1');H.tex=t
    grid([[view([H],y,q,s,a,900,light=.0) for y,q,s,a in((0,0,.5,(0,.42,0)),(40,0,.5,(0,.42,0)),(-40,0,.5,(0,.42,0)),(90,0,1,(0,.5,0)))]],'w/mask.jpg')
