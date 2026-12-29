# thinlib.py : what is seen of a net, thinning in passes, and how far a thinned net is from the one it came from
from base import *
import subprocess,shutil
from scipy.spatial import cKDTree
CTX={}   # names, JT: set by who uses poses()
def seen(P,F,others=(),span=None,mid=None,n=1100,yaws=24,pitch=(-50,-30,-12,0,15,35,60,85),count=None):
    # how many pixels of each triangle (either side: the game draws both) are ever seen, from all round
    lo,hi=P[F].min((0,1)),P[F].max((0,1));mid=(lo+hi)/2 if mid is None else mid;span=np.linalg.norm(hi-lo)*1.01 if span is None else span;k=n/span;tot=np.zeros(len(F),int)
    for a in pitch:
        for y in range(yaws if a<80 else 1):
            Rm=rot(y*360/yaws,a);X=(P-mid)@Rm.T;scr=np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1);t=X[F];fr=np.arange(len(F));Z,Q,_=ras(scr,F[fr],n,n);q=Q[Q>=0];tot[fr]+=np.bincount(q,minlength=len(fr))
    return tot
def grow(P,F,on,rings):
    _,i=weld(P,2e-6);G=i[F]
    for _ in range(rings):v=np.zeros(i.max()+1,bool);v[G[on].ravel()]=1;on=v[G].any(1)
    return on
def poses(p,which):
    W=np.zeros((len(p['P']),len(CTX['names'])));np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),p['J'].ravel()),p['W'].ravel());out=[];X=np.c_[p['P'],np.ones(len(p['P']))]
    for clip,k in which:M=np.array(CTX['JT']['clips'][clip][k]).reshape(-1,4,4);out.append(np.einsum('vj,jab,va->vb',W,M,X)[:,:3])
    return out
def run(p,F,passes,which,uvw=.35,nrm=.0022,bend=.7,color=None):
    D=HERE+'/w/thin';shutil.rmtree(D,ignore_errors=True);os.makedirs(D);P=p['P'].astype('f4');ext=float((P.max(0)-P.min(0)).max());a=P[F].astype(float);area=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1).sum()/2;u=p['U'][F].astype(float);ua=np.abs((u[:,1,0]-u[:,0,0])*(u[:,2,1]-u[:,0,1])-(u[:,1,1]-u[:,0,1])*(u[:,2,0]-u[:,0,0])).sum()/2;m_uv=np.sqrt(area/max(ua,1e-9))
    A=[p['U']*1.,p['N']*1.];w=[(m_uv*uvw if color is None else color)/ext]*2+[nrm/ext]*3
    for q in (poses(p,which) if which else []):A.append(q-q.mean(0)-0);w+=[bend/ext]*3
    A=np.concatenate(A,1).astype('f4');P.tofile(D+'/P.f4');A.tofile(D+'/A.f4');F.astype('u4').tofile(D+'/F.u4')
    for k,q in enumerate(passes):q['lock'].astype('u1').tofile(D+'/L%d'%k)
    json.dump(dict(attributes=A.shape[1],weights=w,passes=[{**{a:b for a,b in q.items() if a!='lock'},'lock':'L%d'%k} for k,q in enumerate(passes)]),open(D+'/spec.json','w'));subprocess.run(['node',HERE+'/thin.mjs',D],check=True);return np.fromfile(D+'/F.u4','u4').reshape(-1,3).astype(int),json.load(open(D+'/log.json'))
@njit(cache=True)
def _pt(p,T,C):
    out=np.full(len(p),1e9)
    for i in range(len(p)):
        for t in C[i]:
            a,b,c=T[t,0],T[t,1],T[t,2];ab=b-a;ac=c-a;ap=p[i]-a;d1=(ab*ap).sum();d2=(ac*ap).sum()
            if d1<=0 and d2<=0:q=a
            else:
                bp=p[i]-b;d3=(ab*bp).sum();d4=(ac*bp).sum()
                if d3>=0 and d4<=d3:q=b
                else:
                    vc=d1*d4-d3*d2
                    if vc<=0 and d1>=0 and d3<=0:q=a+ab*(d1/(d1-d3) if d1!=d3 else 0.)
                    else:
                        cp=p[i]-c;d5=(ab*cp).sum();d6=(ac*cp).sum()
                        if d6>=0 and d5<=d6:q=c
                        else:
                            vb=d5*d2-d1*d6
                            if vb<=0 and d2>=0 and d6<=0:q=a+ac*(d2/(d2-d6) if d2!=d6 else 0.)
                            else:
                                va=d3*d6-d5*d4
                                if va<=0 and d4-d3>=0 and d5-d6>=0:q=b+(c-b)*((d4-d3)/max((d4-d3)+(d5-d6),1e-18))
                                else:dn=1/(va+vb+vc) if va+vb+vc!=0 else 0.;q=a+ab*(vb*dn)+ac*(vc*dn)
            e=((p[i]-q)**2).sum()
            if e<out[i]:out[i]=e
    return np.sqrt(out)
def apart(p,T):
    # distance from places to a net of triangles
    S,I=[],[]
    long=np.maximum(np.maximum(np.linalg.norm(T[:,1]-T[:,0],axis=1),np.linalg.norm(T[:,2]-T[:,0],axis=1)),np.linalg.norm(T[:,2]-T[:,1],axis=1));k=np.clip(np.ceil(long/.006),1,12).astype(int)
    for q in np.unique(k):
        t=np.flatnonzero(k==q)
        for i in range(q+1):
            for j in range(q+1-i):S.append(T[t,0]*(1-(i+j)/q)+T[t,1]*(i/q)+T[t,2]*(j/q));I.append(t)
    S=np.concatenate(S);I=np.concatenate(I);return _pt(p,T,I[cKDTree(S).query(p,k=min(24,len(S)))[1]])
def off(P,F0,F1,dense=3):
    # how far the old surface lies from the new one and back, mm (places all over the triangles, against the other's planes near by)
    def pts(F,k):g=[(i/k,j/k) for i in range(k+1) for j in range(k+1-i)];t=P[F];return np.concatenate([t[:,0]*(1-u-v)+t[:,1]*u+t[:,2]*v for u,v in g])
    a=pts(F0,dense);b=pts(F1,dense);da=apart(a,P[F1]);db=apart(b,P[F0]);n=len(F0);k=len(a)//n;return da.reshape(k,n).max(0)*1000,db.reshape(len(b)//len(F1),len(F1)).max(0)*1000
def outline(P,F0,F1,yaws=(0,45,90,-45,-90,180),span=.42):
    # the outer edge in some views: the farthest that the new one steps in or out, and the share of pixels that change, mm
    out={};n=1600;k=n/span;mid=(P[F0].min((0,1))+P[F0].max((0,1)))/2
    for y in yaws:
        X=(P-mid)@rot(y).T;s=np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1);a=ras(s,F0,n,n)[1]>=0;b=ras(s,F1,n,n)[1]>=0;da=cv2.distanceTransform((~a).astype('u1'),cv2.DIST_L2,5);db=cv2.distanceTransform((~b).astype('u1'),cv2.DIST_L2,5);out[y]=round(max(np.percentile(da[b],99.99) if b.any() else 0,np.percentile(db[a],99.99))/k*1000,2)
    return out
def looks(p,F0,F1,tex,span,at,which=None,views=((0,0),(45,0),(90,0),(135,0),(180,0),(-135,0),(-90,0),(-45,0),(30,35),(200,35)),n=700):
    # what one would see of it: share (of a thousand) of its pixels whose colour is another one, a pixel's slip allowed; and the worst view
    out=[]
    for P_ in ([p['P'].astype(float)]+(poses(p,which) if which else [])):
        for y,q in views:
            im=[]
            for F_ in(F0,F1):x=M_();x.P,x.N,x.U,x.F,x.tex=P_,p['N'],p['U'],F_,tex;im.append(view([x],y,q,span,at,n,light=0,back=1.).astype(int))
            d=np.full((n,n),999)
            for dy in(-1,0,1):
                for dx in(-1,0,1):d=np.minimum(d,np.abs(im[0]-np.roll(im[1],(dy,dx),(0,1))).max(-1))
            on=(np.abs(im[0]-205).max(-1)>3)|(np.abs(im[1]-205).max(-1)>3);out.append(1000*((d>34)&on).sum()/on.sum())
    return round(float(np.mean(out)),2),round(float(np.max(out)),2)
