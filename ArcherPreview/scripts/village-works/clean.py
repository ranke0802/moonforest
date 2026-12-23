# clean.py SRC OUT [names] : the generated buildings of the village (0.4), made ready: real size in metres, the ground at y=0, stray faces
# out, holes lined, blank paint filled, the gate's two leaves cut out as one leaf with its hinge at the origin. pack.mjs packs the result.
import sys,os,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from mesh import Mesh
src,out=sys.argv[1:3];only=sys.argv[3:]
def roofs(m,lift=1.5,gain=1.):
    # The slates came out nearly black and blue beside the village's roofs: lifted, and warmed to their grey brown. gain: the rest of the paint.
    c=m.tex.astype('f4');l=c.mean(2);k=np.clip((84-l)/26,0,1)*np.clip((c[:,:,2]-c[:,:,0]+7)/9,0,1);import cv2;k=cv2.GaussianBlur(k,(0,0),1.2)[:,:,None]
    r=((c-l[:,:,None])*.45+l[:,:,None])*lift*np.array([1.09,1.,.96]);m.tex=np.clip(c*gain*(1-k)+r*k,0,255).astype('u1')
def gatehouse(m):
    roofs(m,1.4);m.drop(np.isin(m.lab,[i for i in range(m.k) if (m.lab==i).sum()<12 and abs(m.lo[i,0]+m.hi[i,0])>.5 and m.lo[i,1]>.02 and m.hi[i,1]<.25 and m.hi[i,0]-m.lo[i,0]>.2]))  # sheets of grey in the towers' openings
    leaf=lambda s:[i for i in range(m.k) if m.lo[i,1]>=-.397 and m.hi[i,1]<=-.009 and abs(m.lo[i,2])<.083 and abs(m.hi[i,2])<.083 and ((m.lo[i,0]>=-.206 and m.hi[i,0]<=.002) if s<0 else (m.lo[i,0]>=-.002 and m.hi[i,0]<=.206))]
    L=m.take(np.isin(m.lab,leaf(-1)));m.drop(np.isin(m.lab,leaf(-1)+leaf(1)))
    z=L.P[:,2];L.P[:,2]=np.where(abs(z)>.0585,np.sign(z)*(.007+abs(z)-.0585),z*.007/.0585)
    k=11/.9536;s=(k,k,k*.82);L.place((k,k,k),(-.2045,-.3953,0));rebake(L,1024);m.place(s,(0,-.3953,0));return {'gatehouse':m,'gate-leaf':L}
def clinic(m):
    f=(m.normals()[:,1]>.8)&(m.P[m.F].mean(1)[:,1]<-.375)&(m.area()>.0002);X,I=m.raster(f);c=m.tex[I[:,1],I[:,0]].astype(float);bad=c.min(1)>188
    from scipy.spatial import cKDTree
    good=cKDTree(X[~bad][:,[0,2]]);gc=c[~bad];q=X[bad][:,[0,2]];new=np.zeros((bad.sum(),3));todo=np.ones(len(q),bool)
    for step in np.arange(1,9)*.145:                       # the stones in front, laid on towards the back
        for dx in (0,.21,-.21):
            i=np.where(todo)[0]
            if not len(i):break
            d,j=good.query(q[i]+[dx*(step>.2),step]);ok=d<.004;new[i[ok]]=gc[j[ok]];todo[i[ok]]=False
    d,j=good.query(q[todo]);new[todo]=gc[j];m.tex[I[bad][:,1],I[bad][:,0]]=new.clip(0,255).astype('u1')
    n=m.normals();q=m.P[m.F].mean(1);m.quad([(-.12,-.26,-.387),(.2,-.26,-.387),(.2,-.045,-.387),(-.12,-.045,-.387)],m.uvat((n[:,2]>.9)&(q[:,2]<-.36)&(q[:,1]>-.3)))   # round the back window
    m.twosided(np.isin(m.lab,[i for i in m.open_parts() if m.lo[i,1]>-.2 and m.hi[i,1]<.0 and abs(m.lo[i,0])<.3 and m.lo[i,2]>.05]))   # the herbs on their string
    roofs(m,1.75,1.1);m.place(7.4/.947,(0,-.4031,-.055));return {'clinic':m}
def slope(m,sign,y0,x=.6):n=m.normals();c=m.P[m.F].mean(1);return (n[:,1]>.35)&(n[:,2]*sign>.25)&(c[:,2]*sign>.01)&(c[:,1]>y0)&(abs(c[:,0])<x)
def smithy(m):
    # Its ridge runs askew: the lining's corners and the open gable are read off the roof's height, not fitted.
    slate=m.uvat(slope(m,-1,-.09));n=m.normals();q=m.P[m.F].mean(1);wall=m.uvat((n[:,2]>.9)&(q[:,2]<-.28)&(q[:,1]<-.07))
    m.quad([(-.37,-.095,-.345),(.29,-.025,-.36),(.29,.16,-.165),(-.37,.12,-.075)],slate);m.quad([(-.37,-.13,-.326),(.33,-.13,-.326),(.33,.035,-.285),(-.37,-.005,-.265)],wall)
    m.quad([(-.345,-.145,-.335),(-.345,-.1,.09),(-.345,.17,.03),(-.345,.17,-.02)],wall)
    roofs(m,1.5,1.12);m.place(7.4/.9575,(0,-.3772,-.04));return {'smithy':m}
def training(m):
    for s in (1,-1):m.lining(slope(m,s,.05),.03,.02)
    f=(m.normals()[:,1]>.9)&(m.P[m.F].mean(1)[:,1]<-.28);t=m.uvat(f);y=-.2985;m.quad([(-.44,y,.245),(.44,y,.245),(.44,y,-.25),(-.44,y,-.25)],t,False)
    m.place(7.6/.952,(0,-.3015,0));return {'training':m}
def tower(m):
    # The bell is the game's own (scenery-items.js watch-bell: it swings and has a rope): the model's stands down.
    c=(m.lo+m.hi)/2;bell=[i for i in range(m.k) if abs(c[i,0])<.03 and abs(c[i,2]+.04)<.05 and m.lo[i,1]>.13 and m.hi[i,1]<.42 and m.hi[i,0]-m.lo[i,0]<.11 and m.hi[i,2]-m.lo[i,2]<.11];print('bell parts',bell,[(m.lo[i].round(3).tolist(),m.hi[i].round(3).tolist()) for i in bell]);m.drop(np.isin(m.lab,bell))
    for s in (1,-1):n=m.normals();m.lining((n[:,1]>.35)&(n[:,0]*s>.25)&(m.P[m.F].mean(1)[:,0]*s>.01)&(m.P[m.F].mean(1)[:,1]>.28),.02,.014,2)
    m.place(10/.9517,(0,-.4758,-.036));return {'bell-tower':m}
def ward(m):
    c=m.P[m.F]
    for i,b in ((884,1),(3479,1)):assert abs(np.dot(c[i,(b+1)%3]-c[i,b],c[i,(b+2)%3]-c[i,b]))<.004;m.complete(i,b)
    f=(m.normals()[:,1]>.95)&(m.P[m.F].mean(1)[:,1]<-.2);t=m.uvat(f);y=-.2112;m.quad([(-.4,y,.07),(.4,y,.07),(.4,y,-.155),(-.4,y,-.155)],t,False)
    # its floor once more as loose flagstones for the yard and the ring; the cots came out short: the whole is drawn deeper
    s=m.take(np.isin(m.lab,[i for i in range(m.k) if m.hi[i,1]<-.2]));k=6.6/.955;s.place((k*.62,k*.62,k*.9),(-.007,-.241,.012));rebake(s,512);c=s.tex.astype('f4');l=c.mean(2,keepdims=True);s.tex=np.clip((l+(c-l)*.55)*[1.22,1.24,1.27],0,255).astype('u1')
    roofs(m,1.55);m.place((k,k,k*1.24),(0,m.P[:,1].min(),0));return {'ward':m,'flagstones':s}
def apothecary(m):
    k=[i for i in range(m.k) if m.lo[i,1]>.05 and m.hi[i,1]<.27 and m.hi[i,2]<-.08 and m.lo[i,2]>-.3 and m.hi[i,0]-m.lo[i,0]<.12];m.twosided(np.isin(m.lab,k));m.place(3.1/.96,(0,m.P[:,1].min(),0));return {'apothecary':m}
def rebake(m,size):
    # a small picture of its own instead of a corner of the gatehouse's
    import xatlas,cv2
    old=m.U.copy();v,i,uv=xatlas.parametrize(m.P.astype('f4'),m.F.astype('u4'),m.N.astype('f4'));o=m.tex;m.P,m.N,m.F=m.P[v],m.N[v],i.astype('i8');m.U=uv.astype('f8');old=old[v];S=size*2;img=np.zeros((S,S,3),'u1');hit=np.zeros((S,S),'u1');m.tex=img;keep=m.P;m.P=np.c_[old,np.zeros(len(old))];X,I=m.raster(np.ones(len(m.F),bool));m.P=keep;H,W=o.shape[:2]
    x=np.clip(X[:,0]*W-.5,0,W-1.001);y=np.clip(X[:,1]*H-.5,0,H-1.001);a,b=x.astype(int),y.astype(int);u,w=(x-a)[:,None],(y-b)[:,None];g=o.astype('f4');img[I[:,1],I[:,0]]=(g[b,a]*(1-u)*(1-w)+g[b,a+1]*u*(1-w)+g[b+1,a]*(1-u)*w+g[b+1,a+1]*u*w).round();hit[I[:,1],I[:,0]]=1
    from scipy.ndimage import distance_transform_edt
    j=distance_transform_edt(hit==0,return_distances=False,return_indices=True);m.tex=cv2.resize(img[j[0],j[1]],(size,size),interpolation=cv2.INTER_AREA);m.parts()
def spikes(m):m.place(3.4/.9575,(0,-.1448,0));return {'spikes':m}
def palisade(m):
    c=(m.P.min(0)+m.P.max(0))/2;w=np.ptp(m.P,0);m.place((4.1/w[0],3.4/w[1],4.1/w[0]),(c[0],m.P[:,1].min(),c[2]));return {'palisade':m}
def dummy(m):c=(m.P.min(0)+m.P.max(0))/2;m.place(1.85/np.ptp(m.P[:,1]),(c[0],m.P[:,1].min(),c[2]));return {'training-dummy':m}
for name in ('gatehouse','clinic','smithy','training','tower','spikes','palisade','dummy','ward','apothecary'):
    f=f'{src}/m-{name}.glb'
    if (only and name not in only) or not os.path.exists(f) or name not in globals():continue
    for n,o in globals()[name](Mesh(f)).items():o.write(f'{out}/{n}.glb')
