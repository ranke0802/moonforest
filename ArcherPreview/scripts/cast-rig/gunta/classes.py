from body import *
c=cols(B);b,g,r=c[...,0],c[...,1],c[...,2];l=c@np.array([.114,.587,.299]);sk=((r-g>22)&(r-b>45)&(l>100)).mean(1);P=B.P[B.F].mean(1);h=[i for i,n in enumerate(B.names) if n.endswith('Head') or 'HeadTop' in n or 'headfront' in n];hd=(B.W*np.isin(B.J,h)).sum(1);hf=hd[B.F].mean(1);nk=(B.W*(B.J==B.names.index('mixamorig:Neck'))).sum(1)[B.F].mean(1)
np.savez('/home/claude/gunta/g/cls.npz',sk=sk,hf=hf,nk=nk)
for y in range(1300,1520,15):
    q=np.abs(P[:,1]*1000-y)<7.5;s=q&(sk>.5)&(np.abs(P[:,0])<.12)
    if s.any():print(y,'tri',q.sum(),'skin',s.sum(),'x',int(P[s][:,0].min()*1000),int(P[s][:,0].max()*1000),'z',int(P[s][:,2].min()*1000),int(P[s][:,2].max()*1000),'head w',hf[s].mean().round(2),'neck w',nk[s].mean().round(2))
F0=B.F
def show(keep,name):
    B.F=F0[keep];r=[view(B,y,.42,1.44,900,shade=.25,pitch=p,ink=True) for y,p in((0,0),(0,25),(90,0),(-90,0),(0,60),(180,30))];cv2.imwrite(name,np.concatenate([row(r[:3]),row(r[3:])]),[1,88]);B.F=F0
rm=(hf>.55)|(P[:,1]>1.47)&(np.abs(P[:,0])<.13)&(hf>.2)
show(~rm,'/home/claude/gunta/g/b.jpg')
