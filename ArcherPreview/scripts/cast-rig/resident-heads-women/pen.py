# pen.py NAME [headstage] : how deep the hair and the jaw stand in shoulders and clothes, mm: the head turned 40 degrees to each side and 20 up and down (the neck takes .45 / .35 of it, as in the game), and in every quarter second of all clips. And whether the seam stays shut.
from thinlib import *
import re
from people import P as CAST
import pickle
who=sys.argv[1];st=sys.argv[2] if len(sys.argv)>2 else 'headthin';O=HERE+'/w/'+who;full=pickle.load(open(O+'-full.pkl','rb'));Hp=pickle.load(open(O+'-%s.pkl'%st,'rb'))['parts']['head'] if st!='old' else None;Bp=full['parts']['body'];names=full['names'];JT=json.load(open(O+'-joints.json'));CTX.update(names=names,JT=JT)
iH=names.index('mixamorig:Head');iN=names.index('mixamorig:Neck') if 'mixamorig:Neck' in names else None;inv=[np.linalg.inv(np.array(m).reshape(4,4).T) for m in JT['bind']];pn,ph=inv[iH if iN is None else iN][:3,3],inv[iH][:3,3]
def under(i,r):
    while i>=0:
        if i==r:return True
        i=JT['parent'][i]
    return False
hd=[i for i in range(len(names)) if under(i,iH)]
def W(p):w=np.zeros((len(p['P']),len(names)));np.add.at(w,(np.repeat(np.arange(len(p['P'])),4),p['J'].ravel()),p['W'].ravel());return w

if st=='old':
    from base import part
    a,b=part(CAST[who]['dump'],0),part(CAST[who]['dump'],1);iw=lambda m:(m.W*(m.J==iH)).sum(1)>.5;Hp=dict(P=np.concatenate([a.P[iw(a)],b.P]),J=np.concatenate([a.J[iw(a)],b.J]),W=np.concatenate([a.W[iw(a)],b.W]),rim=np.zeros(0,bool))
WH,WB=W(Hp),W(Bp);hom=lambda p:np.c_[p['P'],np.ones(len(p['P']))].astype(float);XH,XB=hom(Hp),hom(Bp)
def R(ax,d):
    a=np.radians(d);c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]]) if ax=='y' else np.array([[1,0,0],[0,c,-s],[0,s,c]])
def turned(yaw,pit):
    M=np.tile(np.eye(4),(len(names),1,1));Rn=np.eye(3) if iN is None else R('y',yaw*.45)@R('x',pit*.35);yaw,pit=(yaw/.55,pit/.65) if iN is None else (yaw,pit);Rh=Rn@R('y',yaw*.55)@R('x',pit*.65);N=np.eye(4);N[:3,:3]=Rn;N[:3,3]=pn-Rn@pn;Hh=np.eye(4);Hh[:3,:3]=Rh;Hh[:3,3]=(Rn@(ph-pn)+pn)-Rh@ph;M[iN if iN is not None else iH]=N
    for i in hd:M[i]=Hh
    return M
clipM=lambda c,k:np.array(JT['clips'][c][k]).reshape(-1,4,4).transpose(0,2,1)
put=lambda X,w,M:np.einsum('vj,jab,vb->va',w,M,X)[:,:3]
rigid=np.flatnonzero((WH[:,iH]>(.5 if st=='old' else .999))&(Hp['P'][:,1]<np.percentile(Hp['P'][:,1],60)));F=Bp['F'];top=np.flatnonzero(Bp['P'][F][...,1].max(1)>1.25+CAST[who].get('up',0))
def depth(M):
    H_=put(XH,WH,M);B_=put(XB,WB,M);T=B_[F[top]];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;S,I=[],[]
    for i in range(7):
        for j in range(7-i):S.append(T[:,0]*(1-(i+j)/6)+T[:,1]*(i/6)+T[:,2]*(j/6));I.append(np.arange(len(T)))
    S=np.concatenate(S);I=np.concatenate(I);X=H_[rigid];d,i=cKDTree(S).query(X);s=((X-S[i])*n[I[i]]).sum(1);deep=np.where((s<0)&(d<.03)&(-s>.7*d),-s,0)*1000
    # the seam: corners of the head's edge against the same corners of the body
    r=np.flatnonzero(Hp['rim']) if st!='old' else [];e=0
    if len(r):b=np.flatnonzero(Bp['rim']);dd,k=cKDTree(Bp['P'][b]).query(Hp['P'][r]);e=np.linalg.norm(H_[r]-B_[b[k]],axis=1).max()*1000
    k=deep.argmax();return deep.max(),int((deep>10).sum()),int((deep>3).sum()),X[k],e,d.min()*1000
print('turned by hand: yaw, pitch | deepest mm, places over 10, over 3, where | seam opens mm | nearest mm')
for y,q in((0,0),(40,0),(-40,0),(0,20),(0,-20),(40,20),(-40,20),(40,-20),(-40,-20)):a=depth(turned(y,q));print('%4d %4d | %5.1f %4d %4d %s | %.4f | %.1f'%(y,q,a[0],a[1],a[2],a[3].round(3),a[4],a[5]))
where=lambda a:'at %s'%a[3].round(2)
# as the game holds them: neck and head go .66 of the way back to the standing pose (cast-models.js CALM), .28 while they stand
from scipy.spatial.transform import Rotation as Ro,Slerp
bindM=[np.array(m).reshape(4,4).T for m in JT['bind']];bw=[np.linalg.inv(m) for m in bindM];par=JT['parent'];stand=[c for c in('Idle_Stand','Idle_02','Seated_Idle') if c in JT['clips']][0]
def calm(M,share):
    if iN is None:return M
    G=[M[i]@bw[i] for i in range(len(names))];S=clipM(stand,0);GS=[S[i]@bw[i] for i in range(len(names))];M=M.copy();new={}
    for i in(iN,iH):
        p=par[i];pw=new.get(p,G[p]);L=np.linalg.inv(G[p])@G[i];LS=np.linalg.inv(GS[p])@GS[i];q=lambda m:Ro.from_matrix(m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0));L=L.copy();sc=np.linalg.norm(L[:3,:3],axis=0);L[:3,:3]=Slerp([0,1],Ro.concatenate([q(L),q(LS)]))(share).as_matrix()*sc;new[i]=pw@L;M[i]=new[i]@bindM[i]
    for i in hd:
        if i!=iH:M[i]=new[iH]@np.linalg.inv(G[iH])@G[i]@bindM[i]
    return M
print('clips, calmed as in the game: deepest mm, places over 3')
for c in JT['clips']:
    r=[depth(calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66)) for k in range(0,len(JT['clips'][c]),3)];k=int(np.argmax([a[0] for a in r]));print('%-22s %5.1f %4d %s'%(c,r[k][0],r[k][2],r[k][3].round(2)))
game=O+'-game.json'
if os.path.exists(game):
    # the clips as the game plays them (posture.js, joint-care.js), dumped by the studio
    print('clips as the game has them: moments, deepest mm, when, places over 3, seam mm')
    for c,v in json.load(open(game)).items():
        o=[v['names'].index(n) for n in names];r=[depth(np.array(m).reshape(-1,4,4)[o].transpose(0,2,1)) for m in v['data']];k=int(np.argmax([a[0] for a in r]));print('%-22s %3d %5.1f %5.2fs %4d %.4f %s'%(c,len(r),r[k][0],v['times'][k],r[k][2],max(a[4] for a in r),where(r[k])))
Hp['P']=Hp['P']-[0,.05,0];XH=hom(Hp);a=depth(turned(0,0));print('control, head sunk 50 mm:',a[0].round(1),a[1])
