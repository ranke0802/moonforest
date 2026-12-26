# looks.py: how each face of draw.py is drawn, in the model's millimetres (as people.py, whose eye rows it takes). mid: the line between the eyes; box: what the sheet covers; skin: its colour,
# by which hair painted on the same net is told from it; brow: outer to inner or the other way; browmm: its width along it; mouth: (middle, line, half width); nose: strokes.
LOOKS={
 'herbalist':dict(jaw=(1494,1530),zmin=138,tol=24,even=.6,mid=2.5,box=(-72,80,1500,1640),skin='edcbae',tint=(.955,.965,.985),iris=[(-40.5,1591.4),(46.5,1597)],hang=.24,
  eye=dict(r=(12.6,13.2),ink='3a2620',dark='435f86',iris='6f91b8',light='b4d0e2',ring='34496b',lash=4.2,under=1.3,lower='8a5f52',flick=5,fold=3.4,foldink='b07f66',pupil=.40),
  brow=[[(-63,1615),(-54,1620.4),(-42,1622.6),(-26,1620.6)],[(20,1626),(35,1629.4),(50,1627.6),(66,1620.6)]],browmm=[1.8,3.6,4.2,3.4],browink='7a5638',
  mouth=(7,1531.4,18.5),tilt=.045,lip='8f4438',lipw=2.4,restline=1.0,nose=[([(4.4,1551.6),(2.6,1550.6),(.8,1551.4)],[1.,2.4,1.],'ab604a',1.)],blush=[((-42,1566),(17,9),'ea9c88',.34),((52,1571),(17,9),'ea9c88',.34)]),
 'trainee-boy':dict(jaw=(976,1003),lift=.6,zmin=45,mid=-1,box=(-92,86,988,1132),skin='e79c7a',iris=[(-49.5,1088),(43.5,1088.6)],hang=.26,
  eye=dict(r=(13.6,16.6),ink='1d1210',dark='2a120b',iris='6b331c',light='a65a30',ring='1d0f0b',lash=5.0,under=1.5,lower='7a3a28',flick=3,pupil=.46),
  brow=[[(-77,1121),(-62,1120),(-44,1113.4),(-22,1107)],[(14,1107),(38,1114),(57,1121),(73,1121.6)]],browmm=[2,5.0,6.4,5.2],browink='45200f',
  mouth=(-1,1023.5,19),moods=dict(rest=({},dict(calm=.42,up=.6))),lip='7a3024',lipw=3.0,restline=-1.6,nose=[([(-9,1048),(-5.5,1046.4),(-2,1047)],[1,2.3,1],'c0654a',.9),([(2,1047),(5.4,1046.6),(8,1048.2)],[1,2.1,1],'c0654a',.9)],blush=[((-60,1060),(20,11),'df7656',.32),((56,1060),(20,11),'df7656',.32)]),
 'trainee-girl':dict(jaw=(976,998),lift=.9,relief=4.5,zmin=45,mid=-1,box=(-86,82,982,1132),skin='eda582',iris=[(-49,1081.4),(41.6,1082.4)],hang=.26,
  eye=dict(r=(13.4,15.8),ink='1d1210',dark='30140b',iris='7a3a1c',light='b96a38',ring='1d0f0b',lash=5.0,under=1.5,lower='7a3a28',flick=5,lift=1,pupil=.44),
  brow=[[(-66,1117),(-52,1115),(-36,1109),(-18,1104)],[(15,1104),(30,1110),(45,1116.4),(59,1119)]],browmm=[2,4.8,6.0,4.8],browink='4a2010',
  mouth=(-2,1020.4,25),lip='4a1816',lipw=3.6,restline=5.2,grin=True,nose=[([(-8.6,1045),(-5,1043.4),(-1.6,1044)],[1,2.3,1],'c86d50',.9),([(2,1044),(5,1043.6),(7.6,1045)],[1,2.1,1],'c86d50',.9)],blush=[((-58,1053),(19,10),'e67f60',.34),((50,1053),(19,10),'e67f60',.34)]),
 'vivian':dict(mid=-2,box=(-62,60,1426,1546),zmin=100,loose=True,skin='dfc2c4',even=.6,fade=5,relief=1.2,contour=[(-55,1545),(-59,1506),(-51,1470),(-35,1447),(-6,1429),(8,1429),(38,1449),(52,1469),(57,1504),(54,1545)],iris=[(-39.5,1504.6),(36,1506)],hang=.16,
  eye=dict(r=(9.4,10.4),ink='1c1216',dark='4a1712',iris='a8622c',light='e6bd76',ring='3a1512',lash=4.2,under=1.2,lower='8d5c66',flick=5,lift=1,fold=3.0,foldink='b68791',pupil=.36,white='efe6ea'),
  brow=[[(-55,1523.6),(-45,1526.4),(-34,1526.2),(-22,1523.6)],[(12,1524),(24,1527.2),(36,1528),(49,1525.4)]],browmm=[1.6,3.2,3.8,3.2],browink='8f7078',
  mouth=(-3,1459,16),lip='8d4757',lipw=2.2,restline=1.3,inside='5c2230',nose=[([(-4.4,1479),(-2.4,1477.8),(-.4,1478.8)],[1,2,1],'b98690',.9)],blush=[((-38,1486),(14,7),'dba0a8',.3),((34,1487),(14,7),'dba0a8',.3)]),
 'guard':dict(mid=0,box=(-66,64,1572,1700),zmin=-30,jaw=(1538,1552),skin='d9a47c',tol=44,keep=True,relief=3,iris=[(-34.6,1665.8),(36,1665.8)],hang=.18,rub=(4,5.4,-.8),browrub=8,wipe=[((1,1624),(17,7.5)),((42,1677.5),(20,7)),((-40,1676.5),(20,6))],nose=[([(-10,1624.6),(-7,1622.6),(-3.6,1623.6)],[1.2,2.4,1.],'8a5038',.9),([(5,1623.6),(8.6,1622.8),(12,1625)],[1.,2.4,1.2],'8a5038',.9)],
  eye=dict(r=(6.8,7.0),ink='231712',dark='2c3f52',iris='56697a',light='a3b6c0',ring='1f2c3a',lash=3.0,under=1.1,lower='7d4e3c',flick=2,fold=2.6,foldink='8f5d44',pupil=.42,white='ece8e4'),
  brow=[[(-58,1679),(-45,1683.6),(-29,1681),(-9,1674.6)],[(12,1674.6),(26,1680.6),(43,1684.4),(57,1679)]],browmm=[3.2,7.0,7.4,5.0],browink='38271d',
  small=.84,mouth=(-1,1602,25),lip='6e352c',lipw=2.2,restline=.8,chin=False,inside='4e2020'),
 'elder':dict(mid=0,box=(-76,74,1500,1656),zmin=100,skin='efcfb6',tol=24,even=.5,tint=(.95,.965,.985),iris=[(-44,1604),(43.4,1604)],hang=.2,
  eye=dict(r=(10.4,10.8),ink='3b2f2c',dark='333a42',iris='616c77',light='95a1aa',ring='363d48',lash=3.6,under=1.2,lower='8a6a5c',flick=3,fold=3.2,foldink='a57f6b',pupil=.42),
  brow=[[(-58,1634),(-46,1639),(-32,1640.6),(-17,1638.4)],[(17,1638.4),(32,1641),(46,1638),(60,1631)]],browmm=[2,4.2,4.8,3.6],browink='877d78',
  small=.74,mouth=(0,1537.4,29),lip='8d5548',lipw=2.2,restline=3.4,
  nose=[([(-13,1564.4),(-9.4,1562.2),(-5,1563)],[1,2.2,1],'a5705a',.95),([(4,1563),(8,1562.4),(11.4,1564.6)],[1,2.2,1],'a5705a',.95),
   ([(-27,1559),(-37,1551),(-42.5,1540),(-42,1533)],[.6,1.8,1.8,.6],'b28470',.85),([(26,1559),(36,1551),(41.5,1540),(41,1533)],[.6,1.8,1.8,.6],'b28470',.85),
   ([(-60,1590.5),(-47,1585),(-33,1588)],[.5,1.6,.5],'b98c78',.75),([(33,1588),(47,1585),(60,1590.5)],[.5,1.6,.5],'b98c78',.75),([(-56,1586),(-46,1581),(-38,1582)],[.4,1.2,.4],'c1957f',.6),([(38,1582),(46,1581),(56,1586)],[.4,1.2,.4],'c1957f',.6),
   ([(-68,1608),(-74,1611)],[1.3,.5],'b98c78',.7),([(-68,1603),(-74.5,1602)],[1.3,.5],'b98c78',.7),([(68,1607),(73,1610)],[1.3,.5],'b98c78',.7),([(68,1602),(73,1601)],[1.3,.5],'b98c78',.7),
   ([(-26,1649),(-10,1651),(8,1650.4),(26,1649)],[.4,1.4,1.4,.4],'c1957f',.6)],blush=[((-46,1572),(17,9),'e59c88',.3),((46,1572),(17,9),'e59c88',.3)]),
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
 'driver':drawn(1,1558.5,[(-61,7),(-48,14.4),(-31,18.4),(-14,13.6)],[2.4,6.6,7.4,6.4],(0,-64,33),(35.8,.3),(-64,64,-88,36),skin='d3b194',small=.78,browink='56504e',eye=dict(r=(6.8,6.8),dark='3f3430',iris='7a6860',light='9a8a80',ring='37302c',white='eeeae4')),
 'youth':drawn(-10,1673,[(0,0)],[2.6,6.4,7.4,6],(6.6,-63.2,22),(36,0),(-66,66,-84,30),skin='e3b98a',tol=44,tilt=.075,browink='4a3226',lip='4a2816',browrub=5,eye=dict(r=(8.6,8.8),dark='3d2b22',iris='7a5c4c',light='a58a78',ring='33241d',white='f4efe9',lash=3,under=1.2,flick=3),chin=False),
})
LOOKS['innkeeper'].update(evenlight=True)
LOOKS['youth'].update(eyesonly=True,cover=False,keep=False,tol=30,even=.2,chin=True,iris=[(-45.6,1671),(27,1675.6)],brow=[[(-72,1690),(-55,1690.6),(-38,1686),(-22,1677.6)],[(2,1682.4),(20,1690),(35,1695.6),(50,1698)]])
# Baltan himself (scripts/cast-rig/valtan/): the older swordsman, grey, an old cut from the left brow to the cheek. scar: its line (mm), and what of it stays open round the eye.
LOOKS['valtan']={**LOOKS['sword-instructor'],'browink':'4a4a4d','scar':dict(line=[(36.8, 1331.9), (41.9, 1322.8), (45.0, 1312.8), (46.9, 1302.8), (50.2, 1291.8), (56.0, 1280.4), (56.1, 1270.0)],eye=(43.0,1300.5,21.5,9.6))}
