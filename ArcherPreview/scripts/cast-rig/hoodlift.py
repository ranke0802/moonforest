# hoodlift.py : the hood lies higher where the neck meets the shoulders (over the trapezius), as in the painting: 1.2 cm at the sides. Less
# collar shows, and the neck reads shorter (user 2026-12-23). Once per mesh (finish.py makes it anew).
import pickle,numpy as np
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body']
if S.get('lifted'):print('already')
else:
    st=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1));P0=S['P'].copy()
    def f(P,part):
        a=abs(np.degrees(np.arctan2(P[:,0],P[:,2]+.005)));r=np.hypot(P[:,0],P[:,2]+.005);w=st(P[:,1],1.322,1.350)*(1-st(r,.080,.130))*st(a,22,52)*(1-.45*st(a,140,175))
        if part is not None:w=w*np.isin(part,[1,12])
        P=P.copy();P[:,1]+=.012*w;return P
    pt=np.rint(S['part']).astype(int);S['P']=f(S['P'],pt);S['rest']=f(S['rest'],pt);S['lifted']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('lifted',(np.abs(S['P']-P0).max(1)>.002).sum(),'vertices, most',np.abs(S['P']-P0).max().round(4))
