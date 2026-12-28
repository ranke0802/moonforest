import sys;sys.path.insert(0,'/home/claude/heads2')
import st;from st import *
C='/assets/content/';OLD=C+'f08af6043d5ea6f1da75f67115a1600d1e55feb017a2dfb5d5f35035d7700aa5.gltf'
L={'toon':True,'pbr':False,'outline':True,'outlinePixels':.4,'interior':True,'interiorStrength':.25,'brightness':.88,'plain':True}
def milona(n,url,look=None,life=None,sheet=None):return load(n,'innkeeper',url,sheet,extra={'id':'moonforest-tripo-farmer','look':{**L,**(look or {})},**({} if life else {'life':None})})
