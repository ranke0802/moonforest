# look4.py : the plait and the neck on the new body, exact, in the poses as played and with the head bowed 27 and raised 20 degrees
import sys;ARG=sys.argv[1:];code=open('push4.py').read().split("nms=np.array(nm,object)")[0];sys.argv=['x'];exec(code)
nms=np.array(nm,object);PL=json.load(open('w/herbalist-played.json'));pl=pickle.load(open('w/herbalist-plait.pkl','rb'));na=len(h['P'])-nt-len(pl['P']);ip=np.arange(na,na+len(pl['P']));Pp=h['P'][ip].astype(float);print('plait found, mm',np.abs(Pp-pl['P']).max()*1000);ep=eg(pl['F']);hd=np.arange(na)
k_=h['kind'];Fh=h['F'];nf=np.isin(k_,['face','neck front','neck behind'])&(Fh<na).all(1);en=eg(Fh[nf]);en=en[(h['P'][en][...,1].mean(1)<1.60)]
hf=np.isin(k_,['front hair','back hair ','its inside'])&(Fh<na).all(1);eh=eg(Fh[hf]);eh=eh[h['P'][eh][...,1].min(1)<1.62]
def rep(w,M):
    B=put(q['P'],Wb,M);H=put(h['P'],Wh,M);T=B[Fall].astype(float);o=[]
    for A,E in(('plait',ip[ep]),('neck',en),('hair',eh)):
        r=who(H[E[:,0]],H[E[:,1]],T)
        if len(r):t=r[:,1].astype(int);n=np.cross(T[t][:,1]-T[t][:,0],T[t][:,2]-T[t][:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;d=np.abs(((H[E[r[:,0].astype(int),1]]-H[E[r[:,0].astype(int),0]])*n).sum(1));o.append('%s %d edges, %.1f mm'%(A,len(r),1000*(d*np.minimum(r[:,2],1-r[:,2])).max()))
        else:o.append(A+' 0')
    print('%-34s'%w,' | '.join(o),flush=True)
if '--old' in ARG:
    # the model as shipped
    q=pickle.load(open('w/herbalist-jbody.pkl','rb'))['parts']['body'];Wb=np.zeros((len(q['P']),len(nms)));np.add.at(Wb,(np.repeat(np.arange(len(q['P'])),4),np.asarray(q['J']).astype(int).ravel()),np.asarray(q['W'],float).ravel());isbow=np.zeros(len(q['P']),bool)
Fall=q['F'][~isbow[q['F']].any(1)];Fall=Fall[q['P'][Fall][...,1].mean(1)>1.25]
for c,v in PL.items():
    o_=[[x.replace('mixamorig:','') for x in v['names']].index(z) for z in nms]
    for k in ([0] if c in('Idle_Stand','Casual_Walk','Big_Wave_Hello') else []):rep(c+' %d'%k,np.array(v['data'][k]).reshape(-1,4,4)[o_])
v=PL['Idle_Stand'];o_=[[x.replace('mixamorig:','') for x in v['names']].index(z) for z in nms];M0=np.array(v['data'][0]).reshape(-1,4,4)[o_];bi=[np.linalg.inv(np.array(m).reshape(4,4)) for m in J['bind']]
iN_,iH_=list(nms).index('Neck'),list(nms).index('Head')
under=lambda i,r:(i==r) or (J['parent'][i]>=0 and under(J['parent'][i],r))
for name,a,yaw in(('bowed 27',27,0),('looks up 20',-20,0),('bowed 27, turned 35',27,35),('bowed 27, turned -35',27,-35),('turned 40',0,40),('turned -40',0,-40)):
    M=M0.copy()
    for j,sh in((iN_,.4),(iH_,.6)):
        c=(np.r_[bi[j][3,:3],1]@M[j])[:3];x,y_=np.radians(a*sh),np.radians(yaw*sh);Rx=np.array([[1,0,0],[0,np.cos(x),np.sin(x)],[0,-np.sin(x),np.cos(x)]]);Ry=np.array([[np.cos(y_),0,-np.sin(y_)],[0,1,0],[np.sin(y_),0,np.cos(y_)]]);R=np.eye(4);R[:3,:3]=Rx@Ry;R[3,:3]=c-c@R[:3,:3]
        for i in range(len(nms)):
            if under(i,j):M[i]=M[i]@R
    rep(name,M)
