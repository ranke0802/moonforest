# clear.py NAME : tips of hair and beard that go through a scarf or a collar in his clips or as he turns his head are drawn in, a few millimetres, softly, until none does. Over w/NAME-headthin.pkl (positions alone).
import sys;sys.argv=[sys.argv[0],sys.argv[1],'headthin'];src=open('/home/claude/heads3/cross.py').read().split("print(who,st,'edges'")[0];exec(src)
CL=[calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66) for c in JT['clips'] if c in('Idle_Stand','Casual_Walk','Stand_and_Chat','Listening_Gesture','Talk_with_Hands_Open','Agree_Gesture','Big_Wave_Hello') for k in range(0,len(JT['clips'][c]),4)]+[turned(y,q) for y,q in((25,0),(-25,0),(25,10),(-25,10),(0,10))]
C=CAST[who];ax=np.array(C['axis']);P0=Hp['P'].astype(float).copy();D=np.zeros_like(P0);free=ss(.98,1.,WH[:,iH]);bz=float(np.interp(0,[0,1],[C['axis'][1]+C.get('clearz',.03),0]));kf=Hp['kind'];hv=np.zeros(len(P0),bool);hv[Hp['F'][np.isin(kf,['front hair','its inside','back hair '])].ravel()]=1;uniq,inv_=weld(P0,2e-6);ha=np.zeros(len(uniq),bool);ha[inv_[hv]]=1;free=free*ha[inv_];sk_e=~ha[inv_[e]].any(1);print('edges of skin alone, not moved',int(sk_e.sum()));Pu=P0[uniq];tr=cKDTree(Pu)
for it in range(12):
    bad=np.zeros(len(e))
    XH=np.c_[P0+D,np.ones(len(P0))]
    for M in CL:bad=np.maximum(bad,go(M)[3])
    sb=bad[sk_e];bad[sk_e]=0;i=np.flatnonzero(bad>0);print('skin',int((sb>0).sum()),'mm %.1f'%(sb.max()*1000),end=' | ');print(it,'edges through',len(i),'mm %.1f'%(bad.max()*1000),'moved most mm %.1f'%(np.linalg.norm(D,axis=1).max()*1000),flush=True)
    if not len(i):break
    v=np.unique(inv_[e[i].ravel()]);step=np.zeros((len(Pu),3));f=np.zeros(len(Pu))
    for j in v:
        n=tr.query_ball_point(Pu[j],.018);f[n]=np.maximum(f[n],np.exp(-(np.linalg.norm(Pu[n]-Pu[j],axis=1)/.009)**2))
    for j in np.flatnonzero(f>.02):
        q=Pu[j]-[ax[0],0,ax[1]];h=np.array([q[0],0,q[2]]);h/=np.linalg.norm(h)+1e-9;d=np.array([-h[0]*.35,.8,-h[2]*.5]) if Pu[j][2]>bz else np.array([-h[0]*.8,.6,-h[2]*.8]);step[j]=d*f[j]*.0019
    D+=step[inv_]*free[:,None]
p_=pickle.load(open(O+'-headthin.pkl','rb'));p_['parts']['head']['P']=(P0+D).astype(p_['parts']['head']['P'].dtype);pickle.dump(p_,open(O+'-headthin.pkl','wb'));print('corners moved',int((np.linalg.norm(D,axis=1)>3e-4).sum()),'of',len(P0))
