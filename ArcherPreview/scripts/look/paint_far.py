#!/usr/bin/env python3
"""paint_far.py : how much air the painter has already laid over every place of the game's two painted distances (src/v03/art/horizon-mountains.webp, midground-forest-ring.webp).
Out: public/assets/look-r1/far-air.webp, grey, 1024 x 640: above the mountains (384 rows), below the wood (256 rows). White: nothing between the eye and it (the row of trees in front), dark: far away (the last peaks).
How: a patch of clear nearby things always holds something dark; the lighter the darkest place of a patch is, the more air lies before it (He, Sun, Tang: dark channel). What comes out follows the painter's own rows of trees, hills
and peaks. It is then drawn along the edges of the painting (guided filter), so that a fir before a hill keeps its outline. sky-far.js takes that air off, lights what is left by the hour and lays the air of the hour over it.
Origin: worked out from the game's own pictures by this script; nothing else goes in."""
import sys,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
R=Path(__file__).resolve().parents[2];ART=R/'src/v03/art';OUT=R/'public/assets/look-r1/far-air.webp'
W=1024;HILLS,WOOD=384,256
def load(name,h):
    i=Image.open(ART/name).convert('RGBA').resize((W,h),Image.LANCZOS);a=np.asarray(i).astype(np.float32)/255;return a[...,:3],a[...,3]
box=lambda x,r:nd.uniform_filter(x,size=2*r+1,mode=['nearest','wrap'])
def guided(g,p,w,r,eps):
    """edge-keeping mean of p along the picture g; w: where the picture is"""
    n=box(w,r)+1e-6;mg=box(g*w,r)/n;mp=box(p*w,r)/n;cov=box(g*p*w,r)/n-mg*mp;var=box(g*g*w,r)/n-mg*mg;a=cov/(var+eps);b=mp-a*mg;return box(a*w,r)/n*g+box(b*w,r)/n
def air(rgb,alpha,win,top,low):
    inside=(alpha>.5).astype(np.float32);m=np.where(inside>0,rgb.min(-1),1.)
    dark=nd.minimum_filter(m,size=win,mode=['nearest','wrap']);dark=nd.grey_opening(dark,size=win,mode='wrap') if False else dark
    grey=rgb@np.array([.299,.587,.114],np.float32);t=1-np.clip((dark-low)/(top-low),0,1)*.96
    # beyond the outline the last number inside goes on, so that no edge mixes with the sky
    idx=nd.distance_transform_edt(inside<1,return_distances=False,return_indices=True);t=t[idx[0],idx[1]];grey=grey[idx[0],idx[1]]
    t=guided(grey,t,inside*.98+.02,win*2,2.5e-3);return np.clip(t,.03,1.),inside
def main(show=None):
    rgb,a=load('horizon-mountains.webp',HILLS);h,_=air(rgb,a,7,.60,.075)
    rgb2,a2=load('midground-forest-ring.webp',WOOD);w,_=air(rgb2,a2,7,.50,.12)
    # the undergrowth at the very foot of the wood is its nearest row
    v=np.linspace(1,0,WOOD)[:,None];w=np.maximum(w,np.clip((.16-v)/.10,0,1)*.95)
    page=(np.vstack([h,w])*255+.5).astype(np.uint8);Image.fromarray(page).save(OUT,quality=88,method=6);print(OUT,OUT.stat().st_size,'bytes',page.shape)
    if show:Image.fromarray(page).save(show)
if __name__=='__main__':main(*sys.argv[1:2])
