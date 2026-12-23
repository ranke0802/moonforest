# eyelids.py : closed and half-closed eyes for the two, out of their own painted faces (user 2026-12-23: "대기 상태일 때 이런 생체반응"). The eyes are painted on the
# face, so a lid is a small sheet lying on it: the skin between lash and crease drawn down over the eye, the lash line moved along. Writes
#   eyelids.json  : for each eye a grid of points and normals in the space of the Head joint, WebP atlas: frames across, eyes down.
# GLBs as given; change the curves below when a new head has other eyes (they are millimetres from the front, see /tmp/lid-*.png).
import sys,json,cv2,numpy as np
from facelayer import load,layer
from scipy.interpolate import PchipInterpolator as Pc
FRAMES=(.36,.70,1.0);CELL=(224,152)
SPEC={
 'elena':dict(file=sys.argv[1],unit=1,strip=.55,tip=61.0,mirror=0.0,box=(13.5,64.5,461.,496.),base=1000,z=.03,
  U=[(16.6,476.2),(18,477.8),(20,481),(23,484.6),(27,487.3),(32,488.9),(38,489.6),(44,489.1),(49,487.3),(54,484.6),(59,481.9),(63,480.4)],
  h=[(16.6,.3),(18,.8),(21,1.3),(27,1.45),(38,1.35),(46,1.6),(52,2.1),(56,2.0),(59.4,1.1),(60.6,.1),(63,.05)],
  L=[(16.6,475.5),(20,474),(25,470),(30,467.6),(36,467),(42,467),(47,468.8),(52,473),(55,477.5),(58,481),(63,480)],
  K=[(16.6,484.6),(20,489),(27,492.6),(33,493.3),(38,493.5),(46,493.1),(52,492.2),(58,489.4),(63,485.4)],
  C=[(16.6,475.4),(19,473.6),(23,471.6),(28,470.0),(36,469.0),(44,469.6),(50,471.7),(55,474.6),(59,477.7),(63,480.6)]),
 'joachim':dict(file=sys.argv[2],unit=100,same=True,strip=.30,tip=49.4,mirror=-2.4,box=(8.,54.,512.,541.),base=1000,z=.075,
  U=[(12.2,524.6),(14,526.4),(17,529),(20.5,530.9),(26,532.1),(32,532.6),(38,532.4),(42,531.2),(48,530.1),(52,529.6)],
  h=[(12.2,.3),(14,.8),(18,1.2),(26,1.3),(34,1.35),(40,1.4),(44,1.0),(47.5,.6),(48.8,.1),(52,.05)],
  L=[(12.2,524.4),(16,524.2),(20,523.2),(25,522.0),(30,521.5),(36,522.1),(40,524.4),(43,528),(48,529.6),(52,529.4)],
  K=[(12.2,528.4),(16,531.4),(21,533.4),(27,534.6),(33,535.0),(38,535.0),(42,534.4),(47,533.6),(52,532.4)],
  C=[(12.2,524.4),(15,523.8),(20,523.0),(26,522.5),(32,522.4),(38,523.3),(42,525.0),(46,527.2),(49,528.8),(52,529.6)])}
SS=4   # painted finer, then brought down
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def lid(s,side,M):
    x0,x1,y0,y1=s['box'];w,h=CELL[0]*2,CELL[1]*2;kx,ky=w/(x1-x0),h/(y1-y0)
    # the face straight on, for this eye with its nose side to the left
    m=s['mirror'];X0,X1=(x0,x1) if side>0 else (2*m-x1,2*m-x0);k=10;c,Z,N,_=layer(M,X0/1000,X1/1000,(s['base']+y0-3)/1000,(s['base']+y1+3)/1000,k,s['z']);
    if side<0:c,Z,N=c[:,::-1],Z[:,::-1],N[:,::-1]
    from scipy.ndimage import distance_transform_edt as edt
    no=~np.isfinite(Z);q_=edt(no,return_distances=False,return_indices=True);Z,N=Z[q_[0],q_[1]],N[q_[0],q_[1]]
    fn={q:Pc(*zip(*s[q])) for q in 'UhLKC'};lo,hi=s['U'][0][0],s['U'][-1][0]
    gx,gy=np.meshgrid(x0+(np.arange(w)+.5)/kx,y1-(np.arange(h)+.5)/ky);cx=np.clip(gx,lo,hi);U,H,L,K,C=(fn[q](cx) for q in 'UhLKC')
    at=lambda X,Y:cv2.remap(c,((X-x0)*k-.5).astype('f4'),((s['base']+y1+3-(s['base']+Y))*k-.5).astype('f4'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f4')
    out=[]
    for f in FRAMES:
        Y=U+(C-U)*f;thin=1-.18*f;hh=H*thin
        # skin: the strip over the lash, its colours evened out along the eye, and the skin under the eye with it (towards the outer corner only that)
        a=U+H+1.0;room=np.clip((K-.6-a)/1.2,0,1);t=np.clip((gy-(Y+hh))/np.maximum(K-.2-(Y+hh),.05),0,1);strip=at(gx,a+np.maximum(K-.7-a,0)*t);keep=(room*(1-ss(hi-14,hi-8,gx))*ss(lo+1,lo+5,gx)).astype('f4')
        blur=lambda q,x,y:cv2.GaussianBlur(q.astype('f4'),(0,0),sigmaX=x,sigmaY=y);low=blur(at(gx,L-3.6),34,8);strip=blur(strip*keep[...,None],26,5)/np.maximum(blur(keep,26,5),1e-3)[...,None];w=(blur(keep,20,3)*s['strip'])[...,None];skin=(low*(1-w)+strip*w)*(1-.085*np.exp(-np.maximum(gy-Y-hh,0)/2.4)*f)[...,None]
        # into what is painted above the old lash, once that is behind us
        edge=U+H*1.05+.9;top=at(gx,gy);near=(ss(0,1,(gy-edge)/np.maximum(K-edge,.5)))[...,None];img=skin*(1-near)+top*near
        lash=at(gx,U+(gy-Y)/thin);d=np.abs(gy-Y);on=((1-ss(hh-.35,hh+.45,d))*(1-ss(s['tip']-1.6,s['tip']-.2,gx)))[...,None];ink=np.minimum(lash,skin);
        # under the lash line the painted iris would come along: only what is as dark as the lash itself
        core=np.array([26,22,34],'f4') if M['who']=='elena' else np.array([22,20,24],'f4');ink=np.where((gy<Y)[...,None],core+(ink-core)*.25,ink);img=img*(1-on)+ink*on
        alpha=ss(-.35,.25,gy-(Y-hh))*(1-ss(-.5,.35,gy-K))
        if f>.9:
            # shut: what is left of the lower line goes under skin too
            u=ss(-.3,.5,gy-(np.minimum(L,Y)-2.0));under=gy<Y-hh*.4;img=np.where(under[...,None],img*on+low*(1-on),img);alpha=np.maximum(alpha,np.where(under,u,0))
        alpha*=ss(lo+.1,lo+1.5,gx)*(1-ss(hi-2.0,hi-.2,gx));o=np.dstack([np.clip(img,0,255),alpha*255]);out.append(o)
    # the sheet: the face's own triangles there, cut to the picture's edges, so it lies on the face exactly
    ids,ct=np.unique(M['ID'][30:-30],return_counts=True);ids=ids[ids>=0];P,NN,UV,I=[],[],[],[];seen={}
    by0,by1=(s['base']+y0)/1000,(s['base']+y1)/1000;bx0,bx1=X0/1000,X1/1000
    for t in ids:
        poly=[np.r_[M['P'][q],M['N'][q]] for q in M['F'][t]]
        for ax,lim,sg in((0,bx0,1),(0,bx1,-1),(1,by0,1),(1,by1,-1)):
            out_=[]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                da,db=(a[ax]-lim)*sg,(b[ax]-lim)*sg
                if da>=0:out_.append(a)
                if da*db<0:out_.append(a+(b-a)*(da/(da-db)))
            poly=out_
            if len(poly)<3:break
        if len(poly)<3:continue
        ix=[]
        for v in poly:
            key=tuple(np.round(v[:3]*1e5).astype(int))
            if key not in seen:
                seen[key]=len(P);n=v[3:]/(np.linalg.norm(v[3:])+1e-9);P.append(v[:3]);NN.append(n);u=(v[0]-bx0)/(bx1-bx0);UV.append([u if side>0 else 1-u,(by1-v[1])/(by1-by0)])
            ix.append(seen[key])
        for q in range(1,len(ix)-1):
            if len({ix[0],ix[q],ix[q+1]})==3:I.append([ix[0],ix[q],ix[q+1]])
    print('sheet',len(P),'corners',len(I),'triangles');return c,out,np.array(P),np.array(NN),np.array(UV),np.array(I)
if __name__=='__main__':
    data={}
    for who,s in SPEC.items():
        M=load(s['file']);M['P']=M['P']*s['unit'];M['who']=who;hd=next(i for i,n in enumerate(M['names']) if n.endswith(':Head'));ib=M['ib'][hd];eyes=[];rows=[];look=[]
        for side in (1,-1):
            c,fr,P,N,UV,I=lid(s,side,M);P=P+N*.0004;p=(np.c_[P/s['unit'],np.ones(len(P))]@ib.T)[:,:3];n=N@np.linalg.inv(ib[:3,:3]);n/=np.linalg.norm(n,axis=1,keepdims=True)
            eyes.append(dict(p=[float('%.5g'%v) for v in p.ravel()],n=np.round(n,2).ravel().tolist(),u=np.round(UV,4).ravel().tolist(),i=I.ravel().tolist()))
            if s.get('same') and side<0:fr=first   # one eye painted well does for both
            first=fr;cells=[cv2.resize(f.astype('f4'),CELL,interpolation=cv2.INTER_AREA) for f in fr];rows.append(np.hstack(cells))
            x0,x1,y0,y1=s['box'];base=cv2.resize(c[30:-30],(CELL[0]*2,CELL[1]*2),interpolation=cv2.INTER_AREA);look.append(np.hstack([base]+[(base*(1-f[...,3:]/255)+f[...,:3]*f[...,3:]/255).astype('u1') for f in fr]))
        A=np.vstack(rows).clip(0,255).astype('u1');cv2.imwrite(f'{who}-lids.webp',A,[cv2.IMWRITE_WEBP_QUALITY,95]);cv2.imwrite(f'/tmp/lid-{who}.png',np.vstack(look));data[who]=dict(frames=len(FRAMES),eyes=eyes);print(who,A.shape)
    json.dump(data,open('eyelids.json','w'),separators=(',',':'),allow_nan=False)
