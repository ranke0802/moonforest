# rcam.py : the camera of raw/r.py (24 degrees, 2.65 heights away, middle of the bounding box) with my own drawing; box = the untouched head's own
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import numpy as np,cv2;from hview import L,F,load
BG=(243,241,241)
def rshot(M,yaw,ref=None,px=1240,ss=2,crop=None,T=None,bg=BG):
    # crop: (cx,cy,size) in parts of the picture
    R=(ref if ref is not None else M)['P'];lo,hi=R.min(0),R.max(0);c=(lo+hi)/2;H=hi[1]-lo[1];a=np.radians(yaw);P=M['P']-c;D=2.65*H
    x=P[:,0]*np.cos(a)-P[:,2]*np.sin(a);z=P[:,0]*np.sin(a)+P[:,2]*np.cos(a);w=px*ss;C=crop or (.5,.5,1.);k=w/C[2]/2/np.tan(np.radians(12));d=D-z
    A=np.ascontiguousarray(np.c_[x/d*k+(.5-C[0])/C[2]*w+w/2,-P[:,1]/d*k+(.5-C[1])/C[2]*w+w/2,-d*1000],'f4');T=np.ascontiguousarray(M['T'] if T is None else T);Z=np.full(w*w,-9e9,'f4');im=np.zeros((w,w,3),'u1');im[:]=bg;I=np.ascontiguousarray(M['i'],'i4');uv=np.ascontiguousarray(M['uv'],'f4');L.orast(len(I),F(I),F(A),F(uv),F(T),T.shape[1],T.shape[0],w,w,F(Z),F(im));return cv2.resize(im,(px,px),interpolation=cv2.INTER_AREA)
def sheet(out,rows,S=640,yaws=(0,45,-45,90,-90),cy=.56,size=.52,q=88):
    # rows: (name, M, ref, T or None) or (name, [five pictures])
    from PIL import Image,ImageDraw,ImageFont;ft=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-DemiLight.ttc',26);im=Image.new('RGB',(S*len(yaws),(S+40)*len(rows)),(241,241,243));d=ImageDraw.Draw(im)
    for r,row in enumerate(rows):
        for k,y in enumerate(yaws):
            if isinstance(row[1],list):p=row[1][k]
            else:p=rshot(row[1],y,row[2],px=S,crop=(.52-.19*np.sin(np.radians(y)),cy,size),T=row[3] if len(row)>3 else None)
            if p is not None:im.paste(Image.fromarray(cv2.resize(p,(S,S),interpolation=cv2.INTER_AREA)[...,::-1]),(k*S,r*(S+40)+40))
        d.text((8,r*(S+40)+2),row[0]+'    '+' / '.join(f'{y}도' for y in yaws),font=ft,fill=(120,20,20))
    im.save(out,quality=q)
