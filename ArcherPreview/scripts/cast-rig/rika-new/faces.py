# faces.py [names,] [look.jpg] : the new Rika's expressions out of her OWN painted face, the way Elena's are made (../head2/express.py: lids, brows and mouth line are moved, the iris stays); a mouth that opens is
# drawn the way the villagers' are (../castfaces/softmouth.py, user 2026-12-28 "입모양은 d안으로 가자"): every colour out of the skin round her mouth. Nothing of her face at rest is touched.
# make(name) -> 1024 picture of the face in that expression (bgr, float). sheet.py packs them.
import os,sys,types
import numpy as np,cv2
HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[HERE,os.path.join(HERE,'../castfaces'),os.path.join(HERE,'../head2')]
from look import Model,finer_paint
import face as V
_f=types.ModuleType('faceview');_f.H='';_f.view=lambda who,labels=(0,):OWN;sys.modules['faceview']=_f
import express as X
N=V.N;G=V.G;S=X.S;Y,XX=X.Y,X.X;xs=X.xs;curve=X.curve
MODEL=Model();FINE4=finer_paint(MODEL,os.environ.get('PAINT','/home/claude/rika-new/head-4k-neck.png'));_own=V.own(MODEL);OWN=(_own[0],_own[1]);SKIN=_own[2];BASE=OWN[0].astype('f4')
# Read off her face (points of the 1024 picture, 5.39 a millimetre). eyes: ends of the opening; the under edge of the upper lashes; the outer edge of the lower line; low edge of the brow over it. out: -1 where the outer corner is at the left.
K=dict(eyes=[
  dict(out=-1,x=(200,411),top=[(155,404),(160,400),(170,391),(180,385),(190,380),(200,374),(210,370),(220,366),(230,362),(240,361),(280,361),(286,365),(300,368),(320,370),(340,371),(350,376),(360,381),(370,386),(380,393),(390,403),(400,415),(410,428),(415,436)],
   up=[(200,407),(210,404),(220,399),(230,394),(240,390),(250,387),(262,385),(280,387),(300,389),(320,392),(330,396),(340,401),(350,405),(360,408),(370,410),(380,416),(390,423),(400,429),(411,435)],lo=[(200,409),(206,424),(213,436),(221,447),(231,456),(241,462),(260,469),(280,475),(300,479),(320,481),(340,480),(360,479),(376,475),(389,467),(397,456),(402,446),(411,435)],
   fold=[(225,350),(260,349),(290,349),(310,351),(330,353),(350,355),(365,355),(380,365),(390,373),(400,382),(415,398)],brow=[(200,282),(240,283),(280,285),(320,291),(360,300),(395,306),(415,310)]),
  dict(out=1,x=(604,821),top=[(603,436),(610,428),(620,415),(630,402),(640,392),(650,386),(660,380),(670,375),(680,372),(690,369),(700,368),(720,367),(740,364),(760,362),(780,362),(790,363),(800,365),(810,368),(820,372),(830,376),(840,381),(850,387),(860,395),(868,402)],
   up=[(604,435),(612,430),(620,425),(630,418),(640,412),(650,408),(660,404),(670,399),(680,395),(690,392),(700,389),(720,386),(740,385),(756,384),(770,386),(780,388),(790,393),(800,399),(811,404),(821,409)],lo=[(604,436),(614,446),(621,455),(629,464),(641,473),(660,479),(680,480),(700,481),(720,481),(740,477),(760,472),(780,465),(791,457),(801,446),(811,431),(817,419),(821,409)],
   fold=[(605,394),(612,387),(620,379),(630,371),(640,363),(650,358),(660,356),(680,353),(700,351),(720,350),(740,348),(760,347),(780,349),(800,350),(820,353),(840,358)],brow=[(585,318),(600,312),(640,303),(680,295),(720,287),(760,282),(800,282),(840,284)])],
 iris=[(314,430,58),(706,430,58)],tip=[(154,404),(869,403)],brows=[[(205,274),(240,272),(280,273),(320,279),(360,288),(400,298),(418,306)],[(583,314),(600,306),(620,296),(660,284),(700,277),(740,272),(780,271),(808,275),(840,282)]],thick=15,
 mouth=(511,719,86),nose=(505,625),sag=32,line=6,tufts=[[(184,364),(194,365),(203,375),(192,382),(184,374)],[(217,351),(227,351),(238,362),(228,366),(217,362)],[(790,353),(807,353),(807,367),(790,366)],[(810,359),(834,359),(834,369),(816,373)]],
 # locks stand close before the skin here: nothing is laid on them
 hair=[[(1023,0),(780,0),(787,235),(796,262),(805,300),(815,330),(836,364),(866,390),(888,420),(880,560),(1023,700)],[(0,0),(118,0),(122,330),(140,470),(150,560),(0,640)]],smile=(.1,.3))
X.FACE['r']=K;X.OWN['r']=OWN
def shut_source():
    # for eyes that close: the little hairs that stand up from the ends of the lashes would come down as crumbs. Skin in their place, out of the skin round about alone (no lash in the mixture)
    m=np.zeros((N,N),'u1');[cv2.fillPoly(m,[np.array(q)],1) for q in K['tufts']];im=OWN[0].astype('f4');lum=im@np.array([.114,.587,.299],'f4')
    for e in K['eyes']:m[(Y>curve(e['top'])[None]-1.5)&(XX>e['x'][0]-60)&(XX<e['x'][1]+60)]=0
    ws=cv2.erode(((lum>176)&(m==0)).astype('u1'),np.ones((3,3))).astype('f4')[...,None];f=G(im*ws,6)/np.maximum(G(ws,6),1e-4)[...,None];w=np.minimum(1,G(m,1.)*1.6)[...,None]*(Y<np.minimum(curve(K['eyes'][0]['top']),curve(K['eyes'][1]['top']))[None]+.5)[...,None];return im*(1-w)+f*w
SHUT=shut_source()
def lids(im,up=0,lo=0,tilt=0,gaze=(0,0)):
    # express.py lids(), with one thing of her own: between the fold over the lashes and her straight, near brow there is little room; the brow does not come along
    out=im.copy();T0,T1=230,560
    for e,(ix,iy,ir) in zip(K['eyes'],K['iris']):
        x0,x1=e['x'];u,l,bw,tp,fd=(curve(e[q]) for q in('up','lo','brow','top','fold'));m=(xs-x0)/(x1-x0);side=(m-.5)*2*e['out'];mc=np.clip(m,0,1);c=e['up'][0][1]*(1-mc)+e['up'][-1][1]*mc+K['sag']*(4*mc*(1-mc))**.85;env=np.where((m>0)&(m<1),1,0).astype('f4');k=np.clip(up*(1+tilt*side),-.3,1)
        du=G((np.maximum(c-u,0)*k*env)[None],5)[0];dl=G((np.maximum(l-c,0)*lo*env)[None],5)[0];dc=G((np.maximum(c-u,0)*k*env)[None],22)[0]*.42;of=S(.62,1.05,side);dc=dc*(1-of)+du*of;ln=K['line']
        for x in range(max(0,x0-75),min(N,x1+75)):
            t=np.arange(T0,T1,dtype='f4');a,b,q=du[x],dl[x],dc[x];uy,ly=u[x],l[x]
            if abs(a)<.05 and abs(b)<.05 and abs(q)<.05 and not any(gaze):continue
            # where each row above comes from: the brow stays, the fold comes less than half the way, the band of the lashes goes whole
            f1=max(bw[x]+10,fd[x]-7);f2=max(f1+2,fd[x]+5);fu=t+np.interp(t,[bw[x]+4,f1,f2,max(f2+1,min(tp[x],uy-14)-2),uy+400],[0,q*.96,q,a,a]);fl=t-b*np.where(t<ly+3,1,1-S(ly+3,ly+70,t));cut=uy+a;low=ly-ln-b
            if up>=1 and lo>=1 and x0<=x<=x1:b=max(b,ly-ln+2.5-cut);low=cut;fu=fu+1.5*np.clip((t-tp[x])/6,0,1);fl=t-b*np.where(t<ly+3,1,1-S(ly+3,ly+70,t))
            if low<cut:low=cut
            src=t.copy();U=t<=cut;src[U]=np.interp(t[U],fu,t);L=(t>=low)&~U;src[L]=np.interp(t[L],fl,t);M=~U&~L
            if a<0 or b<0:src[M]=np.interp(t[M],[cut,uy+24,max(uy+25,ly-ln-20),max(uy+26,low)],[uy+1,uy+24,max(uy+25,ly-ln-20),max(uy+26,ly-ln)])
            sx=np.full(len(t),x,'f4');sy=src
            if any(gaze):w=np.exp(-((x-gaze[0]-ix)/(ir*1.12))**4);sx=np.where(M,x-gaze[0]*w,x);sy=np.where(M,np.clip(src-gaze[1],uy+1,ly-ln),src)
            v=cv2.remap(im,sx[None].astype('f4'),sy[None].astype('f4'),cv2.INTER_LINEAR)[0]
            if a>.5 and M.any():
                for edge in(cut,low):
                    i=int(edge)-T0
                    if 1<i<len(t)-2:v[i]=(v[i-1]+v[i+1])/2
            out[T0:T1,x]=v
    return out
def tail(im):
    # The outer end of a shut eye. Open, her lashes come over the eye as an arch and down to their tip; shut, they hang from it, and the arch's outer end (part of the model, it cannot come along) stood up behind the
    # line as a hump, with the lower lid's corner under it. One line instead that runs on as it comes and grows thin towards the tip; skin where the rest was. TAIL: where that is (sheet.py).
    out=im.copy();ink=OWN[0].astype('f4')@np.array([.114,.587,.299],'f4')<=182
    for e,(tx,ty) in zip(K['eyes'],K['tip']):
        o=e['out'];x0,x1=e['x'];xi=(x0 if o<0 else x1)-40*o;L=abs(tx-xi);m=(xs-x0)/(x1-x0);mc=np.clip(m,0,1);c=e['up'][0][1]*(1-mc)+e['up'][-1][1]*mc+K['sag']*(4*mc*(1-mc))**.85;u,tp,lo=curve(e['up']),curve(e['top']),curve(e['lo'])
        high=tp+G((np.maximum(c-u,0)*((m>0)&(m<1)))[None],5)[0];s=(XX-xi)*o/L;t=np.clip(s,-.1,1);h=(1+2*t)*(1-t)**2;k=t*(1-t)**2;n=t*t*(3-2*t);way=lambda q:(q[xi+3]-q[xi-9] if o>0 else q[xi-3]-q[xi+9])/12*L
        a=h*high[xi]+k*way(high)+n*(ty-1.5);b=h*c[xi]+k*way(c)+n*(ty+1.5)
        R=G(np.clip(np.minimum(np.minimum(s*L/np.where(Y>b+3,5,1),(1.10-s)*L),np.minimum(Y-(high[None]-7),(np.maximum(lo,c)[None]+29-Y)/3))/3,0,1),.8)
        good=cv2.erode((~ink&(np.abs(XX-tx)<170)&(np.abs(Y-ty)<100)&~((Y>u[None]-3)&(Y<lo[None]+3)&((XX-(x0 if o<0 else x1))*o<2))).astype('u1'),np.ones((5,5))).astype('f4')[...,None];f=None
        for g in(60,24,9):w=G(good,g)[...,None];q=G(OWN[0].astype('f4')*good,g)/np.maximum(w,1e-5);f=q if f is None else np.where(w>.03,q,f)
        dark=im[int(c[xi])-14:int(c[xi])-6,xi-6:xi+7].reshape(-1,3).mean(0);w=np.clip(np.minimum(Y-a,b-Y)+.5,0,1)*np.clip((s*L+7)/3,0,1)*(s<=1);w=G(w,.6)[...,None];out=out*(1-R[...,None])+f*R[...,None];out=out*(1-w)+dark*w;TAIL[:]=np.maximum(TAIL,R)
    return out
TAIL=np.zeros((N,N),'f4')
def brows(im,inner=0,outer=0,shift=0):
    # rows that the inner / outer end goes up. All of the brow goes, and the skin a finger's breadth round it a little; never the fold and the lashes under it, never the hair beside it
    my=Y.copy()
    for line,e in zip(K['brows'],K['eyes']):
        a,b=line[0][0],line[-1][0];mid=curve(line)[None];s=np.clip(((XX-a)/(b-a)-.5)*2*e['out'],-1.15,1.15);off=Y-mid;w=np.exp(-(np.maximum(0,np.maximum(a-XX,XX-b))/22)**2)*np.exp(-(np.maximum(0,np.abs(off)-K['thick'])/np.where(off>0,15,17))**2);d=(shift+inner*S(.3,-1,s)+outer*S(-.3,1,s))*w
        fold=curve(e['fold'])[None]-5;d=d*np.clip((fold-Y)/10,0,1);my=my+d
    h=np.zeros((N,N),'f4');[cv2.fillPoly(h,[np.array(q)],1.) for q in K['hair']];h=G(h,5);return X.warp(im,XX,Y+(my-Y)*(1-np.clip(h*1.6,0,1)))
def mouth(im,corner=0,mid=0,wide=1,dy=0):   # corner: rows the ends go up; mid: rows the middle goes down
    xm,ym,hw=K['mouth'];s=(XX-xm)/hw;a=np.abs(s)/wide;v=np.exp(-(np.maximum(0,np.abs(Y-ym)-15)/20)**2);c=np.where(a<1.12,a**2.2,1.12**2.2)*np.exp(-(np.maximum(0,a-1.12)/.28)**2);d=(corner*c-(mid+dy)*np.exp(-(a/.75)**4))*v;sx=np.exp(-(np.maximum(0,a*hw-hw*1.1)/30)**2)*v;return X.warp(im,xm+(XX-xm)*(1+(1/wide-1)*sx),Y+d)
def bare(im):
    # the skin with no mouth on it
    xm,ym,hw=K['mouth'];m=((np.abs(XX-xm)<hw+16)&(np.abs(Y-ym)<13)).astype('f4');ws=(1-m)*((np.abs(XX-xm)<hw+70)&(np.abs(Y-ym)<55));f=G(im*ws[...,None],12)/np.maximum(G(ws.astype('f4'),12),1e-4)[...,None];w=G(m,3.2)[...,None];return im*(1-w)+f*w
import softmouth as M
# in pain she sets her teeth: drawn back, the corners down (the villagers have no such mouth; drawn by the same hand)
M.SHAPES['pain']=dict(width=.68,tall=.20,most=.045,over=.60,corner=-.10,round=.15,teeth=1)
MM=1/(V.KX/1000);BOX=(-31.,31.,1393.,1430.);WIDE=120.   # millimetres: what is painted anew for a mouth; from cheek to cheek
def spoken(im,name):
    # A E O e o, S s with a smile, surprised: softmouth.py on the skin of this face
    x0,x1,y0,y1=BOX;xm,ym,hw=K['mouth'];mm=lambda px,py:((px-N/2)*MM,V.MID[1]*1000+(N/2-py)*MM);mx,my=mm(xm,ym);b=bare(im);DR=M.DR;w,h=round((x1-x0)*DR.K),round((y1-y0)*DR.K);u=(x0+(np.arange(w)+.5)/DR.K)/MM+N/2;v=N/2-(y1-(np.arange(h)+.5)/DR.K-V.MID[1]*1000)/MM;gx,gy=np.meshgrid(u.astype('f4')-.5,v.astype('f4')-.5);ground=cv2.remap(b,gx,gy,cv2.INTER_CUBIC)
    ring=b[int(ym)+18:int(ym)+34,int(xm-hw):int(xm+hw)].reshape(-1,3);skin=np.median(ring,0);p=M.paint(ground,BOX,(mx,my,hw*MM),skin,name,WIDE);H_,W_=p.shape[:2]
    # back into the picture
    qx=((XX+.5-N/2)*MM-x0)*W_/(x1-x0)-.5;qy=(y1-(V.MID[1]*1000+(N/2-Y-.5)*MM))*H_/(y1-y0)-.5;inside=np.clip(np.minimum(np.minimum(qx,W_-1-qx),np.minimum(qy,H_-1-qy))/(1.5*DR.K),0,1);r=cv2.remap(cv2.GaussianBlur(p.astype('f4'),(0,0),max(.01,.35*W_/(x1-x0)*MM)),qx.astype('f4'),qy.astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);a=inside[...,None];return b*(1-a)+r*a
def dusk(im,k):
    o=im
    for e in K['eyes']:l=curve(e['lo'])[None];x0,x1=e['x'];m=(XX-x0)/(x1-x0);w=np.exp(-((Y-l-9)/8)**2)*np.where((m>0)&(m<1),np.clip(4*m*(1-m),0,1),0)*(Y>l)*k;o=o*(1-w[...,None]*np.array((.10,.15,.10),'f4'))
    return o
# What moves, and how far (rows of the picture; up, lo: 0..1 of the way the lids go to where they meet). She is grown and used to keeping her face: less than Elena's all through.
P={'smile':dict(up=.04,lo=.18,corner=9,mid=3,wide=1.05,shift=3),'warm':dict(up=.13,lo=.42,corner=13,mid=5,wide=1.11,shift=6),
 'sad':dict(up=.28,tilt=.6,gaze=(0,5),inner=27,outer=-5,corner=-9,mid=-3,wide=.90),'worried':dict(up=.05,tilt=1.,inner=30,outer=-4,shift=2,corner=-6,mid=-2,wide=.80),
 'angry':dict(up=.22,lo=.15,tilt=-.8,inner=-20,outer=6,shift=-1,corner=-8,mid=-3,wide=.86),'pain':dict(up=1,lo=1,inner=-24,outer=0,shift=-5,say='pain'),
 'surprised':dict(up=-.16,lo=-.08,shift=12,say='surprised'),'tired':dict(up=.42,tilt=.2,gaze=(0,5),shift=-2,inner=4,dusk=.8),
 'raise':dict(shift=9,up=-.03),'left':dict(gaze=(15,0)),'right':dict(gaze=(-15,0)),
 'closed':dict(up=1,lo=1),'half':dict(up=.6,lo=.12),'low':dict(up=.33,lo=.04,gaze=(0,5)),
 **{v:dict(say=v) for v in('A','E','O','e','o','S','s')}}
EYES=('up','lo','tilt','gaze','inner','outer','shift','dusk');MOUTH=('corner','mid','wide','say')
def make(name,part=None):
    q={k:v for k,v in P[name].items() if not part or k in part};o=SHUT if q.get('up',0)>.3 else BASE
    if any(q.get(k) for k in('inner','outer','shift')):o=brows(o,q.get('inner',0),q.get('outer',0),q.get('shift',0))
    if any(k in q for k in('up','lo','gaze')):o=lids(o,q.get('up',0),q.get('lo',0),q.get('tilt',0),q.get('gaze',(0,0)))
    if q.get('up',0)>=1:o=tail(o)
    if 'say' in q:o=spoken(o,q['say'])
    elif any(k in q for k in('corner','mid','wide')):o=mouth(o,q.get('corner',0),q.get('mid',0),q.get('wide',1))
    if q.get('dusk'):o=dusk(o,q['dusk'])
    return np.clip(o,0,255)
if __name__=='__main__':
    names=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else list(P);to=sys.argv[2] if len(sys.argv)>2 else '/tmp/rika-faces.jpg';im,z,_,_=V.seen(MODEL);hair=(z>np.nan_to_num(OWN[1],nan=-9)+.0008)|~np.isfinite(OWN[1])
    if '--bare' in sys.argv:hair[:]=False
    def over(o):r=np.ascontiguousarray(o).astype('u1').copy();r[hair]=im[hair];return np.ascontiguousarray(r[170:850,90:930])
    r=[over(BASE)]+[over(make(n)) for n in names];c=5
    for q,n in zip(r,['rest']+names):cv2.putText(q,n,(8,30),0,1,(40,40,160),2)
    r+=[np.full_like(r[0],240)]*(-len(r)%c);f=float(os.environ.get('F','.5'));cv2.imwrite(to,cv2.resize(np.vstack([np.hstack(r[i:i+c]) for i in range(0,len(r),c)]),None,fx=f,fy=f,interpolation=cv2.INTER_AREA),[1,93])
