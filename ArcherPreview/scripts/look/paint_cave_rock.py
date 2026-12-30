#!/usr/bin/env python3
"""Paints the stone of the witch's cave by formula (30 Dec 2026): wet limestone and slate in beds, broken along joints, each block a flat face of its own slant, its edges chipped, hair cracks in it.
One picture that repeats, laid on twice (3.3 m and 12 m a tile, v03/cave-new/paint.js), so its blocks are a hand, half a metre and three metres large on the wall.
Out: src/v03/cave-new/files/cave-rock.webp, four grey quarters like the grounds (scripts/look/pack_ground.py): tone, openness (dark in a crack), slope along u, slope along v. Nothing taken from anybody.
"""
import sys,os
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
N=1024;OUT=512;rng=np.random.default_rng(30122026)
V,U=np.mgrid[0:N,0:N]/N                      # v: up the wall
def noise(low,slope,seed,stretch=(1,1)):     # repeats by its nature
    r=np.random.default_rng(seed);f=np.fft.fft2(r.normal(size=(N,N)));k=np.fft.fftfreq(N)*N;K=np.hypot(k[:,None]*stretch[1],k[None,:]*stretch[0]);K[0,0]=1;w=np.where(K<low*.5,0,K**-slope)*np.exp(-(K/(N*.32))**2);x=np.fft.ifft2(f*w).real;return (x-x.mean())/x.std()
def blocks(cols,rows,seed,warp,jitter=(.42,.20),squash=1.0):
    """beds of blocks: edge distance (share of a block), number of the block, place in it. A row keeps its height nearly, so its seams run on; its joints stand where they like."""
    r=np.random.default_rng(seed);h=np.cumsum(r.uniform(.45,1.75,rows));h/=h[-1];mid=np.concatenate([[0],h[:-1]])+np.diff(np.concatenate([[0],h]))/2;S=[]
    for j in range(rows):
        n=max(2,int(round(cols*r.uniform(.72,1.35))));off=r.uniform()
        for i in range(n):S.append(((i+off+r.uniform(-1,1)*jitter[0])/n,mid[j]+r.uniform(-1,1)*jitter[1]/rows))
    S=np.array(S)%1;a=np.array([cols*squash,rows*1.0]);P=np.stack([(U+warp[0])%1,(V+warp[1])%1],-1).reshape(-1,2)
    t=cKDTree((S*a)%a,boxsize=a);d,q=t.query(P*a%a,k=2,workers=1);s0,s1=S[q[:,0]]*a,S[q[:,1]]*a;p=P*a%a
    wrap=lambda x:x-a*np.round(x/a);x0=wrap(p-s0);x1=wrap(p-s1);n=wrap(s1-s0);l=np.linalg.norm(n,axis=1);edge=(np.abs((x0+x1)@np.zeros(2))+np.abs(((x0+x1)*n).sum(1))/(2*l))
    return edge.reshape(N,N),q[:,0].reshape(N,N),x0.reshape(N,N,2),len(S)
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
big=(noise(2,2.0,1)*.016,noise(2,2.0,2)*.012);mid=(noise(5,1.8,3)*.006+big[0],noise(5,1.8,4)*.006+big[1]);fine=noise(24,1.1,5);soft=noise(3,1.7,6);grain=noise(60,.9,7)
# --- great blocks: 4 wide, 6 beds high. Each its own depth and slant
E,Q,X,n=blocks(3,8,11,(big[0]+noise(26,1.6,8)*.0022,big[1]+noise(26,1.6,9)*.0022))
r=np.random.default_rng(12);dep=r.uniform(-1,1,n);sx=r.normal(0,.55,n);sy=r.normal(-.10,.45,n);col=r.uniform(-1,1,n)
H=dep[Q]*.36+sx[Q]*X[...,0]*.30+sy[Q]*X[...,1]*.40;tone=col[Q]*.075
# --- in them pieces of a hand: flat, broken off the more the nearer they lie to an edge of the great one
e,q,x,m=blocks(11,21,21,mid,(.5,.42),1.0);r=np.random.default_rng(22);d2=r.uniform(-1,1,m);tx=r.normal(0,.7,m);ty=r.normal(-.05,.6,m);c2=r.uniform(-1,1,m);broke=r.uniform(0,1,m)
near=1-smooth(.02,.30,E+soft*.03);part=.35+.65*smooth(-.4,.5,soft)
H+=(d2[q]*.070+(tx[q]*x[...,0]+ty[q]*x[...,1])*.120)*part;gone=(broke[q]<.20+.62*near);H-=np.where(gone,(.05+.16*near)*(.5+.5*d2[q]**2)+near*.06,0);tone+=c2[q]*.045+np.where(gone,.020,0)
# --- the seams themselves: open here, closed there; and hair cracks that run through
wide=.045+.030*np.clip(soft,-1,1.4);seam=np.exp(-(E/np.maximum(.016,wide*.55))**2)*smooth(-.95,.75,noise(4,1.4,31)+.25);H-=seam*.32
fe,fq,fx,k=blocks(8,7,41,(mid[0]*1.9,mid[1]*1.9),(.5,.5));hair=np.exp(-(fe/.016)**2)*smooth(.15,.9,noise(5,1.5,42));H-=hair*.10
small=np.exp(-(e/.050)**2)*part*smooth(-.2,.9,noise(8,1.4,43));H-=small*.045
# --- thin layers of the slate in some blocks: fine steps one over the other
slate=(np.sin((V*50+soft*.45+X[...,0]*sx[Q]*1.6)*2*np.pi)*.5+.5)**3*smooth(.1,.5,col[Q]);H-=slate*.017
H+=fine*.0042+grain*.0010
# --- slopes and tone
def slope(h,k=1.0):
    g=gaussian_filter(h,.8,mode='wrap');return (np.roll(g,-1,1)-np.roll(g,1,1))*N/2*k,(np.roll(g,-1,0)-np.roll(g,1,0))*N/2*k
gu,gv=slope(H);K=.115;gu,gv=np.tanh(gu*K)*.92,np.tanh(gv*K)*.92
low=gaussian_filter(H,9,mode='wrap');hollow=np.clip((low-H)*5.0,-.6,1.6)
open_=1-np.clip(seam*.92+hair*.55+small*.38+slate*.16+np.clip(hollow,0,1)*.34,0,1)
run=noise(3,1.25,51,(1.0,.10))                                       # stains that ran down
tone=.56+tone+soft*.022+run*.040+fine*.012+grain*.006-np.clip(gv,-1,1)*.055-hollow*.045   # a lip that looks up is paler
half=lambda a:a.reshape(OUT,2,OUT,2).mean((1,3));enc=lambda a:(np.clip(half(a),0,1)*255+.5).astype(np.uint8)
t,o,a,b=enc(tone),enc(open_),enc(gu*.5+.5),enc(gv*.5+.5);sheet=np.block([[t,o],[a,b]]);out=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../src/v03/cave-new/files/cave-rock.webp')
Image.fromarray(sheet).save(out,quality=78,method=6);print(out,os.path.getsize(out),'bytes; tone',t.mean().round(1),t.std().round(1),'open',o.mean().round(1),'slope',np.abs(gu).mean().round(3),np.abs(gv).mean().round(3))
if len(sys.argv)>2:
    n0=np.stack([-gu*1.2,-gv*1.2,np.ones_like(gu)],-1);n0/=np.linalg.norm(n0,axis=-1,keepdims=True);l=np.array([-.45,.62,.64]);l/=np.linalg.norm(l);s=np.clip((n0@l),0,1);im=np.clip(tone*1.2*(.18+.95*s)*(.35+.65*open_),0,1)[::-1];im=np.stack([im*1.0,im*.94,im*.86],-1);Image.fromarray((im*255).astype(np.uint8)).save(sys.argv[2],quality=90)
