# hairside_j.py : Joachim's right side hair, which no painting shows: the side painting turned over, laid on from the right (as for Elena, hair_side.py).
# Also: black specks at the crown. After rehair_j.py; in and out j-tex-head.png
import pickle,numpy as np,cv2
from j_touch import texels
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299]);M=pickle.load(open('j-mesh.pkl','rb'));S=M['head'];P=S['P'];pt=np.rint(S['part']).astype(int);T=cv2.imread('j-tex-head.png');v=pickle.load(open('j-views.pkl','rb'))[2]
K=4;U0,U1,Y0,Y1=-.14,.14,1.46,1.70;n=int((U1-U0)*1000*K);h=int((Y1-Y0)*1000*K);X,Y=np.meshgrid(U0+np.arange(n)/K/1000,Y1-np.arange(h)/K/1000);s=v['s'];im=cv2.remap(v['im'].clip(0,255).astype('u1'),((v['cx']+X*s)*4).astype('f4'),((v['cy']-Y*s)*4).astype('f4'),cv2.INTER_LINEAR)
f=im.astype(float);lum=f@LW;hm=(lum<118)&(f[...,2]>f[...,1]-2)&(f[...,2]>=f[...,0]-6);hm=cv2.morphologyEx(hm.astype('u1'),cv2.MORPH_OPEN,np.ones((5,5)));nn,lb,st,_=cv2.connectedComponentsWithStats(hm);hm=lb==1+st[1:,4].argmax();cv2.imwrite('/tmp/hs.jpg',np.where(hm[...,None],im,im//3+160))
_,lb=cv2.distanceTransformWithLabels((~cv2.erode(hm.astype('u1'),np.ones((13,13))).astype(bool)).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);e=cv2.erode(hm.astype('u1'),np.ones((13,13)))>0;yy,xx=np.where(e);col=np.zeros((lb.max()+1,3),'u1');col[lb[yy,xx]]=im[yy,xx];fl=np.where(e[...,None],im,cv2.GaussianBlur(col[lb],(0,0),6))
pos,nor,prt=texels(S,T,(P[:,0]<.02)&(P[:,1]>1.47)&np.isin(pt,[0,16]));k=~np.isnan(pos[...,0]);p,nr,pr,c=pos[k],nor[k],prt[k],T[k].astype(float);l=c@LW;hair=(l<118)&~((c[:,1]>c[:,2])&(c[:,1]>c[:,0]+8))
um=-p[:,2];us=np.interp(um,[-.150,-.114,-.022,.082,.12],[-.105,-.073,.005,.106,.143]);vs=p[:,1]+.006;q=[np.pad(a,(0,(-len(a))%2048)).reshape(-1,2048).astype('f4') for a in((us-U0)*1000*K,(Y1-vs)*1000*K)];g=cv2.remap(fl,q[0],q[1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,3)[:len(p)].astype(float)
w=ss(.22,.50,-nr[:,0])*hair*ss(-.022,-.040,p[:,0])*ss(1.497,1.505,p[:,1])*ss(1.672,1.664,p[:,1])*ss(.075,.060,p[:,2]);w=np.maximum(w,0)
print('side hair',(w>.5).sum());c=c*(1-w[:,None])+g*w[:,None]
l=c@LW;sp=(l<40)&(p[:,1]>1.60)&(nr[:,2]<.55)&(p[:,0]<-.005);print('specks',sp.sum());m=np.zeros(T.shape[:2],'u1');m[k]=sp;m=cv2.dilate(m,np.ones((7,7)))>0
tie=im[int((Y1*1000-1503)*K):int((Y1*1000-1498)*K),int((61-U0*1000)*K):int((64-U0*1000)*K)].reshape(-1,3).astype(float).mean(0);print('tie',tie)
T[k]=c.clip(0,255).astype('u1');pos,nor,prt=texels(S,T,(P[:,0]>.02)&(P[:,2]<-.03)&(P[:,1]>1.48)&(P[:,1]<1.52)&(pt==0));k=~np.isnan(pos[...,0]);p=pos[k];d=np.hypot((p[:,2]+.0505)/.0085,(p[:,1]-1.4995)/.0125);w=ss(1.12,.95,d)[:,None]*(p[:,0]>.028)[:,None];sh_=(1-.22*ss(-.2,-.8,nor[k][:,1]))[:,None];T[k]=(T[k]*(1-w)+tie*sh_*w).clip(0,255).astype('u1')
T[m]=(T[m]*.25+np.array([68,75,101])*.75).astype('u1');cv2.imwrite('j-tex-head.png',T)
