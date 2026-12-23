# braidtail_e.py : the loose end of Elena's plait below its band. In the painting cloth shows between its locks; on the model those places were dark
# flecks and beige patches, and the sides were stepped. The end is drawn anew in the painting's own colours: locks that part under the band, swell
# and meet at the tip, each with its line and the shade beside it.
import pickle,numpy as np,cv2
from j_touch import texels
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));S=pickle.load(open('e-mesh.pkl','rb'))['head'];T=cv2.imread('e-tex-head.png');pt=np.rint(S['part']).astype(int);pos,nor,_=texels(S,T,(pt==9)&(S['P'][:,1]<1.20));k=~np.isnan(pos[...,0])&(pos[...,1]<1.186)
p,c=pos[k].astype(float),T[k].astype(float);y=p[:,1];ax=np.interp(y,[1.062,1.09,1.13,1.17,1.19],[-.086,-.092,-.092,-.093,-.091]);az=np.interp(y,[1.062,1.09,1.13,1.17,1.19],[.135,.140,.144,.141,.135]);an=np.degrees(np.arctan2(p[:,0]-ax,p[:,2]-az));W,H=900,640;y0=1.058;u=((an+180)/360*W).astype(int).clip(0,W-1);v=((1.190-y)/(1.190-y0)*H).astype(int).clip(0,H-1)
hair=np.median(c[c.mean(1)>200],0);hi=np.percentile(c[c.mean(1)>200],85,axis=0);B=T[~np.isnan(pos[...,0])&(pos[...,1]>1.19)].astype(float);B=B[(B[:,2]-B[:,0]<60)];line=np.median(B[B.mean(1)<120],0);print('hair',hair,'light',hi,'line',line)
t=(1.186-(1.190-(np.arange(H)+.5)/H*(1.190-y0)))/.124;A=(np.arange(W)+.5)/W*360-180;AA,TT=np.meshgrid(A,t.clip(0,1));Y=.0105+.021*np.sin(np.clip(TT*1.05,0,1)*np.pi)**.8  # radius, for widths in metres
rg=np.random.default_rng(5);base=np.full((H,W),1e9);wd=np.zeros((H,W));side_=np.zeros((H,W))
L=[(-158,8,1,.9),(-120,-10,.8,1),(-86,9,1,.96),(-52,-7,.9,1.),(-27,10,.62,.80),(-6,-9,1.,1.),(22,8,.7,.9),(44,-11,1.,1.),(78,9,.9,.92),(112,-9,1.,1.),(146,8,.8,.95)]
for a0,sw,wt,end in L:
    mid=a0+sw*np.sin(TT*3.0+a0*.05)+a0*.10*TT;d=(AA-mid+180)%360-180;m=np.radians(d)*Y;w_=.00062*wt*(1-.55*np.abs(TT*2-1)**2)*(TT<end)*(1-ss(end-.12,end,TT));k_=np.exp(-(m/np.maximum(w_,1e-5))**2)*(w_>1e-5);side_=np.maximum(side_,wt*np.exp(-np.maximum(m,0)/.0042)*(m>-.0006)*ss(0,.08,TT)*(1-ss(end-.1,end,TT)));wd=np.maximum(wd,k_)
lite=.5+.5*np.cos(np.radians((AA+12)*5.6)+.8*np.sin(TT*2.6));lite=lite**2*ss(.05,.25,TT)*(1-ss(.65,.95,TT));sh=(.30*side_+.16*ss(60,150,np.abs(AA))+.22*ss(.09,0,TT)+.10*ss(.72,1.,TT))[...,None];dark=hair*np.array([.80,.76,.78]);O=hair*(1-.55*lite[...,None])+hi*.55*lite[...,None];O=O*(1-np.minimum(sh*1.6,1))+dark*np.minimum(sh*1.6,1);O=O*(1-.86*wd[...,None])+line*.86*wd[...,None];O=np.concatenate([O[:,-120:],O,O[:,:120]],1);O=cv2.GaussianBlur(O,(0,0),1)
q=O[v,u+120];w=ss(1.186,1.180,y)[:,None];c=c*(1-w)+q*w;T[k]=c.clip(0,255).astype('u1');cv2.imwrite('e-tex-head.png',T)
