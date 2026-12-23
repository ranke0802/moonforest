import sys,io,contextlib
src=open('neck.py').read();src=src[:src.index("for c in ('Idle_Stand'")]
with contextlib.redirect_stdout(io.StringIO()):exec(src)
import re
def q(M):
    k={a:at(M,a) for a in C};return (k['chin']-(k['sideL']+k['sideR'])/2)[1]*100,np.linalg.norm(k['chin']-k['pit'])*100,(k['chin']-(k['tipL']+k['tipR'])/2)[1]*100
print('bind',np.round(q(None),1))
for a in g['animations']:
    T=max(acc(s['input'])[-1,0] for s in a['samplers']);O=np.array([q(pose(a['name'],t)) for t in np.linspace(0,T,25)[:-1]]);print('%-28s %5.2fs side %5.1f..%4.1f  chin-pit straight %5.1f..%4.1f'%(a['name'],T,O[:,0].min(),O[:,0].max(),O[:,1].min(),O[:,1].max()))
