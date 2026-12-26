# looks.py: how each face of draw.py is drawn, in the model's millimetres (as people.py, whose eye rows it takes). mid: the line between the eyes; box: what the sheet covers; skin: its colour,
# by which hair painted on the same net is told from it; brow: outer to inner or the other way; browmm: its width along it; mouth: (middle, line, half width); nose: strokes.
LOOKS={
 'herbalist':dict(over=True,keep=True,moves=True,jaw=(1556,1592),zmin=130,tol=30,even=0,mid=-8.5,box=(-84,68,1562,1702),skin='f2ceb2',lash=3.4,iris=[(-50.1,1653.0),(35.9,1658.6)],
  eye=dict(r=(11.6,12),ink='3a2620',dark='4a5468',iris='8a9ab0',light='b4c6d6',ring='4a5468',lash=3.4,under=1.1,lower='a07a66',foldink='c0957c'),
  brow=[[(-74.5,1676.6),(-63.5,1682.2),(-50.5,1684.4),(-39.5,1683.2)],[(10.5,1688.2),(20.5,1690.6),(36.5,1689.0),(52.5,1682.6)]],browmm=[1.2,2,2,1.4],browink='8a6a52',browrub=3,
  mouth=(-2.0,1592.8,19.5),corner=1.6,lip='5a342a',lipw=1.2,chin=False,rub=(4,5.5),wipe=[((-11.0,1615.6),(6,7))]),
 'trainee-boy':dict(over=True,step=4.4,lashes=True,relief=4,relief_mouth=6,keep=True,moves=True,jaw=(976,1003),zmin=45,tol=46,even=0,mid=-1,box=(-92,86,988,1138),skin='e79c7a',lash=5.0,iris=[(-49.5,1088),(43.5,1088.6)],
  eye=dict(r=(13.0,14.6),ink='1d1210',dark='2a120b',iris='6b331c',light='a65a30',ring='1d0f0b',lash=5.0,under=1.5,lower='7a3a28'),
  brow=[[(-76,1122),(-62,1121),(-44,1112),(-21,1104.6)],[(12,1105),(30,1110.6),(50,1119),(73,1122.4)]],browmm=[3,5.0,6.4,5.2],browink='45200f',browrub=2.5,
  mouth=(-1.4,1023.6,20.4),corner=.6,lip='7e3a2a',lipw=1.5,chin=False,rub=(6,7)),
 'trainee-girl':dict(over=True,step=4.4,lashes=True,relief=4,relief_mouth=6,keep=True,moves=True,jaw=(976,998),zmin=45,tol=46,even=0,mid=-1,box=(-86,82,982,1136),skin='eda582',lash=5.0,iris=[(-48,1081.6),(41.4,1081.6)],
  eye=dict(r=(12.6,13.6),ink='1d1210',dark='30140b',iris='7a3a1c',light='b96a38',ring='1d0f0b',lash=5.0,under=1.5,lower='7a3a28'),
  brow=[[(-64,1117),(-52,1114.6),(-36,1106.6),(-18,1101.4)],[(15,1103),(30,1109),(45,1116),(60,1121)]],browmm=[3,4.8,6.0,4.8],browink='4a2010',browrub=2.5,
  mouth=(-2,1019.6,27),corner=3.4,lip='4a1c18',lipw=2.0,grin=True,chin=False,rub=(6,9)),
 'vivian':dict(over=True,evenlight=True,keep=True,moves=True,relief=4,relief_mouth=5,even=0,tol=26,mid=-2,box=(-62,60,1426,1546),zmin=100,loose=True,skin='dfc2c4',fade=5,lash=4.4,contour=[(-55,1545),(-59,1506),(-51,1470),(-35,1447),(-6,1429),(8,1429),(38,1449),(52,1469),(57,1504),(54,1545)],iris=[(-38.5,1504),(33,1505)],
  eye=dict(r=(8.2,6),ink='1c1216',dark='4a1712',iris='a8622c',light='e6bd76',ring='3a1512',lash=4.4,under=1.2,lower='8d5c66'),
  brow=[[(-53,1524.6),(-44,1525.4),(-34,1524.8),(-24,1522.6)],[(12,1522.6),(24,1525),(37,1526.4),(46,1526)]],browmm=[2.4,2.8,2.8,2.4],browink='8f7078',browrub=2,
  mouth=(-3,1458.4,17),corner=1.4,lip='7a4450',lipw=1.2,chin=False,rub=(4,4.5),wipe=[((12.2,1494.4),(3.5,4.5)),((-12.8,1528.4),(3,6)),((-2.4,1429.2),(4,3))]),
 'guard':dict(over=True,lashes=True,relief=4,relief_mouth=6,keep=True,moves=True,mid=0,box=(-66,64,1572,1700),zmin=-30,jaw=(1538,1552),skin='d9a47c',tol=44,even=0,lash=3.0,iris=[(-34.6,1665.8),(36,1665.8)],
  eye=dict(r=(6.8,7.0),ink='231712',dark='2c3f52',iris='56697a',light='a3b6c0',ring='1f2c3a',lash=3.0,under=1.1,lower='7d4e3c'),
  brow=[[(-57,1680.6),(-45,1683.6),(-29,1682),(-9,1675)],[(13,1674.6),(26,1680.6),(43,1684.4),(58,1679.6)]],browmm=[4,8.0,8.4,6.0],browink='38271d',browrub=2.5,
  mouth=(1.5,1602.2,29),corner=.8,lip='6a332b',lipw=1.5,chin=False,rub=(4,5.8,.2)),
 'elder':dict(over=True,keep=True,moves=True,zmin=20,tol=30,even=0,mid=0,box=(-76,74,1500,1662),skin='f0ceb2',lash=3.2,iris=[(-43,1604.5),(42.5,1604.5)],
  eye=dict(r=(10.6,9.6),ink='2e2220',dark='4a3a34',iris='6a5046',light='96785f',ring='2e2220',lash=3.2,under=1.1,lower='a07a66',foldink='c0957c'),
  brow=[[(-57,1635),(-44,1640),(-30,1641.6),(-18,1639.6)],[(18,1639),(30,1642),(46,1639),(61,1632)]],browmm=[4.5,5,5,3],browink='a89c96',browrub=3,
  mouth=(0,1537,30),corner=2.4,lip='5a342a',lipw=1.2,chin=False,rub=(6,6.5),wipe=[((-7,1563),(7,5)),((7,1563),(6,5)),((-35,1545),(7,14)),((37,1545),(7,13))]),
}
# Faces that faces/people.py or a generated head drew well: they stay as they are; only expressions are laid over them.
def drawn(mid,y,brow,mm,mouth,iris,box,**o):
    m=lambda p:[(2*mid-x,q) for x,q in p][::-1];R=[(mid+x,y+q) for x,q in brow]
    e=dict(r=(7,7),ink='241a18',dark='33251b',iris='6e4f36',light='9a7654',ring='2a1d16',lash=2.8,under=1.1,lower='4a2a22',flick=1,fold=3.6,foldink='84503a',pupil=.44,white='ece3d8');e.update(o.pop('eye',{}))
    return {**dict(over=True,keep=True,zmin=20,tol=60,mid=mid,box=(mid+box[0],mid+box[1],y+box[2],y+box[3]),iris=[(mid-iris[0],y+iris[1]),(mid+iris[0],y+iris[1])],hang=.18,eye=e,brow=[R,m(R)],browmm=mm,browink='2e2724',browrub=8,mouth=(mid+mouth[0],y+mouth[1],mouth[2]),lip='4a2620',lipw=2.2,chin=False,rub=(5,6,1.5),pad=4),**o}
MAN=[(-64,11),(-50,17.5),(-34,16.5),(-14,13)]
LOOKS.update({
 'chief':drawn(-1,1687,MAN,[2.8,7.6,8.2,7.2],(0,-67.5,27),(36,.4),(-76,76,-92,34),skin='bb8765',small=.8),
 'sword-instructor':drawn(-1,1302,[(-63,10),(-49,16),(-33,15),(-12,11)],[2.8,7.6,8.2,7.2],(0,-67.5,27),(36,.4),(-76,76,-92,34),skin='bb8765',small=.8),
 'smith':drawn(-5.5,1691,[(-63,16),(-48,23.5),(-31,20.5),(-13,14)],[2.8,8,8.6,7.2],(0,-70.5,29),(36,-.4),(-76,76,-94,42),skin='e3a87f',small=.8),
 'chief-son':drawn(-.5,1659,[(-56,12),(-42,18.4),(-27,16),(-10,11.5)],[2.2,6.4,7,6],(0,-67,23),(31.8,-.6),(-68,68,-88,34),skin='cf9d7e',eye=dict(white='eeeae6'),chin=True),
 'innkeeper':drawn(-12,1618.5,[(-63,25),(-42,31.6),(-26,29.4),(-12.5,21.5)],[1.6,3.4,3.2,2],(0,-70,20),(43.4,1),(-84,84,-88,44),skin='d9a07a',browink='4a342a',lip='4a2420',eye=dict(r=(10,10.6),dark='5a4022',iris='9c7038',light='c09058',ring='3a2614',white='f1eae2',lash=3,under=1.4,lower='7c4a3a',flick=3),chin=True),
 'driver':dict(over=True,keep=True,moves=True,zmin=20,tol=40,lash=3.0,mid=1,box=(-70,72,1462,1597),skin='dfae88',iris=[(-34,1557.6),(35.6,1559)],eye=dict(r=(6.7,6.9),ink='2e211d',dark='3a261f',iris='7a5442',light='a07a62',ring='2e211d',lash=3.0,under=1.1,lower='8a5a48',flick=1,fold=3.4,pupil=.42,white='efe9e2',foldink='c08a68'),
  brow=[[(-58,1567.5),(-49,1572),(-36,1574),(-24,1574),(-14,1570)],[(14,1570.5),(21,1574.5),(32,1576),(46,1575),(60,1569.5)]],browmm=[3,6,6.6,6,3],browink='6a5f58',browrub=3,even=0,relief=4,relief_mouth=8,broad=True,corner=2.6,mouthpx=98,mouthmost=2.2,mouth=(1.7,1494.0,32.6),lip='4a2e27',lipw=1.25,chin=False,rub=(3.5,5.5,1.5),pad=4),
 'youth':drawn(-10,1673,[(0,0)],[2.6,6.4,7.4,6],(6.6,-63.2,22),(36,0),(-66,66,-84,30),skin='e3b98a',tol=44,tilt=.075,browink='4a3226',lip='4a2816',browrub=5,eye=dict(r=(8.6,8.8),dark='3d2b22',iris='7a5c4c',light='a58a78',ring='33241d',white='f4efe9',lash=3,under=1.2,flick=3),chin=False),
})
LOOKS['innkeeper'].update(over=True,keep=True,moves=True,even=0,tol=60,lash=3.4,corner=2.2,lipw=1.3,chin=False)
LOOKS['youth'].update(eyesonly=True,cover=False,keep=False,tol=30,even=.2,chin=True,iris=[(-45.6,1671),(27,1675.6)],brow=[[(-72,1690),(-55,1690.6),(-38,1686),(-22,1677.6)],[(2,1682.4),(20,1690),(35,1695.6),(50,1698)]])
# Baltan himself (scripts/cast-rig/valtan/): the older swordsman, grey, an old cut from the left brow to the cheek. scar: its line (mm), and what of it stays open round the eye.
LOOKS['valtan']={**LOOKS['sword-instructor'],'browink':'4a4a4d','scar':dict(line=[(36.8, 1331.9), (41.9, 1322.8), (45.0, 1312.8), (46.9, 1302.8), (50.2, 1291.8), (56.0, 1280.4), (56.1, 1270.0)],eye=(43.0,1300.5,21.5,9.6))}
