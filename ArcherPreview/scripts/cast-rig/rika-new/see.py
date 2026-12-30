# see.py FACES OUT.jpg names yaws [size] : her face sheet (faces.png, faces.json) laid on the model as face-sheet.js lays it, seen from any side: flat paint, no light, no ink. For a first look without a browser.
#   names: smile,worried,… | lid:lid-closed | say:A | look:left, joined by '+': worried+say:e
import sys,json
import numpy as np,cv2
from look import Model,cam,draw,shot
def main(folder,out,names,yaws,size=300,mid=(0,1.452,.02),span=.215):
    m=Model();J=json.load(open(folder+'/faces.json'));A=cv2.imread(folder+'/faces.png',-1).astype('f4');H,W=A.shape[:2];back=np.linalg.inv(m.ib['mixamorig:Head']);rows=[];ss=2;n=size*ss
    def net(part):s=J['sheets'][part];p=np.array(s['p']).reshape(-1,3);P=(np.c_[p,np.ones(len(p))]@back.T)[:,:3];return P,np.array(s['u']).reshape(-1,2),np.array(s['i'],'i4').reshape(-1,3)
    nets={k:net(k) for k in J['sheets']}
    def layers(name):
        q=[]
        for one in name.split('+'):
            kind,_,v=one.partition(':');
            if not v:
                v=kind
                if v in J['cells']['eyes']:q.append(('eyes',v))
                if v in J['cells']['mouth'] and not any(x.startswith('say:') for x in name.split('+')):q.append(('mouth',v))
            elif kind=='say':q.append(('mouth',v))
            else:q.append(('eyes',v))
        return q
    for y in yaws:
        R=cam(y);base=np.full((n,n,3),240,'u1');zz=np.full((n,n),-np.inf);row=[]
        for part in(m.body,m.head):c,z,_,_=draw(part,R,mid,span,n);z=np.where(np.isfinite(z),z,-np.inf);o=z>zz;base[o]=c[o];zz[o]=z[o]
        for name in names:
            im=base.astype('f4').copy()
            for part,cell in layers(name) if name!='rest' else []:
                P,U,I=nets[part];x,y0,w,h=J['cells'][part][cell];q=dict(P=P,U=np.zeros_like(U),F=I,T=np.zeros((4,4,3),'u1'));_,z,ID,B=draw(q,R,mid,span,n);on=(ID>=0)&(z>zz-.0004);uv=(U[I[ID[on]]]*B[on][:,:,None]).sum(1);px,py=((x+uv[:,0]*w)*W-.5).astype('f4'),((y0+uv[:,1]*h)*H-.5).astype('f4');s=np.concatenate([cv2.remap(A,px[k:k+30000].reshape(-1,1),py[k:k+30000].reshape(-1,1),1).reshape(-1,4) for k in range(0,len(px),30000)]) if len(px) else np.zeros((0,4),'f4');a=s[:,3:]/255;im[on]=im[on]*(1-a)+s[:,:3]*a
            r=cv2.resize(im.clip(0,255).astype('u1'),(size,size),interpolation=cv2.INTER_AREA);
            if y==yaws[0]:cv2.putText(r,name,(5,16),0,.45,(30,30,150),1,cv2.LINE_AA)
            row.append(r)
        rows.append(np.hstack(row))
    cv2.imwrite(out,np.vstack(rows),[1,92])
if __name__=='__main__':main(sys.argv[1],sys.argv[2],sys.argv[3].split(','),[float(v) for v in sys.argv[4].split(',')],int(sys.argv[5]) if len(sys.argv)>5 else 300)
