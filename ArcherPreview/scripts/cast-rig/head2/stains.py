# stains.py who : single stains on the skin of the untouched head, in its own 4096 picture. Lists candidates; cleans only those named in tools/stains.json, each by a small patch from what lies right beside it.
import sys,os,json,numpy as np,cv2,ctypes;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from hview import load
G='/home/claude/wt/out-heads';R=ctypes.CDLL(G+'/tools/ras.so');q_=lambda a:a.ctypes.data_as(ctypes.c_void_p);who=sys.argv[1];SE={'e':('e-final-shape',.31557,(-.0094,1.3246,.0091)),'j':('j-2',.31755,(-.0071,1.3812,.0283))}[who]
M=load(f'{G}/gen/{SE[0]}.glb');T=M['T'];N=4096;P=(M['P']*SE[1]+np.array(SE[2])).astype('f4');S=np.load(f'{G}/plain/{who}-skin.npy');uv=M['uv'];A=np.ascontiguousarray(np.c_[uv*N,np.zeros(len(uv))],'f4');Fi=np.ascontiguousarray(M['i'],'i4');Z=np.full(N*N,-9e9,'f4');I=np.full(N*N,-1,'i4');B=np.zeros((N*N,3),'f4');R.ras(len(Fi),q_(Fi),q_(A),N,N,q_(Z),q_(I),q_(B));I=I.reshape(N,N);B=B.reshape(N,N,3);del Z
cov=I>=0;skin=np.zeros((N,N),bool);skin[cov]=S[I[cov]]
pos=lambda yy,xx:(P[Fi[I[yy,xx]]]*B[yy,xx][...,None]).sum(1)
g=T.astype('f4').mean(2)
def dark(msk):
    w=msk.astype('f4');loc=cv2.blur(g*w,(61,61))/np.maximum(cv2.blur(w,(61,61)),1e-3);hi=(msk&(g>loc-4)).astype('f4');return np.where(msk,cv2.blur(g*hi,(61,61))/np.maximum(cv2.blur(hi,(61,61)),1e-3)-g,0)
d=dark(skin);ys,xs=np.nonzero(skin&(d>6));p=pos(ys,xs);patch=np.zeros((N,N),bool);log=[]
# name, box in metres (x,y,z), how dark the heart of it must be
BOX={'e':[('line across the nose bridge',(-.0035,.0135),(1.4615,1.4765),(.08,.12),12),('speck on the bridge',(-.004,.006),(1.4735,1.4835),(.09,.12),9),
          ('ticks on her right side of the neck',(-.044,-.030),(1.386,1.4115),(-.004,.016),18),('ticks on her left side of the neck',(.027,.038),(1.386,1.4115),(-.006,.016),18),
          ('tick under the chin',(-.018,-.002),(1.394,1.4075),(.034,.0465),16),('smear under the jaw, right',(-.040,-.012),(1.394,1.4125),(.028,.066),34),('smear under the jaw, left',(.012,.040),(1.394,1.4125),(.028,.066),40),
          ('speck on the neck',(.0225,.027),(1.4125,1.417),(-.014,-.006),8)],
     'j':[]}[who]
for n,bx,by,bz,h in BOX:
    k=(p[:,0]>bx[0])&(p[:,0]<bx[1])&(p[:,1]>by[0])&(p[:,1]<by[1])&(p[:,2]>bz[0])&(p[:,2]<bz[1]);m=np.zeros((N,N),'u1');m[ys[k],xs[k]]=1;c_,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=8);keep=[q for q in range(1,c_) if st[q,4]>=6 and d[l==q].max()>=h] if c_<400 else [q for q in range(1,c_) if st[q,4]>=20 and d[st[q,1]:st[q,1]+st[q,3],st[q,0]:st[q,0]+st[q,2]][l[st[q,1]:st[q,1]+st[q,3],st[q,0]:st[q,0]+st[q,2]]==q].max()>=h];s=np.isin(l,keep);patch|=s;log.append((n,int(s.sum())))
# single dark specks, hair and skin alike: small, round, with an even surrounding
bh=cv2.morphologyEx(g,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))-g;m=((bh>14)&cov).astype('u1');c_,l,st,ce=cv2.connectedComponentsWithStats(m,connectivity=8);nsp=0
for q in range(1,c_):
    x,y,w_,h_,a=st[q]
    if a<6 or a>150 or max(w_,h_)>2.4*min(w_,h_)+2 or a<.45*w_*h_:continue
    x0,y0,x1,y1=max(x-9,0),max(y-9,0),min(x+w_+9,N),min(y+h_+9,N);o=l[y0:y1,x0:x1]==q;ring=(cv2.dilate(o.astype('u1'),np.ones((15,15)))>0)&~(cv2.dilate(o.astype('u1'),np.ones((5,5)))>0)
    if who=='j':
        _q=pos(np.array([int(ce[q][1])]),np.array([int(ce[q][0])]))[0] if I[int(ce[q][1]),int(ce[q][0])]>=0 else np.zeros(3)
        if _q[2]>.03 and 1.51<_q[1]<1.55:continue
    if not cov[y0:y1,x0:x1][ring|o].all() or g[y0:y1,x0:x1][ring].std()>4.5 or bh[y0:y1,x0:x1][o].max()<20:continue
    patch[y0:y1,x0:x1]|=o;nsp+=1
log.append(('single specks',nsp))
if who=='j':exec(open(G+'/tools/stains_j.py').read())
big=cv2.dilate(patch.astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))>0;big&=cov
# fill from right beside; ground outside the islands counts as unknown too
new=T.copy();c_,l,st,_=cv2.connectedComponentsWithStats(cv2.dilate(big.astype('u1'),np.ones((25,25))),connectivity=8)
for q in range(1,c_):
    x,y,w_,h_=st[q,:4];x0,y0,x1,y1=max(x-20,0),max(y-20,0),min(x+w_+20,N),min(y+h_+20,N);s=(slice(y0,y1),slice(x0,x1));k=((big[s]|~cov[s]|((g[s]<125) if who=='j' else False))*255).astype('u1');f=cv2.inpaint(T[s],k,4,cv2.INPAINT_TELEA);f=cv2.GaussianBlur(f,(0,0),1.2);a=cv2.GaussianBlur(big[s].astype('f4'),(0,0),1.1);a=np.where(big[s],np.maximum(a,.0)*1.0,a)[...,None];a=np.clip(a*1.35,0,1);v=T[s]*(1-a)+f*a;new[s]=np.where(cov[s][...,None],v,T[s]).round().astype('u1')
ch=np.abs(new.astype(int)-T).max(2)>2;print(log);print('changed: %.3f %% of the painted picture, %.3f %% of the skin'%(100*(ch&cov).sum()/cov.sum(),100*(ch&skin).sum()/skin.sum()))
name={'e':'e-final','j':'j-final'}[who];cv2.imwrite(f'{G}/plain/{name}.png',new);cv2.imwrite(f'{G}/plain/{name}-diff.png',(cv2.dilate(ch.astype('u1'),np.ones((3,3)))*255))
