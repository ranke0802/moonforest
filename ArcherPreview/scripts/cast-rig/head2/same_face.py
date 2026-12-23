# same_face.py e|j : the face that ships beside the locked one: how far any corner of the face has moved, and how much the paint differs, seen from five sides
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from rcam import *;from scipy.spatial import cKDTree;G='/home/claude/wt/out-heads'
for w in sys.argv[1:]:
    g,s,t,bx={'e':('e-final-shape',.31557,(-.0094,1.3246,.0091),(1.41,1.535,.06)),'j':('j-2',.31755,(-.0071,1.3812,.0283),(1.44,1.60,.065))}[w];M=load(f'{G}/gen/{g}.glb');M['T']=cv2.imread(f'{G}/gen/{w}-final-texture.png');D=np.load(f'{G}/plain/{w}-head.npz');t=np.array(t);P=(D['P']-t)/s;Q=dict(P=P.astype('f4'),i=np.ascontiguousarray(D['F'][D['L']<3],'i4'),uv=D['U'].astype('f4'),T=cv2.imread(f'{G}/plain/{w}-tex.png'))
    b=M['P']*s+t;f=(b[:,1]>bx[0])&(b[:,1]<bx[1])&(np.abs(b[:,0])<bx[2])&(b[:,2]>.03);d=cKDTree(P*s).query(M['P'][f]*s)[0]*1e3;print(w,'corners of the face',f.sum(),'largest distance mm',d.max().round(5))
    for y in(0,45,-45,90,-90):
        cr=(.5-.19*np.sin(np.radians(y)),.55,.22);a,c=[rshot(m,y,M,px=700,crop=cr).astype(int) for m in(M,Q)];e=np.abs(a-c).max(2);print('  yaw',y,'mean difference of 255:',e.mean().round(2),' share of pixels off by more than 12: %.2f %%'%(100*(e>12).mean()))
