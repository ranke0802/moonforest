# shots.py NAME what… : quick pictures of the studio. head: front, 45, side of the new one; face: the expressions; cmp: the sheet for the user
import sys;sys.path.insert(0,'/home/claude/heads2')
from shoot import *
from cast import CAST
import cv2,numpy as np
who=sys.argv[1];C=CAST[who];IDLE={'smith':'Idle_02','valtan':'Seated_Idle'}.get(who,'Idle_Stand');o=dict(clip=IDLE,time=.4);up();OUT='/home/claude/heads2/'
base=C.get('base',who);KO={'chief':'촌장','smith':'대장장이','valtan':'발탄'}[who]
MEN={'toon':True,'pbr':False,'outline':True,'outlinePixels':.4,'interior':True,'interiorStrength':.25,'brightness':1.2,'plain':True,'inkGap':.002}
print({k:v for k,v in (load('new',base) if who!='valtan' else load('new','valtan','/r/valtan-head.glb',extra={'id':'valtan','height':1.46,'look':MEN,'life':'valtan'})).items() if v and k!='v'})
f=lambda w,n=480,a=(0,45,90),**k:[shot(w,n,n,yaw=-y,**{**dict(span=.44,head=.02,fwd=.03),**o,**k}) for y in a]
if 'head' in sys.argv:sheet(OUT+'shots/%s-head.jpg'%who,[f('new'),f('new',a=(-45,180,135))])
if 'close' in sys.argv:sheet(OUT+'shots/%s-close.jpg'%who,[f('new',600,span=.24,head=.0)])
if 'body' in sys.argv:sheet(OUT+'shots/%s-body.jpg'%who,[[shot('new',400,600,yaw=-a,span=2.0,y=.95,**o) for a in(0,45,180)]])
if 'sit' in sys.argv:sheet(OUT+'shots/%s-sit.jpg'%who,[[shot('new',460,560,yaw=-25,span=1.6,y=.78,clip='Seated_Idle',time=.4)]+[shot('new',460,560,yaw=-a,span=.5,head=-.03,clip=c,time=t,turn=0) for a,c,t in((20,'Seated_Teach',1.2),(-60,'Seated_Teach',2.4))],[shot('new',460,560,yaw=-a,span=.5,head=-.03,clip='Seated_Idle',time=.4) for a in(100,150,-140)]])
if 'neck' in sys.argv:sheet(OUT+'shots/%s-neck.jpg'%who,[[shot('new',480,480,yaw=-a,span=.42,head=-.08,turn=t,nod=n,**o) for a,t,n in((0,35,0),(0,-35,15),(60,0,-15))],[shot('new',480,480,yaw=-a,span=.42,head=-.08,clip=c,time=t) for a,c,t in(((0,'Talk_with_Hands_Open',.8),(30,'Talk_with_Hands_Open',2.),(-60,'Listening_Gesture',2.2)) if who!='valtan' else ((0,'Seated_Teach',1.),(30,'Seated_Teach',2.),(150,'Seated_Teach',1.5)))]])
if 'face' in sys.argv:
    K=[('쉼',{}),('반쯤',dict(eyes=.6)),('감음',dict(eyes=1.)),('A',dict(say='A')),('E',dict(say='E')),('O',dict(say='O')),('웃음',dict(face='smile')),('걱정',dict(face='worried')),('화',dict(face='angry')),('놀람',dict(face='surprised'))];g=lambda k,a:shot('new',400,400,yaw=-a,**{**o,'span':.22,'head':C.get('faceat',-.02),'fwd':.05,**k})
    sheet(OUT+'shots/%s-face.jpg'%who,[[g(k,0) for _,k in K[:5]],[g(k,0) for _,k in K[5:]],[g(K[i][1],45) for i in(0,2,3,5,6)]],[[n for n,_ in K[:5]],[n for n,_ in K[5:]],['45도','감음','A','O','웃음']],20)
if 'cmp' in sys.argv:
    OLD=C['src'].split('public')[1]
    load('old',base,OLD,extra={'id':C['asset'],'look':C.get('oldlook',{'toon':True,'pbr':False,'outline':True,'outlinePixels':.4,'interior':True,'interiorStrength':.25,'brightness':1.2}),'life':None,**({'height':1.46} if who=='valtan' else {})});load('elena','apprentice-elena');E=dict(clip='Idle_Stand')
    n=520;art=[]
    for k in('front','left'):
        im=cv2.imread(OUT+'%s-%s.png'%(C['art'],k));s=n/im.shape[0];art.append(Image.fromarray(cv2.resize(im,(int(im.shape[1]*s),n),interpolation=cv2.INTER_AREA)[:,:n,::-1]))
    blank=Image.new('RGB',(n,n),(244,240,241));k=dict(span=.44,head=.02);R=[[art[0],blank,art[1]],f('old',n,**k),f('new',n,**k),f('elena',n,span=.44,head=-.01,**E)]
    # the drawing at three quarters does not exist: her place takes the sheet
    im=cv2.imread(OUT+'%s-sheet.png'%C['art']);R[0][1]=Image.fromarray(cv2.resize(im,(n,n),interpolation=cv2.INTER_AREA)[...,::-1])
    sheet(OUT+'send/%s_비교.jpg'%KO,R,[['원화 정면','원화 네 방향','원화 옆'],['예전 (게임)','45도','옆'],['새 머리 (게임)','45도','옆'],['엘레나 (게임)','45도','옆']],24)
quit()
