# people.py NAME… : each face as it is drawn. Millimetres: x from the middle line, y from the line of the eyes; traced from the dialogue portraits.
# Rows of three are strokes (x, y, width). What stands for one side is drawn on both.
import sys
from facesheet import *
def both(K,p,col,a=1,blur=0,band=True):
    for q in(p,mir(p)):K.put(K.mask(K.band(q) if band else curve(q),blur),col,a)
def tint(K,p,col,a=1,blur=.5,two=True):
    for q in((p,mir(p)) if two else (p,)):K.shade(K.mask(curve(q),blur),col,a)
WARM=(.77,.82,.90)
def brow(K,poly,col,light,xs,rise=0,a=.5):
    # the shape, and a few hairs that stay inside it
    m=np.maximum(K.mask(curve(poly)),K.mask(curve(mir(poly))));K.put(m,col);P=curve(poly)
    for x in xs:
        y=P[np.abs(P[:,0]-x-3)<1.2,1]
        if len(y)>1:
            l,h=y.min(),y.max()
            for q in(1,-1):K.put(K.mask(K.band([(q*x,l+.25*(h-l),.15),(q*(x+2.8),l+.62*(h-l),.6),(q*(x+6.4),l+.9*(h-l)+rise,.15)])),light,a,clip=m)
def nose(K,line,y=-42,w=11.5,a=.55,side=True,tip=True,s=1.):
    # y: the nostrils
    if side:tint(K,[(6*s,-3),(6.5*s,y*.5),(8*s,y+9),(13*s,y+2),(17.5*s,y+4),(17*s,y+12),(12*s,y*.45),(9*s,-6)],WARM,.42*a,1.2)
    tint(K,[(-15*s,y+2.5),(-9*s,y-2.2),(0,y-6.5),(9*s,y-2.2),(15*s,y+2.5),(7*s,y+1.2),(0,y-.6),(-7*s,y+1.2)],WARM,.85*a,.5,False)
    both(K,[(3.8*s,y-2.4,.4),(7*s,y-.2,1.7),(w*s,y+.1,.5)],line,.95);both(K,[(17*s,y+9,.2),(18.3*s,y+4,.9),(15*s,y,.2)],line,.4)
    if tip:K.put(K.mask([(-1.2,y+9),(0,y+17),(1.2,y+9),(0,y+7)],.7),(222,234,248),.36)
def lip(K,line,y,w,up=1.5,th=1.2,dot=2.2,a=.95,under=11,uw=12):
    p=[(-w,y+up,dot),(-w+4.5,y+.25*up,th*1.15),(-w*.45,y-.35,th),(0,y,th*.75),(w*.45,y-.35,th),(w-4.5,y+.25*up,th*1.15),(w,y+up,dot)];p=[(-w-1.5,y+up+.7,.25)]+p+[(w+1.5,y+up+.7,.25)];K.put(K.mask(K.band(p)),line,a)
    tint(K,[(-uw,y-under+.8),(-uw*.4,y-under+1.8),(uw*.4,y-under+1.8),(uw,y-under+.8),(uw*.5,y-under-2.4),(0,y-under-3.2),(-uw*.5,y-under-2.4)],WARM,.55,.5,False)
def socket(K,E,a=.5):
    # the shade between brow and nose, and over the lid
    tint(K,[(12,11),(17,10),(24,8.6),(20,4),(17,-1),(13,-5),(10,0)],WARM,a,1.6)
    tint(K,[(p[0],p[1]+4.2) for p in E['up']]+[(p[0],p[1]+.5) for p in E['up'][::-1]],WARM,a*.8,.7)
def coachman():
    H=Head('coachman',mid=1,eye=1558.5,zc=-.02,top=75,bot=125,keep=dict(hair=(118,122,132),tol=30,force=lambda x,y,z:(np.abs(x)<63)&(y<20)&(z>25),drop=lambda x,y,z:np.abs(x)>70)).choose()
    LINE=(52,74,112)
    E=dict(up=[(21,-.5),(25,3.8),(30,6),(36,6.4),(42,5.2),(47,2.6),(51,-.6)],low=[(51,-.6),(45,-3.8),(38,-5),(30,-4.6),(25,-2.8),(21,-.5)],iris=(36,.7,6.3),color=(80,92,114),
      lash=[(20,-1.2,.5),(24.5,3.8,1.5),(30.5,6.5,2.3),(37,6.9,2.5),(43.5,5.2,2.6),(50,1.4,2.2),(56,-2.4,.4)],under=[(51,-1.2,.5),(45,-4.2,1),(38,-5.4,1),(30,-5,.7),(25,-3.2,.2)],crease=[(23,8,.3),(29,10.4,1),(38,10.8,1.1),(47,8.6,.9),(55,4,.2)],line=LINE)
    H.shape(sockets=[(36,2,29,18,1)]);H.bake().ground(lambda x,y:(np.abs(x)<62)&(y<30)&(y>-26)|(np.abs(x)<24)&(y>-52)&(y<0)|(np.abs(x)<52)&(y>-82)&(y<-34),hairkeep=lambda x,y:(y>26)&(np.abs(x)>38)|(np.abs(x)>60))
    K=Canvas(top=75,bot=125);socket(K,E,.55)
    for sd in(1,-1):eye(K,E,sd)
    brow(K,[(11.5,13.2),(16,17.6),(26,21),(38,21),(49,17.8),(57,12),(64,5.5),(56,9.6),(47,13),(37,14.6),(25,14.4),(15,13)],(70,72,82),(96,98,110),np.arange(14,56,4.2),-1.5)
    both(K,[(19,-7.5,.3),(26,-11,1),(35,-14,1),(44,-14.6,.3)],LINE,.5);both(K,[(56,-3.6,.9),(63,-5,.2)],LINE,.6);both(K,[(52,-9,.2),(57,-10.4,.8),(63,-12.5,.2)],LINE,.5)
    nose(K,LINE,-43);lip(K,(34,44,78),-64,33,up=2.2)
    both(K,[(28,-44,.3),(35,-49,1),(40,-56,1.1),(41,-63,.3)],LINE,.55);both(K,[(50,-46,.2),(51,-56,.9),(48,-68,.9),(43,-80,.2)],LINE,.38)
    K.put(K.mask(K.band([(-28,37,.2),(-10,39.5,.9),(12,39,.9),(27,41,.2)])),LINE,.4);K.put(K.mask(K.band([(-20,46.5,.2),(-4,48.5,.8),(16,47.5,.8),(24,49,.2)])),LINE,.32)
    H.lay(K).cleanhair();return H,1.575
def halian():
    H=Head('halian',mid=-.5,eye=1659,zc=-.02,top=80,bot=125,keep=dict(tol=30,locks=19,force=lambda x,y,z:(np.abs(x)<62)&(y<25)&(z>25),drop=lambda x,y,z:np.abs(x)>70)).choose();LINE=(42,60,100)
    E=dict(up=[(16.5,-2.2),(20.5,2.6),(26,5.3),(33,6),(40,4.7),(47.5,1)],low=[(47.5,1),(42,-3.8),(35,-5.8),(28,-5.6),(21,-4.4),(16.5,-2.2)],iris=(31.6,0,6.5),color=(58,78,104),
      lash=[(15.5,-3,.5),(20,2.6,1.8),(26,5.7,2.6),(33,6.6,2.9),(40.5,5.1,2.8),(47,1.7,2.2),(52,1.2,.4)],under=[(48,.6,1.3),(42,-4.2,1.2),(35,-6.2,1),(28,-6,.7),(21,-4.8,.2)],undera=.95,crease=[(18,5.8,.3),(24,9.2,1),(32,10.2,1.1),(41,8.6,.8),(48,5.4,.2)],line=LINE,underink=(40,46,78))
    H.shape(sockets=[(33,2,28,17,1)]);H.bake().ground(lambda x,y:(np.abs(x)<60)&(y<36)&(y>-20)|(np.abs(x)<22)&(y>-54)&(y<0)|(np.abs(x)<34)&(y>-86)&(y<-50),hairkeep=lambda x,y:(y>40)|(np.abs(x)>58)&(y>-30))
    K=Canvas(top=80,bot=125);socket(K,E,.7)
    for sd in(1,-1):eye(K,E,sd)
    brow(K,[(9,9.2),(9.6,14),(12,17.4),(24,18.6),(38,22),(46,20.2),(57,11.5),(47,15),(38,15.4),(24,11.2),(14,8.6)],(34,38,50),(60,64,82),np.arange(12,48,4.4))
    both(K,[(5.5,9,.2),(4.4,14,.8),(5.6,20,.2)],LINE,.42);both(K,[(18,-9.5,.2),(25,-12,.9),(33,-13,.2)],LINE,.38)
    nose(K,LINE,-44);lip(K,(38,40,78),-67,23,up=-.9,th=1.25,dot=1.6)
    H.lay(K).cleanhair();return H,1.65
def beard(K,H,top,bot,hc,seed=1,n=60):
    # the moustache: its own shape, bristles along its lower rim, strands from the middle outward
    t,b=curve(top),curve(bot);both(K,np.concatenate([t,b[::-1]]),hc,band=False)
    r=np.random.RandomState(seed)
    for u in np.linspace(.03,.97,n):
        i,j=int(u*(len(t)-1)),int(min(u+.05,1)*(len(b)-1));p,q=t[i],b[j]+np.array([.6,-.9])*r.uniform(.3,1.3);m=(p+q)/2+np.array([-.6,.4]);c=np.array(hc)*r.uniform(.72,1.16);both(K,[(p[0],p[1]-.3,.2),(m[0],m[1],r.uniform(.5,1.1)),(q[0],q[1],.12)],c,.75)
def oldman(name,mid,ey,brows=None,smile=.8,color=(56,78,112),cy=1.69,socketw=1,mouth=-67.5,mw=27,stache=None,nos=-42,force=lambda x,y,z:(np.abs(x)<63)&(y<20)&(z>25),drop=lambda x,y,z:np.abs(x)>74,under=-24,hk=30,side=66,lock=999,**more):
    H=Head(name,mid=mid,eye=ey,zc=-.02,top=80,bot=125,keep=dict(tol=30,lock=lock,**more,force=force,beard=lambda x,y,t:(y<-10)&(np.abs(t)<88),drop=drop)).choose();LINE=(36,54,98)
    E=dict(up=[(21,-1.2),(25,3),(31,5.7),(38,6),(45,4.3),(52,.6)],low=[(52,.6),(46,-3.8),(39,-5.6),(31,-5.6),(25,-3.8),(21,-1.2)],iris=(36,.2,6.9),color=color,white=(214,226,236),
      lash=[(20,-2,.5),(24.6,3,1.8),(31,6,2.6),(38,6.5,2.8),(45.5,4.6,2.7),(52,1,2),(58,-1,.4)],under=[(52,0,1),(46,-4.3,1.1),(39,-6,1),(31,-6,.7),(25,-4.2,.2)],crease=[(22,6,.3),(28,9.6,1),(36,10.4,1.1),(45,8.6,.8),(52,5.6,.2)],line=LINE,ink=(22,24,36),underink=(34,44,82))
    H.shape(sockets=[(36,2,29,17,socketw)]);H.bake().ground(lambda x,y:(np.abs(x)<66)&(y<30)&(y>-18)|(np.abs(x)<24)&(y>-54)&(y<0),hairkeep=lambda x,y:(y>hk)|(np.abs(x)>side)|(np.abs(x)>60)&(y<8)|(y<under)&((np.abs(x)>24)|(y<nos-6)),strand=.22)
    K=Canvas(top=80,bot=125);socket(K,E,.6)
    for sd in(1,-1):eye(K,E,sd)
    BR=np.array(H.keep['hair'])*.62;brow(K,brows or [(12,10.5),(13.4,15),(17.5,18.6),(30,20.3),(49,22.4),(57,17),(64,10.5),(56,12.6),(48,14.2),(30,12.4),(20,11)],BR,BR*1.45,np.arange(12,56,3.9))
    both(K,[(17,-8,.2),(23,-11.2,.9),(31,-13,.2)],LINE,.42);both(K,[(54,-4,.2),(59,-3,.8),(64,-1.6,.2)],LINE,.35)
    nose(K,LINE,nos);hc=np.median(H.haircol[(H.fy<-60)&(H.fy>-90)&(np.abs(H.fx)<60)],0)
    lip(K,(30,34,66),mouth,mw,up=1.6*smile,th=1.3,dot=1.8,under=99)
    tint(K,[(-20,mouth+1.5),(0,mouth+4.1),(20,mouth+1.5),(0,mouth+.5)],(.74,.72,.86),.5,.4,False);st=stache or ([(0,-52),(6,-49.6),(12,-49),(22,-51),(31,-54),(38,-59),(43,-67),(45,-76)],[(0,-57.5),(7,-60),(15,-62),(24,-63.4),(30,-65.4),(34,-70),(36,-77)]);beard(K,H,*st,hc)
    H.lay(K).cleanhair();return H,cy
def chief():return oldman('chief',-1,1687)
def foster():
    # the chief's head and picture; his own brow, a softer eye and the corners of the mouth as in his portrait
    return oldman('foster',-1,1302,smile=1.5,color=(58,86,122),cy=1.305,brows=[(9.5,9.6),(10.6,13.4),(14.5,16.6),(28,18.6),(45,20.6),(54,17),(64,9.6),(54,12.4),(45,13.4),(28,11.8),(18,10.4)])
def smith():
    return oldman('smith',-5.5,1691,force=lambda x,y,z:(np.abs(x)<66)&(y<28)&(z>20)&(z<92),drop=lambda x,y,z:(np.abs(x)>74)|(y<-88)&(z<35),under=-50,lock=93,locks=26,hk=36,side=71,color=(58,80,116),cy=1.69,socketw=.7,mouth=-70.5,mw=29,nos=-44,brows=[(9.5,9),(10,13.5),(14,17.6),(28,22.4),(46,27.6),(54,23.4),(64,14),(54,17),(46,18.4),(30,14.4),(18,10.8)],
      stache=([(0,-54),(8,-51),(20,-51.6),(33,-54),(42,-59),(49,-68),(53,-80)],[(0,-60),(8,-64),(20,-66),(30,-67),(37,-71),(40,-78),(41,-87)]))
def youth():
    H=Head('youth',mid=-8,eye=1667.5,zc=-.02,top=80,bot=125,keep=dict(lock=108,tol=30,force=lambda x,y,z:(np.abs(x)<64)&(y<32)&(z>40)&(z<107),drop=lambda x,y,z:np.abs(x)>68)).choose();LINE=(48,70,112)
    E=dict(up=[(16.5,-.8),(20,3.4),(27,7.4),(36,8.8),(45,8),(52.5,5)],low=[(52.5,5),(48,-3),(41,-7),(33,-7.6),(24,-5),(16.5,-.8)],iris=(34.6,1.2,8.1),color=(96,104,118),
      lash=[(15.5,-1.6,.5),(19.6,3.4,1.8),(27,7.9,2.7),(36,9.4,3),(45.5,8.6,3),(53,6,2.4),(57.5,6.6,.4)],under=[(53,4.4,1.4),(48,-3.6,1.1),(41,-7.5,1),(33,-8,.8),(24,-5.5,.2)],crease=[(20,7.6,.3),(27,11.6,.9),(37,13,1),(47,12,.7),(53,10,.2)],line=LINE,light=2.3)
    H.shape(sockets=[(35,1,28,16,1)]);H.bake().ground(lambda x,y:(np.abs(x)<62)&(y<40)&(y>-16)|(np.abs(x)<22)&(y>-54)&(y<0)|(np.abs(x)<30)&(y>-86)&(y<-50),hairkeep=lambda x,y:(y>40)|(np.abs(x)>62))
    K=Canvas(top=80,bot=125);socket(K,E,.5)
    for sd in(1,-1):eye(K,E,sd)
    BR=(44,46,58);brow(K,[(9.5,8.4),(9.4,12),(13,14.6),(22,18),(35,23),(46,25),(58,22.4),(46,20.6),(35,17),(20,10.8)],BR,(66,68,82),np.arange(11,48,4.4))
    nose(K,LINE,-46,w=9.5,a=.75,s=.85);lip(K,(44,56,98),-66.5,21,up=1.2,th=1.05,dot=1.3,a=.9,uw=7)
    H.lay(K).cleanhair();return H,1.68
def woman(name,mid,ey,E,brows,browcol,mouth,mw,nos,up=2.4,force=None,locks=None,cy=1.64,socks=(41,1,30,17,1),old=False,blush=.5,line=(70,92,140),tilt=0,hk=24,side=66,zc=-.02,**more):
    kw=dict(tol=30,force=force or (lambda x,y,z:(np.abs(x)<66)&(y<22)&(z>25)),drop=lambda x,y,z:(np.abs(x)>71)&(z<60)|(np.abs(x)>76)|(y<-74)&(z<72));kw.update(more)
    if locks is not None:kw['locks']=locks
    H=Head(name,mid=mid,eye=ey,zc=zc,top=80,bot=125,tilt=tilt,keep=kw).choose();E=dict(line=line,ink=(30,30,46),underink=(62,76,120),undera=.75,creasea=.7,**E)
    H.shape(sockets=[socks],nblur=8);H.bake().ground(lambda x,y:(np.abs(x)<72)&(y<48)&(y>-18)|(np.abs(x)<24)&(y>-58)&(y<0)|(np.abs(x)<46)&(y>-88)&(y<-40),hairkeep=lambda x,y:(y>hk)&(np.abs(x)>side-30)|(np.abs(x)>side)|(y>48)&(hk<900))
    K=Canvas(top=80,bot=125);socket(K,E,.35 if not old else .5)
    for sd in(1,-1):K.shade(K.mask(np.stack([sd*48+np.cos(np.linspace(0,6.28,40))*13,-25+np.sin(np.linspace(0,6.28,40))*7],1),4),(.80,.84,1.),blush)
    for sd in(1,-1):eye(K,E,sd)
    both(K,brows,browcol,.95);tint(K,[(-7,nos+3),(0,nos-3.4),(7,nos+3),(0,nos+1)],WARM,.6,.6,False);both(K,[(1.6,nos-1.2,.3),(3.4,nos+.5,1.1),(5.4,nos+.2,.25)],line,.8);K.put(K.mask([(-1,nos+8),(0,nos+14),(1,nos+8),(0,nos+6.6)],.7),(230,240,252),.4)
    K.put(K.mask(curve([(-mw*.62,mouth-.4),(0,mouth-.2),(mw*.62,mouth-.4),(mw*.3,mouth-3.6),(0,mouth-4.2),(-mw*.3,mouth-3.6)]),.8),(140,150,222),.32);lip(K,tuple(int(c*.62) for c in line),mouth,mw,up=up,th=.95,dot=1.3,under=9,uw=7)
    return H,K,cy
def herbalist():
    E=dict(up=[(23.5,.5),(27.5,6.5),(34,10.6),(42,12),(50,10.2),(56.5,5)],low=[(56.5,5),(53.5,-4),(47,-9),(39,-10),(30,-6.6),(23.5,.5)],iris=(40.6,.6,9.6),oval=1.13,color=(160,130,110),light=3,
      lash=[(22.6,-.4,.4),(27,6.4,1.5),(34,11,2.2),(42,12.7,2.5),(50.5,10.8,2.5),(57,5.6,2),(62,3.6,.3)],under=[(57,4,.9),(53.5,-4.6,.9),(47,-9.6,.8),(39,-10.5,.5),(31,-7.4,.2)],crease=[(27,12.4,.3),(35,16,.9),(44,16.6,1),(53,13.4,.7),(58,10,.2)])
    H,K,cy=woman('herbalist',-5,1657,E,[(18,24,.5),(27,28,1.6),(40,30,1.9),(52,27.4,1.4),(61,22.6,.3)],(82,108,146),-64,19,-41,force=lambda x,y,z:(np.abs(x)<66)&(y<34)&(z>25),locks=4,plain=34,hk=40,side=74)
    H.lay(K).cleanhair();return H,cy
def elder():
    E=dict(up=[(23,-1.4),(28,4),(35,7),(43,7.7),(51,5.4),(58,.4)],low=[(58,.4),(52,-4.6),(44,-6.8),(36,-6.6),(29,-4.6),(23,-1.4)],iris=(41,.4,7.8),color=(82,92,112),light=2.2,
      lash=[(22,-2.2,.4),(27.6,4,1.4),(35,7.5,2),(43,8.3,2.3),(51.5,5.8,2.3),(58.5,.8,1.8),(64,-2,.3)],under=[(58,-.4,.8),(52,-5.2,.9),(44,-7.4,.8),(36,-7.2,.5),(29,-5.2,.2)],crease=[(24,7,.3),(32,11.6,.9),(43,12.6,1.1),(53,9.4,.9),(62,3,.2)])
    H,K,cy=woman('elder',-1.5,1603,E,[(16,32,.6),(23,36,2.2),(35,38,3),(47,35.6,2.6),(60,28,.4)],(136,138,146),-64,29,-40,up=3,old=True,force=lambda x,y,z:(np.abs(x)<64)&(y<42)&(z>8),locks=11,plain=30,also=[6950],never=[8588,8589],cy=1.60,hk=60,side=76);L=(84,112,166)
    both(K,[(19,-8.6,.2),(27,-13,.9),(37,-16,.9),(47,-15.6,.2)],L,.6);both(K,[(60,-6,.2),(65,-8,.8),(70,-11,.2)],L,.5);both(K,[(59,-10,.2),(64,-13.4,.7),(68,-17.5,.2)],L,.45);both(K,[(24,-40,.2),(32,-47,1),(38,-56,1.1),(39,-65,.2)],L,.6);both(K,[(48,-52,.2),(49,-62,.8),(45,-74,.2)],L,.35)
    for y,w in((55,26),(62,20)):K.put(K.mask(K.band([(-w,y-1.5,.2),(-w*.3,y+.6,.8),(w*.35,y,.8),(w,y+1.2,.2)])),L,.35)
    both(K,[(25,21,.2),(36,24,.8),(49,21.6,.2)],L,.3);H.lay(K);return H,cy
def innkeeper():
    E=dict(up=[(25,.4),(30,7),(38,11.4),(47,12.4),(56,9.6),(62.5,4)],low=[(62.5,4),(58.5,-5),(51,-9.6),(42,-10),(33,-6.8),(25,.4)],iris=(43.6,.8,10),oval=1.08,color=(62,106,150),light=3,white=(222,232,240),
      lash=[(24,-.6,.4),(29.4,7,1.6),(38,12,2.4),(47,13.1,2.8),(56.5,10.2,2.8),(63,4.8,2.2),(68.5,3,.3)],under=[(63,3,1),(58.5,-5.6,1),(51,-10.2,.9),(42,-10.6,.6),(33,-7.4,.2)],crease=[(28,12,.3),(37,16.4,1),(48,17.4,1.1),(58,14,.8),(64,10,.2)])
    H,K,cy=woman('innkeeper',-12,1618.5,E,[(13,21,1.2),(23,27,3),(37,31,3.2),(51,29.6,2.4),(63,24,.4)],(44,54,78),-70,20,-47,up=3,force=lambda x,y,z:(np.abs(x)<70)&(y<34)&(z>25),locks=9,plain=30,hk=40,side=95,cy=1.64,socks=(44,1,32,18,1),line=(44,72,128),blush=.3)
    H.lay(K).cleanhair();return H,cy
def vivian():
    E=dict(up=[(19,-1.6),(24,2.4),(31,4.2),(39,4.4),(47,3),(54,1)],low=[(54,1),(48,-3.4),(41,-5.6),(33,-5.4),(25,-3.6),(19,-1.6)],iris=(36.4,-.2,7.4),color=(84,150,186),light=2,
      lash=[(18,-2.4,.4),(23.6,2.6,1.6),(31,5,2.4),(39,5.4,2.7),(47.5,4,2.7),(54.5,1.8,2.2),(61,3,.3)],under=[(54.5,.4,.9),(48,-4,.9),(41,-6.1,.8),(33,-5.9,.5),(25,-4,.2)],crease=[(21,6.4,.3),(29,9.4,.8),(39,10,.9),(49,8.2,.7),(57,6,.2)])
    H,K,cy=woman('vivian',-2.5,1506.5,E,[(11,17,.4),(21,19.6,1.6),(33,21,1.8),(45,19.4,1.3),(56,15.6,.3)],(128,120,134),-47.5,17,-29,up=2.2,force=lambda x,y,z:(np.abs(x)<62)&(y<34)&(y>-74)&((z<150-.22*np.abs(x))&(z>70)|(y<-14)&(np.abs(x)<48)&(z>70)),part=2,hw=.08,zc=.045,cy=1.52,socks=(37,0,26,13,1),line=(104,96,140),blush=.3,hk=999,side=999,lock=999,skin=(196,190,222),hair=(196,186,204))
    H.lay(K);return H,cy
if __name__=='__main__':
    for n in sys.argv[1:]:H,cy=globals()[n]();cy=cy;H.save();print(n,'faces',H.on.sum(),'moved mm',round(float(H.moved),1));board(H,cy,f'/tmp/b-{n}.jpg');cv2.imwrite(f'/tmp/c-{n}.jpg',row([label(H.show(y,.17,H.ey/1000-.03,800),str(y)) for y in(0,40)]),[1,90])
