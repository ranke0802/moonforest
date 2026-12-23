# parts.py : the two bodies of the new model as plain arrays: his own from the scarf down (with an inside to the scarf), and the head
from gh import *
import pickle,base64
M=Glb('/home/claude/faces/r3/youth.glb');keep,scarf=np.load('keep.npy'),np.load('scarf.npy');d=pickle.load(open('new.pkl','rb'));n0=len(M.P);b64=lambda a,t:base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
# the scarf: some of its rim had gone with the head and some not, which tore a corner out of it at every nod. Its hold is evened over the cloth.
from scipy.sparse import coo_matrix,diags
_,first,inv=np.unique(np.round(M.P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();K=inv.max()+1;FF=inv[M.F[keep]];E=np.concatenate([FF[:,[0,1]],FF[:,[1,2]],FF[:,[2,0]]]);A=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(K,K)).tocsr();A.data[:]=1;A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
D0=np.zeros((K,len(M.names)));np.add.at(D0,(inv[:,None],M.J.astype(int)),M.W);D0/=D0.sum(1,keepdims=True);hi=[i for i,x in enumerate(M.names) if 'Head' in x or 'headfront' in x];y0=M.P[first][:,1];r0=np.hypot(M.P[first][:,0],M.P[first][:,2]+.03);near=(y0>1.44)&(r0<.23)
h0=D0[:,hi].sum(1);ne=M.names.index('mixamorig:Neck');D1=D0.copy();D1[:,hi]=0;D1[:,ne]+=np.minimum(h0,.55);bad=D1.sum(1)<.05;D1/=np.maximum(D1.sum(1,keepdims=True),1e-9);D1[bad]=D0[bad];D1=np.where(near[:,None],D1,D0)
for i in range(40):D1=np.where(near[:,None],.4*D1+.6*(A@D1),D1)
o=np.argsort(-D1,1)[:,:4];w4=np.take_along_axis(D1,o,1);w4/=w4.sum(1,keepdims=True);m4=near[inv];M.J=M.J.astype(int).copy();M.W=M.W.copy();M.J[m4]=o[inv][m4];M.W[m4]=w4[inv][m4];print('scarf corners evened',m4.sum())
inner=M.F[scarf];iv,ii=np.unique(inner,return_inverse=True);ii=ii.reshape(-1,3)[:,::-1]+n0
P=np.concatenate([M.P,M.P[iv]-M.N[iv]*.0035]);N=np.concatenate([M.N,-M.N[iv]]);U=np.concatenate([M.U,M.U[iv]]);J=np.concatenate([M.J,M.J[iv]]);W=np.concatenate([M.W,M.W[iv]]);F=np.concatenate([M.F[keep],ii]);use=np.unique(F);to=np.zeros(len(P),int);to[use]=np.arange(len(use));body=dict(P=P[use],N=N[use],U=U[use],J=J[use],W=W[use],F=to[F])
c=d['F'].ravel();uv=d['cuv'].reshape(-1,2);_,first,inv=np.unique(np.concatenate([c[:,None],np.round(uv*1e6)],1),axis=0,return_index=True,return_inverse=True);nm=[x.replace('mixamorig:','') for x in M.names];hj=[nm.index('Head'),nm.index('Neck'),nm.index('Spine2')];v=c[first];w=d['w'][v];jj=np.tile(hj+[0],(len(v),1));ww=np.c_[w,np.zeros(len(v))];jj[ww==0]=0
head=dict(P=d['V'][v],N=d['N'][v],U=uv[first],J=jj,W=ww,F=inv.reshape(-1,3))
json.dump([{k:b64(a,{'P':'<f4','N':'<f4','U':'<f4','J':'<u2','W':'<f4','F':'<u2'}[k]) for k,a in p.items()} for p in(body,head)],open('parts.json','w'));print('body',len(body['F']),'inside of the scarf',len(ii),'head',len(head['F']),'all',len(body['F'])+len(head['F']),'was',len(M.F),'corners',len(body['P']),len(head['P']))
