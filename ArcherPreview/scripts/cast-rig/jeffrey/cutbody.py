# cutbody.py : which triangles of the r3 body stay: his old head and neck go, by what is painted on them; the scarf stays and gets an inside
from gh import *
M=Glb('/home/claude/faces/r3/youth.glb');F=M.F;y=M.P[F].mean(1);b=[(1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6),(.45,.45,.1),(.1,.45,.45),(.45,.1,.45)];c=np.stack([samp(M.tex,(M.U[F]*np.array(w)[None,:,None]).sum(1)[None])[0] for w in b],1).astype(float);B_,G,R=c[...,0],c[...,1],c[...,2]
sk=((R-G>24)&(R>135)).mean(1);dk=((R<112)&(R-G<14)&(G-B_<11)).mean(1);ol=((G-B_>14)&(R-G<16)).mean(1);hs=M.head[F].mean(1);r=np.hypot(y[:,0],y[:,2]+.03)
old=(y[:,1]>1.61)|(y[:,1]>1.462)&(r<.135)&((sk>.5)|(dk>.5)&(hs>.4)|(sk+dk>.6)&(hs>.4));old&=~((ol>.55)&(y[:,1]<1.61))
old|=(ol<.35)&(y[:,1]>1.548)&(r<.16);scarf=~old&((ol>.45)&(y[:,1]>1.435)|(y[:,1]>1.40)&(y[:,2]<-.09)&(abs(y[:,0])<.16));print('old',old.sum(),'stay',(~old).sum(),'scarf',scarf.sum());np.save('keep.npy',~old);np.save('scarf.npy',scarf)
