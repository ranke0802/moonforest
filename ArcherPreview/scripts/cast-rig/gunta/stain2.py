# stain2.py NAME… : a quick look at the same for the others: spoken mouths and shut eyes against the face at rest, seen from the front and from the side.
import sys,json,numpy as np,cv2;sys.path.insert(0,'/home/claude/face14');A=sys.argv[1:]
from men import *
from scipy.ndimage import distance_transform_edt as edt
WHO['valtan']=('valtan',None);S=512;span=.21;px=S/span/1000;up();rows=[];lab=[]
for who in A:
    b,u=WHO[who];load(who,b,u);clip='Sit_Ride' if who=='gunta' else 'Seated_Idle' if who in('baltan','valtan') else 'Idle_02' if who=='smith' else 'Idle_Stand';R=[];N=[]
    for yaw in(0,-35):
        o=dict(clip=clip,time=.5 if who!='gunta' else 0,span=span,head=-.01,fwd=.05,still=1,png=1,near=True,yaw=yaw);g=lambda **k:np.asarray(shot(who,S,S,**{**o,**k})).astype(int);g();base=g()
        lid=lambda v:q({'js':"(()=>{const l=studio.cast.%s.record.living?.lids;if(!l)return 0;l.__s??=l.show;l.show=l.__s;l.show(%f);if(%f>0)l.show=()=>{};return 1})()"%(who,v,v)})
        for n in(('A','E','O','shut') if not yaw else('A','shut')):
            if n=='shut':lid(1.);im=g();lid(0)
            else:im=g(say=n)
            d=np.abs(im-base).max(-1);strong=cv2.morphologyEx((d>14).astype('u1'),cv2.MORPH_OPEN,np.ones((2,2)));far=edt(strong==0)>1.*px;lum=base@np.array([.299,.587,.114]);flat=cv2.erode((cv2.GaussianBlur(np.abs(cv2.Laplacian(lum.astype('f4'),cv2.CV_32F)),(0,0),1.5)<2.).astype('u1'),np.ones((3,3)))>0;v=np.where(far&flat,d,0);k=v>0
            print(who,yaw,n,'skin beside it: covered',int(k.sum()),'median',float(np.median(v[k])) if k.any() else 0,'99%',float(np.percentile(v[k],99)) if k.any() else 0,'max',int(v.max()),'over 2:',int((v>2).sum()),flush=True)
            if n in('A','shut'):R+= [Image.fromarray(im.astype('u1')),Image.fromarray(np.repeat(np.clip(v*25,0,255).astype('u1')[...,None],3,2))];N+=[f'{who} {n} {yaw}','x25']
    rows.append(R);lab.append(N)
quit();sheet('/home/claude/gunta/stain2.jpg',rows,lab,20)
