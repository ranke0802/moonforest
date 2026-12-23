# cape_clean.py in.png out.png : Elena's cape, cleaned on its outer face laid flat (capemap.py): one unbroken line where the hood lies on the cape,
# cloth of the right colour on each side of it, the hem's edge, and the scratches between two views of the painting taken out.
import sys,numpy as np,cv2
from scipy.interpolate import PchipInterpolator as Pch
from scipy.spatial import cKDTree
D=np.load('e-capemap.npz');pos,nor=D['pos'],D['nor'];T=cv2.imread(sys.argv[1]);ZC=-.005;Y0,Y1,DY=1.06,1.38,.0006;NA=1600;NY=int((Y1-Y0)/DY)
ok=~np.isnan(pos[...,0])&(pos[...,1]>Y0)&(pos[...,1]<Y1);p=pos[ok].astype(float);n=nor[ok];c=T[ok].astype('f4');a=np.degrees(np.arctan2(p[:,0],p[:,2]-ZC));r=np.hypot(p[:,0],p[:,2]-ZC)
ai=((a+180)/360*NA).astype(int)%NA;yi=((Y1-p[:,1])/DY).astype(int).clip(0,NY-1);R=np.zeros((NY,NA),'f4');np.maximum.at(R,(yi,ai),r);Rm=cv2.dilate(R,np.ones((7,9)));out=(r>Rm[yi,ai]-.012)
H_=Pch(*np.array([(-181,1220),(-160,1221),(-145,1224),(-135,1231),(-125,1243),(-117,1258),(-110,1276),(-104,1293),(-99,1306),(-93,1315),(-85,1320),(-75,1320),(-60,1314),(-40,1307),(-30,1304.5),(0,1303),(30,1304.5),(40,1307),(60,1314),(75,1321),(85,1326),(93,1328.5),(101,1328),(108,1322),(113,1313),(117,1300),(120,1285),(124,1266),(129,1253),(137,1241),(150,1231),(165,1224),(181,1220)],float).T)
B_=Pch(*np.array([(-181,1097),(-160,1108),(-145,1109),(-128,1107),(-118,1117),(-108,1127),(-97,1133),(-85,1130),(-75,1123),(-62,1114),(-50,1108),(-38,1107),(0,1100),(32,1106),(45,1107),(60,1109),(72,1115),(85,1127),(93,1138),(100,1142),(106,1140),(115,1127),(122,1117),(135,1106),(150,1097),(165,1093),(181,1096)],float).T)
A=np.arange(NA)/NA*360-180;hy=H_(A)/1000;by=B_(A)/1000
# the hem where the cloth really ends: the first drop of the radius on the way down, near the drawn guess
Rf=cv2.dilate(R,np.ones((3,5)));edge=by.copy()
for k in range(NA):
    if -36<A[k]<31:continue
    lo=int((Y1-by[k]-.012)/DY);hi=int((Y1-by[k]+.014)/DY);col=Rf[lo:hi+8,k];d=[col[i]-col[i+6:i+8].max() for i in range(hi-lo)]
    if max(d)>.004:edge[k]=Y1-(lo+int(np.argmax(np.array(d)>.004))+3)*DY
from scipy.ndimage import median_filter,gaussian_filter1d
edge=by+np.clip(gaussian_filter1d(median_filter(edge-by,61,mode='wrap'),5,mode='wrap'),-.005,.005)
def curve(y):
    rr=np.array([Rm[int((Y1-y[k])/DY),max(k-3,0):k+4].max() for k in range(NA)]);rr=gaussian_filter1d(median_filter(rr,15,mode='wrap'),3,mode='wrap');q=np.radians(A);return np.c_[rr*np.sin(q),y,rr*np.cos(q)+ZC]
def dist(y):
    rr=np.array([np.median(Rm[int((Y1-y[k])/DY),max(k-3,0):k+4]) for k in range(NA)]);sl=(np.roll(y,-2)-np.roll(y,2))/(np.radians(360/NA)*4*np.maximum(rr,.06));sl=gaussian_filter1d(sl,2,mode='wrap');f=(a+180)/360*NA;return np.abs(p[:,1]-np.interp(f,np.arange(NA),y,period=NA))/np.sqrt(1+sl[ai]**2)
FR=Pch([1.05,1.10,1.107,1.118,1.140,1.155,1.20,1.225,1.245,1.40],[-39,-38.5,-38,-35,-30.5,-27.5,-28.5,-27,-22,-22]);ha,ea=hy[ai],edge[ai];dh=dist(hy);de=dist(edge);
# over her left shoulder blade the hood hangs free of the cape: the line there as the side view has it (z, y)
ZL=np.array([(.02,1329),(0,1328),(-.02,1327),(-.035,1322),(-.05,1314),(-.06,1305),(-.07,1290),(-.078,1274),(-.085,1257),(-.089,1243),(-.093,1231),(-.098,1223),(-.11,1219.5),(-.2,1219)]);zh=Pch(-ZL[:,0],ZL[:,1]/1000)
zz=np.linspace(-.02,.12,900);dz=cKDTree(np.c_[zz,zh(zz)]).query(np.c_[-p[:,2],p[:,1]])[0];wl=np.clip((a-94)/6,0,1)*np.clip((150-a)/16,0,1);ha=ha*(1-wl)+zh(np.clip(-p[:,2],-.02,.19))*wl;dh=dh*(1-wl)+dz*wl
above=p[:,1]>ha;L=c@np.array([.114,.587,.299]);rb=c[:,2]-c[:,0]
bow=(abs(a)<42)&(p[:,1]>1.268);front=(a>FR(p[:,1])-.3)&(a<31)&(p[:,1]<1.30)
zoneH=out&above&(abs(a)>30);zoneC=out&~above&(p[:,1]>ea-.0015)&~front&~bow
cream=(L>188)&(rb>24);purple=(L>118)&(L<196)&(rb<30)&(rb>4)
# the plain colour of each cloth, from what is right already
def field(use,sg):
    F=np.zeros((NY,NA,3),'f4');K=np.zeros((NY,NA),'f4');np.add.at(F,(yi[use],ai[use]),c[use]);np.add.at(K,(yi[use],ai[use]),1);o=0;w=0
    for s_,g in((sg,1.),(sg*4,.02),(sg*14,.0004)):
        P=lambda M:cv2.GaussianBlur(np.hstack([M[:,-200:],M,M[:,:200]]),(0,0),s_)[:,200:-200]
        o=o+P(F)*g;w=w+P(K)*g
    return o/np.maximum(w,1e-9)[...,None]
hood=field(zoneH&cream&(dh>.003),5)[yi,ai];cape=field(zoneC&purple&(dh>.004)&(de>.004),5)[yi,ai]
st=lambda x,u,v:np.clip((x-u)/(v-u),0,1)**2*(3-2*np.clip((x-u)/(v-u),0,1));o=c.copy();mix=lambda m,k,to:np.where(m[:,None],o*(1-k[:,None])+to*k[:,None],o)
stitch=(L>196)&zoneC
# hood side
bad=(~cream&(dh<.010)).astype('f4');k=np.maximum(1-st(dh,.0015,.005),bad*(1-st(dh,.007,.010)));o=mix(zoneH,k,hood)
# cape side: near the line, wherever the cloth is not purple, and the scratches
scr=((a>-103)&(a<-90)&(p[:,1]>1.180)&(p[:,1]<1.268))|((a>96)&(a<119)&(p[:,1]>1.255))|((a>-41)&(a<-29)&(p[:,1]>1.178)&(p[:,1]<1.212))|((a<-94)&(a>-108)&(p[:,1]>1.27))
light=(L>196)&(rb<24) # the white stitching stays
k=np.maximum(1-st(dh,.0015,.006),np.where((rb>33)&(L>150)&~light,1.,0));k=np.maximum(k,scr*1.);k=np.maximum(k,((dh<.024)&(abs(a)>58)&(L<cape@np.array([.114,.587,.299])-14))*1.);k=np.maximum(k,np.where((de<.010)&~light&((L<cape@np.array([.114,.587,.299])-10)|(rb>30)),1.,0));o=mix(zoneC,k.astype('f4'),cape)
sh=1-.11*np.exp(-dh/.006);o=np.where(zoneC[:,None],o*sh[:,None],o)
# the two edges drawn
ink=np.array([46,36,54.],'f4');near=out&~bow&(abs(a)>32);k=1-st(dh,.0009,.0018);o=mix(near&(dh<.002),k*.92,ink)
hem=out&~front&(p[:,1]>ea-.004)&(p[:,1]<ea+.004);k=1-st(de,.0009,.0018);o=mix(hem,k*.9,ink)
# the stitching carried on where the braid hid it
q=np.array([(-36.2,1.214),(-35.2,1.206),(-34.4,1.198),(-33.9,1.190),(-33.4,1.180),(-34.,1.172)]);tt=np.linspace(0,1,200);aa=np.interp(tt*5,range(6),q[:,0]);yy=np.interp(tt*5,range(6),q[:,1]);rr=Rm[((Y1-yy)/DY).astype(int),((aa+180)/360*NA).astype(int)]
g=np.radians(aa);dash=(np.arange(200)*.0425/200%.0085)<.0062;ds=cKDTree(np.c_[rr*np.sin(g),yy,rr*np.cos(g)+ZC][dash]).query(p)[0];o=mix(zoneC&(ds<.0016),1-st(ds,.0006,.0014),np.array([222,214,228.],'f4'))
O=T.copy();O[ok]=o.clip(0,255).astype('u1')
# the gutter round the islands
m=(~np.isnan(pos[...,0])).astype('u1');cv2.imwrite(sys.argv[2],O);print('changed',(np.abs(o-c).max(1)>4).sum(),'of',len(c))
