from glb import *;import cv2
f=mesh('Warrior_Face_Mesh');P=f['POSITION'];T=f['I']
u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True);inv=inv.ravel();W=inv[T]
n=np.cross(u[W[:,1]]-u[W[:,0]],u[W[:,2]]-u[W[:,0]]);A=np.linalg.norm(n,axis=1);n/=A[:,None]+1e-15
E={}
for k,t in enumerate(W):
    for a,b in ((0,1),(1,2),(2,0)):E.setdefault(tuple(sorted((t[a],t[b]))),[]).append(k)
c=u[W].mean(1)
def grow(lim):
    seed=np.argmin(np.linalg.norm(c-[0,.815,.115],axis=1));S={seed};Q=[seed]
    while Q:
        k=Q.pop();t=W[k]
        for a,b in ((0,1),(1,2),(2,0)):
            for j in E[tuple(sorted((t[a],t[b])))]:
                if j not in S and np.degrees(np.arccos(np.clip(n[j]@n[k],-1,1)))<lim:S.add(j);Q.append(j)
    return np.array(sorted(S))
def draw(S,out,ids=None,box=(-.066,.066,.785,.912),S0=15000):
    x0,x1,y0,y1=box;H,Wd=int((y1-y0)*S0),int((x1-x0)*S0);im=np.zeros((H,Wd,3),np.uint8);s=set(S)
    for k in np.argsort(u[W][:,:,2].max(1)):
        p=u[W[k]];q=np.stack([(p[:,0]-x0)*S0,(y1-p[:,1])*S0],1).round().astype(np.int32);b=(90,150,255) if k in s else (255,110,50)
        cv2.fillPoly(im,[q],tuple(int(v*(.35+.65*abs(n[k][2]))) for v in b));cv2.polylines(im,[q],True,(20,20,20),1,cv2.LINE_AA)
        if ids and A[k]*S0*S0>1500:
            m=q.mean(0).astype(int);cv2.putText(im,str(k),(m[0]-14,m[1]+4),0,.36,(255,255,255),1,cv2.LINE_AA)
    cv2.imwrite(out,im)
if __name__=='__main__':
    print('seg');I=[]
    for l in (25,32,40,50):
        S=grow(l);print(l,len(S));draw(S,f'/tmp/seg{l}.jpg',S0=7000);I.append(cv2.imread(f'/tmp/seg{l}.jpg'))
    cv2.imwrite('/tmp/seg.jpg',np.vstack([np.hstack(I[:2]),np.hstack(I[2:])]))
