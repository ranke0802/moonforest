# hairshell_e.py : her hair as one clean form. Outlines read off the painting (front, side), openings cut along its lines, loose strands one by one.
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
import pickle
from scipy.interpolate import PchipInterpolator as PC
from scipy.ndimage import gaussian_filter1d as g1
D=pickle.load(open('e-rig.pkl','rb'));Q,F,W=D['Q'],D['F'],D['W'];name=D['name'];J=lambda n:name.index(n)
S0,C0,Y0=539.4,156.4,898.3;S9,C9,Y9=539.0,152.4,903.1
P=lambda s:np.array([[float(a) for a in q.split()] for q in s.split(';')])
yf=lambda v:(Y0-np.asarray(v,float))/S0;ys=lambda v:(Y9-np.asarray(v,float))/S9
def curve(T,ax):                                              # v u -> function of height, metres
    y=yf(T[:,0]) if ax=='x' else ys(T[:,0]);m=(T[:,1]-C0)/S0 if ax=='x' else -(T[:,1]-C9)/S9;o=np.argsort(y);return PC(y[o],m[o],extrapolate=True)
L=curve(P('13.6 146;14.5 142;16 139;20 130;25 123.5;30 117.5;36 112;42 108;48 105;55 102;60 100;65 98;70 96.5;75 94.5;80 93;85 91.5;90 90;95 88.7;100 88;105 87.6;110 86.6;115 85.5;120 85;125 85.2;130 86.5;135 89;140 91.5;145 94.5;150 98;155 101.5;160 105;166 110;172 118;176 124'),'x')
R=curve(P('13.6 151;14.5 156;16 163;20 176;25 184.5;30 190;35 194.5;40 198.5;45 201.5;50 204;55 206.5;60 208.3;65 209.4;70 210.2;75 210.8;80 211.5;85 212;90 212.6;95 213.3;100 214;105 215;110 216.5;115 217.8;120 218.7;125 219.3;130 219.6;135 219.8;140 219.6;145 218.6;150 216.5;155 212;160 206;164 198;168 191;172 184;176 178'),'x')
FC=curve(P('16.6 146;18 138;20 130;23 119;25 114;30 107;35 102;40 97;45 93.5;50 91;55 89.7;60 90;66 90;76 89.6;84 89.8;90 90.6;100 91.6;110 90;120 88;166 92;176 96'),'z')
FB_=curve(P('16.6 146;18 138;20 130;23 119;25 114;30 107;35 102;40 96;45 90.7;50 86.5;55 83;60 80;65 78;70 76.7;75 75.8;80 75.3;90 75;100 76;105 77.5;110 80;115 83;120 86.5;130 93;140 99;150 104;158 108;166 112;176 116'),'z')
B=curve(P('16.6 156;18 163;20 170;25 177.5;30 184;35 189;40 193;45 197;50 199.7;55 201.5;60 202.7;65 203.6;70 204.5;75 205.3;80 206;85 206.8;90 207.6;95 208.6;100 209.6;105 210.4;110 211;115 211.4;120 211.6;125 211.6;130 211.2;135 210.3;140 209;145 207;150 204.5;155 201;160 196;163 192;167 186;171 180;176 172'),'z')
ytop=yf(13.6);ybot=ys(175);ry=np.r_[ytop-.013*(1-np.cos(np.linspace(.12,np.pi/2,9)))*1.23,np.linspace(ytop-.0195,ybot,74)];NT=160;th=np.linspace(-180,180,NT+1)[:-1]
x0f=lambda y:np.interp(y,[yf(40),yf(28),yf(20),ytop],[0,-.004,-.006,-.0150]);z0f=lambda y:np.interp(y,[ys(30),ys(22),ys(16.6)],[.012,.006,.0]);sup=2.25
T,Yg=np.meshgrid(th,ry,indexing='xy');X0,Z0=x0f(Yg),z0f(Yg)
aL,aR,bF,bB=X0-L(Yg),R(Yg)-X0,FC(Yg)-Z0,Z0-B(Yg);t=np.radians(T);s,c=np.sin(t),np.cos(t);a=np.maximum(np.where(s<0,aL,aR),.002);b=np.maximum(np.where(c>0,bF,bB),.002)
Rr=1/((np.abs(s)/a)**sup+(np.abs(c)/b)**sup)**(1/sup)
# her right front lock stands off the brow: as far as the side outline shows
tc=np.interp(ry,[yf(158),yf(120),yf(85),yf(45)],[-56,-44,-36,-30]);wd=np.interp(ry,[yf(158),yf(85),yf(45)],[20,23,24])
for i in range(len(ry)):
    bp=np.exp(-((th-tc[i])/wd[i])**2)*ss(-2,-16,th);want=float(FB_(ry[i]))-Z0[i,0]
    lo_,hi=0.,.08
    for _ in range(30):
        m=(lo_+hi)/2
        if ((Rr[i]+m*bp)*c[i]).max()<want:lo_=m
        else:hi=m
    Rr[i]+=lo_*bp
yc=ytop-.013;ic=int(np.argmin(np.abs(ry-yc)));cap=ry>yc
Rr[cap]=Rr[ic]*(np.clip((ytop+.0005-ry[cap])/(ytop+.0005-yc),0,1)**.56)[:,None]
Rr=g1(g1(Rr,1.2,axis=1,mode='wrap'),1.0,axis=0,mode='nearest')
# never inside the head
sk=np.unique(F['skull']);q=Q[sk];kx,kz=q[:,0]-x0f(q[:,1]),q[:,2]-z0f(q[:,1]);kr=np.hypot(kx,kz);kt_=np.degrees(np.arctan2(kx,kz));low=np.zeros_like(Rr);iy=np.abs(ry[:,None]-q[None,:,1]).argmin(0);it=np.rint((kt_+180)/360*NT).astype(int)%NT
inside=(q[:,1]>1.45)
for d_ in(-2,-1,0,1,2):
    for e_ in(-2,-1,0,1,2):np.maximum.at(low,(np.clip(iy+e_,0,len(ry)-1)[inside],((it+d_)%NT)[inside]),kr[inside]+.0045)
print('shell lifted at',(low>Rr).mean().round(3),'by mm',((low-Rr)[low>Rr].max()*1000 if (low>Rr).any() else 0));Rr=np.maximum(Rr,g1(g1(np.maximum(low,Rr),1.,axis=1,mode='wrap'),1.,axis=0))
X,Z=X0+Rr*s,Z0+Rr*c
# ---- openings
import cv2
OF=[(143.5,64.5),(141,70),(137,78.5),(133,85.5),(129,91.5),(126,95.5),(122.5,99.5),(117,104.5),(108,111),(103,116),(101,122),(102,130),(105,136),(111,143),(114.5,150),(116,159),(116,185),(240,185),(240,112),(200,103),(192.5,99.5),(189,97),(184,92.5),(180,87),(177.5,82),(174,76),(171,69),(168,63),(165,60.2),(158,60.5),(157,66),(156,76),(156.5,86),(158.5,96),(161.5,103.5),(166,109.3),(158,105),(151.5,99.5),(147.5,94),(144.5,88),(143,80),(142.7,70)]
OS=[(95.5,57),(96.5,64),(99,72),(102,79),(106,86.5),(111,93),(115.5,97),(121,100),(131,101.8),(141,104.8),(152,107.6),(159,110),(158,114),(157,120),(158.5,130),(160,138),(165,145),(169,147.5),(169.8,157),(175,167),(175,185),(30,185),(30,57)]
def sdf(poly,u,v):
    m=np.zeros((200*8,260*8),'u1');cv2.fillPoly(m,[np.rint(np.array(poly)*8*8).astype(np.int32)],1,shift=3);d=(cv2.distanceTransform(1-m,cv2.DIST_L2,5)-cv2.distanceTransform(m,cv2.DIST_L2,5))/8/539.;return cv2.remap(d,(np.asarray(u)*8).astype('f4'),(np.asarray(v)*8).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
sF=sdf(OF,C0+X*S0,Y0-Yg*S0);sS=sdf(OS,C9-Z*S9,Y9-Yg*S9);w=ss(24,58,T);S=np.where(T>0,(1-w)*sF+w*sS,np.where(T>-92,sF,.05))
S=np.where((T<=-88)&(T>=-180),np.minimum(.05,np.maximum(.0,(-88-T)/20*.05)+np.maximum(sF,-.0)*(T>-108)+.004),S)
tri=lambda c_,h_:np.maximum(0,1-np.abs(T-c_)/h_);S=np.where(T>0,S+(.0010*np.exp(-((T-50)/19)**2)+.0030*tri(58,9)+.0060*tri(80,12))*ss(80,92,Y0-Yg*S0),S)
# ---- mesh, cut along S=0
nr=len(ry);V=np.c_[X.ravel(),Yg.ravel(),Z.ravel()];Sv=S.ravel().copy();Sv[np.abs(Sv)<2e-4]=2e-4;ix=lambda i,k:i*NT+k%NT;Tr=[]
for i in range(nr-1):
    for k in range(NT):
        A,B1,C1,D1=ix(i,k),ix(i,k+1),ix(i+1,k),ix(i+1,k+1);Tr+=[[A,C1,B1],[B1,C1,D1]] if (i+k)%2 else [[A,C1,D1],[A,D1,B1]]
top=len(V);V=np.vstack([V,[x0f(ytop),ytop+.0005,z0f(ys(16.6))]]);Sv=np.r_[Sv,.05];Tr+=[[top,ix(0,k),ix(0,k+1)] for k in range(NT)];Tr=np.array(Tr)
nn=np.cross(V[Tr[:,1]]-V[Tr[:,0]],V[Tr[:,2]]-V[Tr[:,0]]);
if (nn*(V[Tr].mean(1)-[0,1.5,0])).sum()<0:Tr=Tr[:,::-1]
VL=list(V);SL=list(Sv);cut={};out=[]
def mid(a,b):
    k=(min(a,b),max(a,b))
    if k not in cut:t_=SL[a]/(SL[a]-SL[b]);cut[k]=len(VL);VL.append(VL[a]+(VL[b]-VL[a])*t_);SL.append(0.)
    return cut[k]
for tr in Tr:
    pos=[Sv[v_]>0 for v_ in tr];n=sum(pos)
    if n==3:out.append(list(tr))
    elif n==1:
        i=pos.index(True);a,b,c_=tr[i],tr[(i+1)%3],tr[(i+2)%3];out.append([a,mid(a,b),mid(a,c_)])
    elif n==2:
        i=pos.index(False);a,b,c_=tr[i],tr[(i+1)%3],tr[(i+2)%3];ab,ac=mid(a,b),mid(a,c_);out+=[[ab,b,c_],[ab,c_,ac]]
V=np.array(VL);Sv=np.array(SL);T_=np.array(out)
# loose islands out
from scipy.sparse.csgraph import connected_components as cco
ed=np.r_[T_[:,[0,1]],T_[:,[1,2]]];nc,l=cco(coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),(len(V),)*2),False);ct=np.bincount(l[T_[:,0]],minlength=nc);T_=T_[ct[l[T_[:,0]]]>200];print('pieces',np.sort(ct)[-4:],'tris',len(T_))
u,i_=np.unique(T_,return_inverse=True);V=V[u];Sv=Sv[u];T_=i_.reshape(-1,3)
e=np.r_[T_[:,[0,1]],T_[:,[1,2]],T_[:,[2,0]]];es=np.sort(e,1);_,inv,cn=np.unique(es,axis=0,return_inverse=True,return_counts=True);bd=e[cn[inv.ravel()]==1]
# the cut line runs smooth
nb={};[nb.setdefault(int(a_),[]).append(int(b_)) or nb.setdefault(int(b_),[]).append(int(a_)) for a_,b_ in bd];ids=np.array([k for k in nb if len(nb[k])==2]);n1=np.array([nb[k][0] for k in ids]);n2=np.array([nb[k][1] for k in ids]);corner=((V[n1]-V[ids])*(V[n2]-V[ids])).sum(1)/np.maximum(np.linalg.norm(V[n1]-V[ids],axis=1)*np.linalg.norm(V[n2]-V[ids],axis=1),1e-9)>-.2
for _ in range(6):V[ids]=np.where(corner[:,None],V[ids],V[ids]*.5+.25*(V[n1]+V[n2]))
rad=V-np.c_[x0f(V[:,1]),V[:,1],z0f(V[:,1])];rad[:,1]=np.maximum(0,(V[:,1]-1.56))*.9;rad/=np.maximum(np.linalg.norm(rad,axis=1,keepdims=True),1e-6);thk=.0022+.0040*ss(0,.014,Sv);Vi=V-rad*thk[:,None];n0=len(V)
FS=np.vstack([T_,T_[:,::-1]+n0,np.c_[bd[:,1],bd[:,0],bd[:,0]+n0],np.c_[bd[:,1],bd[:,0]+n0,bd[:,1]+n0]]);VS=np.vstack([V,Vi])
import fast_simplification as fs
v2,f2=fs.simplify(VS.astype('f4'),FS.astype('i4'),target_count=9000,agg=2);print('shell',len(FS),'->',len(f2))
# ---- loose strands: v(front), x px(front), z px(side), width px
ST=['106 112.5 150 2;112 106.5 149.5 7.5;119 100.8 148 10;126.5 98.6 146.5 10.5;134 101.4 143.5 10.5;141 107 139 10;149 112.6 134 7.5;157 115.6 130 3.4;162 116.6 128 .8',
 '109 115.5 154 2;115 111 153.5 8;122.5 109 151 12.5;131 110.6 147.5 13.5;140 115 143 12.5;149 119.6 137.5 9.5;157 122.4 133 5;163 123.6 130 .8',
 '54 119 128 3;59 109 133 8.5;66 98.5 138 7.6;73 90 141 5.8;80 82.5 142 4.4;87 77 142 3.6;95 75.6 142 3;102 76.4 142 2.2;109 80.5 143 .8',
 '89 107 128 3;94 98 132 8;99 92 136 7.6;104 88 138 6.6;111 80 140 5;118 76 141 4;128 73.4 141 3.6;137 73.2 139 3.4;145 75.6 134 3.2;151 80 128 2.8;155 87 121 2.4;157 95 117 2;158 103 114 1',
 '125 91 130 .8;129 88 130 2.2;134 87 129 2.4;140 86.6 127 2.4;148 88.4 122 2.2;154 93 117 1.8;157.5 101 114 .8',
 '35 116 125 .6;44 105.5 128 1.6;53 98.5 130 1.8;61 94.6 131 1.6;67 95.5 132 .8',
 '60 204 160 .8;68 210.5 164 2.4;74 214.5 168 3;81 218 172 3;88 218.6 174 2.6;93 216.8 175 1.8;97.5 211 176 .8',
 '88 192 165 2;93 201 170 5;99 209 176 7;104 214.8 181 7;111 221.5 189 5.4;118 227.6 194 4.2;126 231 195 3.4;134 231 194 2.8;141 228 191 2;146.5 221.5 188 .8',
 '110 212 194 .8;118 218.6 197 2.6;128 220.8 199 2.8;138 221.2 199 2.6;147 219.8 197 2.4;154 216.4 194 2;159 210.5 189 1.8;162 202 182 .8',
 '113 214 200 .8;119 213 203 1.6;126 212 205 1.6;133 209 205 .8']
SD=['98 188 133 3;103 191 136.5 8;108 193 138.5 10;114 193.6 140 9.8;121 193 140.4 8;128 191.6 139.8 6.2;135 190 138.4 4.6;142 188.4 136.2 3;148 187 134 1.7;153 186 132.4 .7',
 '99 186 128 2;104 189.4 131.4 4;110 191.6 134.2 4;117 192.4 135.8 3.2;125 191.8 135.6 2.2;132 190.4 134 .8',
 '112 200 158 2;118 200 160 4.6;125 198 160 4.4;132 194 157.6 3.8;139 190 154.6 3;146 187 152.4 2;153 185.5 151 .7',
 '80 165 202 2;86 172 207 5.5;92 181 213.5 5;99 187 219 4.4;107 191 222.6 3.8;115 191 223 3.4;123 188 220.6 2.8;131 183 212 .8']
VT=[];FT=[];NS=8;ph=np.linspace(0,2*np.pi,NS+1)[:-1]
# locks that lie on the form along the painted edge of her fringe, from the brow back over the ear: v(side), z px(side), width px
SH=['78 100 .3;83 104.5 1.6;88 109 3.4;94 115 5;99.5 123 5.6;102.5 133 5.4;105.5 144 4.6;108 155 3;110 165 .8','96 118 1;101.5 126 3;105.5 136 3.6;109 147 3;113 157 2;117.5 166 .8']
def onform(v_,u_):
    y=float(ys(v_));i=int(np.abs(ry-y).argmin());z=-(u_-C9)/S9;hf=th>=0;zz=(Z0[i]+Rr[i]*c[i])[hf];xx=(X0[i]+Rr[i]*s[i])[hf];o=np.argsort(zz);return float(np.interp(z,zz[o],xx[o]))+.0012
SH=[';'.join('%g %g %g %g'%(q_[0],C0+onform(q_[0],q_[1])*S0,q_[1],q_[2]) for q_ in P(sx)) for sx in SH]
from scipy.interpolate import LinearNDInterpolator as LN
fq=D['rest'][D['part']==7];fk=(fq[:,0]>.022)&(fq[:,2]>-.02);xsf=LN(np.c_[fq[fk,2],fq[fk,1]],fq[fk,0])
def oncheek(sx):
    q=P(sx);y=ys(q[:,0]);z=-(q[:,2]-C9)/S9;xx=xsf(z,y);last=np.nan;o=[]
    for i in range(len(q)):
        v_=float(xx[i]);jaw=y[i]<np.interp(z[i],[-.02,0,.03,.065],[1.440,1.428,1.405,1.3915])+.004
        if np.isfinite(v_) and not jaw:last=v_+.0032
        elif np.isfinite(last):last=max(last-.0016,.040)
        o.append(last)
    o=np.array(o);g=np.isfinite(o);o=np.interp(np.arange(len(o)),np.flatnonzero(g),o[g]);o=np.convolve(np.pad(o,1,'edge'),np.ones(3)/3,'valid');return ';'.join('%g %g %g %g'%(q[i,0],C0+o[i]*S0,q[i,2],q[i,3]) for i in range(len(q)))
SD[0],SD[1]=oncheek(SD[0]),oncheek(SD[1]);print('lock x mm',[round((float(q_.split()[1])-C0)/S0*1000,1) for q_ in SD[0].split(';')])
for kind,LS in(('f',ST),('s',SD),('h',SH)):
    for sx in LS:
        q=P(sx);y=yf(q[:,0]) if kind=='f' else ys(q[:,0]);c3=np.c_[(q[:,1]-C0)/S0,y,-(q[:,2]-C9)/S9];d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c3,axis=0),axis=1))];from scipy.interpolate import CubicSpline as CS;m=max(10,int(d[-1]/.0075));tt=np.linspace(0,d[-1],m);cc=np.c_[[CS(d,c3[:,k])(tt) for k in range(3)]].T;wd=np.maximum(PC(d,q[:,3])(tt),.5)/S0/2
        tg=np.gradient(cc,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);ot=cc-np.array([0,1.47,0]);ot[:,1]=0;ot/=np.linalg.norm(ot,axis=1,keepdims=True)
        if kind in'sh' and q[0,2]<190:ot=np.tile([1.,0,0],(m,1))
        bi=np.cross(tg,ot);bi/=np.linalg.norm(bi,axis=1,keepdims=True);nm=np.cross(bi,tg);o=sum(map(len,VT));VT.append(np.vstack([cc[i]+np.outer(np.cos(ph),bi[i])*wd[i]+np.outer(np.sin(ph),nm[i])*np.minimum(wd[i]*.75,.0036 if kind=='f' else .0020) for i in range(m)]));f=[]
        for i in range(m-1):
            for k in range(NS):a_,b_,c_,d_=i*NS+k,i*NS+(k+1)%NS,(i+1)*NS+k,(i+1)*NS+(k+1)%NS;f+=[[a_,c_,b_],[b_,c_,d_]]
        f+=[[(m-1)*NS,(m-1)*NS+k,(m-1)*NS+k+1] for k in range(1,NS-1)];f=np.array(f);vv=VT[-1];nn=np.cross(vv[f[:,1]]-vv[f[:,0]],vv[f[:,2]]-vv[f[:,0]]);mc=cc[np.minimum(f.min(1)//NS,m-1)]
        if (nn*(vv[f].mean(1)-mc)).sum()<0:f=f[:,::-1]
        FT.append(f+o)
VT=np.vstack(VT);FT=np.vstack(FT);print('strands',len(FT))
def add(key,v,f_,col,part):
    y=v[:,1];hb=np.where((v[:,0]<-.03)&(v[:,2]>-.01),ss(1.345,1.43,y),1.);w_=np.zeros((len(v),W.shape[1]));w_[:,J('Head')]=hb;w_[:,J('Spine2')]=1-hb;o=len(D['Q']);D['Q']=np.vstack([D['Q'],v]);D['rest']=np.vstack([D['rest'],v]);D['W']=np.vstack([D['W'],w_]);D['COL']=np.vstack([D['COL'],np.tile(np.array(col,float),(len(v),1))]);D['part']=np.r_[D['part'],np.full(len(v),part,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(v))]
    for k_ in('floor','sat','braid'):D[k_]=np.r_[D[k_],np.zeros(len(v),bool)]
    F[key]=f_+o
R1=D['rest'];lm1=D['COL']@np.array([.299,.587,.114]);rb1=D['COL'][:,0]-D['COL'][:,2];zz1=(D['part']==1)&(R1[:,1]>1.10)&(R1[:,1]<1.33);th1=np.degrees(np.arctan2(R1[:,0],R1[:,2]+.01));rr1=np.hypot(R1[:,0],R1[:,2]+.01);vi1=zz1&(rb1<22)&(lm1<185);from scipy.spatial import cKDTree as KT;kt1=KT(np.c_[th1[vi1]/9,R1[vi1,1]/.02]);cr1=zz1&~vi1&(rr1>.05);dq,iq=kt1.query(np.c_[th1[cr1]/9,R1[cr1,1]/.02],k=6,distance_upper_bound=1.6);okq=np.isfinite(dq);rv=np.r_[rr1[vi1],0.];Rc=np.where(okq,rv[np.minimum(iq,len(rv)-1)],0).max(1);gap=ss(.05,-.02,R1[cr1,2])*.026+.012;tar=np.where((Rc>0)&(rr1[cr1]<Rc-.003),np.minimum(rr1[cr1],Rc-gap),rr1[cr1]);tp=ss(1.105,1.145,R1[cr1,1])*ss(1.33,1.29,R1[cr1,1]);kk=1+(tar/np.maximum(rr1[cr1],1e-6)-1)*tp;ii=np.flatnonzero(cr1)
for A_ in('rest','Q'):
    P_=D[A_];P_[ii,0]*=kk;P_[ii,2]=(P_[ii,2]+.01)*kk-.01
print('under the cape drawn in',int((kk<.98).sum()),'of',len(ii),'mean mm',(1000*(rr1[cr1]*(1-kk))[kk<.98].mean()).round(1))
FS_=np.asarray(F['sleeve']);ks=(D['rest'][FS_][:,:,1]<1.215).any(1);F['sleeve']=FS_[ks];print('sleeve top off',(~ks).sum());q_=D['rest'];r_=np.hypot(q_[:,0],q_[:,2]);lm_=D['COL']@np.array([.299,.587,.114]);rb_=D['COL'][:,0]-D['COL'][:,2];cp=(D['part']==1)&(q_[:,1]>1.075)&(q_[:,1]<1.335)&(r_>.085)&(np.abs(q_[:,0])>.03)&(q_[:,1]>1.075+.0*r_)
wc=D['W'][:,J('cloth_cape')];isc=cp&((wc>.12)|(rb_<22)|(q_[:,1]>1.20))
for sd_,nm_ in((1,'LeftArm'),(-1,'RightArm')):
    m_=isc&(q_[:,0]*sd_>.03);x_=q_[m_,0]*sd_;ang=np.degrees(np.arctan2(x_,np.abs(q_[m_,2]+.01)));yy_=q_[m_,1];bk_=ss(.02,-.03,q_[m_,2]);fa=(ss(24,52,ang)*(1-bk_)+ss(28,56,ang)*bk_)*(.55*ss(1.315,1.25,yy_)+.40*ss(1.255,1.16,yy_));w0=D['W'][m_].copy();w0[:,J(nm_)]=0;w0/=np.maximum(w0.sum(1,keepdims=True),1e-6);w0*=(1-fa)[:,None];w0[:,J(nm_)]=fa;D['W'][m_]=w0;print('cape with',nm_,m_.sum(),fa.mean().round(2))
# the cheek's line is free on both sides: what of the braid and the hair behind lay over it goes back behind the jaw
cy_=(Y0-np.array([100,112,121,130,140,145.5,147.6]))/S0;cx_=np.array([.0640,.0628,.0592,.0498,.0330,.0152,.0]);bq=D['rest'];bp=np.isin(D['part'],(9,12))&(bq[:,1]>1.392)&(bq[:,1]<1.475);lim=np.interp(bq[:,1],cy_[::-1],cx_[::-1])+.0035;zb=np.interp(bq[:,1],[1.392,1.41,1.43,1.45,1.475],[.030,.018,.004,-.006,-.012]);inn=ss(.0,.010,lim-np.abs(bq[:,0]))*bp*ss(1.390,1.402,bq[:,1]);zt=np.where(bq[:,2]>zb,zb+.10*(bq[:,2]-zb),bq[:,2]);dz=(zt-bq[:,2])*inn
for A_ in('rest','Q'):D[A_][:,2]+=dz
print('braid root behind the cheek',int((dz<-.002).sum()),'most mm',(1000*dz.min()).round(1))
F['hair']=F['hair'][:0];add('shell',v2,f2,[214,202,206],13);add('strand',VT,FT,[231,219,221],11);pickle.dump(D,open('e-rig.pkl','wb'))
pickle.dump(dict(Rr=Rr,th=th,ry=ry,L=L,R=R,B=B,x0=(np.array([yf(40),yf(28),yf(20),ytop]),np.array([0,-.004,-.006,-.0150])),z0=(np.array([ys(30),ys(22),ys(16.6)]),np.array([.012,.006,.0]))),open('e-shell.pkl','wb'))
