# test6.py : the nets as they are packed (w/bin-6), in the six clips as the game plays them and turned by hand: what goes through what, deepest mm; and how far the hair lies from the raw generated head
src=open('swing.py').read().split("if __name__=='__main__':")[0];exec(src)
q=pickle.load(open('w/herbalist-j6.pkl','rb'));kl=q['kl'];rd=lambda k,e,t,n:np.fromfile('w/bin-6/%s.%s'%(k,e),t).reshape(-1,n)
h=dict(P=rd('head','P','f4',3).astype(float),J=rd('head','J','u2',4),W=rd('head','W','f4',4),F=rd('head','F','u4',3).astype(int));b=dict(P=rd('body','P','f4',3).astype(float),J=rd('body','J','u2',4),W=rd('body','W','f4',4),F=rd('body','F','u4',3).astype(int));assert len(kl)==len(h['F'])
cloth=np.concatenate([b['F'][:f0],b['F'][f0+nb:]]);cloth=cloth[b['P'][cloth][...,1].mean(1)>.9];Wb,Wh=full(b),full(h);m=h['P'][h['F']].mean(1);S=dict(plait=eg(h['F'][kl==3]),loose=eg(h['F'][kl==4]),hair=eg(h['F'][(kl==0)&(m[:,1]<1.66)&~((np.abs(m[:,0])<.055)&(m[:,2]<.05)&(m[:,1]<1.592))]),bow=eg(h['F'][kl==2]),neck=eg(h['F'][(kl==1)&(m[:,1]<1.60)]));e2=eg(b['F'][f0:f0+nb]);neckT=h['F'][(kl==1)&(m[:,1]<1.62)&(m[:,2]<.12)&(m[:,1]>1.55)]
for name,L in poses_(1):
    r={}
    for M in L:
        B=put(b['P'],Wb,M);H=put(h['P'],Wh,M);T=B[cloth]
        for k,e in S.items():r[k]=max(r.get(k,0),deep(H[e[:,0]],H[e[:,1]],T)[0])
        r['bow2']=max(r.get('bow2',0),deep(B[e2[:,0]],B[e2[:,1]],T)[0]);e=S['plait'];r['plait/neck']=max(r.get('plait/neck',0),deep(H[e[:,0]],H[e[:,1]],H[neckT])[0])
    print('%-21s'%name,' '.join('%s %.1f'%(k,v) for k,v in r.items()),flush=True)
