# the coats put together
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle,time
from scipy.spatial import cKDTree
from placing import place
who=sys.argv[1];S=pickle.load(open(who+'-mesh.pkl','rb'));X=pickle.load(open(who+'-tx.pkl','rb'));V=pickle.load(open(who+'-views.pkl','rb'));D=pickle.load(open(who+'-rig.pkl','rb'));S0=2048;t0=time.time();names=list(D['F'])
import os;NEAR=float(os.environ.get('NEAR','1'));SIL=(.5,1.5);W45=.02
for _s in X:
    for _k,_a in X[_s].items():
        if isinstance(_a,np.ndarray) and _a.dtype==np.float64:X[_s][_k]=_a.astype('f4')
import resource
def mem(t):print('mem',t,resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024,open('/proc/self/statm').read().split()[1],flush=True)
SRB={'head':.8,'body':1.5}
def look(vw,p,n,im,mirror=False,base=None,face=None,ns=None,med=None,rej=1):
    q=p*[-1,1,1] if mirror else p;m=n*[-1,1,1] if mirror else n;ms=None if ns is None else(ns*[-1,1,1] if mirror else ns)
    x,y,z,dd_=place(vw,q);K=2;sm=lambda a,mo=cv2.INTER_LINEAR:sample(a,x*K,y*K,mo)
    f=sm(vw['fl']);f=f*(1-HF[:,None]) if HF is not None and len(HF)==len(f) else f;c=sample(im,(x+f[:,0])*4,(y+f[:,1])*4);nz=(m*dd_).sum(1);bz=sm(vw['big'],cv2.INTER_NEAREST)[:,0];zz=sm(vw['z'],cv2.INTER_NEAREST)[:,0]
    nzs=nz if ms is None else (ms*dd_).sum(1);t=(ss(.22,.55,nz) if ms is None else ss(.02,.12,nz))*(z>zz-.007)*(1-ss(.008,.02,bz-z)*(.999 if base is None else .999*rej*ss(35,80,np.abs(sample(med,(x+f[:,0])*4,(y+f[:,1])*4)-base).sum(1))));fr=sm(vw['far'],cv2.INTER_NEAREST)[:,0];t=t*(1-ss(.035,.05,fr-z)*(1-face if face is not None else NEAR));e=sm(vw['sil'])[:,0];t=t*(ss(*(SIL if ms is not None else (1.6,3.6)),e)*(sample(vw['paper'],(x+f[:,0])*4,(y+f[:,1])*4,cv2.INTER_LINEAR)[:,0]<.2) if np.any(rej) or ms is None else 1.)
    if mirror:t=t*(np.abs(z-zz)<.012)
    if base is not None:t=t*(1-rej*sm(vw['near'])[:,0]*ss(45,90,np.abs(sample(med,(x+f[:,0])*4,(y+f[:,1])*4)-base).sum(1)))
    return c,t,(nz if ms is None else nzs)
# ---- the sheet's colours for the first coat's: a small table learnt where both are known
tabs={};GB=20
def lut_fit(a,b,w):
    q=np.clip(a/255*(GB-1),0,GB-1);i=np.rint(q).astype(int);k=i[:,0]*GB*GB+i[:,1]*GB+i[:,2];n=GB**3;W=np.bincount(k,w,n).reshape(GB,GB,GB);D3=np.stack([np.bincount(k,w*(b-a)[:,c],n).reshape(GB,GB,GB) for c in range(3)],-1)
    from scipy.ndimage import gaussian_filter as gf
    out=np.zeros((GB,GB,GB,3));aw=np.zeros((GB,GB,GB))
    for s,g_ in((.7,1.),(1.6,.05),(4.,.002),(9,.0001)):
        ww=gf(W,s)*g_;out+=np.stack([gf(D3[...,c],s) for c in range(3)],-1)*g_;aw+=ww
    return out/np.maximum(aw,1e-12)[...,None]
def lut_use(T,a):
    from scipy.ndimage import map_coordinates as mc
    q=np.clip(a/255*(GB-1),0,GB-1).T;return a+np.stack([mc(T[...,c],q,order=1) for c in range(3)],-1)
SATP={0:[(219,385),(224,378),(243,378),(245,370),(264,370),(266,403),(272,408),(277,445),(272,466),(232,474),(226,466),(219,430),(214,410)],2:[(95,403),(98,392),(99,384),(113,384),(114,378),(134,378),(133,416),(131,445),(128,475),(90,477),(82,470),(82,420),(88,413)],1:[(153,405),(160,381),(176,378),(177,371),(200,371),(200,408),(212,412),(214,478),(158,480),(152,440)]};SATM={}
if who=='e':
    for vi_,v in enumerate(V):m_=np.zeros(v['im'].shape[:2],'u1');cv2.fillPoly(m_,[np.rint(np.array(SATP[vi_])*4).astype(np.int32)],255);SATM[v['deg']]=cv2.dilate(m_,np.ones((9,9)))
THIN={}
for v in V:
    fg_=(cv2.GaussianBlur(v['im'],(0,0),1.5).min(2)<242).astype('u1');fg_=cv2.morphologyEx(fg_,cv2.MORPH_CLOSE,np.ones((7,7)));op_=cv2.morphologyEx(fg_,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(37,37)));t_=fg_*(1-op_);n_,l_,st_,_=cv2.connectedComponentsWithStats(t_);t_=np.isin(l_,[q for q in range(1,n_) if st_[q,4]>1200]).astype('u1');THIN[v['deg']]=cv2.GaussianBlur(cv2.dilate(t_,np.ones((29,29))).astype('f4'),(0,0),2.5);cv2.imwrite(f"/tmp/thin{v['deg']}.png",t_*255)
HANDM={}
if who=='e':
    for v in V:
        a=cv2.medianBlur(v['im'].clip(0,255).astype('u1'),9).astype('f4');yy=np.arange(a.shape[0])[:,None]/4.;m_=((a[...,2]-a[...,0]>41)&(a.mean(2)>158)&(yy>436)&(yy<513)).astype('u1');m_=cv2.morphologyEx(m_,cv2.MORPH_OPEN,np.ones((9,9)));m_=cv2.morphologyEx(m_,cv2.MORPH_CLOSE,np.ones((25,25)));n_,l_,st_,_=cv2.connectedComponentsWithStats(m_);m_=np.isin(l_,[q for q in range(1,n_) if st_[q,4]>12000]).astype('u1');HANDM[v['deg']]=cv2.dilate(m_,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23)));cv2.imwrite(f"/tmp/hand{v['deg']}.png",HANDM[v['deg']][400*4:520*4]*255)
import importlib;MK=importlib.import_module('marks_'+who);IMSK={}
if who=='j':
    for vi_,v in enumerate(V):
        a=cv2.medianBlur(v['im'].clip(0,255).astype('u1'),9).astype('f4');m_=((a[...,2]-a[...,0]>34)&(a.mean(2)>140)&(np.arange(a.shape[0])[:,None]<205*4)).astype('u1');m_=cv2.morphologyEx(m_,cv2.MORPH_OPEN,np.ones((7,7)));lo_=m_.copy();lo_[:132*4]=0;m_|=cv2.morphologyEx(lo_,cv2.MORPH_CLOSE,np.ones((17,17)));n_,l_,st_,_=cv2.connectedComponentsWithStats(m_);m_=np.isin(l_,[q for q in range(1,n_) if st_[q,4]>250]).astype('u1')
        for (u_,v_,ru,rv) in MK.EYES.get(vi_,[]):m_=cv2.ellipse(m_.copy(),(int(u_*4),int(v_*4)),(int(ru*4),int(rv*4)),0,0,360,1,-1)
        cv2.imwrite(f'j-sk{vi_}.png',m_[:260*4]*255)
def MED0(a):return cv2.medianBlur(a.astype('u1'),11).astype('f4')
if True:
    for vi_,v in enumerate(V):
        k4=cv2.imread(f'{who}-sk{vi_}.png',0);H4=k4.shape[0];W4=v['im'].shape[1];k4=k4[:,:W4];a4=v['im'][:H4].clip(0,255).astype('u1');a1=cv2.resize(a4,(W4//4,H4//4),interpolation=cv2.INTER_AREA);er=cv2.erode(k4,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)));e2=cv2.erode(k4,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23)));lm=(108 if vi_<2 else 102)*4 if who=='e' else 10**6;er[lm:]=e2[lm:];er[:,120*4:]=e2[:,120*4:] if vi_==2 and who=='e' else er[:,120*4:]
        for q_ in MK.ERASE.get(vi_,[]):cv2.polylines(er,[np.rint(np.array(q_)*4).astype(np.int32)],False,0,11)
        m1=(cv2.resize(er,(W4//4,H4//4),interpolation=cv2.INTER_AREA)<250).astype('u1')
        a1f=a1.astype('f4');good=((m1==0)&(a1f.mean(2)>(188 if who=='e' else 172))&(a1f[...,2]-a1f[...,0]>30)).astype('f4');ip=np.zeros_like(a1f);wt=np.zeros(good.shape,'f4')
        for sg_,gw in((2.,1.),(5.,.02),(14.,.0004),(40.,.000004)):
            w_=cv2.GaussianBlur(good,(0,0),sg_)*gw;ip+=cv2.GaussianBlur(a1f*good[...,None],(0,0),sg_)*gw;wt+=w_
        ip/=np.maximum(wt,1e-12)[...,None];ip=np.where((m1>0)[...,None],ip,a1f)
        up=cv2.resize(ip,(W4,H4),interpolation=cv2.INTER_CUBIC).astype('f4');w4=(cv2.GaussianBlur(er,(0,0),1.8).astype('f4')/255)[...,None];o4=v['im'].copy();o4[:H4]=a4*w4+up*(1-w4);IMSK[v['deg']]=o4;cv2.imwrite(f'/tmp/imsk{vi_}.jpg',o4[:H4])
IMHR={};PNEAR={}
if who=='j':
    for v in V:pn_=cv2.dilate(((cv2.medianBlur(v['im'].clip(0,255).astype('u1'),5).min(2)>212)|(v['paper']>.2)).astype('u1'),np.ones((9,9))).astype('f4');PNEAR[v['deg']]=np.dstack([pn_]*3)
def WHITE(md):
    w_=(md.min(2)>243).astype('u1');n_,l_,st_,_=cv2.connectedComponentsWithStats(w_);return np.isin(l_,[q for q in range(1,n_) if st_[q,4]>500]).astype('u1')
if True:
    for vi_,v in enumerate(V):
        k4=cv2.imread(f'{who}-sk{vi_}.png',0);H4,W4=v['im'].shape[:2];skf=np.zeros((H4,W4),'u1');q4=k4[:,:W4];skf[:q4.shape[0]]=q4;o4=v['im'].clip(0,255);md=MED0(o4);cream=((np.arange(H4)[:,None]>158*4)&(md[...,1]-md[...,0]>7)&(md[...,2]-md[...,0]>20)).astype('u1');cream=cv2.morphologyEx(cream,cv2.MORPH_OPEN,np.ones((13,13)));skf=cv2.circle(skf,(int(108*4),int(88*4)),17,255,-1) if vi_==2 and who=='e' else skf;bad=(skf>0).astype('u1')|cv2.dilate(WHITE(md),np.ones((9,9)))|(v['paper']>.2).astype('u1')|cv2.dilate(cream,np.ones((15,15)))
        bad=bad if who=='e' else ((skf>0)|(v['paper']>.2)|(md.mean(2)>128)).astype('u1');bad=bad if who=='e' else cv2.dilate(bad,np.ones((7,7)));gd=((bad==0)&((md.mean(2)>192) if who=='e' else (md.mean(2)>62))).astype('f4');fil=np.zeros((H4//4,W4//4,3),'f4');wt=np.zeros((H4//4,W4//4),'f4');g1=cv2.resize(gd,(W4//4,H4//4),interpolation=cv2.INTER_AREA);o1=cv2.resize((np.maximum(md,o4*0+0)*gd[...,None]).astype('f4'),(W4//4,H4//4),interpolation=cv2.INTER_AREA)
        for sg_,gw in((1.5,1.),(4.,.02),(12.,.0004),(40.,.000004)):fil+=cv2.GaussianBlur(o1,(0,0),sg_)*gw;wt+=cv2.GaussianBlur(g1,(0,0),sg_)*gw
        fil/=np.maximum(wt,1e-12)[...,None];up=cv2.resize(fil,(W4,H4),interpolation=cv2.INTER_CUBIC);w4=cv2.GaussianBlur((1-bad).astype('f4'),(0,0),1.3)[...,None];IMHR[v['deg']]=(o4*w4+up*(1-w4)).astype('f4');cv2.imwrite(f'/tmp/imhr{vi_}.jpg',IMHR[v['deg']][:900])
res={};HF=None;MED={v['deg']:cv2.medianBlur(v['im'].clip(0,255).astype('u1'),15).astype('f4') for v in V}
if who=='e':
    q=S['body'];fk=cKDTree(D['Q'][D['floor']]);dd,_=fk.query(q['P']);FLV=((dd<.004)&(q['part']==1)).astype(float)
import os
SHS=[a for a in('head','body') if os.environ.get('ONLY','') in('',a)]
if SHS==['body']:
    X.pop('head',None);IMHR.clear();PNEAR.clear();IMSK={q_:w_ for q_,w_ in IMSK.items() if q_==0};import gc;gc.collect()
if SHS==['head']:X.pop('body',None);import gc;gc.collect()
for sh in SHS:
    if sh=='body' and len(SHS)>1:
        del x,raw,acc,tt,rough,base,col,ims,low,img,ns,G,p,n;X.pop('head');IMHR.clear();PNEAR.clear();IMSK={q_:w_ for q_,w_ in IMSK.items() if q_==0};import gc;gc.collect()
    x=X[sh];on=x['on'];p,n=x['p'],x['n']/np.maximum(np.linalg.norm(x['n'],axis=1,keepdims=True),1e-9);raw=cv2.imread(f'{who}-raw-{sh}.png').astype('f4')[on]
    acc=np.zeros_like(p);tt=np.zeros(len(p));rough=np.zeros_like(p);rt=np.zeros(len(p))
    ims=[cv2.GaussianBlur(v['im'],(0,0),SRB[sh]) for v in V];low=[cv2.GaussianBlur(v['im'],(0,0),7) for v in V]
    # table: with soft pictures
    for v,l in zip(V,low):
        c,t,nz=look(v,p,n,l);t=t*(nz>.45);rough+=c*t[:,None];rt+=t
    ok=rt>.5;rl=cv2.imread(f'{who}-raw-{sh}.png').astype('f4');mk=on.astype('f4');rl=(cv2.GaussianBlur(rl*mk[...,None],(0,0),3)/np.maximum(cv2.GaussianBlur(mk,(0,0),3),1e-3)[...,None])[on];T=lut_fit(rl[ok],(rough[ok]/rt[ok][:,None]),rt[ok]);base=lut_use(T,raw)
    res[sh+'T']=T
    HF=np.ones(len(x['part'])) if who=='e' else ((x['part']==9)|(x['part']==7)|(x['part']==4)|(x['part']==5)|((x['part']==2)&(who=='e'))).astype(float);hf_=np.isin(x['part'],(9,11,13));hnd=x['part']==10;pt=np.where(hf_,0,np.where(hnd,2,x['part']));lumi=lambda c:c@np.array([.114,.587,.299])
    if sh=='head':
        Hm=M(who+'h.glb');sk_=np.load(who+('h-skin2.npy' if who=='e' else 'h-skin.npy'));kt=cKDTree(D['rest'][D['off'][0]:D['off'][0]+Hm.m]);d_,i_=kt.query(p,k=4);w_=1/(d_+1e-4)**2;skin=(sk_[i_]*w_).sum(1)/w_.sum(1);isk=(skin>.5)|((who=='e')&(raw[:,2]-raw[:,0]>64)&(raw[:,2]>185)&(np.abs(p[:,0])<.075)&(p[:,2]>.03));isk=((isk|(pt==0)|(pt==7))&~hf_) if hf_.any() else isk;isk=isk&(pt!=14)|((who=='j')&(pt==0)&(p[:,0]>.0475)&(p[:,0]<.066)&(p[:,1]>1.505)&(p[:,1]<1.5385)&(p[:,2]>.035))|((who=='j')&(pt==0)&(p[:,0]<-.0465)&(p[:,0]>-.068)&(p[:,1]>1.488)&(p[:,1]<1.513)&(p[:,2]>.03));qh=Hm.Q[i_[:,0]];eyb=isk&(np.abs(qh[:,0])<.30)&(qh[:,1]>(.165 if who=='e' else .13))&(qh[:,1]<(.43 if who=='e' else .36))&(qh[:,2]>.05)
        if who=='j':
            lr_=cv2.GaussianBlur(cv2.imread('j-raw-head.png').astype('f4'),(0,0),1.5)[on];isk=((lumi(lr_)>122)&(lr_[:,2]-lr_[:,0]>28)&(raw[:,2]-raw[:,1]>10))|eyb|(pt==7)
        # hair and skin keep to the sheet's own scale of tones, whatever the generator had made of the unseen sides
        sure=(rt>.75);rgb=np.where(sure[:,None],rough/np.maximum(rt,1e-6)[:,None],0)
        def scale(sel,lo,hi):
            c=np.zeros((0,3));
            for v in V:
                cc,t,nz=look(v,p[sel],n[sel],cv2.GaussianBlur(v['im'],(0,0),2));c=np.vstack([c,cc[(t>.8)&(nz>.5)]])
            l=lumi(c);b=np.arange(20,256,6);out=[];ct=[]
            for q_ in b:
                k=np.abs(l-q_)<8;ct.append(k.sum());out.append(np.median(c[k],0) if k.sum()>60 else [np.nan]*3)
            out=np.array(out);g_=~np.isnan(out[:,0]);return b,np.stack([np.interp(b,b[g_],out[g_,j]) for j in range(3)],1),np.quantile(l,[.01,.99])
        for sel,lo,hi in((~isk&(pt==0),1,1),(isk&(pt==0),1,1)):
            if sel.sum()<50:continue
            b_,pl,qq=scale(sel,lo,hi);print(who,'tones',qq.round(),pl[[14,22,30,36]].round().tolist());l=np.clip(lumi(base[sel]),*qq);tn=np.stack([np.interp(l,b_,pl[:,j]) for j in range(3)],1);keep_=0. if lo and sel is not None and not isk[sel].all() else .35;base[sel]=tn*(1-keep_)+base[sel]*keep_
    if hf_.any():
        lh=np.clip(lumi(base[hf_])/190,.78,1.0)[:,None];base[hf_]=np.array([172,170,186.])*lh
    # made places
    hf_=np.isin(x['part'],(9,11,13));hnd=x['part']==10;pt=np.where(hf_,0,np.where(hnd,2,x['part']));cl=x['clean']*(pt!=names.index('head'));syn=x['syn'][:,::-1]
    tree=None
    if who=='e' and sh=='body':
        sk_=cKDTree(D['Q'][D['sat']]);ds_=sk_.query(p,distance_upper_bound=.013)[0]
        fs_=np.vstack([np.asarray(f_).reshape(-1,3) for f_ in D['F'].values()]);fs_=fs_[D['sat'][fs_].all(1)];tq=D['Q'][fs_];g_=[(a/8,b/8,1-(a+b)/8) for a in range(9) for b in range(9-a)];dn_=np.vstack([tq[:,0]*a+tq[:,1]*b+tq[:,2]*c for a,b,c in g_]);sd_=cKDTree(dn_).query(p,distance_upper_bound=.006)[0]
        satx=(ds_<.013)|(sd_<.005);saty=(ds_<.004)|(sd_<.003)
        edge_all=ss(.10,.125,np.abs(p[:,0]))*ss(.60,.66,p[:,1])*ss(-.125,-.095,p[:,2])*(1-ss(.065,.095,p[:,2]));FLV_=np.zeros(len(p))
        # a made spot takes the paint of the same height further round toward the back, or of the other side of the sleeve
        good=(cl<.05)&(pt==1)&(base.mean(1)>176)&((base[:,2]-base[:,0])<52);kt=cKDTree(p[good]);gb=base[good];a=np.sign(p[:,0])*np.radians(48);ca,sa=np.cos(a),np.sin(a);q=np.c_[p[:,0]*ca-(p[:,2]-.01)*sa*1,p[:,1],.01+p[:,0]*np.sin(a)*-1*1+(p[:,2]-.01)*ca]
        rr=raw[:,2]-raw[:,0];zone=(pt==1)&(np.abs(p[:,0])>.10)&(p[:,1]>.60)&(p[:,1]<1.02)&(p[:,2]>-.125)&(p[:,2]<.095)&(rr>8)&(rr<95)&~satx;zone&=~((rr>44)&(raw.mean(1)<150))
        back=(pt==1)&(np.abs(p[:,0])>.05)&(p[:,1]>.78)&(p[:,1]<.93)&(p[:,2]<-.055)&(base.mean(1)<199)&(rr>8)&(rr<70);m1=((cl>.02)&(pt==1))|zone|back;q0=p[m1];q=q[m1];q[:,1]=np.where(q[:,1]<.90,q[:,1],q[:,1]);d,i=kt.query(q,k=3);made=np.median(gb[i],1);edge=ss(.10,.125,np.abs(q0[:,0]))*ss(.655,.69,q0[:,1])*(1-ss(.985,1.02,q0[:,1]))*ss(-.125,-.095,q0[:,2])*(1-ss(.065,.095,q0[:,2]));dk=np.maximum(edge*zone[m1],back[m1]);cl[m1]=np.maximum(cl[m1],dk);k_=np.clip(cl[m1]*1.4,0,1)[:,None];base[m1]=base[m1]*(1-k_)+made*k_;print('skirt side',m1.sum(),'d',np.median(d).round(3))
        good=(cl<.05)&(pt==2);kt=cKDTree(p[good]);gb=base[good];m2=(cl>.02)&(pt==2);q=p[m2].copy();ax_=np.interp(q[:,1],[.874,1.083,1.295],[.2145,.1565,.098])*np.sign(q[:,0]);q[:,0]=2*ax_-q[:,0];d,i=kt.query(q,k=3);made=np.median(gb[i],1);k_=np.clip(cl[m2]*1.4,0,1)[:,None];base[m2]=base[m2]*(1-k_)+made*k_;cu_=(pt==2)&(p[:,1]>.852)&(p[:,1]<.90)&(base.mean(1)<165)&(rr<60);base[cu_]=np.array([150,160,184.])*(.9+.1*(base[cu_].mean(1)/165))[:,None];cl=np.where(cu_,1.,cl);print('sleeve inside',m2.sum(),'d',np.median(d).round(3))
    mm=pt>=3;base[mm]=syn[mm]
    if who=='e' and sh=='body':
        icol=(pt==4)&(((p[:,0]-.003)*n[:,0]+(p[:,2]-.004)*n[:,2])<0);base[icol]=[164,178,202.]
    if who=='e' and sh=='body':
        gd=(pt==1)&(p[:,1]>1.31)&(p[:,1]<1.42)&(np.hypot(p[:,0]-.003,p[:,2]+.008)<.075)&(raw[:,2]>185);kt=cKDTree(p[gd]);gb=lut_use(T,raw)[gd];cc_=pt==4;best=None
        q=p[cc_].copy();q[:,2]=np.where(q[:,2]<.0,-.016-q[:,2],q[:,2]);q2=q*[-1,1,1]+[.006,0,0];d1,i1=kt.query(q,k=3);d2,i2=kt.query(q2,k=3);c1=np.median(gb[i1],1);c2=np.median(gb[i2],1);base[cc_]=np.where((d1[:,0]<d2[:,0])[:,None],c1,c2);print('collar',cc_.sum(),np.median(np.minimum(d1[:,0],d2[:,0])).round(4))
    if who=='e' and sh=='body':
        ld=np.array([.35,.55,.75]);ld/=np.linalg.norm(ld);lt=ss(-.05,.25,n@ld)[:,None];hc_=np.array([176,190,222.])*(1-lt)+np.array([198,212,243.])*lt;base[hnd]=hc_[hnd];mm=mm|hnd
    HCR=None
    if who=='e' and sh=='body':
        # fingers: a soft warm line where the surface folds in between them
        ih=np.flatnonzero(hnd);sb=ih[np.random.RandomState(6).rand(len(ih))<.25];tr_=cKDTree(p[sb]);dd4,i4=tr_.query(p[ih],k=90,distance_upper_bound=.0062,workers=2);ok4=np.isfinite(dd4);q4=np.where(ok4[...,None],p[sb][np.minimum(i4,len(sb)-1)]-p[ih][:,None],0.);cc4=(q4*n[ih][:,None]).sum(2).sum(1)/np.maximum(ok4.sum(1),1)/.0031;a4=(.85*ss(.10,.42,cc4))[:,None];base[ih]=base[ih]*(1-a4)+np.array([112,124,186.])*a4;HCR=cc4;print('hand folds',int((a4>.4).sum()),'of',len(ih),np.quantile(cc4,[.5,.9,.97,.99]).round(2))
    if who=='e' and sh=='body':            # the skirt's inside: the cream in shade
        q=S[sh];fl=interp(FLV[:,None],q['i'],x['id'],x['bc'])[on][:,0];r_=np.array([146,156,184.]);k_=(np.clip(fl*1.5,0,1)*ss(-.05,-.45,n[:,1]))[:,None];lum=(base.mean(1)/200).clip(.86,1.06)[:,None];base=base*(1-k_)+r_*lum*k_;mm=mm|(fl>.2)
    if sh=='head' and who=='e':gb_=hf_&(p[:,1]>1.1885)&(p[:,1]<1.2075)&(p[:,0]<-.055);base[gb_]=[72,132,190.]
    if sh=='head' and who=='e':u_=ss(-.15,-.55,n[:,1])[:,None];base[isk]=(np.array([184,199,240.])*(1-u_)+np.array([160,174,216.])*u_)[isk]
    if sh=='body' and who=='e':
        rg_=(pt==1)&(p[:,0]<.004)&(p[:,0]>-.135)&(p[:,1]>1.285)&(p[:,1]<1.40)&(p[:,2]>-.02)&(np.hypot(p[:,0]-.004,p[:,2]-.002)>.056)&~((p[:,1]<1.325)&(p[:,0]>-.05));vi_z=p[:,1]<1.322+.10*np.clip(-p[:,0]-.075,0,.05);sh_=(.90+.10*ss(-.2,.6,n[:,2]))[:,None];vi_z&=(raw[:,2]-raw[:,0])<25;base[rg_]=(np.where(vi_z[:,None],np.array([161,152,178.]),np.array([199,211,235.]))*sh_)[rg_]
    MI_=None
    if sh=='body' and who=='e':
        BRL=np.array([(147,112),(153,106),(165,96),(172,95),(188,96),(206,93),(221,93),(241,98),(257,100),(271,92),(291,87),(309,93),(321,105)],float);BRR=np.array([(147,137),(162,135.5),(170,133),(189,131),(205,130),(223,123),(248,116),(266,119),(288,125),(312,120),(322,119)],float)
        fu,fv=156.4+p[:,0]*539.4,898.3-p[:,1]*539.4;inb=(fu>np.interp(fv,BRL[:,0],BRL[:,1])-3)&(fu<np.interp(fv,BRR[:,0],BRR[:,1])+3)&(fv>150)&(fv<322)
        rag=(fv<235)&(p[:,0]<-.028)&(p[:,0]>-.15)&(p[:,2]>-.03);MI_=(((pt==1)&(inb|rag))|((pt==12)&(p[:,0]<-.022)))&(p[:,2]>-.03)&(p[:,1]>1.10)&~satx;V0=V[0];mc_=sample(V0['im'],(156.4+.6-p[:,0]*539.4)*4,fv*4);wp_=cv2.dilate(WHITE(MED0(V0['im'].clip(0,255)))|(V0['paper']>.2).astype('u1'),np.ones((13,13)));pw_=(sample(wp_,(156.4+.6-p[:,0]*539.4)*4,fv*4,cv2.INTER_NEAREST)[:,0]>0)&(p[:,0]<-.05)&(p[:,1]>1.29);base[MI_&~pw_]=mc_[MI_&~pw_]
    mem('views');low=None
    # which view paints a spot follows the large form, not every fold and strand
    vx=.012;g0=p.min(0)-.05;dim=np.ceil((p.max(0)-g0+.05)/vx).astype(int)+1;ax0=np.array([0,0,-.015]);rad=(p-ax0)*[1,0,1];rad/=np.maximum(np.linalg.norm(rad,axis=1,keepdims=True),1e-6);oo=((n*rad).sum(1)>-.15).astype(float)
    ii=np.rint((p-g0)/vx).astype(int);fl_=np.ravel_multi_index(ii.T,dim);from scipy.ndimage import gaussian_filter as gf,map_coordinates as mc
    G=[mc(gf(np.bincount(fl_,oo*n[:,k_],int(np.prod(dim))).reshape(dim),2.0),((p-g0)/vx).T,order=1) for k_ in range(3)];ns=np.stack(G,1);ns/=np.maximum(np.linalg.norm(ns,axis=1,keepdims=True),1e-9)
    if sh=='head':
        hc=np.array([0,1.465,-.02]);e_=(p-hc)*[1,.55,1];e_/=np.linalg.norm(e_,axis=1,keepdims=True);e_=e_*.35+ns;e_/=np.linalg.norm(e_,axis=1,keepdims=True);ns=np.where(isk[:,None],ns,e_)
    kv_=np.zeros(len(p))
    for v,im in zip(V,ims):
        for mir in(False,True):
            if mir and v['deg']==0:continue
            c,t,nz=look(v,p,n,im,mir,base,(np.ones(len(p)) if sh=='head' else None),ns,MED[v['deg']],0 if sh=='head' else (np.where((saty&(p[:,1]>.90))|(pt==12),0,1) if who=='e' else 1));wv=(np.clip(nz,0,1)**12+1e-6)*(.05 if mir else 1)*((W45 if sh=='body' else np.where(isk,.05,.05)) if v['deg']==45 else 1)*(1+(200*isk*(1-ss(.040,.052,np.abs(p[:,0])))*(v['deg']==0) if sh=='head' else 0));t=np.where(mm&~((pt==4)|(pt==5)|(pt==7)|(pt==12)),0,t)
            if who=='e' and sh=='body':t[icol]=0;t=t*(c.min(1)<238)
            if sh=='body':
                # the far leg is hidden by the near one in the turned views: it takes the near leg's paint instead
                fleg=(p[:,0]<0)&(p[:,1]<(.352 if who=='e' else .43))&(pt==1)
                if v['deg']>0:t=t*np.where(fleg,0. if not mir else 20.,1)
            if who=='j' and sh=='body':t=t*np.where((np.abs(c[:,2]-c[:,0])<20)&(c.mean(1)>122)&(np.abs(base[:,2]-base[:,0])>25)&(p[:,1]>.55),0,1)
            if who=='j' and sh=='body':t=t*(c.min(1)<208)
            if who=='j' and sh=='body':t=t*np.where((raw[:,1]>raw[:,2]-9)&(raw.mean(1)<125)&(p[:,1]>1.36)&(c[:,2]-c[:,1]>17)&(c.mean(1)>125),0,1)
            if sh=='head':
                cm,_,_=look(v,p,n,MED[v['deg']],mir,None,None,ns);
                if True:c2_,_,_=look(v,p,n,IMSK[v['deg']],mir,None,None,ns);c3_,_,_=look(v,p,n,IMHR[v['deg']],mir,None,None,ns);dkz=((p[:,1]>1.506)&(p[:,1]<1.547)&(np.abs(p[:,0])<.056)&(p[:,2]>.03))|((np.abs(p[:,0])<.028)&(p[:,1]>1.44)&(p[:,1]<1.492)) if who=='j' else ((p[:,1]>1.452)&(p[:,1]<1.508)&(np.abs(p[:,0])<.0665)&(p[:,2]>.052))|((np.abs(p[:,0])<.028)&(p[:,1]>1.410)&(p[:,1]<1.445));ear_=(np.abs(p[:,0])>.056)&(p[:,2]>-.016)&(p[:,2]<.016)&(p[:,1]>1.450)&(p[:,1]<1.492);dkz|=ear_&(who=='e');gry=ss(*((200,170) if who=='e' else (138,112)),lumi(c2_))*(~dkz)*isk;c2_=c2_*(1-gry[:,None])+base*gry[:,None];c=np.where(isk[:,None],c2_,np.where(((x['part']==9)&(898.3-p[:,1]*539.4>152))[:,None],c,c3_))
                pass
                lc=lumi(c);rb_=cm[:,2]-cm[:,0]
                if who=='e':t=t*np.where(isk,(rb_>30)|eyb,((rb_<42)|((p[:,1]>1.186)&(p[:,1]<1.211)&(p[:,0]<-.055)))&(c.min(1)<243))
                if v['deg']==90 and not mir:t=t*np.where(eyb,.02,1)
            if mir and who=='j':t=t*(c[:,0]<c[:,1]+14)      # the ribbon is on one arm only
            if mir:t=t*(np.abs(cv2.GaussianBlur(c[:,None],(1,1),0)[:,0]-base).sum(1)<70)
            if sh=='head' and hf_.any():
                na_=(n*(place(v,p)[3])).sum(1) if not mir else (n*[-1,1,1]*(place(v,p*[-1,1,1])[3])).sum(1);wv=np.where(hf_,(ss(.40,.60,na_)*60 if v['deg']==0 else ss(.05,.4,na_)*(1 if v['deg']==90 else .02))*(.05 if mir else 1)+1e-7,wv)
                # a loose strand is too thin to carry its own drawing: plain hair colour, the game's line gives its edges
                f_x,f_y=place(v,p*[-1,1,1] if mir else p)[:2];th_=sample(THIN[v['deg']],f_x*4,f_y*4,cv2.INTER_LINEAR)[:,0]*hf_;c=c*(1-th_[:,None])+np.array([221,219,235.])*th_[:,None]
            if who=='e' and sh=='body':
                nk_=pt==5
                if v['deg']==0:cn_,_,_=look(v,p,n,IMSK[0],mir,None,None,ns);gn_=ss(205,165,lumi(cn_))[:,None];cn_=cn_*(1-gn_)+np.array([160,174,216.])*gn_;c=np.where(nk_[:,None],cn_,c)
                else:t=np.where(nk_,0,t)
            if who=='e' and sh=='body' and v['deg']==0:wv=wv*(1+5*ss(.18,.42,(n*(place(v,p)[3])).sum(1)))
            if who=='j' and sh=='head':
                fz_=isk&(p[:,1]>1.40);ey_=ss(1.500,1.508,p[:,1])*(1-ss(1.548,1.560,p[:,1]));ax_=np.abs(p[:,0]);w0_=(1-ss(.030,.060,ax_))*(1-ey_)+(1-ss(.050,.058,ax_))*ey_;wv=np.where(fz_,(w0_ if v['deg']==0 else (1-w0_)+1e-4 if v['deg']==90 else 1e-5)*(.05 if mir else 1)+1e-7,wv);t=np.where(fz_&(n[:,1]<-.5)&(p[:,1]<1.475),0,t)
            if who=='e' and sh=='head':
                ey_=ss(1.458,1.466,p[:,1])*(1-ss(1.505,1.52,p[:,1]));ax_=np.abs(p[:,0]);w0_=(1-ss(.028,.060,ax_))*(1-ey_)+(1-ss(.0595,.0665,ax_))*ey_;wv=np.where(isk,(w0_ if v['deg']==0 else (1-w0_)+1e-4 if v['deg']==90 else 1e-5)*(.05 if mir else 1)+1e-7,wv)
            if who=='e' and sh=='body':
                sx_,sy_=place(v,p*[-1,1,1] if mir else p)[:2];ins_=sample(SATM[v['deg']],sx_*4,sy_*4,cv2.INTER_NEAREST)[:,0]>0
                n0_=(n*(place(V[0],p)[3])).sum(1);w0s=ss(.14,.24,n0_);wv=np.where(satx,(w0s if v['deg']==0 else 1-w0s if v['deg']==90 else 0)*(1e-3 if mir else 1)+1e-7,wv)
                hd_=sample(HANDM[v['deg']],sx_*4,sy_*4,cv2.INTER_NEAREST)[:,0]>0;t=np.where(hd_&(pt==1)&(p[:,1]<.90)&~satx,0,t)
                if not mir:t=np.where(satx,t*ins_,np.where(ins_&(p[:,0]>.05),0,t))
            if MI_ is not None:t=np.where(MI_,0,t)
            kv_=np.maximum(kv_,np.minimum(t,1));t=t*wv;acc+=c*t[:,None];tt+=t
    mem('after views');ims=None
    # one owner per spot, soft only at the seam
    k=ss(.02,.35,kv_)[:,None];col=acc/np.maximum(tt,1e-15)[:,None]*k+base*(1-k)
    if False:
        from scipy.ndimage import map_coordinates as mc3
        TH=np.load(who+'-thin.npz');TW_=np.zeros(len(p))
        for v in V[::2]:f_x,f_y=place(v,p)[:2];TW_=np.maximum(TW_,sample(THIN[v['deg']],f_x*4,f_y*4,cv2.INTER_LINEAR)[:,0])
        th3=TW_*mc3(TH['t'].astype('f4')/255,((p-TH['lo'])/float(TH['vx'])-.5).T,order=1)*hf_*(p[:,1]>1.36);col=col*(1-th3[:,None])+np.array([219,217,232.])*th3[:,None];k=np.maximum(k,th3[:,None])
    if sh=='head':
        # strands that no view sees take the paint of the seen strands beside them, a little in shade
        cv_=(k[:,0]>.9)&~isk&(pt==0);un=(k[:,0]<.9)&~isk&(pt==0)&~(gb_ if who=='e' else False);ix_=np.flatnonzero(cv_)[::3];kt=cKDTree(p[ix_]);d_,i_=kt.query(p[un],k=12,workers=2);w_=1/(d_+.002)**2;fc=np.median(col[ix_][i_],1);dk_=(1-ss(135,170,lumi(fc)))[:,None];fc=fc*(1-dk_)+np.array([188,186,203.])*dk_ if who=='e' else np.median(col[ix_][i_],1)
        if who=='e':
            pu=p[un]
            for vi_ in(2,0):
                v=V[vi_];mr=(pu[:,0]<0)&(vi_==2);x_,y_,z_,_=place(v,np.where(mr[:,None],pu*[-1,1,1],pu));zz=sample(v['z'],x_*2,y_*2,cv2.INTER_NEAREST)[:,0];cc=sample(IMHR[v['deg']],x_*4,y_*4);q_=(1-ss(.010,.018,zz-z_))[:,None]*(z_>.0)[:,None];fc=fc*(1-q_)+cc*q_
        fc=fc;a_=(1-ss(.03,.08,d_[:,0]))[:,None];b_=fc*a_+base[un]*(1-a_);k1=k[un];col[un]=col[un]*k1+b_*(1-k1);print('hair filled',un.mean().round(2),'far',(a_<.5).mean().round(2))
    if who=='e' and sh=='head':
        # her face: the half that the painting shows free (her left) serves both sides, so that eyes, brows and cheeks match (user 2026-12-23)
        face=(pt==7)&(p[:,1]>1.385);MIDX=-.0012;fi=np.flatnonzero(face&(n[:,2]>.10)&(n[:,1]>-.62));src=fi[(p[fi,0]>MIDX-.004)&(p[fi,2]>.0)];kt=cKDTree(p[src][:,:2]);qx=np.c_[np.abs(p[fi,0])+MIDX,p[fi,1]];d_,i_=kt.query(qx,k=4,workers=2);w_=1/(d_+2e-5)**2;w_/=w_.sum(1,keepdims=True);mir_c=(col[src][i_]*w_[...,None]).sum(1);fr=(p[fi,2]>.0);nz=(np.abs(p[fi,0])<.0125)&(p[fi,1]>1.432)&(p[fi,1]<1.460);dn3,in3=kt.query(np.c_[p[fi[nz],0],p[fi[nz],1]],k=1) if False else (None,None);ka=cKDTree(p[fi][:,:2]);dn3,in3=ka.query(np.c_[p[fi[nz],0]-.0032,p[fi[nz],1]],k=4,workers=2);wn=1/(dn3+2e-5)**2;wn/=wn.sum(1,keepdims=True);nc3=(col[fi][in3]*wn[...,None]).sum(1);wz=(ss(.0125,.0095,np.abs(p[fi[nz],0]))*ss(1.432,1.435,p[fi[nz],1])*ss(1.460,1.455,p[fi[nz],1]))[:,None];col[fi[fr]]=mir_c[fr];col[fi[nz]]=mir_c[nz]*(1-wz)+nc3*wz
        lc_=lumi(col);rc_=col[:,2]-col[:,0];ax_=np.abs(p[:,0])
        gd_=np.flatnonzero(face&(p[:,2]>.045)&(p[:,1]>1.415)&(p[:,1]<1.455)&(ax_>.03)&(ax_<.05)&(lc_>190));tone=np.median(col[gd_],0);np.save('e-tone.npy',tone);print('cheek',tone.round(0))
        # toward the ear the cheek's own colour at that height goes over into the plain skin
        ys_=np.arange(1.39,1.56,.004);ed=face&(ax_>.040)&(ax_<.050)&(p[:,2]>.04)&(lc_>185)&(rc_<95);ec=np.array([np.median(col[ed&(np.abs(p[:,1]-y_)<.006)],0) if (ed&(np.abs(p[:,1]-y_)<.006)).sum()>30 else tone for y_ in ys_]);from scipy.ndimage import gaussian_filter1d as g1d;ec=g1d(ec,2.5,axis=0,mode='nearest');ecol=np.stack([np.interp(p[:,1],ys_,ec[:,q_]) for q_ in range(3)],1);u_=ss(.066,.022,p[:,2])[:,None];sk_c=ecol*(1-u_)+tone*u_
        und=ss(-.72,-.93,n[:,1])*ss(1.404,1.396,p[:,1])*ss(.062,.045,p[:,2])+ss(.006,-.018,p[:,2])*ss(1.452,1.436,p[:,1])*.7;und=np.clip(und,0,1)[:,None];sk_c=sk_c*(1-und)+sk_c*np.array([.87,.895,.94])*und
        w_=ss(.062,.044,p[:,2])*face*ss(.030,.044,ax_);box=face&(ax_>.0605)&(p[:,1]>1.452)&(p[:,1]<1.4865);w_=np.maximum(w_,box*ss(.0605,.0635,ax_));w_=np.maximum(w_,face*np.maximum(ss(-.42,-.60,n[:,1]),ss(.24,.13,n[:,2]))*(p[:,1]<1.47))
        fh=face&(p[:,1]>1.4945)&(p[:,1]<1.53)&(lc_>150)&((rc_<30)|(rc_>62)|(lc_<198))&~((ax_>.007)&(ax_<.046)&(p[:,1]>1.4955)&(p[:,1]<1.511));w_=np.where(fh,np.maximum(w_,.85),w_)[:,None];col=col*(1-w_)+sk_c*w_
        er_=x['part']==15
        if er_.any():import ear as EAR;col[er_]=EAR.paint(p[er_],n[er_],tone);k[er_]=1
        # the jaw's own line, as the painting draws it, and shade beneath it
        jl=np.array([(.0,1.3912,.075),(.013,1.3925,.0735),(.025,1.3965,.068),(.036,1.4045,.058),(.0445,1.4135,.046),(.0505,1.4235,.034),(.0550,1.4335,.0215),(.0580,1.4425,.0085),(.0595,1.4490,-.002),(.0600,1.4530,-.020)]);ja=np.arctan2(jl[:,0],jl[:,2]+.012);fj=(pt==7)&(p[:,1]<1.47)&(p[:,2]>-.03);aj=np.arctan2(np.abs(p[fj,0]),p[fj,2]+.012);Jy=np.interp(aj,ja,jl[:,1]);Jr=np.interp(aj,ja,np.hypot(jl[:,0],jl[:,2]+.012));dj=p[fj,1]-Jy;rj=np.hypot(p[fj,0],p[fj,2]+.012)-Jr
        un=ss(-.45,-.80,n[fj,1])*ss(.0075,.0015,dj)*ss(-.075,-.02,p[fj,2]-.06*0)*ss(.008,.022,p[fj,2]);lj=np.exp(-((dj-.0004)/.0010)**2)*ss(-.0060,-.0035,rj)*(1-.55*ss(1.436,1.447,p[fj,1]));cj=col[fj];cj=cj*(1-un[:,None])+tone*np.array([.80,.83,.885])*un[:,None];cj=cj*(1-.78*lj[:,None])+np.array([70,66,112.])*.78*lj[:,None];col[fj]=cj;print('jaw line',(lj>.5).sum(),'under',(un>.5).sum())
        print('face both halves',len(fi),'ear',er_.sum())
    if who=='j' and sh=='head':
        # skin that the views had taken for hair: told by the surface it lies on
        sh_=np.load('j-skinhair.npz');cd=np.flatnonzero((pt==0)&~isk&(p[:,1]>1.480)&(p[:,1]<1.556)&(p[:,2]>.0)&(np.abs(p[:,0])<.075));ds,_=cKDTree(sh_['s']).query(p[cd],workers=2);dh,_=cKDTree(sh_['h']).query(p[cd],workers=2);sw=cd[(ds<.0009)&(ds<dh)];isk=isk.copy();isk[sw]=True;print('skin once taken for hair',len(sw));del sh_
        lc_=lumi(col);rc_=col[:,2]-col[:,0];earz=(np.abs(p[:,0])>.062)&(p[:,2]<.035)&(p[:,1]>1.462)&(p[:,1]<1.558);okz=dkz&~ear_;face=isk&(p[:,1]>1.40)
        bad_=face&~okz&~earz&((lc_<148)|(rc_>84))|(face&earz&(lc_<96))|(face&okz&(p[:,1]>1.506)&(np.abs(p[:,0])>.048)&(lc_<120)&(p[:,1]<1.516));gd_=np.flatnonzero(face&(lc_>158)&(rc_>26)&(rc_<78));gd_=gd_[np.random.RandomState(3).rand(len(gd_))<.12];_,ii_=cKDTree(p[gd_]).query(p[bad_],k=40,workers=2);col[bad_]=np.median(col[gd_][ii_],1)
        hb_=~isk&(pt==0)&(p[:,1]>1.452)&(rc_>20)&(lc_>112);gh=np.flatnonzero(~isk&(pt==0)&(p[:,1]>1.452)&(lc_<98)&(lc_>58));gh=gh[np.random.RandomState(4).rand(len(gh))<.08];_,ii_=cKDTree(p[gh]).query(p[hb_],k=40,workers=2);col[hb_]=np.median(col[gh][ii_],1)
        # his right half, free of the fringe in the painting, serves both sides; nose and mouth stay as painted
        MJ=-.0008;fs_=(isk|(pt==7))&(p[:,1]>1.433)&(p[:,1]<1.56)&(n[:,2]>.10)&(n[:,1]>-.62)&(p[:,2]>.0);fi=np.flatnonzero(fs_);gk=(np.rint(p[fi,0]/.0012).astype(np.int64)+2000)*100000+np.rint(p[fi,1]/.0012).astype(np.int64);ug,gi=np.unique(gk,return_inverse=True);zt=np.full(len(ug),-9.);np.maximum.at(zt,gi,p[fi,2]);src=fi[(p[fi,0]<MJ+.004)&(p[fi,2]>zt[gi]-.0022)];kt=cKDTree(p[src][:,:2]);qx=np.c_[MJ-np.abs(p[fi,0]-MJ),p[fi,1]];d_,i_=kt.query(qx,k=4,workers=2);w_=1/(d_+2e-5)**2;w_/=w_.sum(1,keepdims=True);mc_=(col[src][i_]*w_[...,None]).sum(1);mw=(ss(.0120,.0150,np.abs(p[fi,0]-MJ))*(d_[:,0]<.004))[:,None];col[fi]=col[fi]*(1-mw)+mc_*mw;print('face both halves',len(fi))
        # temple and cheek toward the ear: the cheek's own skin; the lash ends where the eye does; the tips before the ear in the hair's tone
        gd3=np.flatnonzero(face&(p[:,2]>.075)&(p[:,1]>1.485)&(p[:,1]<1.512)&(np.abs(p[:,0])>.03)&(lumi(col)>150));tone=np.median(col[gd3],0);ax_=np.abs(p[:,0]);w_=face*ss(.094,.080,p[:,2])*ss(.030,.040,ax_)*ss(.024,.034,p[:,2])*(p[:,1]>1.488)
        w_=np.maximum(w_,face*(ax_>np.where(p[:,1]>1.528,.0525,.0490))*(p[:,1]>1.500)*(p[:,2]>.034));yj_=np.interp(p[:,2],[-.02,0,.047,.085,.12],[1.487,1.475,1.4425,1.430,1.430]);jl=face&(ax_>np.where(p[:,1]<1.453,.006,.018))&(p[:,1]<1.488)&(p[:,1]>yj_+.0015)&(n[:,1]>-.6)&((lumi(col)<lumi(tone[None])[0]*.945)|(np.abs((col[:,2]-col[:,0])-(tone[2]-tone[0]))>14));w_=np.maximum(w_,jl*.85);w_=np.maximum(w_,((isk|(pt==7))&(ax_>.0525)&(p[:,1]>1.476)&(p[:,1]<1.56)&(p[:,2]>.010)&(p[:,2]<.060)).astype(float));w_=np.maximum(w_,(face*(p[:,1]>1.5455)*ss(.034,.042,ax_)*(p[:,2]>.034)))[:,None];col=col*(1-w_)+tone*w_
        hs0=(pt==0)&~isk&(p[:,2]>-.02)&(p[:,0]>.03)&(k[:,0]>.8);lt0=np.median(col[hs0],0);xx_=p[:,0];lim_=np.interp(xx_,[-.08,-.068,-.054,-.046,-.03,.012,.018,.046,.050,.064,.08],[1.545,1.526,1.526,1.546,1.556,1.560,1.560,1.550,1.541,1.540,1.552]);opn_=ss(-.0515,-.0475,xx_)*ss(.0125,.0085,xx_)*ss(1.600,1.594,p[:,1]);uh=(isk|(pt==7))*ss(-.0008,.0012,p[:,1]-lim_)*(1-opn_)*(p[:,2]>.004)*(np.abs(xx_)<.0745);uh=np.maximum(uh,(isk|(pt==7))*(np.abs(xx_)>.050)*ss(.018,.012,p[:,2])*ss(1.500,1.506,p[:,1]+.002*np.sin(p[:,2]*900)));uh=uh[:,None];col=col*(1-uh)+lt0*np.array([.80,.80,.82])*uh;print('under the hair painted as hair',(uh>.5).sum())
        mb_=face&(p[:,1]>1.4712)&(p[:,1]<1.4765)&(ax_<.034)&(p[:,2]>.075)&(lumi(col)>140);col[mb_]=col[mb_]*.25+tone*.75;hs_=(pt==0)&~isk&(p[:,2]>-.02)&(p[:,0]>.03)&(k[:,0]>.8);lt_=np.median(col[hs_],0);tp_=pt==14;ld=np.array([.5,.5,.7]);ld/=np.linalg.norm(ld);l_=ss(-.4,.3,n[tp_]@ld)[:,None];col[tp_]=lt_*(.86+.18*l_);ej_=(.62*ss(.62,.96,1-np.abs(n[tp_,2]*.88+np.abs(n[tp_,0])*.47)))[:,None];col[tp_]=col[tp_]*(1-ej_)+np.array([38,40,56.])*ej_;er_=x['part']==15
        if er_.any():import ear as EAR;EAR.setup((.0645,1.515,.0265),1.0,.58,tone*np.array([.40,.40,.46]),tone*np.array([.76,.79,.86]));col[er_]=EAR.paint(p[er_],n[er_],tone);k[er_]=1
        # the jaw: one line from the chin to the lobe as the side view draws it, the neck below it in its own shade
        zj=np.interp(p[:,1],[1.4330,1.4355,1.4420,1.4495,1.4625,1.4770,1.4970,1.5050],[.118,.112,.088,.068,.046,.0405,.0380,.0375]);skn=(isk|(pt==7))&(pt!=15)&(pt!=14)&(pt!=16)&(p[:,1]>1.415)&(p[:,1]<1.503);dj=zj-p[:,2];nk=skn&(dj>0)|(skn&(p[:,1]<1.4345));shd=tone*np.array([.80,.82,.866]);nkc=tone*np.array([.965,.98,.99])
        ff_=skn&~nk&(ax_>.014)&(p[:,1]<1.4925)&(p[:,1]>1.434)&(np.interp(p[:,1],[1.434,1.452,1.470,1.4925],[.0,.020,.034,.040])<ax_);col[ff_]=col[ff_]*.12+tone*.88
        wd_=np.interp(p[:,1],[1.435,1.45,1.47,1.50],[.030,.022,.016,.010]);wn=ss(wd_-.0006,wd_+.0006,dj)[:,None];cn=shd*(1-wn)+nkc*wn;col[nk]=cn[nk];lj=(np.exp(-(dj/.00075)**2)*skn*(p[:,1]>1.4358)*(.85-.45*ss(1.462,1.492,p[:,1])))[:,None];col=col*(1-lj)+tone*np.array([.40,.42,.50])*lj;k[nk]=1
        # the lying sheet of hair takes the side view as it is; where the view has the ear, the hair's own tone
        pn=pt==16
        if pn.any():
            v9=[v for v in V if v['deg']==90][0];OZ,OY=D['panelframe'];uu=(157.8-(p[pn,2]-OZ)*612)*4;vv=(1057.8-(p[pn,1]+OY)*612)*4;c9=sample(v9['im'],uu,vv);sk9=sample(cv2.GaussianBlur(cv2.imread('j-sk2.png',0).astype('f4'),(0,0),1.2)[...,None],uu,np.minimum(vv,1038),cv2.INTER_LINEAR)[:,0]/255;beh=ss(.038,.033,p[pn,2])*ss(.004,.010,p[pn,2]);l9=lumi(c9);ed9=np.array([40,42,58.]);c9=np.where(((sk9>.08)|(l9>112))[:,None],lt_*.80,c9);e9=ss(.45,.75,sk9)[:,None]*(1-beh[:,None]);c9=c9*(1-e9)+np.array([48,50,66.])*e9;sh9=lt_*(.84+.05*ss(1.50,1.54,p[pn,1]))[:,None];c9=c9*(1-beh[:,None])+sh9*beh[:,None];inn9=ss(.2,-.1,n[pn,0]*np.sign(p[pn,0]))[:,None];col[pn]=c9*(1-inn9)+lt_*.62*inn9;k[pn]=1;print('panel painted',pn.sum(),'edge',((sk9>.25)|(l9>118)).mean().round(3))
        # past the eye's outer corner nothing of the lashes; the tail of hair has none of the scarf's green but in its tie
        ot_=(isk|(pt==7))&(pt!=15)&(ax_>.0462)&(ax_<.0600)&(p[:,1]>1.505)&(p[:,1]<1.5345)&(p[:,2]>.05)&(np.abs(lumi(col)-lumi(tone[None])[0])>10)&(uh[:,0]<.5);col[ot_]=tone
        gr_=(pt==0)&~isk&(p[:,2]<-.030)&(p[:,1]<1.512)&(p[:,1]>1.425)&(col[:,2]-col[:,1]<12)&~((np.abs(p[:,2]+.046)<.010)&(p[:,1]>1.488));lg_=lumi(col[gr_])[:,None]/max(lumi(lt_[None])[0],1);col[gr_]=lt_*np.clip(lg_,.72,1.12);print('lash ends off',ot_.sum(),'green off',gr_.sum())
        k[tp_]=1;print('cheek',tone.round(0),'hair',lt_.round(0),'side',(w_>.5).sum())
        og=face&okz&(rc_>92)&(lc_>105);col[og]=col[og]*.45+np.array([134,164,208.])*.55;print('flecks',bad_.sum(),'chips',hb_.sum(),'lid',og.sum())
    if who=='e' and sh=='body':
        # what no view of the painting shows: one consistent cloth, no stains
        un_=(k[:,0]<.5)&(pt==1)&~satx;rng_=np.random.RandomState(2);ix_=np.flatnonzero((pt==1)&~satx);ix_=ix_[rng_.rand(len(ix_))<1/60.];kt=cKDTree(np.c_[p[ix_],n[ix_]*.02]);uu_=np.flatnonzero(un_);md_=np.zeros((len(uu_),3))
        for s_ in range(0,len(uu_),200000):_,ii_=kt.query(np.c_[p[uu_[s_:s_+200000]],n[uu_[s_:s_+200000]]*.02],k=48,workers=2);md_[s_:s_+200000]=np.median(col[ix_][ii_],1)
        cu=col[uu_];lu,lm_=lumi(cu),lumi(md_);ru,rm=cu[:,2]-cu[:,0],md_[:,2]-md_[:,0];vm=(rm<24)&(lm_<190);cm_=(lm_>176)&(rm>22)&(rm<56);yu=p[uu_,1];nb_=(yu<.995)|(yu>1.085)
        bad_=nb_&((vm&((ru>25)|(lu<118)))|(cm_&((lu<150)|(ru>58)|(ru<14))));col[uu_[bad_]]=md_[bad_]
        rad_=(p-np.array([0,0,-.01]))*[1,0,1];rad_/=np.maximum(np.linalg.norm(rad_,axis=1,keepdims=True),1e-6);inw=ss(-.42,-.74,(n*rad_).sum(1))*(1-ss(.02,.3,kv_))
        lgx=np.hypot(np.abs(p[:,0])-.104,p[:,2]+.013)<.078;brn=((raw[:,2]-raw[:,0])>40)&(lumi(raw)<150);satn=sk_.query(p,distance_upper_bound=.03)[0]<.03;sk1=(pt==1)&(p[:,1]<.80)&(p[:,1]>.27)&~lgx&~satx&~(brn&satn);w_=(inw*sk1)[:,None];col=col*(1-w_)+np.array([158,168,193.])*w_
        cp1=(pt==1)&(p[:,1]>1.09)&(p[:,1]<1.30)&(np.hypot(p[:,0],p[:,2])>.095)&~satx;w_=(inw*cp1)[:,None];col=col*(1-w_)+np.array([128,120,146.])*w_
        rc_=raw[:,2]-raw[:,0];cc2=col[:,2]-col[:,0];cs_=(pt==1)&(p[:,1]>1.085)&(p[:,1]<1.335)&(np.hypot(p[:,0],p[:,2])>.10)&~satx&(rc_<20)&(lumi(raw)<172)&(cc2>28)&(lumi(col)>175);vk=(pt==1)&(p[:,1]>1.085)&(p[:,1]<1.335)&(cc2<27)&(lumi(col)<176)&(lumi(col)>135)&(rc_<22);ki=np.flatnonzero(vk);ki=ki[rng_.rand(len(ki))<.05];_,ii_=cKDTree(p[ki]).query(p[cs_],k=24,workers=2);col[cs_]=np.median(col[ki][ii_],1)
        rf_=(pt==1)&(p[:,1]>.262)&(p[:,1]<.40)&~lgx&(cc2<17)&((k[:,0]<.6)|(kv_<.6));col[rf_]=np.array([163,175,203.]);print('cape',cs_.sum(),'ruffle',rf_.sum())
        lg_=(pt==1)&lgx&(p[:,1]>.2665)&(p[:,1]<.47)&((lumi(raw)>140)|(p[:,1]>.285)|(np.hypot(np.abs(p[:,0])-.104,p[:,2]+.013)<.047));lsh=(.93+.07*ss(-.5,.6,n[lg_,2]*.8+n[lg_,0]*.4))*(1-.05*ss(.30,.40,p[lg_,1]));col[lg_]=np.array([186,200,232.])*lsh[:,None]
        def blot(z_,lim):
            ix=np.flatnonzero(z_);sb=ix[rng_.rand(len(ix))<1/14.];out=np.zeros(len(z_),bool);_,i3=cKDTree(np.c_[p[sb],n[sb]*.03]).query(np.c_[p[ix],n[ix]*.03],k=30,workers=2);out[ix]=np.median(lumi(col[sb])[i3],1)<lim;return out
        rz_=(pt==1)&~lgx&(p[:,1]>.262)&(p[:,1]<.425)&((n*rad_).sum(1)>-.15)&~satx;b1=(blot(rz_,186)|(rz_&(lumi(col)<150)))&(k[:,0]<.55);col[b1]=(np.array([188,201,228.])*(.95+.05*ss(-.4,.6,n[:,2]))[:,None])[b1]
        sz_=(pt==2)&~hnd&(p[:,1]>.862)&(x['part']==2);b2=blot(sz_,192)&((k[:,0]<.55)|(lumi(col)<176));col[b2]=(np.array([204,215,238.])*(.93+.07*ss(-.3,.6,n[:,1]*.4+n[:,2]*.6))[:,None])[b2];print('blots',b1.sum(),b2.sum())
        # her left sleeve behind bottle and scroll: the outer half's paint turned inward
        axs=np.interp(p[:,1],[.874,1.083,1.295],[.2145,.1565,.098]);sl2=(pt==2)&~hnd&(x['part']==2);zl=sl2&(p[:,0]>0)&(p[:,1]<1.03)&(p[:,0]<axs+.022)&(p[:,1]>.862);gd2=np.flatnonzero(sl2&(p[:,0]>axs+.022)&(lumi(col)>186)&(p[:,1]<1.06));qz=p[zl].copy();qz[:,0]=np.maximum(2*axs[zl]-qz[:,0],axs[zl]+.022);_,i4=cKDTree(p[gd2]).query(qz,k=5,workers=2);wz=(ss(.022,.004,p[zl,0]-axs[zl])*ss(1.03,.99,p[zl,1]))[:,None];col[zl]=col[zl]*(1-wz)+np.median(col[gd2][i4],1)*wz
        cu3=sl2&(p[:,1]<.892)&(p[:,1]>.862)&(lumi(col)<192);col[cu3]=[196,208,232.]
        # the ruffle's hidden folds under the hem above it
        rh=(pt==1)&(p[:,1]>.285)&(p[:,1]<.405)&(np.hypot(p[:,0],p[:,2])>.125)&((n*rad_).sum(1)>-.55)&~satx&(lumi(col)<190)&((k[:,0]<.5)|((p[:,2]>.06)&(n[:,1]<-.25)));col[rh]=(np.array([186,199,226.])*(.93+.07*ss(-.9,.2,n[:,1]))[:,None])[rh];print('fold',rh.sum(),'sleeve in',zl.sum())
        sl_=(pt==2)&~hnd&(k[:,0]<.6);ls_=lumi(col);rs_=col[:,2]-col[:,0];bs_=(sl_&((ls_<172)|(rs_>52)|(rs_<16)))|((pt==2)&~hnd&(ls_<158)&(p[:,1]>.862));sh2=(.93+.07*ss(-.3,.6,n[:,1]*.4+n[:,2]*.6))[:,None];col[bs_]=(np.array([204,215,238.])*sh2)[bs_];print('cleaned',bad_.sum(),bs_.sum())
        # both sleeves are of one cloth: the outer side's folds turned round the arm, the hem along the rim (user review 2026-12-23: stains inside and behind)
        s3=(x['part']==2)&~hnd;q3=p[s3];sd3=np.sign(q3[:,0]);yb=np.arange(.84,1.20,.02);zc3=np.array([(lambda v:.5*(np.quantile(v,.01)+np.quantile(v,.99)) if len(v)>20 else np.nan)(q3[np.abs(q3[:,1]-y_)<.012,2]) for y_ in yb]);ok3=np.isfinite(zc3);zc3=np.interp(q3[:,1],yb[ok3],zc3[ok3]);th3=np.degrees(np.arctan2(q3[:,2]-zc3,np.abs(q3[:,0])-np.interp(q3[:,1],[.874,1.083,1.295],[.2145,.1565,.098])));tb=np.rint(th3/7.5).astype(int)%48
        rim=np.zeros(len(q3))
        for g_ in(-1,1):
            r3=np.array([(q3[(sd3==g_)&(tb==j_),1].min() if ((sd3==g_)&(tb==j_)).any() else np.nan) for j_ in range(48)]);fi3=np.isfinite(r3);r3=np.interp(np.arange(48),np.flatnonzero(fi3),r3[fi3],period=48);r3=np.convolve(np.r_[r3[-3:],r3,r3[:3]],[.1,.2,.4,.2,.1],'same')[3:-3];u3=(th3%360)/7.5;j0=np.floor(u3).astype(int);f3=u3-j0;m3=sd3==g_;rim[m3]=(r3[j0%48]*(1-f3)+r3[(j0+1)%48]*f3)[m3]
        hd=q3[:,1]-rim;c3=col[s3];l3=lumi(c3);r3=c3[:,2]-c3[:,0];src=np.flatnonzero((sd3>0)&(np.abs(th3)<72)&(k[s3][:,0]>.5)&(hd>.022)&(q3[:,1]<1.115)&(r3>18)&(r3<41)&(l3>172));a3=np.abs(th3);tt=np.where(a3<=70,a3,70-(a3-70)*(70/110))*np.sign(th3);kt=cKDTree(np.c_[th3[src]*.00088,hd[src]]);d3,i3=kt.query(np.c_[tt*.00088,np.maximum(hd,.0225)],k=4,workers=2);w3=1/(d3+3e-4)**2;w3/=w3.sum(1,keepdims=True);n3=(c3[src][i3]*w3[...,None]).sum(1)
        up3=ss(1.075,1.112,q3[:,1])[:,None];n3=n3*(1-up3)+np.array([208,218,239.])*up3;n3*=(1-.045*ss(80,150,a3))[:,None];rl=np.exp(-((hd-.0004)/.0011)**2)[:,None];n3=n3*(1-.7*rl)+np.array([98,96,140.])*.7*rl;col[s3]=n3;k[s3]=1
        ln3=(x['part']==8)&(np.abs(p[:,0])>.10)&(p[:,1]<1.05);dp3=ss(.83,.95,p[ln3,1])[:,None];col[ln3]=np.array([160,171,198.])*(1-dp3)+np.array([118,126,158.])*dp3;k[ln3]=1;print('sleeves',s3.sum(),'from',len(src),'far',(d3[:,0]>.004).mean().round(3),'lining',ln3.sum())
    if who=='e' and sh=='head':
        # the new hair: painting laid round it by direction, front to side to back; what faces inward in shade
        G=pickle.load(open('e-shell.pkl','rb'));sel=x['part']==13;q=p[sel];m_=n[sel];xo=np.interp(q[:,1],G['x0'][0],G['x0'][1]);zo=np.interp(q[:,1],G['z0'][0],G['z0'][1]);dx,dz=q[:,0]-xo,q[:,2]-zo;TH_=np.degrees(np.arctan2(dx,dz));outw=(m_[:,0]*dx+m_[:,2]*dz)/np.maximum(np.hypot(dx,dz),1e-6)+np.maximum(0,m_[:,1])*ss(1.56,1.62,q[:,1])
        smp=lambda im_,u_,v_:sample(im_,np.asarray(u_)*4,np.asarray(v_)*4)
        uf,vf=156.4+q[:,0]*539.4,898.3-q[:,1]*539.4;vf=np.minimum(vf,159+.12*(vf-159));cf=smp(IMHR[0],uf,vf);vs_=903.1-q[:,1]*539.;vs_=np.minimum(vs_,157+.12*(vs_-157));us0=152.4-q[:,2]*539.;ub=152.4-G['B'](q[:,1])*539.-2.6
        cut_=115.;zc_=zo+np.hypot(dx,dz)*0;r120=us0
        a_=np.abs(TH_);rcut=np.interp(q[:,1],G['ry'][::-1],G['Rr'][:,int(np.argmin(np.abs(G['th']-cut_)))][::-1]);uc=152.4-(zo+np.cos(np.radians(cut_))*rcut)*539.;uL=np.where(a_<=cut_,us0,uc+(ub-uc)*np.clip((a_-cut_)/(180-cut_),0,1));uL=np.minimum(uL,ub)
        eg=np.interp(np.arange(0,220.),[0,45,57,64,72,79,86.5,93,97,100,102,105,108,110,120,130,138,145,157,166,219],[96,95,95.5,96.5,99,102,106,111,115.5,121,131,141,152,159,158.5,159,161,166,171,177,190]);eg=cv2.GaussianBlur(eg.astype('f4')[None],(0,0),4)[0];e_=np.interp(vs_,[0,40,60,75,90,105,120,138,145,157,166,219],[92,96,110,126,144,157,161,163,168,173,179,190])+2
        tR=np.clip((a_-64)/(180-64),0,1);z64=152.4-(zo+.45*np.hypot(dx,dz))*539.;u1=np.maximum(np.minimum(z64,125),e_);uR=u1+(ub-u1)*tR
        gy=.35*ss(1.63,1.50,q[:,1])+.65*ss(1.57,1.385,q[:,1]);ph=np.where(TH_<40,TH_+360,TH_);s_=ph-(78-36*ss(200,290,ph))*gy;rg=np.random.RandomState(5);y_=q[:,1];base_=np.array([200,202,225.]);dark_=np.array([74,79,116.]);edges=np.cumsum(np.r_[25.,rg.choice([6.,8.,11.,15.,20.],30,p=[.2,.25,.25,.2,.1])*rg.uniform(.85,1.15,30)]);ei=np.clip(np.searchsorted(edges,s_)-1,0,len(edges)-2);pw2=np.clip((s_-edges[ei])/(edges[ei+1]-edges[ei]),0,1);tone=rg.uniform(.955,1.02,len(edges))[ei]
        shine=np.exp(-((y_-1.545-.008*np.sin(s_*.21)-.006*np.sin(s_*.53+1))/.016)**2);cR=np.tile(base_,(len(q),1))*(tone*(1.02-.07*ss(.35,1.,pw2)-.02*ss(.22,0,pw2)+.035*shine)*(1-.17*ss(1.455,1.375,y_)))[:,None]
        for k_ in range(84):
            maj=k_<len(edges);c0=edges[k_] if maj else rg.uniform(25,330)
            if maj:y1,y0_=rg.uniform(1.57,1.625),rg.uniform(1.375,1.43)
            else:y1=rg.uniform(1.44,1.61);y0_=y1-rg.uniform(.05,.14)
            wd_=rg.uniform(.55,1.05) if maj else rg.uniform(.3,.6);dp=rg.choice([.3,.5,.8,.92]) if maj else rg.uniform(.2,.5);dd=np.abs(s_-c0-(0 if maj else rg.uniform(.8,2.4))*np.sin((y_-1.4)*34+k_));ym=(y0_+y1)/2;wloc=wd_*(.35+.65*ss(y0_,ym,y_)*ss(y1,ym,y_));a_l=dp*(1-ss(wloc*.5,wloc*1.3,dd))*ss(y0_,y0_+.03,y_)*ss(y1,y1-.03,y_);cR=cR*(1-a_l[:,None])+dark_*a_l[:,None]
        mL=ss(106,124,TH_)[:,None];cs_=np.where((TH_>0)[:,None],smp(IMHR[90],uL,vs_)*(1-mL)+cR*mL,cR);wf=np.where(TH_>0,1-ss(34,42,TH_),1-ss(50,61,-TH_))[:,None];co=cf*wf+cs_*(1-wf);fc_=np.maximum(m_[:,2]*wf[:,0],np.abs(m_[:,0])*(1-wf[:,0])*(TH_>0));tw=((1-ss(.20,.46,fc_))*ss(1.50,1.545,q[:,1])*(TH_>-61))[:,None];co=co*(1-tw)+cR*tw
        inn_=(1-ss(-.25,.05,outw))[:,None];
        a4=np.radians(40);u4,v4=V[1]['cx']+(q[:,0]*np.cos(a4)-q[:,2]*np.sin(a4))*540,V[1]['cy']-q[:,1]*540;c45=smp(IMHR[45],u4,v4);far=(TH_<-8)&(TH_>-120)|(TH_>144)|(TH_<-150);sd9=smp(IMHR[90],us0,vs_);wa=(1-ss(94,100,us0))*(1-ss(110,118,vs_));ci=np.where(far[:,None],(sd9*wa[:,None]+c45*(1-wa[:,None]))*.95,cf*.97);lo_l=lumi(ci);ci=np.where((lo_l<105)[:,None],ci*0+np.array([140,142,158.]),ci);co=co*(1-inn_)+ci*inn_;col[sel]=co
        st_=x['part']==11;ld=np.array([.3,.6,.7]);ld/=np.linalg.norm(ld);l_=ss(-.35,.15,n[st_]@ld)[:,None];hq_=(x['part']==13)&(p[:,2]>.0)&(k[:,0]>.9);lq_=lumi(col[hq_]);lt_=np.median(col[hq_][lq_>np.percentile(lq_,60)],0);print('strand tone',lt_.round(0));col[st_]=lt_*np.array([.885,.875,.905])*(1-l_)+lt_*l_;rd_=(p-np.array([0,0,-.01]))*[1,0,1];rd_/=np.maximum(np.linalg.norm(rd_,axis=1,keepdims=True),1e-6);inn=(x['part']==13)*ss(-.05,-.40,(n*rd_).sum(1))*ss(.012,.034,p[:,2])*ss(1.375,1.40,p[:,1]);rg3=np.random.RandomState(11);thd=np.degrees(np.arctan2(p[:,0],p[:,2]+.01))+7*np.sin((p[:,1]-1.45)*17);ce_=np.cumsum(rg3.uniform(6.,13.,40))-200;ln_=np.zeros(len(p))
        for c_,w3,a3 in zip(ce_,rg3.uniform(.35,.8,40),rg3.uniform(.18,.55,40)):ln_=np.maximum(ln_,a3*np.exp(-((thd-c_)/w3)**2))
        inn=inn[:,None];icol=lt_*np.array([.82,.805,.845])*(1-.12*ss(1.56,1.42,p[:,1]))[:,None];icol=icol*(1-ln_[:,None])+np.array([112,100,138.])*ln_[:,None];col=col*(1-inn)+icol*inn;ed_=ss(.55,.95,np.hypot(n[:,1],n[:,2]))*(x['part']==11)*(np.abs(p[:,0])>.05)*(p[:,2]<.075)*(p[:,1]<1.50);ed_=(.42*ed_)[:,None];col=col*(1-ed_)+np.array([122,108,146.])*ed_;print('inside of the hair',(inn>.5).sum());k[sel|st_]=1
    if who=='e' and sh=='body':
        k2=np.clip(cl*1.2,0,1)[:,None]*(pt<3)[:,None]*(1-k);k2=np.where(MI_[:,None],1,k2);col=col*(1-k2)+base*k2
    if who=='e' and sh=='body':
        # the pleats go on up under the sleeve, from where the painting shows them, narrowing toward the waist
        th=np.degrees(np.arctan2(p[:,0],p[:,2]-.01));ou=(n[:,0]*p[:,0]+n[:,2]*(p[:,2]-.01))>.02
        src_=(pt==1)&ou&(p[:,1]>.575)&(p[:,1]<.64)&(FLV_>-1);bi=np.rint((th+180)*2).astype(int)%720;pr=np.zeros((720,3));ct_=np.bincount(bi[src_],minlength=720)
        for k_ in range(3):pr[:,k_]=np.bincount(bi[src_],col[src_][:,k_],720)
        for _ in range(3):pr=pr+np.roll(pr,1,0)*.5+np.roll(pr,-1,0)*.5;ct_=ct_+np.roll(ct_,1)*.5+np.roll(ct_,-1)*.5
        pr/=np.maximum(ct_,1e-6)[:,None];tz=zone&(p[:,1]<.90)&ou;w_=(edge_all*(1-ss(.845,.872,p[:,1])))[:,None]*tz[:,None];sh_=1-.13*ss(.79,.862,p[:,1])[:,None]
        f=(th+180)*2;i0=np.floor(f).astype(int);fr_=(f-i0)[:,None];cc_=pr[i0%720]*(1-fr_)+pr[(i0+1)%720]*fr_;w_=w_*(1-k);col=col*(1-w_)+cc_*sh_*w_;print('pleats',int((w_>.5).sum()),'bins empty',int((ct_<1).sum()))
    if who=='e' and sh=='head':
        # the braid's far side: its own soft weave, not the front's ink drawn round the corner
        bz=(x['part']==9)&~gb_;wq=(ss(.45,.20,n[:,2])*ss(.35,.10,n[:,0])*bz)[bz][:,None];q=p[bz];vb=898.3-q[:,1]*539.4
        BL_=np.array([(147,112),(153,106),(165,96),(172,95),(188,96),(206,93),(221,93),(241,98),(257,100),(271,92),(291,87),(309,93),(321,105)],float);BR_=np.array([(147,137),(162,135.5),(170,133),(189,131),(205,130),(223,123),(248,116),(266,119),(288,125),(312,120),(322,119)],float);bl=np.interp(vb,BL_[:,0],BL_[:,1]);br=np.interp(vb,BR_[:,0],BR_[:,1])
        hb=np.round(q[:,1]/.012).astype(int);hb-=hb.min();ct_=np.bincount(hb);zc=np.interp(np.arange(len(ct_)),np.flatnonzero(ct_>20),(np.bincount(hb,q[:,2])/np.maximum(ct_,1))[ct_>20])[hb];xc=(bl+br)/2;xm=(xc-156.4)/539.4
        an=np.degrees(np.arctan2(q[:,0]-xm,q[:,2]-zc));fa=np.where(np.abs(an)>58,np.sign(an)*(116-np.abs(an)),an);ub_=xc+(br-bl)/2*.84*np.sin(np.radians(fa))/np.sin(np.radians(58));cb=sample(V[0]['im'],ub_*4,np.clip(vb,150,319)*4);sh9=(.90+.10*ss(-.6,.3,n[bz][:,2]))[:,None];col[bz]=col[bz]*(1-wq)+cb*sh9*wq
    if who=='e' and sh=='head':wb=(col.min(1)>234)&(x['part']!=0)&(x['part']!=7);col[wb]=[206,208,229.]
    if who=='e' and sh=='body':wb=(col.min(1)>236)&(pt!=3);col[wb]=[204,214,238.]
    if who=='e' and sh=='body' and os.environ.get('HANDS','new')!='old':
        import hand as HND
        hm_=x['part']==10;tn_=np.load('e-tone.npy') if os.path.exists('e-tone.npy') else np.array([198,212,243.]);col[hm_]=HND.paint(p[hm_],n[hm_],tn_);k[hm_]=1;print('hands',hm_.sum(),tn_.round(0))
    mem('end')
    img=np.zeros((S0,S0,3),'f4');img[on]=col;mk=on.astype('f4')
    for _ in range(24):
        a=cv2.blur(img*mk[...,None],(3,3));b=cv2.blur(mk,(3,3));f=(mk<.5)&(b>1e-4);img[f]=a[f]/b[f][:,None];mk[f]=1
    img[mk<.5]=np.median(img[on],0);cv2.imwrite(f'{who}-tex-{sh}.png',img.clip(0,255).astype('u1'));cv=np.zeros((S0,S0),'u1');cv[on]=(k[:,0]*255);cv2.imwrite(f'{who}-cov-{sh}.png',cv);print(sh,'covered',(k>.5).mean().round(3),round(time.time()-t0))
