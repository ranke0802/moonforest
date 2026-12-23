# rehair_j.py : Joachim's fringe and temples built anew (user 2026-12-23: "요아힘은 좀 많이 깎아야겠는데"). The generated strands ended in rags. One curved
# sheet of hair is cut to the front painting's own outline, laid over the brow and down past the temples, and carries that painting; the rags, the
# strands added before it and their paint go. The ears lean in to the jaw, the chin gets its length and its V. Then the head is unwrapped again and
# its paint carried over texel by texel. In: j-mesh.pkl + j-tex-head.png (touched). Out: the same two files.
import pickle,sys,numpy as np,cv2,ctypes,triangle,xatlas
from env_j import front,split,L,F
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));K=4;X0,X1,Y0,Y1=-130,130,1470,1710
M=pickle.load(open('j-mesh.pkl','rb'));S=M['head'];assert not S.get('rehair'),'once per mesh';P,I,N=S['P'].copy(),S['i'],S['N'].copy();pt=np.rint(S['part']).astype(int);T=cv2.imread('j-tex-head.png');d=np.load('j-fmask.npz');m,im=d['m'].copy(),d['im'].copy()
def poly(q,v):cv2.fillPoly(m,[np.rint(np.array([((a-X0)*K,(Y1-b)*K) for a,b in q])).astype(np.int32)],v)
# ---- the outline
poly([(-68,1491),(-62.5,1503),(-60.3,1503.5),(-55.5,1499),(-52,1484),(-62,1480),(-72,1487)],0);poly([(-69.5,1512),(-64,1512),(-61,1503),(-66,1500)],0);poly([(65.5,1518.5),(71,1518.5),(71,1510),(65.5,1510)],0)
poly([(-52,1590),(-52,1530),(56,1530),(56,1590)],0) if 0 else None
poly([(80.4,1530.6),(83.2,1534.6),(85.0,1541.8),(90.5,1541.6),(88.4,1534),(80.4,1527.6)],0);poly([(84,1600),(131,1600),(131,1553),(92,1553),(84,1566)],0);poly([(-131,1600),(-104,1600),(-104,1556),(-131,1556)],0);poly([(-84,1507),(-79.2,1507),(-76.2,1512),(-73,1511),(-60,1511),(-60,1484),(-84,1484)],0);poly([(-79.6,1520),(-79.4,1511),(-77.2,1504),(-73.8,1497.4),(-67.4,1489.4),(-68.4,1493.4),(-71,1498),(-74.2,1503),(-76.6,1509),(-77.6,1520)],255);poly([(-73.6,1518),(-72.6,1512),(-71.2,1507),(-70.4,1512),(-70,1518)],255)
poly([(-56,1560),(-56,1530),(-40,1530),(-40,1583),(-49.0,1583),(-50.6,1574),(-51,1563)],0);poly([(-57.5,1561),(-51,1563),(-50.4,1556),(-48.4,1549.5),(-46.2,1541),(-43.6,1532.5),(-46.4,1531.8),(-50.5,1537),(-53.4,1541.3),(-56,1546),(-57.5,1553)],255)
poly([(4.6,1583),(6.4,1574),(6.5,1562),(-14,1562),(-14,1583)],0);poly([(-14,1562),(48,1562),(48,1541),(52,1536),(46.5,1524),(40,1510),(-14,1510)],0)
poly([(6.5,1564),(5.8,1553),(3.6,1541.5),(.4,1531.5),(-2.6,1526),(-5.6,1522),(-1.2,1523.6),(3.2,1527.6),(6.6,1531.4),(8.0,1534),(7.4,1528),(7.0,1523.6),(8.8,1518.8),(13,1514.4),(19,1511.4),(15,1516),(12,1520.4),(10.8,1524.4),(11.3,1530.5),(12.6,1539),(14.4,1549),(16.8,1558),(17.6,1564)],255)
poly([(16.9,1564),(17.9,1558.5),(20.3,1551.5),(24,1545.6),(29,1541),(35,1536.6),(41.5,1532),(38.4,1537),(35,1541.8),(32,1546.5),(29.4,1552.5),(27.9,1558),(27.6,1564)],255)
poly([(27.2,1564),(28.6,1557.6),(31.4,1551.6),(35.4,1546.4),(41,1541.6),(46,1536.8),(48.6,1531),(49.3,1523),(48.6,1515),(47,1508.5),(44.8,1502.6),(49.5,1507),(53.6,1513),(56,1518),(60,1540),(60,1564)],255)
poly([(-47.5,1583),(-49,1590),(-44,1598),(-38,1604),(-31,1597),(-24,1590),(-18,1606),(-12,1614),(-3,1609),(2,1600),(5,1588),(5,1583)],0)
gx_=np.arange(m.shape[1])/K+X0;topx=1584+10*ss(48,30,gx_)*(gx_>2)+10*ss(-46,-49,gx_)*(gx_<-46)*ss(-60,-55,gx_)-12*ss(55,63,np.abs(gx_));m[(Y1-np.arange(m.shape[0])/K)[:,None]>topx[None]]=0;m[int((Y1-1484)*K):]=0
m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)));m=(cv2.GaussianBlur(m,(0,0),1.6)>127).astype('u1')*255;n_,l_,s_,_=cv2.connectedComponentsWithStats(m)
for i in range(1,n_):
    if s_[i,4]<700:m[l_==i]=0
n_,l_,s_,_=cv2.connectedComponentsWithStats((m==0).astype('u1'))
for i in range(1,n_):
    if s_[i,4]<90:m[l_==i]=255
sd=cv2.distanceTransform((m>0).astype('u1'),cv2.DIST_L2,5)/K
cs,hy=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);vs,sg,ho=[],[],[];b=0
for c,h_ in zip(cs,hy[0]):
    c=cv2.approxPolyDP(c,.9,True)[:,0].astype(float);k=len(c)
    if k<4:continue
    vs.append(c);sg.append(np.c_[np.arange(k),np.roll(np.arange(k),-1)]+b);b+=k
    if h_[3]>=0:
        mm=np.zeros_like(m);cv2.fillPoly(mm,[c.astype(np.int32)],1);mm[m>0]=0;q=cv2.distanceTransform(mm,cv2.DIST_L2,5);j=np.unravel_index(q.argmax(),q.shape);ho.append([j[1],j[0]])
g=dict(vertices=np.vstack(vs),segments=np.vstack(sg));
if ho:g['holes']=np.array(ho,float)
tr=triangle.triangulate(g,'pq24a%d'%(9*K*K));v2,t2=tr['vertices'],tr['triangles'];cx=v2[t2].mean(1);keep=m[np.clip(cx[:,1].astype(int),0,m.shape[0]-1),np.clip(cx[:,0].astype(int),0,m.shape[1]-1)]>0;t2=t2[keep];u,ix=np.unique(t2,return_inverse=True);v2=v2[u];t2=ix.reshape(-1,3);x,y=(v2[:,0]/K+X0)/1000,(Y1-v2[:,1]/K)/1000
print('sheet of hair',len(v2),'points',len(t2),'triangles')
# ---- how far forward it lies
p0,skin,cc=split(S);Es,Eh=front(P,I[skin&(p0!=15)]),front(P,I[~skin&(p0==0)])
def smooth(E,lo,s):
    ok=(E>lo).astype('f4');Z=np.where(ok>0,E,0);return cv2.GaussianBlur(Z,(0,0),s)/np.maximum(cv2.GaussianBlur(ok,(0,0),s),1e-4),cv2.GaussianBlur(ok,(0,0),s)
Zs,ks=smooth(np.where(np.abs(np.arange(260)-130)[None]<59,Es,-9.),.05,5.);Zh,kh=smooth(cv2.dilate(Eh.astype('f4'),np.ones((3,3))),.045,2.5);sm=lambda A:cv2.remap(A.astype('f4'),((x*1000+130)-.5).astype('f4')[None],((1710-y*1000)-.5).astype('f4')[None],cv2.INTER_LINEAR)[0]
ax=np.abs(x);xc=np.clip(x,-.055,.055);row=((1710-np.clip(y*1000,1500,1588))-.5).astype('f4')[None];zs=cv2.remap(Zs.astype('f4'),((xc*1000+130)-.5).astype('f4')[None],row,cv2.INTER_LINEAR)[0]
low=zs+.0072-np.interp(ax,[.055,.060,.070,.080,.090,.100,.130],[0,.003,.015,.031,.045,.057,.076]);high=sm(Zh);w=ss(1.528,1.580,y)*(sm(kh)>.15);z=low*(1-w)+np.maximum(high+.0008-.0026*np.maximum(ss(1.586,1.5925,y),ss(.052,.060,ax)),low)*w
e=cv2.remap(sd.astype('f4'),(v2[:,0]).astype('f4')[None],(v2[:,1]).astype('f4')[None],cv2.INTER_LINEAR)[0];z=z-.0022*(1-ss(0,4.,e))*(y<1.580)
from scipy.sparse import coo_matrix
ed=np.unique(np.sort(np.vstack([t2[:,[0,1]],t2[:,[1,2]],t2[:,[2,0]]]),1),axis=0);A=coo_matrix((np.ones(len(ed)*2),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),shape=(len(x),)*2).tocsr();dg=np.asarray(A.sum(1)).ravel()
for _ in range(2):z=.5*z+.5*(A@z)/dg
PV=np.c_[x,y,z];a,b_,c=PV[t2[:,0]],PV[t2[:,1]],PV[t2[:,2]];fn=np.cross(b_-a,c-a)
if fn[:,2].sum()<0:t2=t2[:,::-1];fn=-fn
nv=np.zeros_like(PV);[np.add.at(nv,t2[:,k],fn) for k in range(3)];nv/=np.linalg.norm(nv,axis=1,keepdims=True);BK=PV-nv*.0024;eg=np.vstack([t2[:,[0,1]],t2[:,[1,2]],t2[:,[2,0]]]);key=np.sort(eg,1);_,iv,ct=np.unique(key,axis=0,return_inverse=True,return_counts=True);be=eg[ct[iv.ravel()]==1];n0=len(PV)
pP=np.vstack([PV,BK]);pI=np.vstack([t2,t2[:,::-1]+n0,np.c_[be[:,1],be[:,0],be[:,0]+n0],np.c_[be[:,1],be[:,0]+n0,be[:,1]+n0]]);pN=np.vstack([nv,-nv]);nr=2*len(be)
# its picture: the painting, hair carried out past the edge; in shade on the inner side
lm_=im.astype('f4')@np.array([.114,.587,.299],'f4');dk=lm_<112;hm=((d['m']>0)|(m>0))&dk;hm=cv2.erode(hm.astype('u1'),np.ones((3,3)))>0;_,lb=cv2.distanceTransformWithLabels((~hm).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);yy,xx=np.where(hm);col=np.zeros((lb.max()+1,3),'u1');col[lb[yy,xx]]=im[yy,xx];fl=np.where(hm[...,None],im,col[lb]);
lum_=fl.astype('f4')@np.array([.114,.587,.299],'f4');lit=(lum_>64)&(lum_<112);pl=np.where(lit[...,None],fl.astype('f4'),0);pl=cv2.GaussianBlur(pl,(0,0),14)/np.maximum(cv2.GaussianBlur(lit.astype('f4'),(0,0),14),1e-3)[...,None];pl=.45*pl+.55*np.array([72,80,108.]);
hd=np.zeros_like(m);_m=m;m=hd
poly([(8.0,1536),(7.4,1528),(7.0,1523.6),(8.8,1518.8),(13,1514.4),(19,1511.4),(15,1516),(12,1520.4),(10.8,1524.4),(11.3,1530.5),(12.6,1539),(14.0,1547),(11.5,1547),(9.4,1541)],255);poly([(20.3,1551.5),(24,1545.6),(29,1541),(35,1536.6),(41.5,1532),(38.4,1537),(35,1541.8),(32,1546.5),(29.4,1552.5),(27,1553)],255);m=_m
hw=cv2.GaussianBlur(cv2.dilate(hd,np.ones((3,3))).astype('f4')/255,(0,0),1.5)[...,None];lk=ss(.9,.2,sd)[...,None];pt_=np.array([66,72,97.])*(1-lk)+np.array([44,40,48.])*lk;fl=(fl*(1-hw)+pt_*hw).astype('u1');XX_=np.abs(np.arange(m.shape[1])/K+X0)[None];YY_=(Y1-np.arange(m.shape[0])/K)[:,None];ww=(ss(80,88,XX_)*ss(1538,1546,YY_))[...,None];fl=(fl*(1-ww)+np.maximum(fl,pl*.93)*ww).clip(0,255).astype('u1');AUX=np.hstack([fl,(pl*.97).clip(0,255).astype('u1')]);aw,ah=AUX.shape[1],AUX.shape[0];pu=np.vstack([np.c_[v2[:,0]/aw,v2[:,1]/ah],np.c_[(v2[:,0]+fl.shape[1])/aw,v2[:,1]/ah]])
# a triangle that turns to the side is plain hair too: its picture there would be a smear
side=np.abs(pN[pI].mean(1)[:,2])<.42;fr=np.arange(len(pI))<len(t2);rim=np.arange(len(pI))>=len(pI)-nr;ps=np.flatnonzero(side&fr|rim);q=pI[ps].ravel();ext=np.arange(len(q)).reshape(-1,3)+len(pP);pu=np.vstack([pu,np.c_[(v2[q%n0,0]+fl.shape[1])/aw,v2[q%n0,1]/ah]]);pP=np.vstack([pP,pP[q]]);pN=np.vstack([pN,pN[q]]);pI[ps]=ext;print('turned to the side',len(ps))
# ---- what goes: the rags in front, below the line where the sheet slips under
ac=np.abs(cc[:,0]);hair=~skin;go=(p0==14)|hair&(p0==0)&(cc[:,1]<1.586)&((ac<.056)&(cc[:,2]>.05)|(cc[:,1]<1.5735)&((ac>=.056)&(cc[:,2]>.028)&(cc[:,1]<1.566)|(ac>.052)&(cc[:,1]<1.548)&(cc[:,2]>.004)));go|=(p0==0)&hair&(cc[:,1]>1.485)&(cc[:,1]<1.545)&(cc[:,2]>-.012)&(ac>.0585)
go|=(p0==16)&(cc[:,2]>.074);mk=m[np.clip(((Y1-P[I][:,:,1]*1000)*K).astype(int),0,m.shape[0]-1),np.clip(((P[I][:,:,0]*1000-X0)*K).astype(int),0,m.shape[1]-1)];go|=(p0==0)&hair&(ac<.0505)&(cc[:,1]<1.5835)&(cc[:,2]>.05)&(mk.min(1)<100);print('rags',go.sum(),'of',len(I));I2=I[~go]
# ---- ears and chin
def shape(Q,part):
    Q=Q.copy();sgn=np.sign(Q[:,0]);er=part==15;t=np.clip((1.545-Q[:,1])/.058,0,1);Q[er,0]-=(sgn*(.0125*t**1.3))[er]
    xf=np.abs(Q[:,0]);ch=(part==0)|(part==7);k=ss(1.476,1.438,Q[:,1])*ss(.035,.010,xf)*ss(.035,.062,Q[:,2])*ch;Q[:,1]-=.0050*k
    k=ss(1.478,1.462,Q[:,1])*ss(1.432,1.446,Q[:,1])*ss(.030,.055,Q[:,2])*ch;Q[:,0]*=1-.055*k;return Q
Pn,Rn=shape(P,pt),shape(S['rest'],pt)
def clear(Q):
    # nothing of the skull or the hair behind stands through an ear: it is pressed in to 1 mm under the ear's inner face
    Q=Q.copy()
    for sg in(1,-1):
        f=I[(pt[I[:,0]]==15)&(sg*Q[I[:,0],0]>0)];E=-front(np.c_[Q[:,2],Q[:,1],-sg*Q[:,0]],f,x0=-.06,y1=1.58,w=160,h=140);E[E>.5]=np.nan
        q=Q[np.unique(f)];g=np.where(np.isnan(E),0,E);ok=(~np.isnan(E)).astype('f4');near=cv2.dilate(ok,np.ones((3,3)));full=cv2.GaussianBlur(g.astype('f4'),(0,0),3)/np.maximum(cv2.GaussianBlur(ok,(0,0),3),1e-4);full=np.where(np.isnan(E),full,np.minimum(E,full));w=cv2.GaussianBlur(cv2.dilate(ok,np.ones((9,9))),(0,0),2.)
        j=np.flatnonzero(np.isin(pt,[0,7,16])&(sg*Q[:,0]>.03));mp=lambda A:cv2.remap(A.astype('f4'),((Q[j,2]+.06)*1000-.5).astype('f4')[None],((1.58-Q[j,1])*1000-.5).astype('f4')[None],cv2.INTER_LINEAR)[0]
        lim=mp(full)-.0012;ww=mp(w)*(Q[j,2]>-.03)*(Q[j,2]<.06);x_=sg*Q[j,0];d_=np.maximum(0,x_-lim)*(ww>.25)*np.clip(ww*1.6,0,1);Q[j,0]-=sg*d_;print('pressed in under the ear',(d_>1e-4).sum(),'most',round(d_.max()*1000,1),'mm')
    return Q
Pn=clear(Pn);Rn=clear(Rn)
# ---- unwrapped again: the face gets half as much again of the picture
W=S['W'];nw=W.shape[1];hi=list(np.argmax(W[pt==15],1));hb=np.bincount(hi).argmax();o=len(P);PA=np.vstack([Pn,pP]);RA=np.vstack([Rn,pP]);NA=np.vstack([N,pN]);UA=np.vstack([S['uv'],pu]);tp=np.r_[pt,np.full(len(pP),17)];cl=np.r_[S['clean'],np.zeros(len(pP))];sy=np.vstack([S['syn'],np.tile(np.median(S['syn'],0),(len(pP),1))]);wp=np.zeros((len(pP),nw));wp[:,hb]=1;WA=np.vstack([W,wp]);IA=np.vstack([I2,pI+o]);src=np.r_[np.zeros(len(I2),int),np.ones(len(pI),int)]
ca=PA[IA].mean(1);fc=(np.isin(tp[IA[:,0]],[0,7]))&(ca[:,2]>.045)&(np.abs(ca[:,0])<.062)&(ca[:,1]>1.428)&(ca[:,1]<1.555)&(src==0)&(NA[IA].mean(1)[:,2]>.15);at=xatlas.Atlas();G=[]
for sel,k in((fc,1.7),(~fc&(src==0),1.),(src==1,1.15)):
    f=IA[sel];u,ix=np.unique(f,return_inverse=True);at.add_mesh((PA[u]*k).astype('f4'),ix.reshape(-1,3).astype('u4'),NA[u].astype('f4'));G.append((u,sel))
co=xatlas.ChartOptions();co.max_iterations=4;co.max_cost=5.5;co.normal_seam_weight=.6;co.normal_deviation_weight=.9;po=xatlas.PackOptions();po.resolution=2048;po.padding=4;po.bilinear=True;at.generate(co,po);print('atlas',at.width,at.height,'pages',at.atlas_count,'use',np.round(at.utilization,2))
vi,uv,ii,so=[],[],[],[];b=0
for k,(u,sel) in enumerate(G):vm,idx,uu=at[k];vi.append(u[vm]);uv.append(uu);ii.append(idx.astype(int)+b);so.append(np.full(len(idx),int(k==2)));b+=len(vm)
vi=np.concatenate(vi);uv=np.vstack(uv);ii=np.vstack(ii);so=np.concatenate(so);O=np.zeros((2048,2048,3),'u1');Z=np.full(2048*2048,-9.,'f4');A=np.ascontiguousarray(np.c_[uv*2048,np.zeros(len(uv))],'f4');old=np.ascontiguousarray(UA[vi],'f4')
for tx,k in((T,0),(AUX,1)):
    t_=np.ascontiguousarray(ii[so==k],'i4');tx=np.ascontiguousarray(tx);L.orast(len(t_),F(t_),F(A),F(old),F(tx),tx.shape[1],tx.shape[0],2048,2048,F(Z),F(O))
ok=(Z.reshape(2048,2048)>-1);_,lb=cv2.distanceTransformWithLabels((~ok).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);yy,xx=np.where(ok);col=np.zeros((lb.max()+1,3),'u1');col[lb[yy,xx]]=O[yy,xx];O=np.where(ok[...,None],O,col[lb]);
# scalp that shows skin where only hair can be: high at the temples
from j_touch import texels
S.update(P=PA[vi],N=NA[vi],part=tp[vi].astype(float),i=ii,uv=uv);ps_,nr_,pr_=texels(S,O,(np.abs(PA[vi][:,0])>.02)&(PA[vi][:,1]>1.52)&(PA[vi][:,1]<1.62));k_=~np.isnan(ps_[...,0]);q=ps_[k_];cq=O[k_].astype(float);lq=cq@np.array([.114,.587,.299]);b_=np.isin(pr_[k_],[0,7,16])&(lq>108)&((np.abs(q[:,0])>.0555)&(q[:,1]>1.536+.25*np.maximum(0,.066-np.abs(q[:,0])))|(q[:,0]<-.0525)&(q[:,1]>1.552)|(q[:,0]>.022)&(q[:,1]>1.562)|(q[:,2]<.056)&(q[:,1]>1.55));cq[b_]=[70,77,104];O[k_]=cq.astype('u1');print('temple skin',b_.sum())
# the painting laid straight on once more over all that is seen from the front above the brows: old hair, new hair and forehead agree
Zf=front(PA[vi],ii,x0=-.13,y1=1.71,w=1040,h=960,k=4000.);ps_,nr_,pr_=texels(S,O,(PA[vi][:,1]>1.535)&(PA[vi][:,1]<1.672)&(PA[vi][:,2]>.0)&(np.abs(PA[vi][:,0])<.10));k_=~np.isnan(ps_[...,0]);q=ps_[k_];nz=nr_[k_][:,2];pr=pr_[k_];sft=3.7*ss(1.584,1.618,q[:,1]);gx=((q[:,0]*1000-sft-X0)*K-.5).astype('f4')[None];gy=((Y1-q[:,1]*1000)*K-.5).astype('f4')[None];zf=None
def rm(A,fl_):n_=gx.shape[1];w_=2048;p_=(-n_)%w_;g_=[np.pad(a_[0],(0,p_)).reshape(-1,w_) for a_ in(gx,gy)];r_=cv2.remap(A,g_[0],g_[1],fl_);return r_.reshape(-1,*r_.shape[2:])[:n_]
rd=lambda A:rm(A,cv2.INTER_LINEAR).astype(float);gx=gx+(sft*K).astype('f4')[None];zf=rm(cv2.dilate(Zf.astype('f4'),np.ones((3,3))),cv2.INTER_NEAREST);gx=gx-(sft*K).astype('f4')[None];isk=(np.isin(pr,[7])|((pr==0)&(O[k_].astype(float)@np.array([.114,.587,.299])>132)))&(np.abs(q[:,0]+.022)<.034)&(q[:,1]<1.597);zsk=rm(np.where(np.isfinite(Es),Es,-9).astype('f4'),cv2.INTER_NEAREST) if 0 else Es[np.clip((1710-q[:,1]*1000).astype(int),0,239),np.clip((q[:,0]*1000+130).astype(int),0,259)];isk|=np.isin(pr,[0,7])&(np.abs(q[:,2]-zsk)<.0022)&(q[:,1]<1.582)&(np.abs(q[:,0]+.015)<.05);raw=rd(im);hr=rd(fl);skm=(rd((d['m']>0).astype('f4'))<.02)
wv=ss(.30,.55,nz)*(q[:,2]>zf-.0025);wh=wv*ss(1.546,1.556,q[:,1])*ss(1.612,1.600,q[:,1])*ss(.088,.070,np.abs(q[:,0]))*(~isk);wh[pr==17]=0;ws=np.maximum(wv,ss(1.585,1.588,q[:,1])*(q[:,2]>zf-.004))*isk*np.maximum(skm,ss(1.572,1.578,q[:,1]))*ss(1.5425,1.545,q[:,1]);cq=O[k_].astype(float);cq=cq*(1-wh[:,None])+hr*wh[:,None];cq=cq*(1-ws[:,None])+raw*ws[:,None];O[k_]=cq.clip(0,255).astype('u1');print('front laid on: hair',(wh>.5).sum(),'brow',(ws>.5).sum())
# lower face: no marks beside the mouth, no broken line along the jaw; inside the scarf no skin
ps_,nr_,pr_=texels(S,O,(PA[vi][:,1]<1.475));k_=~np.isnan(ps_[...,0]);q=ps_[k_];n_=nr_[k_];pr=pr_[k_];cq=O[k_].astype(float);lq=cq@np.array([.114,.587,.299]);base=np.array([167,186,224.]);dkc=np.array([54,56,66.]);sh=np.array([133,151,195.])
fa=np.isin(pr,[0,7])&(q[:,2]>.052)&(q[:,1]>1.428);sk_=(cq[:,2]>cq[:,0]+25);a_=fa&(q[:,1]<1.4675)&(np.abs(q[:,0])>.0125)&(np.abs(q[:,0])<.045)&(lq>163)&sk_;cq[a_]=base;b_=fa&(q[:,2]>.074)&(np.abs(q[:,0])<.024)&(q[:,1]<1.447)&(n_[:,1]>-.85);cq[b_]=base;c_=fa&(q[:,2]>.074)&(np.abs(q[:,0])<.024)&(q[:,1]<1.447)&(n_[:,1]<=-.85);cq[c_]=sh
nk=(pr==0)&(q[:,1]<1.4175)&(np.abs(q[:,0])<.047)&(q[:,2]>.01)&sk_;cq[nk]=base;in_=(pr==3)&(lq>105)&sk_&(cq[:,2]>cq[:,1]+14);cq[in_]=dkc;O[k_]=cq.astype('u1');print('jaw',a_.sum(),b_.sum(),c_.sum(),'scarf',in_.sum())
# one tone of skin
ps_,nr_,pr_=texels(S,O,np.isin(tp[vi],[0,7,15]));k_=~np.isnan(ps_[...,0]);cq=O[k_].astype(float);tan=np.array([157,181,220.]);fc_=np.array([167,186,224.]);wt=np.exp(-((cq-tan)**2).sum(1)/(2*7.**2));print('tan',(wt>.5).sum());cq+=wt[:,None]*(fc_-tan);O[k_]=cq.clip(0,255).astype('u1')
cv2.imwrite('j-tex-head.png',O)
S.update(P=PA[vi],N=NA[vi],rest=RA[vi],part=tp[vi].astype(float),clean=cl[vi],syn=sy[vi],W=WA[vi],i=ii,uv=uv,rehair=1,nsrc=0);pickle.dump(M,open('j-mesh.pkl','wb'));print('head now',len(vi),'points',len(ii),'triangles')
