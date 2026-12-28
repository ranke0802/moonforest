# thin.py NAME [--head 10000] [--body 5000] : the triangles go where one looks. w/NAME-full.pkl -> w/NAME-thin.pkl, a table, w/NAME-thin.json
#  head: what can be seen of the face, the ears, the front of the neck and the hair before the ears stays triangle for triangle; what nobody can see goes; the rest shares what is left over.
#  body: hands stay; each part by itself up to an error of its own. What bends counts: every corner carries where it stands in some poses of her own clips, so an elbow is not thinned like an apron.
from base import *
from cast import person,CAST
import pickle,subprocess,shutil
from scipy.spatial import cKDTree
who=sys.argv[1];O=HERE+'/w/'+who;arg=lambda k,v:type(v)(sys.argv[sys.argv.index(k)+1]) if k in sys.argv else v
d=pickle.load(open(O+'-full.pkl','rb'));C={**CAST[who],**d['C']};parts=d['parts'];S,at=d['S'],d['at'];names=d['names'];JT=json.load(open(HERE+'/w/%s-joints.json'%who))
def seen(P,F,others=(),span=None,mid=None,n=1100,yaws=24,pitch=(-50,-30,-12,0,15,35,60,85),count=None):
    # how many pixels of each triangle (either side: the game draws both) are ever seen, from all round
    lo,hi=P[F].min((0,1)),P[F].max((0,1));mid=(lo+hi)/2 if mid is None else mid;span=np.linalg.norm(hi-lo)*1.01 if span is None else span;k=n/span;tot=np.zeros(len(F),int)
    for a in pitch:
        for y in range(yaws if a<80 else 1):
            Rm=rot(y*360/yaws,a);X=(P-mid)@Rm.T;scr=np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1);t=X[F];fr=np.arange(len(F));Z,Q,_=ras(scr,F[fr],n,n);q=Q[Q>=0];tot[fr]+=np.bincount(q,minlength=len(fr))
    return tot
def grow(P,F,on,rings):
    _,i=weld(P,2e-6);G=i[F]
    for _ in range(rings):v=np.zeros(i.max()+1,bool);v[G[on].ravel()]=1;on=v[G].any(1)
    return on
def poses(p,which):
    W=np.zeros((len(p['P']),len(names)));np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),p['J'].ravel()),p['W'].ravel());out=[];X=np.c_[p['P'],np.ones(len(p['P']))]
    for clip,k in which:M=np.array(JT['clips'][clip][k]).reshape(-1,4,4);out.append(np.einsum('vj,jab,va->vb',W,M,X)[:,:3])
    return out
def run(p,F,passes,which,uvw=.35,nrm=.0022,bend=.7):
    D=HERE+'/w/thin';shutil.rmtree(D,ignore_errors=True);os.makedirs(D);P=p['P'].astype('f4');ext=float((P.max(0)-P.min(0)).max());a=P[F].astype(float);area=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1).sum()/2;u=p['U'][F].astype(float);ua=np.abs((u[:,1,0]-u[:,0,0])*(u[:,2,1]-u[:,0,1])-(u[:,1,1]-u[:,0,1])*(u[:,2,0]-u[:,0,0])).sum()/2;m_uv=np.sqrt(area/max(ua,1e-9))
    A=[p['U']*1.,p['N']*1.];w=[m_uv*uvw/ext]*2+[nrm/ext]*3
    for q in poses(p,which):A.append(q-q.mean(0)-0);w+=[bend/ext]*3
    A=np.concatenate(A,1).astype('f4');P.tofile(D+'/P.f4');A.tofile(D+'/A.f4');F.astype('u4').tofile(D+'/F.u4')
    for k,q in enumerate(passes):q['lock'].astype('u1').tofile(D+'/L%d'%k)
    json.dump(dict(attributes=A.shape[1],weights=w,passes=[{**{a:b for a,b in q.items() if a!='lock'},'lock':'L%d'%k} for k,q in enumerate(passes)]),open(D+'/spec.json','w'));subprocess.run(['node',HERE+'/thin.mjs',D],check=True);return np.fromfile(D+'/F.u4','u4').reshape(-1,3).astype(int),json.load(open(D+'/log.json'))
@njit(cache=True)
def _pt(p,T,C):
    out=np.full(len(p),1e9)
    for i in range(len(p)):
        for t in C[i]:
            a,b,c=T[t,0],T[t,1],T[t,2];ab=b-a;ac=c-a;ap=p[i]-a;d1=(ab*ap).sum();d2=(ac*ap).sum()
            if d1<=0 and d2<=0:q=a
            else:
                bp=p[i]-b;d3=(ab*bp).sum();d4=(ac*bp).sum()
                if d3>=0 and d4<=d3:q=b
                else:
                    vc=d1*d4-d3*d2
                    if vc<=0 and d1>=0 and d3<=0:q=a+ab*(d1/(d1-d3) if d1!=d3 else 0.)
                    else:
                        cp=p[i]-c;d5=(ab*cp).sum();d6=(ac*cp).sum()
                        if d6>=0 and d5<=d6:q=c
                        else:
                            vb=d5*d2-d1*d6
                            if vb<=0 and d2>=0 and d6<=0:q=a+ac*(d2/(d2-d6) if d2!=d6 else 0.)
                            else:
                                va=d3*d6-d5*d4
                                if va<=0 and d4-d3>=0 and d5-d6>=0:q=b+(c-b)*((d4-d3)/max((d4-d3)+(d5-d6),1e-18))
                                else:dn=1/(va+vb+vc) if va+vb+vc!=0 else 0.;q=a+ab*(vb*dn)+ac*(vc*dn)
            e=((p[i]-q)**2).sum()
            if e<out[i]:out[i]=e
    return np.sqrt(out)
def apart(p,T):
    # distance from places to a net of triangles
    S,I=[],[]
    long=np.maximum(np.maximum(np.linalg.norm(T[:,1]-T[:,0],axis=1),np.linalg.norm(T[:,2]-T[:,0],axis=1)),np.linalg.norm(T[:,2]-T[:,1],axis=1));k=np.clip(np.ceil(long/.006),1,12).astype(int)
    for q in np.unique(k):
        t=np.flatnonzero(k==q)
        for i in range(q+1):
            for j in range(q+1-i):S.append(T[t,0]*(1-(i+j)/q)+T[t,1]*(i/q)+T[t,2]*(j/q));I.append(t)
    S=np.concatenate(S);I=np.concatenate(I);return _pt(p,T,I[cKDTree(S).query(p,k=min(24,len(S)))[1]])
def off(P,F0,F1,dense=3):
    # how far the old surface lies from the new one and back, mm (places all over the triangles, against the other's planes near by)
    def pts(F,k):g=[(i/k,j/k) for i in range(k+1) for j in range(k+1-i)];t=P[F];return np.concatenate([t[:,0]*(1-u-v)+t[:,1]*u+t[:,2]*v for u,v in g])
    a=pts(F0,dense);b=pts(F1,dense);da=apart(a,P[F1]);db=apart(b,P[F0]);n=len(F0);k=len(a)//n;return da.reshape(k,n).max(0)*1000,db.reshape(len(b)//len(F1),len(F1)).max(0)*1000
def outline(P,F0,F1,yaws=(0,45,90,-45,-90,180),span=.42):
    # the outer edge in some views: the farthest that the new one steps in or out, and the share of pixels that change, mm
    out={};n=1600;k=n/span;mid=(P[F0].min((0,1))+P[F0].max((0,1)))/2
    for y in yaws:
        X=(P-mid)@rot(y).T;s=np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1);a=ras(s,F0,n,n)[1]>=0;b=ras(s,F1,n,n)[1]>=0;da=cv2.distanceTransform((~a).astype('u1'),cv2.DIST_L2,5);db=cv2.distanceTransform((~b).astype('u1'),cv2.DIST_L2,5);out[y]=round(max(np.percentile(da[b],99.99) if b.any() else 0,np.percentile(db[a],99.99))/k*1000,2)
    return out
def looks(p,F0,F1,tex,span,at,which=None,views=((0,0),(45,0),(90,0),(135,0),(180,0),(-135,0),(-90,0),(-45,0),(30,35),(200,35)),n=700):
    # what one would see of it: share (of a thousand) of its pixels whose colour is another one, a pixel's slip allowed; and the worst view
    out=[]
    for P_ in ([p['P'].astype(float)]+(poses(p,which) if which else [])):
        for y,q in views:
            im=[]
            for F_ in(F0,F1):x=M_();x.P,x.N,x.U,x.F,x.tex=P_,p['N'],p['U'],F_,tex;im.append(view([x],y,q,span,at,n,light=0,back=1.).astype(int))
            d=np.full((n,n),999)
            for dy in(-1,0,1):
                for dx in(-1,0,1):d=np.minimum(d,np.abs(im[0]-np.roll(im[1],(dy,dx),(0,1))).max(-1))
            on=(np.abs(im[0]-205).max(-1)>3)|(np.abs(im[1]-205).max(-1)>3);out.append(1000*((d>34)&on).sum()/on.sum())
    return round(float(np.mean(out)),2),round(float(np.max(out)),2)
report={}
# ---------------------------------------------------------------- the head
h=parts['head'];P,F=h['P'].astype(float),h['F'].astype(int);want=arg('--head',10000);tex=cv2.imread(O+'-head.png');m=h['raw'][F].mean(1);c=np.median(np.stack([samp(tex,(h['U'][F]*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float)
skin=(c[:,0]-c[:,2]>55)&(c@LUM[::-1]>125);nw=C['new'];hN=nw['eye']-nw['chin'];seam=h['seam'][F].any(1);fr=C.get('face',dict(z=nw['front']-1.05*hN,wide=.95*hN,top=nw['eye']+.55*hN,low=nw['chin']-.02*hN));bz=C.get('bangs',{}).get('z',nw['front']-.95*hN)
front=(m[:,2]>fr['z'])&(np.abs(m[:,0]-nw['mid'])<fr['wide']);kind=np.full(len(F),'back hair ',object)
kind[skin]='neck behind';kind[skin&(m[:,1]>fr['low'])&(m[:,2]>C.get('ear',-9))]='face';kind[front&(m[:,1]>fr['low'])&(m[:,1]<fr['top'])&skin]='face';kind[skin&(m[:,1]<=fr['low'])&(m[:,2]>C.get('neckfront',nw['front']-1.5*hN))]='neck front'
box=np.zeros(len(F),bool)
for x,y,rx,ry in C.get('eyes',[]):box|=(np.abs(m[:,0]-x)<rx)&(np.abs(m[:,1]-y)<ry)&(m[:,2]>nw['front']-.8*hN)
kind[box]='face';fh=np.zeros(len(F),bool)
for z_,y0_,y1_ in C.get('fringe',[(bz,-9,9)]):fh|=(m[:,2]>z_)&(m[:,1]>y0_)&(m[:,1]<y1_)
gn_=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);gn_/=np.linalg.norm(gn_,axis=1,keepdims=True)+1e-15;mid_=np.array([nw['mid'],nw['eye']+.1*hN,nw['front']-1.35*hN]);dv_=m-mid_;dv_[:,1]*=.35;dv_/=np.linalg.norm(dv_,axis=1,keepdims=True);outw=(gn_*dv_).sum(1)
kind[~skin&(kind!='face')&fh]='front hair';kind[(kind=='front hair')&(outw<-.15)]='its inside'
kind[(m[:,1]<nw['eye']-.1*hN)&(m[:,1]>fr['low'])&(np.abs(m[:,0]-nw['mid'])<.4*hN)&(m[:,2]>nw['front']-.6*hN)]='face';kind[seam]='sewn skin'
vis=seen(P,F,n=1200);firm=np.isin(kind,['face','front hair','neck front']);show=vis>0;show=np.where(firm,grow(P,F,show&firm,1)&firm|show,vis>2);
# (a hidden triangle between seen ones closes no hole that anybody sees; the edge to the shoulders stays whatever is seen)
show|=h['rim'][F].any(1);F1=F[show];K1=kind[show];lock=np.zeros(len(P),bool);lock[F1[np.isin(K1,['face','front hair','neck front'])].ravel()]=1;lock|=h['rim']
_,w_=weld(P,2e-6);lw=np.zeros(w_.max()+1,bool);lw[w_[lock]]=1;lock=lw[w_];nf=int(np.isin(K1,['face','front hair','neck front']).sum())
# how open to view each one lies: pixels seen against its size; what is mostly behind other hair may move further than what stands free
ar=np.linalg.norm(np.cross(P[F1[:,1]]-P[F1[:,0]],P[F1[:,2]]-P[F1[:,0]]),axis=1);ex=vis[show]/np.maximum(ar,1e-10);ex/=np.percentile(ex,90);firm1=np.isin(K1,['face','front hair','neck front']);deep=(ex<arg('--deep',.42))&~firm1&(K1!='sewn skin');_,wv=weld(P,2e-6)
# the tips of the locks: where the surface turns all round within one corner
nv=np.zeros((wv.max()+1,3));nq=np.zeros(wv.max()+1);fa=np.cross(P[F1[:,1]]-P[F1[:,0]],P[F1[:,2]]-P[F1[:,0]]);fa/=np.linalg.norm(fa,axis=1,keepdims=True)+1e-15
for q_ in range(3):np.add.at(nv,wv[F1[:,q_]],fa);np.add.at(nq,wv[F1[:,q_]],1)
tip=np.linalg.norm(nv,axis=1)/np.maximum(nq,1)<arg('--tip',.42);tip&=nq>2;hh=np.isin(np.arange(len(P)),np.unique(F1[np.isin(K1,['back hair ','front hair','its inside'])]));lock|=tip[wv]&hh;print('tips held',int(tip.sum()))
def hold(free_):
    q=np.zeros(wv.max()+1,bool);q[wv[F1[~free_].ravel()]]=1;q[wv[lock]]=1;return q[wv]
fl=[];nw_=dict(uvw=arg('--uv',.30),nrm=.0004);print('seldom seen',int(deep.sum()),'of the free',int((~firm1).sum()))
steps=lambda e1,e2,n:[dict(name='seldom seen',lock=hold(deep),target=0,error=e1,flags=fl),dict(name='what is left',lock=lock,target=n,error=e2,flags=fl)]
if '--sweep' in sys.argv:
    for e1,e2,uw in((.002,.0009,.3),(.003,.0012,.3),(.004,.0015,.3),(.004,.0015,.6),(.005,.002,.5)):nw_['uvw']=uw;G_,l_=run(h,F1,steps(e1,e2,0),[],**nw_);print(e1*1000,e2*1000,uw,[x['to'] for x in l_],'edge',{k:float(v) for k,v in outline(P,F,G_).items()},'other colour, of 1000: mean, worst',looks(h,F,G_,tex,.42,(0,1.67,0)),flush=True)
    sys.exit()
F2,log=run(h,F1,steps(arg('--inner',.004),arg('--most',.0015),max(want,nf+400)),[],**nw_)
key={tuple(sorted(t)):k for t,k in zip(F1.tolist(),K1)}
def kinds(F2,P,F1,K1):
    t=cKDTree(P[F1].mean(1));k=K1[t.query(P[F2].mean(1))[1]];return np.array([key.get(tuple(sorted(q)),k[i]) for i,q in enumerate(F2.tolist())],object)
K2=kinds(F2,P,F1,K1);da,db=off(P,F1,F2);print('\n%-14s %8s %8s %8s %10s'%('head','before','seen','after','off mm'));rows=[]
for k in('face','front hair','its inside','neck front','sewn skin','neck behind','back hair '):
    a,b,e=(kind==k).sum(),(K1==k).sum(),(K2==k).sum();o=da[K1==k].max() if b else 0;rows.append((k.strip(),int(a),int(b),int(e),round(float(o),2)));print('%-14s %8d %8d %8d %10.2f'%rows[-1])
print('%-14s %8d %8d %8d'%('all',len(F),len(F1),len(F2)));ol=outline(P,F,F2);print('outer edge, mm, by the turn of the head',ol);same=sum(tuple(sorted(t)) in {tuple(sorted(q)) for q in F2.tolist()} for t in F1[np.isin(K1,['face','front hair','neck front'])].tolist());print('firm triangles',nf,'untouched',same,'pass',log)
report['head']=dict(rows=rows,all=[len(F),len(F1),len(F2)],edge=ol,firm=nf,over=max(0,len(F2)-want))
def pack(p,F,keep=()):
    u=np.unique(F);to=np.full(len(p['P']),-1);to[u]=np.arange(len(u));return {**{k:v[u] for k,v in p.items() if k!='F'},'F':to[F]}
new=dict(head=pack(h,F2));new['head']['kind']=K2
# ---------------------------------------------------------------- the body
b=parts['body'];P,F=b['P'].astype(float),b['F'].astype(int);want=arg('--body',5000);dom=np.array([n.replace('mixamorig:','') for n in names],object)[b['J'][np.arange(len(P)),b['W'].argmax(1)]];md=dom[F[:,0]];m=P[F].mean(1);tb=cv2.imread(DUMP+C['dump']+'/tex0.png');cb=samp(tb,b['U'][F].mean(1))[:,::-1].astype(float)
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
    n=p_.pop('n');p_['target']=len(cur)-n+int(n*C.get('least',.12));cur,l=run(b,cur,[p_],W[:3],**bw);log+=l
if len(cur)>want:
    ok=base_.copy();q=np.zeros(w_.max()+1,bool);q[w_[ok]]=1;cur,l=run(b,cur,[dict(name='all together',lock=q[w_],target=want,error=arg('--more',.0030)   )],W[:3],**bw);log+=l
F2=cur;key={tuple(sorted(t)):k for t,k in zip(F1.tolist(),K1)};K2=kinds(F2,P,F1,K1);da,db=off(P,F1,F2,2);print('\n%-14s %8s %8s %8s %10s'%('body','before','seen','after','off mm'));rows=[]
for k in dict.fromkeys(list(still)+list(errs)):
    a,b_,e=(part_==k).sum(),(K1==k).sum(),(K2==k).sum();rows.append((k,int(a),int(b_),int(e),round(float(da[K1==k].max()) if b_ else 0,2)));print('%-14s %8d %8d %8d %10.2f'%rows[-1])
print('%-14s %8d %8d %8d'%('all',len(F),len(F1),len(F2)));ol=outline(P,F,F2,span=1.75);print('outer edge, mm',ol);report['body']=dict(rows=rows,all=[len(F),len(F1),len(F2)],edge=ol,passes=log)
new['body']=pack(b,F2);new['body']['kind']=K2;pickle.dump({**d,'parts':new},open(O+'-thin.pkl','wb'));json.dump(report,open(O+'-thin.json','w'),default=float);print({k:(len(p['P']),len(p['F'])) for k,p in new.items()})
