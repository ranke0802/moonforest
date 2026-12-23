# eyeflat_j.py : round Joachim's eyes two skins lay 2-3 mm apart (the generated one and the one laid over its hair), so an eye seen from the side
# broke at their edges. Both are brought to one smooth face. Once per mesh.
import pickle,numpy as np,cv2,ctypes
from scipy.spatial import cKDTree
M=pickle.load(open('j-mesh.pkl','rb'));S=M['head']
if S.get('flat'):print('already')
else:
    P=S['P'];pt=np.rint(S['part']).astype(int);z=np.load('j-skinhair.npz');ds=cKDTree(z['s']).query(P)[0];dh=cKDTree(z['h']).query(P)[0];fv=np.isin(pt,[0,7])&(ds<dh+.0004)&(ds<.006)&(P[:,2]>.0)
    I=S['i'];I=I[fv[I].all(1)];L=ctypes.CDLL('/home/claude/work/head/c/orast.so');F=lambda a:a.ctypes.data_as(ctypes.c_void_p);k=1000.;x0,y1=-.085,1.60;w,h=170,170;A=np.ascontiguousarray(np.c_[(P[:,0]-x0)*k,(y1-P[:,1])*k,P[:,2]],'f4');Z=np.full(w*h,-9.,'f4');C=np.zeros((h,w,3),'u1');uv=np.zeros((len(P),2),'f4');T=np.zeros((2,2,3),'u1');I4=np.ascontiguousarray(I,'i4');L.orast(len(I4),F(I4),F(A),F(uv),F(T),2,2,w,h,F(Z),F(C));Z=Z.reshape(h,w);m=(Z>-1).astype('f4');Zf=np.where(m>0,Z,0)
    g=lambda s_:cv2.GaussianBlur(Zf,(0,0),s_)/np.maximum(cv2.GaussianBlur(m,(0,0),s_),1e-3);Zs=g(3.);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    x,y=P[:,0],P[:,1];zs=cv2.remap(Zs.astype('f4'),((x-x0)*k-.5).astype('f4')[None],((y1-y)*k-.5).astype('f4')[None],cv2.INTER_LINEAR)[0];wv=fv*ss(.013,.020,np.abs(x))*ss(.0765,.0735,np.abs(x))*ss(1.494,1.504,y)*ss(1.556,1.548,y)*(np.abs(P[:,2]-zs)<.012)
    d=(zs-(pt==0)*.0004-P[:,2])*wv;P0=P.copy();S['P'][:,2]+=d
    if S['rest'] is not S['P'] and np.abs(S['rest']-P0).max()<1e-6:S['rest'][:,2]+=d
    S['flat']=1;pickle.dump(M,open('j-mesh.pkl','wb'));print('moved',(np.abs(d)>.0003).sum(),'most mm',np.abs(d).max()*1000)
# spikes that stood out of the cheeks before the ears
M=pickle.load(open('j-mesh.pkl','rb'));S=M['head']
if not S.get('spike'):
    P=S['P'];pt=np.rint(S['part']).astype(int);m=(pt==0)&(np.abs(P[:,0])>.0535)&(np.abs(P[:,0])<.066)&(P[:,1]>1.483)&(P[:,1]<1.5015)&(P[:,2]>.030)&(P[:,2]<.056)
    for k in('P','rest'):S[k][m,0]=np.sign(S[k][m,0])*.0500
    S['spike']=1;pickle.dump(M,open('j-mesh.pkl','wb'));print('spikes',m.sum())
