import sys;sys.path.insert(0,'/home/claude/heads3')
import st;from st import *
C='/assets/content/';OLD=C+'f08af6043d5ea6f1da75f67115a1600d1e55feb017a2dfb5d5f35035d7700aa5.gltf'
L={'toon':True,'pbr':False,'outline':True,'outlinePixels':.4,'interior':True,'interiorStrength':.25,'brightness':.88,'plain':True}
def milona(n,url,look=None,life=None,sheet=None):return load(n,'innkeeper',url,sheet,extra={'id':'moonforest-tripo-farmer','look':{**L,**(look or {})},**({} if life else {'life':None})})

LOOK={'toon':True,'pbr':False,'outline':True,'outlinePixels':.4,'interior':True,'interiorStrength':.25,'plain':True,'brightness':.88,'inkGap':.002}
IDS=dict(herbalist='moonforest-tripo-herbalist',elder='moonforest-tripo-elder-woman',halian='moonforest-halian',innkeeper='moonforest-tripo-farmer')
BASE=dict(halian='chief-son')
def new(n,who,url,look=None,life=False):return load(n,BASE.get(who,who),url,None,extra={'id':IDS[who],'look':{**LOOK,**(look or {})},**({} if life else {'life':None})})
def old(n,who,look=None):
    from people import P;u=P[who]['src'];u='/r/halian.glb' if who=='halian' else C+u.split('/')[-1];return load(n,BASE.get(who,who),u,None,extra={'id':IDS[who],**({'look':look} if look else {}),'life':None})
