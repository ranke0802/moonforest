# cel.py : clean cel paint for hair: one tone; a darker one only in the hollows between the locks, with a hard edge; thin dark lines in the grooves; ONE broken band of light round the head whose lower edge runs out in points along the strands. No streaks, no grain.
#  cel.py NAME STAGE : from w/NAME-STAGE-lines.npz (strands.py) -> w/NAME-STAGE-cel.png
from base import *
import pickle
TONES=dict(herbalist=dict(base=(222,179,133),shade=(.875,.815,.755),deep=(.74,.645,.565),line=(118,80,54),light=(1.105,1.135,1.20),low=(.62,.20)),
 elder=dict(base=(176,166,161),shade=(.885,.875,.885),deep=(.76,.735,.75),line=(92,80,80),light=(1.13,1.135,1.14),low=(.62,.20)))
def step(a,x,w):return ss(a-w,a+w,x)
def paint(T,cavity,groove,band,fine,ox=1.):
    # cavity: 0..; groove 0..1 ; band: <0 inside the light (in widths) ; fine: 0..1 strand lines
    b=np.array(T['base'],float);c=np.broadcast_to(b,(len(cavity),3)).copy();s1=step(T.get('s1',.115),cavity,.007)[:,None];s2=step(T.get('s2',.24),cavity,.010)[:,None];hi=(1-step(0,band,.022))[:,None]*(1-s1)
    c=c*(1-hi)+np.minimum(b*np.array(T['light']),253)*hi;c=c*(1-s1)+b*np.array(T['shade'])*s1;c=c*(1-s2)+b*np.array(T['deep'])*s2;l=np.array(T['line'],float);f=fine[:,None]*.42;c=c*(1-f)+(c*.45+l*.55)*f;g=groove[:,None]*.85;return c*(1-g)+l*g
def clean(who,p,pic,scrap,q):
    # what the generated lashes left round the eyes, grey, straw and white, and scraps of hair colour on the skin: the skin beside it goes on
    if who!='herbalist':return pic
    from eyes import EYES
    from scipy.spatial import cKDTree
    S=pic.shape[0];_,Q,B=ras(np.c_[p['U']*S,np.zeros(len(p['U']))],p['F'],S,S);face=(Q>=0)&(p['kind'][np.maximum(Q,0)]=='face');X=np.zeros((S,S,3));f=p['F'][Q[face]];X[face]=(p['P'][f].astype(float)*B[face][...,None]).sum(1);c=pic[...,::-1];R_,G_,B_=c[...,0],c[...,1],c[...,2];l=pic@LUM;bad=np.zeros((S,S),bool);near_=bad.copy()
    for top,low in EYES[who]:
        poly=np.array(top+low[::-1],'f4');lo,hi=poly.min(0)-[11,7],poly.max(0)+[11,15];on=face&(X[...,0]*1000>lo[0])&(X[...,0]*1000<hi[0])&(X[...,1]*1000>lo[1])&(X[...,1]*1000<hi[1])&(X[...,2]>.09);ij=np.argwhere(on);d=np.array([cv2.pointPolygonTest(poly[:,None],(float(a),float(b)),True) for a,b in X[on][:,:2]*1000]);out=np.zeros((S,S));out[on]=-d;near_|=on
        pale=on&(out>.4)&(R_-G_<33)&(l>106)&(X[...,1]*1000>poly[:,1].mean()-2)&(X[...,1]*1000<poly[:,1].max()+9)
        pale|=on&(R_-G_<36)&(l>100)&(X[...,0]*1000<-69.8)&(X[...,0]*1000>-76)&(X[...,1]*1000>1671.5)&(X[...,1]*1000<1678.5)&(out>-1.6)
        # pale flecks inside the lash band take its ink; pale scraps over it are lid
        if pale.any():
            t_=cKDTree(X[on]);dd,j=t_.query(X[pale],k=60);lo_=l[on][j];ink=((lo_<112).mean(1)>.42)|((X[pale][:,0]*1000<-69.8)&(X[pale][:,0]*1000>-76)&(X[pale][:,1]*1000>1671.5)&(X[pale][:,1]*1000<1677.5)&(lo_<112).any(1));pi=np.argwhere(pale)[ink];cc=pic[on][j[ink]];ww=(lo_[ink]<112)[...,None];pic=pic.copy();pic[pi[:,0],pi[:,1]]=(cc*ww).sum(1)/ww.sum(1);pj=np.argwhere(pale)[~ink];bad[pj[:,0],pj[:,1]]=1
    if scrap is not None:bad|=scrap&(X[...,2]>.03)
    bad=(cv2.dilate(bad.astype('u1'),np.ones((3,3)))>0)&face&(l>106);
    for top,low in EYES[who]:pass
    skin=face&~bad&(l>196)&(R_-G_>30)&(R_-G_<52)&(X[...,2]>.0);t=cKDTree(X[skin][::3]);dd,j=t.query(X[bad],k=40);v=pic[skin][::3][j];pic=pic.copy();keep=(l[bad]<104)&~(scrap[bad] if scrap is not None else False);nw=np.median(v,1);old=pic[bad];pic[bad]=np.where(keep[:,None]&False,old,nw);print('round the eyes made skin: texels',int(bad.sum()));return pic
if __name__=='__main__':
    who,stage=sys.argv[1:3];O=HERE+'/w/'+who;L=dict(np.load(O+'-%s-lines.npz'%stage));hair=L['hair'];S=hair.shape[0];T=TONES[who];pic=cv2.imread(O+'-%s.png'%stage).astype(float);q=pickle.load(open(O+'-%s.pkl'%stage,'rb'));p=q['parts']['head']
    d6,d14,d32,mid,wide,fine,x,n=(L[k].astype(float) for k in('d6','d14','d32','mid','wide','fine','x','n'))
    # evened along the strand: long and narrow, so that every shade is a stroke with a smooth edge and none a blot
    from scipy.spatial import cKDTree
    run=L['run'].astype(float);run/=np.linalg.norm(run,axis=1,keepdims=True)+1e-9;sub=np.arange(0,len(x),5);xs,ns=x[sub],n[sub];t=cKDTree(xs)
    def smoother(al,ac,k,q,nq,rq):
        dd,j=t.query(q,k=k,workers=-1);d=xs[j]-q[:,None];a=(d*rq[:,None]).sum(-1);c2=np.maximum((d**2).sum(-1)-a**2,0);w=np.exp(-(a/al)**2-c2/ac**2)*np.clip((nq[:,None]*ns[j]).sum(-1),0,1)**2+1e-9;w/=w.sum(1,keepdims=True);return j,w
    J1,W1=smoother(.0060,.0013,90,xs,ns,run[sub]);vs=dict(c=(d14*.75+d32*.40)[sub],g=d6[sub],w=wide[sub],nx=ns[:,0],ny=ns[:,1],nz=ns[:,2])
    for k in vs:
        for _ in range(3 if k!='g' else 2):vs[k]=(vs[k][J1]*W1).sum(1)
    J2,W2=smoother(.0024,.0011,40,x,n,run);ev=lambda k:(vs[k][J2]*W2).sum(1);cav=ev('c');cav=cav*(1-.85*ss(1.585,1.545,x[:,1])*(x[:,2]>.055)*(who=='herbalist'));cav2=cav;nn=np.stack([ev(k) for k in('nx','ny','nz')],1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    # the generated plait's root under the bow: one dark tone, nothing drawn in it
    if who=='herbalist':
        st=ss(1.5885,1.5825,x[:,1])*(np.abs(x[:,0])<.06)*(x[:,2]<.055);cav2=np.where(st>.5,.17,cav2);stump=st>.4
    else:stump=np.zeros(len(x),bool)
    C=np.array(T.get('centre',(-.007,1.70,.045)));r=(x-C);lat=r[:,1]/np.linalg.norm(r,axis=1);e=lat*.62+nn[:,1]*.38;h,wd=T['low'];ph=np.arctan2(r[:,0],r[:,2])
    # light: one band round the head; its upper edge a slow wave, its lower edge uneven points; it stops short of every hollow
    tw=lambda f,o:np.abs(((ph*f/(2*np.pi)+o)%1)*2-1);pw=ph+.10*np.sin(ph*5+1)+.05*np.sin(ph*11);tv=lambda f,o:np.abs(((pw*f/(2*np.pi)+o)%1)*2-1);jag=np.maximum(tv(13,.1)**1.4,.66*tv(37,.4)**1.2);up=(e-(h+wd*.30)-.12*wd*np.sin(ph*9))/wd;lo=((h-wd*.55)-e+(1-jag)*wd*.75)/wd;band=np.maximum(np.maximum(up,lo),(cav-.055)*4)
    gr=step(T.get('g',.20),ev('g'),.022)*~stump;fi=np.zeros(len(x))
    c=paint(T,cav2,gr,band,fi);pic=clean(who,p,pic,L.get('scrap'),q);out=pic[...,::-1].copy();o0=out[hair];out[hair]=c;hit_=ras(np.c_[p['U']*S,np.zeros(len(p['U']))],p['F'],S,S)[1]>=0;m=((1-cv2.GaussianBlur((hit_&~hair).astype('f4'),(0,0),.8))*hair)[...,None];out=pic[...,::-1]*(1-m)+out*m
    from scipy.ndimage import distance_transform_edt as edt
    Q=ras(np.c_[p['U']*S,np.zeros(len(p['U']))],p['F'],S,S)[1];hit=Q>=0;d_,ii=edt(~hit,return_indices=True);rim=(~hit)&(d_<8)&hair[ii[0],ii[1]];out[rim]=out[ii[0][rim],ii[1][rim]];cv2.imwrite(O+'-%s-cel.png'%stage,out[...,::-1].clip(0,255).round().astype('u1'));print('hair before R,G,B',np.median(o0,0).round(),'now',np.median(c,0).round(),'shade %.2f deep %.2f light %.2f'%((cav2>T.get('s1',.115)).mean(),(cav2>T.get('s2',.24)).mean(),(band<0).mean()))
    if '--look' in sys.argv:
        y=M_();y.__dict__.update(p);y.tex=cv2.imread(O+'-%s-cel.png'%stage);a=(0,1.68 if who=='herbalist' else 1.66,.03);cv2.imwrite('/home/claude/agents/jenabody/cel.jpg',np.concatenate([np.concatenate([view([y],v,k,.36,a,640,light=0,back=1.) for v,k in V],1) for V in(((0,0),(45,0),(90,0)),((180,0),(135,0),(-45,15)))],0),[1,90])
