# texl.py : where on the head every texel of his own picture lies (2048), and which are the drawn lines
from gh import *
from scipy.spatial import cKDTree
H=Head();T=2048;P,F,U=H.P,H.F,H.U
img=cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA)
A=np.stack([U[:,0]*T,U[:,1]*T,np.zeros(len(U))],1).astype('f4');Z,Q,b=ras(A,F,T,T);on=Q>=0
pos=at(P,F,Q,b);nor=at(H.N,F,Q,b);yy,xx=np.nonzero(on);p=pos[on];c=img[on].astype(float);n=nor[on];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
lum=c@np.array([.114,.587,.299]);print('texels',on.sum())
if __name__=='__main__':
    light=lum>140;hairc=lum<95
    s=np.random.RandomState(0).permutation(len(p))[:90000];t=cKDTree(p[s]);L=light[s].astype('f4')
    cand=np.flatnonzero((lum<135)&(p[:,1]<.62)&((lum>=0)));sub=cand[::4];fr=np.zeros(len(sub))
    for i in range(0,len(sub),20000):
        d,j=t.query(p[sub[i:i+20000]],k=48,distance_upper_bound=.022);ok=np.isfinite(d);fr[i:i+20000]=(np.r_[L,0][j]*ok).sum(1)/np.maximum(ok.sum(1),1)
    thin=sub[fr>.42];np.save('thin.npy',thin);print('dark',len(cand),'thin',len(thin))
    im=[]
    for a,b_,f in((0,1,1),(2,1,1),(2,1,-1)):
        g=np.full((900,900,3),255,'u1');m=thin if a==0 else thin[(p[thin][:,0]*f)>0]
        for i in m:cv2.circle(g,(int((p[i,a]*(1 if a==0 else f)+.42)*1070),int((.65-p[i,1])*1300)),1,tuple(int(v) for v in c[i]),-1)
        for k in range(0,13):v=k*.05;cv2.putText(g,f'{v:.2f}',(0,int((.65-v)*1300)),0,.4,(0,0,255),1)
        for k in range(-8,9):v=k*.05;cv2.putText(g,f'{v:.2f}',(int((v+.42)*1070),890),0,.4,(255,0,0),1)
        im.append(g)
    cv2.imwrite('thin.jpg',np.concatenate(im,1),[1,90])
