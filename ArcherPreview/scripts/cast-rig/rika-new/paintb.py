# paintb.py IN.glb OUT.glb [PAINT-4096.png OUT.png] : her face once more by hand, over the paint she has (author 2026-12-30: "캐릭터 매력이 좀 떨어진다"; main's list 17:02): a white light in the pupil and a small one low, a deeper blue
# under the lash; a warm rose on the cheeks; lower lip and the corners of the mouth; lashes and brows darker, with clean points; and the beauty mark (mole.py). No form is changed, nothing but the head's picture.
# Everything is drawn as the face is seen straight from the front (points of face.py's 1024 picture) and laid on the points of the picture that are seen there: what draws her moods out of that picture has it by itself.
import sys,os
import numpy as np,cv2
import face as V,mole
from look import Model,cam,draw,L,ptr
N,KX=V.N,V.KX;Q=3   # drawn three times as fine
G=lambda a,s:cv2.GaussianBlur(np.asarray(a,'f4'),(0,0),s)
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(v,'f4')-a)/(b-a),0,1))
BOX=(120,236,904,800);W,H=(BOX[2]-BOX[0])*Q,(BOX[3]-BOX[1])*Q
gx=BOX[0]+(np.arange(W,dtype='f4')+.5)/Q-.5;gy=BOX[1]+(np.arange(H,dtype='f4')+.5)/Q-.5
bgr=lambda r,g,b:np.array([b,g,r],'f4')
def smooth(p,n=160):
    # a soft way through points
    p=np.array(p,'f4');d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1))];t=np.linspace(0,d[-1],n);m=np.gradient(p,d,axis=0);i=np.clip(np.searchsorted(d,t,'right')-1,0,len(p)-2);h=(d[i+1]-d[i])[:,None];u=((t-d[i])/(d[i+1]-d[i]))[:,None]
    return (2*u**3-3*u**2+1)*p[i]+(u**3-2*u**2+u)*h*m[i]+(3*u**2-2*u**3)*p[i+1]+(u**3-u**2)*h*m[i+1]
def poly(pts,soft=.35):
    m=np.zeros((H,W),'f4');q=(np.asarray(pts,'f4')+.5-[BOX[0],BOX[1]])*Q;x0,y0=np.maximum(np.floor(q.min(0)).astype(int)-16,0);x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+16,[W,H]);s=np.zeros((y1-y0,x1-x0),'u1');cv2.fillPoly(s,[np.round((q-[x0,y0])*16).astype('i4')],255,cv2.LINE_AA,4);m[y0:y1,x0:x1]=G(s/255.,soft*Q);return m
def stroke(p,soft=.3):
    # points (x, y, width)
    p=smooth(p);d=np.gradient(p[:,:2],axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;n=np.stack([-d[:,1],d[:,0]],1)*p[:,2:]/2;return poly(np.concatenate([p[:,:2]+n,(p[:,:2]-n)[::-1]]),soft)
def oval(cx,cy,rx,ry,turn=0,soft=.35):t=np.linspace(0,2*np.pi,90)[:-1];a=np.radians(turn);x,y=np.cos(t)*rx,np.sin(t)*ry;return poly(np.stack([cx+x*np.cos(a)-y*np.sin(a),cy+x*np.sin(a)+y*np.cos(a)],1),soft)
def lay(im,m,c,k=1.):w=(m*k)[...,None];return im*(1-w)+np.asarray(c,'f4')*w
def times(im,m,f):return im*(1-m[...,None]*(1-np.array(f,'f4')))
# ----- what is there: her own face as fine as it is drawn
def seen(m):
    h=m.head;_,top,skin=V.own(m);P,F=h['P'],h['F'];n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;mid=np.array([(BOX[0]+BOX[2])/2-N/2,N/2-(BOX[1]+BOX[3])/2,0])/KX+V.MID;most=cv2.resize(np.where(np.isfinite(top),top,-9)[BOX[1]:BOX[3],BOX[0]:BOX[2]].astype('f4'),(W,H),interpolation=cv2.INTER_NEAREST)+.0009
    im,z,_,_=draw(h,cam(),mid,W/Q/KX,W,H,keep=n[:,2]>-.02,most=cv2.dilate(most,np.ones((5,5))));im=im.astype('f4');hole=~np.isfinite(z);im[hole]=cv2.resize(V_OWN[0][BOX[1]:BOX[3],BOX[0]:BOX[2]],(W,H),interpolation=cv2.INTER_CUBIC)[hole];return im,top
V_OWN=[None]
def fill(im,m,near):
    # clean skin where m is: out of the skin round about it alone
    lum=im@np.array([.114,.587,.299],'f4');ok=((lum>196)&(im[...,2]>im[...,0]+14)&(m<.02)).astype('u1');ok=cv2.erode(ok,np.ones((9,9))).astype('f4');z=8;s=(W//z,H//z);a=cv2.resize(im*ok[...,None],s,interpolation=cv2.INTER_AREA);w=cv2.resize(ok,s,interpolation=cv2.INTER_AREA);f=None
    for g in(40,14,5):k=G(w,g*Q/z);q=G(a,g*Q/z)/np.maximum(k,1e-5)[...,None];f=q if f is None else np.where((k>.04)[...,None],q,f);f=G(f,near)
    return im*(1-m[...,None])+cv2.resize(f,(W,H),interpolation=cv2.INTER_CUBIC)*m[...,None]
# Her two eyes as they are painted (faces.py K): iris, the under and the upper edge of the upper lashes, tip. o: -1 her right eye (left in the picture)
EYES=[dict(o=-1,iris=(314.5,428),r=56.5,deep=50.,light=(315,416),
  lash_up=[(154,404),(163,396),(173,388),(184,381),(197,374.5),(212,368.5),(228,364),(246,361),(266,360),(287,361.5),(308,364.5),(328,369),(346,375.5),(361,383),(374,392),(387,404),(399,418),(411,434)],
  lash_low=[(411,434),(400,427.5),(389,421),(377,414.5),(364,408.5),(350,403),(334,397),(317,392),(300,388.5),(283,386.5),(268,386),(252,388),(238,391.5),(225,396.5),(213,402.5),(204,408),(196,411.5),(184,411),(170,408)],
  corner=[(184,408),(193,421),(203,434.5),(214,446.5),(226,455.5),(231,457),(222,446),(213.5,433),(207,420),(203,407)],
  under=[(228,456,3.4),(246,462.5,3.6),(264,468.5,3.4),(283,474.5,2.8),(302,477.8,2.4),(320,479,2.2),(338,477.5,1.6)],
  crumbs=[[(180,352),(262,352),(252,362),(226,366),(206,371),(190,378),(182,366)],[(166,410),(196,414),(208,434),(232,462),(262,474),(300,484),(300,494),(236,480),(196,446)],[(284,358),(336,358),(334,367),(284,361)]]),
 dict(o=1,iris=(706,428),r=56.5,deep=50.,light=(704,416),
  lash_up=[(603,436),(612,424.5),(622,411.5),(634,399.5),(647,389.5),(662,381),(680,374),(700,369),(722,366),(744,363.2),(764,362),(784,362.6),(802,365.4),(818,370),(832,375.5),(844,382),(855,390),(864,398),(870,403.5)],
  lash_low=[(870,403.5),(858,408),(846,410.5),(835,411),(826,408.5),(817,403.5),(806,398),(794,392.6),(780,388.6),(764,386.2),(747,386),(728,387),(708,389.4),(688,393.6),(670,399.4),(652,407.2),(635,417),(619,427.5),(603,436)],
  corner=[(839,408),(832,421),(822,435),(810,447.5),(797,457),(791,460),(797,449),(805,436.5),(812.5,422),(817.5,404)],
  under=[(793,458,3.4),(778,465,3.6),(762,470,3.2),(744,474.5,2.8),(724,478,2.4),(704,479,2.2),(684,477.5,1.6)],
  crumbs=[[(776,352),(850,352),(864,372),(872,392),(858,386),(842,374),(824,366),(806,362),(786,358.5)],[(860,410),(836,416),(822,440),(800,462),(770,478),(730,484),(730,494),(800,480),(846,446),(872,418)],[(636,362),(700,358),(700,366),(660,378),(634,394)]])]
# brows: middle line with its width: a soft inner end, widest in the first third, a long fine tail (it ends in the hair). Her own line and slant.
BROWS=[[(420,302.,5.),(409,298.9,11.),(395,294.6,15.4),(372,288.6,17.6),(345,283.4,17.4),(315,278.8,16.),(285,275.2,13.8),(255,273.,10.8),(228,272.4,7.),(201,273.4,1.8)],[(586,312.,5.),(597,306.6,11.),(612,300.4,15.2),(633,293,17.6),(660,286.4,17.8),(692,280.6,16.8),(725,276.2,15.),(758,273.6,12.6),(790,273.2,9.8),(822,276.,6.),(846,281,1.8)]]
MOUTH=[(425,715.2,1.6),(434,716.4,3.),(450,718.2,3.4),(471,719.5,3.2),(492,720.1,3.4),(503,719.4,3.8),(511.5,720.6,4.),(520,719.4,3.8),(531,720.1,3.4),(552,719.5,3.2),(573,718.2,3.4),(589,716.4,3.),(598,715.2,1.6)]
LASH=bgr(62,38,33);BROW=bgr(84,60,54);LINE=bgr(196,116,100);DEEP=bgr(150,78,68)
def paint(im,own_hair,only=None):
    o=im.copy();X,Y=np.meshgrid(gx,gy);do=lambda k:only is None or k in only
    # --- cheeks: a warm rose under the outer corners, a breath of peach over the middle of the face; both fade before jaw, ears and hair line
    if do('cheeks'):
        rose=np.zeros((H,W),'f4')
        for cx,s in((244,-1),(778,1)):rose=np.maximum(rose,np.exp(-(((X-cx)-(Y-528)*-s*.30)/98)**2-((Y-528)/50)**2)*(1-S(318,366,np.abs(X-511))))
        lum=o@np.array([.114,.587,.299],'f4');skin_=S(186,204,G(lum,1.5));rose=rose*skin_;peach=np.exp(-((X-511)/250)**2-((Y-600)/190)**2)*skin_;o=times(o,peach,(.968,.990,1.));o=times(o,rose,(.962,.956,.9987));nose=np.exp(-((X-505)/30)**2-((Y-622)/20)**2);o=times(o,nose,(.972,.975,1.))
    for e,b in zip(EYES,BROWS):
        if do('lash'):
            zone=np.max([poly(q,.8) for q in e['crumbs']],0);o=fill(o,zone,2)
        if do('iris'):
            cx,cy=e['iris'];r=e['r'];ry=np.where(Y>cy,e['deep'],r);d=np.hypot((X-cx)/r,(Y-cy)/ry);low=np.interp(gx,*zip(*sorted(e['lash_low'][:-4 if e['o']<0 else None],key=lambda q:q[0])))[None];open_=S(-1.5,1.5,Y-low);disc=(1-S(.985,1.03,d))*open_;h=np.clip((Y-(cy-r))/(2*r),0,1)
            # her own colour, clearer: deep sea blue under the lash, light below
            base=o.copy();tone=np.where((h<.5)[...,None],bgr(36,68,98)+(bgr(82,130,158)-bgr(36,68,98))*S(.08,.5,h)[...,None],bgr(82,130,158)+(bgr(160,198,212)-bgr(82,130,158))*S(.5,.94,h)[...,None]);gray=(base@np.array([.114,.587,.299],'f4'))[...,None];own_=tone*(np.clip(gray/np.maximum(G(gray[...,0],14)[...,None],1),.8,1.15));o=lay(o,disc,own_*.66+base*.34)
            # the ring, the pupil
            ring=np.exp(-((d-.965)/.050)**2)*open_*(1-.55*S(cy+30,cy+48,Y));o=lay(o,ring,bgr(46,58,76),.80);pup=oval(cx,cy-1,17.5,22,0,1.1)*open_;o=lay(o,pup,bgr(30,50,74),.80)
            # the shade the lash throws on it, and on the white beside
            white=np.zeros((H,W),'f4');shade=np.exp(-np.maximum(Y-low,0)/7.5)*open_;o=times(o,shade*(1-S(1.0,2.0,d)),(.80,.74,.72))
            # lights: a white one, a quarter larger than it was; a small one low on the other side; and a soft glow in the light half
            lx,ly=e['light'];glow=np.exp(-((X-cx)/30)**2-((Y-(cy+34))/13)**2)*disc;o=lay(o,glow,bgr(190,220,230),.34);o=lay(o,oval(lx,ly,8.7,12.2,6,.5),bgr(255,255,255),1.);o=lay(o,oval(cx+20,cy+27,3.9,4.7,0,.5),bgr(250,253,255),.86)
        if do('lash'):
            up=smooth([(*q,0) for q in e['lash_up']])[:,:2];lo=smooth([(*q,0) for q in e['lash_low']])[:,:2];o=lay(o,poly(np.concatenate([up,lo]),.35),LASH);o=lay(o,poly(e['corner'],.5),LASH,.92)
            # a little lighter where it is thickest, as it was
            o=lay(o,stroke(e['under'],.4),bgr(104,66,56),.85)
        if do('brow'):
            zone=np.zeros((H,W),'f4');q=smooth(b);c=np.array(b,'f4').copy();c[:,2]=np.maximum(c[:,2]+26,32);c[:,1]-=4.5;zone=np.minimum(1,stroke(c,1.2));o=fill(o,zone*(1-own_hair),2);o=lay(o,stroke(b,.55)*(1-own_hair),BROW)
    if do('lash'):
        for fold in([(240,352.5,1.2),(262,349.8,2.2),(290,348.6,2.6),(318,349.6,2.6),(342,352.6,2.5),(364,358.4,2.4),(384,368.6,2.1),(402,383.5,1.)],[(615,386,1.),(626,374.6,2.1),(642,364.6,2.4),(662,357.4,2.6),(690,352.4,2.6),(722,349.4,2.6),(756,347.6,2.5),(788,348.6,2.2),(812,351.4,1.8),(832,355.6,1.)]):
            c=np.array(fold,'f4');c[:,2]=15;o=fill(o,np.minimum(1,stroke(c,1.))*(1-own_hair),2);o=lay(o,stroke(fold,.5)*(1-own_hair),bgr(168,112,98),.86)
        for q in([(408,356),(470,356),(470,392),(424,392),(408,380)],[(532,296),(570,296),(572,328),(540,330)]):o=fill(o,poly(q,.8)*(1-own_hair),2)
    if do('mouth'):
        zone=np.minimum(1,stroke([(414,718,14),(430,718,17),(511,719,19),(592,718,17),(608,718,14)],1.6));o=fill(o,zone,2)
        # the lower lip: a faint rose that is strongest at the line and gone where the lip ends; the shade under it
        a=(X-511.5)/66;edge=721+15.5*np.maximum(0,1-a*a)**.8;lip=np.where((np.abs(a)<1)&(Y>719.5),np.clip((edge-Y)/9,0,1)*S(720.2,722.6,Y),0).astype('f4');o=times(o,G(lip,1.6*Q),(.835,.838,.972));a=(X-511.5)/58;upl=np.where(np.abs(a)<1,np.exp(-((Y-716.4)/3.6)**2)*(1-a*a)*(Y<720.5),0).astype('f4');o=times(o,G(upl,1.2*Q),(.905,.905,.985))
        under=np.exp(-((X-511.5)/34)**4)*np.exp(-((Y-742-((X-511.5)/34)**2*-2.6)/3.6)**2);o=times(o,under.astype('f4'),(.905,.918,.965));o=lay(o,stroke(MOUTH,.45),LINE,.95);core=stroke([(482,720.2,.8),(498,719.9,2.),(511.5,720.9,2.6),(525,719.9,2.),(541,720.2,.8)],.4);o=lay(o,core,DEEP,.62)
        for x in(428.5,594.5):o=lay(o,oval(x,715.9,3.0,2.1,0,.6),DEEP,.5)
    return np.clip(o,0,255)
def places(m,n):
    # for each point of the head's picture: where on the front view it lies; far: whether it is seen there
    h=m.head;P,F,U=h['P'],h['F'],h['U'];A=np.ascontiguousarray(np.c_[U*n,np.zeros(len(U))],'f4');I=np.ascontiguousarray(F,'i4');Z=np.full(n*n,-9e9,'f4');ID=np.full(n*n,-1,'i4');B=np.zeros((n*n,3),'f4');L.peel(len(I),ptr(I),ptr(A),n,n,None,ptr(Z),ptr(ID),ptr(B));on=np.flatnonzero(ID>=0);p=P[I[ID[on]]];p=(p*B[on][:,:,None]).sum(1);g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);g/=np.linalg.norm(g,axis=1)[:,None]+1e-12
    x=p[:,0]*KX+N/2-.5;y=N/2-(p[:,1]-V.MID[1])*KX-.5;return on,x,y,p[:,2],g[ID[on],2]
def layit(T,m,new,old,top):
    n=T.shape[0];on,x,y,z,nz=places(m,n);inside=(x>BOX[0]+2)&(x<BOX[2]-3)&(y>BOX[1]+2)&(y<BOX[3]-3);on,x,y,z,nz=(q[inside] for q in(on,x,y,z,nz));t=top[np.round(y).astype(int),np.round(x).astype(int)];ok=(np.abs(z-t)<.0014)&(nz>.02);on,x,y=on[ok],x[ok],y[ok]
    u=((x-BOX[0]+.5)*Q-.5).astype('f4');v=((y-BOX[1]+.5)*Q-.5).astype('f4');get=lambda im:np.concatenate([cv2.remap(im,u[k:k+30000].reshape(-1,1),v[k:k+30000].reshape(-1,1),cv2.INTER_LINEAR).reshape(-1,3) for k in range(0,len(u),30000)]);step=max(1,round(KX/1000*4096/n/5.5*Q/ (Q)));a,b=get(new),get(old);d=np.abs(a-b).max(1);k=np.clip((d-.35)/1.2,0,1)[:,None]
    out=T.reshape(-1,3).astype('f4').copy();far=np.full(n*n,False);out[on]=out[on]*(1-k)+(a+(out[on]-b)*np.clip(1-d/24,0,1)[:,None])*k;far[on]=k[:,0]>0;out=out.reshape(n,n,3);have=np.zeros(n*n,'u1');have[on]=1;have=have.reshape(n,n);far=far.reshape(n,n)
    # past the edges of the islands the paint runs on, a few points
    full=np.zeros(n*n,'u1');full[places(m,n)[0]]=1;full=full.reshape(n,n);cur=out.copy();hv=have.copy()
    for _ in range(4):
        w=cv2.blur(hv.astype('f4'),(3,3));c=cv2.blur(cur*hv[...,None],(3,3))/np.maximum(w,1e-6)[...,None];new_=(hv==0)&(w>1e-6)&(full==0);out[new_]=c[new_];cur[new_]=c[new_];hv[new_]=1
    return out.round().clip(0,255).astype('u1')
def all_of(m,only=None):
    im,top,skin=V.own(m);V_OWN[0]=im;f,_=seen(m);lum=f@np.array([.114,.587,.299],'f4');X,Y=np.meshgrid(gx,gy)
    # the lock over her left brow's tail stays hair
    hair=np.zeros((H,W),'f4');cv2.fillPoly(hair,[((np.array([(806,262),(812,282),(819,300),(826,322),(840,344),(852,372),(866,396),(904,396),(904,236),(800,236)],'f4')+.5-[BOX[0],BOX[1]])*Q).astype('i4')],1.);return f,paint(f,G(hair,2),only),top
if __name__=='__main__':
    # NODOT=OUT2.glb: the same without the mark, for whatever draws her moods out of the picture (it would move the mark with the cheek)
    m=Model(sys.argv[1]);old,new,top=all_of(m);c,way=mole.spot(m,mole.MARK['at']);got=[None]
    def change(T):got[0]=layit(T,m,new,old,top);return mole.dot(got[0],m.head,c,look=way)
    mole.glb(sys.argv[1],sys.argv[2],change)
    if os.environ.get('NODOT'):mole.glb(sys.argv[1],os.environ['NODOT'],lambda T:got[0])
    if len(sys.argv)>4:cv2.imwrite(sys.argv[4],mole.dot(layit(cv2.imread(sys.argv[3]),m,new,old,top),m.head,c,look=way),[cv2.IMWRITE_PNG_COMPRESSION,9])
