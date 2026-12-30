// The paint of the hall (act4b-hall.js): sky, stone, floor, figures. Colours are finished here, as they stand on the screen: no fog, no light and no weather of the map is in them.
//   eye     where the lens is; moon: the way from it to the moon
//   how     x the moon's radius (radians), y seconds, z its light 0..1, w the height of the floor in the world
//   grain   soft noise that repeats, one number
const HEAD=`precision highp float;uniform vec3 eye;uniform vec3 moon;uniform vec4 how;uniform sampler2D grain;
float g1(vec2 p){return texture2D(grain,p).r;}
vec3 show(vec3 c){return pow(max(c,vec3(0.)),vec3(.4545));}
`;
export const PLAIN_VS=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 color;uniform mat4 world;uniform mat4 viewProjection;varying vec3 vP;varying vec3 vN;varying vec4 vC;
void main(){vec4 p=world*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(world)*normal);vC=color;gl_Position=viewProjection*p;}`;
export const SKY_VS='precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 vD;void main(){vD=position;gl_Position=viewProjection*vec4(position*90.+eye,1.);gl_Position.z=gl_Position.w*.99999;}';
const SKY=`vec3 sky(vec3 d){
 float a=acos(clamp(dot(d,moon),-1.,1.)),up=clamp(d.y*1.15+.12,0.,1.),off=max(0.,a-how.x);
 vec3 col=mix(vec3(.105,.080,.165),vec3(.018,.018,.044),smoothstep(0.,.72,up));
 return col+vec3(.29,.25,.43)*exp(-off*4.4)*.54*how.z+vec3(.62,.54,.78)*exp(-off*19.)*.30*how.z;}
`;
export const SKY_FS=HEAD+SKY+`varying vec3 vD;
void main(){
 vec3 d=normalize(vD),col=sky(d),t=normalize(cross(vec3(0.,1.,0.),moon)),b=cross(moon,t);vec2 q=vec2(dot(d,t),dot(d,b))/sin(how.x);float r=length(q),w=max(.004,fwidth(r)*1.2);
 // its own face: two seas and a little grain, a shade toward the rim
 float sea=g1(q*.115+vec2(.31,.62))*.60+g1(q*.29+vec2(.7,.1))*.30+g1(q*.9+.4)*.10,one=smoothstep(.470,.500,sea),two=smoothstep(.560,.590,sea);
 vec3 face=mix(vec3(.985,.962,.905),vec3(.885,.850,.850),one*.75);face=mix(face,vec3(.790,.745,.790),two*.70);face*=1.-.13*smoothstep(.55,1.,r)*r;
 float inside=dot(d,moon)>0.?1.-smoothstep(1.-w,1.+w,r):0.;
 col=mix(col,face*how.z+col*(1.-how.z),inside);
 // thin cloud that goes by, before the moon too, lit where it is near it
 vec2 e=vec2(atan(d.x,d.z)*.42,d.y*1.9);float n=g1(e*vec2(.55,.9)+vec2(how.y*.0021,0.))*.6+g1(e*vec2(1.7,2.6)+vec2(how.y*.0037,.3))*.4,veil=smoothstep(.52,.80,n)*smoothstep(-.02,.10,d.y);
 vec3 lit=mix(vec3(.14,.115,.21),vec3(.60,.54,.70),exp(-max(0.,acos(clamp(dot(d,moon),-1.,1.))-how.x*.7)*5.));
 col=mix(col,lit,veil*mix(.46,.26,inside));
 gl_FragColor=vec4(col,1.);
}`;
// The air between: far things lie in a violet haze that is thickest over the floor, and pale toward the moon.
const AIR=`vec3 air(vec3 c,vec3 p,float much){float d=length(p-eye),h=max(0.,p.y-how.w),k=(1.-exp(-d*.021))*(.35+.65*exp(-h*.16))*much,near=pow(max(0.,dot((p-eye)/max(d,.001),moon)),7.);return mix(c,mix(vec3(.082,.066,.135),vec3(.250,.212,.350),near),k);}
`;
// color: r how far below or behind the lit edge (metres x 4), g what it is (0 the face of a step, .25 its tread, .5 a pillar), b half the width of the stairs there / 5
export const STONE_FS=HEAD+AIR+`varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec4 warm;uniform float mid;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);float L=dot(N,moon),nv=clamp(dot(N,V),0.,1.),edge=vC.r*.25,kind=vC.g,wear=g1(vP.xz*.31+vP.y*.17),fine=g1(vP.xz*1.9+vP.yy*1.3);
 vec3 col=vec3(.030,.026,.046)*(.70+.6*wear);
 if(kind<.2){
  // the face of a step: dark, its upper edge a thin line of moonlight, broken where it is worn
  float w=max(.010,fwidth(vP.y)*1.15),line=1.-smoothstep(w*.35,w,edge),chip=smoothstep(.30,.52,g1(vec2(vP.x*.23,vP.y*3.1)));
  col+=vec3(.56,.51,.72)*(line*(.38+.62*chip)+exp(-edge*13.)*.10)*mix(.60,1.,smoothstep(0.,9.,vP.y-how.w));
  // moonlit haze at the foot of the stairs: whoever kneels before it is told from them
  float h=vP.y-how.w;col+=vec3(.178,.152,.250)*exp(-h*h*.22)*exp(-pow((vP.x-mid)*.26,2.))*(.75+.5*wear);
 }else if(kind<.4){
  // what one treads on: the moon lies along it
  vec3 R=reflect(-V,normalize(N+vec3((fine-.5)*.10,0.,(wear-.5)*.12)));float s=max(0.,dot(R,moon));
  col+=vec3(.50,.46,.66)*(pow(s,22.)*.55+pow(s,5.)*.10)+vec3(.30,.27,.42)*max(0.,L)*.16;col*=.72+.28*smoothstep(0.,.05,edge);
 }else{
  // pillars: their far side is lit, so only a rim of it is seen
  float rim=pow(1.-nv,2.4)*smoothstep(-.35,.35,L);col=col*.62*(.86+.14*step(.06,vC.b))+vec3(.46,.42,.62)*rim*(.55+.45*wear);
 }
 if(warm.w>0.){vec3 o=warm.xyz-vP;float d=dot(o,o);col+=vec3(1.,.64,.24)*warm.w*(.35+.65*max(0.,dot(N,o)/sqrt(d+.0001)))*.045/(.045+d*3.);}
 gl_FragColor=vec4(air(col,vP,1.),1.);
}`;
// The floor: great slabs, polished and dull: the sky lies in it; the stairs, the pillars and whoever kneels there stand in it upside down.
//   home the middle of the hall; pillar x, z, height, radius; who the same for those who kneel (radius 0: nobody); slope where the stairs begin, how they climb, half their width, how much narrower a metre on
//   warm where a small light lies on it (the orb), w how bright
export const FLOOR_FS=pillars=>HEAD+SKY+AIR+`varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec3 home;uniform vec4 pillar[${pillars}];uniform vec4 who[3];uniform vec4 warm;uniform vec4 slope;
void main(){
 vec3 V=normalize(eye-vP);vec2 p=vP.xz-home.xz;
 // slabs of 2.3 m, every other row half a slab on
 vec2 s=p/2.3+vec2(.5,.15);s.x+=mod(floor(s.y),2.)*.5;vec2 cell=floor(s),f=abs(fract(s)-.5);
 float w=max(.0045,fwidth(s.y)*.8),joint=1.-smoothstep(0.,w,.5-max(f.x,f.y)),tone=g1(cell*.137+.21),wear=g1(p*.13),fine=g1(p*.9);
 vec3 N=normalize(vec3((g1(p*.21)-.5)*.050+(fine-.5)*.018,1.,(g1(p*.21+.37)-.5)*.060+(tone-.5)*.010)),R=reflect(-V,N);R.y=max(R.y,.01);
 // what stands on the way of the sky into it, the farthest first
 vec3 back=sky(R);
 // the moon lies in it, broad and pale
 {float a=acos(clamp(dot(R,moon),-1.,1.));back=mix(back,vec3(.66,.62,.68),(1.-smoothstep(how.x*.80,how.x*1.12,a))*.62*how.z);}
 vec2 flat_=normalize(R.xz);float climb=R.y/max(length(R.xz),.001),dark=0.;
 // the stairs, as one slope: their lit foot and the lit edges of the steps, softer the farther they are
 if(R.z>0.){float t=(slope.x-p.y)/R.z;if(t>0.){float a=R.y/R.z,rise=(slope.x-p.y)*a,under=slope.y-a,reach=min(under>0.?rise/under:1000.,12.),x1=p.x+R.x*t+R.x/R.z*reach,wide=slope.z-slope.w*reach,soft=.10+.05*t;
  float in_=(1.-smoothstep(wide-soft,wide+soft,abs(x1)))*(under>0.?1.-smoothstep(11.4,12.,rise/max(under,.001)):0.),high=slope.y*reach;
  float a0=V.y/max(.001,-V.z),dz=max(.001,slope.y-a0),h=V.z<0.?a0*(slope.x-p.y+a0*(slope.x-p.y)/dz)/.158:0.,blur=.15+.10*t,edge=smoothstep(1.-blur*2.2,1.,abs(fract(h+(wear-.5)*.5)-.5)*2.)/(1.+t*.70);
  back=mix(back,vec3(.034,.028,.056)+vec3(.200,.172,.285)*exp(-high*high*.30)*exp(-pow((x1+.4)*.25,2.))*exp(-t*.10)+vec3(.26,.23,.35)*edge,in_*.95);}}
 float shut=0.;for(int i=0;i<${pillars};i++){vec4 q=pillar[i];vec2 o=q.xy-p;float along=dot(o,flat_),off=abs(o.x*flat_.y-o.y*flat_.x),soft=.05+.035*max(0.,along);shut=max(shut,step(0.,along)*(1.-smoothstep(q.w-soft,q.w+soft,off))*(1.-smoothstep(q.z-1.,q.z,climb*along)));}
 back=mix(back,vec3(.030,.025,.050),shut*.93);shut=0.;
 for(int i=0;i<3;i++){vec4 q=who[i];if(q.w<=0.)continue;vec2 o=q.xy-p;float along=dot(o,flat_),off=abs(o.x*flat_.y-o.y*flat_.x),y=climb*along,soft=.05+.10*max(0.,along),r=q.w*mix(1.,.45,clamp(y/q.z,0.,1.));
  shut=max(shut,step(0.,along)*(1.-smoothstep(r-soft,r+soft,off))*(1.-smoothstep(q.z*.86,q.z,y)));dark=max(dark,1.-smoothstep(q.w*.55,q.w*1.55,length(o)));}
 back=mix(back,vec3(.020,.014,.028),shut*.95);
 float fres=.16+.84*pow(1.-clamp(V.y,0.,1.),3.4);
 vec3 col=vec3(.026,.023,.040)*(.62+.45*tone+.35*wear);
 col=mix(col,back*(.86+.28*(tone-.5)),fres*(.80+.30*(wear-.5)));
 // the moon's own light on it, for whoever looks from its side: a pale field about those who kneel, and their long shadows
 float from=smoothstep(-.2,.7,dot(V,moon));if(from>.01){float thrown=0.;for(int i=0;i<2;i++){vec4 q=who[i];if(q.w<=0.)continue;float away=q.y-p.y,k=clamp(away/(q.z*2.6),0.,1.);thrown=max(thrown,step(-.15,away)*(1.-smoothstep(.55,1.,away/(q.z*2.6)))*(1.-smoothstep(q.w*mix(.9,.45,k)-.05-.10*k,q.w*mix(.9,.45,k)+.05+.10*k,abs(p.x-q.x-away*.05))));}
  vec2 o=p-vec2(-.4,-.3);col+=vec3(.155,.140,.215)*(exp(-dot(o,o)*.045)+.16)*(.78+.30*tone+.20*(wear-.5))*(1.-.78*thrown)*from;}
 col=mix(col,vec3(.010,.009,.017),joint*.75);col*=1.-.55*dark;
 if(warm.w>0.){float o=length(vP-warm.xyz);col+=vec3(1.,.66,.26)*warm.w*.050/(.05+o*o*3.);}
 gl_FragColor=vec4(air(col,vP,.85),1.);
}`;
// He and his throne, the shroud: the paint is in the corners (a: how much of the rim of moonlight they take, and of the air).
export const FIGURE_FS=HEAD+AIR+`varying vec3 vP;varying vec3 vN;varying vec4 vC;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 // cloth (little rim): creased
 if(vC.a<.3)N=normalize(N+vec3(g1(vP.xz*.55+vP.y*.3)-.5,(g1(vP.zx*.8)-.5)*.6,g1(vP.zx*.55+vP.y*.4+.3)-.5)*.75);
 float nv=clamp(dot(N,V),0.,1.),L=dot(N,normalize(mix(vec3(.05,.36,.93),moon,.5))),fine=g1(vP.xy*2.3+vP.z*1.7);
 float lit=vC.a<.3?.04+.24*smoothstep(-.05,.10,L)+.30*smoothstep(.26,.42,L)+.38*smoothstep(.58,.74,L):smoothstep(-.03,.10,L)*.55+smoothstep(.28,.40,L)*.45;/* cloth by degrees, all else in two tones */
 vec3 col=vC.rgb*mix(vec3(.105,.092,.160),vec3(.86,.84,1.0),lit);
 // the rim is there for whoever looks toward the moon; from its own side everything is only what it is painted
 float against=smoothstep(-.35,.45,-dot(V,moon));
 col*=mix(1.,mix(.12+.55*pow(1.-nv,1.6),1.,against),step(.3,vC.a));
 col+=vec3(.50,.45,.68)*pow(1.-nv,2.4)*smoothstep(-.12,.34,L)*vC.a*.60*(.8+.4*fine)*against+vec3(.0038,.0024,.0070)*(.35+.65*max(0.,N.y));
 gl_FragColor=vec4(air(show(col),vP,.16),1.);
}`;
// ----- what moves (act4b-hall-fx.js) -----
// The tear and what is drawn out of it, two bands: position x along, y across -1..1, z which. The first runs from `top` to `low` as far as rent.x says, rent.y metres to each side of its middle, w how much of it is there;
// the second along a bow from its middle to `to`, between shade.x (its tail) and shade.y (its head), shade.z how thick, shade.w seconds.
export const RENT_VS=`precision highp float;attribute vec3 position;uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eye;uniform vec3 top;uniform vec3 low;uniform vec3 to;uniform vec4 rent;uniform vec4 shade;varying vec3 vS;varying float vW;
vec3 bow(float t){vec3 a=mix(top,low,.52),b=mix(a,to,.45)+vec3(.10,.30,-.10);return mix(mix(a,b,t),mix(b,to,t),t);}
void main(){
 vS=position;vec3 p,along;float wide;
 if(position.z<.5){float u=position.x*rent.x;p=mix(top,low,u);along=normalize(low-top);float jag=sin(u*17.)*.30+sin(u*41.+1.)*.16;wide=rent.y*pow(max(0.,sin(3.14159*min(1.,position.x*.985+.008))),.62)*(1.+.22*jag*position.y)+.0040;p.x+=.055*jag*rent.y;}
 else{float t=mix(shade.x,shade.y,position.x);p=bow(t);along=normalize(bow(min(1.,t+.02))-bow(max(0.,t-.02)));float w=shade.w*2.3;p+=vec3(sin(t*9.+w),cos(t*7.-w*.8),sin(t*8.-w*.6))*.030*(1.-t)*shade.z;wide=(.030+.085*pow(max(0.,sin(3.14159*position.x)),.7)*(1.-.55*t))*shade.z;}
 vec4 q=world*vec4(p,1.);vec3 a=normalize(mat3(world)*along),side=normalize(cross(a,eye-q.xyz));q.xyz+=side*position.y*wide*(position.z<.5?2.2:1.);vW=wide;gl_Position=viewProjection*q;}`;
export const RENT_FS=HEAD+`uniform vec4 rent;uniform vec4 shade;varying vec3 vS;varying float vW;
void main(){
 float v=abs(vS.y);
 if(vS.z<.5){
  // the slit itself is the deepest dark there is; its lips are drawn in violet light, brighter where it has just been torn
  float e=v*2.2,in_=1.-smoothstep(.80,1.0,e),lip=exp(-pow((e-.98)*(7.+vW*70.),2.)),halo=exp(-max(0.,e-1.)*(3.6+vW*16.))*step(1.,e),fresh=exp(-(1.-vS.x)*5.),ends=smoothstep(0.,.03,vS.x)*smoothstep(1.,.985,vS.x);
  float deep=in_*exp(-e*e*3.)*(.5+.5*g1(vec2(vS.x*2.+rent.z*.05,vS.y*.6)));vec3 c=vec3(.012,.004,.030)*in_+vec3(.070,.024,.150)*deep*smoothstep(.02,.10,vW)+(vec3(.80,.58,1.0)*lip*(.75+.8*fresh)+vec3(.42,.20,.78)*halo*.42*(.6+.8*fresh));float a=clamp(in_*.97+lip*.55,0.,1.);gl_FragColor=vec4(c,a)*rent.w*ends;
 }else{
  float n=g1(vec2(vS.x*1.3-shade.w*.22,vS.y*.35+.3)),n2=g1(vec2(vS.x*3.1-shade.w*.4,vS.y*.8)),body=smoothstep(1.,.25,v+(n-.5)*1.1)*smoothstep(0.,.10,vS.x)*smoothstep(1.,.93,vS.x),edge=body*(1.-body)*3.2;
  vec3 c=vec3(.030,.014,.060)*body+vec3(.36,.22,.62)*edge*(.35+.5*n2);gl_FragColor=vec4(c,body*.90)*shade.z;
 }
}`;
// The ball: clear as glass, a rim that catches the moon, a warm heart; orb.x how much of it is there (dark before it is clear), y the gold in it, z how far the black violet has come in from the rim, w how it turns.
export const ORB_FS=HEAD+`varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec4 orb;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)discard;float nv=clamp(dot(N,V),0.,1.),r=sqrt(max(0.,1.-nv*nv)),clear=smoothstep(.35,1.,orb.x);
 vec3 H=normalize(V+normalize(vec3(.05,.55,.80)));float spark=pow(max(0.,dot(N,H)),60.),low_=pow(max(0.,dot(N,normalize(V+vec3(-.3,-.8,-.2)))),12.);
 float swirl=g1(N.xy*.34+N.z*.21+vec2(orb.w*.05,how.y*.018));
 vec3 heart=mix(vec3(1.0,.93,.70),vec3(1.0,.66,.20),smoothstep(.0,.62,r+.18*(swirl-.5)));float glow=(1.-smoothstep(.10,.92,r))*orb.y;
 vec3 c=heart*glow*.86+vec3(.52,.55,.78)*pow(r,3.4)*.55+vec3(1.,.97,.92)*spark*.95+vec3(.9,.7,.4)*low_*.22*orb.y;float a=clamp(.16+glow*.92+pow(r,3.)*.42+spark,0.,1.);
 // from the rim inward
 float line=1.12-orb.z*1.02+.20*(swirl-.5),v=smoothstep(line-.16,line+.10,r)*step(.001,orb.z);vec3 dark=mix(vec3(.120,.030,.205),vec3(.030,.008,.060),smoothstep(line,1.05,r));c=mix(c,dark+vec3(.42,.20,.70)*exp(-pow((r-line)*9.,2.))*.7+vec3(.8,.75,1.)*spark*.6,v);a=mix(a,.96,v);
 c=mix(vec3(.022,.010,.045)+vec3(.30,.18,.55)*pow(r,3.)*.6,c,clear);a=mix(.93*smoothstep(0.,.25,orb.x),a,clear);
 gl_FragColor=vec4(c*mix(1.,1.,a),a);
}`;
// Soft lights: a card each, turned to the lens and never smaller than a few points of the picture. spots: place and radius; tints: colour and strength.
export const GLOW_VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 spots[4];uniform vec4 tints[4];varying vec2 vQ;varying vec4 vT;
void main(){vec4 s=spots[int(position.z+.5)];vT=tints[int(position.z+.5)];vQ=position.xy;vec3 f=s.xyz-eye;float d=length(f);f/=max(d,.001);vec3 r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);float w=max(s.w,d*.0052);vT.a*=min(1.,.35+.65*s.w/w)*step(.001,vT.a);gl_Position=viewProjection*vec4(s.xyz+(r*position.x+u*position.y)*w-f*min(s.w*.6,.05),1.);}`;
export const GLOW_FS=`precision highp float;varying vec2 vQ;varying vec4 vT;void main(){float r=length(vQ);if(r>=1.||vT.a<=0.)discard;float k=pow(1.-r,2.6)*.75+exp(-r*r*38.)*.9;gl_FragColor=vec4(vT.rgb*k*vT.a,1.);}`;
