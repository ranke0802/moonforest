# arms_e.py : Elena's own arms inside her sleeves (user 2026-12-23: "팔 부분은 관절과 천이 하나로 움직이는거 같은데. 팔 관절이 이상해"). There was only cloth
# from the shoulder to the hand. From above the elbow to the wrist, in skin, inside the sleeve; the sleeve hangs on them (sleevew.py). Once per mesh.
import pickle,numpy as np,cv2
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);BB=np.array(D['BB'],float);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
if S.get('arms'):raise SystemExit('done before')
P,pt=S['rest'],np.rint(S['part']).astype(int);T=cv2.imread('e-tex-body.png').astype(float);add={q:[] for q in('P','N','rest','W','uv','clean','syn','part')};F=[];o=len(P);n=12;th=np.arange(n)*2*np.pi/n
u_=(S['uv']*[T.shape[1],T.shape[0]]).astype(int).clip(4,T.shape[0]-5);cv=np.flatnonzero((pt==10)&(P[:,1]>.84)&(P[:,1]<.90));c=np.array([T[v-2:v+3,u-2:u+3].reshape(-1,3).mean(0) for u,v in u_[cv]]);cu=S['uv'][cv[int(np.argmin(np.abs(c-np.median(c,0)).sum(1)))]];print('skin',np.median(c,0).round())
for s,sg in(('Left',1),('Right',-1)):
    A,E,H=[BB[nm.index(s+k)][:3,3] for k in('Arm','ForeArm','Hand')];sl=P[(pt==2)&(P[:,0]*sg>0)];ua=(E-A)/np.linalg.norm(E-A);uf=(H-E)/np.linalg.norm(H-E)
    # along the arm: metres from the elbow, half width, half depth
    for k,(d,rx,rz) in enumerate(((-.030,.0170,.0180),(-.016,.0195,.0205),(-.004,.0205,.0215),(.008,.0205,.0215),(.022,.0202,.0210),(.048,.0198,.0205),(.080,.0190,.0195),(.115,.0178,.0180),(.150,.0166,.0166),(.180,.0156,.0152),(.205,.0150,.0140))):
        c=E+(ua if d<0 else uf)*d;near=sl[np.abs(sl[:,1]-c[1])<.03];out=(near[:,0]*sg).max();lim=out-.0105-rx;cx=min(c[0]*sg,lim) if d<.17 else c[0]*sg;ctr=np.array([cx*sg,c[1],c[2]+(.004 if d<.02 else 0)])
        p=ctr+np.c_[np.sin(th)*rx,np.zeros(n),np.cos(th)*rz];nn=np.c_[np.sin(th),np.zeros(n),np.cos(th)];w=np.zeros((n,S['W'].shape[1]));t=float(ss(-.016,.018,d));w[:,nm.index(s+'Arm')]=1-t;w[:,nm.index(s+'ForeArm')]=t
        for q,v in(('P',p),('N',nn),('rest',p),('W',w),('uv',np.repeat(cu[None],n,0)),('clean',np.zeros(n)),('syn',np.repeat(np.median(S['syn'],0)[None],n,0)),('part',np.full(n,22.))):add[q].append(v)
        if k:
            a=o-n;F+=[[a+i,a+(i+1)%n,o+(i+1)%n] for i in range(n)]+[[a+i,o+(i+1)%n,o+i] for i in range(n)]
        o+=n
        if k in(0,3,6,9):print(s,'at',d,'centre',ctr.round(3),'sleeve out to',out.round(3))
for q in add:S[q]=np.concatenate([S[q]]+add[q]).astype(S[q].dtype)
if 'capeout' in S:S['capeout']=np.concatenate([S['capeout'],np.zeros(o-len(P),bool)])
F=np.array(F);A_=S['P'][F];g=np.cross(A_[:,1]-A_[:,0],A_[:,2]-A_[:,0]);out=(g*S['N'][F].mean(1)).sum(1);F[out<0]=F[out<0][:,::-1];S['i']=np.vstack([S['i'],F]).astype('i4');S['arms']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('body now',len(S['P']),len(S['i']))
