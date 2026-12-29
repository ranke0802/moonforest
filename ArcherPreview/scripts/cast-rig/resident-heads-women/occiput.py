# occiput.py : the back of Jena's head. The gathering of 2026-12-28 (jena.reshape) pushed all the hair of the nape to her left, also what was there already: from three quarters her outline ran straight from the crown to the ribbon.
#  It is taken back on the finished net and done anew: hair is drawn TO the knot, so what is near it hardly moves; then the back of the head is made fuller, most at eyes and ears, and curves in to the nape. Hair behind the ears alone; ears, face, fringe, plait, bows stay.
#  The map alone; back5.py makes the head with it.
from base import *
import pickle
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
import jena
from people import P as PE
S,AT=PE['herbalist']['S'],np.array(PE['herbalist']['at']);KN,TO=jena.KNOT,jena.TO
PA=dict(full=.24,wide=1.0,nape=.10,left=.62,soft=.28);PA.update({a.split('=')[0]:float(a.split('=')[1]) for a in sys.argv[1:] if '=' in a})
def fall(r):d=r-KN;return np.exp(-((d[:,0]/.26)**2+(np.maximum(d[:,1],0)/.30)**2+(np.minimum(d[:,1],0)/.2)**2+(d[:,2]/.24)**2)**1.5)*ss(-.02,-.14,r[:,2])
def ungather(p):
    x=p.copy()
    for i in range(400):e=x+(TO-KN)*fall(x)[:,None]-p;x-=e*.35
    return x,np.linalg.norm(x+(TO-KN)*fall(x)[:,None]-p,axis=1)
def gather(x):
    # sideways to the knot: all of it for what comes from the other side, less and less for what is already over there; height and depth as before. Nowhere does it fold
    d=x-KN;f=np.exp(-((d[:,0]/np.where(d[:,0]>0,PA['left'],.26))**2+(np.maximum(d[:,1],0)/.30)**2+(np.minimum(d[:,1],0)/.2)**2+(d[:,2]/.24)**2)**1.5)*ss(-.02,-.14,x[:,2]);L=TO[0]-KN[0];u=(TO[0]-x[:,0])/L;t=(u+PA['soft'])/(1+PA['soft']);q=.12;g=np.where(t<=-q,0,np.where(t<q,(t+q)**2/(4*q),np.where(t<1-q,t,np.where(t<1+q,1-(1+q-t)**2/(4*q),1.))));return x+np.stack([L*g*f,(TO[1]-KN[1])*f,(TO[2]-KN[2])*f],1)
C0=np.array([0,0,.035])   # the axis of the skull, metres
def fuller(P):
    # radius round the upright axis: more behind, by height; the nape less. Heights over the chin, share of chin to crown
    h=(P[:,1]-1.5585)/.29;x,z=P[:,0],P[:,2]-C0[2];r=np.hypot(x,z)+1e-9;b=ss(.10,.85,-z/r)                      # 0 at the ears, 1 behind
    g=np.interp(h,H_,np.array(G_));n=np.interp(h,H_,np.array(L_));k=1+b*(PA['full']*g-PA['nape']*n);q=P.copy();q[:,0]=x*(1+(k-1)*PA['wide']);q[:,2]=z*k+C0[2];return q
from scipy.interpolate import PchipInterpolator as PI
H_=np.linspace(-.2,1.2,141);G_=PI([-.2,.12,.24,.34,.44,.56,.70,.84,.95,1.05,1.2],[0,0,.18,.45,.84,1.,1.08,1.06,.72,0,0])(H_);L_=PI([-.2,.0,.10,.20,.33,.45,1.2],[.6,.8,1.,.75,.2,0,0])(H_)
def field(P):
    # where a place of the hair goes
    r,e=ungather((P-AT)/S);return fuller(gather(r)*S+AT),e*S
