# cast.py : one entry a person. Everything that differs from one to the next is here; the other files know no names.
#  dump: the folder of npcfaces/d (p0 body with the old hair, p1 the old face); asset: her file in the game; mat: what the new head's material is called there (never one of cast-lighter.js' whole heads).
#  old: eye, chin (heights, m), mid (the line between the eyes, x), front (z of the skin between the eyes), all measured on the old head.
#  new: the same on the generated head in its own units, turn: degrees it is turned about its axis so that it looks along +z.
#  cut: where its neck ends: height over depth, its own units (z rising). drop: where the old one ends: height over depth, metres; whatever stands higher goes.
#  tail(col,m): which triangles of the old body are the old hair where it lies under that (colour R,G,B, middle); seed: from where they are followed.
#  neck: which part of the new head may bend: (height, how far forward, how far aside) rows, its own units; axis: the middle of the neck (x,z), metres
import numpy as np
GAME='/home/claude/ranke0802/moonforest/ArcherPreview/'
GUNTA=dict(ahead=-.045,head='/home/claude/ranke0802/moonforest/Sources/actors/coachman-head/2026-12-26-v1/gunta-head-tripo.glb',new=dict(eye=.5095,chin=.172,mid=.009,front=.235,turn=0),cut=([-.45,-.17,-.10,0,.06,.10,.13,.5],[.225,.222,.215,.200,.165,.120,.088,.085]),
 neck=[(.10,.22,.185),(.19,.150,.185),(.22,.122,.185),(.28,.060,.185),(.335,.050,.185)],bangs=dict(y=(.40,1.2),z=.02),openings=[[(-84.8,1618.4),(-80,1622.2),(-76,1624.6),(-70,1626.3),(-63,1626.8),(-57,1626.3),(-51,1624.4),(-46.5,1621.4),(-43,1618.5),(-41.4,1613.5),(-43,1608.8),(-47,1605.6),(-54,1604),(-62,1603.8),(-70,1604.8),(-77,1608),(-82,1613)],
   [(11.8,1613.5),(13,1618.5),(17,1622.5),(23,1625),(30,1626.3),(37,1626.6),(44,1625.8),(50,1623.6),(56.8,1619.2),(54,1613.4),(48,1607.6),(41,1604.8),(32,1604.2),(23,1605),(16,1607.6)]],   # mm: what lies between the lids, whose colours stay as they were generated
  eyes=[(-.105,.5095,.075,.05),(.115,.5095,.075,.05)])
# (a body whose parts need no errors of their own: hands as they are, the rest up to four tenths of a millimetre)
HANDS=dict(parts=lambda j,m,c:np.where(np.char.find(j.astype(str),'Hand')>=0,'hands','cloth').astype(object),still=('hands',),errors={'cloth':.42})
CAST={
 'innkeeper':dict(hairdraw=dict(base=(115,82,70),shade=(.80,.77,.77),deep=(.58,.54,.55),stroke=(.60,.56,.56),light=(1.24,1.23,1.22),shine_a=.7,stroke_a=.9,strokes=.13,tone=.10,edge=(.085,.12),low=(.20,.26)),nodraw=lambda c:c@np.array([.299,.587,.114])>128,
  # the body: what belongs together (joint that holds it most, middle, colour R,G,B), what stays as it is, and how far each of the others may move, mm
  parts=lambda j,m,c:np.select([np.char.find(j.astype(str),'Hand')>=0,np.isin(j,['LeftShoulder','LeftArm','LeftForeArm','RightShoulder','RightArm','RightForeArm'])&(abs(m[:,0])>.10),(m[:,1]<.40),(m[:,1]<.60)&np.isin(j,['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg']),(m[:,1]>1.02)&(m[:,1]<1.20)|(c[:,0]-c[:,1]>38)&(c[:,0]<130)&(m[:,1]>.88)&(m[:,1]<1.2),(m[:,1]<1.05)],['hands','arms','boots','trousers','belt','skirt'],'chest').astype(object),
  still=('hands',),errors={'boots':.52,'trousers':.52,'belt':.52,'skirt':.7,'chest':.42,'arms':.35},dump='innkeeper',asset='moonforest-tripo-farmer',src=GAME+'public/assets/content/f08af6043d5ea6f1da75f67115a1600d1e55feb017a2dfb5d5f35035d7700aa5.gltf',mat='innkeeper-head',height=1.72,
  old=dict(eye=1.6185,chin=1.5055,mid=-.012,front=.118),head='/home/claude/heads2/milona-tripo.glb',new=dict(eye=.435,chin=.170,mid=-.003,front=.340,turn=0),cut=([-.5,.09,.14,.17,.5],[.147,.147,.122,.102,.098]),
  spots=[((-.02,.172,.21),(.07,.03,.06))],
  neck=[(.05,.24,.17),(.15,.22,.17),(.17,.17,.17),(.20,.13,.17),(.26,.10,.17),(.30,.07,.17)],bangs=dict(y=(-1,.74),z=.095),ear=.05,fringe=[(.215,.30,.665),(.095,-1,.475)],eyes=[(-.105,.435,.085,.06),(.10,.435,.085,.06)],keep=[(-.105,.435,.10,.055),(.10,.435,.105,.055),(-.125,.505,.040,.022),(.092,.506,.055,.022),(-.005,.33,.05,.05),(-.02,.275,.09,.025),(-.02,.17,.12,.04)],
  drop=([-.2,-.075,-.06,-.01,.005,.2],[1.4575,1.4575,1.474,1.474,1.460,1.458]),axis=(0,-.018),hem=1.4555,hair=(1.13,1.12,1.10),
  tail=lambda c,m:(c[:,0]<150)&(m[:,2]<-.035)&(abs(m[:,0])<.085)&(m[:,1]>1.425),seed=lambda c,m:(c[:,0]<150)&(m[:,1]>1.52)&(m[:,2]<-.035),
  traces=lambda t,m:((t[...,0]<165).mean(1)>.12)&(m[:,2]<-.045)&(abs(m[:,0])<.060)&(m[:,1]>1.425),   # what the old hair left painted on shirt and neck
  cloth=lambda c:(c[:,0]-c[:,2]<62)&(c[:,0]>170)),
 'chief':dict(**HANDS,dump='chief',asset='moonforest-tripo-merchant',src=GAME+'public/assets/content/58553f5d380b7efc39986419cd08116c43670a2071e48c9beba4b7fe3bc7268e.gltf',mat='chief-head',bodyq='e128',height=1.7,art='orban',head='/home/claude/heads2/orban-tripo.glb',
  old=dict(eye=1.688,chin=1.572,mid=-.002,front=.0986),new=dict(eye=.525,chin=.135,mid=.002,front=.3287,turn=0),size=1.03,cut=([-.5,-.24,.16,.5],[.24,.24,.075,.075]),
  drop=([-.2,.0,.035,.2],[1.50,1.50,1.540,1.540]),axis=(0,-.022),column=.095,hair=(.96,.96,.96),
  neck=[(.05,.24,.25),(.12,.20,.25),(.18,.16,.25),(.24,.06,.25),(.30,.02,.24)],bangs=dict(y=(.60,1.2),z=.10),spots=[((-.080,.3075,.29),(.016,.0115,.09)),((.094,.3075,.29),(.016,.0115,.09))],onskin=.022,sides=1,beard=True,ink=1.25,line=([(-.079,.3090),(-.035,.3065),(.007,.3050),(.049,.3065),(.092,.3090)],.0030,(74,44,36)),scarf=(.002,60),mouth=[(.0,.308,.115,.04),(.0,.385,.07,.045)],easy={'beard':.8,'front hair':.5,'face':.30},errs=(.004,.0008,.0015),
  stay=lambda c:(c[:,1]-c[:,2]>14)&(c[:,0]-c[:,1]<32),tail=lambda c,m:np.zeros(len(m),bool),seed=lambda c,m:np.zeros(len(m),bool),cloth=lambda c:(c[:,1]-c[:,2]>14)&(c[:,0]-c[:,1]<32),
  eyes=[(-.105,.525,.085,.05),(.115,.525,.085,.05)],keep=[(-.115,.577,.115,.052),(.128,.577,.118,.052),(-.105,.525,.085,.045),(.125,.525,.085,.045),(.0,.385,.06,.025),(.005,.308,.105,.022)],fringe=[(.12,.58,.84)],
  pins=dict(left=[((510,470),(585,470)),((567,540),(625,540)),((500,660),(532,652)),((450,560),(520,560)),((470,740),(508,745)),((400,530),(445,520)),((530,690),(610,690)),((720,800),(712,800)),((300,715),(335,720)),((220,870),(240,878)),((280,490),(318,490)),((305,478),(400,483)),((190,380),(222,368)),((920,300),(912,310)),((915,480),(905,478)),((225,780),(245,795))],
   right=[((515,465),(470,475)),((457,540),(408,540)),((530,658),(505,655)),((570,560),(535,570)),((555,745),(545,750)),((620,540),(583,520)),((487,700),(450,700)),((300,810),(310,800)),((720,718),(700,725)),((800,873),(835,866)),((745,490),(705,490)),((705,470),(640,498)),((800,783),(790,785)),((835,380),(840,385))])),
 'smith':dict(**HANDS,dump='smith',asset='moonforest-resident2-blacksmith',src=GAME+'public/assets/content/8f4e414a7cf06a1b85c816b663c49d432a66356c79259a290fc6cce6cf29d18f.gltf',mat='smith-head',clips='Idle_02,Casual_Walk,Stand_and_Chat,Listening_Gesture,Talk_with_Hands_Open',bodyq='e64',height=1.72,art='smith',head='/home/claude/heads2/smith-tripo.glb',
  old=dict(eye=1.6855,chin=1.562,mid=-.004,front=.0881),new=dict(eye=.555,chin=.172,mid=.002,front=.297,turn=0),ahead=-.007,size=1.03,cut=([-.5,-.24,-.05,.13,.5],[.25,.25,.21,.165,.165]),
  clip=True,lift=1.045,drop=([-.2,-.0415,-.040,-.022,.005,.02,.2],[1.49,1.5425,1.5445,1.551,1.545,1.538,1.538]),axis=(0,-.030),column=.095,hair=(.96,.96,.96),
  neck=[(.08,.20,.29),(.14,.18,.27),(.20,.13,.25),(.26,.04,.24),(.32,.0,.24)],bangs=dict(y=(.60,1.2),z=.10),spots=[((-.085,.3525,.27),(.016,.0115,.09)),((.096,.354,.27),(.012,.0115,.09))],onskin=.022,mouth=[(.0,.353,.115,.04),(.0,.425,.07,.04)],easy={'beard':.8,'front hair':.5,'face':.30},errs=(.004,.0008,.0015),
  stay=lambda c:(c[:,0]-c[:,2]<58)&(c[:,0]>135),tail=lambda c,m:np.zeros(len(m),bool),seed=lambda c,m:np.zeros(len(m),bool),cloth=lambda c:(c[:,0]-c[:,2]<62)&(c[:,0]>150),
  eyes=[(-.112,.55,.085,.05),(.115,.55,.085,.05)],keep=[(-.114,.60,.115,.055),(.113,.61,.115,.055),(-.112,.55,.085,.045),(.115,.55,.085,.045),(.0,.425,.06,.025),(.0,.354,.105,.022)],fringe=[(.12,.60,.86)],sides=1,beard=True,ink=1.25,line=([(-.086,.3535),(-.04,.3510),(.002,.3500),(.045,.3512),(.092,.3548)],.0030,(92,52,36)),scarf=(.002,104),
  pins=dict(left=[((505,445),(581,428)),((568,520),(626,500)),((490,620),(525,612)),((445,540),(495,520)),((470,680),(512,680)),((397,480),(445,470)),((540,680),(601,685)),((745,785),(750,775)),((328,670),(372,675)),((250,838),(260,842)),((290,460),(330,447)),((292,400),(330,365)),((240,735),(275,742)),((908,365),(905,360)),((905,255),(905,198))],
   right=[((510,440),(440,432)),((455,520),(396,520)),((535,615),(496,612)),((573,540),(525,520)),((553,720),(520,705)),((627,500),(572,490)),((485,670),(428,690)),((280,785),(285,775)),((700,665),(665,668)),((795,838),(800,833)),((735,460),(695,452)),((785,735),(785,732)),((115,465),(122,470)),((115,355),(118,312))])),
 'valtan':dict(**HANDS,dump='valtan',up=-.385,asset='moonforest-v03-instructor',src=GAME+'public/assets/content/78f9e2f8f350a6d0281f50dcab804d2c41fc0d5034ee2f5b258f4166c274c174.gltf',mat='valtan-head',height=1.46,art='valtan',head='/home/claude/heads2/valtan-tripo.glb',
  old=dict(eye=1.303,chin=1.187,mid=-.002,front=.0986),new=dict(eye=.50,chin=.115,mid=.004,front=.3254,turn=0),cut=([-.5,-.24,.16,.5],[.24,.24,.075,.075]),
  drop=([-.2,.0,.035,.2],[1.115,1.115,1.155,1.155]),axis=(0,-.022),column=.095,hair=(.96,.96,.96),sides=1,beard=True,ink=1.25,line=([(-.092,.2885),(-.04,.2875),(.004,.2850),(.05,.2875),(.100,.2885)],.0030,(84,48,34)),scarf=(.002,60),
  neck=[(.05,.24,.25),(.10,.20,.25),(.16,.16,.25),(.22,.06,.25),(.28,.02,.24)],bangs=dict(y=(.58,1.2),z=.10),onskin=.022,behind=(-.105,.28),mouth=[(.004,.287,.120,.04),(.0,.355,.07,.04)],easy={'beard':.8,'front hair':.5,'face':.30},errs=(.004,.0008,.0015),
  stay=lambda c:(c[:,0]<140)&(c[:,0]-c[:,1]>32)&(abs(c[:,1]-c[:,2])<16),tail=lambda c,m:np.zeros(len(m),bool),seed=lambda c,m:np.zeros(len(m),bool),cloth=lambda c:(c[:,0]<140)&(c[:,0]-c[:,1]>32)&(abs(c[:,1]-c[:,2])<16),
  eyes=[(-.115,.50,.085,.05),(.125,.50,.085,.05)],keep=[(-.118,.545,.115,.05),(.128,.545,.115,.05),(-.115,.50,.085,.045),(.125,.50,.085,.045),(.0,.352,.06,.02),(.004,.287,.115,.022)],fringe=[(.12,.56,.82)]),
}
def person(who,stand_in=False):
    p=dict(CAST[who],who=who)
    if stand_in:p.update({k:v for k,v in GUNTA.items()},stand_in=True)
    return p
