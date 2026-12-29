# shift.py NAME : what clear.py had moved in the shipped head (beard and hair that would go through the scarf) moved the same way in the new net. w/NAME.T-headthin.pkl -> w/NAME-n20.pkl/.png
from base import *
import pickle,shutil
from scipy.spatial import cKDTree
who=sys.argv[1];D='/tmp/hd/g/'+who;i=[k for k,p in enumerate(json.load(open(D+'/info.json'))['parts']) if p['material'].endswith('-head')][0];r=lambda e,k:np.fromfile(D+'/p%d.%s'%(i,e),'f4').reshape(-1,k).astype(float);P1,U1=r('pos',3),r('uv',2)
o=pickle.load(open(HERE+'/w/%s-headthin.pkl'%who,'rb'))['parts']['head'];q=pickle.load(open(HERE+'/w/%s.T-headthin.pkl'%who,'rb'));h=q['parts']['head']
full=pickle.load(open(HERE+'/w/%s-full.pkl'%who,'rb'))['parts']['head']['P'];d0=cKDTree(full).query(P1)[0]
if len(P1)==len(o['P']):
    e,j=cKDTree(np.c_[o['U'],o['P']*.05]).query(np.c_[U1,P1*.05]);d=P1-o['P'][j];ok=e<8e-4;print(who,'matched',ok.mean().round(3),'moved',int((np.linalg.norm(d,axis=1)>3e-4).sum()),'most mm %.1f'%(np.linalg.norm(d[ok],axis=1).max()*1000));A=o['P'][j][ok].astype(float);d=d[ok]
    P=h['P'].astype(float);dd,k=cKDTree(A).query(P,k=8);w=np.exp(-(dd/.0025)**2)+1e-9*(dd<.012)/(dd+1e-6);w=np.where(dd<.02,w,0);sh=(d[k]*w[...,None]).sum(1)/np.maximum(w.sum(1),1e-12)[:,None];exact=dd[:,0]<1e-5;sh[exact]=d[k[exact,0]];rim=h['rim'];sh[rim]=0;h['P']=(P+sh).astype(h['P'].dtype);print('new net: corners moved',int((np.linalg.norm(sh,axis=1)>3e-4).sum()),'most mm %.1f'%(np.linalg.norm(sh,axis=1).max()*1000))
else:print(who,'corners',len(P1),len(o['P']),'shipped from the generated net, mm: 99%% %.2f most %.2f'%(np.percentile(d0,99)*1000,d0.max()*1000))
pickle.dump(q,open(HERE+'/w/%s-n20.pkl'%who,'wb'));shutil.copy(HERE+'/w/%s.T-headthin.png'%who,HERE+'/w/%s-n20.png'%who)
