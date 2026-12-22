# second coat: the three views of the sheet laid on the model; where it has no view, the first coat in the sheet's colours
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle,time
from scipy.spatial import cKDTree
who=sys.argv[1];S=pickle.load(open(who+'-mesh.pkl','rb'));X=pickle.load(open(who+'-tx.pkl','rb'));S0=2048;t0=time.time()
OFF={'e':(240,0),'j':(40,20)}[who];SR=cv2.imread(f'../tripo/sheet/{who}4.png')                      # BGR, four to one
BOX={'e':[(240,8,560,922),(630,8,950,922),(1000,8,1300,922)],'j':[(40,28,440,1104),(470,28,836,1104),(900,28,1200,1104)]}[who]
raw={sh:cv2.imread(f'{who}-raw-{sh}.png').astype('f4') for sh in('head','body')}
# all triangles together, in the pose of the painting
Pv=np.vstack([S[s]['rest'] for s in('head','body')]);nh=len(S['head']['rest']);Fv=np.vstack([S['head']['i'],S['body']['i']+nh]);Nv=np.vstack([S[s]['N'] for s in('head','body')]);UV=np.vstack([S[s]['uv'] for s in('head','body')]);sheet=np.r_[np.zeros(len(S['head']['i']),int),np.ones(len(S['body']['i']),int)]
# hidden made pieces do not count for what is seen
hid=(who!='e')&(np.vstack([S[s]['part'][:,None] for s in('head','body')])[:,0]>=3)&(np.vstack([S[s]['part'][:,None] for s in('head','body')])[:,0]!=9)&(np.vstack([S[s]['part'][:,None] for s in('head','body')])[:,0]!=7);Fs=Fv[~hid[Fv].all(1)];shs=sheet[~hid[Fv].all(1)]
K=2;views=[];FARK=43;SC={'e':539.4,'j':612.}
from placing import place,BANDS,ANG
def shade(i,bc):
    uv=interp(UV,Fs,i,bc)*S0;h=(shs[np.maximum(i,0)]==0);a=sample(raw['head'],uv[...,0],uv[...,1],cv2.INTER_LINEAR);b=sample(raw['body'],uv[...,0],uv[...,1],cv2.INTER_LINEAR);c=np.where(h[...,None],a,b);c[i<0]=243;return c.clip(0,255).astype('u1')
def g(im):
    q=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY);return cv2.GaussianBlur(cv2.createCLAHE(3,(12,12)).apply(q).astype('f4'),(0,0),1.2)
for deg,bx in zip((0,45,90),BOX):
    a=np.radians(deg);r=np.array([np.cos(a),0,-np.sin(a)]);d=np.array([np.sin(a),0,np.cos(a)]);bx=np.array(bx)
    im=SR[(bx[1]-OFF[1])*4:(bx[3]-OFF[1])*4,(bx[0]-OFF[0])*4:(bx[2]-OFF[0])*4];h,w=int(bx[3]-bx[1]),int(bx[2]-bx[0]);im=im[:h*4,:w*4]
    q=cv2.GaussianBlur(im,(0,0),1.5);ff=np.zeros((q.shape[0]+2,q.shape[1]+2),'u1');q2=q.copy()
    for sx in range(4,q.shape[1]-4,40):
        for sy in list(range(4,q.shape[0]-4,200)):
            if ff[sy+1,sx+1]==0 and q[sy,sx].min()>236:cv2.floodFill(q2,ff,(sx,sy),0,(2,)*3,(2,)*3,4|(255<<8)|cv2.FLOODFILL_MASK_ONLY)
    paper=(ff[1:-1,1:-1]>0).astype('u1');fig=1-paper;n,l,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(fig,cv2.MORPH_OPEN,np.ones((5,5))));k=1+st[1:,4].argmax();x0,y0,bw,bh=st[k,:4]/4.
    V_=Pv[:,1];vis=np.unique(Fs);U_=Pv@r;sc=bh/(V_[vis].max()-V_[vis].min());s_=SC[who];cx=x0+bw/2-s_*(U_[vis].max()+U_[vis].min())/2;cy=y0+bh+s_*V_[vis].min();A1=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA).astype('f4')
    # the painting's turned view is not turned alike from head to foot: best turn and place for each band of the height
    ky=[];kp=[]
    for (yb,yt) in BANDS[who]:
        best=(1e9,)
        for dg in ((ANG[who][(yb,yt)]) if deg==45 else (deg,)):
            ar=np.radians(dg);M0=40;q1=np.c_[cx+(Pv[:,0]*np.cos(ar)-Pv[:,2]*np.sin(ar))*s_+M0,cy-V_*s_,Pv[:,0]*np.sin(ar)+Pv[:,2]*np.cos(ar)];i,bc,z=ras(q1,Fs,w+2*M0,h);c=cv2.GaussianBlur(shade(i,bc),(0,0),1.6).astype('f4');r0,r1=int(max(0,cy-yt*s_)),int(min(h-8,cy-yb*s_));Ab=cv2.GaussianBlur(A1,(0,0),1.6)[r0:r1]
            for dy in range(-8,9,2):
                yy=np.clip(np.arange(r0,r1)+dy,0,h-1)
                for dx in range(-20,21,2):
                    e=np.abs(Ab-c[yy][:,M0+dx:M0+dx+w]).mean()+.01*abs(dx)+.02*abs(dy);best=min(best,(float(e),dg,-dx,-dy))
        ky.append((yb+yt)/2);kp.append(best[1:]);print('  ',deg,(yb,yt),'best',best)
    ky=np.array(ky);kp=np.array(kp,float);o_=np.argsort(ky);ky=ky[o_];kp=kp[o_]
    kn=np.r_[-9,np.ravel([[ (b0+.75*(t0_-b0)) , b0+.25*(t0_-b0)] for b0,t0_ in sorted(BANDS[who])]),9];kn=np.sort(kn);kv=np.vstack([kp[:1],np.repeat(kp,2,0),kp[-1:]])
    P3=place(dict(cx=cx,cy=cy,s=s_,kn=kn,kv=kv),Pv);px=np.c_[P3[0]*K,P3[1]*K,P3[2]];i,bc,z=ras(px,Fs,w*K,h*K);c=shade(i,bc);A=cv2.resize(im,(w*K,h*K),interpolation=cv2.INTER_AREA)
    # small shifts, two rounds: wide then fine
    H,W0=i.shape;yy,xx=np.mgrid[0:H,0:W0].astype('f4');fl=np.zeros((H,W0,2),'f4');ins=i>=0;G1=g(c)
    for R_,hw,st_,sg2 in((9,26,9,3.0),(5,15,7,2.2)):
        G2=g(cv2.remap(A,xx+fl[...,0],yy+fl[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE));gx=np.zeros((H//st_+1,W0//st_+1,2),'f4');gw=np.zeros(gx.shape[:2],'f4');m_=hw+R_;P1=cv2.copyMakeBorder(G1,m_,m_,m_,m_,cv2.BORDER_REPLICATE);P2=cv2.copyMakeBorder(G2,m_,m_,m_,m_,cv2.BORDER_REPLICATE)
        for r0 in range(0,H,st_):
            for q0 in range(0,W0,st_):
                if not ins[r0,q0]:continue
                y_,x_=r0+m_,q0+m_;T=P1[y_-hw:y_+hw+1,x_-hw:x_+hw+1];sd=T.std()
                if sd<7:continue
                mt=cv2.matchTemplate(P2[y_-m_:y_+m_+1,x_-m_:x_+m_+1],T,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(mt)
                if v<.42 or l[0] in(0,2*R_) or l[1] in(0,2*R_):continue
                gx[r0//st_,q0//st_]=(l[0]-R_,l[1]-R_);gw[r0//st_,q0//st_]=(v-.35)*min(sd,40)
        for _ in range(2):
            for r0,q0 in np.argwhere(gw>0):
                a0,a1,b0,b1=max(0,r0-4),r0+5,max(0,q0-4),q0+5;kk=gw[a0:a1,b0:b1]>0;md=np.median(gx[a0:a1,b0:b1][kk],0)
                if np.abs(gx[r0,q0]-md).max()>2.5:gw[r0,q0]=0
        num=cv2.GaussianBlur(gx*gw[...,None],(0,0),sg2);den=cv2.GaussianBlur(gw,(0,0),sg2)+1e-5;n3=cv2.GaussianBlur(gx*gw[...,None],(0,0),12);d3=cv2.GaussianBlur(gw,(0,0),12)+1e-6;mix=np.clip(den/1.5,0,1)[...,None];fg=num/den[...,None]*mix+n3/d3[...,None]*(1-mix)
        f2=cv2.warpAffine(cv2.resize(fg,(fg.shape[1]*st_,fg.shape[0]*st_),interpolation=cv2.INTER_LINEAR),np.float32([[1,0,-st_/2+.5],[0,1,-st_/2+.5]]),(W0,H),borderMode=cv2.BORDER_REPLICATE)
        fl=f2+cv2.remap(fl,xx+f2[...,0],yy+f2[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);mg=np.hypot(fl[...,0],fl[...,1])[ins]/K;print('   shift px median',np.median(mg).round(2),'95%',np.percentile(mg,95).round(2),'kept',(gw>0).sum())
    cv2.imwrite(f'/tmp/reg-{who}{deg}.jpg',np.hstack([c,cv2.remap(A,xx+fl[...,0],yy+fl[...,1],cv2.INTER_LINEAR),A]))
    z2=z.copy();z2[z2<-1e20]=-9;big=cv2.dilate(z2,np.ones((7,7)));far=cv2.dilate(z2,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(FARK,FARK)));sil=cv2.distanceTransform((z2>-5).astype('u1'),cv2.DIST_L2,5)/K;nr=((cv2.dilate(z2,np.ones((9,9)))-z2)>.012)|((z2-cv2.erode(z2,np.ones((9,9))))>.012);nr=cv2.GaussianBlur(nr.astype('f4'),(0,0),1.5)
    views.append(dict(deg=deg,r=r,d=d,kn=kn,kv=kv,s=s_,cx=cx,cy=cy,im=im.astype('f4'),fl=fl/K,z=z2,big=big,far=far,sil=sil.astype('f4'),near=nr,paper=cv2.dilate(paper,np.ones((9,9))).astype('f4')))
pickle.dump(views,open(who+'-views.pkl','wb'),protocol=4);print(round(time.time()-t0))
