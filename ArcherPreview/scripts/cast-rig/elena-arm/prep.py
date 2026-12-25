# The apprentice's upper sleeves and her cape (user 2026-12-25), in the order they are run (work folder: /home/claude/joints/arm, these files in it and in its n/):
#   dump2.mjs, dumpstage2.mjs, ride.mjs (DUMP=..)  where her arms point in every clip, stage and on the horse
#   prep.py                                          the new sleeve, the scraps under the cape taken away (build.py, scraps.py, clean.py)
#   drape.py L, drape.py R                           the cape laid over the sleeve for each way of the arm
#   pack.py OUT.glb OUT.js                           the model and the table (src/v03/models/apprentice-elena-sleeves.glb, src/v03/data/elena-cape-drape.js)
#   cycle2.sh NAME                                   the lining kept behind the outside (capepos.mjs, inset.py), then pack.py again
# prep.py : 소매를 만들고 찌꺼기를 걷은 상태(가중치 앞)를 저장한다 -> n/prep.npz
# prep.py : 소매를 만들고 찌꺼기를 걷은 상태(가중치 앞)를 저장한다 -> n/prep.npz
import sys,os;sys.path.insert(0,'/home/claude/joints/arm');sys.path.insert(0,'/home/claude/joints/arm/n');os.chdir('/home/claude/joints/arm')
from clean import *
sleeves();clean();sl=np.unique(build.I[np.isin(l[build.I[:,0]],(1,33))]);normals(sl[touched[sl]])
v,old_,ok=belong()
bow=(np.abs(build.P[:,0])<.075)&(build.P[:,1]>1.255)&(build.P[:,2]>.04);v=v&~bow&~np.isin(l,(1,33));crumb=np.isin(l,(7,10,12,13,32))
P=build.P;cap=v|((old_>.02)&~np.isin(l,(1,33))&~bow&ok&(P[:,1]>1.09)&(P[:,1]<1.33)&crumb)
import re
own=[i for i,n in enumerate(b.J) if re.search('Spine|Shoulder|Arm$|cloth_cape|cloth_hood|Neck',n)];alien=1-b.W[:,own].sum(1);print('남의 뼈에 달린 점은 뺀다',int((cap&(alien>.002)).sum()));cap&=alien<=.002
np.savez('n/prep.npz',P=build.P,N=build.N,I=build.I,uv=build.uv,W=build.W,touched=touched,l=l,cap=cap,v=v,ok=ok,old=old_)
used=np.zeros(len(P),bool);used[build.I.ravel()]=1;m=cap&used;print('망토 점',m.sum())
for sg in(1,-1):
    q=P[m&(P[:,0]*sg>0)];th=np.degrees(np.arctan2(np.abs(q[:,0]),q[:,2]+.014));
    print('쪽',sg,'점',len(q),'y',q[:,1].min().round(3),q[:,1].max().round(3))
    for a in range(0,180,20):
        s=(th>=a)&(th<a+20);r=np.hypot(q[s,0],q[s,2]+.014);
        if s.any():print(a,s.sum(),'y',q[s,1].min().round(3),q[s,1].max().round(3),'r',r.min().round(3),r.max().round(3))
from be import draw
Ic=build.I[cap[build.I].all(1)];Io=build.I[~cap[build.I].any(1)&(P[build.I][:,:,1]>1.0).all(1)];mix=build.I[cap[build.I].any(1)&~cap[build.I].all(1)]
print('망토 면',len(Ic),'섞인 면',len(mix))
R=[]
for F in(Ic,mix):
    col=np.tile(np.array([[190,150,170]]),(len(P),1)).astype('f4');R.append(np.hstack([draw([(P,F,None,col)],yaw=y,cy=1.2,span=.55,px=360) for y in(0,-60,-90,-130,180,90)]))
cv2.imwrite('n/prep.jpg',np.vstack(R))
