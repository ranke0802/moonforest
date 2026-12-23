import sys;sys.path.insert(0,'/home/claude/wt/scene/ArcherPreview/scripts/cast-rig/faces')
from fl import *
class Head:
    def __init__(s,f='/home/claude/faces/ghead.glb'):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=bytearray(b[28+n:]);p=s.j['meshes'][0]['primitives'][0];A=p['attributes'];a=lambda i:Glb.acc(s,i)
        s.P=a(A['POSITION']).astype('f4').copy();s.N=a(A['NORMAL']).astype('f4').copy();s.U=a(A['TEXCOORD_0']).astype('f4').copy();s.F=a(p['indices']).reshape(-1,3).astype('i4');im=s.j['images'][0];v=s.j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);s.tex=cv2.imdecode(np.frombuffer(bytes(s.b[o:o+v['byteLength']]),'u1'),1)
def grid(im,cx,cy,span,step=.05):
    S=im.shape[0]
    for k in range(-40,41):
        v=k*step;x=int((v-cx)/span*S+S/2);y=int((cy-v-.5)/span*S+S/2)
        if 0<=x<S:im[:,x]=im[:,x]*.75+np.array([255,60,0])*.25;cv2.putText(im,'%.2f'%v,(x+2,10),0,.35,(200,0,0),1)
        if 0<=y<S:im[y]=im[y]*.75+np.array([255,60,0])*.25;cv2.putText(im,'%.2f'%(v+.5),(2,y-2),0,.35,(200,0,0),1)
    return im
if __name__=='__main__':
    H=Head();print(H.tex.shape);r=[view(H,y,1.06,.5,900,shade=.12,ink=False) for y in(0,40,-40,-90)];r[0]=grid(r[0],0,.5,1.06);r[3]=grid(r[3],0,.5,1.06)
    cv2.imwrite('/home/claude/jeff/gh.jpg',np.concatenate([row(r[:2]),row(r[2:])]),[1,88])
