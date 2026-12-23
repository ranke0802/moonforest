# body_j.py (run inside mount_plain.py): the green hood where the old head used to hide it: dark violet strokes, specks of skin and black take the cloth's own colour beside them; one splinter that stood up behind is laid down
from scipy.spatial import cKDTree
b_,g_,r2=col.T;zone=(px[:,1]>1.402)&(np.hypot(px[:,0]+.004,px[:,2]-.012)<.112);lum=col.mean(1);green=(g_>b_+9)&(np.abs(r2-g_)<13)&(lum>64)&(lum<150);bad=np.flatnonzero(zone&~green);gi=np.flatnonzero(zone&green);d,i=cKDTree(np.c_[px[gi],nx[gi]*.01]).query(np.c_[px[bad],nx[bad]*.01],k=30);ok=d[:,8]<.03;col[bad[ok]]=np.median(col[gi][i[ok]],1);print('hood texels',zone.sum(),'mended',int(ok.sum()))
hi=(bP[:,1]>1.4803)&(np.abs(bP[:,0]+.008)<.02);print('splinter corners',hi.sum())
if 0<hi.sum()<40:
    # the splinter's corners take place and bones of the cloth's nearest corner: nothing of it is left, bowed or not
    lo_=np.flatnonzero(~hi);near_=lo_[cKDTree(bP[lo_]).query(bP[hi])[1]]
    for nm in('POSITION','JOINTS_0','WEIGHTS_0'):
        a_=j['accessors'][bp['attributes'][nm]];v_=j['bufferViews'][a_['bufferView']];o_=v_.get('byteOffset',0)+a_.get('byteOffset',0);sz={'VEC3':3,'VEC4':4}[a_['type']]*{5126:4,5123:2,5121:1}[a_['componentType']];st=v_.get('byteStride') or sz
        for k_,n_ in zip(np.flatnonzero(hi),near_):B[o_+k_*st:o_+k_*st+sz]=bytes(B[o_+n_*st:o_+n_*st+sz])
