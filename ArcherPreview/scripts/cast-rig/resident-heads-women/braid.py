# braid.py : Jena's plait on her body in the colour of her new hair, with the lines of its own grooves. Only its texels change. -> w/herbalist-body.png
from base import *
from scipy.ndimage import distance_transform_edt as edt
from texmap import texmap
from groove import field
from people import P
B=part('herbalist',0);T=2048;h,Q,p,n=texmap(B,T);c=B.tex[...,::-1].astype(float);l=c@LUM[::-1];m=B.P[B.F].mean(1)
tri=(m[:,0]>.05)&(m[:,1]>1.0)&(m[:,1]<1.66)&(m[:,2]<.07);t=tones(B)[...,::-1];hair=(t[...,1]>t[...,2]+8)&(t[...,0]>120)&(t[...,0]-t[...,2]>38);kind=hair.mean(1)>.6
# in one piece from its root on
_,w=weld(B.P);G=w[B.F];ok=tri&kind;seed=ok&(np.abs(m[:,0]-.17)<.06)&(np.abs(m[:,1]-1.5)<.05);on=np.zeros(w.max()+1,bool);on[G[seed].ravel()]=1
for _ in range(80):
    a=ok&on[G].any(1);b=on.copy();b[G[a].ravel()]=1
    if (b==on).all():break
    on=b
tri=ok&on[G].all(1);print('plait: triangles',tri.sum(),'box',B.P[B.F[tri]].min((0,1)).round(2),B.P[B.F[tri]].max((0,1)).round(2))
M=h&tri[np.maximum(Q,0)]&(c[...,1]>c[...,2]+4);e=B.P[B.F].astype(float);ar=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2;X=p[M].astype(float);N=n[M].astype(float);q={k:field(e,ar,X,N,r,s).astype(float) for k,r,s in(('a',.005,.0011),('b',.012,.0024),('c',.028,.005))}
med=np.median(B.tex[M],0).astype(float);want=np.array(P['herbalist'].get('hairtone',(214,172,128)),float)[::-1]
# her net is coarse here: the lines are those already painted on it, drawn stronger; of the form only the wide hollows
L=np.where(M,B.tex@LUM,0).astype('f4');g_=lambda x,s:cv2.GaussianBlur(x.astype('f4'),(0,0),s);loc=lambda s:g_(L,s)/np.maximum(g_(M,s),1e-3);fine=(loc(1.2)-loc(7))[M];wide=(loc(3)-loc(60))[M]
full=np.zeros((T,T),'f4');full[M]=ss(.04,.42,q['c']);full=g_(full,9)/np.maximum(g_(M,9),1e-3);near=full[M];line=ss(1.6,7,-fine)
lum=1+np.clip(fine*.022,-.2,.09)+np.clip(wide*.016,-.16,.10);lum=lum*(.985-.26*near);LL=np.zeros((T,T),'f4');LL[M]=lum;LL=g_(LL,2.5)/np.maximum(g_(M,2.5),1e-3);lum=.90+.07*ss(.80,.88,LL[M])+.05*ss(.97,1.02,LL[M]);col=want*np.array([.965,.96,.96])*lum[:,None];INK=np.array([56,92,136.]);col=col+(np.minimum(INK,col)-col)*(.55*line)[:,None]
print('plait R,G,B',med[::-1].round(),'->',np.median(col,0)[::-1].round());out=B.tex.astype('f4').copy();full=out.copy();full[M]=col;k=cv2.GaussianBlur(M.astype('f4'),(0,0),.8)*M;out=out*(1-k[...,None])+full*k[...,None]
# her collar: where the old neck was painted over its edge
r_=np.hypot(p[...,0],p[...,2]-.08);z_=h&(r_<.085)&(p[...,1]>1.525)&(p[...,1]<1.63);co=c[...,0]-c[...,2];cloth=z_&(co<44)&(l>150);sk=z_&(co>47)&(c[...,0]>205)&(c[...,0]-c[...,1]>22)&~M;sk=(cv2.dilate(sk.astype('u1'),np.ones((9,9)))>0)&z_&~M;good=cloth&~sk;w1=cv2.GaussianBlur(good.astype('f4'),(0,0),12);v1=cv2.GaussianBlur(np.where(good[...,None],B.tex,0).astype('f4'),(0,0),12)/np.maximum(w1,1e-4)[...,None];base=np.median(B.tex[good],0);v1=np.where((w1>.02)[...,None],v1,base);a=cv2.GaussianBlur(sk.astype('f4'),(0,0),1.5)*z_;a=np.maximum(a,sk)[...,None];out=out*(1-a)+v1*a;print('collar: texels of skin on it',int(sk.sum()),'cloth R,G,B',base[::-1].round())
ii=edt(~h,return_distances=False,return_indices=True);d=edt(~h);rim=(~h)&(d<7);src=(M|sk)[ii[0],ii[1]]&rim;out[src]=out[ii[0][src],ii[1][src]];cv2.imwrite('w/herbalist-body.png',out.clip(0,255).round().astype('u1'))
