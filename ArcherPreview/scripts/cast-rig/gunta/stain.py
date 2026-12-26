# stain.py NAME… : what the sheet of a face does to the picture outside of what it draws, in four lights. stain: the largest step (of 255) at least 1 mm away from anything drawn; ring: how many pixels are over 2.
import sys,json,numpy as np,cv2;sys.path.insert(0,'/home/claude/face14');A=sys.argv[1:]
from men import *
from scipy.ndimage import distance_transform_edt as edt
WHO['valtan']=('valtan',None)
LIGHT=dict(sun=dict(sunTint=[1.06,1.03,.94]),shade=dict(sunTint=[.82,.91,1.12],cloudIntensity=.8,rainIntensity=.3),night=dict(sunTint=[.32,.41,.64],skyNight=1),evening=dict(sunTint=[1.15,.94,.77]))
up();out={}
for who in A:
    b,u=WHO[who];load(who,b,u);clip='Sit_Ride' if who=='gunta' else 'Seated_Idle' if who=='baltan' else 'Idle_02' if who=='smith' else 'Idle_Stand';S=512;span=.21;o=dict(clip=clip,time=.5 if who!='gunta' else 0,span=span,head=-.01,fwd=.05,still=1,png=1,near=True);res={};px=S/span/1000
    for yaw,l in((0,'sun'),(-35,'sun'),(0,'shade'),(0,'night'),(0,'evening')):
        for st in(LIGHT[l],):
            q({'js':'(()=>{const s=studio.scene;s.metadata={...s.metadata,toldScene:true,v03Remaster:%s};return 1})()'%json.dumps(dict(active=True,mapId='great-plains',airTint=st['sunTint'],**st))})
            g=lambda **k:np.asarray(shot(who,S,S,yaw=yaw,**{**o,**k})).astype(int);base=g();again=np.abs(g()-base).max() if l=='sun' and not yaw else again
            for n,k in list(dict(A=dict(say='A'),E=dict(say='E'),O=dict(say='O'),half=dict(eyes=.6),shut=dict(eyes=1.),smile=dict(face='smile'),worried=dict(face='worried'),angry=dict(face='angry'),surprised=dict(face='surprised')).items())[:None if l=='sun' else 5:1 if l=='sun' else 2]:
                im=g(**k);d=np.abs(im-base).max(-1);strong=cv2.morphologyEx((d>14).astype('u1'),cv2.MORPH_OPEN,np.ones((2,2)));far=edt(strong==0)>1.0*px;v=np.where(far,d,0);m=int(np.percentile(v[far],99.95));c=int((v>2).sum());r=res.setdefault(n,[0,0,'']);
                if v.max()>r[0]:r[2]=f'{l}{yaw}'
                res[n]=[max(r[0],int(v.max())),max(r[1],c),r[2]]
                if l=='sun' and yaw==-35 or c>150 and l=='sun':cv2.imwrite(f'/home/claude/gunta/g/st-{who}-{n}{yaw}.png',np.hstack([im[...,::-1],np.repeat((np.clip(v*20,0,255)).astype('u1')[...,None],3,2)]).astype('u1'))
                q({'js':'(()=>{const v=studio.cast.%s.record.living;v.lids.show(0);return 1})()'%who})
    out[who]=res;print(who,'still',again,res,flush=True)
quit();json.dump(out,open('/home/claude/gunta/stain.json','w'))
