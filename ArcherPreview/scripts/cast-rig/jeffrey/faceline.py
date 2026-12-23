# faceline.py OUT.json : Jeffrey's lines for src/v03/face-line.js, in the space of the Head joint. jaw: on the crease where his picture had its thick black line (traced from those
from scipy.spatial import cKDTree
# texels), from under the ear to the chin, thin and tapering, on the camera's side. nose: the ridge line of his picture and its mirror (nose3.py), on the side away from the camera.
from texl import *
import pickle
S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575;M=Glb('/home/claude/faces/r3/youth.glb');ib=M.acc(M.j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)[M.names.index('mixamorig:Head')].astype(float)
W=lambda q:q*S+np.array([MID,EYE-eye*S,Z0]);x,y,z=p.T;rat=(c[:,2]+4)/(c[:,0]+4);dark=(lum<128)&(rat>2.25);rows=[]
side_=[(-1,[(.071,.335),(.077,.31),(.10,.26),(.13,.21),(.15,.18),(.19,.13),(.205,.110)]),(1,[(.090,.368),(.095,.35),(.11,.30),(.14,.24),(.16,.185),(.19,.13),(.200,.110)])]
for sg,poly in side_:
    q=np.array(poly);seg=np.linalg.norm(np.diff(q,axis=0),axis=1);cum=np.r_[0,np.cumsum(seg)];s0=np.linspace(0,cum[-1],46);C,N_=[],[]
    pz,py=np.interp(s0,cum,q[:,0]),np.interp(s0,cum,q[:,1]);m=dark&(x*sg>.03);i=np.flatnonzero(m);t=cKDTree(np.c_[z,y][i])
    for a,b in zip(pz,py):
        j=i[t.query_ball_point([a,b],.013)]
        if len(j)<12:continue
        C.append(np.median(p[j],0));N_.append(n[j].mean(0))
    # on over the point of the chin, a little past where the line began to run level
    j=dark&(z>.12)&(y<.135)
    for xx in(.055,.040):
        k=j&(abs(x-sg*xx+.012)<.008)
        if k.sum()>8:C.append(np.median(p[k],0));N_.append(n[k].mean(0))
    C,N_=np.array(C),np.array(N_);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];K=40;s=np.linspace(0,d[-1],K);C=np.stack([np.interp(s,d,C[:,k]) for k in range(3)],1);N_=np.stack([np.interp(s,d,N_[:,k]) for k in range(3)],1)
    for _ in range(6):C[1:-1]=C[1:-1]*.5+(C[:-2]+C[2:])*.25;N_[1:-1]=N_[1:-1]*.5+(N_[:-2]+N_[2:])*.25
    C=W(C);tg=np.gradient(C,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);nr=N_-(N_*tg).sum(1,keepdims=True)*tg;nr/=np.linalg.norm(nr,axis=1,keepdims=True);wd=np.cross(tg,nr);t_=s/d[-1];w=.00112/2*np.minimum(1,.30+.70*np.minimum(t_/.25,(1-t_)/.25));al=np.minimum(1,np.minimum(t_/.18,(1-t_)/.22));P,NN,A,I=[],[],[],[]
    # the crease was modelled as a ridge: the ribbon lies on whatever is highest under it
    V=W(H.P.astype(float));Fv=H.F;near=cKDTree(V)
    for k in range(K):
        for o,a in((-1.5,0),(-.9,1),(.9,1),(1.5,0)):
            g=C[k]+wd[k]*w[k]*o;_,jj=near.query(g,k=10);lift=max(0,((V[jj]-g)@nr[k])[np.linalg.norm((V[jj]-g)-((V[jj]-g)@nr[k])[:,None]*nr[k],axis=1)<.0022].max(initial=0));P.append(g+nr[k]*(min(lift,.003)+.0005));NN.append(nr[k]);A.append(round(float(al[k]*a),3))
        if k:
            for e in range(3):b=(k-1)*4+e;I+=[b,b+1,b+4,b+1,b+5,b+4]
    rows.append(dict(name='jaw '+('right','left')[sg>0],side=sg,shows='toward',fade=dict(zip(('from','full','hold','gone'),(12,35,120,150))),P=np.array(P),N=np.array(NN),a=A,i=I));print(rows[-1]['name'],'length cm',round(d[-1]*S*100,1),'from',C[0].round(3),'to',C[-1].round(3))
spec,B=pickle.load(open('nose.pkl','rb'))
for key,sg in(('left',1),('right',-1)):
    L=spec[key];rows.append(dict(name='nose '+key,side=sg,shows='away',front=.12 if key=='left' else 0,fade=dict(zip(('from','full','hold','gone'),(8,22,58,72))),p=L['p'],n=np.round(L['n'],2).tolist(),a=[round(v*.42,3) for v in L['a']],i=L['i']))
for r in rows:
    if 'P' in r:
        Q=(np.c_[r.pop('P'),np.ones(len(r['a']))]@ib.T)[:,:3];m=r.pop('N')@np.linalg.inv(ib[:3,:3]);m/=np.linalg.norm(m,axis=1,keepdims=True);r['p']=[float('%.5g'%v) for v in Q.ravel()];r['n']=np.round(m,2).ravel().tolist()
cn=(ib@np.array([MID-.006,1.655,.030,1]))[:3];out=dict(color=[.27,.165,.155],center=[float('%.4g'%v) for v in cn],rows=rows);json.dump(out,open(sys.argv[1],'w'),separators=(',',':'));print(len(json.dumps(out)),'bytes')
# for the renders
w_={'color':out['color'],'rows':[dict(side=r['side'],shows=r['shows'],front=r.get('front',0),fade=r['fade'],a=r['a'],i=np.array(r['i']).reshape(-1,3).tolist(),p=(np.c_[np.array(r['p']).reshape(-1,3),np.ones(len(r['a']))]@np.linalg.inv(ib).T)[:,:3].tolist()) for r in rows]};json.dump(w_,open('lines-w.json','w'))
