# devi.py : the finished head against the raw one: distance of the hair's surface, mm, and the outer edge from five sides
from base import *
import pickle
from people import P as PE
from thinlib import apart
C=PE['herbalist'];H=Head(HERE+'/'+C['head']);V=H.P*C['S']+np.array(C['at']);R=V[H.F];q=pickle.load(open('w/herbalist-j6.pkl','rb'));h=q['parts']['head'];kl=q['kl'];X=h['P'].astype(float)
def pts(F):t=X[F];return np.concatenate([t.mean(1),t[:,0],(t[:,0]+t[:,1])/2])
for n,s in(('hair without the root of the old plait',(kl==0)&~((np.abs(X[h['F']].mean(1)[:,0])<.058)&(X[h['F']].mean(1)[:,2]<.055)&(X[h['F']].mean(1)[:,1]<1.583))),('bow, right half',(kl==2)&(X[h['F']].mean(1)[:,0]<.008)),('bow, left half',(kl==2)&(X[h['F']].mean(1)[:,0]>=.008)),('skin above the collar',(kl==1)&(X[h['F']].mean(1)[:,1]>1.60))):
    d=apart(pts(h['F'][s]),R)*1000;print('%-40s median %.2f 95%% %.2f 99%% %.2f most %.2f mm'%(n,*np.percentile(d,(50,95,99)),d.max()))
n=1400;k=n/.40
for y in(0,45,90,180,135,-45,-90):
    a=[]
    for P,F in((V,H.F),(X,h['F'][kl<3])):Y=(P-[0,1.70,.04])@rot(y).T;a.append(ras(np.stack([Y[:,0]*k+n/2,n/2-Y[:,1]*k,Y[:,2]*k],1),F,n,n)[1]>=0)
    row=int(n/2-(1.592-1.70)*k);a=[z[:row] for z in a];o=[cv2.distanceTransform((~z).astype('u1'),cv2.DIST_L2,5)/k*1000 for z in a];d=max(np.percentile(o[1][a[0]],99.95),np.percentile(o[0][a[1]],99.95));print('outline above the bow from',y,'most %.2f mm'%d)
