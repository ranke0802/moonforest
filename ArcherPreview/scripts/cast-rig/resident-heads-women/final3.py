# final3.py : body, bow and the head with its loose hair, ready to pack. The mirrored side is held as her left side was; where the old plait lay, as the right one is, joint for joint. -> w/bin-b4
from base import *
import pickle
from scipy.spatial import cKDTree
q=pickle.load(open('w/herbalist-l3.pkl','rb'));names=q['names'];P,N,U,W,F,mir=q['P'],q['N'],q['U'],q['W'],q['F'],q['mirror'];swap=[names.index(n.replace('Right','#').replace('Left','Right').replace('#','Left')) for n in names]
d=pickle.load(open('w/herbalist-full.pkl','rb'));b=d['parts']['body'];P0=b['P'].astype(float);W0=np.zeros((len(P0),len(names)));np.add.at(W0,(np.repeat(np.arange(len(P0)),4),b['J'].ravel()),b['W'].ravel())
pl=pickle.load(open('w/herbalist-plait.pkl','rb'));t=cv2.imread('w/herbalist-body2.png');bad=np.zeros(len(P0),bool);bad[b['F'][pl['old']].ravel()]=1
u=np.unique(F[mir]);Pm=P[u]*[-1,1,1];Nm=N[u]*[-1,1,1];Wr=W[u][:,swap];tl=cKDTree(P0[(P0[:,0]>-.02)&~bad]);il=np.flatnonzero((P0[:,0]>-.02)&~bad);dd,j=tl.query(Pm,k=6);g=np.exp(-(dd/.006)**2)+1e-9;Wl=(W0[il][j]*g[...,None]).sum(1)/g.sum(1)[:,None]
db=cKDTree(P0[bad]).query(Pm)[0];ribbon=(P0[:,0]>.24)&(P0[:,1]>1.08)&(P0[:,1]<1.40)&(P0[:,2]>.0);dr=cKDTree(P0[ribbon]).query(Pm)[0];k=ss(.0035,.010,dd[:,0]);k=np.maximum(k,1-ss(.015,.05,np.minimum(db,dr)));hand=np.array(['Hand' in n for n in names]);k=np.where(Pm[:,1]<1.08,np.where(dd[:,0]<.012,0,k),k);on0=np.abs(Pm[:,0])<1e-7;Wx=Wl*(1-k)[:,None]+Wr*k[:,None]
# even it a little over the surface, or the two kinds of hold would crease
tm=cKDTree(Pm);dn,jn=tm.query(Pm,k=14);gw=np.exp(-(dn/.018)**2)*np.clip((Nm[jn]*Nm[:,None]).sum(-1),.05,1)
for _ in range(4):
    m_=(k*(1-k)*4).clip(0,1);m_=np.maximum(m_,ss(.0,.2,k)*.5);Wx=Wx*(1-m_)[:,None]+m_[:,None]*(Wx[jn]*gw[...,None]).sum(1)/gw.sum(1)[:,None]
Wx[on0]=W[u][on0];print('mirrored corners',len(u),'held as the right one',int((k>.5).sum()))
to=np.full(len(P),-1);to[u]=np.arange(len(u))+len(P);Fa=np.r_[F,to[F[mir]][:,[0,2,1]]];Pa=np.r_[P,Pm];Na=np.r_[N,Nm];Ua=np.r_[U,U[u]];Wa=np.r_[W,Wx]
# the cloth of her left shoulder and arm gives way under the plait that lies on it (the hair stays where it is): three millimetres deep at most in the hair, softly round it
from thinlib import apart
PT=pl['P'][pl['F']].astype(float);tn=np.cross(PT[:,1]-PT[:,0],PT[:,2]-PT[:,0]);tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-15;pc=cKDTree(PT.mean(1));L_=np.arange(len(P),len(Pa));cand=L_[(pc.query(Pa[L_])[0]<.05)&(Pa[L_][:,1]>1.30)];_,wc=weld(Pa,2e-6);from plait import curve;s_,C_,T_,wd_,dp_=curve();tc_=cKDTree(C_)
for it in range(10):
    X_=Pa[cand];j=tc_.query(X_)[1];rel_=X_-C_[j];n_=Na[cand]
    # how far along the cloth's own outward way the hair's surface lies: seen from the cloth, the lowest hair over it and how much of it is under
    o_=X_-n_*.04;hitd=np.full(len(X_),9.)
    e1=PT[:,1]-PT[:,0];e2=PT[:,2]-PT[:,0];idx=pc.query(X_,k=60)[1]
    for a in range(60):
        t_=idx[:,a];p_=np.cross(n_,e2[t_]);de=(e1[t_]*p_).sum(1);de=np.where(np.abs(de)<1e-14,1e-14,de);q_=o_-PT[t_,0];u_=(q_*p_).sum(1)/de;r_=np.cross(q_,e1[t_]);v_=(n_*r_).sum(1)/de;z_=(e2[t_]*r_).sum(1)/de;ok=(u_>=0)&(v_>=0)&(u_+v_<=1)&(z_>0);hitd=np.where(ok&(z_<hitd),z_,hitd)
    sink=np.clip(.04-hitd-.003,0,.02)     # the hair's lowest skin lies so far under the cloth
    if sink.max()<4e-4:break
    ts_=cKDTree(X_);dd_,jj=ts_.query(X_,k=16);g_=np.exp(-(dd_/.012)**2);mv=np.maximum(sink,((sink[jj]*g_).max(1)))*.6;um=np.zeros(wc.max()+1);np.maximum.at(um,wc[cand],mv);Nw_=np.zeros((wc.max()+1,3));np.add.at(Nw_,wc[cand],n_);Nw_/=np.linalg.norm(Nw_,axis=1,keepdims=True)+1e-15;edge_=np.zeros(wc.max()+1,bool);edge_[wc[np.setdiff1d(np.arange(len(Pa)),L_)]]=1;um[edge_]=0
    ch=np.isin(wc,wc[cand]);Pa[ch]-=(Nw_[wc]*um[wc][:,None])[ch]
print('cloth under the plait: moved most mm %.1f, hair still deeper by %.1f'%(np.linalg.norm(Pa[L_]-Pm,axis=1).max()*1000,sink.max()*1000))
# where the two halves meet at the belt the left lower part lies under: both sides of a place are held alike
ji=np.argsort(-Wa,1)[:,:4];wi=np.take_along_axis(Wa,ji,1);wi=np.where(wi<.015,0,wi);wi/=wi.sum(1,keepdims=True);ji=np.where(wi>0,ji,0)
B=dict(P=Pa,N=Na,U=Ua,J=ji,W=wi,F=Fa,rim=np.zeros(len(Pa),bool))
H=pickle.load(open('w/herbalist-jht20000.pkl','rb'));h=H['parts']['head'];tl_=pickle.load(open('w/herbalist-rb.pkl','rb'))['tail'];t4=H['tile'];Mg=.02;uv=t4[0]+(t4[1]-t4[0])*tl_['U'][:,:1]+(t4[3]-t4[0])*((tl_['U'][:,2]+Mg+tl_['U'][:,1]*(1-2*Mg))/2)[:,None];o=np.argsort(-tl_['W'],1)[:,:4];n0=len(h['P']);n1=len(uv)
add=dict(P=tl_['P'],N=tl_['N'],U=uv,J=o,W=(lambda v:v/v.sum(1,keepdims=True))(np.take_along_axis(tl_['W'],o,1)),rim=np.zeros(n1,bool),raw=np.zeros((n1,3)))
for k_ in add:h[k_]=np.concatenate([h[k_],add[k_].astype(h[k_].dtype)])
h['F']=np.concatenate([h['F'],tl_['F']+n0]);h['kind']=np.concatenate([h['kind'],np.full(len(tl_['F']),'back hair ',object)]);pickle.dump(H,open('w/herbalist-j4.pkl','wb'));os.system('cp w/herbalist-jht20000.png w/herbalist-j4.png')
os.makedirs('w/bin-b4',exist_ok=True)
for kk,p in(('body',B),('head',h)):
    for k_,ty in dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4').items():
        v=np.asarray(p[k_]);R_=16384 if kk=='head' else 8192;v=np.round(v.astype(float)*R_)/R_ if k_=='P' else v;np.ascontiguousarray(v,ty).tofile('w/bin-b4/%s.%s'%(kk,k_))
pickle.dump(dict(parts=dict(body=B),names=d['names'],C=d['C'],S=d['S'],at=d['at']),open('w/herbalist-b4.pkl','wb'));print('body triangles',len(Fa),'corners',len(Pa),'head',len(h['F']))
