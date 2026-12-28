# cross.py NAME [old] : whether any edge of the head (hair, beard, face) goes through a triangle of the clothes: exact, unlike the depth of pen.py, whose nearest sample can lie on the wrong side of a fold.
#  Turned by hand and in the clips (calmed as the game does). mm: the longest piece of an edge behind the cloth.
import sys;src=open('/home/claude/heads3/pen.py').read().split("print('turned by hand")[0];sys.path.insert(0,'/home/claude/heads3');exec(src)
cal=open('/home/claude/heads3/pen.py').read();exec(cal[cal.index("# as the game holds them"):cal.index("print('clips, calmed")])
e=np.unique(np.sort(np.concatenate([Hp['F'][:,[0,1]],Hp['F'][:,[1,2]],Hp['F'][:,[2,0]]]),1),axis=0) if 'F' in Hp else None
if e is None:
    a,b=part(CAST[who]['dump'],0),part(CAST[who]['dump'],1);n0=np.cumsum(iw(a))-1;Fa=a.F[iw(a)[a.F].all(1)];Fh=np.concatenate([n0[Fa],b.F+iw(a).sum()]);e=np.unique(np.sort(np.concatenate([Fh[:,[0,1]],Fh[:,[1,2]],Fh[:,[2,0]]]),1),axis=0)
e=e[Hp['P'][e][...,1].min(1)<Hp['P'][:,1].min()+.14];r_=WH[:,iH]>(.999 if st!='old' else .9);e=e[r_[e].all(1)];sk=np.zeros(len(F),bool);tb=cv2.imread(DUMP+CAST[who]['dump']+'/tex0.png');cb=np.median(np.stack([samp(tb,(Bp['U'][F]*np.array(w)[None,:,None]).sum(1)) for w in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float);cloth=~((cb[:,0]-cb[:,2]>50)&(cb.sum(1)>330));near_=(Bp['P'][F].mean(1)[:,1]>Hp['P'][:,1].min()-.12);T0=F[cloth&near_]
@njit(fastmath=True)
def hits(A,B,T):
    lo=np.empty((len(T),3));hi=np.empty((len(T),3))
    for t in range(len(T)):
        for k in range(3):lo[t,k]=min(T[t,0,k],T[t,1,k],T[t,2,k]);hi[t,k]=max(T[t,0,k],T[t,1,k],T[t,2,k])
    n=0;deep=0.;at=np.zeros(3);who_=np.zeros(len(A));
    for i in range(len(A)):
        d=B[i]-A[i];L=np.sqrt((d*d).sum())
        for t in range(len(T)):
            ok=True
            for k in range(3):
                if max(A[i,k],B[i,k])<lo[t,k] or min(A[i,k],B[i,k])>hi[t,k]:ok=False;break
            if not ok:continue
            e1=T[t,1]-T[t,0];e2=T[t,2]-T[t,0];p=np.cross(d,e2);det=(e1*p).sum()
            if abs(det)<1e-14:continue
            s=A[i]-T[t,0];u=(s*p).sum()/det
            if u<0 or u>1:continue
            q=np.cross(s,e1);v=(d*q).sum()/det
            if v<0 or u+v>1:continue
            w=(e2*q).sum()/det
            if w<=0 or w>=1:continue
            n+=1;g=min(w,1-w)*L;who_[i]=max(who_[i],g)
            if g>=deep:deep=g;at=A[i]+d*w
    return n,deep*1000,at,who_
def go(M):H_=put(XH,WH,M);B_=put(XB,WB,M);return hits(H_[e[:,0]],H_[e[:,1]],B_[T0])
if '--quick' in sys.argv:
    L=[('turn %d,%d'%t,turned(*t)) for t in((0,0),(40,0),(-40,0),(25,10),(-25,10),(0,20))]+[(c+' %d'%k,calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66)) for c in('Idle_Stand','Casual_Walk','Talk_with_Hands_Open','Listening_Gesture') if c in JT['clips'] for k in range(0,len(JT['clips'][c]),9)][:22]
    al=np.zeros(len(e));o=[]
    for n_,M in L:
        r=go(M);al=np.maximum(al,r[3])
        if r[0]:o.append((n_,r[0],round(r[1])))
    P_=Hp['P'][e].mean(1);i=np.flatnonzero(al>0);print(who,'poses with something',len(o),'of',len(L),o[:14]);kv=np.full(len(Hp['P']),'?',object);kv[Hp['F'].ravel()]=np.repeat(Hp['kind'],3);[print('   ',q_,int((kv[e[i,0]]==q_).sum()),'mm %.0f'%(al[i][kv[e[i,0]]==q_].max()*1000),P_[i][kv[e[i,0]]==q_].mean(0).round(3)) for q_ in np.unique(kv[e[i,0]].astype(str))];print('  where',sorted({tuple((np.round(P_[j]*50)*20).astype(int).tolist()) for j in i})[:30]);sys.exit()
print(who,st,'edges',len(e),'cloth triangles',len(T0));print('turn: edges through the cloth',{('%d,%d'%(y,q)):go(turned(y,q))[0] for y,q in((0,0),(15,0),(-15,0),(25,0),(-25,0),(40,0),(-40,0),(0,10),(0,20),(25,10),(-25,10),(40,20),(-40,20))})
print('clips',{c:max(go(calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66))[0] for k in range(0,len(JT['clips'][c]),3)) for c in JT['clips'] if c in('Idle_Stand','Idle_02','Casual_Walk','Stand_and_Chat','Listening_Gesture','Talk_with_Hands_Open','Agree_Gesture','Big_Wave_Hello','Seated_Idle','Seated_Teach')})

if '--where' in sys.argv:
    P_=Hp['P'][e].mean(1)
    for c,M in [(c,[calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66) for k in range(0,len(JT['clips'][c]),3)]) for c in JT['clips'] if c in('Idle_Stand','Idle_02','Casual_Walk','Stand_and_Chat','Listening_Gesture','Talk_with_Hands_Open','Agree_Gesture','Big_Wave_Hello')]+[('turn %d,%d'%t,[turned(*t)]) for t in((40,0),(-40,0),(25,10),(-25,10))]:
        w=np.max([go(m)[3] for m in M],0);i=np.flatnonzero(w>0)
        if len(i):print(c,len(i),'mm most %.1f'%(w.max()*1000),'| where (bind, mm):',sorted({tuple((np.round(P_[j]*100)*10).astype(int).tolist()) for j in i})[:14])
