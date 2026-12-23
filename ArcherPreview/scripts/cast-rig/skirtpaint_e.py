# skirtpaint_e.py : Elena's skirts, mended on the cloth laid flat (unroll.py): the hems of the three tiers and of the two flaps, where the paint of one cloth had run
# over the edge onto the next in rags, are drawn again along the hems' own heights; torn strips at the seams between the painting's views are closed from the
# cloth beside them, fold by fold; the apron's sides get the apron's colour. In and out: e-tex-body.png
import pickle,numpy as np,cv2
from scipy.interpolate import PchipInterpolator as Pch
from wrapmap import *
from unroll import unroll
S=pickle.load(open('e-mesh.pkl','rb'))['body'];T=cv2.imread('e-tex-body.png');W=T.shape[0];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
Y0,Y1,MM=.28,1.05,.55;U,Z=unroll(S,T,Y0,Y1,MM);H,WW=Z.shape;U=U.astype('f4');U0=U.copy();X=lambda a:a/360*WW;R=lambda y:(Y1-y)/(Y1-Y0)*H;ag=(np.arange(WW)+.5)/WW*360;yg=Y1-(np.arange(H)+.5)/H*(Y1-Y0);AG,YG=np.meshgrid(ag,yg);touched=np.zeros((H,WW),'f4')
L=U@LW;violet=(U[...,0]>U[...,1]-3)&(U[...,2]-U[...,0]<36);cream=(L>150)&~violet&(U[...,2]-U[...,0]<62)&(U[...,2]-U[...,0]>8)
# what hangs before the skirt on her left (bag, bottle, scroll, strap) stays as it is
def ring(a):return cv2.GaussianBlur(np.median(Z[:,int(X(a))-3:int(X(a))+4],1).astype('f4').reshape(-1,1),(1,31),0)[:,0]
z0,z1=ring(42.5),ring(83.5);skirt=z0[:,None]+(z1-z0)[:,None]*ss(42.5,83.5,AG);BAG=((AG>38)&(AG<81.5)&(YG>.772)&(Z>skirt+.013)&(YG<.986))|((AG>38)&(AG<52)&(YG>.93)&(Z>.108+(1.04-YG)*.48+.004));BAG=cv2.dilate(BAG.astype('u1'),np.ones((5,5)))>0
ITEM=np.zeros((H,WW),'u1');sc=WW/1942.
for q in ([(300,155),(352,152),(354,172),(348,192),(343,200),(359,215),(369,240),(364,266),(281,266),(281,235),(297,208),(315,197),(301,185)],[(372,132),(428,132),(424,266),(381,266)]):cv2.fillPoly(ITEM,[np.round(np.array(q)*sc).astype(int)],1)
ITEM=cv2.dilate(ITEM,np.ones((3,3)))>0;BAG=BAG|ITEM
def put(img,w):
    global U;w=w*~BAG;U=U*(1-w[...,None])+img*w[...,None];np.maximum(touched,w,out=touched)
def lie(y,x):return cv2.remap(U,x.astype('f4'),y.astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
# ---- 1. torn strips: the cloth beside them turned round their edge (folds run up and down, so it joins)
def turned(a0,a1,y0,y1,about,soft=1.2,only=None,ysoft=.004):
    # the strip between a0 and a1 takes what lies on the other side of `about`
    src=2*about-AG;w=ss(a0-soft,a0+soft*.2,AG)*ss(a1+soft,a1-soft*.2,AG)*ss(y0-ysoft,y0+ysoft,YG)*ss(y1+ysoft,y1-ysoft,YG)
    if only is not None:w=w*only
    im=lie(np.arange(H)[:,None]*np.ones((1,WW)),X(src)-.5);put(im,w)
def bridge(a0,a1,y0,y1,ysoft=.006,only=None):
    # between two good edges: from the one to the other
    f=lambda a:cv2.GaussianBlur(U[:,int(X(a))-4:int(X(a))+5].mean(1).reshape(H,1,3).astype('f4'),(1,0) if 0 else (1,31),0)[:,0]
    l,r=f(a0),f(a1);k=ss(a0,a1,AG)[...,None];im=l[:,None]*(1-k)+r[:,None]*k;w=ss(a0-.3,a0+.8,AG)*ss(a1+.3,a1-.8,AG)*ss(y0-ysoft,y0+ysoft,YG)*ss(y1+ysoft,y1-ysoft,YG)
    if only is not None:w=w*only
    put(im,w)
peplum=(Z<.108+(1.04-YG)*.48+.010)
turned(49.5,84.,.885,1.046,85.5,only=(peplum&(AG<82)|(AG>=78)).astype('f4'))   # her left side, beside the strap and behind the bag
inkx=np.interp(YG,[.885,.90,.93,1.0,1.03,1.05],[288.6,289.3,291.0,292.2,291.0,286.]);w_=(AG<inkx-.5).astype('f4');turned(277.5,293.,.888,1.043,276.8,only=w_)
bridge(76.5,83.5,.455,.80);bridge(278.5,295.2,.765,.888);bridge(276.5,285.5,.51,.80);bridge(276.5,290.5,.455,.51)
bridge(300.2,304.6,.42,.655,only=(AG<np.interp(YG,[.42,.50,.56,.64],[303.0,305.0,306.4,308.])).astype('f4'))
# ---- 2. the lower tier beside the flaps: its blots smoothed along the fold
def fall(a0,a1,y0,y1,s=.022):
    m=(cream&(YG>y0-.004)&(YG<y1+.004)).astype('f4');k=int(s/(MM*.001));n=cv2.GaussianBlur(U*m[...,None],(0,0),sigmaX=1.6,sigmaY=k);d=cv2.GaussianBlur(m,(0,0),sigmaX=1.6,sigmaY=k);put(n/np.maximum(d,1e-3)[...,None],(d>.02)*ss(a0-1,a0+1,AG)*ss(a1+1,a1-1,AG)*ss(y0-.003,y0+.004,YG)*ss(y1+.003,y1-.004,YG))
H1=Pch([44,80,90,105,120,132,144,156,168,183,198,216,234,246,260,270,279,288,300,306,312,320],[.895,.893,.890,.882,.868,.8655,.868,.866,.863,.859,.864,.8655,.8655,.872,.882,.8885,.8935,.895,.8945,.8885,.8875,.8850])
H2=Pch([64,66,72,78,84,90,96,102,108,114,120,132,150,180,210,235,240,250,258,264,270,276,282,288,294,300],[.4250,.4255,.4270,.4300,.4330,.4375,.4410,.4445,.4465,.4500,.4540,.4545,.4540,.4530,.4535,.4530,.4510,.4460,.4415,.4375,.4345,.4310,.4265,.4225,.4165,.4120])
H3=Pch([36,41,44,47,50,53,56,59,62,66],[.3735,.3765,.3825,.3860,.3890,.3925,.3965,.3985,.4005,.4020]);H4=Pch([298,300,306,312,318,324],[.3990,.3960,.3900,.3835,.3780,.3735])
fall(38.,64.5,.312,.385);fall(66.5,86.,.315,.418);fall(276.,298.,.315,.412);fall(300.,323.5,.305,.372)
# ---- 3. the hems
ink=np.array([92,104,142.])
def hem(C,a0,a1,up,dn,line=.55,shade=.20,seam=0,soft=1.):
    h=C(np.clip(AG,C.x[0],C.x[-1]));d=YG-h;edge=ss(a0-soft*.4,a0+soft*.4,AG)*ss(a1+soft*.4,a1-soft*.4,AG);rows=np.arange(H)[:,None]*np.ones((1,WW));cols=np.arange(WW)[None]*np.ones((H,1));up_=up(AG) if callable(up) else up*np.ones_like(AG)
    k=.001*MM;im=lie(rows-(up_-d+.004)/k,cols);put(im,edge*(d>=0)*ss(up_+.006,up_-.002,d))                       # above: the same cloth goes on down
    im=lie(rows+(dn+d+.004)/k,cols)*(1-shade*np.exp(np.minimum(d,0)/.010))[...,None];put(im,edge*(d<0)*ss(-dn-.006,-dn+.004,d))  # below: the next one goes on up, in the shadow
    if seam:q=np.abs(d-.0235);put(ink*.0+np.array([150,166,196.])*np.ones_like(U),edge*seam(AG)*(1-ss(.0004,.0013,q))*.55)
    put(ink*np.ones_like(U),edge*(1-ss(.0004,.0016,np.abs(d+.0004)))*line)
hem(H1,80.,292.,.034,.040,line=.42,seam=lambda a:ss(80,88,a)*ss(288,280,a));hem(H1,292.,320.5,.0015,.030,line=.5)
hem(H2,65.6,298.6,lambda a:.007+.020*ss(118,128,a)*ss(266,256,a),.028,line=.45,seam=lambda a:ss(116,124,a)*ss(268,262,a))
hem(H3,37.2,65.4,.006,.020,line=.5);hem(H4,298.8,322.6,.006,.020,line=.5)
# under the bag, its shadow on the skirt
bg=lambda a:np.interp(a,[45,49,53,72,76,79],[.80,.794,.790,.790,.794,.80]);d=YG-bg(AG);im=lie(np.arange(H)[:,None]*np.ones((1,WW))+(.034+d)/(.001*MM),np.arange(WW)[None]*np.ones((H,1)))*(1-.14*np.exp(np.minimum(d,0)/.010))[...,None];put(im,ss(44.5,47,AG)*ss(80.,78,AG)*(d<.004)*ss(-.034,-.024,d)*cream)
# ---- back into the sheet
P,I=S['P'],S['i'];pt=np.rint(S['part'][I[:,0]]).astype(int);fid,bar,inn,copy=texmap(S,W);pos=places(S,fid,bar);sel=(fid>=0)&(pt[np.maximum(fid,0)]==1)&(pos[...,1]>Y0+.004)&(pos[...,1]<1.046);p=pos[sel];a=np.degrees(np.arctan2(p[:,0]-.003,p[:,2]+.005))%360;r=np.hypot(p[:,0]-.003,p[:,2]+.005)
def back(img):
    n=len(a);w=1024;m=-(-n//w)*w;f=lambda v:np.pad(v,(0,m-n),mode='edge').astype('f4').reshape(-1,w);return cv2.remap(img.astype('f4'),f(X(a)-.5),f(R(p[:,1])-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(m,-1)[:n]
zz=back(cv2.dilate(Z.astype('f4'),np.ones((3,3))))[:,0];w=back(touched)[:,0]*(r>zz-.007);new=back(U);c=T[sel].astype('f4')
# the peplum behind the bag is not the outermost there
ba=(a>49.5)&(a<82)&(p[:,1]>.913)&(p[:,1]<1.04)&(r<.108+(1.04-p[:,1])*.48+.010);m2=back(cv2.remap(U,(X(2*85.5-AG)-.5).astype('f4'),(np.arange(H)[:,None]*np.ones((1,WW))).astype('f4'),cv2.INTER_LINEAR))
ba&=back(ITEM.astype('f4'))[:,0]<.3;new=np.where(ba[:,None],m2,new);w=np.where(ba,1.,w);o=c*(1-w[:,None])+new*w[:,None]
# the apron's sides: faces that look along her, not away from her, next to its edges
A_=P[I];n=np.cross(A_[:,1]-A_[:,0],A_[:,2]-A_[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;f=fid[sel];t=np.radians(a);tang=np.abs(n[f][:,0]*np.cos(t)-n[f][:,2]*np.sin(t));cl=(c[:,0]>c[:,1]-3)
side=(a>317)&(a<328);za=np.where(a>180,back(np.repeat(ring(327.)[:,None],WW,1))[:,0],back(np.repeat(ring(32.)[:,None],WW,1))[:,0]);zs=np.where(a>180,back(np.repeat(ring(315.5)[:,None],WW,1))[:,0],back(np.repeat(ring(42.)[:,None],WW,1))[:,0]);k=(r-zs)/np.maximum(za-zs,.004)
wall=(tang>.55)&side&(p[:,1]>.445)&(p[:,1]<.985)&(r>zs-.012)&(r<za+.006)&~((a<41)&(p[:,1]>.90)&(c[:,2]-c[:,0]>45));pur=np.median(c[(a>25)&(a<30)&(p[:,1]>.6)&(p[:,1]<.8)&cl],0);crm=np.median(U0[cream&(AG>100)&(AG<260)&(YG>.5)&(YG<.8)],0);print('cloth',crm);dim=np.array([.80,.82,.865]);print('apron sides',wall.sum(),'colour',pur);v=ss(.26,.40,k)[:,None];o[wall]=(pur*.80*v+crm*(1-.55*(1-dim))*(1-v))[wall]
# undersides of hems and flaps: the shade of their own cloth
un=(n[f][:,1]<-.55)&(p[:,1]<.94)&(p[:,1]>.29)&~((a>38)&(a<90)&(p[:,1]>.76))&~((p[:,1]>.425)&(p[:,1]<.452)&((a<41)|(a>318)));un&=(p[:,1]<.345)|(np.abs(p[:,1]-H1(np.clip(a,80,320)))<.010)&(a>90)|(np.abs(p[:,1]-H2(np.clip(a,64,300)))<.012)&(a>60)&(a<302)|(np.abs(p[:,1]-H3(np.clip(a,36,66)))<.010)&(a<68)|(np.abs(p[:,1]-H4(np.clip(a,298,324)))<.010)&(a>296);o[un]=crm*dim
no=(n[f][:,0]*(p[:,0]-.003)+n[f][:,2]*(p[:,2]+.005))/np.maximum(r,1e-6);ins_=(no<-.2)&(p[:,1]<.47)&~un;o[ins_]=(crm*(1-.8*(1-dim)))
# the bag's and the scroll's sides are leather and parchment up to the skirt
sk=back(np.repeat(skirt[:,None] if skirt.ndim==1 else skirt,1,1))[:,0];lea=(a>73)&(a<87)&(p[:,1]>.794)&(p[:,1]<.903)&(r>sk+.010)&(c[:,2]>c[:,0]);o[lea&(o@LW>125)]=np.array([74,86,122.]);par=(a>74)&(a<84)&(p[:,1]>.905)&(p[:,1]<.972)&(r>sk+.012)&(o@LW<150)&~lea;print('bag side',(lea&(c@LW>125)).sum())
O=T.copy();O[sel]=o.clip(0,255).astype('u1')
# round every island its own colour goes on, so nothing foreign comes in at a distance
from scipy.ndimage import distance_transform_edt as edt
g=(texmap(S,W)[0]>=0);d_,ix_=edt(~g,return_indices=True);far=(d_>0)&(d_<24);q3=S['uv'][I]*W;fa=np.abs((q3[:,1,0]-q3[:,0,0])*(q3[:,2,1]-q3[:,0,1])-(q3[:,1,1]-q3[:,0,1])*(q3[:,2,0]-q3[:,0,0]))<.5
for lo_,hi_ in zip(np.floor(q3[fa].min(1)).astype(int),np.ceil(q3[fa].max(1)).astype(int)):far[max(lo_[1]-5,0):hi_[1]+6,max(lo_[0]-5,0):hi_[0]+6]=0   # faces of one colour: theirs stays
O[far]=O[ix_[0][far],ix_[1][far]]
cv2.imwrite('e-tex-body.png',O);cv2.imwrite('e-unrolled.png',U.clip(0,255).astype('u1'));print('skirt texels changed',(np.abs(o-c).max(1)>4).sum())
