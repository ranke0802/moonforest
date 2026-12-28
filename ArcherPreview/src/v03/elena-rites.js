// Elena's rites (0.4, user 2026-12-22: "데스레이만 남발하지말고 … 캐릭터에 맞는 여러 컨셉의 스킬", "마법진은 마음에 드니까
// 유지"): spells that go on after she lets them go. Her cast, its circle and its warning on the floor stay as they were
// (elena-chapter-magic.js); at the release a rite begins here and runs by itself until it is spent.
//
//  The fallen saint
//  - pillars  속죄의 기둥: circles open under the player one after another; a blood-red pillar rises from each.
//  - shards   깨진 성표: her broken emblem's shards fly out of the circle in a fan, then three more along the lines they
//             show first. A guard turns them aside; rock stops them.
//  - drain    뒤집힌 치유: the healing circle turned inside out. Whoever stands in it when it closes feeds her.
//  The witch of grief
//  - swords   장송의 검진: six circles around the player; Joachim's swords rise from them and drive inward one by one.
//             Each shows its line first; step off it or turn the blade aside.
//  - wail     통곡의 파문: her cry gathers at her feet and runs out over the floor, three times. Roll through it or jump over it.
//
// One warning mesh (discs and lanes that follow the floor), one mesh for the running waves, two small instanced models
// (sword, shard): at most four draw calls beside the circles and pillars of boss-skill-vfx.js, none while nothing runs.
// Buffers are made once per fight's magic; nothing is allocated in the frame path.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {canvasCss} from '../canvas-size.js';
import {INK_FADE} from '../character-ink-shaders.js';
import {CHARACTER_STYLE_DEFAULTS} from '../character-style-settings.js';

export const RITES=Object.freeze({
 // gap: seconds between two; fuse: from the open circle to the blow.
 pillars:Object.freeze({count:5,gap:.5,fuse:.95,radius:1.3,lead:.32,height:6.2}),
 // range: from 0.75 m before her to the end of the marked fan (saintShards 10 m). The second handful shows a line for each
 // of its shards (warn seconds, half wide) before it is let go at `second`.
 shards:Object.freeze({count:7,spread:1.25,speed:12.5,range:9,size:.3,gap:.045,second:.95,warn:.62,more:3,narrow:.3,half:.34}),
 drain:Object.freeze({radius:4.1,heal:.06}),
 swords:Object.freeze({count:6,ring:4.7,rise:.62,first:1.15,gap:.46,warn:.82,length:9.4,half:.46,flight:.2,scale:1.95}),
 // gather: seconds each cry stands at her feet before it runs, so that who stands just outside her circle sees it come.
 wail:Object.freeze({count:3,gap:.95,speed:6.9,from:1.5,reach:12.5,half:.36,gather:.42}),
});
const TAU=Math.PI*2,MARKS=12,GRID=7,WAVES=3,SEGMENTS=80,SWORDS=6,SHARDS=12;
const clamp01=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp01(v);return v*v*(3-2*v);};

const markVertex=`precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 color;
uniform mat4 viewProjection;
varying vec2 vUv;varying vec4 vState;varying vec3 vWorld;
void main(){vUv=uv;vState=color;vWorld=position;gl_Position=viewProjection*vec4(position,1.);}`;
// state: x kind (0 disc, 1 lane, 2 wave), y progress, z flash, w opacity
const markFragment=`precision highp float;
uniform sampler2D uAtlas;uniform float uTime;uniform float uWitch;
varying vec2 vUv;varying vec4 vState;varying vec3 vWorld;
${CAVE_FOG_GLSL}
void main(){
 if(vState.w<.01||caveFogHidesInk(vWorld))discard;
 vec3 ink=mix(vec3(.30,.03,.05),vec3(.13,.03,.19),uWitch),mid=mix(vec3(.86,.20,.16),vec3(.74,.16,.44),uWitch),rim=mix(vec3(.60,.10,.09),vec3(.44,.09,.40),uWitch),lock=vec3(1.,.92,.74);
 float progress=clamp(vState.y,0.,1.),flash=vState.z;vec4 paper=texture2D(uAtlas,vWorld.xz*.23);
 if(vState.x>1.5){
  // A cry running over the floor: a thin bright front, light dragged behind it in long soft veins, and a curtain of light that stands on
  // the front and thins upward. No runes: the circle is under her, this is what comes of it (user 2026-12-28).
  float far=1.-smoothstep(.80,1.,progress);vec3 white=mix(mid,vec3(1.,.96,.94),.85);
  if(vUv.y<=.5){
   float band=vUv.y*2.,px=max(fwidth(band),.004);vec4 v1=texture2D(uAtlas,vec2(vUv.x*.9,band*.35-uTime*.35)),v2=texture2D(uAtlas,vec2(vUv.x*2.3+.4,band*.5-uTime*.6));
   float wide=.35+1.1*v1.g,front=1.-smoothstep((.008+px*.4)*wide,(.030+px)*wide,abs(band-.955)),glow=exp(-pow((band-.955)/.075,2.))*.65,vein=smoothstep(.36,.84,v1.g*.6+v2.g*.45)*smoothstep(.05,.95,band)*(1.-smoothstep(.95,1.,band));
   float a=clamp(max(front,glow)+vein*.62+smoothstep(.3,.95,band)*(1.-smoothstep(.95,1.,band))*.16,0.,1.)*far*vState.w;
   if(a<.012)discard;gl_FragColor=vec4(mix(mid*1.08,white,clamp(front+glow*.45+vein*vein*.35,0.,1.))*a,a);return;
  }
  float h=(vUv.y-.5)*2.;vec4 c1=texture2D(uAtlas,vec2(vUv.x*1.1+uTime*.05,h*.16-uTime*.22)),c2=texture2D(uAtlas,vec2(vUv.x*2.9-uTime*.07,h*.22-uTime*.4));
  float sheet=.14+1.15*smoothstep(.32,.78,c1.g*.6+c2.g*.45),a=clamp(pow(1.-h,1.25)*sheet*.95,0.,.92)*far*vState.w;if(a<.01)discard;
  gl_FragColor=vec4(mix(mid*1.08,white,pow(1.-h,4.)*.6)*a,a);return;
 }
 float fill,edge,along;
 if(vState.x<.5){vec2 p=(vUv*2.-1.)*1.06;float r=length(p);if(r>1.02)discard;fill=r;edge=1.-r;along=r;}
 else{vec2 p=vec2((vUv.x*2.-1.)*1.08,vUv.y);if(abs(p.x)>1.02)discard;fill=vUv.y;edge=min(1.-abs(p.x),min(vUv.y,1.-vUv.y)*9.);along=vUv.y;}
 float hot=max(smoothstep(.80,.93,progress),flash);
 float line=1.-smoothstep(.035,.085,edge+(paper.g-.5)*.03);
 float front=max(.02,progress),filled=1.-smoothstep(front-.05,front+.02,fill+(paper.r-.5)*.04),wave=exp(-pow((fill-front)/.045,2.))*smoothstep(.04,.14,progress);
 float a=(.10+filled*(.20+.10*progress)*(.74+.26*paper.a)+wave*.30+line*(.58+.30*progress)+flash*.34)*vState.w;
 vec3 c=mix(mix(ink,mid,.55+.45*filled),lock,clamp(wave*.62+line*hot*.72+flash*.5,0.,1.));c=mix(c,rim,line*(1.-hot)*.8);
 a=clamp(a,0.,.92);if(a<.012)discard;gl_FragColor=vec4(c*a,a);
}`;
const solidVertex=`precision highp float;
attribute vec3 position;attribute vec3 normal;attribute vec4 color;
uniform mat4 viewProjection;uniform vec4 uLine;
varying vec3 vNormal;varying vec4 vColor;varying vec3 vWorld;varying vec3 vLocal;varying float vGone;
#include<instancesDeclaration>
void main(){
 #include<instancesVertex>
 vec4 at=finalWorld*vec4(position,1.);
 // Her line (character-outlines.js HERO_LINE): its width set in CSS pixels and in metres, never under what the picture can hold.
 // The ink's vertices lie on the body; their normal is the way out of it. uLine: pixels, metres, least pixels, the picture's height.
 if(color.a<.5){
  float perMetre=length(vec3(viewProjection[0][1],viewProjection[1][1],viewProjection[2][1]))*uLine.w*.5/max((viewProjection*at).w,.001);
  at.xyz+=mat3(finalWorld)*normal/max(length(finalWorld[0].xyz),1e-4)*max(uLine.x+uLine.y*perMetre,uLine.z)/perMetre;
 }
 vWorld=at.xyz;vLocal=position;vNormal=mat3(finalWorld)*normal;vColor=color;
 #ifdef INSTANCESCOLOR
 vGone=instanceColor.x;
 #else
 vGone=0.;
 #endif
 gl_Position=viewProjection*at;
}`;
const solidFragment=`precision highp float;
uniform sampler2D uAtlas;uniform vec3 uGlow;
varying vec3 vNormal;varying vec4 vColor;varying vec3 vWorld;varying vec3 vLocal;varying float vGone;
${CAVE_FOG_GLSL}
void main(){
 if(caveFogHidesInk(vWorld))discard;
 float grain=texture2D(uAtlas,vec2(vLocal.y*.9+.13,vLocal.x*2.3+vLocal.z*1.7)).r;
 if(vGone>0.&&grain*.86+.07<vGone)discard;
 float burn=vGone>0.?1.-smoothstep(vGone,vGone+.12,grain*.86+.07):0.;
 vec3 n=normalize(vNormal);float facing=dot(n,normalize(vec3(-.35,.72,.60)));
 // Three flat bands like every other body in the game; the ink hull keeps its own colour.
 float band=.70+.18*step(-.05,facing)+.16*step(.45,facing);vec3 c=vColor.a>.5?vColor.rgb*band+uGlow*(.10+.16*(1.-abs(n.y))):vColor.rgb;
 gl_FragColor=vec4(mix(c,uGlow*1.5+vec3(.25),burn),1.);
}`;

// Small solids: lofts of four-cornered sections along +Y with their ink hull (wound the other way) in the same mesh. The hull's vertices
// lie on the body's own and carry the way out of it as their normal; how far they go is the shader's (user 2026-12-28: "검 테두리가 너무 두꺼움").
function solid(parts,ink){
 const positions=[],normals=[],colors=[],indices=[];
 const face=(points,rgb,ways)=>{const [a,b,c]=points,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,base=positions.length/3;
  points.forEach((p,i)=>{positions.push(...p);normals.push(...(ways?ways[i]:[n[0]/l,n[1]/l,n[2]/l]));colors.push(...rgb,ways?0:1);});
  indices.push(base,base+1,base+2);if(points.length>3)indices.push(base,base+2,base+3);};
 const corners=diamond=>diamond?[[1,0],[0,1],[-1,0],[0,-1]]:[[1,1],[-1,1],[-1,-1],[1,-1]];
 for(const part of parts)for(const hull of [false,true]){
  const way=corners(part.diamond),last=part.rows.length-1,rings=part.rows.map(s=>way.map(([x,z])=>[x*s.w,s.y,z*s.t])),
   outs=part.rows.map((s,i)=>way.map(([x,z])=>[x,i===0?-1:i===last?(part.point?2.4:1):0,z]));
  const quad=(points,ways,rgb)=>hull?face([...points].reverse(),ink,[...ways].reverse()):face(points,rgb);
  for(let i=0;i<last;i++)for(let k=0;k<4;k++){const j=(k+1)%4;quad([rings[i][k],rings[i][j],rings[i+1][j],rings[i+1][k]],[outs[i][k],outs[i][j],outs[i+1][j],outs[i+1][k]],part.color?.(i,k)??part.rgb);}
  for(const [i,down] of [[0,true],[last,false]]){const turn=list=>down?[...list].reverse():list;quad(turn(rings[i]),turn(outs[i]),part.rgb);}
 }
 const data=new VertexData();data.positions=positions;data.normals=normals;data.colors=colors;data.indices=indices;return data;
}
export function swordShape(){
 const steel=[.80,.78,.86],shade=[.56,.52,.66],gold=[.70,.56,.36],grip=[.27,.17,.19];
 return solid([
  {diamond:true,point:true,rgb:steel,color:(i,k)=>k%2?steel:shade,rows:[{y:.02,w:.040,t:.012},{y:.62,w:.035,t:.010},{y:.90,w:.029,t:.008},{y:1.06,w:.003,t:.001}]},
  {rgb:gold,rows:[{y:-.018,w:.145,t:.020},{y:.022,w:.145,t:.020}]},
  {rgb:grip,rows:[{y:-.245,w:.017,t:.017},{y:-.018,w:.019,t:.019}]},
  {rgb:gold,rows:[{y:-.300,w:.024,t:.024},{y:-.245,w:.034,t:.034}]},
 ],[.07,.03,.10]);
}
export function shardShape(){
 const gold=[.95,.80,.46],dim=[.66,.46,.26];
 return solid([{diamond:true,point:true,rgb:gold,color:(i,k)=>(i+k)%2?gold:dim,rows:[{y:-.30,w:.012,t:.006},{y:-.05,w:.115,t:.034},{y:.12,w:.085,t:.028},{y:.52,w:.004,t:.002}]}],[.13,.02,.04]);
}

const LOW=new Vector3(-1e4,-1e4,-1e4),HIGH=new Vector3(1e4,1e4,1e4);
// ground(x,z): the floor's height; atlas: the shared brush texture; vfx(): boss-skill-vfx.js; strike(blow): lands a blow
// ({kind,damage,source,guard,heavy}) and says what became of it ('hit','evade','block','parry','none').
// clear(from,to): whether nothing solid stands between two points of the floor.
export function createElenaRites({scene,witch=false,atlas,ground=()=>0,clear:open=()=>true,vfx=()=>null,sound=()=>{},rules=RITES}){
 const theme={witch};
 function shader(name,vertexSource,fragmentSource,attributes,uniforms){
  const material=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{attributes,uniforms:['viewProjection',...uniforms,'caveFogRect','caveFogActive','caveFogOrigin'],samplers:['uAtlas','caveFogMap'],needAlphaBlending:name.endsWith('marks')});
  material.setTexture('uAtlas',atlas);bindCaveFogMaterial(scene,material);material.onBindObservable.add(()=>bindCaveFogMaterial(scene,material,material._activeEffect));return material;
 }
 const ready=mesh=>{mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.setBoundingInfo(new BoundingInfo(LOW,HIGH));mesh.setEnabled(false);mesh.metadata={...mesh.metadata,moonforestWarmMaterial:true};return mesh;};
 const ink=shader('elena-rite-marks',markVertex,markFragment,['position','uv','color'],['uTime','uWitch']);
 ink.alphaMode=Constants.ALPHA_PREMULTIPLIED;ink.disableDepthWrite=true;ink.backFaceCulling=false;ink.setFloat('uTime',0);ink.setFloat('uWitch',witch?1:0);
 const body=shader('elena-rite-solid',solidVertex,solidFragment,['position','normal','color'],['world','uGlow','uLine']);
 body.onBindObservable.add(()=>{const effect=body._activeEffect??body.getEffect();if(effect){const css=canvasCss(scene.getEngine());effect.setFloat4('uLine',scene.metadata?.characterStyleSettings?.player?.outlineWidth??CHARACTER_STYLE_DEFAULTS.player.outlineWidth,INK_FADE.hullMetres,INK_FADE.hullFloor*(scene.getEngine().getHardwareScalingLevel?.()||1),css.height);}});
 body.backFaceCulling=true;body.setVector3('uGlow',witch?new Vector3(.62,.16,.52):new Vector3(.86,.24,.14));

 // ---- the floor's warnings ----
 const per=(GRID+1)*(GRID+1),place=new Float32Array(MARKS*per*3),state=new Float32Array(MARKS*per*4),uvs=new Float32Array(MARKS*per*2),faces=[];
 for(let m=0;m<MARKS;m++)for(let r=0;r<=GRID;r++)for(let c=0;c<=GRID;c++){const v=m*per+r*(GRID+1)+c;uvs[v*2]=c/GRID;uvs[v*2+1]=r/GRID;if(r<GRID&&c<GRID)faces.push(v,v+GRID+1,v+1,v+1,v+GRID+1,v+GRID+2);}
 const marksMesh=new Mesh('elena-rite-marks',scene),markData=new VertexData();markData.positions=place;markData.uvs=uvs;markData.colors=state;markData.indices=faces;markData.applyToMesh(marksMesh,true);marksMesh.hasVertexAlpha=true;marksMesh.material=ink;ready(marksMesh);
 const marks=Array.from({length:MARKS},(_,index)=>({index,on:false,kind:0,x:0,z:0,r:0,dx:0,dz:1,length:0,half:0,age:0,fuse:1,after:.2,struck:false,done:null}));
 let placed=false;
 // ---- the running cries ----
 const wavePlace=new Float32Array(WAVES*(SEGMENTS+1)*9),waveState=new Float32Array(WAVES*(SEGMENTS+1)*12),waveUv=new Float32Array(WAVES*(SEGMENTS+1)*6),waveFaces=[],cosine=new Float32Array(SEGMENTS+1),sine=new Float32Array(SEGMENTS+1);
 for(let i=0;i<=SEGMENTS;i++){cosine[i]=Math.cos(i/SEGMENTS*TAU);sine[i]=Math.sin(i/SEGMENTS*TAU);}
 for(let w=0;w<WAVES;w++)for(let i=0;i<=SEGMENTS;i++){const v=(w*(SEGMENTS+1)+i)*3;for(let k=0;k<3;k++){waveUv[(v+k)*2]=i/SEGMENTS*9;waveUv[(v+k)*2+1]=k*.5;waveState[(v+k)*4]=2;}if(i<SEGMENTS)for(let k=0;k<2;k++){const a=v+k,b=a+3;waveFaces.push(a,b,a+1,a+1,b,b+1);}}
 const waveMesh=new Mesh('elena-rite-waves',scene),waveData=new VertexData();waveData.positions=wavePlace;waveData.uvs=waveUv;waveData.colors=waveState;waveData.indices=waveFaces;waveData.applyToMesh(waveMesh,true);waveMesh.hasVertexAlpha=true;waveMesh.material=ink;ready(waveMesh);
 const waves=Array.from({length:WAVES},()=>({on:false,x:0,z:0,r:0,wait:0,struck:false}));
 // ---- swords and shards ----
 function instanced(name,data,count){const mesh=new Mesh(name,scene);data.applyToMesh(mesh);mesh.material=body;ready(mesh);const matrix=new Float32Array(16*count),tint=new Float32Array(4*count);mesh.thinInstanceSetBuffer('matrix',matrix,16,false);mesh.thinInstanceSetBuffer('color',tint,4,false);return {mesh,matrix,tint};}
 const swordSet=instanced('elena-rite-swords',swordShape(),SWORDS),shardSet=instanced('elena-rite-shards',shardShape(),SHARDS);
 const swords=Array.from({length:SWORDS},()=>({on:false,x:0,y:0,z:0,floor:0,dx:0,dz:1,age:0,rise:0,at:0,mark:null,fired:false,struck:false,gone:0,broken:false})),shards=Array.from({length:SHARDS},()=>({on:false,x:0,y:0,z:0,dx:0,dz:1,went:0,far:0,wait:0,spin:0,gone:0,struck:false}));
 const rites=Array.from({length:3},()=>({kind:null,t:0,step:0,x:0,z:0,yaw:0,damage:0}));
 const matrix=new Matrix(),turn=new Quaternion(),roll=new Quaternion(),size=new Vector3(),at=new Vector3(),aim=new Vector3(),source=new Vector3(),blow={kind:'',damage:0,source,guard:false,heavy:false};
 const known={x:0,z:0,vx:0,vz:0,fresh:false},from={x:0,y:0,z:0},to={x:0,y:0,z:0};
 let clock=0,random=Math.random,disposed=false,live=0;

 function freeMark(){for(const mark of marks)if(!mark.on)return mark;return marks.reduce((a,b)=>a.age/a.fuse>b.age/b.fuse?a:b);}
 function lay(mark,at3){
  const base=mark.index*per;for(let r=0;r<=GRID;r++)for(let c=0;c<=GRID;c++){const v=(base+r*(GRID+1)+c)*3;at3(c/GRID,r/GRID);place[v]=at.x;place[v+1]=ground(at.x,at.z)+.07;place[v+2]=at.z;}
  placed=true;mark.on=true;mark.age=0;mark.struck=false;
 }
 function disc(x,z,r,fuse){const mark=freeMark();mark.kind=0;mark.x=x;mark.z=z;mark.r=r;mark.fuse=fuse;mark.after=.22;lay(mark,(u,v)=>{at.x=x+(u*2-1)*r*1.06;at.z=z+(v*2-1)*r*1.06;});return mark;}
 function lane(x,z,dx,dz,length,half,fuse){const mark=freeMark();mark.kind=1;mark.x=x;mark.z=z;mark.dx=dx;mark.dz=dz;mark.length=length;mark.half=half;mark.fuse=fuse;mark.after=.18;lay(mark,(u,v)=>{const a=(u*2-1)*half*1.08,l=v*length;at.x=x+dx*l+dz*a;at.z=z+dz*l-dx*a;});return mark;}

 function take(kind,x,z,yaw,damage){const rite=rites.find(row=>!row.kind)??rites[0];rite.kind=kind;rite.t=0;rite.step=0;rite.x=x;rite.z=z;rite.yaw=yaw;rite.damage=damage;return rite;}
 function pillar(x,z,damage,marked=true){const v=vfx();v?.ritePillar?.({x,y:ground(x,z),z},rules.pillars.radius,rules.pillars.height,witch,{marked});sound('pillar',{x,y:ground(x,z),z});}
 // How far a shard flies from (x,z): to the end of its range, or to the rock before it.
 function flight(x,z,dx,dz){
  const range=rules.shards.range;from.x=x;from.z=z;from.y=to.y=ground(x,z);to.x=x+dx*range;to.z=z+dz*range;if(open(from,to)!==false)return range;
  let far=0;for(let d=.5;d<range;d+=.5){to.x=x+dx*d;to.z=z+dz*d;if(open(from,to)===false)break;far=d;}return far;
 }
 const angle=(i,count,spread)=>(count>1?i/(count-1)-.5:0)*spread;
 function loose(x,y,z,yaw,count,spread,gap){
  for(let i=0;i<count;i++){const shard=shards.find(row=>!row.on);if(!shard)return;const a=yaw+angle(i,count,spread);shard.on=true;shard.dx=Math.sin(a);shard.dz=Math.cos(a);shard.x=x+shard.dx*.75;shard.z=z+shard.dz*.75;shard.y=y;shard.went=0;shard.far=flight(shard.x,shard.z,shard.dx,shard.dz);shard.wait=.01+gap*(i%2?count-i:i);shard.spin=random()*TAU;shard.gone=0;shard.struck=false;}
 }
 // The cast is over: the rite begins. origin: where she stands; aimAt: the place her circle marked.
 function begin(kind,{origin,aimAt,yaw=0,damage=30}){
  if(disposed)return;live=1;
  if(kind==='pillars'){take(kind,aimAt.x,aimAt.z,yaw,damage);pillar(aimAt.x,aimAt.z,damage,false);return;}
  if(kind==='shards'){const y=(origin.y??ground(origin.x,origin.z))+1.15;take(kind,origin.x,origin.z,yaw,damage).y=y;loose(origin.x,y,origin.z,yaw,rules.shards.count,rules.shards.spread,rules.shards.gap);vfx()?.riteShardLaunch?.({x:origin.x,y,z:origin.z},yaw,witch);sound('shards',origin);return;}
  if(kind==='swords'){
   const R=rules.swords,start=random()*TAU,rite=take(kind,known.x,known.z,start,damage);
   for(let i=0;i<R.count;i++){const a=start+i/R.count*TAU,s=swords[i];s.on=true;s.x=rite.x+Math.sin(a)*R.ring;s.z=rite.z+Math.cos(a)*R.ring;s.floor=ground(s.x,s.z);s.y=s.floor-2.2;s.dx=-Math.sin(a);s.dz=-Math.cos(a);s.age=-i*.07;s.at=R.first+((i*5)%R.count)*R.gap;s.mark=null;s.fired=false;s.struck=false;s.broken=false;s.gone=0;vfx()?.riteSeal?.({x:s.x,y:s.floor,z:s.z},.95,s.at+.7,witch);}
   sound('swords',{x:rite.x,y:ground(rite.x,rite.z),z:rite.z});return;
  }
  if(kind==='wail'){take(kind,origin.x,origin.z,yaw,damage);return;}
 }
 function runRite(rite,dt){
  rite.t+=dt;
  if(rite.kind==='pillars'){
   const R=rules.pillars;while(rite.step<R.count-1&&rite.t>=rite.step*R.gap){rite.step++;const ahead=rite.step%2?R.lead:0,x=known.x+known.vx*ahead,z=known.z+known.vz*ahead,mark=disc(x,z,R.radius,R.fuse);mark.done='pillar';mark.damage=rite.damage;vfx()?.riteSeal?.({x,y:ground(x,z),z},R.radius*1.16,R.fuse+1.0,witch);}
   if(rite.t>R.count*R.gap+R.fuse)rite.kind=null;
  }else if(rite.kind==='shards'){
   // A second, narrower handful after the first: aimed where the player stands, shown line by line, then let go along them.
   const R=rules.shards;
   if(!rite.step&&rite.t>=R.second-R.warn){rite.step=1;rite.yaw=Math.atan2(known.x-rite.x,known.z-rite.z);for(let i=0;i<R.more;i++){const a=rite.yaw+angle(i,R.more,R.narrow),dx=Math.sin(a),dz=Math.cos(a),x=rite.x+dx*.75,z=rite.z+dz*.75;lane(x,z,dx,dz,Math.max(.5,flight(x,z,dx,dz)),R.half,R.warn);}}
   if(rite.step===1&&rite.t>=R.second){rite.step=2;loose(rite.x,rite.y,rite.z,rite.yaw,R.more,R.narrow,.05);vfx()?.riteShardLaunch?.({x:rite.x,y:rite.y,z:rite.z},rite.yaw,witch);sound('shards',rite);}
   if(rite.t>2.4)rite.kind=null;
  }else if(rite.kind==='wail'){
   const R=rules.wail;while(rite.step<R.count&&rite.t>=rite.step*R.gap){const wave=waves[rite.step%WAVES];wave.on=true;wave.x=rite.x;wave.z=rite.z;wave.r=R.from;wave.wait=R.gather;wave.struck=false;wave.damage=rite.damage;rite.step++;vfx()?.riteWail?.({x:rite.x,y:ground(rite.x,rite.z),z:rite.z},witch);sound('wail',{x:rite.x,y:0,z:rite.z});}
   if(rite.t>R.count*R.gap+R.gather+R.reach/R.speed)rite.kind=null;
  }else if(rite.kind==='swords'&&rite.t>rules.swords.first+rules.swords.count*rules.swords.gap+1)rite.kind=null;
 }
 const dirQ=(dx,dy,dz)=>{aim.set(dx,dy,dz).normalize();const cos=aim.y;if(cos<-.9999)return turn.copyFromFloats(1,0,0,0);turn.copyFromFloats(aim.z,0,-aim.x,1+cos).normalize();return turn;};
 function moveSwords(dt){
  let any=false;const R=rules.swords;
  for(let i=0;i<SWORDS;i++){
   const s=swords[i];swordSet.tint[i*4]=s.gone;if(!s.on){swordSet.matrix.fill(0,i*16,i*16+16);continue;}any=true;s.age+=dt;
   const up=ease(s.age/R.rise),warnAt=s.at-R.warn;
   if(!s.mark&&s.age>=warnAt&&!s.fired){const dx=known.x-s.x,dz=known.z-s.z,d=Math.hypot(dx,dz)||1;s.dx=dx/d;s.dz=dz/d;s.mark=lane(s.x,s.z,s.dx,s.dz,R.length,R.half,R.warn);}
   const lower=ease((s.age-warnAt)/(R.warn*.5));let along=0,y=s.floor-2.2+(2.2+2.45)*up,dx=s.dx*lower,dy=1-lower,dz=s.dz*lower;
   if(lower>0){y=s.floor+2.45+(1.12-2.45)*lower;along=-.5*ease((s.age-s.at+.3)/.3);}
   if(s.age>=s.at){
    const u=(s.age-s.at)/R.flight;if(!s.fired){s.fired=true;sound('thrust',s);}
    along=-.5+(R.length-.9)*Math.min(1,u*(2-Math.min(1,u)));dy=-.05;y=s.floor+1.12;
    if(u>=1){s.gone=clamp01((s.age-s.at-R.flight)/.42);if(s.gone>=1){s.on=false;swordSet.matrix.fill(0,i*16,i*16+16);continue;}}
    if(!s.trail){s.trail=true;vfx()?.riteSwordTrail?.({x:s.x,y,z:s.z},{x:s.x+s.dx*R.length,y,z:s.z+s.dz*R.length},witch);}
   }else s.trail=false;
   if(s.broken){s.gone=Math.min(1,s.gone+dt*4);if(s.gone>=1){s.on=false;swordSet.matrix.fill(0,i*16,i*16+16);continue;}}
   s.along=along;at.set(s.x+s.dx*along,y,s.z+s.dz*along);size.setAll(R.scale);dirQ(dx,dy,dz);Quaternion.RotationAxisToRef(aim,s.age*(s.age<s.at?.6:0)+i,roll);roll.multiplyToRef(turn,turn);Matrix.ComposeToRef(size,turn,at,matrix);matrix.copyToArray(swordSet.matrix,i*16);swordSet.tint[i*4]=s.gone;
  }
  if(any){swordSet.mesh.thinInstanceBufferUpdated('matrix');swordSet.mesh.thinInstanceBufferUpdated('color');}
  if(any!==swordSet.mesh.isEnabled(false))swordSet.mesh.setEnabled(any);return any;
 }
 function moveShards(dt){
  let any=false;const R=rules.shards;
  for(let i=0;i<SHARDS;i++){
   const s=shards[i];if(!s.on){shardSet.matrix.fill(0,i*16,i*16+16);continue;}any=true;
   if(s.wait>0){s.wait-=dt;if(s.wait<=0)vfx()?.riteShardTrail?.({x:s.x,y:s.y,z:s.z},{x:s.x+s.dx*s.far*.8,y:s.y-.25,z:s.z+s.dz*s.far*.8},witch);}else if(!s.gone){s.went+=R.speed*dt;s.x+=s.dx*R.speed*dt;s.z+=s.dz*R.speed*dt;}
   if(s.went>=s.far||s.gone){s.gone=Math.min(1,s.gone+dt*5);if(s.gone>=1){s.on=false;shardSet.matrix.fill(0,i*16,i*16+16);continue;}}
   s.spin+=dt*9;at.set(s.x,s.y,s.z);const floor=ground(s.x,s.z)+.95;s.y+=(floor-s.y)*Math.min(1,dt*3.5);
   size.setAll(1.7);dirQ(s.dx,0,s.dz);Quaternion.RotationAxisToRef(aim,s.spin,roll);roll.multiplyToRef(turn,turn);Matrix.ComposeToRef(size,turn,at,matrix);matrix.copyToArray(shardSet.matrix,i*16);shardSet.tint[i*4]=s.gone;
  }
  if(any){shardSet.mesh.thinInstanceBufferUpdated('matrix');shardSet.mesh.thinInstanceBufferUpdated('color');}
  if(any!==shardSet.mesh.isEnabled(false))shardSet.mesh.setEnabled(any);return any;
 }
 function moveWaves(dt){
  let any=false;const R=rules.wail;
  for(let w=0;w<WAVES;w++){
   const wave=waves[w],base=w*(SEGMENTS+1)*3;if(wave.on){if(wave.wait>0)wave.wait-=dt;else{wave.r+=R.speed*dt;if(wave.r>=R.reach)wave.on=false;}}
   if(!wave.on){for(let v=base;v<base+(SEGMENTS+1)*3;v++)waveState[v*4+3]=0;continue;}any=true;
   const u=wave.r/R.reach,rise=1-Math.max(0,wave.wait)/R.gather,back=Math.max(.2,wave.r-2.1),tall=1.25*(1-.4*u)*(.25+.75*rise);
   for(let i=0;i<=SEGMENTS;i++){const v=(base+i*3)*3,fx=wave.x+cosine[i]*wave.r,fz=wave.z+sine[i]*wave.r,y=ground(fx,fz)+.08;
    wavePlace[v]=wave.x+cosine[i]*back;wavePlace[v+1]=y;wavePlace[v+2]=wave.z+sine[i]*back;wavePlace[v+3]=fx;wavePlace[v+4]=y;wavePlace[v+5]=fz;wavePlace[v+6]=fx+cosine[i]*.16;wavePlace[v+7]=y+tall;wavePlace[v+8]=fz+sine[i]*.16;}
   for(let v=base;v<base+(SEGMENTS+1)*3;v++){waveState[v*4+1]=u;waveState[v*4+3]=.45+.55*rise;}
  }
  if(any||waveMesh.isEnabled(false)){waveMesh.updateVerticesData('position',wavePlace,false);waveMesh.updateVerticesData('color',waveState,false);}
  if(any!==waveMesh.isEnabled(false))waveMesh.setEnabled(any);return any;
 }
 function moveMarks(dt){
  let any=false;
  for(const mark of marks){
   if(mark.on){mark.age+=dt;if(mark.age>=mark.fuse+mark.after)mark.on=false;}
   const base=mark.index*per,progress=mark.on?clamp01(mark.age/mark.fuse):0,flash=mark.on&&mark.age>=mark.fuse?1-(mark.age-mark.fuse)/mark.after:0,opacity=mark.on?(mark.age>=mark.fuse?flash:Math.min(1,mark.age*9)):0;any||=mark.on;
   for(let v=base;v<base+per;v++){const o=v*4;state[o]=mark.kind;state[o+1]=progress;state[o+2]=flash;state[o+3]=opacity;}
  }
  if(any||marksMesh.isEnabled(false)){if(placed){marksMesh.updateVerticesData('position',place,false);placed=false;}marksMesh.updateVerticesData('color',state,false);}
  if(any!==marksMesh.isEnabled(false))marksMesh.setEnabled(any);return any;
 }
 return {
  meshes:[marksMesh,waveMesh,swordSet.mesh,shardSet.mesh],rules,theme,get active(){return live>0;},
  // The two programs with their real vertex layouts, for the arrival's shader job.
  async prepare(){await ink.forceCompilationAsync(marksMesh);await body.forceCompilationAsync(swordSet.mesh,{useInstances:true});},
  begin,
  // Once per game frame before the blows are weighed. player: a position.
  update(dt,player){
   if(disposed)return;
   if(player){if(known.fresh&&dt>0){const k=Math.min(1,dt*8),vx=(player.x-known.x)/dt,vz=(player.z-known.z)/dt,v=Math.hypot(vx,vz),c=v>5?5/v:1;known.vx+=(vx*c-known.vx)*k;known.vz+=(vz*c-known.vz)*k;}known.x=player.x;known.z=player.z;known.fresh=true;}
   if(!live)return;clock=(clock+dt)%600;ink.setFloat('uTime',clock);
   let running=false;for(const rite of rites)if(rite.kind){runRite(rite,dt);running=true;}
   const a=moveSwords(dt),b=moveShards(dt),c=moveWaves(dt),d=moveMarks(dt);if(!running&&!a&&!b&&!c&&!d)live=0;
  },
  // The blows of this frame. body: {x,y,z,radius,airborne}; land(blow): see createElenaRites.
  contacts(body,land){
   if(!live||disposed)return;const p=body,reach=body.radius;
   for(const mark of marks)if(mark.on&&mark.done==='pillar'&&!mark.struck&&mark.age>=mark.fuse){
    mark.struck=true;pillar(mark.x,mark.z,mark.damage);if(Math.hypot(p.x-mark.x,p.z-mark.z)<=mark.r+reach){blow.kind='pillar';blow.damage=mark.damage;blow.guard=false;blow.heavy=false;source.set(mark.x,ground(mark.x,mark.z),mark.z);land(blow);}
   }
   for(const wave of waves)if(wave.on&&!wave.struck&&!(wave.wait>0)){
    const d=Math.hypot(p.x-wave.x,p.z-wave.z);if(Math.abs(d-wave.r)<=rules.wail.half+reach*.6){
     if(body.airborne){wave.struck=true;continue;}
     wave.struck=true;blow.kind='wail';blow.damage=wave.damage;blow.guard=false;blow.heavy=false;source.set(wave.x,ground(wave.x,wave.z)+.8,wave.z);land(blow);}
   }
   for(const s of shards)if(s.on&&!s.struck&&!s.gone&&s.wait<=0&&Math.hypot(p.x-s.x,p.z-s.z)<=rules.shards.size+reach){
    s.struck=true;blow.kind='shard';blow.damage=rites.find(row=>row.kind==='shards')?.damage??28;blow.guard=true;blow.heavy=false;source.set(s.x-s.dx*1.2,s.y+.1,s.z-s.dz*1.2);const became=land(blow);if(became!=='evade'&&became!=='none'){s.gone=.01;vfx()?.riteShatter?.({x:s.x,y:s.y,z:s.z},witch);}else s.struck=became==='evade';}
   for(const s of swords)if(s.on&&s.fired&&!s.struck&&!s.broken){
    const u=(s.age-s.at)/rules.swords.flight;if(u>1.05){s.struck=true;continue;}
    const rx=p.x-s.x,rz=p.z-s.z,l=rx*s.dx+rz*s.dz,side=Math.abs(rx*s.dz-rz*s.dx),tip=s.along+1.06*rules.swords.scale;
    if(l>=-.2&&l<=Math.min(tip,rules.swords.length)+.1&&side<=rules.swords.half+reach*.7&&tip>=l-.1){
     s.struck=true;blow.kind='sword';blow.damage=rites.find(row=>row.kind==='swords')?.damage??54;blow.guard=true;blow.heavy=false;source.set(p.x-s.dx*1.6,s.floor+1.15,p.z-s.dz*1.6);const became=land(blow);if(became==='parry'||became==='block'){s.broken=true;s.gone=.05;vfx()?.riteShatter?.({x:p.x-s.dx*.6,y:s.floor+1.15,z:p.z-s.dz*.6},witch,1.5);}
    }
   }
  },
  // She is broken out of her cast: what has not struck yet comes to nothing.
  cancel(){for(const rite of rites)rite.kind=null;for(const mark of marks)if(mark.on&&mark.age<mark.fuse){mark.on=false;mark.struck=true;}for(const s of swords)if(s.on&&!s.fired){s.broken=true;s.gone=.05;}for(const s of shards)if(s.on)s.gone=Math.max(s.gone,.05);},
  clear(){for(const rite of rites)rite.kind=null;for(const mark of marks)mark.on=false;for(const wave of waves)wave.on=false;for(const s of swords)s.on=false;for(const s of shards)s.on=false;for(const mesh of [marksMesh,waveMesh,swordSet.mesh,shardSet.mesh])mesh.setEnabled(false);known.fresh=false;known.vx=known.vz=0;live=0;},
  seed(fn){random=fn;},
  inspect:()=>({active:live>0,rites:rites.filter(row=>row.kind).map(row=>row.kind),marks:marks.filter(row=>row.on).length,waves:waves.filter(row=>row.on).length,swords:swords.filter(row=>row.on).length,shards:shards.filter(row=>row.on).length,
   // What the floor shows now (tests): the warnings with their age, the cries with the time they still stand.
   shown:marks.filter(row=>row.on&&row.age<row.fuse).map(({kind,x,z,r,dx,dz,length,half,age,fuse})=>({kind,x,z,r,dx,dz,length,half,age,fuse})),cries:waves.filter(row=>row.on).map(({r,wait})=>({r,wait})),flying:shards.filter(row=>row.on&&!row.gone).map(({x,z,wait})=>({x,z,wait}))}),
  dispose(){if(disposed)return;disposed=true;for(const mesh of [marksMesh,waveMesh,swordSet.mesh,shardSet.mesh])mesh.dispose(false,false);ink.dispose(false,false);body.dispose(false,false);},
 };
}
