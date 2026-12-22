// Elena's turn: the witch's own limbs push out of the falling saint (2026-11-30, user: "손이 뻗어나가는
// 컷씬 괜찮은데, 기괴해도 괜찮으니까 비탄의 마녀 엘레나의 팔다리 부분을 잘라 활용해서 하는건 어떨까?").
//
// - Three limbs are copied out of the witch's skinned body (elena-limbs-cut.js), baked in their bind
//   pose: two of her extra arms and her front foot. 22 thin instances in all (the stand-in's count),
//   one mesh per limb: three draw calls while shown, no shadows, no outline shells (so they read a
//   little softer than the inked witch).
// - One instanced ShaderMaterial paints them like the witch (mourning-elena-look.js: her texture, band
//   shading, exposure, fog, the cave's sight mask). It samples her own texture: no new texture. Her
//   own material is not touched (it has no instanced variant).
// - A limb pushes out along its own direction, unstretched; the part still inside her is clipped at
//   its anchor (a plane across the limb, per instance), so it never shows through her back. The cut
//   shoulder stays inside her body.
// - Not ready yet or not cut: nothing grows (createTurnArms; until 2026-12-02 the stand-in arms of
//   elena-cinema.js played then).
//
// Lifetime: the witch's cave visit, like the stand-in (elena-fight.js effects/disposeEffects). The
// shader compiles in prepare() on arrival, behind the loading picture, against a placeholder triangle
// with the same attributes; feed() cuts the limbs in the shared preparation budget (steps named
// 'mourning-limbs') once her model library is loaded, then swaps in her texture. dispose() frees the
// meshes and the material, never her texture.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BindFogParameters} from '@babylonjs/core/Materials/materialHelper.functions.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogVertexDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogVertex.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogFragmentDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/fogFragment.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial,caveFogFallback,readyShaderEffect} from '../cave-fog-binding.js';
import {createBossPreparation} from '../boss-preparation.js';
import {characterStyleFor} from '../character-style.js';
import {ARM_COUNT,armLayout} from './elena-cinema.js';
import {cutLimbsWork,limbSourceFromMesh} from './elena-limbs-cut.js';

// Measured on mourning-elena (r10, 44,166 triangles; VM script, 2026-11-30): triangles / shoulder-rim
// edges / elbow or knee bend. reach: the limb's length (shoulder to tip) per metre of the stand-in
// arm's length; bury: the share of the limb from its shoulder that stays inside her even when fully
// out. Her shoulders are wide (0.2-0.33 of the limb's length across up to 0.1 of it, the foot's
// hip 0.28); by 0.2 the upper arm and the thigh are 0.13-0.2 across, so that is where she is cut.
export const ELENA_LIMBS=Object.freeze({
 step:'mourning-limbs',
 types:Object.freeze([
  Object.freeze({group:'MidHand.R',count:8,reach:.65,bury:.2}),   // 1,374 / 34 / 38°
  Object.freeze({group:'OuterHand.L',count:8,reach:.68,bury:.22}), //   640 / 24 / 75°
  Object.freeze({group:'FrontFoot.R',count:6,reach:.55,bury:.2,low:true}), // 1,012 / 104 / 34°
 ]),
 // The anchors sit at this share of the stand-in's ring (closer to her middle), so the cut across a
 // limb stays inside her.
 ring:.35,
});

const TAU_LIMBS=Math.PI*2;
const vertexSource=`precision highp float;
attribute vec3 position;attribute vec3 normal;attribute vec2 uv;
uniform mat4 view,viewProjection,paintMatrix;
varying vec3 paintNormal;varying vec2 paintUV;varying vec3 paintPosition;varying float limbAxis;varying float limbCut;
#include<instancesDeclaration>
#include<fogVertexDeclaration>
void main(){
 #include<instancesVertex>
 vec4 worldPos=finalWorld*vec4(position,1.);
 paintPosition=worldPos.xyz;paintNormal=normalize(mat3(finalWorld)*normal);
 paintUV=(paintMatrix*vec4(uv,1.,0.)).xy;
 limbAxis=position.y;
 #ifdef INSTANCESCOLOR
 limbCut=instanceColor.x;
 #else
 limbCut=-1.;
 #endif
 #include<fogVertex>
 gl_Position=viewProjection*worldPos;
}`;
const fragmentSource=`precision highp float;
varying vec3 paintNormal;varying vec2 paintUV;varying vec3 paintPosition;varying float limbAxis;varying float limbCut;
uniform sampler2D paintSampler;uniform vec3 paintBase;uniform float paintHardwareSRGB,paintExposure;
#include<fogFragmentDeclaration>
${CAVE_FOG_GLSL}
vec3 paintToLinear(vec3 x){return mix(x/12.92,pow((x+.055)/1.055,vec3(2.4)),step(vec3(.04045),x));}
vec3 paintToSRGB(vec3 x){return mix(x*12.92,1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),x));}
void main(){
 if(limbAxis<limbCut)discard;
 vec4 texel=texture2D(paintSampler,paintUV);
 vec3 base=paintHardwareSRGB<.5?paintToLinear(texel.rgb):texel.rgb;base*=paintBase;
 vec3 n=normalize(paintNormal)*(gl_FrontFacing?1.:-1.);
 float facing=dot(n,normalize(vec3(-.35,.65,.75)));
 float band=.78+.14*smoothstep(-.10,-.02,facing)+.12*smoothstep(.48,.56,facing);
 // Subtle crimson-amethyst Fresnel aura so emerging limbs integrate with the transformation light pillar.
 float fresRim=pow(1.-abs(n.z),2.6);
 vec3 lit=clamp(base*band*paintExposure+vec3(.22,.05,.18)*fresRim,0.,1.);
 vec4 color=vec4(paintToSRGB(lit),1.);
 #include<fogFragment>
 color.rgb=caveFogShadeSurface(color.rgb,paintPosition,0.);
 gl_FragColor=color;
}`;

// One small triangle with the limbs' attributes: the shader compiles against it before her model.
function placeholder(){const data=new VertexData();data.positions=[0,0,0,.01,0,0,0,.01,0];data.normals=[0,0,1,0,0,1,0,0,1];data.uvs=[0,0,1,0,0,1];data.indices=[0,1,2];return data;}
// The body mesh of her model: the skinned one with the most vertices.
function bodyOf(container){let best=null;for(const mesh of container?.meshes??[]){if(!mesh?.skeleton||mesh.metadata?.moonforestOutline)continue;if(!best||(mesh.getTotalVertices?.()??0)>(best.getTotalVertices?.()??0))best=mesh;}return best;}
// Her colour map: the loader's material (the source keeps it; her clones wear the paint material),
// or the paint material's own sampler if the source ever wears it.
export function limbTextureOf(mesh){const material=mesh?.material;return material?.albedoTexture??material?.diffuseTexture??material?._textures?.paintSampler??null;}
// Which limb each row of the stand-in's layout gets: the low rows the foot, the rest the arms in turn.
export function limbSlots(layout,types=ELENA_LIMBS.types){
 const used=types.map(()=>0),slots=[];let turn=0;
 const free=i=>used[i]<types[i].count;
 for(const row of layout){
  let type=-1;
  if(row.height<.55)for(let i=0;i<types.length&&type<0;i++)if(types[i].low&&free(i))type=i;
  for(let n=0;n<types.length&&type<0;n++){const i=(turn+n)%types.length;if(!types[i].low&&free(i)){type=i;turn=i+1;}}
  for(let i=0;i<types.length&&type<0;i++)if(free(i))type=i;
  slots.push({type,index:type<0?-1:used[type]++});
 }
 return slots;
}

export function createElenaLimbs(scene,{types=ELENA_LIMBS.types,layout=armLayout(ARM_COUNT),onReady=()=>{}}={}){
 const fallback=caveFogFallback(scene);
 const material=new ShaderMaterial('v03-elena-limbs',scene,{vertexSource,fragmentSource},{
  attributes:['position','normal','uv'],
  uniforms:['world','view','viewProjection','paintMatrix','paintBase','paintHardwareSRGB','paintExposure','vFogInfos','vFogColor','caveFogRect','caveFogActive','caveFogOrigin'],
  samplers:['paintSampler','caveFogMap'],
 });
 material.backFaceCulling=false;material.setColor3('paintBase',Color3.White());material.setFloat('paintExposure',1);material.setFloat('paintHardwareSRGB',0);
 material.setMatrix('paintMatrix',Matrix.Identity());material.setTexture('paintSampler',fallback);bindCaveFogMaterial(scene,material);
 let texture=null;
 // Her look's brightness setting (character-style.js reads the group from this).
 const style={metadata:{characterStyleGroup:'mourning'},getScene:()=>scene};
 material.onBindObservable.add(mesh=>{
  const effect=readyShaderEffect(material._activeEffect??material.getEffect());if(!effect)return;
  BindFogParameters(scene,mesh,effect);bindCaveFogMaterial(scene,material,effect);
  effect.setFloat('paintExposure',characterStyleFor(style).brightness??1);
  if(texture){effect.setTexture('paintSampler',texture);effect.setMatrix('paintMatrix',texture.getTextureMatrix());effect.setFloat('paintHardwareSRGB',texture.getInternalTexture?.()?._useSRGBBuffer?1:0);}
 });
 const meshes=[],matrices=[],cuts=[];
 for(const type of types){
  const mesh=new Mesh('v03-elena-limbs-'+type.group,scene);placeholder().applyToMesh(mesh);
  mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);
  const matrix=new Float32Array(16*type.count),cut=new Float32Array(4*type.count).fill(2);
  mesh.thinInstanceSetBuffer('matrix',matrix,16,false);mesh.thinInstanceSetBuffer('color',cut,4,false);
  meshes.push(mesh);matrices.push(matrix);cuts.push(cut);
 }
 const slots=limbSlots(layout,types);
 // Work values reused every frame (no allocation on the frame path).
 const m=new Matrix(),q=new Quaternion(),q2=new Quaternion(),s=new Vector3(),at=new Vector3(),dir=new Vector3(),base=new Vector3(),up=Vector3.Up(),axis=new Vector3();
 let shown=false,state='idle',disposed=false,job=null,stats=null,fed=null;
 function show(on){if(on!==shown){shown=on;for(const mesh of meshes)mesh.setEnabled(on);}}
 const compile=()=>material.forceCompilationAsync(meshes[0],{useInstances:true});
 return {
  meshes,material,
  get ready(){return state==='ready';},
  get state(){return state;},
  get stats(){return stats;},
  // Her texture is borrowed: once the library let its source go (0.3 frees Elena on
  // leaving the cave, boss-battle.js releaseCaveBossModels) these limbs are spent.
  get stale(){return !!fed&&fed.library.container!==fed.container;},
  // Her model library (BossBattle.mourningModels): once its source is loaded, the cut starts (once).
  feed(library){
   if(state!=='idle'||disposed||scene.isDisposed)return false;
   const container=library?.container;if(!container||library.disposed)return false;
   fed={library,container};
   const body=bodyOf(container),map=limbTextureOf(body),source=body?limbSourceFromMesh(body):null;
   if(!source||!map){state='failed';return false;}
   state='cutting';const started=performance.now();
   const prep=job=createBossPreparation({label:'elena-limbs',scene,isCurrent:()=>!disposed&&!scene.isDisposed&&!library.disposed&&library.container===container});
   (async()=>{
    const work=cutLimbsWork(source,types.map(type=>type.group));let next;
    do next=await prep.step(ELENA_LIMBS.step,()=>work.next());while(!next.done);
    const {pieces,triangles}=next.value;if(pieces.some(piece=>!piece))throw new Error('a limb has no triangle');
    for(let i=0;i<pieces.length;i++)await prep.step(ELENA_LIMBS.step,()=>{
     const piece=pieces[i],data=new VertexData();data.positions=piece.positions;data.normals=piece.normals;data.uvs=piece.uvs;data.indices=piece.indices;data.applyToMesh(meshes[i]);
    });
    await prep.step(ELENA_LIMBS.step,()=>{texture=map;material.setTexture('paintSampler',map);material.setMatrix('paintMatrix',map.getTextureMatrix());});
    // The program was built in prepare(); this only confirms it (and builds it if prepare never ran).
    await prep.wait(compile(),ELENA_LIMBS.step);
    stats={sourceTriangles:triangles,ms:Math.round(performance.now()-started),steps:prep.stats.steps.length,
     limbs:pieces.map((piece,i)=>({group:piece.group,triangles:piece.triangles,instances:types[i].count,rimEdges:piece.rimEdges,rimRadius:+piece.rimRadius.toFixed(3)})),
     triangles:pieces.reduce((sum,piece,i)=>sum+piece.triangles*types[i].count,0)};
    state='ready';onReady(stats);
   })().catch(error=>{if(disposed)return;state='failed';if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] Elena limbs: stand-in arms instead',error);}).finally(()=>{if(job===prep)job=null;});
   return true;
  },
  // Anatomical eruption: ground-bracing front feet push out first on left/right sides,
  // followed by paired chimeric arms unfurling symmetrically from shoulders and back.
  update(x,y,z,size,grow,t,yaw=0){
   const visible=grow>.001&&state==='ready';show(visible);if(!visible)return;
   const footTotal=types.find(tp=>tp.low)?.count||6,armTotal=Math.max(1,layout.length-footTotal);
   let footSeen=0,armSeen=0;
   for(let i=0;i<layout.length;i++){
    const a=layout[i],slot=slots[i];if(slot.type<0)continue;
    const type=types[slot.type],matrix=matrices[slot.type],cut=cuts[slot.type],o=slot.index;
    const isFoot=!!type.low;
    const idx=isFoot?footSeen++:armSeen++;
    const side=(idx%2===0)?1:-1,pair=Math.floor(idx/2);
    // Feet emerge earlier (0.0..0.48) to brace the ground; arms unfurl afterward (0.20..0.95) in paired arcs.
    const start=isFoot?(pair*.09):(.18+(pair/Math.max(1,Math.ceil(armTotal/2)))*.42);
    const span=isFoot?.45:.52;
    const k=Math.max(0,Math.min(1,(grow-start)/span)),e=k*k*(3-2*k);
    if(e<=.001){matrix.fill(0,o*16,o*16+16);cut[o*4]=2;continue;}
    let localTurn,rise,anchorH,anchorR,lengthScale;
    if(isFoot){
     // Front-side braced stance reaching downward to grip the cave floor.
     localTurn=yaw+side*(.58+pair*.36)+.08*Math.sin(t*2.1+a.phase);
     rise=-.42+.14*pair+.06*Math.sin(t*2.5+a.phase);
     anchorH=.26+.08*pair;anchorR=.22;lengthScale=1.18;
    }else{
     // Symmetrical paired arms fanning out from shoulders & upper back like a dark halo.
     const tier=pair/Math.max(1,Math.ceil(armTotal/2)-1);
     localTurn=yaw+side*(1.05+.55*tier)+.16*Math.sin(t*1.9+a.phase);
     rise=.15+.88*tier+.12*Math.sin(t*2.3+a.phase*1.3);
     anchorH=.62+.58*tier;anchorR=.18+.06*tier;lengthScale=1.05+.22*tier;
    }
    dir.set(Math.cos(localTurn)*Math.cos(rise),Math.sin(rise),Math.sin(localTurn)*Math.cos(rise));
    at.set(x+Math.cos(localTurn)*anchorR*size,y+anchorH*size,z+Math.sin(localTurn)*anchorR*size);
    // Rotation taking +y to dir, then a twist about it (as the stand-in).
    Vector3.CrossToRef(up,dir,axis);const sin=axis.length(),cos=Vector3.Dot(up,dir);
    if(sin<1e-5)q.copyFromFloats(0,0,0,1);else{axis.scaleInPlace(1/sin);Quaternion.RotationAxisToRef(axis,Math.atan2(sin,cos),q);}
    Quaternion.RotationAxisToRef(dir,a.twist+.35*Math.sin(t*1.4+a.phase),q2);q2.multiplyToRef(q,q);
    // Pushed out along dir: the share still inside (buried) is clipped at the anchor.
    const reach=a.length*size*type.reach*lengthScale,inside=type.bury+(1-e)*(1-type.bury);
    base.copyFrom(dir).scaleInPlace(-reach*inside).addInPlace(at);
    s.setAll(reach);Matrix.ComposeToRef(s,q,base,m);m.copyToArray(matrix,o*16);cut[o*4]=inside;
   }
   for(const mesh of meshes){mesh.thinInstanceBufferUpdated('matrix');mesh.thinInstanceBufferUpdated('color');}
  },
  // 지옥의 손아귀 (0.4): her own arms break out of the floor around a point, reach up and close on it. rise 0..1: how far
  // they are out; grip 0..1: how far they have closed.
  grasp(x,y,z,radius,rise,grip,t){
   const visible=rise>.001&&state==='ready';show(visible);if(!visible)return;
   let n=0;const total=types.reduce((sum,type)=>sum+(type.low?0:type.count),0);
   for(let k=0;k<types.length;k++){
    const type=types[k],matrix=matrices[k],cut=cuts[k];
    for(let o=0;o<type.count;o++){
     if(type.low){matrix.fill(0,o*16,o*16+16);cut[o*4]=2;continue;}
     const i=n++,inner=i%3===0,a=i/total*TAU_LIMBS+(inner?.35:0),out=radius*(inner?.42:.86)*(1-.34*grip),late=(i%5)*.07,e=Math.max(0,Math.min(1,(rise-late)/(1-.28))),k2=e*e*(3-2*e);
     if(k2<=.001){matrix.fill(0,o*16,o*16+16);cut[o*4]=2;continue;}
     // Out of the floor leaning away, then bent in over the one they want.
     const lean=(inner?.10:.34)-(inner?.5:1.02)*grip+.07*Math.sin(t*6.1+i*1.7);
     dir.set(Math.cos(a)*Math.sin(lean),Math.cos(lean),Math.sin(a)*Math.sin(lean));at.set(x+Math.cos(a)*out,y-.05,z+Math.sin(a)*out);
     Vector3.CrossToRef(up,dir,axis);const sin=axis.length(),cos=Vector3.Dot(up,dir);
     if(sin<1e-5)q.copyFromFloats(0,0,0,1);else{axis.scaleInPlace(1/sin);Quaternion.RotationAxisToRef(axis,Math.atan2(sin,cos),q);}
     Quaternion.RotationAxisToRef(dir,-a+(k?1.9:.4)+.25*Math.sin(t*3.3+i),q2);q2.multiplyToRef(q,q);
     const reach=(inner?2.15:2.55)*(1+.16*Math.sin(i*2.3)),inside=type.bury*.6+(1-k2)*(1-type.bury*.6);
     base.copyFrom(dir).scaleInPlace(-reach*inside).addInPlace(at);s.setAll(reach);Matrix.ComposeToRef(s,q,base,m);m.copyToArray(matrix,o*16);cut[o*4]=inside;
    }
   }
   for(const mesh of meshes){mesh.thinInstanceBufferUpdated('matrix');mesh.thinInstanceBufferUpdated('color');}
  },
  hide(){show(false);},
  // On arrival, behind the loading picture: the instanced program (one for the three meshes).
  prepare(){return compile().catch(()=>{});},
  dispose(){
   if(disposed)return;disposed=true;job?.cancel();job=null;texture=null;
   for(const mesh of meshes)mesh.dispose(false,false);meshes.length=0;
   // Her texture belongs to her model library: the material lets go of it, never disposes it.
   material.dispose(false,false);
  },
 };
}

// The turn's arms: her own limbs, or none (2026-12-02, user: the stand-in's pale sticks are not to be
// shown; they played whenever her model was not in yet). Not ready when they should grow: nothing is
// drawn, and they come in if the cut finishes while the cut still wants them. elena-fight.js asks for
// her model as soon as the hero is in the cave on the fight's step.
export function createTurnArms(scene,options){
 const limbs=createElenaLimbs(scene,options);let use=null;
 return {
  limbs,
  get kind(){return use?'limbs':null;},
  get meshes(){return limbs.meshes;},
  feed(library){return limbs.feed(library);},
  get stale(){return limbs.stale;},
  update(x,y,z,size,grow,t,yaw=0){
   if(grow>.001){if(!use&&limbs.ready)use=limbs;use?.update(x,y,z,size,grow,t,yaw);}
   else if(use){use.hide();use=null;}
  },
  hide(){use?.hide();use=null;},
  prepare(){return limbs.prepare();},
  dispose(){use=null;limbs.dispose();},
 };
}
