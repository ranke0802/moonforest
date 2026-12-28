# mouth-measure.py PNGS OUT.json NAME… : the mouths of the sheets as they are in the game, measured in the picture itself and not taken from what softmouth.py meant to draw (user 2026-12-28:
# "군타 입모양 왜케 기괴하지": as wide as his smiling line, a red band, a tongue that filled it). PNGS: src/v03/models/cast-faces/*.ktx2 unpacked. Written for tests/v04-mouths.test.js, which holds the
# limits; `sheet` says which picture was measured, so that a new one is not passed by old numbers.
#   shut: width of the shut line, mm. Of each mouth: width against that; tall, mm; teeth, tongue: how much of its height they take in the middle; dark: how much of its inside is darker than half
#   the skin; red: how far its red stands over green and blue, 0..1, the reddest tenth of the inside.
import sys,os,json,hashlib
import numpy as np,cv2
import softmouth as S
LUM=np.array([.114,.587,.299])
def measure(k,png):
    d=S.sheet(k)[0];im=cv2.imread(png+'/'+k+'.png',-1);mouth,tilt,box=S.numbers(k);ground,al,skin=S.without([S.cellof(d,im,v) for v in('E','O','e')]);light=float(skin@LUM);out={}
    for v in S.SHAPES:
        if v not in d['cells']['mouth']:continue
        c=S.cellof(d,im,v)[...,:3];h,w=c.shape[:2];K=w/(box[1]-box[0]);b=cv2.resize(c,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC);q=b@LUM;near=np.zeros(q.shape,bool);y,x=np.mgrid[0:h*4,0:w*4]/(4*K);x=x+box[0]-mouth[0];y=box[3]-y-mouth[1];near=(np.abs(x)<mouth[2]*.95)&(np.abs(y)<mouth[2]*.9)
        n,lab,st,_=cv2.connectedComponentsWithStats(((q<light*.62)&near).astype('u1'));i=1+int(np.argmax([s[4] if (lab[(np.abs(x)<2)&(np.abs(y)<6)]==j).any() else 0 for j,s in enumerate(st[1:],1)]));m=(lab==i).astype('u1');pts=cv2.findNonZero(m);hole=np.zeros_like(m)
        # the row of teeth is as light as the skin: what lies between lip and lip belongs to the mouth
        for col in np.flatnonzero(m.any(0)):r=np.flatnonzero(m[:,col]);hole[r[0]:r[-1]+1,col]=1
        xs=np.flatnonzero(hole.any(0));inner=cv2.erode(hole,np.ones((5,5)))>0;inner=inner if inner.sum()>40 else hole>0;mid=int(round((xs[0]+xs[-1])/2));col=slice(mid-2,mid+3);ys=np.flatnonzero(hole[:,mid]);H=len(ys);line=q[:,col].mean(1)[ys[0]:ys[-1]+1];red=b[:,col,2].mean(1)[ys[0]:ys[-1]+1]
        teeth=(line>light*.62).sum()/H;low=red[int(H*.45):];deep=np.median(red[int(H*.45):int(H*.62)+1]) if H>12 else 0;tongue=(low>deep*1.17).sum()/H if S.SHAPES[v].get('tongue') else 0;p=b[inner];ex=(p[:,2]-p[:,:2].mean(1))/255;dull=q[inner]<light*.5
        out[v]=dict(width=round(float((xs[-1]-xs[0]+1)/(4*K)/(2*mouth[2])),3),tall=round(H/(4*K),1),teeth=round(float(teeth),3),tongue=round(float(tongue),3),dark=round(float(dull.mean()),3),red=round(float(np.percentile(ex[q[inner]<light*.62],90)),3))
    return dict(sheet=hashlib.sha256(open(S.SRC+'models/cast-faces/'+k+'.ktx2','rb').read()).hexdigest()[:16],shut=round(2*mouth[2],1),mouths=out)
if __name__=='__main__':
    png,to,*names=sys.argv[1:];all_=json.load(open(to)) if os.path.exists(to) else {}
    for k in names:all_[k]=measure(k,png)
    open(to,'w').write('{\n'+',\n'.join(' '+json.dumps(k)+':'+json.dumps(all_[k],separators=(',',':')) for k in sorted(all_))+'\n}\n')
