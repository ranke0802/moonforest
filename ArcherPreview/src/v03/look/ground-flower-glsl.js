// The words of the flowers' shader (new look, L1). aBed: x, z of the square, its turn, the sort (0 daisy, 1 buttercup, 2 cranesbill, 3 clover).
export const FLOWER_GLSL=`
void lgFlower(vec4 aRoot,vec4 aForm,vec4 aPart,vec4 aBed){
 gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0.);
 float sort=aBed.w,seed=aRoot.z;vec2 at=aBed.xy+lgTurn(aRoot.xy,aBed.z),uv=lgAt(at);if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return;
 float d=length(vec3(at.x,lkEye.y-1.4,at.y)-lkEye.xyz);if(d>lgFar_)return;
 vec4 fN=texture(lgNoise,vec2(at.x*.0317+sort*.271+.13,at.y*.0317+sort*.613+.41));
 vec4 way=texture(lgWay,uv),plc=texture(lgPlace,uv);float crown=plc.y,damp=plc.z,foot=lgFoot(plc.x);
 vec4 nA=texture(lgNoise,lgFar(at)),nB=texture(lgNoise,lgMid(at)),nC=texture(lgNoise,lgFine(at));vec4 br=lgBareness(way,plc.w,crown,damp,nA,nB,nC.y);
 // each to its ground: daisies in the open light, buttercups where it is damp, clover along the path
 float likes=sort<.5?1.-crown*1.3-br.y*.7:sort<1.5?.75+damp*.9-br.y*.6:sort<2.5?1.-crown*.4-br.y*.8:.55+smoothstep(.1,.6,br.y)*.6-crown*.5;
 float dense=smoothstep(lgPatch.x,lgPatch.x+.07,fN.y)*clamp(likes,0.,1.)*(1.-smoothstep(.12,.45,br.x))*smoothstep(.05,.2,foot)*smoothstep(.2,.5,plc.w)*min(1.,1.3*lgSeason[int(sort+.5)]);
 // it stands or it does not, whatever the distance. A dot is never smaller than two pixels; as much as it is too large for that, its colour goes over into the meadow's
 float left=dense-aRoot.w;if(left<=0.)return;float grown=smoothstep(0.,.10,left),lost=smoothstep(lgFar_*.60,lgFar_,d);
 for(int i=0;i<lgClearings;i++){vec4 z=lgClear[i];grown*=1.-(1.-smoothstep(z.z,z.z+.4,distance(at,z.xy)))*z.w;}if(grown<.02)return;
 vec4 stand=lgStand(at);vec3 root=vec3(at.x,stand.x-.02-lkSnow.y,at.y);grown*=smoothstep(.45,1.1,distance(root+vec3(0.,.25,0.),lkEye.xyz));if(grown<.05)return;
 float tall=(sort<.5?mix(.30,.46,aForm.x):sort<1.5?mix(.26,.40,aForm.x):sort<2.5?mix(.26,.42,aForm.x):mix(.13,.24,aForm.x))*mix(.95,1.45,lgLush(nA.x,nB.y,nC.x))*mix(1.,.55,br.y)*mix(.25,1.,grown);
 vec2 way_=normalize(lgWind.xy+1e-4);float along=dot(at,way_),strong=length(lgWind.xy);float wave=sin(along*.42-lgWind.w*1.9)*.6+sin(along*1.7-lgWind.w*3.1+seed*6.28)*.4;
 vec2 lean=lgTurn(aForm.yz,aBed.z)*.7+way_*(.08+strong*.13*wave);vec2 off=at-lgHero.xz;float gap=length(off),press=(1.-smoothstep(.10,lgHero.w,gap))*step(abs(root.y-lgHero.y),1.2);lean+=off/max(gap,.05)*press*1.2;tall*=1.-.5*press;
 vec3 top=root+vec3(lean.x*.55,1.-.12*dot(lean,lean),lean.y*.55)*tall;
 float px=lgThin.w*d,sun_=lkSunOnGround(root+vec3(0.,.03,0.),-1.);vec3 p,n,alb;float glow=0.;
 if(aPart.x<.5){
  float t=aPart.z;p=mix(root,top,t)+vec3(lean.x,0.,lean.y)*(tall*(t*t-t)*.28);vec3 toEye=lkEye.xyz-p;p+=normalize(cross(vec3(lean.x,1.,lean.y),toEye))*max(.0011,px*.42)*aPart.y;
  n=vec3(0.,1.,0.);vec2 mass=lgMass(.47,nA.x,nB.x,nB.y,br.y,crown,damp);alb=lgRow5(0,mass.x)*mass.y*mix(.80,1.03,t);
 }else{
  // the head: its middle axis leans to the light, every one a little otherwise
  vec3 axis=normalize(vec3(lkToward.xz*.62+(vec2(seed,fract(seed*7.7))-.5)*.75+lean*.5,.72).xzy);vec3 side=normalize(cross(axis,vec3(.31,.2,.93))),fwd=cross(side,axis);
  float R=(sort<.5?.0215:sort<1.5?.0125:sort<2.5?.0165:.0115)*(.85+.3*fract(seed*3.3)),true_=R;R=max(R,px*1.10);lost=1.-(1.-lost)*(true_*true_)/(R*R);
  float a=aPart.y+aForm.w,o=aPart.z,up;
  if(aPart.x<1.5){
   float pair=mod(aPart.w,2.);if(sort>.5&&sort<2.5)a+=(pair<.5?.13:-.13);                         // two and two make one broad petal
   float r=mix(.16,1.,o);up=sort<.5?(-.10+.06*fract(aPart.w*.37+seed))*o:sort<1.5?.62*o*o:sort<2.5?.34*o*o:(pair<.5?.95:-.10)*o+.35;if(sort>2.5)r*=pair<.5?.62:.98;
   p=top+(side*cos(a)+fwd*sin(a))*r*R+axis*up*R;n=normalize(axis+(side*cos(a)+fwd*sin(a))*(sort<.5?.18:-.45)*o);
   alb=sort<.5?mix(vec3(.80,.80,.74),vec3(.945,.94,.90),o):sort<1.5?mix(vec3(.80,.58,.08),vec3(.965,.80,.16),o):sort<2.5?mix(vec3(.80,.76,.88),vec3(.53,.47,.80),o):mix(vec3(.72,.42,.60),vec3(.86,.62,.74),o*(.6+.4*pair));
   alb*=.94+.12*fract(aPart.w*.618+seed);glow=.5;
  }else{
   float r=(sort<.5?.34:sort<1.5?.26:sort<2.5?.16:.30)*R;p=top+(side*cos(a)+fwd*sin(a))*r+axis*R*(sort<.5?.14:.20);n=axis;alb=sort<.5?vec3(.93,.72,.18):sort<1.5?vec3(.80,.66,.16):sort<2.5?vec3(.90,.88,.80):vec3(.84,.60,.70);
  }
 }
 vec2 field=lgMass(.47,nA.x,nB.x,nB.y,br.y,crown,damp);vec3 stuff=lgNight(mix(lkLinear(alb),lkLinear(lgRow5(0,field.x)*field.y),lost));
 vec3 c=stuff*(lkSun.rgb*mix(mix(lkBand(dot(n,lkToward.xyz)),1.,.35),1.,lost)*sun_+lkSky(mix(n,vec3(0.,1.,0.),lost)));
 c+=stuff*lkSun.rgb*glow*(1.-lost)*lgGlow*pow(max(0.,-dot(normalize(lkEye.xyz-p),lkToward.xyz)*.7+.3),2.)*sun_;
 vCol=lkShow(lkAir(c,p));gl_Position=viewProjection*vec4(p,1.);
}
`;
