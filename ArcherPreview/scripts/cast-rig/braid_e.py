# braid_e.py : the braid as one clean form along the painting's outline (front and side), and the cloth behind it closed
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
import pickle
from scipy.interpolate import RBFInterpolator as RBF
from scipy.spatial import cKDTree
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
D=pickle.load(open('e-rig.pkl','rb'));Q,F,W=D['Q'],D['F'],D['W'];name=D['name'];J=lambda n:name.index(n);S0,C0,Y0=539.4,156.4,898.3;S9,C9,Y9=539.0,152.4,903.1
P=lambda s:np.array([[float(a) for a in q.split()] for q in s.split(';')])
L=P('104 112;103 118;103 124;105 130;108 136;110 141;112 146;106 153;101 160;96 165;95 172;98 181;96 188;93.5 196;93.5 206;96.5 214;93.5 221;95 232;98 241;100.5 248;100.5 257;96.5 262;92 271;88.5 282;87.5 291;89.5 301;93.5 309;98 315;105 321;113 325')
R_=P('116 112;124 118;129 124;132.5 130;135 136;136 141;136 146;137 153;135.5 162;132.5 170;133 179;131 189;128 197;129.5 205;127 214;122.5 223;123 231;120.5 239;116 248;115.5 257;118.5 266;122 278;124.5 288;126 295;125 301;121 306;119 312;119 318;119.5 322;118 325')
A=P('140 112;133 118;126 124;120 130;114 136;109 141;104 146;103 160;103 170;97 180;91 190;87 200;82.5 210;80.5 218;81 227;77 236;74.5 244;72.5 250;72.5 257;67 263;61.5 272;58 283;58.5 292;62 302;67 311;74 319;80 325')   # side, front contour (a little nearer the chest than drawn there: the three-quarter view asks it)
B_=P('165 112;160 118;154 124;147 130;140 136;133 141;128 146;128 160;129 170;128 180;123 190;116 200;111 210;106 220;101 230;95 240;90 248;89 257;90 265;91 280;91 290;90 300;89 310;88 319;87 325')
vv=np.r_[np.arange(112.5,247,2.6),247.5,248.3,249.5,252.5,255.5,256.6,257.4,np.arange(260,325,2.8),324.6];f=lambda T,j=0:np.interp(vv,T[:,1],T[:,0]);l,r=f(L),f(R_);a,b=f(A),f(B_);band=(vv>248)&(vv<257)
g=lambda q:np.convolve(np.pad(q,1,'edge'),[.2,.6,.2],'valid');a,b=g(a),g(b);xc=((l+r)/2-C0)/S0;hx=(r-l)/2/S0;zc=-((a+b)/2-C9)/S9;hz=(b-a)/2/S9;y=(Y0-vv)/S0;hx[band]=.0140;hz[band]=np.maximum(hz[band],.0125)
end=np.clip((325.5-vv)/5,.12,1)**.5;hx*=end;hz*=end;NS=16;ph=np.linspace(0,2*np.pi,NS+1)[:-1];sq=lambda t:np.sign(t)*np.abs(t)**.86
V=np.vstack([np.c_[xc[i]+hx[i]*sq(np.sin(ph)),np.full(NS,y[i]),zc[i]+hz[i]*sq(np.cos(ph))] for i in range(len(vv))]);n=len(vv);V=np.vstack([V,[xc[-1],y[-1]-.002,zc[-1]]]);T=[]
for i in range(n-1):
    for k in range(NS):p,q,s,t=i*NS+k,i*NS+(k+1)%NS,(i+1)*NS+k,(i+1)*NS+(k+1)%NS;T+=[[p,s,q],[q,s,t]]
T+=[[(n-1)*NS+k,n*NS,(n-1)*NS+(k+1)%NS] for k in range(NS)];T=np.array(T);nn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);cen=np.c_[np.interp(V[T].mean(1)[:,1],y[::-1],xc[::-1]),V[T].mean(1)[:,1],np.interp(V[T].mean(1)[:,1],y[::-1],zc[::-1])]
if (nn*(V[T].mean(1)-cen)).sum()<0:T=T[:,::-1]
def add(key,v,f_,w,col,part):
    o=len(D['Q']);D['Q']=np.vstack([D['Q'],v]);D['rest']=np.vstack([D['rest'],v]);D['W']=np.vstack([D['W'],w]);D['COL']=np.vstack([D['COL'],np.broadcast_to(np.array(col,float),(len(v),3))]);D['part']=np.r_[D['part'],np.full(len(v),part,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(v))]
    for k_ in('floor','sat','braid'):D[k_]=np.r_[D[k_],np.zeros(len(v),bool)]
    F[key]=f_+o
hb=ss(1.345,1.43,V[:,1]);w1=ss(1.30,1.16,V[:,1]);w=np.zeros((len(V),W.shape[1]));w[:,J('Head')]=hb;w[:,J('Spine2')]=(1-hb)*(1-w1);w[:,J('cloth_braid')]=(1-hb)*w1
# ---- the old braid out, the cloth behind it
gold=(D['COL'][:,0]-D['COL'][:,2]>60)&(Q[:,1]>1.17)&(Q[:,1]<1.225)&(Q[:,0]<-.045)&(Q[:,2]>.05);br=D['braid']|gold;fb=F['body'];FB0=fb;fb=fb[~br[fb].any(1)];F['body']=fb
u=np.unique(fb);q=Q[u];fn=np.cross(Q[fb[:,1]]-Q[fb[:,0]],Q[fb[:,2]]-Q[fb[:,0]]);nz=np.zeros(len(Q));np.add.at(nz,fb.ravel(),np.repeat(fn[:,2],3));k=(nz[u]>0)&(q[:,0]>-.175)&(q[:,0]<.03)&(q[:,1]>1.03)&(q[:,1]<1.40)&(q[:,2]>.0);q=q[k]
kt=cKDTree(q[:,:2]);loc=np.array([np.quantile(q[kt.query_ball_point(p,.022)][:,2],.7) for p in q[:,:2]]);k=q[:,2]>loc-.006;q=q[k];z_=RBF(q[:,:2]*30,q[:,2],smoothing=.02,neighbors=60)
gx,gy=np.meshgrid(np.arange(-.135,.030,.009),np.arange(1.045,1.386,.0095),indexing='ij');G=np.c_[gx.ravel(),gy.ravel()];zz=z_(G*30)-.0045;PV=np.c_[G,zz];na,nb=gx.shape;q0=np.array([[i*nb+j,(i+1)*nb+j,(i+1)*nb+j+1,i*nb+j+1] for i in range(na-1) for j in range(nb-1)]);d_,_=cKDTree(Q[np.unique(D['F']['body'])][:,:2]).query(G)
PF=np.vstack([q0[:,[0,1,2]],q0[:,[0,2,3]]]);from bakelib import ras
W_,H_=400,500;tp=lambda p:np.c_[(p[:,0]+.2)*1000,(1.45-p[:,1])*1000,p[:,2]]
fr_=fb[fn[:,2]>0];i1,_,z1=ras(tp(Q),fr_,W_,H_);i0,_,z0=ras(tp(Q),D['F']['body'] if False else FB0,W_,H_);gi=tp(np.c_[G,zz]).astype(int);cov=(i1[gi[:,1],gi[:,0]]>=0)&(z1[gi[:,1],gi[:,0]]>zz);ins=i0[gi[:,1],gi[:,0]]>=0
hole=np.array([(br[:len(Q)]&(np.abs(Q[:,1]-1.21)<.19))]).ravel();hk=cKDTree(Q[hole][:,:2]).query(G)[0]<.023;PF=PF[hk[PF].any(1)&ins[PF].all(1)&~cov[PF].all(1)]
x_,y_=G.T;edge=np.where(y_>1.205,np.interp(y_,[1.205,1.21,1.286,1.322],[-.070,-.065,-.022,-.004]),-.072-(1.205-y_)*.47);violet=(y_<1.322)&(x_<edge);col=np.where(violet[:,None],[176,152,157.],[226,208,195.]);wi=np.zeros((len(PV),W.shape[1]));kd,ki=cKDTree(Q[np.unique(fb)]).query(PV,k=5);uu=np.unique(fb);ww=1/(kd+.004)**2;wi=(D['W'][uu[ki]]*ww[...,None]).sum(1)/ww.sum(1)[:,None]
add('braidm',V,T,w,[222,212,216],9);add('behind',PV,PF,wi,col,8)
# the hair keeps clear of the new braid's root
hf=F['hair'];c=D['Q'][hf].mean(1);cut=(c[:,1]<1.372)&(c[:,0]<-.02)&(c[:,2]>.0);F['hair']=hf[~cut];print('hair faces cut',cut.sum(),'braid',len(T),'behind',len(PF))
pickle.dump(D,open('e-rig.pkl','wb'))
