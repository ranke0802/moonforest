# finer.py IN.glb PAINT-4K.png OUT.glb : more points for her face out of the same picture. The generator gave every lock of her hair, the insides that nobody ever sees too, as many points a millimetre as her
# eyes (2.75; Elena's face has 3.4). Here the islands of the head's picture are laid out anew on the same 2048 x 2048 points: the face half as large again and more, what is never seen small, the hair as
# it was; and each is filled from the 4096 original the picture was made from. No corner moves, nothing is painted: the same picture, closer looked at. The body is not touched.
import sys,struct,json,time
import numpy as np,cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from look import Model,cam,draw
SIZE=2048;GRID=1024;CELL=SIZE//GRID
def islands(U,F):
    key=np.unique(np.round(U*8192,0),axis=0,return_inverse=True)[1].ravel();e=np.concatenate([F[:,[0,1]],F[:,[1,2]]]);k=key.max()+1;_,l=connected_components(coo_matrix((np.ones(len(e)),(key[e[:,0]],key[e[:,1]])),shape=(k,k)),directed=False);return l[key]
def seen(m,ways=None,n=760):
    # how much of each triangle anybody sees, from all round and a little from above and below; the body stands in the way too
    h=m.head;F=h['F'];hit=np.zeros(len(F));mid=(0,1.47,0)
    for pitch in(-35,-8,20,55):
        for yaw in range(0,360,30):
            R=cam(yaw,pitch);_,z,i,_=draw(h,R,mid,.36,n);_,zb,_,_=draw(m.body,R,mid,.36,n);on=(i>=0)&~(np.nan_to_num(zb,nan=-9)>np.nan_to_num(z,nan=-9));np.maximum.at(hit,np.arange(len(F)),np.bincount(i[on],minlength=len(F)).astype(float))
    return hit
def plan(m,face=1.6,skin=1.1,hidden=.45,hair=.96):
    h=m.head;F,U,P=h['F'],h['U'],h['P']*1000;lab=islands(U,F);tri=lab[F[:,0]];ids=np.unique(tri);n=lab.max()+1;f=P[F];a=np.linalg.norm(np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]),axis=1)/2;c=f.mean(1);T=h['T'];uv=U[F].mean(1)*T.shape[0];col=T[uv[:,1].astype(int).clip(0,T.shape[0]-1),uv[:,0].astype(int).clip(0,T.shape[0]-1)].astype(int)
    flesh=(col[:,2]>196)&(col[:,2]-col[:,0]>18)|(np.abs(c[:,0])<62)&(c[:,1]>1440)&(c[:,1]<1492)&(c[:,2]>58)&(np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0])[:,2]>0)
    A=np.bincount(tri,a,n);sk=np.bincount(tri,a*flesh,n)/np.maximum(A,1e-9);at=np.stack([np.bincount(tri,a*c[:,k],n) for k in range(3)],1)/np.maximum(A,1e-9)[:,None];hit=seen(m);vis=np.bincount(tri,(hit>0)*a,n)/np.maximum(A,1e-9)
    front=(np.abs(at[:,0])<78)&(at[:,1]>1388)&(at[:,1]<1530)&(at[:,2]>5)
    s=np.where(sk>.35,np.where(front,face,skin),hair);s=np.where((vis<.06)&(sk<=.35),hidden,s);s=np.where((vis<.02)&(sk>.35),hidden,s);return lab,ids,s,dict(A=A,sk=sk,vis=vis,front=front)
def pack(U,F,lab,ids,scale,wide):
    # large ones first, each turned by quarters, as low and as far left as there is room for its true outline. Points between two islands: 9 where skin lies by skin (what lies beside it must not come in
    # when she is far away and the picture small), 3 between hair and hair.
    tri=lab[F[:,0]];boxes={};order=[]
    for k in ids:
        t=F[tri==k];q=U[np.unique(t)]*SIZE*scale[k];lo,hi=q.min(0),q.max(0);boxes[k]=(t,lo,hi);order.append((-(hi-lo).max()*1.0-np.sqrt(np.prod(hi-lo+4))*.6,k))
    occ=np.zeros((GRID,GRID),'f4');out={};from scipy.fft import rfft2,irfft2;fo=None
    for _,k in sorted(order):
        t,lo,hi=boxes[k];q=U*SIZE*scale[k];best=None;gap=9 if wide[k] else 3
        for r in range(4):
            p=q[t]-lo;w,h=hi-lo
            if r==1:p=np.stack([p[...,1],w-p[...,0]],-1);w,h=h,w
            elif r==2:p=np.stack([w-p[...,0],h-p[...,1]],-1)
            elif r==3:p=np.stack([h-p[...,1],p[...,0]],-1);w,h=h,w
            gw,gh=int(np.ceil((w+gap*2)/CELL))+1,int(np.ceil((h+gap*2)/CELL))+1
            if gw>GRID or gh>GRID:continue
            z=4;M=np.zeros((gh*z,gw*z),'u1')
            for tr in (p+gap)/CELL*z-.5:cv2.fillConvexPoly(M,np.round(tr*64).astype('i4'),1,8,6)
            g_=int(np.ceil(gap/CELL*z/2));M=cv2.dilate(M,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*g_+1,)*2));M=(cv2.resize(M.astype('f4'),(gw,gh),interpolation=cv2.INTER_AREA)>0).astype('f4')
            if fo is None:fo=rfft2(occ)
            hitmap=irfft2(fo*np.conj(rfft2(M,s=(GRID,GRID))),s=(GRID,GRID))[:GRID-gh+1,:GRID-gw+1];ok=hitmap<.5
            if not ok.any():continue
            y=int(np.argmax(ok.any(1)));x=int(np.argmax(ok[y]));cost=(y+gh)*1.0+x*.02+y*.3
            if best is None or cost<best[0]:best=(cost,r,x,y,M,w,h)
        if best is None:return None,k
        _,r,x,y,M,w,h=best;occ[y:y+M.shape[0],x:x+M.shape[1]]=np.maximum(occ[y:y+M.shape[0],x:x+M.shape[1]],M);fo=None;out[k]=(r,x*CELL+gap,y*CELL+gap)
    return out,occ.mean()
def lay(U,F,lab,ids,scale,where,paint,pad=7,ss=4):
    N4=paint.shape[0];new=U.copy();img=np.zeros((SIZE,SIZE,3),'f4');done=np.zeros((SIZE,SIZE),'u1');tri=lab[F[:,0]];near=np.zeros((SIZE,SIZE),'f4')
    for k in ids:
        t=F[tri==k];v=np.unique(t);q=U[v]*SIZE*scale[k];lo,hi=q.min(0),q.max(0);w,h=hi-lo;r,x0,y0=where[k];p=q-lo
        turn={0:lambda a:a,1:lambda a:np.stack([a[...,1],w-a[...,0]],-1),2:lambda a:np.stack([w-a[...,0],h-a[...,1]],-1),3:lambda a:np.stack([h-a[...,1],a[...,0]],-1)}[r];back={0:lambda a:a,1:lambda a:np.stack([w-a[...,1],a[...,0]],-1),2:lambda a:np.stack([w-a[...,0],h-a[...,1]],-1),3:lambda a:np.stack([a[...,1],h-a[...,0]],-1)}[r]
        p2=turn(p)+[x0,y0];new[v]=p2/SIZE;W,H=(w,h) if r%2==0 else (h,w);X0,Y0=max(0,int(np.floor(x0-pad))),max(0,int(np.floor(y0-pad)));X1,Y1=min(SIZE,int(np.ceil(x0+W+pad))),min(SIZE,int(np.ceil(y0+H+pad)));gw,gh=X1-X0,Y1-Y0
        M=np.zeros((gh,gw),'u1');at=np.full(U.shape,0.);at[v]=p2-[X0,Y0]
        for tr in at[t]-.5:cv2.fillConvexPoly(M,np.round(tr*256).astype('i4'),1,8,8)
        # which points are this island's: under it, and round about as far as no other one is nearer
        d=cv2.distanceTransform(1-M,cv2.DIST_L2,5);mine=(d<=pad)&((done[Y0:Y1,X0:X1]==0)|(d<near[Y0:Y1,X0:X1]))
        gy,gx=np.mgrid[0:gh*ss,0:gw*ss].astype('f8');c=np.stack([(gx+.5)/ss+X0-x0,(gy+.5)/ss+Y0-y0],-1);o=(back(c)+lo)/(SIZE*scale[k])*N4-.5;s=np.concatenate([cv2.remap(paint,o[a:a+400,:,0].astype('f4'),o[a:a+400,:,1].astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for a in range(0,gh*ss,400)]);s=cv2.resize(s.astype('f4'),(gw,gh),interpolation=cv2.INTER_AREA)
        R=img[Y0:Y1,X0:X1];R[mine]=s[mine];done[Y0:Y1,X0:X1][mine]=1;near[Y0:Y1,X0:X1][mine]=d[mine]
    return new,np.clip(np.round(img),0,255).astype('u1'),done
def write(path,to,uv,png):
    b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=bytearray(b[28+n:]);p=next(p for p in g['meshes'][0]['primitives'] if 'head' in g['materials'][p['material']]['name']);a=g['accessors'][p['attributes']['TEXCOORD_0']];v=g['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);d=uv.astype('<f4').tobytes();assert len(d)==a['count']*8;B[o:o+len(d)]=d
    if 'min' in a:a['min']=[float(x) for x in uv.min(0)];a['max']=[float(x) for x in uv.max(0)]
    i=g['textures'][g['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];B+=b'\0'*(-len(B)%4);g['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=len(png)));g['images'][i]=dict(mimeType='image/png',bufferView=len(g['bufferViews'])-1);B+=png+b'\0'*(-len(png)%4);g['buffers'][0]['byteLength']=len(B);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(to,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+bytes(B))
def main(src,paint4,to,face=1.6):
    t0=time.time();m=Model(src);big=cv2.imread(paint4);small=cv2.resize(big,(m.head['T'].shape[1],m.head['T'].shape[0]),interpolation=cv2.INTER_AREA);d=np.abs(small.astype(int)-m.head['T']).max(2)
    if np.percentile(d,99.5)>6:print('finer.py: the 4096 picture is another one than the model wears (99.5%% of points within %d): left as it is'%np.percentile(d,99.5));open(to,'wb').write(open(src,'rb').read());return False
    U,F=m.head['U'],m.head['F']
    while True:
        lab,ids,s,info=plan(m,face=face);where,full=pack(U,F,lab,ids,s,info['sk']>.35)
        if where:break
        print('no room at',round(face,2),'island',full,'after',round(time.time()-t0),'s',flush=True);face-=.05
        if face<1.1:open(to,'wb').write(open(src,'rb').read());return False
    uv,img,done=lay(U,F,lab,ids,s,where,big);ok,png=cv2.imencode('.png',img);write(src,to,uv,png.tobytes());sk=info['sk']>.35
    print('finer.py: face',(sk&info['front']&(s>1.3)).sum(),'islands at',round(face,2),'of what they had; never seen',(s[ids]<.6).sum(),'of',len(ids),'; grid full to',full.round(3),'; seconds',round(time.time()-t0));return True
if __name__=='__main__':main(*sys.argv[1:4])
