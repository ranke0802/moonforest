# paint2.py : his own picture at 2048 with only the drawn jaw line, neck lines and the one-sided nose ridge taken out; each filled from the skin right beside it
from texl import *
from scipy.ndimage import distance_transform_edt as edt
x,y,z=p.T
def dl(a,b,poly):
    q=np.array(poly);best=np.full(len(a),9.)
    for (a0,b0),(a1,b1) in zip(q[:-1],q[1:]):
        t=np.clip(((a-a0)*(a1-a0)+(b-b0)*(b1-b0))/((a1-a0)**2+(b1-b0)**2),0,1);best=np.minimum(best,np.hypot(a-a0-t*(a1-a0),b-b0-t*(b1-b0)))
    return best
s=np.random.RandomState(0).permutation(len(p))[:120000];t=cKDTree(p[s]);L=(lum[s]>125).astype('f4')
near=np.zeros(len(p),bool)
jl=dl(z,y,[(.050,.52),(.065,.475),(.08,.41),(.095,.35),(.11,.30),(.14,.24),(.16,.185),(.19,.13),(.197,.105)]);jr=dl(z,y,[(.030,.49),(.04,.455),(.06,.40),(.077,.31),(.10,.26),(.13,.21),(.15,.18),(.19,.13),(.21,.105)])
nl=dl(z,y,[(-.004,.38),(-.008,.34),(-.012,.30),(-.018,.19),(-.032,.10),(-.047,.0)]);nr=dl(z,y,[(-.006,.37),(-.011,.31),(-.014,.27),(-.02,.22),(-.055,.055),(-.066,0.)])
chin=dl(x,y,[(-.10,.150),(-.045,.113),(0,.108),(.03,.112),(.07,.15)])
B=.023;m=((x>.05)&(jl<B))|((x<-.05)&(jr<B))|((x>.08)&(x<.198)&(nl<.020)&(y<.335))|((x<-.08)&(x>-.198)&(nr<.020))|((z>.12)&(y<.17)&(chin<.020));i=np.flatnonzero(m)
# solid hair: hardly any skin round it
fr=np.zeros(len(p));
for k in range(0,len(i),20000):
    d,j=t.query(p[i[k:k+20000]],k=40,distance_upper_bound=.022);ok=np.isfinite(d);fr[i[k:k+20000]]=(np.r_[L,0][j]*ok).sum(1)/np.maximum(ok.sum(1),1)
rat_=(c[:,2]+4)/(c[:,0]+4);print('ratio in the band',np.percentile(rat_[m&(lum<70)],[5,25,50,75,95]).round(2));line=m&(lum<128)&(rat_>2.25)&(y<.53);print('line texels',line.sum())
# the hair locks that lie over the cheek stay: a line is red-brown and lies in the skin's own surface
tl=cKDTree(p[line][::2])
d=np.full(len(p),9.);d[i]=tl.query(p[i],distance_upper_bound=.02)[0];d[~np.isfinite(d)]=9
skinish=(c[:,2]>c[:,0]*1.25)&(lum>100)
rep=(line)|((d<.0105)&((rat_>1.9)|(lum>84)&(rat_>1.5))&m)
strip=(((x>.08)&(x<.198)&(nl<.0135)&(y<.335))|((x<-.08)&(x>-.198)&(nr<.0125)))&(y<.375)&((rat_>1.62)|(lum>105));rep=rep|strip
nose=(z>.17)&(x>-.075)&(x<-.012)&(y>.338)&(y<.416)
ok=np.flatnonzero((lum>150)&skinish&~rep&(z>.15)&(np.abs(x)<.12)&(y>.33)&(y<.47)&~((np.abs(x+.045)<.02)));med=np.median(c[ok],0);ridge=nose&(lum>95)&(lum<.985*(med@np.array([.114,.587,.299])))&(np.abs(x+.044)<.026)
print('ridge texels',ridge.sum(),'skin there',med.round())
tr=cKDTree(p[ridge][::2]);j=np.flatnonzero(nose);dr=np.full(len(p),9.);dr[j]=tr.query(p[j],distance_upper_bound=.01)[0];rr=nose&(dr<.004)&(lum>95)
rep=rep|rr
clean=np.flatnonzero((lum>135)&skinish&~rep&(d>.006)&(y<.56));print('replace',rep.sum(),'clean',len(clean))
clean=clean[np.random.RandomState(1).permutation(len(clean))[:400000]];tc=cKDTree(p[clean]);R=np.flatnonzero(rep);out=c.copy()
for k in range(0,len(R),20000):
    q=R[k:k+20000];dd,jj=tc.query(p[q],k=60);w=1/(dd+.0015)**2;w/=w.sum(1,keepdims=True);out[q]=(c[clean][jj]*w[...,None]).sum(1)
im=img.astype(float).copy();im[on]=out;ii=edt(~on,return_distances=False,return_indices=True);far=edt(~on)>0;im[far]=im[ii[0],ii[1]][far]
cv2.imwrite('own.png',np.round(im).clip(0,255).astype('u1'));mk=np.zeros((T,T),'u1');mk[on]=rep*255;cv2.imwrite('mask.png',mk)
class O:pass
o=O();o.P,o.N,o.F,o.U=H.P,H.N,H.F,H.U;o.tex=cv2.imread('own.png');r=[]
for tx in(img,o.tex):o.tex=tx;r.append(row([view(o,yw,.62,.30,800,shade=0,ink=False) for yw in(0,45,-45,90,-90)]))
cv2.imwrite('own.jpg',np.concatenate(r),[1,90])
