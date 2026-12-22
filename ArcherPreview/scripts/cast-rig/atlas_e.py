import numpy as np,xatlas,sys
from lab import *
reg=np.load('reg.npz');hairv=(y>1.37)|reg['braid']|((y>1.25)&(WO[:,ix0:=R.ix['Head']]>.35)&~reg['violet'])
fh=hairv[w[I]].sum(1)>=2
P2=P;out={}
res=[]
for nm,mask in(('head',fh),('body',~fh)):
    T=I[mask];u,inv=np.unique(T,return_inverse=True);inv=inv.reshape(-1,3).astype('u4')
    a=xatlas.Atlas();a.add_mesh(P[u].astype('f4'),inv,N[u].astype('f4'))
    co=xatlas.ChartOptions();co.max_iterations=4;co.max_cost=2.5;co.normal_seam_weight=1.0;co.normal_deviation_weight=1.6
    po=xatlas.PackOptions();po.resolution=2048;po.padding=5;po.bilinear=True;po.create_image=False;po.bruteForce=False
    # keep raising density until it stops fitting one sheet
    a.generate(co,po);vm,idx,uv=a[0];print(nm,'tris',len(T),'charts',a.chart_count,'size',a.width,a.height,'atlases',a.atlas_count,'util',np.round(a.utilization,2),'verts',len(u),'->',len(vm))
    out[nm+'_v']=u[vm];out[nm+'_i']=idx.astype('i4');out[nm+'_uv']=uv
np.savez('atlas_e.npz',**out)
