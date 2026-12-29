from base import *
import pickle
def G(n):
    D='/tmp/hd/g/'+n;J=json.load(open(D+'/info.json'))['parts'];i=[k for k,p in enumerate(J) if 'head' in p['material']][0];x=M_();x.P,x.N,x.U=[np.fromfile(D+'/p%d.%s'%(i,e),'f4').reshape(-1,k).astype(float) for e,k in(('pos',3),('nrm',3),('uv',2))];x.F=np.fromfile(D+'/p%d.idx'%i,'u4').reshape(-1,3).astype(int);x.tex=cv2.imread(D+'/tex%d.png'%i);return x
def rika():
    D='/home/claude/npcfaces/d/rika/';J=json.load(open(D+'info.json'))['parts'];o=[]
    for i,p in enumerate(J):
        x=M_();x.P,x.N,x.U=[np.fromfile(D+'p%d.%s'%(i,e),'f4').reshape(-1,k).astype(float) for e,k in(('pos',3),('nrm',3),('uv',2))];x.F=np.fromfile(D+'p%d.idx'%i,'u4').reshape(-1,3).astype(int);x.tex=cv2.imread(D+p['tex']) if p.get('tex') else np.full((8,8,3),150,'u1');x.name=p['material'];o.append(x)
    return o
def raw(n,S,at):x=Head(HERE+'/%s-tripo.glb'%n);x.P=x.P*S+np.array(at);x.tex=cv2.resize(x.tex,(2048,2048),interpolation=cv2.INTER_AREA);return x
def stage(s,t):x=M_();x.__dict__.update(pickle.load(open('w/herbalist-%s.pkl'%s,'rb'))['parts']['head']);x.tex=cv2.imread('w/herbalist-%s.png'%t);return x
if __name__=='__main__':
    from people import P
    p=P['herbalist'];R=[('Jena raw',[raw('herbalist',p['S'],p['at'])]),('Jena full',[stage('full','head')]),('Jena now',[G('herbalist')])]+[(n,[G(n)]) for n in('elena','innkeeper','elder','chief','halian','valtan')]
    try:R.append(('rika',rika()))
    except Exception as e:print('rika',e)
    im=[]
    for n,o in R:
        A=np.concatenate([x.P[np.unique(x.F)] for x in o]);top=A[:,1].max();h=A[(A[:,1]>top-.27)];print(n,'top %.3f'%top,'z %.3f %.3f'%(h[:,2].min(),h[:,2].max()),'low %.3f'%A[:,1].min())
        a=(0,top-.16,(np.percentile(h[:,2],1)+np.percentile(h[:,2],99))/2);v=view(o,90,0,.42,a,640,light=.1,back=1.);v=lined(v,.42,(-a[2],a[1]),.05);cv2.putText(v,n,(10,40),0,1,(0,0,200),2);im.append(v)
    im+=[np.full_like(im[0],200)]*(-len(im)%5);grid([im[i:i+5] for i in range(0,len(im),5)],'/home/claude/agents/jenabody/prof0.jpg')
