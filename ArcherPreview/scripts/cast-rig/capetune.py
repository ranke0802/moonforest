import os,sys;from capeswing import *
import capeswing
ts=np.linspace(0,1,9)[:8]
def tot(wt,g):
    capeswing.G_.update(g);capeswing.swingpose.__defaults__=(dict(capeswing.G_),);o={}
    for c,n in(('Running',8),('mage_soell_cast',8),('mage_soell_cast_3',6),('mage_soell_cast_6',6),('mage_soell_cast_2',6)):
        T=max(a[0][-1] for a in R.clips[c].values());o[c]=[int(poke(wt,c,t)[0]) for t in np.linspace(0,T,n+1)[:n]]
    return o
wt=capeW()
for g in(dict(gb=.7,gf=.75,sl=.04,far=.95),):print(g,tot(wt,g),flush=True)
