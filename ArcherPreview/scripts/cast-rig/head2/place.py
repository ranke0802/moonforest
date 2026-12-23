# place.py : the new head in the space of the body: scale and place from the art's own cameras (work/head/*-views.pkl), front and left profile.
import sys,os,json,pickle,numpy as np,cv2;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import agree;from hview import load,draw
H=agree.H;CROP={'e':{'front':(288,60,680,680),'left45':(1828,60,680,680),'left':(3260,60,720,720)},'j':{'front':(460,80,640,780),'left45':(2080,80,700,780),'left':(3680,60,720,780)}}
def cams(who):
    # picture (1024) <-> body: x = (u-u0)/k, y=(v0-v)/k
    if os.path.exists(f'{H}/reg/{who}-cams.json'):return json.load(open(f'{H}/reg/{who}-cams.json'))
    V=pickle.load(open(f'/home/claude/work/head/{who}-views.pkl','rb'));o={}
    off={v:float(0) for v in CROP[who]};sheet={'e':{0:0,1:0,2:0}}
    for n,v in zip(('front','left45','left'),V):
        x,y,w,h=CROP[who][n];f=979.2/max(w,h);im=v['im']  # that view's own cut of the sheet
        q=cv2.imread(f"{H}/in/q-{who}{dict(front='f',left45='45',left='l')[n]}.png");s=cv2.resize(im.clip(0,255).astype('u1')[:1400],None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA);t=cv2.resize(q[150:850,200:800],None,fx=.25/f,fy=.25/f,interpolation=cv2.INTER_AREA);r=cv2.matchTemplate(s,t,cv2.TM_CCOEFF_NORMED);_,m,_,l=cv2.minMaxLoc(r)
        # q pixel (200,150) lies at l*4 in the 4x cut; the cut's px/4 = camera px
        k=v['s']*4*f;u0=200+(float(v['cx'])*4-l[0]*4)*f;v0=150+(float(v['cy'])*4-l[1]*4)*f;o[n]=dict(k=k,u0=u0,v0=v0,match=float(m))
    json.dump(o,open(f'{H}/reg/{who}-cams.json','w'));return o
if __name__=='__main__':
    for w in sys.argv[1:]:
        C=cams(w);print(w,C)
        import subprocess;sys.path.insert(0,'/home/claude/wt/heads/ArcherPreview/scripts/cast-rig');from facelayer import load as L
        M=L('/home/claude/work/head/'+dict(e='e68v8',j='j45')[w]+'.glb');u=dict(e=1,j=100)[w];A=dict(P=(M['P']*u).astype('f4'),uv=M['U'].astype('f4'),i=M['F'].astype('i4'),T=M['tex']);o=[]
        for n,y in(('front',0),('left',-90)):
            c=C[n];S=1024/c['k'];q=cv2.imread(f"{H}/in/q-{w}{dict(front='f',left='l')[n]}.png");R=draw(A,y,0,1024,box=((512-c['u0'])/c['k'],(c['v0']-512)/c['k'],S),ss=1,bg=255)[0];o+=[q,R,cv2.addWeighted(q,.5,R,.5,0)]
        cv2.imwrite(f'/tmp/heads/pl-{w}.jpg',cv2.resize(np.hstack(o),None,fx=.33,fy=.33,interpolation=cv2.INTER_AREA),[1,88])
