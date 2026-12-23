# bagcut_e.py : Elena's bag, with its bottle, scroll and the strap's lower end, comes off the skirt it had been one skin with (2026-12-23): when it swung in a run the
# skin between the two drew out in brown thorns. It is a part of its own now (24, held by cloth_bag alone: trinketw.py), and the skirt goes on behind it.
# Once per mesh, after skirtpaint_e.py. In and out: e-mesh.pkl, e-tex-body.png
import pickle,numpy as np,cv2
from scipy.interpolate import PchipInterpolator as Pch
from wrapmap import *
from unroll import unroll
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];T=cv2.imread('e-tex-body.png');W=T.shape[0]
if S.get('bagcut'):raise SystemExit('done before')
P,I=S['P'],S['i'];pt=np.rint(S['part']).astype(int);C=np.array([.003,0,-.005]);Y0,Y1=.70,1.06;_,Z=unroll(S,T,Y0,Y1,.55);H,WW=Z.shape
def ring(a):q=np.median(Z[:,int(a/360*WW)-3:int(a/360*WW)+4],1);q=cv2.GaussianBlur(cv2.medianBlur(q.astype('f4').reshape(-1,1),5),(1,21),0)[:,0];return lambda y:np.interp(-y,-(Y1-(np.arange(H)+.5)/H*(Y1-Y0)),q)
ga,gb=ring(46.5),ring(84.);gu=ring(40.);left=lambda y:np.where(y>.93,np.minimum(ga(y),gu(y)+.004),ga(y));base=lambda a,y:left(y)+(gb(y)-left(y))*np.clip((a-46)/(83-46),0,1)
a=np.degrees(np.arctan2(P[:,0]-C[0],P[:,2]-C[2]))%360;r=np.hypot(P[:,0]-C[0],P[:,2]-C[2]);y=P[:,1];h=r-base(a,y);zone=(a>41)&(a<86)&(y>.772)&(y<1.012)&(pt==1);F=zone[I].all(1);B=F&(h[I].max(1)>.0145)&(y[I].max(1)<1.011)
# the skin that had joined them, still in the skirt's colour, goes
uc=np.clip((S['uv'][I].mean(1)*W).astype(int),0,W-1);cm=np.median(np.stack([T[np.clip(uc[:,1]+i,0,W-1),np.clip(uc[:,0]+j,0,W-1)] for i in(-1,0,1) for j in(-1,0,1)]),0).astype(float);pale=(cm.mean(1)>158)&(cm[:,2]-cm[:,0]<52);ar_=a[I];wide_=(np.ptp(ar_,1)<180)&(ar_.min(1)>43.5)&(ar_.max(1)<84.6)&(y[I].min(1)>.780)&(y[I].max(1)<1.004);scrap=~B&(pt[I]==1).all(1)&wide_&(h[I].max(1)<.0165)&~((cm[:,2]-cm[:,0]>44)&(cm.mean(1)<172)&(ar_.max(1)<56));print('old skirt behind the bag out',scrap.sum());drop=scrap|B&(a[I].mean(1)>79.5)&(y[I].mean(1)>.955)|B&pale&((h[I].mean(1)<.017)|(a[I].mean(1)<52.5)&(y[I].mean(1)>.90));print('skin between them',drop.sum());B&=~drop;I=I[~drop];B=B[~drop]
print('bag faces',B.sum(),'lowest',y[I[B]].min().round(3),'angles',a[I[B]].min().round(1),a[I[B]].max().round(1))
pale=pale[~drop];cc_a=a[I].mean(1);cc_y=y[I].mean(1);LEA,PAR,GLA=[tuple(q) for q in((74,86,122),(120,152,184),(118,122,128))]
kind=np.where(cc_y<.903,0,np.where(cc_a>70.5,1,2));back_=B&pale&~((kind==1)&(h[I].mean(1)>.030)&(y[I].max(1)>.93)&(cc_a<78));qn=S['P'][I];qn=np.cross(qn[:,1]-qn[:,0],qn[:,2]-qn[:,0]);qn/=np.linalg.norm(qn,axis=1,keepdims=True)+1e-12;tr=np.radians(cc_a);back_&=(qn[:,0]*np.sin(tr)+qn[:,2]*np.cos(tr))<.12   # only what looks inward
vs=np.unique(I[B]);mp=np.full(len(P),-1);mp[vs]=len(P)+np.arange(len(vs));keys=('P','N','rest','W','uv','clean','syn','part','capeout')
for q in keys:S[q]=np.concatenate([S[q],S[q][vs]])
S['part'][len(P):]=24;I=I.copy();I[B]=mp[I[B]];FLAT=[]
fv=I[back_];o_=len(S['P'])
for q in keys:S[q]=np.concatenate([S[q],S[q][fv.ravel()]])
I[back_]=o_+np.arange(fv.size).reshape(-1,3);BK=(o_,np.repeat(kind[back_],3))
left_=np.unique(I[F0]) if (F0:=(~B)&(np.rint(S['part'][I[:,0]])==1)&(y[np.minimum(I,len(y)-1)].max(1)<.93)&(y[np.minimum(I,len(y)-1)].min(1)>.765)&(a[np.minimum(I,len(y)-1)].min(1)>42)&(a[np.minimum(I,len(y)-1)].max(1)<86)).any() else np.zeros(0,int)
hv=h[left_];go=np.clip(hv+.0012,0,None)*(hv>.0);d3=np.c_[np.sin(np.radians(a[left_])),np.zeros(len(left_)),np.cos(np.radians(a[left_]))]*go[:,None];S['P'][left_]-=d3;S['rest'][left_]-=d3;print('laid flat',(go>.001).sum(),'most %.1f mm'%(go.max()*1000 if len(go) else 0))
# ---- the skirt behind it
na,ny=17,15;aa=np.linspace(34.,85.5,na);yy=np.linspace(1.012,.768,ny);A,Y=np.meshgrid(aa,yy);ge=ring(37.5);R=base(A,Y)-.0025*np.clip((82-A)/12,.15,1);R=np.where(A<45,np.minimum(R,(ge(Y)-.005)*(1-np.clip((A-38)/7,0,1))+R*np.clip((A-38)/7,0,1)),R);p=np.stack([C[0]+np.sin(np.radians(A))*R,Y,C[2]+np.cos(np.radians(A))*R],-1).reshape(-1,3)
f=[]
for i in range(ny-1):
    for k in range(na-1):u,v,w,x=i*na+k,i*na+k+1,(i+1)*na+k,(i+1)*na+k+1;f+=[[u,w,v],[v,w,x]]
f=np.array(f);n=np.stack([np.sin(np.radians(A)),np.full_like(A,.2),np.cos(np.radians(A))],-1).reshape(-1,3);n/=np.linalg.norm(n,axis=1,keepdims=True)
# its paint: what the other side of her hip shows, turned round, hem on hem
U=cv2.imread('e-unrolled.png').astype('f4');UY0,UY1=.28,1.05;HU,WU=U.shape[:2];H1=Pch([44,80,90,105,120,132,144],[.895,.893,.890,.882,.868,.8655,.868]);use=cv2.dilate((texmap(dict(S,i=I),W)[0]>=0).astype('u1'),np.ones((5,5),'u1'));
for u_,v_ in np.unique(np.rint(S['uv'][np.unique(I)]*W).astype(int),axis=0):use[max(v_-4,0):v_+5,max(u_-4,0):u_+5]=1
J=cv2.integral(use).astype(np.int64)
for tw,th in((96,190),(90,170),(84,150),(76,136),(66,118),(56,100)):
    w_,h_=tw+8,th+8;s_=J[h_:,w_:]-J[:-h_,w_:]-J[h_:,:-w_]+J[:-h_,:-w_];q=np.argwhere(s_==0)
    if len(q):break
else:raise SystemExit('no room')
ty,tx=q[0];X_,Y_=np.meshgrid((np.arange(w_)-4)/tw,(np.arange(h_)-4)/th);g=34.+51.5*X_;hh=1.012-.244*Y_;g2=171-g;h2=hh+H1(np.clip(g2,44,144))-H1(np.clip(g,44,144));col=cv2.remap(U,(g2/360*WU-.5).astype('f4'),((UY1-h2)/(UY1-UY0)*HU-.5).astype('f4'),cv2.INTER_LINEAR);own_=cv2.remap(U,(g/360*WU-.5).astype('f4'),((UY1-hh)/(UY1-UY0)*HU-.5).astype('f4'),cv2.INTER_LINEAR);s3=lambda u,v,x:(lambda t:t*t*(3-2*t))(np.clip((x-u)/(v-u),0,1));k3=np.maximum(s3(77.,81.5,g),s3(.985,.998,hh))[...,None];col=col*(1-k3)+own_*k3;T=T.astype('f4');T[ty:ty+h_,tx:tx+w_]=col;print('patch',tw,th,'at',tx,ty)
# ... and what is left of the skirt round it gets the same clean cloth
fid,bar,inn,_c=texmap(dict(S,i=I),W);yf=S['P'][I][:,:,1];af=np.degrees(np.arctan2(S['P'][I][:,:,0]-C[0],S['P'][I][:,:,2]-C[2]))%360;rest_=(np.rint(S['part'][I[:,0]])==1)&~B&(af.min(1)>42.5)&(af.max(1)<87)&(yf.min(1)>.762)&(yf.max(1)<.93);sl=(fid>=0)&rest_[np.maximum(fid,0)];q=places(dict(S,i=I),fid,bar)[sl];g=np.degrees(np.arctan2(q[:,0]-C[0],q[:,2]-C[2]))%360;hh=q[:,1];g2=171-g;h2=hh+H1(np.clip(g2,44,144))-H1(np.clip(g,44,144));n1=len(g);k_=-(-n1//512)*512;pd=lambda v:np.pad(v,(0,k_-n1),mode='edge').astype('f4').reshape(-1,512);cc_=cv2.remap(U,pd(g2/360*WU-.5),pd((UY1-h2)/(UY1-UY0)*HU-.5),cv2.INTER_LINEAR).reshape(-1,3)[:n1];ink_=(T[sl].mean(1)<178)|(hh<.80);ed=np.clip(np.minimum(g-42.5,87-g)/2.,0,1)*np.clip((hh-.762)/.01,0,1);ww=(ed*(1.))[:,None];T[sl]=T[sl]*(1-ww)+cc_*ww;print('skirt round the bag',n1)
# three plain colours for its back
s_=J[14:,42:]-J[:-14,42:]-J[14:,:-42]+J[:-14,:-42];q_=[k for k in np.argwhere(s_==0) if not(ty-14<k[0]<ty+h_ and tx-42<k[1]<tx+w_)][0]
for i_,c_ in enumerate((LEA,PAR,GLA)):T[q_[0]:q_[0]+14,q_[1]+14*i_:q_[1]+14*i_+14]=c_
S['uv'][BK[0]:BK[0]+len(BK[1])]=np.c_[(q_[1]+7+14*BK[1])/W,np.full(len(BK[1]),(q_[0]+7)/W)];print('back of the bag',back_.sum(),'faces')
m=len(p);wt=np.zeros((m,S['W'].shape[1]));wt[:,list(pickle.load(open('e-rig.pkl','rb'))['name']).index('Hips')]=1;o=len(S['P']);e=p[f];gg=np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]);f=np.where(((gg*n[f].mean(1)).sum(1)<0)[:,None],f[:,::-1],f)
v=dict(P=p,rest=p,N=n,W=wt,uv=np.c_[(tx+4+(A.ravel()-34.)/51.5*tw)/W,(ty+4+(1.012-Y.ravel())/.244*th)/W],clean=np.zeros(m),syn=np.repeat(np.median(S['syn'],0)[None],m,0),part=np.full(m,1.),capeout=np.zeros(m,bool))
for q in keys:S[q]=np.concatenate([S[q],v[q]]).astype(S[q].dtype)
# walking, the front of a shin came through the lowest tier for a thirtieth of a second: under the cloth it is 10 mm slimmer in front
ss_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));lg=np.rint(S['part'])==19;yl=S['P'][:,1];sl_=lg*ss_(.315,.350,yl)*ss_(.54,.47,yl)*np.clip(S["N"][:,2],0,1)*.010;S['P'][:,2]-=sl_;S['rest'][:,2]-=sl_;print('shins slimmer under the cloth',(sl_>.001).sum())
I=np.vstack([I,f+o]).astype('i4')
# a plain leather back for the bag: without it its inner edge stood in spikes when it swung out in a run
ry=np.array([.8985,.870,.835,.808,.7985]);bv=np.unique(I[np.rint(S['part'][I[:,0]])==24]);bp_=S['P'][bv];ba_=np.degrees(np.arctan2(bp_[:,0]-C[0],bp_[:,2]-C[2]))%360;br_=np.hypot(bp_[:,0]-C[0],bp_[:,2]-C[2]);sp_=[]
for q in ry:m=(np.abs(bp_[:,1]-q)<.014)&(br_>base(ba_,bp_[:,1])+.022);sp_.append((np.percentile(ba_[m],4)+1.6,np.percentile(ba_[m],96)-1.6))
sp_[-1]=(sp_[-1][0]+2.5,sp_[-1][1]-2.5);print('bag from..to by height',[tuple(round(float(v),1) for v in q) for q in sp_]);t_=np.array([0,.08,.36,.64,.92,1.]);A2=np.array([lo+(hi-lo)*t_ for lo,hi in sp_]);Y2=np.repeat(ry[:,None],6,1);dr=np.array([.012,.008,.006,.006,.008,.012]);dy_=np.array([.002,0,0,.002,.006]);R2=base(A2,Y2)+dr[None]+dy_[:,None];pb=np.stack([C[0]+np.sin(np.radians(A2))*R2,Y2,C[2]+np.cos(np.radians(A2))*R2],-1).reshape(-1,3);fb=[]
for i in range(4):
    for k in range(5):q=i*6+k;fb+=[[q,q+1,q+6],[q+1,q+7,q+6]]
fb=np.array(fb);nb=-np.stack([np.sin(np.radians(A2)),0*A2,np.cos(np.radians(A2))],-1).reshape(-1,3);e=pb[fb];gg=np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]);fb=np.where(((gg*nb[fb].mean(1)).sum(1)<0)[:,None],fb[:,::-1],fb);o=len(S['P']);m=len(pb)
v=dict(P=pb,rest=pb,N=nb,W=np.repeat(wt[:1],m,0),uv=np.repeat([[(q_[1]+7)/W,(q_[0]+7)/W]],m,0),clean=np.zeros(m),syn=np.repeat(np.median(S['syn'],0)[None],m,0),part=np.full(m,24.),capeout=np.zeros(m,bool))
for q in keys:S[q]=np.concatenate([S[q],v[q]]).astype(S[q].dtype)
I=np.vstack([I,fb+o]).astype('i4');u,ix=np.unique(I,return_inverse=True)
for q in keys:S[q]=S[q][u]
S['i']=ix.reshape(-1,3).astype('i4');S['bagcut']=1;pickle.dump(M,open('e-mesh.pkl','wb'));cv2.imwrite('e-tex-body.png',T.clip(0,255).astype('u1'));print('body now',len(u),len(S['i']))
