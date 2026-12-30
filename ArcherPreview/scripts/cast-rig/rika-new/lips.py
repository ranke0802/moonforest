# lips.py : her open mouths of the fight, drawn as they are seen when they ARE open (from the front, chin down), eight times as fine as face.py's picture; bsheet.py lays each on the net through the way the chin goes.
# In the manner the author chose for every mouth of the game (2026-12-28 "입모양은 d안으로 가자", ../castfaces/softmouth.py): every colour out of her own skin, dark and warm within, one calm row of upper teeth, a tongue low in a wide
# open one alone and hardly lighter than the dark, a dark line above that thins out round the corners, a mere warm edge below. A shout is no laugh: the upper lip is an arch and its corners hang; it is widest below them and round.
#   layers(name) -> (times, over, cover) in BOX: what the skin is multiplied by, what lies on it (bgr), how much (0..1)
#   python3 lips.py OUT.jpg : all of them on plain skin
import sys
import numpy as np,cv2
XM,YM=511.5,719.;Q=8;BOX=(XM-120,YM-64,XM+120,YM+150);W,H=int((BOX[2]-BOX[0])*Q),int((BOX[3]-BOX[1])*Q)
X,Y=np.meshgrid(BOX[0]+(np.arange(W,dtype='f4')+.5)/Q-XM,BOX[1]+(np.arange(H,dtype='f4')+.5)/Q-YM)   # from the middle of the shut mouth, y downward
G=lambda a,s:cv2.GaussianBlur(np.asarray(a,'f4'),(0,0),s*Q) if s>0 else np.asarray(a,'f4')
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(v,'f4')-a)/(b-a),0,1))
bgr=lambda r,g,b:np.array([b,g,r],'f4')
# softmouth.py tones() for her skin (252,221,210): line, dark, tongue; a little warmer, for she is painted warmer than the villagers
LINE=bgr(92,50,44);DEEP=bgr(100,50,47);WARM=bgr(142,78,71);TEETH=bgr(252,246,240);DIM=bgr(206,180,171);TONGUE=bgr(186,112,104);EDGE=bgr(172,94,83);ROSE=(.835,.838,.972)
# points of face.py's picture, 5.4 a millimetre, from the middle of the shut line, y down. half: half width where it is widest; up: how far the upper lip rises; hang: how far its corners lie under the shut line; low: the lowest point;
# wide: where it is widest (share of the way from corner to lowest point); teeth: height of the row; tongue: how clearly it is seen
SHAPES=dict(shout=dict(half=39,up=10.5,hang=5.,low=41,wide=.36,teeth=9.5,tongue=.55),roar=dict(half=53,up=14.5,hang=8.,low=74,wide=.42,teeth=13.,tongue=1.),
 effort=dict(half=32,up=6.5,hang=4.,low=11,wide=.10,teeth=6.6,tongue=0,lip=.7),teeth=dict(half=48,up=9.5,hang=6.5,low=11.5,clenched=1))
def poly(p,soft=.10):
    m=np.zeros((H,W),'f4');q=(np.asarray(p,'f4')+[XM-BOX[0],YM-BOX[1]])*Q-.5;s=np.zeros((H,W),'u1');cv2.fillPoly(s,[np.round(q*16).astype('i4')],255,cv2.LINE_AA,4);return G(s/255.,soft)
def closed(p,n=720):
    # a soft closed way through points, each once (a periodic cubic spline)
    p=np.asarray(p,'f8');k=len(p);d=np.linalg.norm(np.roll(p,-1,0)-p,axis=1)**.5;A=np.zeros((k,k));r=np.zeros((k,2))
    for i in range(k):a,b=d[i-1],d[i];A[i,i-1]+=b;A[i,i]+=2*(a+b);A[i,(i+1)%k]+=a;r[i]=3*(b*(p[i]-p[i-1])/a+a*(p[(i+1)%k]-p[i])/b)
    m=np.linalg.solve(A,r);o=[]
    for i in range(k):
        j=(i+1)%k;u=np.linspace(0,1,max(4,round(n*d[i]/d.sum())),endpoint=False)[:,None];h=d[i];o.append((2*u**3-3*u**2+1)*p[i]+(u**3-2*u**2+u)*h*m[i]+(3*u**2-2*u**3)*p[j]+(u**3-u**2)*h*m[j])
    return np.concatenate(o)
def stroke(p,w,a=None,soft=.12):
    # a line of changing width (and strength a) along points
    p=np.asarray(p,'f4');n=len(p);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];s/=s[-1];w=np.interp(s,np.linspace(0,1,len(w)),w);d=np.gradient(p,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;t=np.stack([-d[:,1],d[:,0]],1)*w[:,None]/2
    if a is None:return poly(np.concatenate([p+t,(p-t)[::-1]]),soft)
    a=np.interp(s,np.linspace(0,1,len(a)),a);m=np.zeros((H,W),'f4')
    for k in range(0,n-1,3):
        e=min(k+5,n);q=(np.concatenate([(p+t)[k:e],(p-t)[k:e][::-1]])+[XM-BOX[0],YM-BOX[1]])*Q-.5;x0,y0=np.maximum(np.floor(q.min(0)).astype(int)-2,0);x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+3,[W,H]);b=np.zeros((y1-y0,x1-x0),'u1');cv2.fillPoly(b,[np.round((q-[x0,y0])*16).astype('i4')],255,cv2.LINE_AA,4);m[y0:y1,x0:x1]=np.maximum(m[y0:y1,x0:x1],b*(a[k:e].mean()/255.))
    return G(m,soft)
def lay(im,al,m,c,k=1.):
    # colour c laid with m on what is there; al: how much is covered so far
    w=np.clip(m*k,0,1);n=al+w*(1-al);r=np.where(n>1e-4,w/np.maximum(n,1e-4),0)[...,None];return im*(1-r)+np.asarray(c,'f4')*r,n
def layers(name):
    f=SHAPES[name];a,u,c,lo=f['half'],f['up'],f['hang'],f['low'];o=np.zeros((H,W,3),'f4')+DEEP;al=np.zeros((H,W),'f4');mul=np.ones((H,W,3),'f4');tint=lambda m,c_:mul.__imul__(1-np.clip(m,0,1)[...,None]*(1-np.array(c_,'f4')));s=np.abs(X)/a
    both=lambda right:np.array(right+[(-x,y) for x,y in right[::-1] if x>1e-6],'f8')
    if f.get('clenched'):
        # lips drawn back: the upper one an arch, the lower one nearly straight, the corners behind and low; the two rows with one thin line where they meet
        half=both([(0,-u+.8),(a*.30,-u),(a*.62,-u*.72),(a*.88,c*.05),(a,c),(a*.90,c+(lo-c)*.62),(a*.62,lo*.985),(a*.30,lo*.95),(0,lo*.93)])
    else:
        # an arch with the least dip in its middle, corners that turn over softly, sides that go outward yet and then all round
        h=lo-c;q=f['wide'];half=both([(0,-u+.7),(a*.26,-u),(a*.56,-u*.80),(a*.83,c*.35-u*.10),(a*.965,c+h*q*.62),(a,c+h*(q+.06)),(a*.89,c+h*(q+.33)),(a*.52,c+h*.945),(0,lo)])
    # the ring starts in the middle above and goes round by her left (right in the picture)
    ring=closed(half);hole=poly(ring);cut=int(np.argmin(np.abs(ring[:,0]-0)+1e3*(ring[:,1]<0)));right,left=ring[:cut+1],np.concatenate([ring[cut:],ring[:1]])[::-1]
    top=lambda x:np.interp(np.abs(x),right[:np.argmax(right[:,0])+1,0],right[:np.argmax(right[:,0])+1,1]);low=lambda x:np.interp(np.abs(x),right[np.argmax(right[:,0]):,0][::-1],right[np.argmax(right[:,0]):,1][::-1]);ty,ly=top(X),low(X);t=np.linspace(-1,1,161)
    if f.get('clenched'):
        o,al=lay(o,al,hole,DEEP);e=.94*a;x=t*e;k=np.clip(1-np.abs(t)**5,0,1)**.5;mid=lambda x:1.6+(c-.6)*(np.abs(x)/a)**2.2
        o,al=lay(o,al,poly(np.concatenate([np.stack([x,top(x)-1],1),np.stack([x,low(x)+1],1)[::-1]]),.3)*S(1.0,.90,s)*hole,TEETH);o=o+(DIM-o)*((S(.50,.98,s)*.75+.13*(Y>mid(X)))*hole)[...,None];o=o*(1-(np.exp(-np.maximum(Y-ty,0)/2.0)*hole*.22)[...,None]*np.array((.8,1.,.9),'f4'))
        x=t*.90*a;o,al=lay(o,al,stroke(np.stack([x,mid(x)],1),[.5,1.6,1.8,1.6,.5]),bgr(150,98,90),.92)
        line=[3.3,3.8,3.7,3.2,2.5,2.1];dark=[1,1,1,1,.92,.86];ink=[1,1,1,.96,.72,.52]   # (white beside pale skin: only a line that is a little stronger holds it, and at the size of play it is all that is seen)
    else:
        o,al=lay(o,al,hole,WARM);v=np.clip((Y-ty)/(lo+u),0,1);o=o+(DEEP-o)*(1-S(.14,.86,v))[...,None];o=o+(DEEP-o)*(S(.72,1.04,np.hypot(X/a,(Y-(lo-u)/2)/((lo+u)/2)))*.50)[...,None]
        if f['tongue']:
            # low in it, soft: a rounded back, no outline
            g=f['tongue'];hh=(lo+u);m=G(poly(np.stack([np.cos(t*np.pi)*a*.66,lo+hh*.10+np.sin(t*np.pi)*hh*.36],1),0),1.1)*hole;o,al=lay(o,al,m,TONGUE,.90*g);o=o+(bgr(206,132,122)-o)*(np.exp(-(X/(a*.36))**2-((Y-(lo-hh*.17))/(hh*.055))**2)*m*.38*g)[...,None]
        # the row of teeth: under the lip; its lower edge is one calm arc, flatter than the lip, so it is thinner to the sides and ends before the corners, in the shade there
        row=S(.16,-.16,Y-(-u+f['teeth']+(c+u)*.42*np.minimum(s,1.)**2.2))*S(.93,.80,s)*hole;o,al=lay(o,al,row,TEETH);o=o+(DIM-o)*(S(.34,.86,s)*row*.62)[...,None];o=o*(1-(np.exp(-np.maximum(Y-ty,0)/2.0)*row*.22)[...,None]*np.array((.8,1.,.9),'f4'))
        w=.90+.0042*a if a>34 else 1.3;line=[2.4*w,2.8*w,2.5*w,1.7*w,1.15*w,.9*w,.8*w];dark=[1,1,1,.80,.48,.34,.30];ink=[1,1,.96,.60,.20,0,0]
    # the line: strongest over the arch, thinner round the corners, below no more than a warm edge. In two colours: her ink above, a rose brown below
    for side in(right,left):
        o,al=lay(o,al,stroke(side[::2] if len(side)>120 else side,line,dark),EDGE);o,al=lay(o,al,stroke(side[::2] if len(side)>120 else side,line,ink),LINE,.98)
    # her lips: the faint rose she has, carried by the edges; a shade under the lower one, and none under a lip that is not there (the corners)
    by=np.where(s<1,ly,-99);tint(np.exp(-((Y-by-3.6)/4.6)**2)*(1-S(.35,.95,s))*(Y>by-2)*.80*f.get('lip',1),ROSE);tint(np.exp(-((Y-ty+4.4)/3.4)**2)*(1-S(.45,1.,s))*(Y<ty+1)*.60,(.905,.905,.985));tint(np.exp(-((Y-by-14)/3.6)**2)*(1-S(.15,.70,s))*.85,(.905,.918,.965));return mul,o,al
def on(skin,name):m,o,al=layers(name);return (np.zeros((H,W,3),'f4')+skin)*m*(1-al[...,None])+o*al[...,None]
if __name__=='__main__':
    r=[cv2.resize(on(bgr(252,221,210),n),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for n in SHAPES];cv2.imwrite(sys.argv[1],np.vstack([np.hstack(r[:2]),np.hstack(r[2:])]).clip(0,255).astype('u1'),[1,94])
