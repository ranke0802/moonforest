# jclean.py : small flaws on Joachim (2026-12-23). The scarf: brown streaks and specks in its green take the green beside them, a thorn that stood out of its rim at the
# nape goes down into it and the gap beside it is closed. The green of the hair band had run down his tail of hair. Thumb tips that wore the scarf's paint wear the glove's.
# Once per mesh. In and out: j-mesh.pkl, j-tex-body.png, j-tex-head.png
import pickle,numpy as np,cv2
from scipy.spatial import cKDTree
from wrapmap import texmap,places
M=pickle.load(open('j-mesh.pkl','rb'));B,Hd=M['body'],M['head'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));D=pickle.load(open('j-rig.pkl','rb'));nm=list(D['name'])
if B.get('jclean'):raise SystemExit('done before')
keys=[q for q,v in B.items() if hasattr(v,'shape') and v.shape[:1]==B['P'].shape[:1] and q not in('V','F')]
def near(p,c,ok,bad,k=24):
    t=cKDTree(p[ok]);d,i=t.query(p[bad],k=k);w=1/(d+.0015)**2;return (c[ok][i]*w[...,None]).sum(1)/w.sum(1)[:,None]
def feather(W,sel,m,px=1.):
    g=np.zeros((W,W),'f4');g[sel]=m;g=cv2.GaussianBlur(cv2.dilate(g,np.ones((3,3))),(0,0),px);return g[sel]
# ---- the scarf's paint
T=cv2.imread('j-tex-body.png');W=T.shape[0];fid,bar,inn,_=texmap(B,W);pos=places(B,fid,bar);uvm=(B['uv'][B['i']].mean(1)*W).astype(int).clip(2,W-3);c0=np.stack([cv2.boxFilter(T.astype('f4'),-1,(5,5))[uvm[:,1],uvm[:,0]]])[0];olive=(c0[:,1]>c0[:,0]+9)&(c0[:,1]>c0[:,2]-13);cc=B['P'][B['i']].mean(1)
kt=cKDTree(cc[olive&(cc[:,1]>1.28)]);dn,_i=kt.query(cc,k=6);lot=olive|((dn[:,5]<.016)&(cc[:,1]>1.36))
sc=(fid>=0)&lot[np.maximum(fid,0)]&(pos[...,1]>1.30);p=pos[sel:=sc].astype(float);c=T[sel].astype(float);L=c@np.array([.114,.587,.299]);b,g,r=c.T;green=(g>b+7)&(g>r-14)&(L>58)&(L<138);loc=cv2.boxFilter(T.astype('f4')@np.array([.114,.587,.299],'f4'),-1,(61,61))[sel];bad=~green|(L<loc-26)|(L>loc+30)
f=feather(W,sel,bad*1.,1.2);bad2=f>.12;ok=green&~bad2;print('scarf',sel.sum(),'texels, specks',bad.sum());idx=np.flatnonzero(ok)[::3];okm=np.zeros(len(p),bool);okm[idx]=1;c[bad2]=c[bad2]*(1-np.clip(f[bad2]*1.6,0,1))[:,None]+near(p,c,okm,bad2)*np.clip(f[bad2]*1.6,0,1)[:,None];O=T.copy();O[sel]=c.clip(0,255).astype('u1')
# plain texels to point at: the glove's and the scarf's
def plain(col,mask):
    q=np.argwhere(mask&(fid>=0)&inn);e=O.astype(float);sd=cv2.boxFilter((e-cv2.boxFilter(e,-1,(9,9)))**2,-1,(9,9)).sum(2);s_=np.abs(e[q[:,0],q[:,1]]-col).sum(1)+sd[q[:,0],q[:,1]]*2;y,x=q[np.argmin(s_)];return np.array([(x+.5)/W,(y+.5)/W]),O[y,x]
hand=sum(B['W'][:,i] for i,q in enumerate(nm) if 'Hand' in q)[B['i']].mean(1);gl,gc=plain(np.array([57,62,84.]),np.isin(fid,np.flatnonzero(hand>.8)));gr,rc=plain(np.median(c[ok],0),sc&np.isin(fid,np.flatnonzero(olive)));print('glove',gc,'scarf',rc)
def repaint(S,faces,uv):
    v=S['i'][faces];o=len(S['P']);u,ix=np.unique(v,return_inverse=True)
    for q in keys:S[q]=np.concatenate([S[q],S[q][u]])
    S['uv'][o:]=uv;S['i']=S['i'].copy();S['i'][faces]=o+ix.reshape(-1,3)
# ---- thumb tips
K=8;bc_=np.array([(a,b,K-a-b) for a in range(K+1) for b in range(K+1-a)],float)/K;su=np.clip((np.einsum('kc,tcx->tkx',bc_,B['uv'][B['i']])*W).astype(int),0,W-1);sm=O[su[...,1],su[...,0]].astype(int);off=(np.abs(sm-np.array([57,62,84])).sum(2)>62)|(sm[...,1]>sm[...,2]-10);tip=(hand>.6)&(cc[:,1]>.755)&(cc[:,1]<.812)&(np.abs(cc[:,0])<.228)&(np.abs(cc[:,0])>.172)&(cc[:,2]>.055)&(off.mean(1)>.03);print('thumb faces',tip.sum(),'right',(tip&(cc[:,0]<0)).sum());repaint(B,np.flatnonzero(tip),gl)
# ---- the thorn at the nape
P=B['P'];v=(np.abs(P[:,0]+.006)<.016)&(P[:,2]>-.070)&(P[:,2]<-.040)&(P[:,1]>1.4725)&(P[:,1]<1.50);print('thorn corners',v.sum(),'highest',P[v,1].max().round(4) if v.any() else '');dy=np.maximum(0,P[v,1]-1.4725)
for q in('P','rest'):B[q][v,1]-=dy*.92
cc=B['P'][B['i']].mean(1);th=v[np.minimum(B['i'],len(v)-1)].any(1)&(B['i']<len(v)).all(1);repaint(B,np.flatnonzero(th),gr)
a=np.linspace(-.019,.008,5);yy=np.array([1.4655,1.458,1.446]);X,Y=np.meshgrid(a,yy);q=np.stack([X,Y,np.interp(X,[-.024,-.005,.014],[-.0395,-.0415,-.0395])+0*Y],-1).reshape(-1,3);f=np.array([t for i in range(2) for k in range(4) for t in([i*5+k,i*5+k+1,i*5+5+k],[i*5+k+1,i*5+6+k,i*5+5+k])]);n=np.tile([0,.1,-.995],(len(q),1));e=q[f];gg=np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]);f=np.where(((gg*n[f].mean(1)).sum(1)<0)[:,None],f[:,::-1],f);kt=cKDTree(B['P'][v.nonzero()[0]] if v.any() else B['P']);src=(v.nonzero()[0] if v.any() else np.arange(len(P)))[kt.query(q)[1]];o=len(B['P'])
for k_ in keys:B[k_]=np.concatenate([B[k_],B[k_][src]])
B['P'][o:]=q;B['rest'][o:]=q;B['N'][o:]=n;B['uv'][o:]=gr;B['i']=np.vstack([B['i'],f+o]).astype(B['i'].dtype)
# ---- the band's green on his tail of hair
T2=cv2.imread('j-tex-head.png');W2=T2.shape[0];fd,br,_a,_b=texmap(Hd,W2);ps=places(Hd,fd,br);zone=(fd>=0)&(ps[...,2]<-.012)&(ps[...,1]<1.512)&(ps[...,1]>1.35)&(ps[...,0]>.012);p=ps[zone].astype(float);c=T2[zone].astype(float);b,g,r=c.T;gn=(g>b+12)&(g>r-16)&(c.mean(1)>50);top=p[gn];print('green on the head',gn.sum(),'from',top.min(0).round(3),'to',top.max(0).round(3));knot=np.median(top[top[:,2]>np.percentile(top[:,2],60)],0);far=np.linalg.norm(p-knot,axis=1);print('knot at',knot.round(3));brown=~gn&(r>g+10)&(c.mean(1)<110);bad=gn&(far>.0125);f=feather(W2,zone,bad*1.,1.);m=(f>.15)&(far>.0115);w=np.clip(f[m]*1.7,0,1)[:,None];okm=np.zeros(len(p),bool);okm[np.flatnonzero(brown&(f<.05))[::2]]=1;c[m]=c[m]*(1-w)+near(p,c,okm,m)*w;print('back to hair',bad.sum());O2=T2.copy();O2[zone]=c.clip(0,255).astype('u1')
B['jclean']=1;pickle.dump(M,open('j-mesh.pkl','wb'));cv2.imwrite('j-tex-body.png',O);cv2.imwrite('j-tex-head.png',O2);print('body now',len(B['P']),len(B['i']))
