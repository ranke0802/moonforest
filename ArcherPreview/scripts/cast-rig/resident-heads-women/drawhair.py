# drawhair.py NAME stage [--look] : what strands.py read, painted: base tone, shade in two steps between and under the locks, strokes along them, a broken band of shine. w/NAME-STAGE.png -> w/NAME-STAGE-drawn.png
from base import *
import pickle
try:from people import P as PEOPLE
except ImportError:PEOPLE={}
who,stage=sys.argv[1:3];C=PEOPLE.get(who) or __import__('cast').CAST[who];O=HERE+'/w/'+who;L=dict(np.load(O+'-%s-lines.npz'%stage));hair=L['hair'];T=hair.shape[0]
D=dict(base=None,shade=(.86,.80,.745),deep=(.70,.61,.53),deep_a=.8,jag=.035,stroke=(.70,.61,.53),light=(1.075,1.10,1.13),edge=(.12,.155),low=(.25,.31),strokes=.075,soft=.05,stroke_a=.62,shine=(.60,.115),shine_a=.85,tone=.055);D.update(C.get('hairdraw',{}))
pic=cv2.imread(O+'-%s.png'%stage);c0=pic[...,::-1].astype(float);old=c0[hair];base=np.array(D['base'] if D['base'] is not None else np.median(old,0),float);print('tone of the hair R,G,B',base.round())
fine,mid,wide,d6,d14,d32,n,x=(L[k].astype(float) for k in('fine','mid','wide','d6','d14','d32','n','x'))
q=lambda v:np.percentile(v,(50,75,90,97)).round(3);print('d6',q(d6),'d14',q(d14),'d32',q(d32))
def paint(base,fine,mid,wide,d6,d14,d32,ny,D=D):
    c=np.broadcast_to(base,(len(fine),3)).copy();mul=lambda k,a:c*(1-a[:,None])+c*np.array(k)*a[:,None]
    c*=(1+D['tone']*2*(mid*.6+wide*.4-.5))[:,None]
    s=d14*.75+d32*.45+(.5-mid)*D['jag'];s1=ss(D['edge'][0],D['edge'][1],s);s2=ss(D['low'][0],D['low'][1],s)*D['deep_a'];c=mul(D['shade'],s1);c=c*(1-s2[:,None])+np.minimum(c,base*np.array(D['deep']))*s2[:,None]
    # strokes: thin, more of them where the shade begins, none in the light
    lim=D['strokes']*(.55+1.1*ss(.03,.12,s))*(.35+1.3*(wide<.5));k=ss(lim+D['soft']*.5,lim*.35,fine)*D['stroke_a']*(1-.45*s2);c=c*(1-k[:,None])+np.minimum(c,base*np.array(D['stroke']))*k[:,None]
    hi=ss(.93,.985,fine)*(1-s1)*.45
    h,wd=D['shine'];e=np.abs(ny-h+(mid-.5)*.20+(fine-.5)*.10)/(wd*(.35+.9*wide));sh=ss(1.,.82,e)*(1-s1)*D['shine_a']*(1-.7*k);hi=np.maximum(hi,sh);c=c*(1-hi[:,None])+np.minimum(c*np.array(D['light'])*1.02,252)*hi[:,None]
    g=ss(.20,.34,d6)*.8;c=c*(1-g[:,None])+np.minimum(c,base*np.array(D['deep'])*.86)*g[:,None];return c
c=paint(base,fine,mid,wide,d6,d14,d32,n[:,1]);out=c0.copy();out[hair]=c;m=cv2.GaussianBlur(hair.astype('f4'),(0,0),.6)[...,None]*hair[...,None];out=c0*(1-m)+out*m
# round the islands of hair
from scipy.ndimage import distance_transform_edt as edt
h=pickle.load(open(O+'-%s.pkl'%stage,'rb'));p=h['parts']['head'];Q=ras(np.c_[p['U']*T,np.zeros(len(p['U']))],p['F'],T,T)[1];hit=Q>=0;d_,ii=edt(~hit,return_indices=True);rim=(~hit)&(d_<7)&hair[ii[0],ii[1]];out[rim]=out[ii[0][rim],ii[1][rim]]
cv2.imwrite(O+'-%s-drawn.png'%stage,out[...,::-1].clip(0,255).round().astype('u1'))
if '--look' in sys.argv:
    x_=M_();x_.__dict__.update(p);t=cv2.imread(O+'-%s-drawn.png'%stage);A=((0,0),(45,0),(90,0),(180,0),(-120,10));R=[];z=float(sys.argv[sys.argv.index('--span')+1]) if '--span' in sys.argv else .36;a=(0,1.70,.03) if who!='halian' else (0,1.68,0)
    if '--fields' in sys.argv:
        for k in('fine','mid','d14','d32'):f=np.full((T,T,3),128,'u1');v=L[k];f[hair]=(np.clip(v/(1 if k in('fine','mid') else .4),0,1)*255)[:,None];x_.tex=f;R.append([view([x_],y,u,z,a,520 if z>.3 else 900,light=0,back=1.) for y,u in A])
    x_.tex=t;R.append([view([x_],y,u,z,a,520 if z>.3 else 900,light=0,back=1.) for y,u in A]);grid(R,'/home/claude/agents/heads/draw.jpg')
