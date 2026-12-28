# thin.py NAME [--head 10000] [--body 5000] : the triangles go where one looks. w/NAME-full.pkl -> w/NAME-bodythin.pkl, a table, w/NAME-bodythin.json
#  head: what can be seen of the face, the ears, the front of the neck and the hair before the ears stays triangle for triangle; what nobody can see goes; the rest shares what is left over.
#  body: hands stay; each part by itself up to an error of its own. What bends counts: every corner carries where it stands in some poses of her own clips, so an elbow is not thinned like an apron.
from base import *
from cast import person,CAST
import pickle
from thinlib import *
who=sys.argv[1];O=HERE+'/w/'+who;arg=lambda k,v:type(v)(sys.argv[sys.argv.index(k)+1]) if k in sys.argv else v
d=pickle.load(open(O+'-full.pkl','rb'));C={**d['C'],**({} if d['C'].get('stand_in') else CAST[who])};parts=d['parts'];S,at=d['S'],d['at'];names=d['names'];JT=json.load(open(HERE+'/w/%s-joints.json'%who))
CTX.update(names=names,JT=JT);report={}
key=None
def kinds(F2,P,F1,K1):
    t=cKDTree(P[F1].mean(1));k=K1[t.query(P[F2].mean(1))[1]];return np.array([key.get(tuple(sorted(q)),k[i]) for i,q in enumerate(F2.tolist())],object)
def pack(p,F):
    u=np.unique(F);to=np.full(len(p['P']),-1);to[u]=np.arange(len(u));return {**{k:v[u] for k,v in p.items() if k!='F'},'F':to[F]}
new={}
# ---------------------------------------------------------------- the body
b=parts['body'];P,F=b['P'].astype(float),b['F'].astype(int);want=arg('--body',0);dom=np.array([n.replace('mixamorig:','') for n in names],object)[b['J'][np.arange(len(P)),b['W'].argmax(1)]];md=dom[F[:,0]];m=P[F].mean(1);tb=cv2.imread(DUMP+C['dump']+'/tex0.png');cb=samp(tb,b['U'][F].mean(1))[:,::-1].astype(float)
part_=C['parts'](md,m,cb);still=C.get('still',('hands',));vis=seen(P,F,n=1500,pitch=(-50,-25,-5,15,40,85));
# nobody sees it in any pose: the underside of a skirt over trousers shows when she walks, so moments of her clips are looked at too
W=[('Casual_Walk',3),('Casual_Walk',11),('Listening_Gesture',12),('Agree_Gesture',20),('Big_Wave_Hello',8),('Talk_with_Hands_Open',6)];
for q in poses(b,[w for w in W if w[0] in JT['clips'] and w[1]<len(JT['clips'][w[0]])]):vis+=seen(q,F,n=1100,yaws=16,pitch=(-45,-20,0,25))
show=vis>0;show=grow(P,F,show,1)|b['rim'][F].any(1);F1=F[show];K1=part_[show];base_=np.zeros(len(P),bool);base_[F1[np.isin(K1,still)].ravel()]=1;base_|=b['rim'];_,w_=weld(P,2e-6);passes=[];errs=C['errors'];tot=len(F1);fixed=int(np.isin(K1,still).sum());left=want-fixed;easy=tot-fixed
for k,e in errs.items():
    n=int((K1==k).sum());own=np.zeros(len(P),bool);own[F1[K1==k].ravel()]=1;oth=np.zeros(len(P),bool);oth[F1[K1!=k].ravel()]=1;lk=base_|~own;q=np.zeros(w_.max()+1,bool);q[w_[lk&(own|oth)]]=1;lk=lk|(q[w_]&~own);tot-=0;passes.append(dict(name=k,lock=lk,target=0,error=e/1000,n=n   ))
if '--sweepbody' in sys.argv:
    for k_ in(.35,.5,.7,1.):
        c_=F1
        for p_ in passes:n=p_['n'];q_={**{a:b for a,b in p_.items() if a!='n'},'target':0,'error':p_['error']*k_};c_,l=run(b,c_,[q_],W[:3],uvw=.22,nrm=.0007,bend=.35)
        print(k_,len(c_),'edge',{k:float(v) for k,v in outline(P,F,c_,span=1.75).items()},'other colour, of 1000: mean, worst',looks(b,F,c_,tb,1.9,(0,.8,0),W[:2]+W[3:5]),flush=True)
    sys.exit()
# each part alone up to its error; then all together, slowly further, only while there are more than wanted
F2,log=F1,[];bw=dict(uvw=.22,nrm=.0007,bend=.35)
cur=F1
for p_ in passes:
    n=p_.pop('n');p_['target']=len(cur)-n+int(n*C.get('least',0.));cur,l=run(b,cur,[p_],W[:3],**bw);log+=l
if want and len(cur)>want:
    ok=base_.copy();q=np.zeros(w_.max()+1,bool);q[w_[ok]]=1;cur,l=run(b,cur,[dict(name='all together',lock=q[w_],target=want,error=arg('--more',.0030)   )],W[:3],**bw);log+=l
F2=cur;key={tuple(sorted(t)):k for t,k in zip(F1.tolist(),K1)};K2=kinds(F2,P,F1,K1);da,db=off(P,F1,F2,2);print('\n%-14s %8s %8s %8s %10s'%('body','before','seen','after','off mm'));rows=[]
for k in dict.fromkeys(list(still)+list(errs)):
    a,b_,e=(part_==k).sum(),(K1==k).sum(),(K2==k).sum();rows.append((k,int(a),int(b_),int(e),round(float(da[K1==k].max()) if b_ else 0,2)));print('%-14s %8d %8d %8d %10.2f'%rows[-1])
print('%-14s %8d %8d %8d'%('all',len(F),len(F1),len(F2)));ol=outline(P,F,F2,span=1.75);print('outer edge, mm',ol);report['body']=dict(rows=rows,all=[len(F),len(F1),len(F2)],edge=ol,passes=log)
print('other colour, of 1000: mean, worst',looks(b,F,F2,tb,1.9,(0,.8,0),W));new['body']=pack(b,F2);new['body']['kind']=K2;pickle.dump({**d,'parts':new},open(O+'-bodythin.pkl','wb'));json.dump(report,open(O+'-bodythin.json','w'),default=float);print({k:(len(p['P']),len(p['F'])) for k,p in new.items()})
