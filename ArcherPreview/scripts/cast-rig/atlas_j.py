import xatlas
from labj import *
fh=(P[I][:,:,1].mean(1)>1.455)|((P[I][:,:,1].mean(1)>1.40)&(np.isin(comp[w[I[:,0]]],[58,88])))
out={}
for nm,mask in(('head',fh),('body',~fh)):
    T=I[mask];u,inv=np.unique(T,return_inverse=True);inv=inv.reshape(-1,3).astype('u4');a=xatlas.Atlas();a.add_mesh(P[u].astype('f4'),inv,N[u].astype('f4'))
    co=xatlas.ChartOptions();co.max_iterations=4;co.max_cost=2.5;co.normal_deviation_weight=1.6;po=xatlas.PackOptions();po.resolution=2048;po.padding=4;po.bilinear=True
    a.generate(co,po);vm,idx,uv=a[0];print(nm,'tris',len(T),'charts',a.chart_count,a.width,a.height,'util',np.round(a.utilization,2),'verts',len(u),'->',len(vm));out[nm+'_v']=u[vm];out[nm+'_i']=idx.astype('i4');out[nm+'_uv']=uv
np.savez('atlas_j.npz',**out)
