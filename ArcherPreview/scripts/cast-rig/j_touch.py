# j_touch.py : Joachim, what no painting shows: the back of his hair (locks drawn to the tie), and a brown patch on the back of the left pauldron
import pickle,numpy as np,cv2,sys
from scipy.spatial import cKDTree
M=pickle.load(open('j-mesh.pkl','rb'));ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
def texels(S,T,keep):
    H,W=T.shape[:2];P,N,uv,I=S['P'],S['N'],S['uv'],S['i'];I=I[keep[I].any(1)];pos=np.full((H,W,3),np.nan,'f4');nor=pos.copy();prt=np.zeros((H,W),'i2')-1;pt=np.rint(S['part']).astype(int)
    for t in I:
        q=uv[t]*[W,H]-.5;x0,y0=np.maximum(np.floor(q.min(0)-1).astype(int),0);x1,y1=np.minimum(np.ceil(q.max(0)+1).astype(int),[W-1,H-1])
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));a,b,c=q;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;L=np.stack([l0,l1,1-l0-l1],-1);e=1.2/max(np.sqrt(abs(d)),1.);g=(L>-e).all(-1);L=L[g];yy,xx=Y[g],X[g];new=np.isnan(pos[yy,xx,0])|(L>=-1e-6).all(1);pos[yy[new],xx[new]]=(L@P[t])[new];nor[yy[new],xx[new]]=(L@N[t])[new];prt[yy[new],xx[new]]=pt[t[0]]
    return pos,nor,prt
if __name__=="__main__" and "head" in sys.argv:
    T=cv2.imread('j-tex-head-raw.png');S=M['head'];pos,nor,prt=texels(S,T,S['P'][:,2]<.02);ok=~np.isnan(pos[...,0]);p=pos[ok].astype(float);n=nor[ok];old=T[ok].astype(float);lo=old@LW;rb=old[:,2]-old[:,0]
    hairy=(p[:,1]>1.478)&(lo<135)&~((old[:,1]>old[:,2])&(old[:,1]>old[:,0]+8));base=np.median(old[hairy&(lo>70)&(lo<100)],0);print('hair',base,hairy.sum())
    tie=np.array([.046,1.506]);dx,dy=p[:,0]-tie[0],p[:,1]-tie[1];s=np.degrees(np.arctan2(-dx,dy));t=np.hypot(dx,dy);s=s+26*np.sin(np.clip(t/.17,0,1)*np.pi)*.5
    rg=np.random.RandomState(4);lum=np.ones(len(p));ink=np.zeros(len(p));lite=np.zeros(len(p));edges=np.cumsum(np.r_[-125.,rg.choice([9.,13.,18.,24.],26,p=[.25,.3,.27,.18])*rg.uniform(.9,1.15,26)])
    for k,c in enumerate(edges[:-1]):
        w=edges[k+1]-c;b=rg.uniform(-60,60);way=(t-.08)*b;u=(s-c-way)/w;on=(u>0)&(u<1.2);lum*=np.where(on,rg.uniform(.965,1.03)*(1-.12*ss(.55,1.,u)*ss(1.2,1.02,u)-.04*ss(.18,0,u)),1.)
        for j in range(rg.randint(2,5)):
            t0=rg.uniform(.010,.075);t1=t0+rg.uniform(.05,.12);v=np.clip((t-t0)/(t1-t0),0,1);body=np.where((t>t0)&(t<t1),np.sin(np.pi*v),0);off=0 if j==0 else rg.uniform(.1,.9)*w;wd=(rg.uniform(.0007,.0012) if j==0 else rg.uniform(.0004,.0007))*(.3+.7*body);d=np.abs(np.radians(s-c-way-off))*np.maximum(t,.02);a_=(rg.uniform(.45,.75) if j==0 else rg.uniform(.18,.42))*(1-ss(wd*.45,wd*1.4,d))*ss(0,.28,body)
            if j and rg.rand()<.25:lite=np.maximum(lite,a_)
            else:ink=np.maximum(ink,a_)
    lum*=(1-.16*ss(1.55,1.485,p[:,1]))*(1+.05*np.exp(-((p[:,1]-1.625)/.022)**2));col=base*lum[:,None];col=col*(1-.35*lite[:,None])+np.array([98,112,148.])*.35*lite[:,None];col=col*(1-ink[:,None])+np.array([38,40,56.])*ink[:,None]
    tail=(p[:,1]<1.512)&(p[:,0]>.030)&(p[:,2]<-.055);w=ss(.10,.55,-n[:,2])*ss(-.005,-.040,p[:,2])*hairy*~tail*ss(1.482,1.492,p[:,1])
    # flakes left on the neck under the hair take the skin's colour
    nk=(p[:,1]<1.478)&(p[:,2]<.01)&(lo<150)&(np.abs(p[:,0])<.062)&~((old[:,1]>old[:,2]-2)&(old[:,1]>old[:,0]+6));sk=np.array([152,178,218.]);o=old*(1-w[:,None])+col*w[:,None];O=T.copy();O[ok]=o.clip(0,255).astype('u1');cv2.imwrite('j-tex-head.png',O);print('back texels',int((w>.5).sum()),'neck flakes',nk.sum())
if __name__=="__main__" and "body" in sys.argv:
    T=cv2.imread('j-tex-body-raw.png');S=M['body'];k=(S['P'][:,0]>.15)&(S['P'][:,1]>1.30)&(S['P'][:,2]<.03);pos,nor,prt=texels(S,T,k);ok=~np.isnan(pos[...,0]);p=pos[ok].astype(float);n=nor[ok];old=T[ok].astype(float);lo=old@LW;rb=old[:,2]-old[:,0]
    box=(p[:,0]>.172)&(p[:,0]<.235)&(p[:,1]>1.345)&(p[:,1]<1.402)&(p[:,2]<.01)&((n[:,2]<-.1)|(n[:,1]>.3));bad=box&((lo<118)|(rb>26));good=np.flatnonzero((p[:,0]>.18)&(p[:,1]>1.33)&(lo>135)&(rb<22)&(p[:,2]<.0));good=good[np.random.RandomState(1).rand(len(good))<.2];print('patch',bad.sum(),'metal',len(good));d,i=cKDTree(p[good]).query(p[bad],k=60);o=old.copy();o[bad]=np.median(old[good][i],1);O=T.copy();O[ok]=o.clip(0,255).astype('u1');cv2.imwrite('j-tex-body.png',O)
