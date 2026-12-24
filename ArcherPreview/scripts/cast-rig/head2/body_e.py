# body_e.py (run inside mount_plain.py): her collar and hood on the side of the plait, which had never been painted. Worked on the cloth unrolled round the neck (angle, height).
# hood and cloak edge: the other half's own drawing, led along border line and upper edge; collar: its rim and seam lines drawn on straight round the neck. px places, nx normals, col B,G,R
from scipy.ndimage import map_coordinates as mc_,gaussian_filter1d as g1_
S_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));T_h=cv2.imread(f'{H}/plain/e-tex.png');kk=np.flatnonzero((L==0));vv=np.unique(F[kk]);nk=vv[(P[vv,1]<1.424)&(P[vv,1]>1.396)&(np.hypot(P[vv,0],P[vv,2]+.012)<.055)&(P[vv,0]>.012)];tone=np.percentile(cv2.blur(T_h,(5,5))[(U[nk,1]*2047).astype(int),(U[nk,0]*2047).astype(int)],72,axis=0);print('neck tone',tone.round())
import scipy.sparse as sp_;from scipy.sparse.csgraph import connected_components as cc_
_,wb=np.unique(np.round(bP,5),axis=0,return_inverse=True);wb=wb.ravel();Iw_=wb[bI];nb_=wb.max()+1;_,lb=cc_(sp_.coo_matrix((np.ones(2*len(Iw_)),(np.r_[Iw_[:,0],Iw_[:,1]],np.r_[Iw_[:,1],Iw_[:,2]])),(nb_,nb_)),False);nkl=np.unique(lb[wb[bP[:,1]>1.425]]);stump=np.isin(lb[wb[tr[:,0]]],nkl);print('stump pieces',len(nkl),'texels',stump.sum(),'y',px[stump,1].min().round(3));
if stump.mean()>.2:stump=(np.abs(col-[170,184,222]).max(1)<4)&(px[:,1]>1.350)&(np.hypot(px[:,0],px[:,2]+.012)<.0475)
col[stump]=tone
th=np.degrees(np.arctan2(px[:,0],px[:,2]+.012));rr=np.hypot(px[:,0],px[:,2]+.012);y=px[:,1]
# --- unrolled picture of the outer cloth
Wc,Hc,Y0c,Y1c=2880,1000,1.265,1.415;thv=np.degrees(np.arctan2(bP[:,0],bP[:,2]+.012));rv=np.hypot(bP[:,0],bP[:,2]+.012);Jc=bI[(np.ptp(thv[bI],axis=1)<90)&(rv[bI].mean(1)>.05)&(bP[bI].mean(1)[:,1]>1.255)];Ac=np.ascontiguousarray(np.c_[(thv+180)/360*Wc,(Y1c-bP[:,1])/(Y1c-Y0c)*Hc,rv],'f4');Jc=np.ascontiguousarray(Jc,'i4');Zc=np.full(Wc*Wc,-9e9,'f4');Ic=np.full(Wc*Wc,-1,'i4');Bc_=np.zeros((Wc*Wc,3),'f4');R_.ras(len(Jc),pp(Jc),pp(Ac),Wc,Wc,pp(Zc),pp(Ic),pp(Bc_));Zc=Zc.reshape(Wc,Wc)[:Hc];Ic=Ic.reshape(Wc,Wc)[:Hc];Bc_=Bc_.reshape(Wc,Wc,3)[:Hc];hv_=Ic>=0;uvc=(bU[Jc[Ic[hv_]]]*Bc_[hv_][:,:,None]).sum(1)*n2-.5;src=np.zeros((Hc,Wc,3),'f4');src[hv_]=np.stack([mc_(BT[...,k].astype('f4'),uvc[:,::-1].T,order=1) for k in range(3)],-1)
border={1:([30,40,50,60,70,80,90,100,108,114,122],[1.304,1.309,1.313,1.3175,1.3225,1.3275,1.3305,1.3265,1.3175,1.303,1.285]),-1:([30,40,50,60,70,80,92,100,108,114,122],[1.306,1.310,1.3135,1.317,1.3205,1.3215,1.3195,1.312,1.300,1.290,1.272])}
upper={1:([30,40,50,60,70,80,90,100,108,122],[1.330,1.340,1.353,1.362,1.3635,1.365,1.3665,1.367,1.3665,1.364]),-1:([30,36,45,52,60,70,85,95,100,108,122],[1.336,1.355,1.371,1.3725,1.369,1.364,1.363,1.3665,1.371,1.374,1.373])}
yb=lambda s,a:np.interp(a,*border[s]);yu=lambda s,a:np.interp(a,*upper[s])
gx=lambda t:(t+180)/360*Wc;gy=lambda v:(Y1c-v)/(Y1c-Y0c)*Hc
rout=mc_(np.where(hv_,Zc,0),[gy(y).clip(0,Hc-1),gx(th).clip(0,Wc-1)],order=0);outer=(rr>rout-.013)
a=-th;sel=np.flatnonzero((a>30)&(a<122)&(y>1.272)&(rr>.050)&~stump&outer&(y<yu(-1,a)+.006));as_=a[sel];ys_=y[sel];f=(ys_-yb(-1,as_))/(yu(-1,as_)-yb(-1,as_));sy=np.where(f>=0,yb(1,as_)+np.clip(f,0,.97)*(yu(1,as_)-yb(1,as_)),ys_-yb(-1,as_)+yb(1,as_))
_d,(_iy,_ix)=edt(~cv2.erode(hv_.astype('u1'),np.ones((5,5))).astype(bool),return_indices=True);src=src[_iy,_ix];sm=np.stack([cv2.GaussianBlur(src[...,k],(0,0),1.0) for k in range(3)],-1);new=np.stack([mc_(sm[...,k],[gy(sy).clip(0,Hc-1),gx(as_).clip(0,Wc-1)],order=1) for k in range(3)],-1);okp=1.
w=S_(31,37,as_)*(1-S_(113,121,as_))*okp*S_(1.273,1.279,ys_);col[sel]=col[sel]*(1-w[:,None])+new*w[:,None];print('hood texels',len(sel),'taken',int((w>.5).sum()))
# upper rim of the hood, both sides: its torn paint takes what lies just below
for sg in(1,-1):
    aa=th*sg;k_=np.flatnonzero((aa>64)&(aa<126)&(rr>.052)&(rr>rout-.02)&~stump&(y>1.33));f_=(y[k_]-yb(sg,aa[k_]))/(yu(sg,aa[k_])-yb(sg,aa[k_]));u_=f_>.74;k_=k_[u_];f_=f_[u_];ff=.74-.10*np.clip((f_-.74)/.3,0,1);yy=yb(1,aa[k_])+ff*(yu(1,aa[k_])-yb(1,aa[k_]));n_=np.stack([mc_(cv2.GaussianBlur(src[...,q],(0,0),5),[gy(yy).clip(0,Hc-1),gx(aa[k_]).clip(0,Wc-1)],order=1) for q in range(3)],-1)*(1-.05*np.clip((f_-.74)/.26,0,1))[:,None];w_=(S_(.74,.80,f_)*S_(64,69,aa[k_])*(1-S_(119,126,aa[k_])))[:,None];col[k_]=col[k_]*(1-w_)+n_*w_
# hidden folds of that side (not the outer layer) that were never painted: plain cream in shade
inner=(a>30)&(a<122)&(y>1.325)&(rr>.0535)&(rr<rout-.022)&~stump;col[inner]=col[inner]*.25+np.array([176,190,212.])*.75
# --- the collar: both flanks and the back
cs=np.flatnonzero(((np.abs(th)<95)|(y>1.374))&(rr<np.where(np.abs(th)>80,.057,.0535))&(rr>.034)&(y>1.325)&(y<1.41)&~stump&(np.abs(th)>18));tb=[-180,-165,-150,-125,-115,-100,-80,-60,-40,-25,0,40,60,90,110,128,145,160,175,180];ytop=np.interp(th[cs],tb,[1.3915,1.392,1.391,1.392,1.395,1.3990,1.3962,1.3923,1.3878,1.3853,1.381,1.3885,1.393,1.3985,1.4015,1.4025,1.399,1.396,1.393,1.3915])
h=(ytop-y[cs])*1e3   # millimetres below the rim
fr=(np.abs(th)<16)&(np.abs(th)>5)&(px[:,2]>.02)&(rr<.062)&(y>1.349)&(y<1.375)&(col.min(1)>150)&~stump;cream=np.median(col[fr],0);print('cream',cream.round())
shade=np.clip(1-.10*S_(60,150,np.abs(th[cs]))-.05*S_(24,40,h),.8,1)[:,None];base=cream*shade
ro=np.interp(np.abs(th[cs]),[22,48],[4.6,.9])*(th[cs]<0)+.9*(th[cs]>=0);se=np.interp(np.abs(th[cs]),[22,50],[38.7,35.5]);line=lambda c0,wd:np.exp(-((h-c0)/wd)**2)[:,None]
ink=np.array([92,108,160.]);soft=np.array([150,165,198.]);pc=base*(1-line(ro,1.0)*.82)+ink*line(ro,1.0)*.82;pc=pc*(1-line(se,.75)*.6)+soft*line(se,.75)*.6;pc=pc*(1-line(ro+2.5,1.6)*.16)+soft*line(ro+2.5,1.6)*.16
t_=th[cs];wc=np.where(t_<0,S_(20,25,-t_),S_(52,60,t_));col[cs]=col[cs]*(1-wc[:,None])+pc*wc[:,None];print('collar texels',len(cs))
