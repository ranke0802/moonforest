# shorten.py PLAIN.glb [CM=6.3] : the herbalist's neck made shorter in the model itself (2026-12-24, user: "제나 목 진짜 너무 길어 너무 무서워").
# The head comes down along the neck by CM (she is 1.85 m in the file): the Head joint, its bind matrices and everything the head carries by the same
# way; the throat and its high collar are shortened evenly, so the collar closes under the jaw; the skin below the collar's rim holds as the collar
# does and lies 4 mm further in, so it never comes through. Face, hair, dress, picture, clips and triangles stay. The clips only turn the Head
# joint, they never move it: no pose can bring the old length back (cast-models.js used to set the joint down after each sample, and held poses
# went without). PLAIN.glb: the r3 model with a readable (png/jpg) picture, only for telling skin from cloth.
import importlib.util,json,re,sys
from pathlib import Path
import numpy as np
here=Path(__file__).resolve();a=sys.argv[1:];sys.argv=['x'];spec=importlib.util.spec_from_file_location('r3',here.parents[1]/'residents-r3.py');R=importlib.util.module_from_spec(spec);spec.loader.exec_module(R);sys.path.insert(0,str(here.parents[1]/'faces'));import fl
ID='moonforest-tripo-herbalist';d=float(a[1] if len(a)>1 else 6.3)/100;A,C=R.A,R.C;f=A/'npc-v03-resident-face-rig-r3.json';M=json.loads(f.read_text());row=M['assets'][ID];g=json.loads((A/row['model']).read_text());before=set(row['resources']+[row['model']])
at=g['meshes'][0]['primitives'][0]['attributes'];P=R.acc(g,at['POSITION']).astype(float);J=R.acc(g,at['JOINTS_0']).astype(int);W=R.acc(g,at['WEIGHTS_0']).astype(float);plain=fl.Glb(a[0]);assert np.abs(plain.P-P).max()<1e-5
sk=g['skins'][0];nm=[g['nodes'][i]['name'].replace('mixamorig:','') for i in sk['joints']];IB=R.acc(g,sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);T=np.linalg.inv(IB)[:,:3,3];nk=nm.index('Neck');h=[i for i,x in enumerate(nm) if x.startswith('Head') or 'headfront' in x]
hw=(W*np.isin(J,h)).sum(1);off=T[nm.index('Head')]-T[nk];ln=np.linalg.norm(off);dr=off/ln;assert d<ln
c=fl.samp(plain.tex,plain.U[None])[0].astype(float);sat=(c.max(1)-c.min(1))/c.max(1);purple=c[:,0]>c[:,1];cream=~purple&(sat<.24)&(c[:,2]>150);skin=~purple&~cream&(c[:,2]>205)&(c[:,2]-c[:,0]>45);st=lambda p,q,x:np.clip((x-p)/(q-p),0,1)
x,y,z=P.T;yb=np.interp(z,[-.12,0,.10],[1.500,1.470,1.490]);box=(np.abs(x)<.085)&(z>-.13)&(z<.150)&(y>1.38)&(y<1.60);throat=skin&box&(z<.119)&(y<1.592);collar=cream&box&(hw<.97);s=hw.copy();even=st(0,1,(y-yb)/(1.585-yb));s[throat|collar]=even[throat|collar]
rim=st(1.590,1.555,y)*throat;v=(P-[0,0,.045])*[1,0,1];v/=np.linalg.norm(v,axis=1,keepdims=True)+1e-9;Q=P-v*(.004*rim)[:,None];J2,W2=J.copy(),W.copy()
for i in np.flatnonzero(rim>.01):
    w={}
    for j,q in zip(J2[i],W2[i]):w[int(j)]=w.get(int(j),0)+q
    hh=sum(w.get(k,0) for k in h);t=min(hh,1-.23*rim[i])
    if hh>t:
        for k in h:
            if k in w:w[k]*=t/hh
        w[nk]=w.get(nk,0)+hh-t;o=sorted(w.items(),key=lambda q:-q[1])[:4];o+=[(0,0.)]*(4-len(o));J2[i]=[k for k,_ in o];q=np.array([q for _,q in o]);W2[i]=q/q.sum()
_,iv=np.unique(np.round(P*1e4).astype(int),axis=0,return_inverse=True);iv=iv.ravel();s=(np.bincount(iv,s)/np.bincount(iv))[iv];Q=Q-d*dr*s[:,None]
D=np.eye(4);D[:3,3]=d*dr
for i in h:IB[i]=IB[i]@D
B=R.Bin(g);like=lambda k:{q:w for q,w in g['accessors'][at[k]].items() if q in('componentType','type','normalized')}
new={'POSITION':B.add(Q.astype('<f4'),like('POSITION'),box=True),'JOINTS_0':B.add(J2.astype('<u2'),like('JOINTS_0')),'WEIGHTS_0':B.add(W2.astype('<f4'),like('WEIGHTS_0'))};ib=B.add(IB.transpose(0,2,1).reshape(-1,16).astype('<f4'),{'componentType':5126,'type':'MAT4'},None);B.done();at.update(new);sk['inverseBindMatrices']=ib
n=next(n for n in g['nodes'] if n.get('name')=='mixamorig:Head');n['translation']=[q*(1-d/ln) for q in n['translation']];R.tidy(g);name=R.write(g);row.update(model='./content/'+name,resources=R.names(g));f.write_text(json.dumps(M,indent=2,ensure_ascii=False)+'\n')
p=R.ROOT/'src/v03/resident-face-models.js';t=p.read_text();t=re.sub(r'("'+ID+r'": )"[0-9a-f]{64}"',r'\1"'+name[:-5]+'"',t);t=re.sub(r'("'+ID+r'": )"-[^"]*"',r'\1"-neck-face-r3"',t);p.write_text(t)
every=''.join(q.read_text() for q in A.glob('*.json') if q.name not in('resource-sizes.json','resource-index.json'));q=A/'resource-sizes.json';z_=json.loads(q.read_text())
for k in(x.split('/')[-1] for x in before-set(row['resources']+[row['model']])):
    if k not in every:(C/k).unlink();z_['files'].pop(k,None);print('gone',k[:12])
for k in(x.split('/')[-1] for x in row['resources']+[row['model']]):z_['files'][k]=(C/k).stat().st_size
z_['files']=dict(sorted(z_['files'].items()));q.write_text(json.dumps(z_,separators=(',',':'))+'\n');print(name[:12],'corners moved',int((s>0).sum()),'head joint',round(ln-d,4),'m above the neck')
