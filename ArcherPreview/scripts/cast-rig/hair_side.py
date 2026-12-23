# hair_side.py in.png out.png : the right side and the back of Elena's hair, which no painting shows. Broad locks with soft shade and a few
# tapering lines that part and meet, as the side view draws them, in place of even stripes (user 2026-12-23: "저 빗금 뭐야? 원화에는 없는데").
import sys,pickle,numpy as np,cv2
M=pickle.load(open('e-mesh.pkl','rb'))['head'];G=pickle.load(open('e-shell.pkl','rb'));T=cv2.imread(sys.argv[1]);H,W=T.shape[:2];P,N,uv,I=M['P'],M['N'],M['uv'],M['i'];pt=np.rint(M['part']).astype(int);I=I[pt[I[:,0]]==13]
pos=np.full((H,W,3),np.nan,'f4');nor=pos.copy()
for t in I:
    q=uv[t]*[W,H]-.5;x0,y0=np.maximum(np.floor(q.min(0)-1).astype(int),0);x1,y1=np.minimum(np.ceil(q.max(0)+1).astype(int),[W-1,H-1])
    if x1<x0 or y1<y0:continue
    X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));a,b,c=q;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(d)<1e-9:continue
    l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;L=np.stack([l0,l1,1-l0-l1],-1);e=1.2/max(np.sqrt(abs(d)),1.);g=(L>-e).all(-1);L=L[g];yy,xx=Y[g],X[g];new=np.isnan(pos[yy,xx,0])|(L>=-1e-6).all(1);pos[yy[new],xx[new]]=(L@P[t])[new];nor[yy[new],xx[new]]=(L@N[t])[new]
ok=~np.isnan(pos[...,0]);q=pos[ok].astype(float);m_=nor[ok];old=T[ok].astype(float);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
xo=np.interp(q[:,1],G['x0'][0],G['x0'][1]);zo=np.interp(q[:,1],G['z0'][0],G['z0'][1]);dx,dz=q[:,0]-xo,q[:,2]-zo;TH=np.degrees(np.arctan2(dx,dz));outw=(m_[:,0]*dx+m_[:,2]*dz)/np.maximum(np.hypot(dx,dz),1e-6)+np.maximum(0,m_[:,1])*ss(1.56,1.62,q[:,1])
y=q[:,1];gy=.35*ss(1.63,1.50,y)+.65*ss(1.57,1.385,y);ph=np.where(TH<40,TH+360,TH);s=ph-(78-36*ss(200,290,ph))*gy
rg=np.random.RandomState(int(sys.argv[3]) if len(sys.argv)>3 else 11)
base=np.array([203,205,227.]);line=np.array([88,92,128.]);col=np.tile(base,(len(q),1));lum=np.ones(len(q))
# the head's own form: lit above, in shade under the round of the back and beside the neck
lum*=(1-.20*ss(1.470,1.375,y))*(1+.025*np.exp(-((y-1.552-.010*np.sin(s*.11))/.020)**2))
edges=np.cumsum(np.r_[18.,rg.choice([14.,20.,27.,36.],16,p=[.25,.3,.27,.18])*rg.uniform(.9,1.15,16)]);ink=np.zeros(len(q));lite=np.zeros(len(q))
for k,c in enumerate(edges[:-1]):
    w=edges[k+1]-c;bend=rg.uniform(-26,26);sway=rg.uniform(1.,3.);f=rg.uniform(0,6.28);way=lambda yy,b=bend:(yy-1.50)*b+sway*np.sin((yy-1.4)*21+f);u=(s-c-way(y))/w;in_=(u>0)&(u<1.25)
    # a lock: lighter along its middle, falling into shade at the edge where the next one lies on it
    lum*=np.where(in_,rg.uniform(.975,1.02)*(1-.085*ss(.62,1.,u)*ss(1.25,1.02,u)-.03*ss(.16,0.,u)),1.)
    y1,y0=rg.uniform(1.575,1.632),rg.uniform(1.385,1.475);ym=y0+(y1-y0)*rg.uniform(.35,.65);v=np.clip((y-y0)/(y1-y0),0,1);body=np.where((y>y0)&(y<y1),np.sin(np.pi*v**rg.uniform(.7,1.3)),0)
    wd=rg.uniform(.50,.95)*(.25+.75*body);d=np.abs(s-c-way(y));ink=np.maximum(ink,rg.uniform(.50,.82)*(1-ss(wd*.45,wd*1.35,d))*ss(0,.22,body))
    # finer lines that leave the edge and come back to it, or run out into the lock
    for _ in range(rg.randint(1,4)):
        a1=rg.uniform(1.45,1.61);a0=a1-rg.uniform(.07,.17);v=np.clip((y-a0)/(a1-a0),0,1);on=(y>a0)&(y<a1);go=rg.uniform(.15,.75)*w*rg.choice([1,1,-.4]);root=rg.uniform(.0,.35)*w;off=way(y)+root+go*(1-v)**rg.uniform(1.2,2.2);b_=np.where(on,np.sin(np.pi*v),0);wd=rg.uniform(.30,.52)*(.3+.7*b_);d=np.abs(s-c-off);a_=rg.uniform(.16,.42)*(1-ss(wd*.45,wd*1.4,d))*ss(0,.3,b_)
        if rg.rand()<.22:lite=np.maximum(lite,a_*1.3)
        else:ink=np.maximum(ink,a_)
col=col*lum[:,None];col=col*(1-.32*lite[:,None])+np.array([226,228,244.])*.32*lite[:,None];col=col*(1-ink[:,None])+line*ink[:,None]
# her right temple: the front lock goes on over the ear and back, as the side view shows it on her left (turned over); what hangs below it
# is in its shade and runs to the braid. Without this the lines of the two met in a V beside her eye (user 2026-12-23).
im=cv2.imread('e-side-hair.jpg').astype('f4');u9=152.4-q[:,2]*539.;v9=903.1-(y+.019*ss(1.575,1.485,y)*ss(-.05,.02,q[:,2]))*539.;v9=np.minimum(v9,157+.12*(v9-157));nq=len(q);wq=2048;hq=-(-nq//wq);pd=lambda a:np.resize(a.astype('f4'),hq*wq).reshape(hq,wq);A=cv2.remap(im,pd(u9*4),pd(v9*4),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,3)[:nq].astype(float)
yb=np.interp(-q[:,2],[-.09,-.06,-.045,-.02,0,.02,.04,.06,.08,.1],[1.478,1.470,1.465,1.459,1.455,1.452,1.447,1.436,1.418,1.395])
# what shows of the ear on her left is hair here
ra=A[:,2]-A[:,0];la=A@np.array([.114,.587,.299]);kf=ss(27,38,ra)*ss(120,150,la);A=A*(1-kf[:,None])+(base*(la/(base@np.array([.114,.587,.299])))[:,None])*kf[:,None]
back=ss(-132,-106,TH)*(TH<0);wA=back*ss(yb-.0012,yb+.0012,y);under=back*(y<=yb);col=col*(1-(under*(.20*np.exp(-(yb-y)/.016)+.05))[:,None]);col=col*(1-wA[:,None])+A*wA[:,None]
# below it the hair is gathered toward the root of the braid: locks that run together there, in place of one grey sheet (2026-12-23)
kz,ky=.070,1.372;rr=np.hypot(kz-q[:,2],y-ky);fi=np.degrees(np.arctan2(kz-q[:,2],y-ky))+rr*165*ss(.02,.16,rr);r2=np.random.RandomState(5);e2=np.cumsum(np.r_[-8.,r2.choice([9.,13.,18.,24.],14,p=[.25,.3,.3,.15])]);lu=np.full(len(q),.955);i2=np.zeros(len(q))
for k,c_ in enumerate(e2[:-1]):
    w2=e2[k+1]-c_;u=(fi-c_)/w2;in_=(u>=0)&(u<1);lu=np.where(in_,r2.uniform(.93,1.0)*(1-.13*ss(.55,1.,u)-.04*ss(.2,0.,u)+.03*np.exp(-((u-.4)/.18)**2)),lu);dd=np.abs(fi-c_)*np.radians(1)*np.maximum(rr,.012);wd=r2.uniform(.00055,.00085);i2=np.maximum(i2,r2.uniform(.55,.85)*(1-ss(wd*.5,wd*1.5,dd))*ss(.170,.10,rr))
    for _ in range(r2.randint(1,3)):
        c3=c_+w2*r2.uniform(.2,.8);r0_,r1_=r2.uniform(.02,.05),r2.uniform(.09,.15);dd=np.abs(fi-c3-(rr-r0_)*r2.uniform(-40,40))*np.radians(1)*np.maximum(rr,.012);i2=np.maximum(i2,r2.uniform(.18,.40)*(1-ss(.0002,.0007,dd))*ss(r0_,r0_+.02,rr)*ss(r1_,r1_-.03,rr))
uc=base*(lu*(1-.16*np.exp(-np.maximum(yb-y,0)/.012))*(1-.10*ss(1.42,1.37,y)))[:,None];uc=uc*(1-i2[:,None])+line*i2[:,None];wu=(back*ss(yb+.0012,yb-.0012,y)*ss(-.075,-.045,q[:,2]))[:,None];col=col*(1-wu)+uc*wu
le=(back*(TH<-48)*.72*np.exp(-((y-yb)/.0010)**2))[:,None];col=col*(1-le)+line*le
fr=np.abs(m_[:,0]);wf=np.where(TH>0,1-ss(34,42,TH),1-ss(50,61,-TH));mL=ss(104,126,TH);fc=np.maximum(m_[:,2]*wf,fr*(1-wf)*(TH>0));tw=(1-ss(.20,.46,fc))*ss(1.50,1.545,y)*(TH>-61);w=np.where(TH>0,mL,1-wf);w=np.maximum(w,tw)*ss(-.25,.05,outw)
# the painting's lines run out before they reach the seam instead of being cut there
lo=old@np.array([.114,.587,.299]);lc=col@np.array([.114,.587,.299]);k=ss(33,55,-TH)*(TH<-20)*ss(-.25,.05,outw)*ss(lc*.97,lc*.86,lo)*(m_[:,2]>-.3);old=old*(1-k[:,None])+(col*.985)*k[:,None]
o=old*(1-w[:,None])+col*w[:,None];O=T.copy();O[ok]=o.clip(0,255).astype('u1');cv2.imwrite(sys.argv[2],O);print('texels',int((w>.5).sum()),'of',len(q),'locks',len(edges))
