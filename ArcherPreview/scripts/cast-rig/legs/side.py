import sys;G,o,*V=sys.argv[1:];sys.argv=['x',G,'/dev/null','Casual_Walk','0','0'];exec(open('look.py').read().split("if __name__")[0]);sys.path.insert(0,'/home/claude/wt/scene/ArcherPreview/scripts/cast-rig/faces')
J0,W0=J.copy(),W.copy()
import fl
M=fl.Glb(G);rows=[]
for v in V:
    if v=='r2':J,W=J0,W0
    else:d=np.load(v);J=d['J'].astype(int);W=d['W'].astype(float)
    r=[]
    for t,y in((.05,90),(.25,90),(.45,90),(.6,90),(.75,90),(.95,90),(.25,180),(.75,180),(.5,0)):
        X=skin(t*end).astype('f4');n=np.cross(X[M.F[:,1]]-X[M.F[:,0]],X[M.F[:,2]]-X[M.F[:,0]]);Nn=np.zeros_like(X)
        for k in range(3):np.add.at(Nn,M.F[:,k],n)
        Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12;r.append(fl.label(fl.view(M,y,.9,.38,330,P=X,N=Nn.astype('f4'),shade=.12),f'{v[:-4]} {t}'))
    rows.append(fl.row(r))
cv2.imwrite(o,np.concatenate(rows),[1,88])
