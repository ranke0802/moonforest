# uvat.py sheet u v ... : what is painted at a place of the atlas
import pickle,cv2,numpy as np,sys
w=sys.argv[1];sh=sys.argv[2];X=pickle.load(open(w+'-tx.pkl','rb'))[sh];on=X['on'];raw=cv2.imread(f'{w}-raw-{sh}.png').astype('f4')[on];col=cv2.imread(f'{w}-tex-{sh}.png').astype('f4')[on];cov=cv2.imread(f'{w}-cov-{sh}.png',0)[on]/255.
yy,xx=np.nonzero(on);a=list(map(float,sys.argv[3:]));H=on.shape[0]
for u,v in zip(a[::2],a[1::2]):
    for flip in(0,1):
        i=np.argmin((xx-u*H)**2+(yy-(v if not flip else 1-v)*H)**2);n=X['n'][i];p=X['p'][i];print('flip' if flip else 'as is',(u,v),'p',p.round(3),'n',(n/np.linalg.norm(n)).round(2),'part',X['part'][i],'col',col[i],'raw',raw[i],'cov',cov[i].round(2),'clean',X['clean'][i].round(2))
