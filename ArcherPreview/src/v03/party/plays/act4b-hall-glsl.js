// The paint of the hall (act4b-hall.js): sky, stone, floor, cloth, banners, he on the throne, what moves. Colours are finished here, as they stand on the screen: no fog, no light and no weather of the map is in them.
//   eye     where the lens is; moon: the way from it to the moon
//   how     x the moon's radius (radians), y seconds, z its light 0..1, w the height of the floor in the world
//   grain   soft noise that repeats, one number
const HEAD=`precision highp float;uniform vec3 eye;uniform vec3 moon;uniform vec4 how;uniform sampler2D grain;
float g1(vec2 p){return texture2D(grain,p).r;}
float g2(vec2 p){p=p*256.+.5;vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return texture2D(grain,(i+f-.5)/256.).r;}/* no creases where it is drawn large */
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
// The moon's dark plains, as she has them: a handful of ovals, their shores frayed.
float plain(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.45,1.12,length((q-c)/r));}
float seas(vec2 q){q+=(vec2(g2(q*.33+.13),g2(q*.33+.61))-.5)*.36+(vec2(g2(q*1.1+.3),g2(q*1.1+.8))-.5)*.10;
 float s=plain(q,vec2(-.30,.36),vec2(.35,.27));s=max(s,plain(q,vec2(.14,.38),vec2(.21,.18)));s=max(s,.95*plain(q,vec2(.38,.16),vec2(.25,.18)));s=max(s,.80*plain(q,vec2(-.62,.04),vec2(.22,.44)));
 s=max(s,.75*plain(q,vec2(-.24,-.34),vec2(.24,.17)));s=max(s,.9*plain(q,vec2(.66,.30),vec2(.11,.09)));return max(s,.7*plain(q,vec2(.54,-.10),vec2(.14,.19)));}
void main(){
 vec3 d=normalize(vD),col=sky(d),t=normalize(cross(vec3(0.,1.,0.),moon)),b=cross(moon,t);vec2 q=-vec2(dot(d,t),-dot(d,b))/sin(how.x);float r=length(q),w=max(.003,fwidth(r)*1.1);
 // a few stars, small and still, none near her
 {vec2 g=vec2(atan(d.x,d.z)*34.,d.y*38.),c=floor(g);vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453);vec2 o=fract(g)-.15-.7*h.xy;float s=step(.80,h.z)*smoothstep(.055,.0,length(o))*(.25+.75*h.x*h.x);
  col+=vec3(.78,.78,1.)*s*smoothstep(how.x*1.3,how.x*4.5,acos(clamp(dot(d,moon),-1.,1.)))*smoothstep(.02,.35,d.y);}
 // her face: cold and pale, the plains hardly darker, a shade toward the rim
 float sea=seas(q),fine=g2(q*.95+.4)-.5,rough=g2(q*2.3+.1)-.5;
 vec3 face=mix(vec3(.915,.922,.955),vec3(.745,.745,.840),sea*.58);face+=(fine*.070+rough*.035)*(1.-.5*sea);
 // two young craters, a breath lighter
 {vec2 c=q-vec2(-.12,-.68);face+=.035*exp(-dot(c,c)*150.)+.030*exp(-dot(c,c)*9.);c=q-vec2(-.46,.10);face+=.030*exp(-dot(c,c)*170.)+.018*exp(-dot(c,c)*22.);}
 face*=1.-.20*pow(min(r,1.),5.);
 float inside=dot(d,moon)>0.?1.-smoothstep(1.-w,1.+w,r):0.;
 col=mix(col,face*how.z+col*(1.-how.z),inside);
 // thin cloud that goes by, before the moon too, lit where it is near it
 vec2 e=vec2(atan(d.x,d.z)*.42,d.y*1.9)+.06*vec2(g2(d.xy*.21+.2),g2(d.xy*.21+.7));float n=g2(e*vec2(.62,1.7)+vec2(how.y*.0021,0.))*.52+g2(e*vec2(1.9,4.6)+vec2(how.y*.0037,.3))*.30+g2(e*vec2(4.3,9.7)+vec2(how.y*.0052,.6))*.18,veil=smoothstep(.52,.80,n)*smoothstep(-.02,.10,d.y)*smoothstep(.02,.45,3.14159-abs(atan(d.x,d.z)));
 vec3 lit=mix(vec3(.13,.110,.205),vec3(.60,.55,.74),exp(-max(0.,acos(clamp(dot(d,moon),-1.,1.))-how.x*.7)*5.));
 col=mix(col,lit,veil*mix(.42,.13,inside));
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
 if(warm.w>0.){float o=length(vP-warm.xyz);col+=vec3(1.,.66,.26)*warm.w*(.050/(.05+o*o*3.)+.30*exp(-o*7.));}
 gl_FragColor=vec4(air(col,vP,.85),1.);
}`;
// The cloth over him who lies behind her. color: its own, a: how much of the moon comes to it over him. From behind him one sees a dark side and a bright edge along brow, hands, knees and feet; from the stairs its lit side.
export const SHROUD_FS=HEAD+AIR+`varying vec3 vP;varying vec3 vN;varying vec4 vC;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(N.y<0.)N=-N;float weave=g1(vP.xz*2.7)-.5,L=dot(N,normalize(mix(vec3(.05,.36,.93),moon,.35)));
 float lit=smoothstep(.12,.40,L)*.60+smoothstep(.46,.82,L)*.40,edge=pow(1.-clamp(dot(N,V),0.,1.),3.)*smoothstep(.0,.5,L),up=.5+.5*N.y;
 vec3 c=vC.rgb*(vec3(.112,.096,.182)*(.10+.90*up*up*up)*(.80+.35*N.x)+vec3(.56,.55,.72)*lit*vC.a+vec3(.80,.74,1.10)*edge*vC.a)*(1.+weave*.10);
 gl_FragColor=vec4(air(show(c),vP,.16),1.);
}`;
// The banners: old cloth, the moon behind it; it hangs and hardly moves. color: across -1..1 (9: the iron that holds it), down 0..1, how long, which.
export const BANNER_VS=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 color;uniform mat4 world;uniform mat4 viewProjection;uniform vec4 how;varying vec3 vP;varying vec3 vN;varying vec4 vC;
void main(){vec4 p=world*vec4(position,1.);if(color.x<5.){float v=color.y,s=how.y,b=color.w*2.1;p.z+=(sin(s*.62+v*3.1+b)*.055+sin(s*1.07-v*5.2+b*1.7)*.018)*v*color.z*.35;p.x+=sin(s*.44+v*2.0+b)*.018*v*color.z*.35;}vP=p.xyz;vN=normalize(mat3(world)*normal);vC=color;gl_Position=viewProjection*p;}`;
export const BANNER_FS=HEAD+AIR+`varying vec3 vP;varying vec3 vN;varying vec4 vC;
float leaf(vec2 p,float mid,float half_,float wide){float t=(p.y-mid)/half_;return abs(t)>=1.?1.:p.x/(wide*pow(max(.0001,1.-t*t),.85)*(1.+.28*t))-1.;}
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 if(vC.x>5.){gl_FragColor=vec4(air(show(vec3(.006,.005,.009)+vec3(.05,.045,.08)*pow(1.-clamp(dot(N,V),0.,1.),2.)),vP,1.),1.);return;}
 float u=abs(vC.x),v=vC.y,n=g1(vec2(vC.x*.35+vC.w*.37,v*.9)),n2=g1(vec2(vC.x*1.6,v*3.3+vC.w*.21));if(v>.86+.30*(n-.32)+.16*(n2-.5))discard;
 vec3 c=mix(vec3(.0040,.0012,.0042),vec3(.0105,.0022,.0078),smoothstep(-.30,.60,N.x))*(.75+.5*n);
 // a seam of old gold, and the lily of the house on it
 vec2 p=vec2(u*.80,(v-.42)*vC.z*.80);float s=leaf(p,-.17,.31,.105);s=min(s,max(length(p-vec2(.205,.005))/.185-1.,1.-length(p-vec2(.262,.082))/.175));s=min(s,max(abs(p.y-.165)/.030-1.,p.x/.185-1.));s=min(s,leaf(p,.27,.15,.055));s=min(s,max(length(p-vec2(.135,.235))/.095-1.,1.-length(p-vec2(.175,.195))/.095));
 float w=clamp(fwidth(s),.03,.5),gold=max(1.-smoothstep(-w,w,s),smoothstep(.845,.860,u)*(1.-smoothstep(.905,.920,u)));c=mix(c,vec3(.0205,.0140,.0150)*(.5+1.*n2),gold*.60);
 // the moon comes through it, most where it is thin
 float through=pow(max(0.,dot(-V,moon)),6.);c+=vec3(.0130,.0030,.0125)*through*(.35+.65*n)*(1.-gold*.5);c*=.55+.45*smoothstep(0.,.10,v);
 gl_FragColor=vec4(air(show(c),vP,.70),1.);
}`;
// ----- he on his throne (act4b-lord-shape.js) -----
// color: r how open to the sky, g 0 where his face is (nothing of it is told), b what it is (kind/8). All of it is the dark before the moon: a black of its own each, what the sky gives from above, and a breath of the moon where the form turns away.
const GLIM=`uniform vec4 glimA;uniform vec4 glimB;vec3 glim(vec3 p,vec3 n){vec3 a=glimA.xyz,b=glimB.xyz-a,o=a+b*clamp(dot(p-a,b)/max(dot(b,b),1e-5),0.,1.)-p;float d=length(o);return vec3(.330,.130,.860)*glimA.w*(.42+.95*max(0.,dot(n,o/max(d,1e-4))))/(1.+pow(d/.17,2.4));}
`;
export const LORD_FS=HEAD+AIR+GLIM+`varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec4 deck;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 float open=vC.r*vC.r,kind=floor(vC.b*8.+.5),nv=clamp(dot(N,V),0.,1.),away=smoothstep(-.35,.45,-dot(V,moon)),up=.5+.5*N.y,fine=g1(vP.xy*1.7+vP.z*1.3);vec3 t=moon+V*dot(moon,-V);float side=dot(N,t/max(length(t),.05));
 vec3 own=kind<.5?vec3(.0052,.0042,.0086):kind<1.5?vec3(.0085,.0070,.0125):kind<3.5?vec3(.0050,.0021,.0086):vec3(.0044,.0038,.0076);
 if(kind>2.5&&kind<3.5)own=mix(own,vec3(.0048,.0036,.0082),smoothstep(.15,1.1,vP.y-deck.y));
 vec3 col=own+vec3(.0034,.0027,.0066)*open*up*up*(.8+.4*fine);
 // the folds of his mantle: long, one side of each a little lighter
 if(kind>2.5&&kind<3.5){float f=dot(N,normalize(vec3(.62,.66,.42)));col+=vec3(.0098,.0040,.0180)*smoothstep(.52,.97,f)*(.10+.90*open)+vec3(.0240,.0150,.0460)*pow(smoothstep(.74,1.,f),3.)*open;}
 // Single-pass Fresnel moonlit rim (replaces duplicate 35k-tri -rim hull mesh): crisp violet edge before the moon, enhanced on the small dragon horns.
 vec3 vd=-V;float ang=acos(clamp(dot(vd,moon),-1.,1.)),before=1.-smoothstep(how.x*.80,how.x*1.30,ang),turned=smoothstep(-.08,.75,side)*exp(-max(0.,ang-how.x)*1.2);
 float fromMoon=smoothstep(0.,.6,dot(V,moon)),edgeMask=max(max(before*(.65+.35*smoothstep(-.5,.5,N.y)),turned),fromMoon*.60*smoothstep(-.1,.8,dot(N,moon)))*(.45+.55*smoothstep(.1,1.8,vP.y-deck.y));
 float cloth=step(2.5,kind)*step(kind,3.5),hornBoost=kind>.5&&kind<1.5?1.42:1.0;
 float fres=pow(1.-nv,2.75)*(.28+.72*vC.r)*(.35+.65*vC.g);
 col+=vec3(.24,.17,.46)*fres*edgeMask*hornBoost*(1.-.45*cloth);
 col+=vec3(.085,.064,.160)*pow(1.-nv,4.6)*smoothstep(-.1,.85,side)*(.20+.80*open)*away*(1.-.75*cloth);
 // whoever looks from the moon's side sees no more of him: a dark back, her light only on what is turned right up to her
 float on=max(0.,dot(N,moon));col+=(own*1.1+vec3(.0060,.0056,.0100))*smoothstep(.45,1.,on)*open*(1.-away);
 if(glimA.w>.001){vec3 g=glim(vP,N);col+=g*(.35+.65*vC.r)+vec3(.42,.24,.78)*min(1.,length(g)*1.8)*fres;}
 col*=mix(.32,1.,vC.g);
 gl_FragColor=vec4(air(show(col),vP,.10),1.);
}`;
// The rim: the same corners once more, moved a little outward in the picture and a hand's breadth back, so that a line is left only where one form stands before another: it follows him as a pen would.
// line: x how wide (metres, by the lens), y at least (of the picture's half height), z width over height of the picture, w how far back
export const RIM_VS=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 color;uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eye;uniform vec3 moon;uniform vec4 how;uniform vec4 line;uniform vec4 deck;varying float vL;varying vec3 vP;
void main(){
 vec4 p=world*vec4(position,1.);vec3 n=normalize(mat3(world)*normal),v=normalize(p.xyz-eye),t=moon-v*dot(moon,v);vec4 c=viewProjection*p,q=viewProjection*vec4(p.xyz+v*line.w,1.),m=viewProjection*vec4(p.xyz+n*.01,1.);
 // lit all round where he stands before the moon, else on the side that is turned to her
 float a=acos(clamp(dot(v,moon),-1.,1.)),before=1.-smoothstep(how.x*.80,how.x*1.25,a),turned=smoothstep(-.05,.75,dot(n,t/max(length(t),.02)))*exp(-max(0.,a-how.x)*1.3);
 float from=smoothstep(.0,.6,-dot(v,moon));vL=max(max(before*(.62+.38*smoothstep(-.6,.5,n.y)),turned),from*.62*smoothstep(-.1,.8,dot(n,moon)))*(.42+.58*smoothstep(.1,1.9,p.y-deck.y))*step(.5,color.g);
 float far=clamp(line.x/c.w/line.y,0.,1.);vL*=.30+.70*far;
 vec2 d=(m.xy/m.w-c.xy/c.w)*vec2(line.z,1.);d/=max(length(d),1e-6);float wide=max(line.x/c.w,line.y*(.55+.45*far))*(.40+.60*vL)*smoothstep(.015,.20,vL)*step(.5,color.g);
 vP=p.xyz;gl_Position=vec4((c.xy/c.w+d*vec2(1./line.z,1.)*wide)*q.w,q.z,q.w);}`;
export const RIM_FS=HEAD+AIR+GLIM+`varying float vL;varying vec3 vP;
void main(){float k=clamp(vL,0.,1.);vec3 c=mix(vec3(.085,.068,.135),vec3(.545,.430,.860),k*k*(1.6-.6*k));if(glimA.w>.001){float l=length(glim(vP,vec3(0.)))*2.2;c=mix(c,vec3(.80,.62,1.),clamp(l,0.,.85));}gl_FragColor=vec4(air(c,vP,.10),1.);}`;
// The hourglass itself: clear, seen at its rim.
export const GLASS_FS=HEAD+`varying vec3 vP;varying vec3 vN;varying vec4 vC;
void main(){vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),0.,1.),r=pow(1.-nv,2.6),spark=pow(max(0.,dot(N,normalize(V+vec3(.25,.75,.45)))),70.);float a=clamp(.07+.62*r+spark*.8,0.,1.);gl_FragColor=vec4(vec3(.34,.29,.50)*(.07+.62*r)+vec3(.95,.92,1.)*spark*.8,a);}`;
// His eyes: a thin gleam each, no more. position x, y across the card, z which; pair: where they are and half their length, slant: how far each is turned (radians) and how bright.
export const GLEAM_VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 pair[2];uniform vec4 slant;varying vec2 vQ;varying float vK;
void main(){bool two=position.z>.5;vec4 s=two?pair[1]:pair[0];float a=two?slant.y:slant.x;vec3 f=s.xyz-eye;float d=length(f);f/=max(d,.001);vec3 r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);float w=max(s.w,d*.0016);vK=slant.z*min(1.,.25+.75*s.w/w);vQ=vec2(two?position.x:-position.x,position.y);
 vec2 q=vec2(position.x*1.35,position.y*.62);q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));gl_Position=viewProjection*vec4(s.xyz+(r*q.x+u*q.y)*w-f*.012,1.);}`;
export const GLEAM_FS=`precision highp float;varying vec2 vQ;varying float vK;
void main(){float x=vQ.x*1.35,y=vQ.y*.62,mid=.035-.075*x*x,half_=.105*pow(max(0.,1.-x*x),.72)*(1.-.28*x),w=max(.012,fwidth(y)*.9),core=smoothstep(half_+w,half_-w,abs(y-mid))*step(abs(x),1.),halo=exp(-(x*x*2.1+y*y*26.));
 vec3 c=mix(vec3(.92,.60,.30),vec3(1.,.90,.68),core)*(core*.92+halo*.20);gl_FragColor=vec4(c*vK,1.);}`;
// Smoke that lies about the foot of the throne: a few wide cards, each its own drift. color: where it stands (x, z), half its width, its height
export const SMOKE_VS=`precision highp float;attribute vec3 position;attribute vec4 color;uniform mat4 world;uniform mat4 viewProjection;uniform vec4 deck;varying vec2 vQ;varying vec3 vP;varying float vS;
void main(){vec4 p=world*vec4(color.x+position.x*color.z,deck.w+position.y*color.w,color.y,1.);vP=p.xyz;vQ=vec2(position.x,position.y);vS=position.z;gl_Position=viewProjection*p;}`;
export const SMOKE_FS=HEAD+`varying vec2 vQ;varying vec3 vP;varying float vS;
void main(){
 float s=how.y,y=vQ.y;vec2 q=vP.xy*vec2(.115,.20)+vec2(vS*.37,vS*.21);
 float a=g2(q*.55+vec2(s*.0050,-s*.0012)),b=g2(q*1.25+vec2(-s*.0072,a*.16)+.3),c=g2(q*2.7+vec2(s*.0110,b*.14)+.6),n=a*.50+b*.33+c*.17;
 float top=.24+1.0*smoothstep(.28,.72,n),k=smoothstep(top,top*.10,y)*smoothstep(.30,.66,n+.22*(1.-y))*(1.-smoothstep(.45,1.,abs(vQ.x)));
 vec3 d=normalize(vP-eye);float near=exp(-max(0.,acos(clamp(dot(d,moon),-1.,1.))-how.x*.55)*4.2);vec3 col=mix(vec3(.115,.095,.180),vec3(.50,.45,.66),near*.80)*(.80+.40*c);float al=k*.62;gl_FragColor=vec4(col*al,al);}`;
// ----- what moves (act4b-hall-fx.js) -----
// The air as it comes apart (act4b-crack-shape.js). tear: x how far it has run 0..1, y how wide it stands, z how much of its line the finger has drawn, w how bright that line still is; burst: x how far the splinters are, y how much of them is left
const TORN=`uniform vec4 tear;uniform vec4 burst;`;
export const CRACK_VS=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 color;uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eye;${TORN}varying vec4 vQ;varying float vKind;
void main(){
 float kind=floor(color.w+.001),strong=fract(color.w)/.9,a=color.y;vec4 q=world*vec4(position,1.);vec3 look=eye-q.xyz;float far=length(look);look/=far;vec3 t=normalize(mat3(world)*normal),side=normalize(cross(t,look));
 float open=smoothstep(a*.78,a*.78+.22,tear.x),w=color.z*open*tear.y,reach=0.;
 if(kind<.5){reach=.105;strong*=open*min(1.,tear.y);}
 else if(kind<1.5){reach=.0035+far*.0016;strong*=step(.001,open);}
 else if(kind<2.5){reach=far*.0030;w=0.;strong=tear.w*smoothstep(tear.z+.012,tear.z-.012,a)*(.35+.65*smoothstep(tear.z-.45,tear.z,a));}
 else{float c=color.x,l=color.z*(.55+.45*burst.x);q.xyz+=mat3(world)*normal*burst.x+t*(c<.5?-l:c>2.5?l:0.)+side*(c>.5&&c<1.5?-1.:c>1.5&&c<2.5?1.:0.)*max(.0021,far*.0009);strong*=open*burst.y;vQ=vec4(0.,0.,0.,strong);vKind=kind;gl_Position=viewProjection*q;return;}
 float o=sign(color.x)*step(.01,abs(color.x));q.xyz+=side*o*(w+reach);vQ=vec4(o*(w+reach),w,reach,strong);vKind=kind;gl_Position=viewProjection*q;}`;
export const CRACK_FS=HEAD+`varying vec4 vQ;varying float vKind;
void main(){
 if(vQ.w<=.003)discard;float d=abs(vQ.x)-vQ.y;vec3 c;float a;
 if(vKind<.5){a=(.60*exp(-max(d,0.)/.0085)+.34*exp(-max(d,0.)/.030))*(1.-smoothstep(vQ.z*.55,vQ.z,d))*vQ.w;c=mix(vec3(.36,.15,.86),vec3(.66,.42,1.),exp(-max(d,0.)/.010));}/* its light: laid over what is behind it, so that it is seen before the moon too */
 else if(vKind<1.5){float px=max(fwidth(vQ.x),1e-5),l=max(.0016,px*1.05),lip=exp(-pow((d-l*.15)/l,2.)),in_=smoothstep(px*.5,-px*.5,d),n=clamp(abs(vQ.x)/max(vQ.y,1e-5),0.,1.);c=mix(vec3(.005,.002,.012),vec3(.250,.075,.560),pow(n,3.)*.85);c=mix(c,vec3(.93,.80,1.),lip*vQ.w);a=max(in_,lip*vQ.w)*smoothstep(0.,px*.6,vQ.y+px*.2);}
 else if(vKind<2.5){float n=abs(vQ.x)/vQ.z;a=exp(-n*n*5.)*vQ.w;c=mix(vec3(.50,.26,.98),vec3(.96,.88,1.),exp(-n*n*22.));}
 else{a=vQ.w;c=vec3(.70,.50,1.);}
 gl_FragColor=vec4(c*a,a);
}`;
// What is drawn out of it, a band along a bow from its mouth to `to`, between shade.x (its tail) and shade.y (its head), shade.z how thick, shade.w seconds. position x along, y across -1..1.
export const RENT_VS=`precision highp float;attribute vec3 position;uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eye;uniform vec3 mouth;uniform vec3 to;uniform vec4 shade;varying vec3 vS;
vec3 bow(float t){vec3 b=mix(mouth,to,.45)+vec3(.06,.20,-.10);return mix(mix(mouth,b,t),mix(b,to,t),t);}
void main(){
 vS=position;float t=mix(shade.x,shade.y,position.x);vec3 p=bow(t),along=normalize(bow(min(1.,t+.02))-bow(max(0.,t-.02)));float w=shade.w*2.3;p+=vec3(sin(t*9.+w),cos(t*7.-w*.8),sin(t*8.-w*.6))*.024*(1.-t)*shade.z;float wide=(.022+.075*pow(max(0.,sin(3.14159*position.x)),.7)*(1.-.55*t))*shade.z;
 vec4 q=world*vec4(p,1.);vec3 a=normalize(mat3(world)*along),side=normalize(cross(a,eye-q.xyz));q.xyz+=side*position.y*wide;gl_Position=viewProjection*q;}`;
export const RENT_FS=HEAD+`uniform vec4 shade;varying vec3 vS;
void main(){
 float v=abs(vS.y),n=g1(vec2(vS.x*1.3-shade.w*.22,vS.y*.35+.3)),n2=g1(vec2(vS.x*3.1-shade.w*.4,vS.y*.8)),body=smoothstep(1.,.25,v+(n-.5)*1.1)*smoothstep(0.,.10,vS.x)*smoothstep(1.,.93,vS.x),edge=body*(1.-body)*3.2;
 vec3 c=vec3(.030,.014,.060)*body+vec3(.36,.22,.62)*edge*(.35+.5*n2);gl_FragColor=vec4(c,body*.90)*shade.z;
}`;
// The ball: clear as glass, a rim that catches the moon, a warm heart; orb.x how much of it is there (dark before it is clear), y the gold in it, z how far the black violet has come in from the rim, w how it turns.
export const ORB_FS=HEAD+`varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec4 orb;
void main(){
 vec3 V=normalize(eye-vP),N=normalize(vN);if(dot(N,V)<0.)discard;float nv=clamp(dot(N,V),0.,1.),r=sqrt(max(0.,1.-nv*nv)),clear=smoothstep(.35,1.,orb.x);
 vec3 H=normalize(V+normalize(vec3(.05,.55,.80)));float spark=pow(max(0.,dot(N,H)),60.),low_=pow(max(0.,dot(N,normalize(V+vec3(-.3,-.8,-.2)))),12.);
 float swirl=g1(N.xy*.34+N.z*.21+vec2(orb.w*.05,how.y*.018));
 vec3 heart=mix(vec3(1.0,.93,.70),vec3(1.0,.66,.20),smoothstep(.0,.62,r+.18*(swirl-.5)));float glow=(1.-smoothstep(.10,.92,r))*orb.y;
 vec3 c=heart*glow*.86+vec3(.40,.40,.68)*pow(r,3.4)*.55+vec3(1.,.97,.92)*spark*.95+vec3(.9,.7,.4)*low_*.22*orb.y;float a=clamp(.20+glow*.92+pow(r,2.6)*.66+spark,0.,1.);
 // from the rim inward
 float line=1.12-orb.z*1.02+.20*(swirl-.5),v=smoothstep(line-.16,line+.10,r)*step(.001,orb.z);vec3 dark=mix(vec3(.120,.030,.205),vec3(.030,.008,.060),smoothstep(line,1.05,r));c=mix(c,dark+vec3(.42,.20,.70)*exp(-pow((r-line)*9.,2.))*.7+vec3(.8,.75,1.)*spark*.6,v);a=mix(a,.96,v);
 c=mix(vec3(.022,.010,.045)+vec3(.30,.18,.55)*pow(r,3.)*.6,c,clear);a=mix(.93*smoothstep(0.,.25,orb.x),a,clear);
 gl_FragColor=vec4(c*mix(1.,1.,a),a);
}`;
// Soft lights: a card each, turned to the lens and never smaller than a few points of the picture. spots: place and radius; tints: colour and strength.
export const GLOW_VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 how;uniform vec4 spots[3];uniform vec4 tints[3];varying vec2 vQ;varying vec4 vT;varying float vH;
void main(){vec4 s=spots[int(position.z+.5)];vT=tints[int(position.z+.5)];vQ=position.xy;vec3 f=s.xyz-eye;float d=length(f);f/=max(d,.001);vec3 r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);float w=max(s.w,d*.0052);vT.a*=min(1.,.35+.65*s.w/w)*step(.001,vT.a);vec3 p=s.xyz+(r*position.x+u*position.y)*w-f*min(s.w*.6,.05);vH=(p.y-how.w)/max(.02,s.w*.34);gl_Position=viewProjection*vec4(p,1.);}`;
export const GLOW_FS=`precision highp float;varying vec2 vQ;varying vec4 vT;varying float vH;void main(){float r=length(vQ);if(r>=1.||vT.a<=0.)discard;float k=pow(1.-r,2.6)*.75+exp(-r*r*38.)*.9;gl_FragColor=vec4(vT.rgb*k*vT.a*smoothstep(-.05,1.,vH),1.);}`;
