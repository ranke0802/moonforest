# fit.py: from the fallen nets to the corners of the model; writes ride-skirt.bin and pictures
import numpy as np,struct,sys,subprocess,os
from scipy.ndimage import map_coordinates as mc
from cloth import comps
from cage import lay,net,HB
import floor
SLIDE=np.radians(float(os.environ.get('SLIDE',62)))
F=np.load('fine.npz');Q=F['Q'].astype(float);weld=F['weld'];P=F['P'].astype(float);Nr=F['N'].astype(float)/127;I=F['I'];wsk=np.zeros(len(Q));np.maximum.at(wsk,weld,F['wsk']);W=weld[I];W=W[(W[:,0]!=W[:,1])&(W[:,1]!=W[:,2])&(W[:,0]!=W[:,2])]
full=comps(W,len(Q));disc=[np.where(full==g)[0] for g in np.unique(full[wsk>0]) if 40<(full==g).sum()<900 and Q[full==g][:,1].max()<.70][0]
FL=floor.deep[W].any(1)|floor.disc[W].all(1);sv=np.where(wsk>0)[0];act=wsk>0;T=W[act[W].all(1)];c=comps(T,len(Q));ids,cnt=np.unique(c[np.unique(T)],return_counts=True);main=ids[cnt.argmax()];TA=W[act[W].any(1)&~FL]
# corners inside or outside: the lining and the folded hem keep under the cloth they lie under
def solve(tag):
    S=np.load(f'scene-{tag}.npz');D=np.load(f'out-{tag}.npz');X=D['X']+HB;o,h,n=S['o'],float(S['h']),S['n'];G=[S[k].reshape(n[2],n[1],n[0]) for k in('H','J')]
    away=np.zeros(0,int);x=Q.copy();L=lay(X,Q[sv],net);k=np.clip(wsk[sv]*4,0,1)[:,None];x[sv]=Q[sv]*(1-k)+L*k
    # the bag and what hangs on it keep their shape: turned as the cloth under them is, and lifted off it
    own=[sv[c[sv]==g] for g in np.unique(c[sv]) if g!=main and (c[sv]==g).sum()>=3];own=[m for m in own if not np.isin(m,disc).all()]
    if own:
        allm=np.where(np.isin(full,np.unique(full[np.concatenate(own)]))&(full!=full[np.argmax(c==main)]))[0]
        m=allm;y=Q[m]
        # slid round to the back of her hip, off the thigh
        import cage as cg
        rad=lambda q,ang:np.array([cg.R[int(round(np.clip((cg.TOP-h_)/(cg.TOP-cg.LOW)*(cg.M-1),0,cg.M-1))),int(round(t_/(2*np.pi)*cg.C))%cg.C] for h_,t_ in zip(q[:,1],ang)])
        ang=np.arctan2(y[:,0]-cg.MID[0],y[:,2]-cg.MID[1]);r=np.hypot(y[:,0]-cg.MID[0],y[:,2]-cg.MID[1])-rad(y,ang)+rad(y,ang+SLIDE);ys=y.copy();ys[:,0]=cg.MID[0]+r*np.sin(ang+SLIDE);ys[:,2]=cg.MID[1]+r*np.cos(ang+SLIDE)
        l=lay(X,ys,net);a=y-y.mean(0);u,_,vt=np.linalg.svd(a.T@(l-l.mean(0)));d=np.sign(np.linalg.det(u@vt));R=u@np.diag([1,1,d])@vt;top=y[:,1]>np.quantile(y[:,1],.85)
        z=a@R;z+=(l[top]-z[top]).mean(0);skin=np.where((c==main)&(wsk>.5)&~floor.hidden)[0]
        from scipy.spatial import cKDTree
        def gap(P0,V,Nn,pts):
            _,i=cKDTree(P0).query(pts);return ((pts-P0[i])*Nn[i]).sum(1),Nn[i]
        n0,n1=normals(Q),normals(x)
        for it in range(40):
            g1,nn=gap(x[skin],None,n1[skin],z);g0,_=gap(Q[skin],None,n0[skin],y);short=np.maximum(0,np.maximum(g0,-.004)-g1);k=short.argmax()
            if short[k]<.002:break
            z+=nn[k]*short[k]*.5
        x[m]=z;print(tag,'bag moved out in',it,'steps by',np.linalg.norm(z.mean(0)-l.mean(0)).round(3))
    away=np.where(floor.hidden)[0]
    import drape2_caps as dc;C_=dc.caps(D['legs'])
    def field(p):
        q=(p-HB-o)/h;best=np.full(len(p),9.);nr=np.zeros_like(p)
        for g in G:
            v=mc(g,[q[:,2],q[:,1],q[:,0]],order=1,mode='nearest');e=.6;gr=np.stack([mc(g,[q[:,2],q[:,1],q[:,0]+e],order=1,mode='nearest')-mc(g,[q[:,2],q[:,1],q[:,0]-e],order=1,mode='nearest'),mc(g,[q[:,2],q[:,1]+e,q[:,0]],order=1,mode='nearest')-mc(g,[q[:,2],q[:,1]-e,q[:,0]],order=1,mode='nearest'),mc(g,[q[:,2]+e,q[:,1],q[:,0]],order=1,mode='nearest')-mc(g,[q[:,2]-e,q[:,1],q[:,0]],order=1,mode='nearest')],1);gr/=np.maximum(1e-6,np.linalg.norm(gr,axis=1,keepdims=True))
            b=v<best;best[b]=v[b];nr[b]=gr[b]
        for ax,ay,az,r,bx,by,bz,r2 in C_:
            a=np.array([ax,ay,az])+HB;d=np.array([bx,by,bz])+HB-a;t=np.clip(((p-a)@d)/max(1e-9,d@d),0,1)[:,None];w=p-(a+d*t);l=np.linalg.norm(w,axis=1);v=l-(r+(r2-r)*t[:,0]);b=v<best;best[b]=v[b];nr[b]=w[b]/np.maximum(1e-6,l[b])[:,None]
        return best,nr
    free=act&(Q[:,1]<.93);free[away]=False;tri=TA[free[TA].all(1)];mg=.006;first=None
    for it in range(60):
        mv=np.zeros_like(x);ct=np.zeros(len(x));worst=9
        for w3 in ((1/3,1/3,1/3),(.5,.5,0),(0,.5,.5),(.5,0,.5)):
            p=x[tri[:,0]]*w3[0]+x[tri[:,1]]*w3[1]+x[tri[:,2]]*w3[2];d,nr=field(p);b=d<mg;worst=min(worst,d.min());s=nr[b]*(mg-d[b])[:,None]
            for j in range(3):
                if w3[j]:np.add.at(mv,tri[b][:,j],s);np.add.at(ct,tri[b][:,j],1)
        i_=np.where(free)[0];d,nr=field(x[i_]);b=d<mg;worst=min(worst,d.min());np.add.at(mv,i_[b],nr[b]*(mg-d[b])[:,None]);np.add.at(ct,i_[b],1)
        if first is None:first=(worst,(d<0).sum())
        g=ct>0
        if not g.any():break
        x[g]+=mv[g]/ct[g][:,None]*.9
    print(tag,'before: deepest %.1f mm, %d corners; after %d rounds: deepest %.1f mm'%(first[0]*1000,first[1],it+1,worst*1000))
    return x,S
def normals(x):
    n=np.zeros_like(x);U=W[~FL];f=np.cross(x[U[:,1]]-x[U[:,0]],x[U[:,2]]-x[U[:,0]]);[np.add.at(n,U[:,j],f) for j in range(3)];return n/np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
def turn(n0,a,b): # n0 turned as a is to b
    v=np.cross(a,b);c_=(a*b).sum(1);k=1/np.maximum(1e-3,1+c_);return n0*c_[:,None]+np.cross(v,n0)+v*((v*n0).sum(1)*k)[:,None]
if __name__=='__main__':
    bagc=np.unique(full[(wsk>0)&(full!=full[np.argmax(c==main)])]);
    idx=np.where((F['wsk']>0)|np.isin(full[weld],bagc))[0];unit=1/40000;out=bytearray(struct.pack('<IIIfI',0x32435243,len(P),len(idx),unit,int(open('floor.txt').read())));pad=lambda b:b+bytes((-len(b))%4);out+=pad(idx.astype('<u2').tobytes());n0=normals(Q);res={}
    for tag in('solo','duo'):
        x,S=solve(tag);mv=x[weld[idx]]-Q[weld[idx]];n1=normals(x);nn=turn(Nr[idx],n0[weld[idx]],n1[weld[idx]]);bad=~(np.linalg.norm(nn,axis=1)>.2);nn[bad]=n1[weld[idx]][bad];nn[~(np.linalg.norm(nn,axis=1)>.2)]=[0,1,0];nn/=np.linalg.norm(nn,axis=1,keepdims=True)
        print(tag,'farthest move %.2f m'%np.abs(mv).max());out+=pad(np.round(mv/unit).clip(-32767,32767).astype('<i2').tobytes());out+=pad(np.round(nn*127).astype('i1').tobytes());res[tag]=(x,S)
    open('ride-skirt.bin','wb').write(out);print(len(out),'bytes',len(idx),'corners')
    import pickle;pickle.dump({k:v[0] for k,v in res.items()},open('fit.pkl','wb'))
    import cv2
    def wr(f,a,t):a=np.ascontiguousarray(np.asarray(a),dtype=t).ravel();f.write(struct.pack('i',len(a)));f.write(a.tobytes())
    vs=[(90,8),(135,14),(180,14),(225,14),(45,14),(0,14),(110,40),(300,20)];rows=[]
    for tag in('duo','solo'):
        x,S=res[tag]
        with open('/tmp/fr.bin','wb') as f:
            wr(f,[460,460,8,4]+[e for a,p in vs for e in(np.radians(a),np.radians(p),0,-.25,0,1.25)],'f4')
            for col,P_,T_ in [([205,90,70],S['seat_h'],S['seat_ht']),([245,236,228],x-HB,W[~FL])]+([([95,90,80],S['seat_j'],S['seat_jt'])] if len(S['seat_j']) else []):wr(f,col,'f4');wr(f,P_,'f4');wr(f,T_,'i4')
        subprocess.run(['./ras','/tmp/fr.bin','/tmp/fr.ppm'],check=True);rows.append(cv2.imread('/tmp/fr.ppm'))
    cv2.imwrite('fit.jpg',np.vstack(rows),[1,86])
