# headthin.py NAME [--head 12000] [--px 2048] : the head with its triangles where one looks, laid out anew and painted from the dense one. w/NAME-full.pkl, w/NAME-head.png -> w/NAME-headthin.pkl, w/NAME-headthin.png
#  The face, the ears, the front of the neck and the hair on the forehead and before the ears stay triangle for triangle. What nobody can see goes. Of the rest the locks that stand free keep their edge; crown, bun and nape give the most.
#  Thinned as one skin (no seams of the picture in the way); the new picture is taken from the nearest place of the dense net, hair from hair and skin from skin, so that no colour comes over from the island next to it.
from thinlib import *
from cast import person,CAST
import pickle,xatlas
TAG=sys.argv[sys.argv.index('--tag')+1] if '--tag' in sys.argv else '';who=sys.argv[1];O=HERE+'/w/'+who;arg=lambda k,v:type(v)(sys.argv[sys.argv.index(k)+1]) if k in sys.argv else v
d=pickle.load(open(O+'-full.pkl','rb'));C={**d['C'],**({} if d['C'].get('stand_in') else CAST[who])};S,at=d['S'],d['at'];CTX.update(names=d['names'])
# ---------------------------------------------------------------- the head
h=d['parts']['head'];P,F=h['P'].astype(float),h['F'].astype(int);want=arg('--head',12000);tex=cv2.imread(O+'-head.png');m=h['raw'][F].mean(1);c=np.median(np.stack([samp(tex,(h['U'][F]*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float)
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
# a beard is hair: next to the locks on the forehead, before the crown; the eyes and the mouth are named apart, they keep every triangle whatever cast.py's easy says of the face
kind[(kind=='face')&~skin&~box&(m[:,1]<nw['eye']-.12*hN)]='beard';fine_=np.zeros(len(F),bool)
for x,y,rx,ry in C.get('eyes',[])+C.get('mouth',[]):fine_|=(np.abs(m[:,0]-x)<rx)&(np.abs(m[:,1]-y)<ry)&(m[:,2]>nw['front']-.8*hN)
vf=O+'-vis.npy';vis=np.load(vf) if os.path.exists(vf) and os.path.getmtime(vf)>os.path.getmtime(O+'-full.pkl') else seen(P,F,n=1200);np.save(vf,vis);firmk=['face','front hair','neck front','beard'];firm=np.isin(kind,firmk);show=vis>0;show=np.where(firm,grow(P,F,show&firm,1)&firm|show,vis>2);
show|=h['rim'][F].any(1);F1=F[show];K1=kind[show];fine_=fine_[show]
# ---- one corner a place
f_,wv=weld(P,2e-6);n=len(f_);G0=wv[F1];ok=(G0[:,0]!=G0[:,1])&(G0[:,1]!=G0[:,2])&(G0[:,2]!=G0[:,0]);G0,K1,fine_=G0[ok],K1[ok],fine_[ok];V=P[f_];Nw=np.zeros((n,3));np.add.at(Nw,wv,h['N']);Nw/=np.linalg.norm(Nw,axis=1,keepdims=True)+1e-12;rim=np.zeros(n,bool);rim[wv[h['rim']]]=1
hairT=np.isin(K1,['front hair','its inside','back hair ','beard']);ishair=np.zeros(n);cnt=np.zeros(n)
for q in range(3):np.add.at(ishair,G0[:,q],hairT);np.add.at(cnt,G0[:,q],1)
ishair/=np.maximum(cnt,1);lock=np.zeros(n,bool);lock[G0[np.isin(K1,firmk)].ravel()]=1;lock|=rim
# locks that stand free: the other side of the hair is near, and there is air behind it
sm=np.cross(V[G0[:,1]]-V[G0[:,0]],V[G0[:,2]]-V[G0[:,0]]);sm/=np.linalg.norm(sm,axis=1,keepdims=True)+1e-15;mt=V[G0].mean(1)
@njit(cache=True)
def through(o,dv,T,near,far):
    out=np.full(len(o),far)
    for i in range(len(o)):
        for t in range(len(T)):
            a=T[t,0]
            if abs(a[0]-o[i,0])>far+.02 or abs(a[1]-o[i,1])>far+.02 or abs(a[2]-o[i,2])>far+.02:continue
            e1=T[t,1]-a;e2=T[t,2]-a;p=np.cross(dv[i],e2);de=(e1*p).sum()
            if abs(de)<1e-16:continue
            s=o[i]-a;u=(s*p).sum()/de
            if u<0 or u>1:continue
            q=np.cross(s,e1);v=(dv[i]*q).sum()/de
            if v<0 or u+v>1:continue
            r=(e2*q).sum()/de
            if r>near and r<out[i]:out[i]=r
    return out
thick=through(mt-sm*1e-5,-sm,V[G0],1e-4,.022);loose=(thick<C.get('lock',.0105))&hairT&~np.isin(K1,firmk);loose=loose&(np.bincount(np.repeat(np.arange(len(G0)),3),weights=(cKDTree(mt[loose]).query(V[G0].reshape(-1,3))[0]<.004).astype(float))>=2)
ar=np.linalg.norm(np.cross(V[G0[:,1]]-V[G0[:,0]],V[G0[:,2]]-V[G0[:,0]]),axis=1);ex=vis[show][ok]/np.maximum(ar,1e-10);ex/=np.percentile(ex,90);firm1=np.isin(K1,firmk);deep=(ex<arg('--deep',.42))&~firm1&~loose
nv=np.zeros((n,3));nq=np.zeros(n)
for q in range(3):np.add.at(nv,G0[:,q],sm);np.add.at(nq,G0[:,q],1)
tip=(np.linalg.norm(nv,axis=1)/np.maximum(nq,1)<arg('--tip',.25))&(nq>2)&(ishair>.9);lock|=tip
p=dict(P=V,N=Nw,U=np.c_[(ishair>.5)*1.,np.zeros(n)]);hold=lambda fr:(lambda q:(q.__setitem__(G0[~fr].ravel(),1),q|lock)[1])(np.zeros(n,bool));cw=.0025
def go(e0,e1,e2,want):
    easy=[];base0=np.zeros(n,bool);base0[G0[fine_].ravel()]=1;base0|=rim|tip
    for k_e,mm in ({} if want>12000 else C.get('easy',{})).items():
        on=(K1==k_e)&~fine_;q=np.zeros(n,bool);q[G0[~on].ravel()]=1;easy.append(dict(name=k_e,lock=q|base0,target=0,error=mm/1000))
    D=easy+[dict(name='crown, bun, nape',lock=hold(~firm1&~loose),target=0,error=e2*.5),dict(name='seldom seen',lock=hold(deep),target=0,error=e0),dict(name='loose locks',lock=hold(loose),target=0,error=e1),dict(name='all but the firm',lock=lock,target=want,error=e2)];return run(p,G0,D,[],color=cw,nrm=.0005)
print({k:int((K1==k).sum()) for k in firmk},'eyes and mouth',int(fine_.sum()));print('locks that stand free',int(loose.sum()),'seldom seen',int(deep.sum()),'tips',int(tip.sum()),'firm',int(firm1.sum()))
if '--easy' in sys.argv:
    for ee in(dict(face=.2,beard=.5,**{'front hair':.3}),dict(face=.3,beard=.8,**{'front hair':.5}),dict(face=.45,beard=1.,**{'front hair':.8})):C['easy']=ee;Q,l=go(.004,.0008,.0015,want);print(ee,[(x['name'],x['from']-x['to']) for x in l],len(Q),'edge',{k:float(v) for k,v in outline(V,G0,Q).items()},flush=True)
    sys.exit()
if '--sweep' in sys.argv:
    for e in((.004,.0008,.0015),(.005,.001,.002),(.006,.0012,.003),(.006,.0009,.004)):Q,l=go(*e,want);print([x*1000 for x in e],[x['to'] for x in l],'edge',{k:float(v) for k,v in outline(V,G0,Q).items()},flush=True)
    sys.exit()
# a net with room (--head over 12000): the passes that go by error alone give way until they leave what is asked for; the last one goes down to it, wherever it costs least
e_=list(C.get('errs',(arg('--e0',.006),arg('--e1',.0012),arg('--e2',.003))))
if want>=len(G0):F2,log=G0.copy(),[]
else:
    for _ in range(14):
        F2,log=go(*e_[:2],e_[2],want)
        if len(F2)>=want*.985:break
        e_=[x*.8 for x in e_[:2]]+[e_[2]*.8]
    F2,log=go(e_[0],e_[1],e_[2],want) if len(F2)<want else (F2,log)
    if len(F2)>want*1.01:F2,log=run(dict(P=V,N=Nw,U=np.c_[(ishair>.5)*1.,np.zeros(n)]),F2,[dict(name='down to it',lock=lock,target=want,error=.02)],[],color=.0025,nrm=.0005)
    print('errors, mm',[round(x*1000,2) for x in e_],'passes',[(x['name'],x['to']) for x in log])
# ---- what is left, and how far it is from what it was
t_=cKDTree(mt);K2=K1[t_.query(V[F2].mean(1))[1]];same={tuple(sorted(q)):i for i,q in enumerate(G0.tolist())};mate=np.array([same.get(tuple(sorted(q)),-1) for q in F2.tolist()]);K2[mate>=0]=K1[mate[mate>=0]];da,db=off(V,G0,F2);ol={k:float(v) for k,v in outline(V,G0,F2).items()};rows=[];print('\n%-14s %8s %8s %8s %12s %8s'%('head','before','seen','after','off mm 99%','most'))
for k in firmk+['its inside','sewn skin','neck behind','back hair ']:
    a,b,e=(kind==k).sum(),(K1==k).sum(),(K2==k).sum();q=da[K1==k];rows.append((k.strip(),int(a),int(b),int(e),round(float(np.percentile(q,99)),2) if b else 0,round(float(q.max()),2) if b else 0));print('%-14s %8d %8d %8d %12.2f %8.2f'%rows[-1])
print('%-14s %8d %8d %8d'%('all',len(F),len(G0),len(F2)));print('outer edge, mm (the farthest place), by the turn of the head',ol);print('firm triangles',int(firm1.sum()),'of them untouched',int(((mate>=0)&np.isin(K2,firmk)).sum()))
# ---- laid out anew: three nets of different fineness in one sheet
px=arg('--px',2048);hairN=np.isin(K2,['front hair','its inside','back hair ','beard']);grp=np.where(K2=='face',0,np.where(np.isin(K2,['front hair','neck front','beard']),1,2));fine=C.get('fine',(1.75,1.2,.95));tpu=None
def lay(tpu):
    A=xatlas.Atlas();sets=[]
    for g in(0,1,2):
        t=F2[grp==g];u=np.unique(t);to=np.full(len(V),-1);to[u]=np.arange(len(u));sets.append((np.flatnonzero(grp==g),u));A.add_mesh((V[u]*fine[g]).astype('f4'),to[t].astype('u4'),Nw[u].astype('f4'))
    co=xatlas.ChartOptions();co.max_iterations=2;co.max_cost=C.get('cost',2.5);po=xatlas.PackOptions();po.resolution=px;po.padding=max(4,px//256);po.texels_per_unit=tpu;po.bruteForce=False;po.create_image=False;po.rotate_charts=True;A.generate(co,po);return A,sets
area=np.linalg.norm(np.cross(V[F2[:,1]]-V[F2[:,0]],V[F2[:,2]]-V[F2[:,0]]),axis=1)/2;tpu=px*np.sqrt(.70/(area*np.array(fine)[grp]**2).sum())
for _ in range(12):
    A,sets=lay(tpu)
    if A.atlas_count==1 and A.width<=px and A.height<=px:break
    tpu*=.955
print('new sheet: charts',A.chart_count,'filled %.2f'%A.utilization,'texels a metre',round(tpu),'-> face %.3f mm a texel'%(1000/tpu/fine[0]))
VV,UU,FF,own=[],[],[],np.zeros(len(F2),int);base=0;FN=np.zeros((len(F2),3),int)
for g,(ti,u) in enumerate(sets):vm,ix,uv=A[g];VV.append(u[vm]);uv=np.asarray(uv,float);uv*=np.array([A.width,A.height])/px;UU.append(uv);FN[ti]=ix.astype(int)+base;base+=len(vm)
VV=np.concatenate(VV);UU=np.concatenate(UU);assert (VV[FN]==F2).all()
# ---- painted from the dense net
T0=tex.shape[0];HF=Head(C['head']);t4=HF.tex;t2=cv2.resize(t4,(T0,T0),interpolation=cv2.INTER_AREA);del HF
SS=1;_,Qn,Bn=ras(np.c_[UU*px,np.zeros(len(UU))],FN,px,px);hit=Qn>=0;tq=Qn[hit];bq=Bn[hit].astype(float);pos=(V[F2[tq]]*bq[...,None]).sum(1);nn=(Nw[F2[tq]]*bq[...,None]).sum(1)
Fs=F[show][ok];sU=h['U'];hs=np.isin(K1,['front hair','its inside','back hair ','beard'])
@njit(cache=True)
def near_(p,nm,T,TN,C_,want,cls):
    best=np.full(len(p),-1);bc=np.zeros((len(p),3))
    for i in range(len(p)):
        bd=1e9
        for t in C_[i]:
            if cls[t]!=want[i]:continue
            a,b,c=T[t,0],T[t,1],T[t,2];ab=b-a;ac=c-a;ap=p[i]-a;d00=(ab*ab).sum();d01=(ab*ac).sum();d11=(ac*ac).sum();d20=(ap*ab).sum();d21=(ap*ac).sum();dn=max(d00*d11-d01*d01,1e-20);v=(d11*d20-d01*d21)/dn;w=(d00*d21-d01*d20)/dn;v=min(max(v,0.),1.);w=min(max(w,0.),1.);s=v+w
            if s>1:v/=s;w/=s
            q=a+ab*v+ac*w;e=((p[i]-q)**2).sum()
            if (nm[i]*TN[t]).sum()<-.1:e=e*4+9e-6
            if e<bd:bd=e;best[i]=t;bc[i,0]=1-v-w;bc[i,1]=v;bc[i,2]=w
    return best,bc
TT=V[G0];cand=[];who_=[]
long=np.maximum(np.linalg.norm(TT[:,1]-TT[:,0],axis=1),np.linalg.norm(TT[:,2]-TT[:,0],axis=1));k_=np.clip(np.ceil(long/.003),1,10).astype(int)
for q in np.unique(k_):
    t=np.flatnonzero(k_==q)
    for i in range(q+1):
        for j in range(q+1-i):cand.append(TT[t,0]*(1-(i+j)/q)+TT[t,1]*(i/q)+TT[t,2]*(j/q));who_.append(t)
cand=np.concatenate(cand);who_=np.concatenate(who_);tid=np.full(len(tq),-1);bar=bq.copy();ex_=mate[tq]>=0
# a triangle that is there still: the same place of the same triangle
perm=np.zeros((len(F2),3),int);mm=np.flatnonzero(mate>=0);perm[mm]=(F2[mm][:,:,None]==G0[mate[mm]][:,None,:]).argmax(1);tid[ex_]=mate[tq[ex_]];bar[ex_]=np.take_along_axis(bq[ex_],perm[tq[ex_]],1)
rest=np.flatnonzero(~ex_)
for cl in(True,False):
    r=rest[hairN[tq[rest]]==cl];sel=hs[who_]==cl
    if len(r) and sel.any():tr=cKDTree(cand[sel]);ws=who_[sel];b_,c_=near_(pos[r],nn[r],TT,sm,ws[tr.query(pos[r],k=16)[1]],np.full(len(r),cl),hs);tid[r]=b_;bar[r]=c_
assert (tid>=0).all();uv=(sU[Fs[tid]]*bar[...,None]).sum(1);col_=samp(tex,uv).astype(float);isf=(K2[tq]=='face')
hi=samp(t4,uv).astype(float)-samp(t2,uv).astype(float);col_[isf]+=hi[isf]      # the face from the picture as it was generated (4096), with the one step of colour it was given
out=np.zeros((px,px,3));out[hit]=col_
# hair that took skin (a triangle on the edge of both): the hair beside it
sk_=lambda c:(c[...,2]-c[...,0]>62)&(c@LUM>112);hm=np.zeros((px,px),bool);hm[hit]=hairN[tq]&~np.isin(K2[tq],firmk);bad=hm&sk_(out);bad=(cv2.dilate(bad.astype('u1'),np.ones((3,3)))>0)&hm;print('hair that had taken the colour of skin',int((hm&sk_(out)).sum()),'texels',end=' ')
if bad.any():gd=np.argwhere(hm&~bad);dd,i=cKDTree(pos[(hm&~bad)[hit]]).query(pos[bad[hit]],k=5);src=out[hm&~bad][i];out[bad]=np.median(src,1)
print('-> left',int((hm&sk_(out)).sum()))
# round every island its own colour goes on
im=out.astype('f4');m=hit.astype('f4')
for _ in range(max(6,px//128)):
    b1=cv2.blur(im*m[...,None],(3,3));w1=cv2.blur(m,(3,3));nw_=(m==0)&(w1>0);im[nw_]=b1[nw_]/w1[nw_][...,None];m[nw_]=1
im[m==0]=np.median(out[hit],0);pic=im.clip(0,255).round().astype('u1');cv2.imwrite(O+TAG+'-headthin.png',pic)
q=dict(P=V[VV],N=Nw[VV],U=UU,J=h['J'][f_][VV],W=h['W'][f_][VV],F=FN,rim=rim[VV],kind=K2,raw=((V-at)/S)[VV])
pickle.dump({**d,'parts':dict(head=q)},open(O+TAG+'-headthin.pkl','wb'));json.dump(dict(rows=rows,edge=ol,all=[len(F),len(G0),len(F2)],vertices=len(VV)),open(O+TAG+'-headthin.json','w'));print('head: corners',len(VV),'triangles',len(FN))
