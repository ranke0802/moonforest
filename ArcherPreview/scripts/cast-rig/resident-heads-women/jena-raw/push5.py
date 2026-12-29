# push5.py : plait, small bow and loose hair out of the cloth in every moment of the six clips: the way as a whole gives, ring by ring, softly along its length. Over w/herbalist-plait4.pkl, -b7.pkl, -rb4.pkl (plait4.py makes them anew)
src=open('swing.py').read().split("if __name__=='__main__':")[0];exec(src)
from plait import curve
pl=pickle.load(open('w/herbalist-plait4.pkl','rb'));tl=rb['tail'];s,C,T,wd,dp=curve();L=s[-1];Wb=full(b);Wp=full(pl);vb=np.unique(b['F'][f0:f0+nb]);K1,dn=rb['K'],rb['down']
A=np.concatenate([pl['P'],tl['P'],b['P'][vb]]).astype(float);WA=np.concatenate([Wp,tl['W'],Wb[vb]]);n1,n2=len(pl['P']),len(tl['P']);ix=np.full(len(b['P']),-1);ix[vb]=np.arange(len(vb))+n1+n2
E=np.concatenate([eg(pl['F']),eg(tl['F'])+n1,ix[eg(b['F'][f0:f0+nb])]]);sa=np.concatenate([pl['s']*L,L+np.clip((tl['P']-K1)@dn,0,.2),np.full(len(vb),L)]);grid_=np.linspace(0,L+.2,120);D=np.zeros((120,3));free=ss(.03,.07,grid_)
fr=[(c,M) for c,q in poses_(3) for M in q][:0];fr=[(c,M) for c,q in poses_(3) if c in PL for M in q];cl=[put(b['P'].astype(float),Wb,M)[cloth] for c,M in fr];ALLOW=.0012;use=(sa>.035)
best=(9e9,D)
for it in range(14):
    P=A+np.stack([np.interp(sa,grid_,D[:,i]) for i in range(3)],1);need=np.zeros((120,3));mag=np.zeros(120);worst={}
    for (c,M),Tc in zip(fr,cl):
        X=put(P,WA,M);r=who(X[E[:,0]],X[E[:,1]],Tc)
        if not len(r):continue
        i=r[:,0].astype(int);t=r[:,1].astype(int);w=r[:,2];n=np.cross(Tc[t][:,1]-Tc[t][:,0],Tc[t][:,2]-Tc[t][:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;a_,b_=E[i,0],E[i,1];d_=((X[b_]-X[a_])*n).sum(1);inn=np.where(d_>0,a_,b_);dp_=np.abs(d_)*np.minimum(w,1-w);ok=use[inn];
        if not ok.any():continue
        k=dp_[ok].argmax();worst[c]=max(worst.get(c,0),dp_[ok].max()*1000)
        for g in np.unique(np.searchsorted(grid_,sa[inn[ok]])):
            q=np.flatnonzero(ok)[np.searchsorted(grid_,sa[inn[ok]])==g];z=q[dp_[q].argmax()];v=dp_[z]-ALLOW
            if v<=mag[g]:continue
            Lm=np.einsum('j,jab->ab',WA[inn[z]],M)[:3,:3];nn=n[q].mean(0);nn/=np.linalg.norm(nn)+1e-9;mag[g]=v;need[g]=np.linalg.solve(Lm.T,nn)*v
    print(it,{c[:6]:round(float(v),1) for c,v in worst.items()},'moved %.1f mm'%(np.linalg.norm(D,axis=1).max()*1000),flush=True)
    if sum(worst.values())+3*max(worst.values(),default=0)<best[0]:best=(sum(worst.values())+3*max(worst.values(),default=0),D.copy())
    if mag.max()<=1e-4:break
    G=np.exp(-((grid_[:,None]-grid_[None])/.022)**2);w=G*(mag>0)[None]*mag[None];st=(w@need)/np.maximum(w.sum(1),1e-9)[:,None];am=(G*mag[None]).max(1);st=st/np.maximum(np.linalg.norm(st,axis=1),1e-9)[:,None]*am[:,None];D+=(.7 if it<7 else .35)*st*free[:,None]
D=best[1];print('taken',best[0]);P=A+np.stack([np.interp(sa,grid_,D[:,i]) for i in range(3)],1);pl['P']=P[:n1].astype(pl['P'].dtype);tl['P']=P[n1:n1+n2]
def vn(P,F,old):
    _,w=weld(P,1e-7);f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);n=np.stack([np.bincount(w[F].ravel(),np.repeat(f[:,i],3),w.max()+1) for i in range(3)],1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-15;n=n[w];return n*np.sign((n*old).sum(1,keepdims=True)+1e-12)
pl['D']=(grid_,D);pickle.dump(pl,open('w/herbalist-plait4p.pkl','wb'));tl['N']=vn(np.asarray(tl['P'],float),tl['F'],tl['N']);b['P'][vb]=P[n1+n2:];rb['tail']=tl;pickle.dump(rb,open('w/herbalist-rb4p.pkl','wb'));BD=pickle.load(open('w/herbalist-b7.pkl','rb'));BD['parts']['body']=b;pickle.dump(BD,open('w/herbalist-b8.pkl','wb'));print((D[::8]*1000).round(1))
