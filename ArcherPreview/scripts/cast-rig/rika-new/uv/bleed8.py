# bleed8.py plain.glb [metres=8] : dark or light lines at the seams of a figure's painting, as a phone sees them at that distance (S23: 368 picture dots a metre at 5.6 m). For every painting of the figure:
# how fine it is painted (dots of the painting a metre of the body), which small copy the chip reads, how much of the seams on light parts (skin, linen, pale hair) and on dark ones is off by more than 8 and 20 of 255
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import charts
from charts import *
import cv2
f=sys.argv[1];metres=float(sys.argv[2]) if len(sys.argv)>2 else 8;PXM=368*5.6/metres
j,B=load(f)
def uvs(p,mat):
    a=j['accessors'][p['attributes']['TEXCOORD_0']];u=acc(j,B,p['attributes']['TEXCOORD_0']).astype('f8')
    if a['componentType'] in(5121,5123) :u/=255 if a['componentType']==5121 else 65535
    t=(mat.get('pbrMetallicRoughness',{}).get('baseColorTexture') or mat.get('emissiveTexture') or {}).get('extensions',{}).get('KHR_texture_transform')
    if t:u=u*np.array(t.get('scale',[1,1]))+np.array(t.get('offset',[0,0]))
    return u
def pic(mi):
    m=j['materials'][mi];t=(m.get('pbrMetallicRoughness',{}).get('baseColorTexture') or m.get('emissiveTexture'))
    if not t:return None
    t=j['textures'][t['index']];s=t.get('extensions',{}).get('EXT_texture_webp',{}).get('source',t.get('source'));v=j['bufferViews'][j['images'][s]['bufferView']];o=v.get('byteOffset',0);return np.array(Image.open(io.BytesIO(bytes(B[o:o+v['byteLength']]))).convert('RGB')),s
def tall():
    # metres of the model: the figure's own height is taken as the body's (1.2 to 1.9 m); node scales are not looked at
    lo=1e9;hi=-1e9
    for m in j['meshes']:
        for p in m['primitives']:
            a=j['accessors'][p['attributes']['POSITION']]
            if 'min' in a and a['componentType']==5126:lo=min(lo,a['min'][1]);hi=max(hi,a['max'][1])
    return hi-lo
H0=tall();unit=float(sys.argv[3])/H0 if len(sys.argv)>3 and H0>0 else 1
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype('f4');srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055);half=lambda a:(a[0::2,0::2]+a[1::2,0::2]+a[0::2,1::2]+a[1::2,1::2])/4;lum=lambda c:(srgb(np.clip(c,0,1))*255)@[.299,.587,.114]
def read(a,x,y,L,wrap=True):
    k=2**L;h,w=a.shape[:2];u=x/k-.5;v=y/k-.5;i=np.floor(u).astype(int);jj=np.floor(v).astype(int);ff=(u-i)[:,None];g=(v-jj)[:,None];X=lambda q:q%w if wrap else np.clip(q,0,w-1);Y=lambda q:q%h if wrap else np.clip(q,0,h-1);a=a.reshape(h,w,-1)
    return (a[Y(jj),X(i)]*(1-ff)+a[Y(jj),X(i+1)]*ff)*(1-g)+(a[Y(jj+1),X(i)]*(1-ff)+a[Y(jj+1),X(i+1)]*ff)*g
by={}
for m in j['meshes']:
    for p in m['primitives']:
        if 'TEXCOORD_0' in p['attributes'] and p.get('material') is not None and pic(p['material']):by.setdefault(pic(p['material'])[1],[]).append(p)
for s,ps in by.items():
    T,_=pic(ps[0]['material']);H,W=T.shape[:2];UV=[];TR=[];PO=[];n=0
    for p in ps:u=uvs(p,j['materials'][p['material']]);t=acc(j,B,p['indices']).reshape(-1,3).astype('i8');po=acc(j,B,p['attributes']['POSITION']).astype('f8');UV.append(u);TR.append(t+n);PO.append(po);n+=len(u)
    uv=np.concatenate(UV);tri=np.concatenate(TR);po=np.concatenate(PO)*unit;uv=uv-np.floor(uv.min(0));own=pieces(uv,tri);uv2=np.mod(uv,1.0) if uv.max()>1.001 else uv;M=fill((H,W),uv2,tri,own)
    a=np.linalg.norm(np.cross(po[tri[:,1]]-po[tri[:,0]],po[tri[:,2]]-po[tri[:,0]]),axis=1)/2;e=uv2[tri]*[W,H];b=np.abs((e[:,1,0]-e[:,0,0])*(e[:,2,1]-e[:,0,1])-(e[:,1,1]-e[:,0,1])*(e[:,2,0]-e[:,0,0]))/2;ok=(a>1e-9)&(b>1e-3);dens=np.sqrt(b[ok].sum()/a[ok].sum());lod=np.log2(max(1,dens/PXM));L0=int(np.floor(lod));fr=lod-L0
    key=np.round(uv2*65536).astype('i8');_,inv=np.unique(key[:,0]*(1<<20)+key[:,1],return_inverse=True);E=np.concatenate([tri[:,[0,1,2]],tri[:,[1,2,0]],tri[:,[2,0,1]]]);o=np.concatenate([own]*3);q0,q1=inv[E[:,0]],inv[E[:,1]];lo,hi=np.minimum(q0,q1),np.maximum(q0,q1);_,first,cnt=np.unique(lo*(1<<32)+hi,return_index=True,return_counts=True);z=first[cnt==1];P=uv2*[W,H];pts=[];who=[]
    for A,Bb,C,i in zip(P[E[z,0]],P[E[z,1]],P[E[z,2]],o[z]):
        l=np.hypot(*(Bb-A))
        if l>W/3:continue
        k=max(1,int(l/4));t=(np.arange(k)+.5)/k;mm=A+(Bb-A)*t[:,None];d=C-mm;r=np.maximum(np.hypot(*d.T),1e-6);pts.append(mm+d/r[:,None]*np.minimum(.5,r*.5)[:,None]);who.append(np.full(k,i))
    pts=np.concatenate(pts);who=np.concatenate(who);I=lin(T/np.float32(255));LV=[I]
    for _ in range(L0+1):LV.append(half(LV[-1]))
    got=read(LV[L0],pts[:,0],pts[:,1],L0)*(1-fr)+read(LV[L0+1],pts[:,0],pts[:,1],L0+1)*fr;ref=np.full(len(pts),np.nan);kk=2**(L0+1);box=max(kk*2,64)
    for i in np.unique(who):
        q=np.nonzero(who==i)[0];ys,xs=np.nonzero(M==i)
        if not len(ys):continue
        y0,x0=(max(0,ys.min()-box)//box)*box,(max(0,xs.min()-box)//box)*box;y1,x1=min(H,-(-(ys.max()+box)//box)*box),min(W,-(-(xs.max()+box)//box)*box);m=(M[y0:y1,x0:x1]==i).astype('f4');pre=np.concatenate([I[y0:y1,x0:x1]*m[...,None],m[...,None]],2);v=[pre]
        for _ in range(L0+1):v.append(half(v[-1]))
        g=[]
        for L in(L0,L0+1):r=read(v[L],pts[q,0]-x0,pts[q,1]-y0,L,False);g.append(np.where(r[:,3:]>1e-4,r[:,:3]/np.maximum(r[:,3:],1e-4),np.nan))
        ref[q]=lum(g[0]*(1-fr)+g[1]*fr)
    d=lum(got)-ref;ok=np.isfinite(d);light=ok&(ref>165);dark=ok&(ref<=140);say=lambda q:'%5d %6.1f %5.1f %5.1f'%(q.sum(),d[q].mean(),100*(np.abs(d[q])>8).mean(),100*(np.abs(d[q])>20).mean()) if q.any() else '    0      -     -     -'
    name=j['materials'][ps[0]['material']].get('name','')[:26];print('%-30s %-26s %5dx%-5d pieces %4d dots/m %5d copy %.1f | light: n mean >8 >20 %s | dark: %s'%(f.split('/')[-1][:30],name,W,H,own.max()+1,dens,lod,say(light),say(dark)),flush=True)
