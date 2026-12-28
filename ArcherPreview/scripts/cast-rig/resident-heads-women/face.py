# face.py NAME : lids, looks, brows and the mouth of a new head out of its own picture, by castfaces/ (lids.py, draw.py) with the places of this face. -> w/cf/NAME-head.png, .json ; w/cf/look-NAME-head.jpg to look at
import sys,os;H='/home/claude/heads3';os.environ.setdefault('CAST_DUMP',H+'/w/d');os.environ.setdefault('CAST_OUT',H+'/w/cf');sys.dont_write_bytecode=True;sys.path.insert(0,'/home/claude/ranke0802/moonforest/ArcherPreview/scripts/cast-rig/castfaces')
import lids as L,people,looks
# up: the top of the lash line, low: the lower lid, corner to corner, mm where the model is bound
people.PEOPLE['innkeeper-head']=dict(step=4.2,near=15,smooth=True,cloth=(9.5,8.6,.6),over=2.6,below=3.4,side=5.5,soft=.35,zmin=60,mats=['-head'],lash=4.4,rest=.14,tol=32,inkat=20,eyes=[
 dict(up=[(-90,1618.8),(-84,1624.4),(-78,1629.8),(-70,1632),(-62,1632.8),(-55,1631.8),(-48,1628.8),(-43,1624.2),(-39.5,1616.8)],low=[(-90,1618.2),(-84,1612.6),(-78,1607.6),(-70,1604.2),(-62,1603.6),(-54,1603.8),(-47,1605.6),(-42.5,1609.4),(-39.5,1615.6)]),
 dict(up=[(9,1616.4),(13,1623),(18,1627.6),(24,1631),(31,1633),(38,1634),(46,1633.6),(54,1630),(60,1625.4),(64.5,1621)],low=[(9,1615.4),(12.6,1609.6),(17,1606.4),(23,1604.6),(31,1604),(39,1604),(46,1605.2),(52,1608.6),(58,1614),(64.5,1620)])])
looks.LOOKS['innkeeper-head']=dict(over=True,step=4.4,keep=True,moves=True,zmin=60,tol=40,lash=6.2,mid=-13.6,box=(-96,72,1518,1668),skin='d69d75',iris=[(-59,1615.2),(32.6,1615.2)],
 eye=dict(r=(12.8,11.8),ink='2a1810',dark='5a3416',iris='9a6430',light='d09a58',ring='2a1810',lash=6.2,under=1.2,lower='6a3a22',flick=1,fold=3.6,pupil=.36,white='f6f1e8',foldink='b06a4a'),
 brow=[[(-72,1650.4),(-62,1651.8),(-52,1649.6),(-44,1647)],[(5,1645.6),(14,1649.2),(28,1652),(44,1652.6)]],browmm=[2,4.6,4.8,3.4],browink='5a3427',browrub=2.5,even=0,relief=8,relief_mouth=6,broad=True,corner=1.8,mouthpx=98,mouthmost=2.2,
 mouth=(-13.8,1549.4,25.6),lip='4a2616',lipw=1.5,chin=False,rub=(3.5,4.5,1.),pad=4)
WIDE={'innkeeper':155}   # from cheek to cheek, mm (softmouth.py)
# The men, read off w/fg-NAME.jpg (facegrid.py: a thousand points over half a unit of the generated head, the middle of the picture .02 under the eyes), turned into millimetres of the model by graft.py's numbers.
import pickle,numpy as np
def mm(who):
    d=pickle.load(open(H+'/w/%s-net.pkl'%who,'rb'));e=d['C']['new']['eye']-.02
    return lambda *p:[(round(float(((x-500)/2000*d['S']+d['at'][0])*1000),1),round(float(((e+(500-y)/2000)*d['S']+d['at'][1])*1000),1)) for x,y in p]
def man(who,eyes,iris,r,brow,mouth,wide,skin,browink,browmm,lip,eye,lash,box,**o):
    m=mm(who);k=who+'-head';people.PEOPLE[k]=dict(step=3.6,near=10,smooth=True,cloth=(8,5.5,1.),over=2.4,below=1.6,side=3.4,soft=.35,zmin=20,mats=['-head'],lash=lash,rest=.16,tol=30,eyes=[dict(up=m(*u),low=m(*l)) for u,l in eyes],**o.pop('lids',{}))
    (x0,y),(x1,_)=m(*mouth);bx=m(*box);looks.LOOKS[k]={**dict(over=True,step=3.8,keep=True,moves=True,zmin=20,tol=40,lash=lash,mid=round((x0+x1)/2,1),box=(bx[0][0],bx[1][0],bx[1][1],bx[0][1]),skin=skin,iris=m(*iris),eye=dict(r=r,lash=lash,under=1.1,flick=1,fold=0,pupil=.42,**eye),brow=[m(*b) for b in brow],browmm=browmm,browink=browink,browrub=3,even=0,relief=4,relief_mouth=8,broad=True,corner=1.6,mouthpx=98,mouthmost=2.2,mouth=(round((x0+x1)/2,1),y,round((x1-x0)/2,1)),lip=lip,lipw=1.25,chin=False,rub=(3.5,5.5,1.5),pad=4),**o};WIDE[who]=wide
MEN={}
W=dict(step=4.2,near=15,smooth=True,cloth=(9.5,8.6,.6),over=2.6,below=3.4,side=5.5,soft=.35,zmin=60,mats=['-head'],rest=.14,tol=32,inkat=20)
def her(who,eyes,iris,r,brow,mouth,wide,skin,browink,browmm,lip,eye,lash,box,line,lids={},**o):
    from eyes import moved;iris=[moved(who,*q) for q in iris];brow=[[moved(who,*q) for q in b] for b in brow];mouth=(*moved(who,mouth[0],mouth[1]),mouth[2]);box=(box[0],box[1],moved(who,0,box[2])[1],moved(who,0,box[3])[1])
    k=who+'-head';people.PEOPLE[k]={**W,'lash':lash[0],'eyes':[dict(up=u,low=l) for u,l in eyes],**lids}
    looks.LOOKS[k]={**dict(over=True,step=4.4,keep=True,moves=True,zmin=60,tol=40,lash=lash[1],mid=mouth[0],box=box,skin=skin,iris=iris,eye=dict(r=r,lash=lash[1],under=1.2,flick=1,fold=3.6,pupil=.36,**eye),brow=brow,browmm=browmm,browink=browink,browrub=2.5,even=0,relief=8,relief_mouth=6,broad=True,corner=1.8,mouthpx=98,mouthmost=2.2,mouth=mouth,lip=lip,lipw=line,chin=False,rub=(3.5,4.5,1.),pad=4),**o};WIDE[who]=wide
def lids_of(who):
    from eyes import EYES,LASH;L_=LASH[who];o=[]
    for u,l in EYES[who]:
        x0,x1=u[0][0],u[-1][0];o.append(([(x,round(y-(L_['thin']*min(1,4*(x-x0)*(x1-x)/(x1-x0)**2) if L_ else 0),2)) for x,y in u],l))
    return o
MEN=dict(
 herbalist=lambda:her('herbalist',lids_of('herbalist'),
  [(-44,1665.5),(44.6,1665.2)],(11.5,12.3),[[(-76.7,1696.8),(-59,1701.6),(-42,1701.6),(-28,1698.5)],[(20.5,1698.5),(38,1703.4),(62,1701),(83,1695.7)]],(.5,1597,22),160,'fcd3b0','a8764a',[2,3.6,3.6,2.4],'6a4030',dict(ink='3a2218',dark='5e6363',iris='8d9493',light='b2b9b5',ring='34302e',white='f6f0e4',lower='8a5a40',foldink='c07a5c'),(4.6,6.4),(-84,84,1566,1716),1.2),
 elder=lambda:her('elder',lids_of('elder'),
  [(-41.3,1615),(43.4,1615.5)],(10,9.4),[[(-63,1645.4),(-53,1653),(-42,1657.2),(-21,1653.8)],[(21,1653.8),(42,1656),(57,1652),(71,1645.4)]],(1,1545.3,32),160,'f7cba6','a39690',[2.6,5.2,5.2,3.6],'6e4030',dict(ink='2a1c18',dark='4a2e26',iris='7c5648',light='a88470',ring='2a1c18',white='f4f2f2',lower='9a6a54',foldink='b87858'),(3.6,4.6),(-82,82,1508,1662),1.2),
 halian=lambda:her('halian',lids_of('halian'),
  [(-33.4,1660.5),(35.8,1660.5)],(7,7.2),[[(-62.7,1676.5),(-49.5,1679.8),(-26.4,1678.8),(-11.5,1671.5)],[(11.5,1671.5),(26.4,1678.8),(49.5,1681.4),(66,1676.5)]],(1,1594.3,25.5),138,'cf9b7b','2c1c14',[3,6.4,7,5],'3e2216',dict(ink='1c120c',dark='3a2a22',iris='7c6c66',light='a09088',ring='2a1c16',white='f0ece8',lower='8a5a44',foldink='9a5e44'),(2.6,2.8),(-75,75,1562,1700),1.3,lids=dict(step=3.6,near=10,cloth=(8,5.5,1.),over=2.4,below=1.6,side=3.4,zmin=20,rest=.16,tol=30),step=3.8,zmin=20,relief=4,relief_mouth=8,browrub=3,rub=(3.5,5.5,1.5)))
# her lashes stand out of the face in single points: the lids lie a little higher over them
_drape=L.drape
def drape(parts,s,bx,cover,K,near,step=2.0,off=.45,hair=False):return _drape(parts,s,bx,cover,K,near,step,s.get('lidoff',1.3) if hair else off,hair)
L.drape=drape
if __name__=='__main__':
    import draw;MOVES0={k:dict(v) for k,v in draw.MOVES.items()};draw.BROAD={'A':(.66,.24,.13),'E':(.74,.14,.16),'O':(.44,.26,.22),'surprised':(.42,.27,.22)};out=L.OUT;os.makedirs(out+'lids',exist_ok=True)
    draw.MOVES.update(left=dict(look=3.4),right=dict(look=-3.4)) if 'innkeeper' in sys.argv[1:] else None
    # mouths: line, teeth and tongue out of her own skin, and the half open ones (softmouth.py, user 2026-12-28: "입모양은 d안으로 가자")
    os.environ.update(SOFT_OUT=out+'soft');import softmouth as S,json,cv2
    S.sheet=lambda k:(json.load(open(out+k+'.json')),cv2.imread(out+k+'.png',-1))
    for k in sys.argv[1:]:
        # brows as heavy as these lie on the fold of the lid: they move less, or they take pieces of it along
        if k in MEN:MEN[k]();draw.MOVES.update({q:{a:(b*.55 if a in('brow','arch','in_') else b) for a,b in v.items()} for q,v in MOVES0.items()})
        w=WIDE[k];k+='-head';L.K=10;L.OUT=out+'lids/';L.person(k);L.OUT=out;L.K=draw.K;draw.person(k);S.FACE[k]=w if not isinstance(next(iter(S.FACE.values())),dict) else dict(wide=w);S.person(k)
    for k in sys.argv[1:]:print(k,'bare',[[round((min(p[0] for p in e['up'])+max(p[0] for p in e['up']))/2000,4),round((max(p[1] for p in e['up'])+min(p[1] for p in e['low']))/2000,4),round((max(p[0] for p in e['up'])-min(p[0] for p in e['up']))/2000+.0015,4),round((max(p[1] for p in e['up'])-min(p[1] for p in e['low']))/2000+.0035,4)] for e in people.PEOPLE[k+'-head']['eyes']])
