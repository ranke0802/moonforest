# mend82_e.py ELENA82.glb ELENA8.glb OUT.glb : Astra's head 8.2 (the user chose it, 2026-12-23) mended for the views it was not made for. Then graft_head.py.
# ELENA82: return/8.2/elena-e64.glb, ELENA8: return/elena-e62.glb of the handoff cast-2026-12-23. Both have the same corners in the same order.
#  1. Depth round the eyes and along the nose. 8.2 has the face of her version 7: right from the front, but its eyes lie 8 mm deep beside a high bridge, so from
#     45 degrees the nose covers the far eye (the user has pointed at that eye before). Version 8 had the eyes further out and the bridge lower. Only its DEPTH is
#     taken over: seen from the front not a point of the face moves, so it stays the face he chose.
#  2. Two locks behind her left ear ended as stiff blades that crossed the hair of the back; they hang down with the bob now.
#  3. The inside of the hair behind her neck showed dark strokes beside the jaw. It is painted as his painting has it: hair in shade, the colour of the hair at the
#     outside, grey mauve at the neck, a few wide quiet strands that fan out from the collar, no lines. It has places of its own on the head picture; no other
#     texel changes.
import sys,json,struct,cv2,numpy as np
from facelayer import load
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
SKIN,PLAIT,HAIR=2602,4094,9200;BLADES=((12392,12508),(12594,12680));INSIDE=((7166,7437),(5064,5321),(7451,7482))
def heights(P,F):
    # the outermost skin over a grid of millimetres in x and y
    T=F[(F<SKIN).all(1)];Z=np.full((240,161),np.nan)
    for t in T:
        p=P[t]
        if p[:,2].max()<0:continue
        a,b=(p[:,0]+.08)/.001,(p[:,1]-1.38)/.001;x0,x1=int(max(0,np.floor(a.min()))),int(min(160,np.ceil(a.max())));y0,y1=int(max(0,np.floor(b.min()))),int(min(239,np.ceil(b.max())))
        d=(b[1]-b[2])*(a[0]-a[2])+(a[2]-a[1])*(b[0]-b[2])
        if x1<x0 or y1<y0 or abs(d)<1e-9:continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));u=((b[1]-b[2])*(gx-a[2])+(a[2]-a[1])*(gy-b[2]))/d;v=((b[2]-b[0])*(gx-a[2])+(a[0]-a[2])*(gy-b[2]))/d;s=1-u-v;m=(u>=-1e-3)&(v>=-1e-3)&(s>=-1e-3);z=u*p[0,2]+v*p[1,2]+s*p[2,2];q=Z[y0:y1+1,x0:x1+1];q[m]=np.fmax(q[m],z[m])
    return lambda q:Z[np.rint((q[:,1]-1.38)/.001).astype(int).clip(0,239),np.rint((q[:,0]+.08)/.001).astype(int).clip(0,160)]
# edges of the strands by the direction round the neck (degrees from the nape to either side); colours are RGB
EDGES=np.array([0,21,46,66,85,106,136,180.]);NECK,LIT=np.array([158,135,130.]),np.array([218,199,194.])
def shade(q):
    x,y,z=q.T;az=np.degrees(np.arctan2(x,-(z+.01)));a=az+9*np.sin(y*95+az*.03)
    out=.20+.80*(.5*ss(5,95,np.abs(az))+.5*ss(.030,.080,np.abs(x)))*(1-.72*ss(.0,.030,-x))   # on her right the plait hangs before it: all in shade
    # across a strand from its light side to its dark one, softly into the next; quiet where they run together at the collar
    m=np.abs(a).clip(0,179.9);k=np.searchsorted(EDGES,m,side='right')-1;t=(m-EDGES[k])/(EDGES[k+1]-EDGES[k]);p=np.where(t<.62,.5-ss(0,.62,t),-.5+ss(.62,1,t))
    f=(out+p*.42*ss(.028,.060,np.hypot(x,z+.01))).clip(0,1);return NECK+(LIT-NECK)*f[:,None]
def paint(tex,P,U,F):
    # every texel of those pieces by where it lies on the head, and some way past their edges for the smaller pictures
    n=tex.shape[0];at=np.zeros((n,n,3),'f4');own=np.zeros((n,n),'u1');els=np.zeros((n,n),'u1');mine=np.zeros(len(P),bool)
    for lo,hi in INSIDE:mine[lo:hi]=True
    for f in F:
        a=U[f]*n-.5
        if not mine[f[0]]:cv2.fillPoly(els,[np.rint(a).astype('i4')],1);continue
        x0,y0=np.maximum(np.floor(a.min(0)).astype(int)-1,0);x1,y1=np.minimum(np.ceil(a.max(0)).astype(int)+2,n);gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9:continue
        u=((a[1,1]-a[2,1])*(gx-a[2,0])+(a[2,0]-a[1,0])*(gy-a[2,1]))/d;v=((a[2,1]-a[0,1])*(gx-a[2,0])+(a[0,0]-a[2,0])*(gy-a[2,1]))/d;m=(u>=-.02)&(v>=-.02)&(u+v<=1.02);at[y0:y1,x0:x1][m]=(u[...,None]*P[f[0]]+v[...,None]*P[f[1]]+(1-u-v)[...,None]*P[f[2]])[m];own[y0:y1,x0:x1][m]=1
    own&=1-els;q=at[own>0];c=shade(q);new=tex.astype('f4').copy();old=new[own>0][:,::-1]
    # far up behind the ears, where it is never seen, back into what was there
    k=ss(1.475,1.51,q[:,1])[:,None];new[own>0]=(c*(1-k)+old*k)[:,::-1]
    from scipy.ndimage import distance_transform_edt as edt
    d,ix=edt(own==0,return_indices=True);r=(d>0)&(d<=8)&(els==0);new[r]=new[ix[0][r],ix[1][r]];out=new.round().clip(0,255).astype('u1');out[els>0]=tex[els>0];print('inside of the hair',int(own.sum()),'texels, others changed',int((out!=tex).any(2)[els>0].sum()));return out
if __name__=='__main__':
    B,A=load(sys.argv[1]),load(sys.argv[2]);assert B['P'].shape==A['P'].shape==(13210,3) and (A['F']==B['F']).all(),'not the two heads this was made for'
    P,N,U=B['P'].astype(float).copy(),B['N'].astype(float).copy(),B['U'].astype(float);i=np.arange(len(P));x,y,z=P.T.copy();dz=A['P'][:,2]-B['P'][:,2]
    # 1. all of it round the eyes, three fifths at the tip of the nose, nothing from the lips down
    mid=1-ss(.012,.022,np.abs(x));w=np.where((i<SKIN)&(z>.02),(1-mid)*ss(1.436,1.462,y)+mid*(.6*ss(1.436,1.450,y)*(1-ss(1.460,1.476,y))+ss(1.460,1.476,y)),0);P[:,2]+=w*dz
    N=N*(1-w[:,None])+A['N']*w[:,None];N/=np.linalg.norm(N,axis=1,keepdims=True)
    # the locks over the forehead go with the skin they lay on, never nearer to it than a millimetre and a half
    k=np.flatnonzero((i>=PLAIT)&(i<HAIR)&(z>.05)&(y>1.465)&(np.abs(x)<.045)&(np.abs(dz)>5e-4));f=heights(P,B['F'])(P[k]);ok=np.isfinite(f);k,f=k[ok],f[ok];P[k,2]=np.maximum(P[k,2]+dz[k],np.minimum(P[k,2],f+.0015))
    # 2.
    for lo,hi in BLADES:
        q=P[lo:hi];t=np.maximum(-.035-q[:,2],0);q[:,2]+=t*.6;q[:,1]-=t*.20;q[:,0]-=t*.13
        # and to a point (their corners go round and round along the lock)
        c=np.array([q[max(0,n-4):n+5].mean(0) for n in range(len(q))]);q[:]=c+(q-c)*(1-.8*ss(.004,.052,t))[:,None]
    # 3.
    pic=cv2.imencode('.png',paint(B['tex'],P,U,B['F']))[1].tobytes()
    raw=open(sys.argv[1],'rb').read();n=struct.unpack('<I',raw[12:16])[0];j=json.loads(raw[20:20+n]);bb=bytearray(raw[28+n:]);at=j['meshes'][0]['primitives'][0]['attributes']
    for name,d in(('POSITION',P),('NORMAL',N)):
        c=j['accessors'][at[name]];o=j['bufferViews'][c['bufferView']].get('byteOffset',0)+c.get('byteOffset',0);d=np.ascontiguousarray(d,'<f4');assert np.isfinite(d).all();bb[o:o+d.nbytes]=d.tobytes()
        if 'min' in c:c['min'],c['max']=d.min(0).tolist(),d.max(0).tolist()
    while len(bb)%4:bb.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(bb),'byteLength':len(pic)});bb.extend(pic);bb.extend(b'\0'*(-len(bb)%4));j['images'][0]['bufferView']=len(j['bufferViews'])-1;j['buffers']=[{'byteLength':len(bb)}]
    js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(sys.argv[3],'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(bb))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bb))+b'BIN\0'+bytes(bb))
    print('skin',int((np.abs(w*dz)>1e-5).sum()),'corners, depth %.1f to %.1f mm, sideways %g; locks'%((w*dz).min()*1000,(w*dz).max()*1000,np.abs(P[:SKIN,:2]-B['P'][:SKIN,:2]).max()),len(k))
