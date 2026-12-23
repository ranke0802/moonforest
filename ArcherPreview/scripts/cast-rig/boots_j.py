# boots_j.py : round the calves of Joachim's boots the painted front met the filled back in a saw-toothed edge.
# Each leg is laid flat round its bone and smoothed up and down only, on its back half. In and out: j-tex-body.png (after j_touch.py body)
import pickle,numpy as np,cv2
from j_touch import texels
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));S=pickle.load(open('j-mesh.pkl','rb'))['body'];D=pickle.load(open('j-rig.pkl','rb'));nm=list(D['name']);BB=np.array(D['BB']);U=D.get('unit',1.);P,W=S['P'],S['W'];T=cv2.imread('j-tex-body.png');J=lambda n:BB[nm.index(n)][:3,3]*U
for s in('Left','Right'):
    H,K,A=J(s+'UpLeg'),J(s+'Leg'),J(s+'Foot');leg=W[:,nm.index(s+'Leg')]+W[:,nm.index(s+'UpLeg')];keep=(leg>.6)&(P[:,1]>.16)&(P[:,1]<.74);pos,nor,_=texels(S,T,keep);k=~np.isnan(pos[...,0]);p,c=pos[k].astype(float),T[k].astype(float);y=p[:,1];t=np.clip((y-K[1])/(H[1]-K[1]),0,1)[:,None];u=np.clip((y-A[1])/(K[1]-A[1]),0,1)[:,None];ax=np.where((y>K[1])[:,None],K+(H-K)*t,A+(K-A)*u);an=np.degrees(np.arctan2(p[:,0]-ax[:,0],-(p[:,2]-ax[:,2])));l=c.mean(1);cloth=l<105
    for y0,y1 in((.185,.345),):
        m=(y>y0-.01)&(y<y1+.01);w_,h_=720,int((y1-y0+.02)*700);uu=((an+180)/360*w_).astype(int).clip(0,w_-1);v=((y1+.01-y)*700).astype(int).clip(0,h_-1);g=m&cloth;Z=np.zeros((h_,w_,3));N=np.zeros((h_,w_));np.add.at(Z,(v[g],uu[g]),c[g]);np.add.at(N,(v[g],uu[g]),1);sy=26;ks=161;a=cv2.GaussianBlur(Z,(31,ks),7,sigmaY=sy);b=cv2.GaussianBlur(N,(31,ks),7,sigmaY=sy);F=a/np.maximum(b,1e-3)[...,None];q=F[v[m],uu[m]];wt=(ss(128,98,np.abs(an[m]))*ss(y0-.008,y0+.012,y[m])*ss(y1+.008,y1-.012,y[m])*cloth[m]*(b[v[m],uu[m]]>.02))[:,None];c[m]=c[m]*(1-wt)+q*wt;print(s,y0,m.sum(),(wt>.5).sum())
    T[k]=c.clip(0,255).astype('u1')
cv2.imwrite('j-tex-body.png',T)
