// The words of the rocks' shader (new look, L1). The form of a rock lies as numbers in a small picture (ground-stones-grow.js): one mesh of nothing but corner numbers draws every form.
// aStone: x, y, z of its foot, turn · aSize: width, height, depth, where its form begins in the picture of forms · aKind: seed, kin (0 warm and dry .. 1 cool and wet), share of its pixels (ground-stones-place.js: below 0 those that the other level of detail leaves out), last metre it is drawn at
export const STONE_VERTEX_GLSL=`
void lgStone(float id,vec4 aStone,vec4 aSize,vec4 aKind){
 int k=(int(aSize.w+.5)+int(id+.5))*2;ivec2 at=ivec2(k%2048,k/2048);vec4 a=texelFetch(lgForms,at,0),b=texelFetch(lgForms,at+ivec2(1,0),0);
 float c=cos(aStone.w),s=sin(aStone.w);vec3 p=a.xyz*aSize.xyz;
 // in the snow a stone sinks in at its foot and has as much on its head
 if(aKind.x<9.)p.y-=lkSnow.y*.9*(1.-smoothstep(.30,.80,a.y));
 if(a.w>2.)p+=vec3(.030,0.,.018)*((a.w-2.)*sin(lkToward.w*1.7+dot(p,vec3(1.3,0.,.9))));vec3 n=normalize(b.xyz/aSize.xyz+vec3(0.,1e-5,0.));p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);
 vStoneP=p+aStone.xyz;vStoneN=n;bool great=aKind.x>9.;float side=great?floor(b.w*.5):0.,own=b.w-2.*side;vec2 h=vec2(cos(side*.19635),sin(side*.19635));vStoneM=vec2(great?own:normalize(p-vec3(0.,.12*aSize.y,0.)+1e-4).y,dot(vec2(c*h.x+s*h.y,c*h.y-s*h.x),normalize(lkToward.xz+1e-5)));
 vStoneK=vec4(great?(a.w>1.5?20.+own:aKind.x):aKind.x+b.w*.37,aKind.y,aKind.z>=0.?aKind.z*(1.-smoothstep(aKind.w*.86,aKind.w,distance(aStone.xyz,lkEye.xyz))):aKind.z,a.w);
 // how high over the ground, how high on the rock, and over which spot of the ground the same ray of the sun passes: there the shade of the crowns is known
 float up=vStoneP.y-lgStand(vStoneP.xz).x;vStoneL=vec4(up,a.y,vStoneP.xz-lkToward.xz/max(lkToward.y,.25)*max(up,0.));
 gl_Position=viewProjection*vec4(vStoneP,1.);
}
`;
export const STONE_FRAGMENT_GLSL=`
// Light on stone, small and great. Under a shut sky, where no sun tells the faces apart, the sky does: what looks up is light, a shoulder less, a wall about half, what hangs over dark, every face one of the four. In the sun a face is one
// tone. N: with the relief of the stone, n: the face's own slant, moss: how much of it is green, open: how much of the sky it sees
vec3 lgStoneLight(vec3 alb,float moss,vec3 N,vec3 n,float open,float sun_,vec3 v,float d,vec3 p){
 float band=lkBand(dot(N,lkToward.xyz)+.02),side=dot(normalize(n.xz+1e-4),normalize(lkToward.xz))*(1.-.7*abs(n.y));vec3 stuff=lgNight(lkLinear(alb)*mix(vec3(1.),mix(vec3(.66,.69,.73),lgRain(1.),moss),lkOut.w));
 // where no sun falls the planes part all the same: what turns towards it has the bright half of the sky, what turns away the dark one, in steps; a wall that leans back a little more than one that stands upright
 float part=.80+.20*smoothstep(-.66,-.60,side)+.18*smoothstep(-.36,-.30,side)+.18*smoothstep(.16,.22,side)+.12*smoothstep(.09,.13,abs(n.y))*step(0.,n.y);
 vec3 c=stuff*(lkSun.rgb*band*sun_*mix(1.,open,.5)+max(lkSky(mix(N,normalize(vec3(n.x*.4,-.60+.55*smoothstep(-.12,-.05,n.y)+.55*smoothstep(.28,.35,n.y)+.50*smoothstep(.68,.75,n.y),n.z*.4)),.55+.35*lkOut.w))*open*part,lkSky(normalize(vec3(n.x*.4,-.05,n.z*.4)))*.38));   // a cleft is dark, never a hole
 // wet stone: one crisp glint
 vec3 H=normalize(v/d+lkToward.xyz);float shine=lkOut.w*lgOn.z*(1.-moss);c+=lkSun.rgb*.40*shine*sun_*smoothstep(.0,.012,dot(N,H)-.955);
 if(lgWorm.w>.001)c+=lgWormLight(stuff,length(p-lgWorm.xyz),lgWorm.w);
 return c;
}
// Snow on a rock does not end where a face ends: it bulges over the edge (up: how far the rock as a whole, not this one face of it, looks up there) and lies round, and against the foot the wind has laid a drift (foot: metres over the
// ground, heap: how high it can lie). lgStoneUp: how level the snow finds the place; lgStoneUnder: whether nothing of the stone is to be seen, whatever its grain - then nothing of it is painted; lgStoneEnd: the snow on it, the air, the
// screen. sky: how open the place is above, fray: where the stone is hollow
float lgStoneUp(vec3 p,float up,float foot,float heap){return lkSnow.x>0.&&foot<heap*1.65?mix(up,1.,(1.-smoothstep(.0,heap*(.35+1.3*texture2D(lkTile,p.xz*.29+.71).r),foot))*min(1.,lkSnow.x*2.2)):up;}
bool lgStoneUnder(vec3 p,float up,float sky,out vec2 snow){snow=vec2(0.);if(lkSnow.x<.3||up<.62)return false;snow=lkSnowOn(p,vec3(0.,up,0.),sky,-.25);snow.y=min(1.,snow.y+.55);return snow.x>.995;}
vec3 lgStoneWhite(vec3 p,vec3 n,vec2 snow,float sun_,float sky){return lkSnowLit(p,normalize(n+vec3(0.,.9,0.)),snow,sun_,sky);}
vec3 lgStoneEnd(vec3 c,vec3 p,vec3 n,float up,float sky,float fray,float sun_){
 if(lkSnow.x>0.&&up>.30){vec2 snow=lkSnowOn(p,vec3(0.,up,0.),sky,fray);if(snow.x>.004)c=mix(c*(1.-.26*(1.-snow.y)),lgStoneWhite(p,n,snow,sun_,sky),snow.x);}
 return lkShow(lkAir(c,p));
}
// A great rock: one mass, painted in large strokes for whoever looks from the meadow and in small ones for whoever stands before it. No line along an edge and none from side to side: what divides it is its own clefts (kin.w: how open a
// place is to the sky), the dark stripes where water runs down, turf on the ledges, moss on what the sun does not reach.
vec3 lgGreatShade(vec3 p,vec3 n,vec4 kin,vec4 low,vec2 own){
 float seed=fract(floor(kin.x*64.)*.0113),open=kin.w;vec3 v=lkEye.xyz-p;float d=length(v),near=1.-smoothstep(12.,34.,d);
 float leaf_=lkShadeOn(vec3(low.z,p.y,low.w)).g,sun_=mix(lkThrough(vec3(low.z,p.y,low.w),leaf_),leaf_,.5)*lkClouds(low.zw)*max(smoothstep(-.62,-.44,own.y),open<1.5?smoothstep(.90,.97,open):0.);   // on the side away from the sun the ledges lie in the shade of their wall
 // --- a blade of a tuft: the meadow's own colours and light; a fern (tone from .75 on) deeper and cooler
 if(open>1.5){float t=open-2.,tone=kin.x-20.,leaf=step(.74,tone);vec3 up=normalize(vec3(n.x*.5,1.,n.z*.5)),stuff=lgNight(lkLinear(lgRow5(0,mix(.34+.24*tone,.05+.10*tone+.10*t,leaf)))*mix(vec3(1.),vec3(.84,1.,.86),leaf)*LG_TONE*mix(.66,1.14,t)*lgRain(1.));
  if(lkSnow.x>0.)stuff=mix(stuff,LK_SNOW,smoothstep(.0,.5,lkSnow.x)*(.25+.55*t));
  return lkShow(lkAir(stuff*(lkSun.rgb*lkBand(dot(up,lkToward.xyz)+.06)*sun_+lkSky(up)+lkSun.rgb*lgThrough(v/d,t)*sun_),p));}
 float sky=smoothstep(.10,.62,open),up=lgStoneUp(p,mix(n.y,max(n.y,own.x),.6)*1.06+.03,low.x,.42);vec2 white;if(lgStoneUnder(p,up,sky,white))return lkShow(lkAir(lgStoneWhite(p,n,white,sun_,sky),p));
 // --- the painted stone from three sides, in pieces as large as a man; near by once more, small, on the side one looks at
 vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;vec2 off=vec2(seed*7.3,fract(seed*13.7)*5.1);vec4 big=vec4(0.);vec3 rs=vec3(0.);float all=0.;
 if(w.x>.05){vec4 t=texture(lgLayers,vec3((p.zy+off)*vec2(.150,.118),4.));vec2 q=t.zw*2.-1.;big+=t*w.x;rs+=vec3(0.,q.y,q.x)*w.x;all+=w.x;}
 if(w.z>.05){vec4 t=texture(lgLayers,vec3((p.xy+off.yx)*vec2(.150,.118),4.));vec2 q=t.zw*2.-1.;big+=t*w.z;rs+=vec3(q.x,q.y,0.)*w.z;all+=w.z;}
 if(w.y>.05){vec4 t=texture(lgLayers,vec3((p.xz+off)*.135,4.));vec2 q=t.zw*2.-1.;big+=t*w.y;rs+=vec3(q.x,0.,q.y)*w.y;all+=w.y;}
 big=mix(vec4(.57,.5,.5,.5),big/all,lgOn.x);rs*=.55/all;float grain=big.x;
 if(near>.01){vec2 u=(w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy)*.47+off.yx;vec4 t=texture(lgLayers,vec3(u,4.));grain+=(t.x-.57)*.60*near*lgOn.x;vec2 q=(t.zw*2.-1.)*.8*near;rs+=w.x>w.y&&w.x>w.z?vec3(0.,q.y,q.x):w.y>w.z?vec3(q.x,0.,q.y):vec3(q.x,q.y,0.);}
 vec4 nB=mix(LG_FLAT,texture(lgNoise,lgMid(p.xz+vec2(p.y*.7,-p.y*.4))),lgOn.x),nC=mix(LG_FLAT,texture(lgNoise,lgFine(p.xz+vec2(p.y*.8,-p.y*.5))),lgOn.x);
 // --- its colour: broad fields of warm and cool grey, bleached above and darker towards its damp foot; pale lichen on what lies free; here and there a dark stripe where the rain runs down from a ledge; dark in the clefts
 float along=w.x>w.z?p.z:p.x,run=texture(lgNoise,vec2(along*.041+seed*3.,p.y*.0065+seed)).y,wall=1.-smoothstep(.30,.68,n.y),stripe=smoothstep(.590,.625,run+(nC.x-.5)*.16+(grain-.57)*.10)*smoothstep(.44,.56,nB.x+(low.y-.5)*.12)*wall*lgOn.x;
 vec3 alb=mix(lgRow4(17,.26+(big.y-.5)*.8+(nB.x-.5)*.5+(seed-.5)*.24),vec3(.640,.640,.622),.62)*mix(vec3(1.01,1.,.97),vec3(.89,.95,1.),clamp(kin.y+(nB.y-.5)*1.3,0.,1.))*(.52+.88*grain)*(.84+.28*smoothstep(.36,.60,big.y*.55+nB.x*.45))*mix(.90,1.04,low.y);
 alb=mix(alb,vec3(.76,.76,.70)*(.66+.52*grain),.34*smoothstep(.54,.62,nB.x*.70+nC.y*.30+(grain-.57)*.25)*smoothstep(.45,.80,open)*(1.-stripe));alb*=1.-(.20+.16*lkOut.w)*stripe;alb*=mix(1.,mix(.76,1.,smoothstep(.05,.55,open)),lgOn.w);
 // --- moss, painted into the stone: where the place is level and, thinning out, down the wall below it (own.x, worked out with the form), with the ragged edge of its own strokes and in three tones, the darkest at its rim; a thin
 // greenish coat besides on the side away from the sun and low down
 vec4 mo=mix(vec4(.47,.42,.5,.5),texture(lgLayers,vec3(p.xz*.92+vec2(p.y*.61,-p.y*.47),0.)),lgOn.x);
 float shady=.5-.5*dot(normalize(n.xz+1e-4),normalize(lkToward.xz)),foot=1.-smoothstep(.0,1.3,low.x),level=own.x*1.22+foot*.10+(nC.x-.5)*.80+(nB.y-.5)*.55+(mo.x-.47)*mix(.55,1.25,near),turf=smoothstep(.50,.57,level)*lgOn.x;
 float cover=n.y*.46+shady*.24+(nC.x-.5)*.55+(nB.x-.5)*.95+(.55-open)*.20+foot*.36+(kin.y-.4)*.12+(mo.x-.47)*mix(.45,1.1,near),moss=smoothstep(.44,.58,cover)*(1.-turf)*.90*lgOn.x;
 vec3 green=mix(vec3(.330,.372,.222),vec3(.520,.548,.325),clamp((mo.x-.47)*1.9+.42+n.y*.12+(nB.x-.5)*.6,0.,1.))*mix(vec3(1.),vec3(.86,.80,.88),lkSnow.z),grass=mix(mix(lgRow5(0,.06)*vec3(.80,.84,.76),lgRow5(0,.24+(nB.x-.5)*.3)*.97,smoothstep(.60,.66,level)),lgRow5(0,.42+(nB.x-.5)*.3)*1.04,smoothstep(.84,.92,level+(mo.x-.47)*.6));
 alb=mix(alb*(1.-.16*smoothstep(.40,.52,cover)*(1.-moss)),green,moss);alb=mix(alb,grass,turf);rs=mix(rs,vec3(mo.z*2.-1.,0.,mo.w*2.-1.)*.8,max(moss,turf)*lgOn.x);
 vec3 N=normalize(mix(n,vec3(n.x*.4,1.,n.z*.4),turf*.35)+rs*lgOn.y*mix(.40,.90,near)*(1.-.5*max(moss,turf)));
 return lgStoneEnd(lgStoneLight(alb,max(moss,turf),N,n,mix(1.,(.24+.76*smoothstep(.0,.80,open))*mix(.62,1.,smoothstep(-.02,.8,low.x)),lgOn.w),sun_,v,d,p),p,n,up,sky,(.57-grain)*1.1,sun_);
}
vec3 lgStoneShade(vec3 p,vec3 n,vec4 kin,vec4 low,vec2 own){
 if(kin.x>9.)return lgGreatShade(p,n,kin,low,own);
 float seed=fract(kin.x*.731),edge=kin.w;vec3 v=lkEye.xyz-p;float d=length(v),near=1.-smoothstep(16.,44.,d);
 // light and shade of the leaves lie softer on it than on the ground: half of it is only how much sun comes through
 float leaf_=lkShadeOn(vec3(low.z,p.y,low.w)).g,sun_=mix(lkThrough(vec3(low.z,p.y,low.w),leaf_),leaf_,.5)*lkClouds(low.zw);
 float sky=lkSnowSky(p),up=lgStoneUp(p,mix(n.y,own.x,.62*smoothstep(.16,.46,n.y)),low.x,.13);vec2 white;if(lgStoneUnder(p,up,sky,white))return lkShow(lkAir(lgStoneWhite(p,n,white,sun_,sky),p));
 // --- the painted stone from three sides; every rock looks at another part of it
 vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;vec2 off=vec2(seed*7.3,fract(seed*13.7)*5.1);vec4 rk=vec4(0.);vec3 rs=vec3(0.);
 if(w.x>.04){vec2 u=(p.zy+off)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.x;vec2 q=t.zw*2.-1.;rs+=vec3(0.,q.y,q.x)*w.x;}
 if(w.z>.04){vec2 u=(p.xy+off.yx)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.z;vec2 q=t.zw*2.-1.;rs+=vec3(q.x,q.y,0.)*w.z;}
 if(w.y>.04){vec2 u=(p.xz+off)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.y;vec2 q=t.zw*2.-1.;rs+=vec3(q.x,0.,q.y)*w.y;}
 rk/=step(.04,w.x)*w.x+step(.04,w.y)*w.y+step(.04,w.z)*w.z;
 // close by the same stone once more, three times as fine, on the side one looks at: grain and hair cracks instead of a blur
 float fine=1.-smoothstep(3.5,8.,d);if(fine>.01){vec2 u=(w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy)*1.31+off.yx;vec4 t=texture(lgLayers,vec3(u,4.));rk.x+=(t.x-.57)*.62*fine;vec2 q=(t.zw*2.-1.)*.55*fine;rs+=w.x>w.y&&w.x>w.z?vec3(0.,q.y,q.x):w.y>w.z?vec3(q.x,0.,q.y):vec3(q.x,q.y,0.);}
 rk=mix(vec4(.58,.06,.5,.5),rk,lgOn.x);
 vec4 nB=mix(LG_FLAT,texture(lgNoise,lgMid(p.xz+p.y*.7)),lgOn.x),nC=mix(LG_FLAT,texture(lgNoise,lgFine(p.xz+vec2(p.y*.8,-p.y*.5))),lgOn.x);
 // --- the stuff: its kin's colour, every bed a shade of its own, worn light at the edges, dirt in what is hollow
 vec3 alb=lgRow4(17,rk.y+(seed-.5)*.34)*mix(vec3(1.03,1.,.95),vec3(.86,.93,.98),kin.y)*(.46+.88*mix(.57,rk.x,.45+.55*near))*(.955+.09*fract(kin.x*3.17));
 // the beds it was laid down in: thin seams that run through the whole rock at one slant, now open, now shut
 float seam=p.y*2.3+dot(p.xz,vec2(cos(seed*40.),sin(seed*40.)))*.42+(nB.x-.5)*.9+(nC.x-.5)*.35+seed*9.,s1=abs(fract(seam)-.5),s2=abs(fract(seam*2.71+.3)-.5);
 float crack=(1.-smoothstep(.012,.045,s1))*smoothstep(.38,.60,nC.y)+(1.-smoothstep(.02,.08,s2))*.45*smoothstep(.50,.66,nB.y);alb*=(1.-.20*crack*near*(1.-w.y))*(.985+.035*step(.5,fract(floor(seam+.5)*.618)));
 alb*=1.+.17*edge*smoothstep(.42,.70,nC.y*.62+rk.x*.38+n.y*.10);
 // --- moss on what looks up and on the side the sun does not reach, thicker down where it is damp: cushions that begin in the seams, frayed by their own strokes, a dark rim where they lie on the stone. Olive, whatever the season
 vec4 mo=mix(vec4(.47,.42,.5,.5),texture(lgLayers,vec3(p.xz*.92+vec2(p.y*.61,-p.y*.47),0.)),lgOn.x);
 float shady=.5-.5*dot(normalize(n.xz+1e-4),normalize(lkToward.xz)),foot=1.-smoothstep(.0,.55,low.x),cover=n.y*.60+(nC.x-.5)*.50+(nB.y-.5)*.36+(.62-rk.x)*.34+crack*.10+shady*.20*(1.-low.y)+foot*.30+kin.y*.10-edge*.08+(mo.x-.47)*mix(.45,1.15,near),moss=smoothstep(.60,.80,cover),rim=smoothstep(.42,.62,cover)*(1.-moss);
 vec3 green=mix(vec3(.330,.372,.222),vec3(.520,.548,.325),clamp((mo.x-.47)*1.9+.46+n.y*.12+(nB.x-.5)*.5,0.,1.))*mix(vec3(1.03,1.,.94),vec3(.90,.98,.94),kin.y)*mix(vec3(1.),vec3(.86,.80,.88),lkSnow.z);alb=mix(alb*(1.-.20*rim*lgOn.x),green,moss*.93*lgOn.x);rs=mix(rs,vec3(mo.z*2.-1.,0.,mo.w*2.-1.)*.9,moss*lgOn.x);
 // the earth it stands in has splashed up on it
 alb=mix(alb,lgRow4(5,.15)*.82,(1.-smoothstep(.02,.26,low.x+(nC.x-.5)*.18))*.62*(1.-moss*.6));
 // where two faces meet a fine dark line, as if drawn; the air takes it away with the rest
 alb*=1.-.12*(1.-smoothstep(.0,1.3,abs(edge-.42)/max(fwidth(edge),.004)))*step(.02,edge)*(1.-moss)*(1.-lkAirOf(p).w)*lgOn.x;
 float open=mix(1.,mix(.44,1.,smoothstep(-.02,.62,low.x))*(.86+.14*rk.x*1.6),lgOn.w);
 return lgStoneEnd(lgStoneLight(alb,moss,normalize(n+rs*lgOn.y*near*mix(.95,.40,moss)),n,open,sun_,v,d,p),p,n,up,sky,(.58-rk.x)*.8*near,sun_);
}
`;
