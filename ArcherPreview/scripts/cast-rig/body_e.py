# body_e.py : skirt sides without the bulge the sleeves had left, sleeves as clean cloth to the painting's measures
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
import pickle
from scipy.interpolate import RBFInterpolator as RBF
from scipy.spatial import cKDTree
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
D=pickle.load(open('e-rig.pkl','rb'));Q,W,F=D['Q'],D['W'],D['F'];name=D['name'];J=lambda n:name.index(n);rest=D['rest']
S0,C0,Y0=539.4,156.4,898.3;S9,C9,Y9=539.0,152.4,903.1
# ---- sides of peplum and skirt
b=np.unique(F['body']);q=Q[b];th=np.degrees(np.arctan2(q[:,0],q[:,2]-.0));r=np.hypot(q[:,0],q[:,2]);y=q[:,1];sat=D['sat'][b];brown=(D['COL'][b][:,0]-D['COL'][b][:,2]>42)&(D['COL'][b].max(1)<180)&(q[:,0]>.03);cl=D['clean'][b]>.02;HEM=.893
ok=(y>.74)&(y<1.047)&~sat&~brown&~D['braid'][b]&~D['floor'][b];side=(np.abs(th)>48)&(np.abs(th)<128)&(np.abs(q[:,0])>.07);moved=np.zeros(len(b),bool);tgt=r.copy()
for lo,hi in((HEM,1.047),(.74,HEM)):
    k=ok&(y>=lo)&(y<hi);g=k&~cl&~(side&(np.abs(th)>62)&(np.abs(th)<118));g&=r>.06
    # outer layer only
    kt=cKDTree(np.c_[th/8,y/.03]);idx=np.flatnonzero(g);med=np.array([np.quantile(r[idx][cKDTree(np.c_[th[idx]/8,y[idx]/.03]).query_ball_point([th[i]/8,y[i]/.03],1.)],.5) for i in idx]);idx=idx[np.abs(r[idx]-med)<.012]
    X=np.vstack([np.c_[(th[idx]+d_)/30,y[idx]/.05] for d_ in(-360,0,360)]);R=np.tile(r[idx],3);kk=np.abs(X[:,0])<7.5;f=RBF(X[kk],R[kk],smoothing=.02,neighbors=60);t=k&(cl|(side&(np.abs(th)>60)&(np.abs(th)<120)));tgt[t]=f(np.c_[th[t]/30,y[t]/.05]);moved|=t;print('band',lo,'good',len(idx),'set',t.sum(),'move mm',np.quantile((tgt-r)[t]*1000,[.05,.5,.95]).round(1))
# soft at the border of the region
w=moved.astype(float);nq=q.copy();fr=tgt/np.maximum(r,1e-6);nq[:,0]*=fr;nq[:,2]*=fr;Q[b]=np.where(moved[:,None],nq,q);rest[b]=Q[b]
# ---- sleeves
hand_ix=[i for i,n in enumerate(name) if 'Hand' in n or n in('Bone_035','Bone_034','Bone_031','Bone_030')];hw=W[:,hand_ix].sum(1);FA=F['arm'];keep=(hw[FA]>.25).all(1)&(Q[FA][:,:,1]<.905).all(1);print('arm faces',len(FA),'hand faces kept',keep.sum())
hd=np.unique(FA[keep]);print('hand y',Q[hd][:,1].min().round(3),Q[hd][:,1].max().round(3))
V=[];FF=[];LV=[];LF=[];WV=[];LW=[];NS=26;ph=np.linspace(0,2*np.pi,NS+1)[:-1]
fx=lambda u:(np.array(u,float)-C0)/S0;fy=lambda v:(Y0-np.array(v,float))/S0;fz=lambda u:-(np.array(u,float)-C9)/S9
#            v, outer u, inner u, side front u, side back u, slope (px, inner lower than outer)
ROWS={-1:[(258,72,95,146,174,0),(276,64.5,94,140,180,0),(300,57,95.5,136,183,0),(330,49.5,93.5,135.5,187,1),(360,40,90,135,191,3),(390,28.5,83,134.5,197,7),(415,20.5,74.5,133,202,12),(437.5,17,63,131.5,206,18)],
       1:[(258,238,214,146,174,0),(276,243.5,214,140,180,0),(300,250,213,136,183,0),(330,256.5,215.5,135.5,187,1),(360,264,219,135,191,3),(390,272.5,226,134.5,197,7),(415,279.5,234,133,202,12),(437.5,284,242,131.5,206,16)]}
for sg in(-1,1):
    s='Right' if sg<0 else 'Left';rows=[]
    for v,uo,ui,zf,zb,sl in ROWS[sg]:
        xo,xi=fx(uo),fx(ui);cx,hx=(xo+xi)/2,abs(xo-xi)/2;za,zb_=fz(zf),fz(zb);cz,hz=(za+zb_)/2,abs(za-zb_)/2
        c,s_=np.cos(ph),np.sin(ph);sq=lambda t:np.sign(t)*np.abs(t)**.88;x=cx+sg*hx*sq(c);z=cz+hz*sq(s_);yy=fy(v)+c*sl/2/S0;rows.append(np.c_[x,yy,z])
    n=len(rows);last=rows[-1];cen=last.mean(0)
    # rim and lining
    rim=cen+(last-cen)*[.955,1,.955]+[0,.0025,0];up=[];
    mids=np.array([a.mean(0) for a in rows]);hxs=np.array([np.abs(a[:,0]-a[:,0].mean()).max() for a in rows]);hzs=np.array([np.abs(a[:,2]-a[:,2].mean()).max() for a in rows]);o_=np.argsort(mids[:,1])
    for k_,t in((.90,.030),(.84,.075)):
        yy=cen[1]+t;I=lambda a:np.interp(yy,mids[o_,1],a[o_]);up.append(np.c_[I(mids[:,0])+(last[:,0]-cen[0])/hxs[-1]*I(hxs)*k_,last[:,1]+t,I(mids[:,2])+(last[:,2]-cen[2])/hzs[-1]*I(hzs)*k_])
    vo=np.vstack(rows+[rim]);o=sum(len(a) for a in V)
    def quads(nr,o,flip):
        f=[]
        for i in range(nr-1):
            for k in range(NS):
                a,b_,c_,d_=i*NS+k,i*NS+(k+1)%NS,(i+1)*NS+k,(i+1)*NS+(k+1)%NS;f+=[[a,c_,b_],[b_,c_,d_]] if not flip else [[a,b_,c_],[b_,d_,c_]]
        return np.array(f)+o
    fo_=quads(n+1,o,False);nn=np.cross(vo[fo_[0,1]-o]-vo[fo_[0,0]-o],vo[fo_[0,2]-o]-vo[fo_[0,0]-o]);out=vo[fo_[0]-o].mean(0)-rows[0].mean(0)
    if nn@out<0:fo_=fo_[:,::-1]
    V.append(vo);FF.append(fo_);li=np.vstack([rim]+up+[np.tile(up[-1].mean(0),(NS,1))]);ol=sum(len(a) for a in LV);fl=quads(4,ol,False);nn=np.cross(li[fl[0,1]-ol]-li[fl[0,0]-ol],li[fl[0,2]-ol]-li[fl[0,0]-ol]);fl=fl if nn@(cen-li[fl[0]-ol].mean(0))>0 else fl[:,::-1];LV.append(li);LF.append(fl)
    for vv,st in((vo,WV),(li,LW)):
        w_=np.zeros((len(vv),W.shape[1]));fo=ss(1.083+.055,1.083-.055,vv[:,1]);tp=ss(1.165,1.215,vv[:,1])*.0;w_[:,J(s+'Arm')]=1-fo;w_[:,J(s+'ForeArm')]=fo;st.append(w_)
def add(key,v,f,w,col,part):
    o=len(D['Q']);D['Q']=np.vstack([D['Q'],v]);D['rest']=np.vstack([D['rest'],v]);D['W']=np.vstack([D['W'],w]);D['COL']=np.vstack([D['COL'],np.tile(np.array(col,float),(len(v),1))]);D['part']=np.r_[D['part'],np.full(len(v),part,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(v))]
    for k_ in('floor','sat','braid'):D[k_]=np.r_[D[k_],np.zeros(len(v),bool)]
    F[key]=f+o
add('sleeve',np.vstack(V),np.vstack(FF),np.vstack(WV),[232,212,199],2);add('lining',np.vstack(LV),np.vstack(LF),np.vstack(LW),[176,150,140],8)
# HANDS=old keeps the generated hands (user 2026-12-23: they may come back after the review)
import os
if os.environ.get('HANDS','new')=='old':F['hand']=FA[keep]
else:
    import hand as HND
    hV,hF=HND.both(1150);hq=HND.local(hV*np.where(hV[:,:1]<0,[-1,1,1],[1,1,1]));hW=np.zeros((len(hV),W.shape[1]));fo_=ss(6,-24,hq[:,1])
    for sg_,s_ in((1,'Left'),(-1,'Right')):m_=hV[:,0]*sg_>0;hW[m_,J(s_+'Hand')]=(1-fo_)[m_];hW[m_,J(s_+'ForeArm')]=fo_[m_]
    add('hand',hV,hF,hW,[244,208,196],10)
F['arm']=FA[:0]
# the scroll a little further into the bag, as painted
k=D['sat'].copy();qq=D['Q'];sc=k&(qq[:,1]>.905)&(qq[:,0]>.150)&(D['COL'].min(1)>120);D['Q'][sc,0]+=.0075;D['rest'][sc,0]+=.0075;print('scroll',sc.sum())
pickle.dump(D,open('e-rig.pkl','wb'));print({a:len(f) for a,f in F.items()})
AF=np.vstack([f for a,f in F.items() if len(f)]);pal=dict(sleeve=[170,200,150],lining=[90,60,60],hand=[240,190,170]);C=np.tile([220.,205,180],(len(D['Q']),1))
for a,c_ in pal.items():C[np.unique(F[a])]=c_
C[D['sat']]=[170,120,90]
cv2.imwrite('/tmp/o.jpg',np.hstack([plot(D['Q'],AF,C,v_,R=.36,c=(0,.95,0),S=620) for v_ in(0,45,-90)]))
