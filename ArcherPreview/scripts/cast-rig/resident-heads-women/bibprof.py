from base import *
import pickle
def prof(P,F,yaws=(90,70,55,40),y0=1.24,y1=1.45,n=106):
    # the front outline seen from her left at each angle: how far ahead, mm, by height; and how sharply it turns (degrees over 24 mm)
    ys=np.linspace(y0,y1,n);out={};E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0)
    for y in yaws:
        R=rot(y);X=P@R.T;u=-X[:,0];a,b=E[:,0],E[:,1];o=np.full(n,-9.)
        for i,t in enumerate(ys):s=(X[a,1]-t)*(X[b,1]-t)<=0;f=(t-X[a[s],1])/np.where(np.abs(X[b[s],1]-X[a[s],1])<1e-12,1,X[b[s],1]-X[a[s],1]);o[i]=(u[a[s]]+(u[b[s]]-u[a[s]])*f).max()
        d=ys[1]-ys[0];k=6;an=np.degrees(np.arctan2(np.gradient(o),d));tn=np.full(n,0.);tn[k:-k]=an[2*k:]-an[:-2*k];out[y]=(ys,o,tn)
    return out
if __name__=='__main__':
    b=pickle.load(open('w/herbalist-%s.pkl'%sys.argv[1],'rb'))['parts']['body'];P=b['P'].astype(float);F=b['F'];m=P[F].mean(1);t=(m[:,2]>.03)&(np.abs(m[:,0])<.19)&(m[:,1]>1.2)&(m[:,1]<1.5);im=np.full((700,1200,3),235,'u1')
    for k,(y,(ys,o,tn)) in enumerate(prof(P,F[t]).items()):
        print(y,'most ahead %.1f mm at %.3f'%(o.max()*1000,ys[o.argmax()]),'sharpest turn %.0f deg at %.3f'%(-tn.min(),ys[tn.argmin()]));pt=np.stack([40+k*290+(o-o.min())*2800,(1.45-ys)*3200+10],1).astype(int);cv2.polylines(im,[pt],False,(60,40,30),2,16)
        for q,v in zip(pt[::10],ys[::10]):cv2.putText(im,'%.2f'%v,(int(k*290)+2,int(q[1])),0,.35,(180,0,0),1)
    cv2.imwrite('/home/claude/agents/jenabody/bibp-%s.png'%sys.argv[1],im)
