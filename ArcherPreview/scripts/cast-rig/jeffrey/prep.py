# prep.py : the generated head set straight, brought to size and place, fewer triangles
from gh import *
import subprocess,pickle
S=.305;EYE=1.675;MID=-.004;Z0=.012
H=Head();P=H.P.astype(float).copy();x,y,z=P.T
# the drawing tilts his face: eyes and mouth on one level, the middle line stays upright
y=y-.078*x;eye=.4575
# the nose a little back to the middle
g=np.exp(-((x+.02)/.07)**2-((y-.34)/.10)**2)*np.clip((z-.18)/.1,0,1);x=x+.012*g
Q=np.stack([x*S+MID,(y-eye)*S+EYE,z*S+Z0],1).astype('f4')
if __name__=='__main__':
    _,first,inv=np.unique(np.round(H.P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();F=inv[H.F];V=Q[first]
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N=np.zeros_like(V)
    for k in range(3):np.add.at(N,F[:,k],fn)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    d=np.load('cls.npz');sk=d['skin'];
    # the baked lines are skin: a dark triangle whose neighbourhood in space is skin and that lies on the jaw or the neck
    c=V[F].mean(1);u=(c-[MID,EYE,Z0])/S+[0,eye,0]
    from scipy.spatial import cKDTree
    hair=sk<.5;jaw=hair&(u[:,1]<.47)&(cKDTree(c[sk>.7]).query(c,distance_upper_bound=.006)[0]<.006)
    # hair stands off or hangs: thick; a line is no thicker than a finger's breadth of triangles: far from solid hair
    solid=hair&(cKDTree(c[sk>.7]).query(c)[0]>.0055);dd=cKDTree(c[solid]).query(c)[0];line=jaw&(dd>.0045);sk=np.where(line,1.,sk);print('line tris',line.sum())
    un=(V-[MID,EYE,Z0])/S+[0,eye,0];cu=un[F].mean(1)
    # brows and lashes are drawn on the skin
    sk=np.where((sk<.5)&(cu[:,1]<.60)&(cu[:,1]>.36)&(np.abs(cu[:,0]+.01)<.20)&(cu[:,2]>.12)&(cKDTree(c[solid&(cu[:,2]>.0)]).query(c)[0]>.004),1.,sk)
    # the ridges the lines had left in the shape, and the lumps of neck and eyes, go: evened over the surface
    from scipy.sparse import coo_matrix,diags
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);G=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr();G.data[:]=1;G=diags(1/np.asarray(G.sum(1)).ravel())@G
    lv=np.unique(F[line]);dl=cKDTree(V[lv]).query(V)[0];sv=np.zeros(len(V));np.maximum.at(sv,F.ravel(),np.repeat(sk>.5,3));hv=np.zeros(len(V));np.maximum.at(hv,F.ravel(),np.repeat(sk<.5,3))
    m=np.clip(1-(dl-.007)/.008,0,1)*(sv>0)*(hv<1);neck=np.clip((.20-un[:,1])/.06,0,1)*(un[:,2]<.12)*(sv>0)*(hv<1)*np.clip((un[:,1]-.03)/.03,0,1);m=np.maximum(m,neck);sm=V.astype(float).copy()
    # Taubin's pair of steps: smooth, no thinner
    for i in range(110):
        for f in(.55,-.58):sm=sm+(G@sm-sm)*(f*m)[:,None]
    V=sm.astype('f4');q=V.astype(float).copy()
    fm=(sv>0)*(hv<1)*np.clip((un[:,2]-.02)/.06,0,1)*(np.abs(un[:,0])<.24)
    for i in range(60):
        for f in(.55,-.57):q=q+(G@q-q)*(f*fm)[:,None]
    def vn(X):
        fn=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);o=np.zeros_like(X)
        for k in range(3):np.add.at(o,F[:,k],fn)
        return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-12)
    N=vn(V);NS=vn(q);Q[:]=V[inv]
    skin=(sk>.5);vs=np.zeros(len(V));w=np.zeros(len(V))
    for k in range(3):np.add.at(vs,F[:,k],skin);np.add.at(w,F[:,k],1)
    vs=vs/w;un=(V-[MID,EYE,Z0])/S+[0,eye,0];face=np.clip((un[:,2]-.05)/.1,0,1)*np.clip((un[:,1]-.08)/.04,0,1)*np.clip((.62-un[:,1])/.06,0,1)*(vs>.3);print('face corners',(face>.5).sum())
    keepT=cu[:,1]>.045;A=np.concatenate([N*(1+1.2*face)[:,None],vs[:,None]],1).astype('<f4')
    b=np.array([len(V),int(keepT.sum()),4],'<u4').tobytes()+V.astype('<f4').tobytes()+A.tobytes()+F[keepT].astype('<u4').tobytes()+np.array([.012*8,.012*8,.012*8,.05*8],'<f4').tobytes();open('d.bin','wb').write(b)
    print(subprocess.run(['node','dec.mjs','d.bin','d.out',sys.argv[1] if len(sys.argv)>1 else '4300'],capture_output=True,text=True))
    G=np.fromfile('d.out','<u4').reshape(-1,3).astype('i4');use=np.unique(G);to=np.full(len(V),-1);to[use]=np.arange(len(use));LV,LF=V[use],to[G].astype('i4');cc=LV[LF].mean(1);_,ix=cKDTree(V[F].mean(1)).query(cc,k=5);ls=skin[ix].mean(1)>.5;lu=(cc-[MID,EYE,Z0])/S+[0,eye,0];ls&=~((lu[:,1]>.60)&(lu[:,2]<.15))&~((lu[:,1]>.26)&(lu[:,2]<-.09))
    # islands: a few triangles of one kind in the middle of the other
    from scipy.sparse import coo_matrix as cm;from scipy.sparse.csgraph import connected_components as cp_
    for kind,least in((False,16),(True,10)):
        ed={};pr=[]
        for t in np.flatnonzero(ls==kind):
            for a_,b_ in((0,1),(1,2),(2,0)):
                k_=tuple(sorted((LF[t][a_],LF[t][b_])))
                if k_ in ed:pr.append((ed[k_],t))
                else:ed[k_]=t
        pr=np.array(pr);_,co=cp_(cm((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(LF),)*2),directed=False);sz=np.bincount(co)[co];fl=(ls==kind)&(sz<least);print('islands',kind,fl.sum());ls=np.where(fl,not kind,ls)
    pickle.dump(dict(NS=NS[use],V=LV,F=LF,N=N[use],vs=vs[use],skin=ls,hiV=Q,hiF=H.F,hiU=H.U,hiskin=skin,S=S,EYE=EYE,MID=MID,Z0=Z0,eye=eye),open('low.pkl','wb'));print(len(LV),len(LF),'skin',ls.sum(),LV.min(0),LV.max(0))
    class O:pass
    o=O();o.P=LV.astype('f4');o.N=N[use].astype('f4');o.F=LF;o.U=np.zeros((len(LV),2),'f4');o.tex=np.zeros((4,4,3),'u1')
    def v(yw,p=0):
        R=turn(o.P,yw,p);wd=640;k=wd/.33;c0=turn(np.array([[0,1.70,0.]]),0,p)[0,1];A=np.stack([R[:,0]*k+wd/2,(c0-R[:,1])*k+wd/2,R[:,2]*k],1);Z,q,bb=ras(A,o.F,wd,wd,cull=False);im=np.full((wd,wd,3),255,'u1');h=q>=0;n=np.cross(R[o.F[:,1]]-R[o.F[:,0]],R[o.F[:,2]]-R[o.F[:,0]]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;l=np.clip(n@np.array([.4,.5,.75]),0,1)*.7+.3;co=np.where(ls[:,None],[120,190,250],[110,90,90])*l[:,None];co[n[:,2]<0]=(0,0,255);im[h]=co[q[h]];return im
    cv2.imwrite('lo.jpg',np.concatenate([row([v(0),v(45),v(-45)]),row([v(90),v(180),v(0,35)])]),[1,88])
