import sys;sys.path.insert(0,'/home/claude/jeff');from gh import *
D='/home/claude/npcfaces/d/driver/';J=json.load(open(D+'info.json'))
class M_:pass
def part(k):
    m=M_();r=lambda e,t,n:np.fromfile(D+k+'.'+e,t).reshape(-1,n)
    m.P=r('pos','f4',3);m.N=r('nrm','f4',3);m.U=r('uv','f4',2);n=len(m.P);m.J=np.fromfile(D+k+'.jnt','f4').reshape(-1,4)
    if m.J.max()>60 or (m.J%1).any() or len(m.J)!=n:m.J=np.fromfile(D+k+'.jnt','u4').reshape(-1,4)
    m.J=m.J.astype(int);m.W=np.fromfile(D+k+'.wgt','f4').reshape(-1,4);m.F=np.fromfile(D+k+'.idx','u4').reshape(-1,3).astype('i4')
    assert m.F.max()<n and m.J.max()<50 and abs(m.W.sum(1)-1).max()<.02,(k,m.F.max(),n,m.J.max())
    m.tex=cv2.imread(D+('tex0.png' if k=='p0' else 'tex1.png'));m.names=J['parts'][0]['joints'];return m
B=part('p0');Fc=part('p1')
def cols(m,F=None):
    F=m.F if F is None else F;b=[(1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6),(.45,.45,.1),(.1,.45,.45),(.45,.1,.45)];return np.stack([samp(m.tex,(m.U[F]*np.array(w,'f4')[None,:,None]).sum(1)[None])[0] for w in b],1).astype(float)
