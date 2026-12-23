# hairpaint_j.py : Joachim's untouched head: whatever is not hair colour on a triangle of HAIR takes the hair's colour beside it. What is hair is told by form: how far a triangle stands off the face's own surface. Shape untouched.
import sys,os;_d=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,_d);import numpy as np,cv2;sys.argv=['x','j'];exec(open(_d+'/stains.py').read().split("g=T.astype('f4').mean(2)")[0].replace('os.path.abspath(__file__)','_d+"/x"'));from scipy.ndimage import gaussian_filter as gf,distance_transform_edt as edt,median_filter as mf,map_coordinates as mc;from scipy.spatial import cKDTree
import radial as rd
T0=cv2.imread(f'{G}/plain/j-final-1.png') if os.path.exists(f'{G}/plain/j-final-1.png') else cv2.imread(f'{G}/gen/j-final-texture.png');cv2.imwrite(f'{G}/plain/j-final-1.png',T0)
c=P[Fi].mean(1);RAW=M['P'];rd.AX=(.0225,-.02);rd.Y=(.20,.80);rr=rd.rmap(RAW,Fi[S]);base=np.where(np.isfinite(rr),rr,np.nan)
# the face's own surface: only skin that is smooth; bridged under strands and over the eye that they hide
gr=np.hypot(*np.gradient(np.nan_to_num(base,nan=9.)));bad=~np.isfinite(base)|(gr>.008);bad=cv2.dilate(bad.astype('u1'),np.ones((9,9)))>0;w=(~bad)*1.;b0=np.where(bad,0,base);B2=gf(b0,9)/np.maximum(gf(w,9),1e-6);W2=gf(w,9);B4=gf(b0,40)/np.maximum(gf(w,40),1e-6);B2=np.where(W2>.12,B2,B4)
def height(q):
    x,z=q[:,0]-rd.AX[0],q[:,2]-rd.AX[1];r=np.hypot(x,z);t=np.degrees(np.arctan2(x,z));i=((rd.Y[1]-q[:,1])/(rd.Y[1]-rd.Y[0])*rd.Hh).clip(0,rd.Hh-1);j=((t-rd.TH[0])/(rd.TH[1]-rd.TH[0])*rd.W).clip(0,rd.W-1);return (r-mc(B2,[i,j],order=1))*SE[1]*1e3,np.abs(t)
q3=np.stack([height(RAW[Fi[:,k]])[0] for k in range(3)],1);hm_=q3.mean(1);hmin=q3.min(1);uc=uv[Fi].mean(1);px_=cv2.blur(T0,(9,9))[(uc[:,1]*4095).astype(int),(uc[:,0]*4095).astype(int)].astype(float);brown=(np.abs(px_-[55,70,103]).max(1)<20)
if __name__=='__main__' and 'hp.py' not in sys.argv[0]:
    face=(c[:,2]>.0)&(np.abs(c[:,0])<.080)&(c[:,1]>1.45)&(c[:,1]<1.612);nose=(np.abs(c[:,0])<.0155)&(c[:,1]>1.472)&(c[:,1]<1.531)&(hm_<14);nose|=(np.abs(c[:,0])<.022)&(c[:,1]<1.503);bright=px_.mean(1)>118;ear=(c[:,2]<.036)&(c[:,2]>-.045)&(np.abs(c[:,0])>.044)&(c[:,1]<1.556)&(c[:,1]>1.468)&(S|bright)&~brown;lash=(np.abs(c[:,0]+.003)>.012)&(np.abs(c[:,0])<.066)&(c[:,1]>1.514)&(c[:,1]<1.543)&(c[:,2]>.035)&S&(hm_<5.2);eye=(c[:,1]>1.508)&(c[:,1]<1.552)&(np.abs(c[:,0])<.066)&(c[:,2]>.035)&(hm_<2.6)
    green=(px_[:,1]>px_[:,0]+18)&(px_[:,1]>px_[:,2]-14)&(px_[:,2]<150);cloth=(c[:,1]<1.47)&(c[:,2]>-.09)
    hair=((face&(hm_>2.6)&~nose&~ear&~lash)|(~S&~ear&~eye&(c[:,1]>1.45)&~(face&(hm_<1.2)&~brown)))&~green&~cloth
    # thin rims: a hair-coloured neighbour of a strand goes with it
    print('hair triangles',hair.sum(),'of',len(hair))
    ys,xs=np.nonzero(cov);tt=I[ys,xs];kk=hair[tt];ys,xs,tt=ys[kk],xs[kk],tt[kk];p=np.empty((len(ys),3),'f4')
    for q in range(0,len(ys),400000):p[q:q+400000]=pos(ys[q:q+400000],xs[q:q+400000])
    col=T0[ys,xs].astype('f4');rf=np.array([55,70,103.]);own=np.abs(col-rf).max(1)<13;rng=np.random.RandomState(0);gi=np.flatnonzero(own);gi=gi[rng.permutation(len(gi))[:120000]];tr_=cKDTree(p[gi])
    lum=col.mean(1);light=lum-rf.mean();sat=col[:,2]-col[:,0];zone=(p[:,1]>1.500)&(p[:,1]<1.566)&(p[:,2]>.03)&(np.abs(p[:,0])<.075);gm=(T0[...,1].astype(int)>T0[...,0].astype(int)+15)&(np.abs(T0[...,1].astype(int)-T0[...,2])<17);gm=cv2.morphologyEx(gm.astype('u1'),cv2.MORPH_OPEN,np.ones((5,5)));tie=(cv2.dilate(gm,np.ones((41,41)))>0)[ys,xs]&(p[:,2]<-.02)&(p[:,1]<1.515);cand=np.flatnonzero(~tie&((light>7)|((sat<36)&(np.abs(light)<=60)&zone)|((light>4)&zone)|((lum<62)&(sat<40)&zone)));print('texels of hair',len(col),'looked at',len(cand))
    new=col.copy();ch=np.zeros(len(col),'f4')
    for q in range(0,len(cand),40000):
        j=cand[q:q+40000];d_,i_=tr_.query(p[j],k=9);loc=np.median(col[gi][i_],1);df=np.abs(col[j]-loc).max(1);a=np.clip((df-6)/9,0,1);new[j]=col[j]+(loc-col[j])*a[:,None];ch[j]=a
    out=T0.copy();out[ys,xs]=new.round().clip(0,255).astype('u1')
    # a soft step where changed and kept hair meet, inside the hair only
    cm=np.zeros((N,N),'f4');cm[ys,xs]=ch;hm2=np.zeros((N,N),bool);hm2[ys,xs]=True;bl=cv2.GaussianBlur(out,(0,0),1.2);w2=cv2.GaussianBlur(cm,(0,0),1.5)*(cv2.erode(hm2.astype('u1'),np.ones((7,7)))>0);e2=(w2*(1-w2)*4)[...,None];out=np.where(hm2[...,None],out*(1-e2)+bl*e2,out).round().astype('u1')
    d_,(iy,ix)=edt(~cov,return_indices=True);dif=np.abs(out.astype(int)-T0).max(2)>2;rim=(d_>0)&(d_<5)&dif[iy,ix];out[rim]=out[iy,ix][rim];cv2.imwrite(f'{G}/plain/j-hair.png',out);tot=(np.abs(out.astype(int)-T).max(2)>2)&cov;print('changed %.2f %% of the painted picture; on triangles that are not hair: %d texels'%(100*(dif&cov).sum()/cov.sum(),(dif&cov&~hm2).sum()));cv2.imwrite(f'{G}/plain/j-hair-diff.png',(dif&cov)*np.uint8(255))
