# paint.py A|B : A: lines and soft shade from the grooves of the model alone. B: the drawing (sheet-lines.png) on the hair, the grooves where it is unsure. -> w/tex-A.png, w/tex-B.png. Only hair texels change.
from jj import *
from scipy.ndimage import distance_transform_edt as edt
from scipy.spatial import cKDTree
SRC='/home/claude/wt/out-heads/plain/j-tex.png';which=sys.argv[1];D=np.load('w/field.npz');h,p,n=(D[k] for k in('h','p','n'));m=np.load('w/hair.npy');H=load('joachim-head',tex=SRC);old=H.tex.copy();T=2048
fl={k:np.zeros((T,T),'f4') for k in('r12','r25','r60','r140')}
for k in fl:fl[k][h]=D[k]
P=p[m].astype(float);N=n[m].astype(float);g={k:v[m].astype(float) for k,v in fl.items()};med=np.median(old[m],0).astype(float);print('hair now B,G,R',med)
# a line where two locks meet: narrow and dark in the groove, a soft step of shade beside it
line=np.maximum(ss(.10,.26,g['r25']),ss(.16,.30,g['r60'])*ss(.03,.12,g['r25']));near=ss(.05,.30,g['r140']);INK=np.array([26,27,43.])
def grooves(base,a_line=.80,a_near=.20):
    c=base*(1-a_near*near)[:,None];return c+(INK-c)*(a_line*line)[:,None]
if which=='A':col=grooves(med*np.array([1.06,1.05,1.05])[None])
else:
    S=cv2.imread('sheet-lines.png',1);R0=cv2.imread('sheet-now.png',1);n0=627;K=3;NN=n0*K;at=np.array([-.010,1.5535,.022]);px=NN/.345;box=lambda i:(slice(i//2*n0,i//2*n0+n0),slice(i%2*n0,i%2*n0+n0));fw=[];see=[]
    for i,y in enumerate((0,90,180,-90)):
        im=cv2.resize(S[box(i)],(NN,NN),interpolation=cv2.INTER_CUBIC);r0=cv2.resize(R0[box(i)],(NN,NN),interpolation=cv2.INTER_CUBIC);R=rot(y);Y=(H.P-at)@R.T;Z,Q,B=ras(np.stack([Y[:,0]*px+NN/2,NN/2-Y[:,1]*px,Y[:,2]],1),H.F,NN,NN)
        # what the model shows as hair from here, with its own light: the drawing is bent onto that by a pixel or two
        uvp=(H.U[H.F[np.maximum(Q,0)]]*B[...,None]).sum(-2);mh=(samp(m.astype('f4')[...,None],uvp)[...,0]>.5)&(Q>=0)
        hue=im.astype(float);dh=(hue[...,2]-hue[...,0]>14)&(hue@LUM<150)&(hue[...,1]<hue[...,2]*.86);dh=cv2.morphologyEx(dh.astype('u1'),cv2.MORPH_OPEN,np.ones((5,5)))>0
        G=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)
        a8=lambda a:np.clip((G(a@LUM,2)-20)*1.5,0,255).astype('u1')
        f=cv2.calcOpticalFlowFarneback(a8(r0.astype(float)),a8(im.astype(float)),None,.5,3,45,4,7,1.5,cv2.OPTFLOW_FARNEBACK_GAUSSIAN);f=np.clip(G(f,9),-7,7);yy,xx=np.mgrid[0:NN,0:NN].astype('f4')
        w_=cv2.remap(im,xx+f[...,0],yy+f[...,1],cv2.INTER_CUBIC);d_=cv2.remap(dh.astype('u1'),xx+f[...,0],yy+f[...,1],cv2.INTER_NEAREST)>0
        a,b=d_&(Q>=0),mh;print(y,'overlap of hair before %.3f after %.3f, bent by px'%((dh&mh).sum()/(dh|mh).sum(),(d_&mh).sum()/(d_|mh).sum()),(np.hypot(f[...,0],f[...,1])[mh]/K).mean().round(2))
        # only the inside of the drawn hair: its colours are carried outwards over the edge, the line round it and the ground are left behind
        core=cv2.erode(d_.astype('u1'),cv2.getStructuringElement(2,(13,13)))>0;ii=edt(~core,return_distances=False,return_indices=True);fill=w_[ii[0],ii[1]];soft=cv2.GaussianBlur(fill,(0,0),2.5);w_=np.where(core[...,None],w_,soft)
        low=cv2.GaussianBlur(cv2.morphologyEx(w_,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(13,13))),(0,0),6)
        X=(P-at)@R.T;u=(X[:,0]*px+NN/2).astype('f4');v=(NN/2-X[:,1]*px).astype('f4');zi=cv2.dilate(Z.astype('f4'),np.ones((3,3)));zz=zi[np.clip(v.astype(int),0,NN-1),np.clip(u.astype(int),0,NN-1)];vis=X[:,2]>zz-.0025
        def g_(A,it=cv2.INTER_CUBIC):return np.concatenate([cv2.remap(A,u[None,j:j+30000]-.5,v[None,j:j+30000]-.5,it,borderMode=cv2.BORDER_REPLICATE)[0] for j in range(0,len(u),30000)]).astype(float)
        fc=np.clip((N@R.T)[:,2],0,1);sure=g_(cv2.GaussianBlur(cv2.dilate(d_.astype('u1'),np.ones((9,9))).astype('f4'),(0,0),2),1);wt=ss(.18,.50,fc)*fc**3*vis*ss(.3,.9,sure)*(1.15 if y==0 else 1.);fw.append((wt,g_(w_.astype('f4')),g_(low.astype('f4'))));see.append(w_)
        if len(sys.argv)>2:cv2.imwrite('w/p%d.jpg'%i,np.hstack([w_,np.where(mh[...,None],w_,r0)]))
    ws=np.stack([q[0] for q in fw],1);best=ws.argmax(1);so=np.sort(ws,1);top=so[:,-1]
    # tones flow into one another, lines come from one picture; near the border between two of them both would show, so they fade there and the grooves of the model draw
    wp=(ws/np.maximum(top,1e-9)[:,None])**4;wp/=wp.sum(1,keepdims=True)+1e-9;tone=sum(q[2]*wp[:,[i]] for i,q in enumerate(fw));ln=np.stack([q[1]-q[2] for q in fw],1)[np.arange(len(P)),best]
    lead=1-so[:,-2]/np.maximum(top,1e-9);keep=ss(.06,.34,lead)*ss(.08,.26,top);has=ss(.004,.06,top)
    # what no picture sees takes the tone beside it
    strong=top>.24;has=ss(.07,.24,top);good=strong;i_=np.flatnonzero(good)[::11];t=cKDTree(P[i_]);dd,j=t.query(P[~good],k=24);r=tone[i_][j];lm=r@LUM;o=np.argsort(lm,1)[:,6:16];tn=tone.copy();tn[~good]=np.take_along_axis(r,o[...,None],1).mean(1)*.3+np.median(tone[good],0)*.7;tone=tone*has[:,None]+tn*(1-has[:,None])
    k=med/np.median(tone[good],0);k=.35*k+.65*(med@LUM)/(np.median(tone[good],0)@LUM);print('seen by a picture %.2f, lines from it %.2f, tone brought back by'%(good.mean(),(keep>.5).mean()),k.round(2))
    drawn=(tone+ln*keep[:,None])*k
    # the model's grooves: all of them where the drawing is silent, a share where it speaks (there they only deepen what is drawn)
    al=.80*(1-keep)+.22*keep;c=drawn*(1-.16*near*(1-keep))[:,None];col=c+(np.minimum(INK,c)-c)*(al*line)[:,None]
out=old.astype('f4').copy();out[m]=col
# hair next to a texel that stays (skin, tie): no step wider than the texel
out=out.clip(0,255).round().astype('u1')
# margins of the islands, so that nothing old shines through at a seam
ii=edt(~h,return_distances=False,return_indices=True);dist=edt(~h);rim=(~h)&(dist<9);src=m[ii[0],ii[1]]&rim;out[src]=out[ii[0][src],ii[1][src]]
cv2.imwrite('w/tex-%s.png'%which,out);print('changed outside hair (on the model):',int((np.abs(out.astype(int)-old).max(-1)>0)[h&~m].sum()))
H.tex=out;V=[(0,0),(45,0),(90,0),(135,0),(180,0),(-135,0),(-90,0),(-45,0),(20,55),(180,45)]
grid([[view([H],y,q,.33,(0,1.565,0),900,light=.0,back=1.) for y,q in V[a:a+5]] for a in(0,5)],'w/look-%s.jpg'%which)
