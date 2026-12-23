# jaw_line.py who model.glb out.json : the edge of the jaw, from under the lobe of the ear to the chin, as two thin ribbons lying exactly on it (src/v03/face-line.js). The edge is read off the surface:
# where, going down, the face turns under. Works for any head on the cast skeleton: head npz of plain.py (P,F,L; L==0 skin) and the mounted model for the Head joint.
import sys,os,json,ctypes,numpy as np,cv2;_a=sys.argv;H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,'/home/claude/wt/heads/ArcherPreview/scripts/cast-rig');sys.argv=['x'];from facelayer import load;sys.argv=_a;who,model,out=_a[1:4];u=dict(e=1.,j=100.)[who]
CFG={'j':dict(ax=(-.002,.020),y=(1.40,1.52),lobe=1.4895,turn=1.4705,side=(56,75),band=lambda t:np.interp(t,[0,10,30,50,62],[1.430,1.432,1.4475,1.4605,1.470]),end=9.,ink=[.27,.165,.155],width=.00112)}[who]
R=ctypes.CDLL(H+'/tools/ras.so');pt=lambda a:a.ctypes.data_as(ctypes.c_void_p);D=np.load(f'{H}/plain/{who}-head.npz');P,F,L=D['P'].astype(float),D['F'],D['L'];ax=CFG['ax'];x,z=P[:,0]-ax[0],P[:,2]-ax[1];th=np.degrees(np.arctan2(x,z));r=np.hypot(x,z);W=2080;Hh=1280;Y0,Y1=CFG['y'];I=np.ascontiguousarray(F[(L==0)&(np.ptp(th[F],axis=1)<90)],'i4');A=np.ascontiguousarray(np.c_[(th+130)/260*W,(Y1-P[:,1])/(Y1-Y0)*Hh,r],'f4');Z=np.full(W*W,-9e9,'f4');ID=np.full(W*W,-1,'i4');B=np.zeros((W*W,3),'f4');R.ras(len(I),pt(I),pt(A),W,W,pt(Z),pt(ID),pt(B));Z=Z.reshape(W,W)[:Hh];rr=np.where(Z>-1e8,Z,np.nan);sm=cv2.GaussianBlur(np.nan_to_num(rr,nan=.05).astype('f4'),(0,0),1.6);dy=-np.gradient(sm,axis=0)*Hh/(Y1-Y0);dt=np.gradient(sm,axis=1)*W/260
gx=lambda t:(t+130)/260*W;gy=lambda v:(Y1-v)/(Y1-Y0)*Hh;at=lambda t,v:sm[np.clip(np.rint(gy(v)).astype(int),0,Hh-1),np.clip(np.rint(gx(t)).astype(int),0,W-1)]
xyz=lambda t,v,rad:np.c_[ax[0]+np.sin(np.radians(t))*rad,v,ax[1]+np.cos(np.radians(t))*rad]
rows=[]
M=load(model);hd=next(i for i,q in enumerate(M['names']) if q.endswith(':Head'));ib=M['ib'][hd]
for sg in(-1,1):
    pts=[]
    for v in np.linspace(CFG['lobe'],CFG['turn'],12):  # behind: the edge runs steeply; sought round the head
        a=np.linspace(*CFG['side'],160);g=np.abs(dt[int(gy(v)),np.clip(np.rint(gx(a*sg)).astype(int),0,W-1)]);k=g.argmax();pts.append((a[k],v))
    for t in np.linspace(61,CFG['end'],44):   # below: sought upwards
        c=CFG['band'](t);v=np.linspace(c-.006,c+.006,160);g=dy[np.clip(np.rint(gy(v)).astype(int),0,Hh-1),int(np.rint(gx(t*sg)))];pts.append((t,v[g.argmax()]))
    pts=np.array(pts);C=np.zeros((len(pts),3))
    # on the edge itself: the last of the face before it turns under
    for i,(t,v) in enumerate(pts):
        up=np.array([[0,.0006],[-.9,.0002]][int(i<12)]);tt,vv=t+up[0],v+up[1];C[i]=xyz(np.array([tt*sg]),np.array([vv]),at(np.array([tt*sg]),np.array([vv])))[0]
    # one even course: smoothed along its length, resampled
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];n=40;s=np.linspace(0,d[-1],n);C=np.stack([np.interp(s,d,C[:,q]) for q in range(3)],1)
    for _ in range(5):C[1:-1]=C[1:-1]*.5+(C[:-2]+C[2:])*.25
    tg=np.gradient(C,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);o=C-np.array([ax[0],0,ax[1]]);o[:,1]=0;o/=np.linalg.norm(o,axis=1,keepdims=True);nr=o*.80+np.array([0,-.60,0]);nr-=(nr*tg).sum(1,keepdims=True)*tg;nr/=np.linalg.norm(nr,axis=1,keepdims=True);wd=np.cross(tg,nr);t=s/d[-1];w=CFG['width']/2*np.minimum(1,.30+.70*np.minimum(t/.16,(1-t)/.22));al=np.minimum(1,np.minimum(t/.05,(1-t)/.20))
    p,nn,aa,ii=[],[],[],[]
    for i in range(n):
        for q,k in((-1.5,0),(-.9,1),(.9,1),(1.5,0)):p.append(C[i]+wd[i]*w[i]*q+nr[i]*.0006);nn.append(nr[i]);aa.append(round(float(al[i]*k),3))
    for i in range(n-1):
        for q in range(3):b=i*4+q;ii+=[b,b+1,b+4,b+1,b+5,b+4]
    p,nn=np.array(p),np.array(nn);q=(np.c_[p/u,np.ones(len(p))]@ib.T)[:,:3];m=nn@np.linalg.inv(ib[:3,:3]);m/=np.linalg.norm(m,axis=1,keepdims=True);rows.append(dict(name='jaw '+('right','left')[sg>0],side=sg,shows='toward',fade=dict(CFG.get('fade',dict(zip(('from','full','hold','gone'),(12,35,120,150))))),p=[float('%.5g'%v) for v in q.ravel()],n=np.round(m,2).ravel().tolist(),a=aa,i=ii));print(rows[-1]['name'],'length mm',round(d[-1]*1e3,1),'from',C[0].round(4),'to',C[-1].round(4),'largest height off the surface mm',round(float(np.abs(np.hypot(C[:,0]-ax[0],C[:,2]-ax[1])-at(np.degrees(np.arctan2(C[:,0]-ax[0],C[:,2]-ax[1])),C[:,1])).max()*1e3),2))
cn=(np.r_[np.array([ax[0],1.50,ax[1]])/u,1]@ib.T)[:3];json.dump(dict(color=CFG['ink'],center=[float('%.4g'%v) for v in cn],rows=rows),open(out,'w'),separators=(',',':'));print('json',os.path.getsize(out))
