# face.py NAME : lids, looks, brows and the mouth of a new head out of its own picture, by castfaces/ (lids.py, draw.py) with the places of this face. -> w/cf/NAME-head.png, .json ; w/cf/look-NAME-head.jpg to look at
import sys,os;H='/home/claude/heads2';os.environ.setdefault('CAST_DUMP',H+'/w/d');os.environ.setdefault('CAST_OUT',H+'/w/cf');sys.dont_write_bytecode=True;sys.path.insert(0,'/home/claude/ranke0802/moonforest/ArcherPreview/scripts/cast-rig/castfaces')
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
MEN=dict(chief=lambda:man('chief',[([(147,461),(180,444),(220,427),(255,418),(300,417),(340,425),(367,446),(385,480)],[(147,463),(180,480),(210,495),(245,504),(290,505),(330,502),(360,494),(385,487)]),([(640,480),(660,450),(700,427),(750,418),(790,420),(830,432),(860,447),(888,461)],[(640,485),(670,497),(715,505),(760,505),(800,500),(835,482),(855,470),(888,463)])],
   [(290,470),(738,470)],(6.8,6.9),[[(118,386),(200,340),(300,352),(400,380),(432,402)],[(594,402),(650,372),(750,346),(840,332),(925,388)]],[(335,895),(693,895)],134,'bb8566','43362f',[3,7.5,8.6,8.4,4],'3a241c',dict(ink='2a1a14',dark='3a241a',iris='6e4630',light='986a4c',ring='2a1a14',white='ebe4dc',lower='8a5a44',foldink='a06848'),3.2,[(45,215),(955,1090)]),
 smith=lambda:man('smith',[([(172,468),(200,445),(230,430),(262,422),(300,421),(335,427),(360,445),(378,470)],[(172,470),(195,484),(225,497),(260,502),(300,500),(340,492),(378,484)]),([(622,470),(645,448),(680,428),(715,421),(755,425),(790,437),(815,452),(838,467)],[(622,475),(655,491),(695,500),(735,500),(775,492),(805,479),(838,469)])],
   [(288,466),(716,466)],(6.5,6.7),[[(125,395),(200,350),(290,358),(370,382),(420,412)],[(565,412),(615,380),(700,346),(780,326),(840,346),(885,395)]],[(322,866),(692,866)],140,'dba37d','4a2c20',[3,7.5,8.6,8.4,4],'4a2a1e',dict(ink='2c1912',dark='48281a',iris='82502f',light='ae7448',ring='2c1912',white='f0e9e0',lower='9a6448',foldink='b87450'),3.,[(60,215),(945,1085)]),
 valtan=lambda:man('valtan',[([(152,460),(180,440),(215,427),(255,421),(300,420),(340,428),(365,446),(388,472)],[(152,462),(185,467),(205,478),(240,489),(290,492),(335,488),(368,479),(388,474)]),([(628,472),(650,446),(685,427),(725,421),(765,422),(805,430),(840,445),(876,459)],[(628,475),(648,481),(690,490),(735,492),(780,488),(812,478),(835,467),(876,461)])],
   [(292,462),(729,462)],(6.3,6.5),[[(105,393),(170,352),(280,360),(370,385),(420,405)],[(585,405),(640,380),(740,355),(835,345),(890,365),(922,393)]],[(305,884),(712,884)],138,'bd8560','55585c',[2.5,6.6,7.4,7.2,3.4],'4a2a1c',dict(ink='2a1a14',dark='46240f',iris='7e4824',light='a86a3a',ring='2a1a14',white='ede6de',lower='8c5c44',foldink='b07048'),3.,[(55,215),(955,1080)]))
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
