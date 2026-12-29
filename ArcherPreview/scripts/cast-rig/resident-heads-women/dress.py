# dress.py : Jena's dress where the lump of the old plait lay on it, and its edges. w/herbalist-body.png -> w/herbalist-body2.png
#  Under the plait: what her other shoulder has at the same place (dress, strap, collar). Then the seams between white and violet, washed out in the generated picture, get an edge; the collar's blots go; two buttons as in the drawing.
from base import *
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt
def dress(b,core,old):
    from texmap import texmap
    B=M_();B.__dict__.update(b);B.P=core;B.F=b['F'];t0=cv2.imread(HERE+'/w/herbalist-body.png');T=t0.shape[0];h,Q,p,n=texmap(B,T);c=t0[...,::-1].astype(float);cc=c[h];px=p[h].astype(float);nx=n[h].astype(float);l=cc@LUM[::-1];ho=h&old[np.maximum(Q,0)];w_=ho[h]
    B.P=b['P'].astype(float);p0=texmap(B,T)[2][h];dn=cKDTree(p0[w_][::5]).query(p0,distance_upper_bound=.05)[0]
    hue=(cc[:,0]-cc[:,2]>np.where(dn<.006,38,44))&(cc[:,1]>cc[:,2]+6);tail=(px[:,0]>.262)&(px[:,1]<1.335)&(px[:,1]>1.10);bad=((dn<.045)&hue&~tail&(px[:,1]>1.2))|w_;q=np.zeros(h.shape,bool);q[h]=bad;q=(cv2.dilate(q.astype('u1'),np.ones((7,7)))>0)&h;bad=q[h]
    # the other shoulder, looked at in the mirror
    src=np.flatnonzero((px[:,0]<.03)&(px[:,1]>1.15)&(px[:,1]<1.66)&~bad&(cc[:,1]<cc[:,2]+44));mp=px[src]*[-1,1,1];tr=cKDTree(np.c_[mp,nx[src]*[-1,1,1]*.02]);dd,j=tr.query(np.c_[px[bad],nx[bad]*.02],k=5);W=1/(dd+.0015)**2;col=(cc[src][j]*W[...,None]).sum(1)/W.sum(1)[:,None];x_=col[:,0]*0
    # in the shadow of the plait
    y=ss(.03,.0,dn[bad])*.0;new=cc.copy();new[bad]=col*(1-.16*w_[bad][:,None]);im=np.zeros(h.shape+(3,),'f4');im[h]=new;print('dress: from the other shoulder, texels',int(bad.sum()))
    # ---- white and violet: an edge where they run into one another
    region=(px[:,1]>1.02)&(px[:,1]<1.62)&(np.abs(px[:,0])<.34);wt=np.median(cc[region&(l>185)&(cc[:,0]-cc[:,2]<48)],0);vi=np.median(cc[region&(cc[:,2]>cc[:,1]+12)&(l<135)],0);ax=wt-vi;g=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s);H=np.maximum(g(h,2.),1e-3);print('white',wt.round(),'violet',vi.round())
    tt=((new-vi)@ax)/(ax@ax);res=np.linalg.norm(new-(vi+tt[:,None]*ax),axis=1);near=np.zeros(h.shape,'f4');near[h]=np.clip(tt,-.2,1.2)
    sm=g(near,1.6)/np.maximum(g(h,1.6),1e-3);lo=cv2.erode(np.where(h,sm,9).astype('f4'),np.ones((13,13)));hi=cv2.dilate(np.where(h,sm,-9).astype('f4'),np.ones((13,13)));edge=(lo[h]<.30)&(hi[h]>.70)&region&(res<30);s_=ss(.28,.74,sm[h]);k=np.zeros(h.shape,'f4');k[h]=edge;k=np.clip(g(k,1.5)/np.maximum(g(h,1.5),1e-3)*1.2,0,1)[h][:,None]
    # each side in the colour that lies beside it
    def side(mask):m=np.zeros(h.shape,'f4');m[h]=mask;v=np.zeros(h.shape+(3,),'f4');v[h]=new*mask[:,None];w=g(m,7);r=g(v,7)/np.maximum(w,1e-4)[...,None];return r[h],w[h]
    a_,wa=side((tt>.86)&(res<30));b_,wb=side((tt<.16)&(res<30));a_=np.where(wa[:,None]>.003,a_,wt);b_=np.where(wb[:,None]>.003,b_,vi);new=new*(1-k)+(b_+(a_-b_)*s_[:,None])*k;print('edges drawn: texels',int((k>.5).sum()))
    # ---- the collar: even cloth, its folds a little stronger, two buttons
    r=np.hypot(px[:,0],px[:,2]-.06);tt=((new-vi)@ax)/(ax@ax);col_=(px[:,1]>1.40)&(px[:,1]<1.62)&(r<.135)&(tt>.7)&(np.abs(px[:,0])<.105);m=np.zeros(h.shape,'f4');m[h]=col_;v=np.zeros(h.shape+(3,),'f4');v[h]=new*col_[:,None];lw=lambda s:(g(v,s)/np.maximum(g(m,s),1e-3)[...,None])[h];L1,L2=lw(1.6),lw(12);dl=np.clip((L1-L2)@LUM[::-1],-26,8);flat=L2*.5+wt*.5;new[col_]=(flat+(dl*1.25)[:,None]*np.array([.95,1.,1.08]))[col_]
    f=col_&(np.abs(px[:,0])<.02)&(px[:,2]>.05);im[h]=new
    front=col_&(px[:,2]>.03)&(nx[:,2]>.2);dm=np.full(len(px),9.)
    for L in LINES:
        L=np.array(L)
        for a0,b0 in zip(L[:-1],L[1:]):v_=px[front][:,:2]-a0;u_=np.clip((v_@(b0-a0))/((b0-a0)@(b0-a0)),0,1);dm[front]=np.minimum(dm[front],np.linalg.norm(v_-u_[:,None]*(b0-a0),axis=1))
    k=((1-ss(.0002,.0026,dm))*.75)[:,None];new=new*(1-k)+wt*np.array([.66,.58,.53])*k;im[h]=new
    for yb in BUTTONS:
        z=px[f&(np.abs(px[:,1]-yb)<.006)][:,2];zc=np.median(z);d=np.linalg.norm((px-[BX,yb,zc])*[1,1,.6],axis=1);i=(d<.0085)&(np.abs(px[:,2]-zc)<.02);e=d[i][:,None];gold=np.array([196,152,88.])*(1+.16*ss(.004,-.003,(px[i][:,0]-BX-(px[i][:,1]-yb)*.8)))[:,None];rim=np.array([112,76,52.]);cc_=gold*(1-ss(.0036,.0052,e))+rim*ss(.0036,.0052,e);a=1-ss(.0054,.0076,e);new[i]=new[i]*(1-a)+cc_*a
    im[h]=new;d_,ii=edt(~h,return_indices=True);rim_=(~h)&(d_<8);im[rim_]=im[ii[0][rim_],ii[1][rim_]];im[~h&~rim_]=t0[...,::-1][~h&~rim_];cv2.imwrite(HERE+'/w/herbalist-body2.png',im[...,::-1].clip(0,255).round().astype('u1'))
BX,BUTTONS=-.001,(1.4925,1.4605)
# the collar's own lines, seen from in front (x,y metres): the open edges, the strip of the buttons
LINES=[[(-.009,1.509),(-.009,1.437)],[(.0075,1.509),(.0075,1.437)],[(-.010,1.503),(-.026,1.488),(-.044,1.466)],[(.0085,1.503),(.025,1.488),(.043,1.466)],[(-.056,1.541),(-.030,1.534),(-.010,1.529)],[(.056,1.541),(.030,1.534),(.0095,1.529)]]
