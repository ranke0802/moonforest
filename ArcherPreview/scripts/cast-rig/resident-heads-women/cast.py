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
CAST={
 'innkeeper':dict(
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
 'elder':dict(dump='elder',src=GAME+'public/assets/content/d7d1702378fa7238fef73d7566bd27db2cb1631963618fdc7f71e7dcdf7b3015.gltf',asset='moonforest-tripo-elder-woman',mat='elder-head',head='/home/claude/heads3/elder-tripo.glb',
  kill=lambda t,m,Q,hw:(hw>.5)|((m[:,1]>1.43)&(np.hypot(m[:,0],m[:,2])<.16)&((np.median(t,1)@[.299,.587,.114])>135)),
 ),
}
def person(who,stand_in=False):
    p=dict(CAST[who],who=who)
    if stand_in:p.update({k:v for k,v in GUNTA.items()},stand_in=True)
    return p
