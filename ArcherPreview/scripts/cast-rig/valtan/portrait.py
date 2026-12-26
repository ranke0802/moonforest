import numpy as np,cv2;from PIL import Image
ss=lambda a,c,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(c-a),0,1));G=lambda a,s:cv2.GaussianBlur(np.asarray(a,'f4'),(0,0),s)
src=Image.open('/home/claude/review/fix14/keep/foster-father.webp');A=np.array(src.convert('RGBA')).astype(float);im=A[...,:3];H,W=im.shape[:2];Y,X=np.mgrid[0:H,0:W];L=np.array([.299,.587,.114]);lum=im@L
s=cv2.bilateralFilter(im.astype('u1'),9,28,7).astype(float);r,g,b=s[...,0],s[...,1],s[...,2];t=s.sum(-1)+1e-6;rs,gs,bs=r/t,g/t,b/t;sl=s@L
def poly(p):m=np.zeros((H,W),'u1');cv2.fillPoly(m,[np.array(p,'i4')],1);return m>0
def clean(m,o=3,c=7,soft=1.1):m=cv2.morphologyEx(m.astype('u1'),cv2.MORPH_CLOSE,np.ones((c,c)));m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((o,o)));return np.clip(G(m,soft),0,1)
scarfR=poly([(300,300),(360,250),(404,262),(424,302),(440,330),(556,256),(575,254),(632,262),(740,345),(725,372),(610,470),(605,665),(445,665),(462,500),(300,440)]);headR=poly([(290,0),(620,0),(620,250),(575,252),(560,250),(552,262),(545,250),(540,140),(380,130),(372,215),(395,260),(300,260)])
beardR=poly([(383,195),(394,195),(402,232),(420,248),(440,232),(500,226),(520,236),(532,215),(534,160),(552,165),(552,250),(522,300),(476,320),(430,300),(398,262)])
brow=poly([(380,162),(432,158),(436,172),(384,186)])|poly([(456,158),(500,144),(522,150),(524,160),(460,176)])
ear=poly([(548,150),(572,160),(572,205),(560,240),(551,238),(552,190)]);hair=headR&(sl<150)&~((rs>.425)&(sl>112))&~ear
skinc=(rs>.415)&(sl>125);beard=beardR&~skinc&(sl<150)
neck=poly([(420,286),(436,312),(476,316),(520,296),(546,262),(552,240),(560,262),(559,303),(520,327),(432,366),(422,340)]);olive=scarfR&(gs>.305)&(bs<.300)&~((sl>150)&(bs>.275))&~neck
vestR=poly([(250,395),(300,340),(420,440),(480,470),(560,470),(590,440),(700,350),(745,340),(770,370),(700,480),(650,520),(690,745),(480,745),(390,745),(295,745),(280,560)])
purple=(gs<.300)&(bs>.262)&(sl<150);vest=purple&vestR;sash=purple&(Y>725)&(X>290)&(X<760)
arm=poly([(95,700),(130,560),(190,440),(262,390),(300,500),(312,690),(290,790),(210,790),(120,800)])|poly([(640,480),(700,390),(760,365),(810,410),(800,600),(770,635),(650,625)])|poly([(372,480),(470,480),(470,600),(505,640),(505,745),(372,745)])
shirt=arm&(sl>120)&(rs<.418)&(bs>.262)
M={k:clean(v) for k,v in dict(hair=hair,beard=beard,olive=olive,vest=vest,sash=sash,shirt=shirt).items()};M['brow']=np.clip(G(brow&(sl<118),.9),0,1)
rb=G(im[...,2]/(im.sum(-1)+1e-6),.6);rr=G(im[...,0]/(im.sum(-1)+1e-6),.7);fl=ss(.424,.436,rr)*ss(118,140,G(lum,.7));M['hair']*=1-fl;M['beard']*=1-fl*.9;M['olive']*=1-fl*poly([(405,270),(570,235),(570,330),(430,372),(405,330)]);rl=G(lum,.5);gm=cv2.medianBlur(np.clip(lum,0,255).astype('u1'),21).astype(float);gold=np.maximum(ss(.262,.245,rb),ss(1.18,1.38,rl/np.maximum(gm,1))*ss(-.006,-.02,rb-cv2.medianBlur(rb.astype('f4'),5)*0-.285))*(lum>70);M['vest']*=1-gold;M['sash']*=1-gold;lipz=poly([(444,248),(506,243),(507,254),(444,258)])&(G(im[...,0]/(im.sum(-1)+1e-6),.8)>.40);M['beard']*=1-G(lipz,.8);M['hair']*=(1-M['beard'])*(1-M['olive']);M['olive']*=(1-M['beard'])
if __name__=='__main__':
    out=im.copy()
    def dye(w,c,k,con=1.):
        global out;ref=np.median(lum[w>.8]);out=out*(1-w[...,None])+(np.array(c,float)*((lum/ref)**con)[...,None]).clip(0,255)*w[...,None]*1.
    dye(M['vest'],(47,53,67),1,1.);dye(M['sash'],(98,50,40),1,1.);dye(M['olive'],(112,46,44),1,1.05);dye(M['shirt'],(190,174,152),1,1.25)
    for k,lift in(('hair',np.clip(.05+.42*ss(1.0,0,np.minimum(np.hypot((X-385)/34,(Y-195)/60),np.hypot((X-560)/30,(Y-190)/62))),0,1)),('beard',np.clip(.14+.3*ss(255,312,Y),0,1)),('brow',np.full((H,W),.05))):
        w=M[k][...,None];l=lift[...,None];base=np.stack([lum*1.0,lum*1.005,lum*1.012],-1);tone=(base*1.02+6)*(1-l)+(base*1.40+44)*l;out=out*(1-w)+tone.clip(0,240)*w
    # the cut: over his left brow and on the cheek, not on the eye; two thin lines on the forehead
    big=4;Q=cv2.resize(out.astype('f4'),None,fx=big,fy=big,interpolation=cv2.INTER_CUBIC)
    def stroke(p,wd,col,a):
        global Q;from scipy.interpolate import PchipInterpolator as Pc;p=np.array(p,float);k=np.linspace(0,1,len(p));t=np.linspace(0,1,400);c=np.stack([Pc(k,p[:,0])(t),Pc(k,p[:,1])(t)],1);m=np.zeros(Q.shape[:2],'f4')
        for (x,y),u in zip(c,t):cv2.circle(m,(int(round(x*big*16)),int(round(y*big*16))),int(round(max(.4,wd*big/2*np.sin(np.pi*min(max(u*.94+.03,0),1))**.6)*16)),1.,-1,cv2.LINE_AA,4)
        m=G(m,1.2)[...,None]*a;Q=Q*(1-m)+np.array(col,'f4')*m
    for p in([(506.5,128),(510,139),(512.5,150),(514,160)],[(515.6,184),(516.4,194),(515.2,206)]):
        stroke([(x+1.6,y) for x,y in p],2.0,(168,108,80),.5);stroke(p,3.3,(240,200,176),.95)
    stroke([(424,135),(450,130),(478,130)],1.1,(172,112,84),.5);stroke([(430,144),(452,139.5),(474,139)],.9,(172,112,84),.35)
    out=cv2.resize(Q,(W,H),interpolation=cv2.INTER_AREA);o=np.dstack([out.clip(0,255),A[...,3]]).round().astype('u1');Image.fromarray(o).save('v/foster.png');o=Image.fromarray(o);q=90
    while True:
        o.save('v/foster-father.webp',quality=q,method=6);import os;z=os.path.getsize('v/foster-father.webp')
        if z<=206862:break
        q-=2
    print(q,z)
    bg=lambda i:(lambda p:p.convert('RGB'))(Image.alpha_composite(Image.new('RGBA',i.size,(250,248,248,255)),i));c=Image.new('RGB',(W*2,H));c.paste(bg(src.convert('RGBA')),(0,0));c.paste(bg(Image.open('v/foster-father.webp').convert('RGBA')),(W,0));c.save('v/p.jpg',quality=92)
