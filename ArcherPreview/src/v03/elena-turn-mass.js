// The flesh Elena's turn grows (0.4, user 2026-12-24: "기괴하게 엘레나 몸에서 종양처럼 부풀더니 거기서 팔과 다리가
// 꾸역꾸역 기어나오고", "피나 살점 대신 검은 그림자와 달빛 피는 보라색 마력으로 표현하고, 살점은 어느정도 표현").
//
// - createTurnMass(scene): one closed lumpy skin. A sphere of directions; its vertex shader walks out from a core
//   to the smooth union of up to MASS_LOBES balls (lumps, and the bulges of what pushes from inside), flattens on
//   the floor and sags. Bruised, pale flesh in painted bands, violet magic in its veins, wet moonlight; where a limb
//   comes through (holes) the skin is torn with a violet rim. A second draw of the same geometry is its ink line. Opaque and depth-tested: what is inside it is hidden by it, nothing is clipped.
// - createTurnVeil(scene): everything flat and airy in one mesh, one draw: the floor under her (the shadow with too
//   many arms, shadow smoke, the pool of moonlight, the shock of a hand that lands), the shaft of moonlight, threads
//   of violet magic. Premultiplied: it can darken and light at once.
// - skinReach(): the same surface on the CPU without its noise: where along a line a limb leaves the skin.
//
// Cost: 5,120 triangles (2,880 on the light profile) + the veil's 1,000; two draws and the ink. No texture.
// Lifetime: the witch's cave visit (elena-fight.js effects/disposeEffects); compiled in prepare() behind the loading
// picture; disabled outside the cut. Uniform arrays are written in place: nothing is allocated per frame.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {CreateIcoSphereVertexData} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {INK_FADE} from '../character-ink-shaders.js';
import {CHARACTER_STYLE_DEFAULTS} from '../character-style-settings.js';
import {TURN_INK} from './elena-turn-ink.js';
import {bindCaveFogMaterial,caveFogFallback,readyShaderEffect} from '../cave-fog-binding.js';

export const MASS_LOBES=14,MASS_HOLES=9,VEIL_SHOCKS=3;
// How softly two lumps grow into one (metres at full size; scaled with the mass).
export const MASS_BLEND=.34;

const NOISE=`
float mHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float mNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(mHash(i),mHash(i+vec3(1.,0.,0.)),f.x),mix(mHash(i+vec3(0.,1.,0.)),mHash(i+vec3(1.,1.,0.)),f.x),f.y),
  mix(mix(mHash(i+vec3(0.,0.,1.)),mHash(i+vec3(1.,0.,1.)),f.x),mix(mHash(i+vec3(0.,1.,1.)),mHash(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
`;
const SKIN=`precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec4 lobes[${MASS_LOBES}];
uniform vec4 massCore;   // xyz: the core in the world, w: the size of the lumps' blend
uniform vec4 massState;  // x: time, y: the floor's height, z: the heave 0..1, w: how far it has melted 0..1
uniform float inkWidth;
varying vec3 vWorld;varying vec3 vNormal;varying vec3 vSkin;varying vec3 vMark; // vMark: crease, stretch, height over the floor
${NOISE}
float crease;float stretch;
float reach(vec3 d){
 float best=0.,second=0.,push=0.;
 for(int i=0;i<${MASS_LOBES};i++){
  vec4 l=lobes[i];if(l.w<.002)continue;
  float b=dot(l.xyz,d),disc=l.w*l.w-dot(l.xyz,l.xyz)+b*b;
  float t=b+sign(disc)*sqrt(abs(disc));
  if(i>=6)push=max(push,smoothstep(-.12,.10,t-best));
  if(t>best){second=best;best=t;}else if(t>second)second=t;
 }
 float k=massCore.w,h=clamp(.5+.5*(best-second)/k,0.,1.);
 crease=1.-smoothstep(0.,k*.9,best-second);stretch=push;
 return max(.004,mix(second,best,h)+k*h*(1.-h));
}
vec3 skin(vec3 d){
 float r=reach(d),t=massState.x,size=min(1.,r*1.1);
 // Lumps in the lumps, a slow crawl under the skin, and the heave running over it from the back forward.
 float n=mNoise(d*3.1+vec3(0.,t*.10,0.))-.5,m=mNoise(d*7.3-vec3(t*.16,0.,t*.11))-.5;
 // Nodules: small round growths that sit on the large ones, never the same height.
 float knob=smoothstep(.56,.80,mNoise(d*5.4+11.));
 r*=1.+(n*.19+m*.036+knob*.085)*(1.-.55*stretch);
 r+=size*massState.z*.10*(.5+.5*sin(d.z*3.2+d.x*1.7+t*6.5));
 vec3 p=massCore.xyz+d*r;
 // It rests on the floor: what would go under it is pressed out sideways; the whole hangs a little.
 float under=massState.y+.02-p.y;
 if(under>0.){float spill=min(.55,under)*.42;p.xz+=normalize(d.xz+1e-4)*spill;p.y=massState.y+.02+.03*mNoise(vec3(p.xz*5.,1.));}
 p.y=mix(p.y,massState.y+.012,massState.w);
 return p;
}
void main(){
 vec3 d=normalize(position);
 vec3 a=normalize(abs(d.y)<.9?cross(d,vec3(0.,1.,0.)):cross(d,vec3(1.,0.,0.))),b=cross(d,a);
 vec3 p=skin(d);float cr=crease,st=stretch;
 vec3 u=skin(normalize(d+a*.085))-p,v=skin(normalize(d+b*.085))-p,n=cross(u,v);
 n=dot(n,n)>1e-12?normalize(n):d;if(dot(n,d)<0.)n=-n;
 vWorld=p+n*inkWidth;vNormal=n;vSkin=d;vMark=vec3(cr,st,p.y-massState.y);
 gl_Position=viewProjection*vec4(vWorld,1.);
}`;
const FLESH=`precision highp float;
varying vec3 vWorld;varying vec3 vNormal;varying vec3 vSkin;varying vec3 vMark;
uniform vec4 holes[${MASS_HOLES}]; // xyz: where a limb goes through the skin, w: the radius of the tear (0: none)
uniform vec4 massState;uniform vec4 massLight; // massLight: x glow of the veins, y the moon's share, z how black it has gone, w beat 0..1
uniform vec3 cameraAt;
${CAVE_FOG_GLSL}
${NOISE}
void main(){
 #ifdef MASSINK
 vec3 col=mix(vec3(.075,.040,.130),vec3(.01,.006,.02),massLight.z);
 #else
 vec3 n=normalize(vNormal),e=normalize(cameraAt-vWorld),q=vSkin*2.4;float t=massState.x;
 // Fine bumps bend the light: pores and folds, never a texture.
 float f1=mNoise(q*5.2),f2=mNoise(q*11.5+7.);
 vec3 bend=vec3(f1-.5,mNoise(q*5.2+19.)-.5,mNoise(q*5.2+41.)-.5);
 n=normalize(n+bend*.13+.05*vec3(f2-.5,mNoise(q*11.5+23.)-.5,mNoise(q*11.5+31.)-.5));
 float crease=vMark.x*(1.-.6*vMark.y),stretch=vMark.y;
 vec3 moon=normalize(vec3(-.34,.86,.38));
 float lit=dot(n,moon)*.5+.5;lit-=crease*.24;lit+=(f1-.5)*.05;
 // Painted bands: night plum, bruise, flesh, the pale of her own skin where it is thin.
 vec3 night=vec3(.125,.062,.185),bruise=vec3(.360,.195,.375),flesh=vec3(.640,.455,.560),pale=vec3(.880,.785,.835);
 vec3 col=mix(night,bruise,smoothstep(.30,.36,lit));
 col=mix(col,flesh,smoothstep(.55,.62,lit)*(.84+.16*f1));
 col=mix(col,pale,smoothstep(.80,.87,lit)*.85*massLight.y);
 // Old bruises: patches that keep the colour of a day-old blow.
 float patchy=smoothstep(.34,.80,mNoise(q*1.5+3.));col=mix(col,col*vec3(.66,.50,.84),patchy*.62);
 // Folds: long dark creases where the skin sags over itself.
 float fold=smoothstep(.80,.99,1.-abs(2.*mNoise(vec3(q.x*1.25,q.y*2.6,q.z*1.25)+bend*.5+31.)-1.))*smoothstep(.30,.62,f1*.6+mNoise(q*1.1+17.)*.6);
 col=mix(col,col*vec3(.50,.36,.62),fold*.62*(1.-stretch));
 // Drawn tight over what pushes from inside: paler, thin, light behind it.
 col=mix(col,mix(vec3(.46,.30,.54),mix(vec3(.68,.50,.68),vec3(.93,.82,.90),smoothstep(.74,.80,lit)),smoothstep(.50,.56,lit)),stretch*.55);
 // Veins: ridges of noise, thick ones branching into hair. The magic runs through them with the heart.
 vec3 w=q+.35*vec3(mNoise(q*2.1),mNoise(q*2.1+5.),mNoise(q*2.1+9.));
 float v1=1.-abs(2.*mNoise(w*2.3)-1.),v2=1.-abs(2.*mNoise(w*5.1+13.)-1.);
 float big=smoothstep(.925,.99,v1),hair=smoothstep(.935,.995,v2)*smoothstep(.50,.9,v1);
 float run=.35+.65*smoothstep(.2,1.,sin(q.y*2.6+q.x*1.9-t*4.2)*.5+.5),vein=max(big,hair*.7);
 col=mix(col,vec3(.20,.07,.34),vein*.72);
 float hot=vein*run*(.35+.9*massLight.w)*massLight.x;
 col+=vec3(.50,.20,1.02)*hot;
 // Light deep in the folds and through the thin skin.
 col+=vec3(.30,.09,.62)*crease*(.10+.42*massLight.w)*massLight.x;
 col+=vec3(.36,.16,.66)*stretch*(.16+.34*massLight.w)*massLight.x;
 // Wet: a hard moonlit gloss and a cold rim.
 vec3 h=normalize(moon+e);float gloss=pow(max(0.,dot(normalize(n+bend*.22),h)),84.);
 col+=vec3(.80,.84,1.)*smoothstep(.46,.62,gloss*(.55+.75*f2))*.40*massLight.y;
 float rim=1.-max(0.,dot(normalize(vNormal),e));
 col+=vec3(.26,.24,.52)*smoothstep(.62,.80,rim)*.42*massLight.y;
 col=mix(col,vec3(.045,.022,.075),smoothstep(.83,.96,rim)*.85);
 // The tears: a black mouth, a violet burning edge, the skin round it pulled in rays.
 for(int i=0;i<${MASS_HOLES};i++){
  vec4 hole=holes[i];if(hole.w<.004)continue;
  vec3 to=vWorld-hole.xyz;float dist=length(to);if(dist>hole.w*3.4)continue;
  float ray=mNoise(normalize(to+1e-4)*4.6+float(i)*7.),edge=hole.w*(.80+.62*ray),x=dist/edge;
  float pull=smoothstep(2.5,1.05,x)*smoothstep(.35,.75,mNoise(normalize(to+1e-4)*9.+float(i)));
  col=mix(col,vec3(.17,.06,.24),pull*.62);
  col=mix(col,vec3(.93,.74,.86),smoothstep(1.42,1.12,x)*.75);
  col=mix(col,vec3(.66,.34,1.12),smoothstep(1.16,1.0,x)*(.55+.45*massLight.x));
  col=mix(col,vec3(.045,.012,.085),smoothstep(.98,.82,x));
 }
 // Dark toward the floor it lies on, and black when it goes back to shadow.
 col*=.50+.50*smoothstep(-.02,.55,vMark.z);
 col=mix(col,vec3(.018,.010,.034)+vec3(.20,.07,.40)*vein*.6*(1.-massLight.z),massLight.z);
 #endif
 col=caveFogShadeSurface(clamp(col,0.,1.),vWorld,0.);
 gl_FragColor=vec4(col,1.);
}`;

// The surface on the CPU, without the shader's noise: metres from the core along the unit direction (x,y,z).
export function skinReach(lobes,blend,x,y,z){
 let best=0,second=0;
 for(let i=0;i<MASS_LOBES;i++){
  const o=i*4,r=lobes[o+3];if(r<.002)continue;
  const cx=lobes[o],cy=lobes[o+1],cz=lobes[o+2],b=cx*x+cy*y+cz*z,disc=r*r-cx*cx-cy*cy-cz*cz+b*b,t=b+Math.sign(disc)*Math.sqrt(Math.abs(disc));
  if(t>best){second=best;best=t;}else if(t>second)second=t;
 }
 const h=Math.max(0,Math.min(1,.5+.5*(best-second)/blend));
 return Math.max(.004,second+(best-second)*h+blend*h*(1-h));
}

// The hero's line (character-outlines.js HERO_LINE) in metres on the flesh: a set width and the thickness of her hull, never
// less than the picture holds.
function inkMetres(scene,core){
 const camera=scene.activeCamera,eye=camera?.globalPosition;if(!eye)return .008;const engine=scene.getEngine(),css=engine.getHardwareScalingLevel?.()||1;
 const perMetre=engine.getRenderHeight()*css*.5/Math.tan((camera.fov||.8)/2)/Math.max(.5,Math.hypot(eye.x-core[0],eye.y-core[1],eye.z-core[2]));
 return Math.min(.04,Math.max(TURN_INK.add+CHARACTER_STYLE_DEFAULTS.player.outlineWidth+INK_FADE.hullMetres*perMetre,INK_FADE.hullFloor*css)/perMetre);
}

export function createTurnMass(scene,{light=false}={}){
 const lobes=new Float32Array(MASS_LOBES*4),holes=new Float32Array(MASS_HOLES*4);
 const core=new Float32Array([0,0,0,MASS_BLEND]),state=new Float32Array(4),glow=new Float32Array([1,1,0,0]);
 const make=(name,ink)=>{
  const material=new ShaderMaterial(name,scene,{vertexSource:SKIN,fragmentSource:FLESH},{attributes:['position'],
   uniforms:['viewProjection','lobes','holes','massCore','massState','massLight','cameraAt','inkWidth','caveFogRect','caveFogActive','caveFogOrigin'],samplers:['caveFogMap'],defines:ink?['#define MASSINK']:[]});
  material.setFloat('inkWidth',0);material.setTexture('caveFogMap',caveFogFallback(scene));bindCaveFogMaterial(scene,material);
  material.onBindObservable.add(()=>{
   const effect=readyShaderEffect(material._activeEffect??material.getEffect());if(!effect)return;
   effect.setFloatArray4('lobes',lobes);effect.setFloatArray4('holes',holes);
   effect.setFloat4('massCore',core[0],core[1],core[2],core[3]);effect.setFloat4('massState',state[0],state[1],state[2],state[3]);effect.setFloat4('massLight',glow[0],glow[1],glow[2],glow[3]);
   const eye=scene.activeCamera?.globalPosition;if(eye)effect.setFloat3('cameraAt',eye.x,eye.y,eye.z);
   if(ink)effect.setFloat('inkWidth',inkMetres(scene,core));
   bindCaveFogMaterial(scene,material,effect);
  });
  return material;
 };
 const data=CreateIcoSphereVertexData({radius:1,subdivisions:light?12:16,flat:false}),body=new Mesh('v04-elena-turn-mass',scene);
 const shape=new VertexData();shape.positions=data.positions;shape.indices=data.indices;shape.applyToMesh(body);
 body.material=make('v04-elena-turn-mass',false);
 // Seen from both sides: a skin that folds over itself never shows a hole.
 body.material.backFaceCulling=false;
 const meshes=[body],materials=[body.material];
 {
  const line=body.clone('v04-elena-turn-mass-ink');line.material=make('v04-elena-turn-mass-ink',true);
  // Only the far side of the grown copy: the line round it.
  line.material.backFaceCulling=true;line.material.cullBackFaces=false;meshes.push(line);materials.push(line.material);
 }
 for(const mesh of meshes){mesh.isPickable=false;mesh.applyFog=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);}
 let shown=false,disposed=false;
 return {
  meshes,lobes,holes,core,state,glow,
  get shown(){return shown;},
  show(on){if(disposed||on===shown)return;shown=on;for(let i=0;i<meshes.length;i++)meshes[i].setEnabled(on);},
  lobe(i,x,y,z,r){const o=i*4;lobes[o]=x;lobes[o+1]=y;lobes[o+2]=z;lobes[o+3]=r>0?r:0;},
  hole(i,x,y,z,r){const o=i*4;holes[o]=x;holes[o+1]=y;holes[o+2]=z;holes[o+3]=r>0?r:0;},
  // Metres from the core to the skin along a unit direction.
  reach(x,y,z){return skinReach(lobes,core[3],x,y,z);},
  // Is this point of the world inside the skin? (metres to the skin along its own direction, positive inside)
  depth(x,y,z){const dx=x-core[0],dy=y-core[1],dz=z-core[2],n=Math.hypot(dx,dy,dz);if(n<1e-4)return skinReach(lobes,core[3],0,1,0);return skinReach(lobes,core[3],dx/n,dy/n,dz/n)-n;},
  clear(){lobes.fill(0);holes.fill(0);state.fill(0);core[0]=core[1]=core[2]=0;core[3]=MASS_BLEND;glow[0]=glow[1]=1;glow[2]=glow[3]=0;},
  prepare(){return Promise.all(meshes.map(mesh=>mesh.material.forceCompilationAsync(mesh))).catch(()=>{});},
  dispose(){if(disposed)return;disposed=true;shown=false;for(const material of materials)material.dispose(false,false);for(let i=meshes.length-1;i>=0;i--)meshes[i].dispose(false,false);meshes.length=0;},
 };
}

// ── the floor, the moonlight and the threads ──────────────────────────────────────────────────────────────────
const THREADS=34,DISC=Object.freeze({half:5.2,cells:18});
const VEIL_VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 color; // color.a: what it is (0 floor, .5 shaft, 1 thread), rgb: its seeds
uniform mat4 viewProjection;uniform mat4 view;
uniform vec4 veilAt;   // xyz: her place on the floor, w: time
uniform vec4 veilAir;  // x: threads 0..1, y: their height, z: their radius, w: the shaft 0..1
varying vec2 vUv;varying vec4 vKind;varying vec3 vP;
void main(){
 vUv=uv;vKind=color;vec3 p=position;float t=veilAt.w;
 if(color.a>.75){
  // A thread: a strip that bends as it climbs (or drips, one in three), born at her skin.
  float s=color.r*6.2831,life=fract(color.g+t*(.16+.22*color.b)),drip=step(.66,fract(color.r*7.7));
  float up=drip>.5?(1.-life*life):life,along=uv.y;
  float h=(up+along*(.16+.16*color.b)*(drip>.5?.6:1.))*veilAir.y,turn=s+sin(h*1.7+s*3.+t*.8)*.42+life*.9;
  float rad=veilAir.z*(.62+.55*color.b)*(1.-.45*up*(1.-drip));
  vec3 c=vec3(cos(turn)*rad,h,sin(turn)*rad);
  vec3 side=normalize(vec3(view[0][0],view[1][0],view[2][0]));
  p=c+side*(uv.x-.5)*(.018+.034*color.b)*(1.-abs(2.*along-1.)*.7);
  vKind.g=life;
 }else if(color.a>.25){
  vec3 side=normalize(vec3(view[0][0],0.,view[2][0]));float spread=mix(1.5,.75,uv.y);
  // Behind her, never a pane before her face.
  p=side*(uv.x-.5)*2.4*spread+normalize(vec3(view[0][2],0.,view[2][2]))*-1.7+vec3(-.7,0.,0.)*(uv.y-.25)+vec3(0.,uv.y*7.5,0.);
 }
 vP=p;gl_Position=viewProjection*vec4(veilAt.xyz+p,1.);
}`;
const VEIL_FS=`precision highp float;
varying vec2 vUv;varying vec4 vKind;varying vec3 vP;
uniform vec4 veilAt;uniform vec4 veilAir;
uniform vec4 veilFloor;  // x: the pool of moonlight, y: the shadow's arms 0..1, z: the smoke 0..1, w: the smoke's radius
uniform vec4 veilShock[${VEIL_SHOCKS}]; // xz: where, z: seconds since, w: how hard
uniform float veilStain; // the remains: a black pool under her, metres
${NOISE}
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(1e-4,dot(ba,ba)),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
void main(){
 float t=veilAt.w;vec4 o=vec4(0.);
 if(vKind.a>.75){
  float x=1.-abs(vUv.x*2.-1.),y=sin(3.1416*vUv.y),life=vKind.g,a=x*x*y*smoothstep(0.,.12,life)*smoothstep(1.,.6,life)*veilAir.x;
  vec3 c=mix(vec3(.46,.20,.98),vec3(.88,.78,1.),smoothstep(.55,1.,x)*.8);o=vec4(c*a*.95,a*.18);
 }else if(vKind.a>.25){
  float x=abs(vUv.x*2.-1.),edge=1.-smoothstep(.25,1.,x),n=mNoise(vec3(vUv.x*7.,t*.16,2.))*.6+mNoise(vec3(vUv.x*17.,t*.23,8.))*.4;
  float a=edge*(.35+.65*n)*smoothstep(0.,.10,vUv.y)*smoothstep(1.,.45,vUv.y)*veilAir.w;
  o=vec4(vec3(.52,.60,.98)*a*.34,a*.02);
 }else{
  vec2 p=vP.xz;float r=length(p),fade=1.-smoothstep(4.2,5.1,r);
  float n=mNoise(vec3(p*1.5,t*.22)),m=mNoise(vec3(p*4.1-t*.18,t*.3));
  // The pool of moonlight.
  float pool=(1.-smoothstep(.9,2.7,r+(n-.5)*.35))*veilFloor.x;
  o.rgb+=vec3(.215,.265,.43)*pool*(.55+.45*m);
  // Her shadow, which has too many arms: they grow, bend at an elbow and open their fingers.
  if(veilFloor.y>.002){
   float d=seg(p,vec2(0.,.12),vec2(0.,-.42),.27,.20);d=min(d,length(p-vec2(0.,-.70))-.15);
   for(int i=0;i<9;i++){
    float k=float(i),late=fract(k*.381),g=clamp(veilFloor.y*1.7-late*.7,0.,1.);g=g*g*(3.-2.*g);if(g<.01)continue;
    float a=-1.5708+(k-4.)*.62+.10*sin(t*1.7+k*2.1),len=(1.15+.75*fract(k*.617))*g;
    vec2 dir=vec2(cos(a),sin(a)),nor=vec2(-dir.y,dir.x)*(mod(k,2.)<.5?1.:-1.);
    vec2 el=dir*len*.52+nor*len*(.20+.05*sin(t*2.3+k)),ha=dir*len+nor*len*.02;
    d=min(d,seg(p,dir*.10,el,.085,.044));d=min(d,seg(p,el,ha,.046,.026));
    vec2 f=normalize(ha-el),fn=vec2(-f.y,f.x);
    for(int j=0;j<4;j++){float s=(float(j)-1.5)*(.055+.018*sin(t*3.+k));d=min(d,seg(p,ha+fn*s*.6,ha+f*(.27-.05*abs(float(j)-1.5))*g+fn*s*2.6,.017,.005));}
   }
   float sh=(1.-smoothstep(-.012,.035,d+(m-.5)*.03))*min(1.,veilFloor.y*4.);
   float glow=smoothstep(.16,.0,abs(d-.02))*veilFloor.y*.16;
   o.rgb=o.rgb*(1.-sh)+vec3(.012,.006,.028)*sh+vec3(.30,.12,.62)*glow*(1.-sh);o.a=max(o.a,sh*.90);
  }
  // Shadow smoke that keeps to the floor: tongues curling round her, violet where they thin.
  if(veilFloor.z>.002){
   float a=atan(p.y,p.x),curl=mNoise(vec3(cos(a)*2.2+r*.7,sin(a)*2.2-r*.5,t*.42)),band=curl*.62+m*.38;
   float reach=veilFloor.w*(.62+.62*band),s=(1.-smoothstep(reach*.55,reach,r))*veilFloor.z,body=s*smoothstep(.18,.62,band+.25*(1.-r/max(.2,veilFloor.w)));
   o.rgb=o.rgb*(1.-body*.92)+vec3(.018,.010,.036)*body;o.a=max(o.a,body*.88);
   o.rgb+=vec3(.26,.10,.58)*smoothstep(.10,.32,s)*smoothstep(.62,.34,s)*.34*veilFloor.z;
  }
  if(veilStain>.01){
   float s=1.-smoothstep(veilStain*.72,veilStain,r+(n-.5)*.7+(m-.5)*.3);
   o.rgb=o.rgb*(1.-s)+vec3(.012,.006,.026)*s;o.a=max(o.a,s*.94);
   o.rgb+=vec3(.32,.14,.66)*smoothstep(.0,.35,s)*smoothstep(.95,.45,s)*.42;
  }
  // Where a hand lands: a ring that runs out, cracks of violet that die away.
  for(int i=0;i<${VEIL_SHOCKS};i++){
   vec4 k=veilShock[i];if(k.w<.01||k.z>1.4)continue;
   vec2 q=p-k.xy;float d=length(q),a=atan(q.y,q.x),go=k.z*2.6;
   float ring=smoothstep(.13,.0,abs(d-go))*max(0.,1.-k.z*1.7);
   float crack=smoothstep(.86,.97,1.-abs(2.*mNoise(vec3(cos(a)*3.1,sin(a)*3.1,float(i)*3.+d*.7))-1.))*smoothstep(.95,.1,d)*max(0.,1.-k.z/1.4);
   o.rgb+=(vec3(.42,.32,.78)*ring*.5+vec3(.62,.30,1.1)*crack*.9)*k.w;
   float dust=smoothstep(go+.25,go*.4,d)*max(0.,1.-k.z*1.3)*(.3+.7*m);o.a=max(o.a,dust*.20*k.w);
  }
  o*=fade;
 }
 if(o.a+o.r+o.g+o.b<.006)discard;
 gl_FragColor=o;
}`;
function veilData(){
 const positions=[],uvs=[],colors=[],indices=[],{half,cells}=DISC;
 for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){positions.push((i/cells*2-1)*half,0,(j/cells*2-1)*half);uvs.push(i/cells,j/cells);colors.push(0,0,0,0);}
 for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){const a=j*(cells+1)+i,b=a+1,c=a+cells+1,d=c+1;indices.push(a,b,d,a,d,c);}
 const quad=(r,g,b,a,rows)=>{const base=positions.length/3;for(let k=0;k<=rows;k++)for(let s=0;s<2;s++){positions.push(0,0,0);uvs.push(s,k/rows);colors.push(r,g,b,a);}for(let k=0;k<rows;k++){const o=base+k*2;indices.push(o,o+1,o+3,o,o+3,o+2);}};
 quad(0,0,0,.5,1);
 let seed=23;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 for(let i=0;i<THREADS;i++)quad((i+rnd()*.7)/THREADS,rnd(),rnd(),1,4);
 const data=new VertexData();data.positions=positions;data.uvs=uvs;data.colors=colors;data.indices=indices;return data;
}
export function createTurnVeil(scene){
 const at=new Float32Array(4),air=new Float32Array(4),floor=new Float32Array(4),shocks=new Float32Array(VEIL_SHOCKS*4);let stain=0,next=0;
 for(let i=0;i<VEIL_SHOCKS;i++)shocks[i*4+2]=9;
 const material=new ShaderMaterial('v04-elena-turn-veil',scene,{vertexSource:VEIL_VS,fragmentSource:VEIL_FS},{attributes:['position','uv','color'],uniforms:['view','viewProjection','veilAt','veilAir','veilFloor','veilShock','veilStain'],needAlphaBlending:true});
 // Premultiplied: light is added, shadow covers.
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=7;
 material.onBindObservable.add(()=>{
  const effect=readyShaderEffect(material._activeEffect??material.getEffect());if(!effect)return;
  effect.setFloat4('veilAt',at[0],at[1],at[2],at[3]);effect.setFloat4('veilAir',air[0],air[1],air[2],air[3]);effect.setFloat4('veilFloor',floor[0],floor[1],floor[2],floor[3]);effect.setFloatArray4('veilShock',shocks);effect.setFloat('veilStain',stain);
 });
 const mesh=new Mesh('v04-elena-turn-veil',scene),data=veilData(),flat=Float32Array.from(data.positions);data.applyToMesh(mesh,true);
 mesh.material=material;mesh.isPickable=false;mesh.applyFog=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);
 const corners=(DISC.cells+1)**2;let shown=false,laid=NaN,laidZ=NaN,disposed=false;
 return {
  mesh,air,floor,shocks,
  get shown(){return shown;},
  show(on){if(disposed||on===shown)return;shown=on;mesh.setEnabled(on);},
  // On the uneven floor round her place (once per place: on arrival, or again when she falls elsewhere).
  lay(x,y,z,heightAt){
   at[0]=x;at[1]=y;at[2]=z;if(laid===x&&laidZ===z)return;laid=x;laidZ=z;
   for(let i=0;i<corners;i++){const h=heightAt(x+flat[i*3],z+flat[i*3+2]);flat[i*3+1]=Math.max(-.6,Math.min(.6,(Number.isFinite(h)?h:y)-y))+.03;}
   mesh.updateVerticesData('position',flat,false,false);
  },
  time(t,dt){at[3]=t;for(let i=0;i<VEIL_SHOCKS;i++)shocks[i*4+2]+=dt;},
  stain(r){stain=r;},
  shock(x,z,power=1){const o=next*4;next=(next+1)%VEIL_SHOCKS;shocks[o]=x-at[0];shocks[o+1]=z-at[2];shocks[o+2]=0;shocks[o+3]=power;},
  clear(){air.fill(0);floor.fill(0);stain=0;for(let i=0;i<VEIL_SHOCKS;i++){shocks[i*4+2]=9;shocks[i*4+3]=0;}},
  prepare(){return material.forceCompilationAsync(mesh).catch(()=>{});},
  dispose(){if(disposed)return;disposed=true;shown=false;mesh.dispose(false,false);material.dispose(false,false);},
 };
}
