// The faces of the two of chapter 2 (user 2026-12-24: "가능하면 표정묘사도 가능하게 … 감정적으로 플레이어가 몰입할 수 있어야"). An expression is the art's own drawing of
// eyes with brows, mouth and cheeks, laid on the face's own triangles (scripts/cast-rig/faces.py): one mesh, one atlas a person, one draw, and none at all while the
// face is as it is painted. A blink lies over whatever the eyes do and leaves the brows alone.
//  - set('worried'): all of the face, over `blend` seconds; the new drawing comes in over the old one, never through the plain face.
//  - say('A'): only the mouth, for speaking; say(null): back to the mouth of the expression.
//  - show(shut): the lids, as living-face.js asks for them.
// The people of the cast (cast-life.js) have a smaller sheet: lids, and for most a mouth of three vowels; no cheeks, no expressions. `rest` in the data names a drawing of open
// eyes that lies there while the camera is near (REST_NEAR): the coachman's own eyes fold over the hollows of his face, on the sheet they are whole.
// 'base' is all of a face drawn anew (castfaces/draw.py, user 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고 생활반응 없음"): clean skin, eyes, brows, nose, closed mouth, with the light on it
// as on one round face; it lies there while the camera is near, like `rest`, and those faces have the expressions smile, worried, angry and surprised, and lids on a net of their own.
// Nothing is made while it runs: places in the atlas are written when an expression changes, strengths while one is changing.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {applyCharacterSurfaceStyle} from '../character-style.js';
import {NpcToonBands} from '../npc-look.js';

const same=name=>Object.freeze({eyes:name,mouth:name});
// What each expression is made of. neutral: the painted face itself.
export const FACES=Object.freeze({
 neutral:Object.freeze({}),smile:Object.freeze({eyes:'smile',mouth:'smile',cheek:'smile'}),warm:Object.freeze({eyes:'warm',mouth:'warm',cheek:'warm'}),bright:Object.freeze({eyes:'bright',mouth:'bright',cheek:'warm'}),sad:same('sad'),cry:Object.freeze({eyes:'cry',mouth:'cry',cheek:'cry'}),shy:Object.freeze({eyes:'shy',mouth:'shy',cheek:'shy'}),
 worried:same('worried'),angry:same('angry'),pain:same('pain'),surprised:same('surprised'),tired:Object.freeze({eyes:'tired'}),closed:Object.freeze({eyes:'closed'}),half:Object.freeze({eyes:'half'}),
 blush:Object.freeze({cheek:'shy'}),gentle:Object.freeze({eyes:'closed',mouth:'warm',cheek:'warm'}),
});
// Metres from which on eyes that are drawn on the sheet even while open are left to the face's own paint: there an eye is five pixels wide.
export const REST_NEAR=8;
export const FACE_BLEND=Object.freeze({face:.22,mouth:.05});
// The mouths a heavy face speaks with: the art's E (and his A) is wide with its corners up, so she seemed to smile while she accused Halian (seen 2026-12-25).
// Only for the two of chapter 2, who have all five vowels; `pain` is the art's drawn-back mouth, its corners down.
const HEAVY=new Set(['sad','cry','worried','angry','pain','tired']),HEAVY_MOUTHS=Object.freeze({joachim:Object.freeze(['O','U','I','pain'])}),HEAVY_MOUTH=Object.freeze(['A','O','U','I']);
export const mouthsOf=(all,face,id)=>all.length>=5&&HEAVY.has(face)?HEAVY_MOUTHS[id]??HEAVY_MOUTH:all;
// Eyes that are shut already have no lids to close.
const SHUT=new Set(['closed','pain']);
// Each part lies twice, the old drawing under the new one; the lids over all.
export const LAYERS=Object.freeze([['base',0],['eyes',0],['eyes',1],['cheek',0],['cheek',1],['lid',0],['mouth',0],['mouth',1]]);

// One part on its way: under (what was there), over (what comes), t 0..1.
export const newPart=()=>({under:null,over:null,t:1,seconds:1,a:0,b:0});
export function turnPart(part,name,seconds=FACE_BLEND.face){
 name??=null;if((part.over??null)===name)return false;
 // halfway into another one: what is nearer stays as the ground
 if(part.t>=.5||!part.under)part.under=part.over;
 part.over=name;part.t=seconds>0?0:1;part.seconds=seconds;if(part.t>=1)part.under=null;return true;
}
export function stepPart(part,seconds){
 if(part.t<1)part.t=Math.min(1,part.t+seconds/part.seconds);const k=part.t*part.t*(3-2*part.t);
 // a drawing comes in over the old one, which stays whole until it is covered; to the plain face the old one goes out
 part.b=part.over?k:0;part.a=part.under?(part.over?(part.t<1?1:0):1-k):0;if(part.t>=1)part.under=null;return part;
}
// Where a layer's net and drawings are: lids lie on the eyes' net unless they have their own.
const place=(part,of)=>part==='lid'&&!of.lid?'eyes':part;
export const lidCell=shut=>shut<.18?null:shut<.45?'lid-low':shut<.75?'lid-half':'lid-closed';

// joints: the names a skinned sheet is held by (its corners then stand as the skin's do, bound); bone(name): that joint's number in the body's skeleton.
export function faceData({sheets,joints=null},bone=null){
 const layers=LAYERS.filter(([part])=>sheets[place(part,sheets)]);
 const data=new VertexData(),positions=[],normals=[],uvs=[],indices=[],colors=[],spans=[],holds=[],weights=[];
 for(const [part] of layers){
  const sheet=sheets[place(part,sheets)],first=positions.length/3,count=sheet.p.length/3;positions.push(...sheet.p);normals.push(...sheet.n);uvs.push(...sheet.u);
  for(let i=0;i<count;i++)colors.push(1,1,1,0);for(const i of sheet.i)indices.push(first+i);spans.push({first,count,sheet});if(joints&&bone){for(const j of sheet.j)holds.push(bone(joints[j]));weights.push(...sheet.w);}
 }
 Object.assign(data,{positions,normals,uvs,indices,colors});if(holds.length)Object.assign(data,{matricesIndices:holds,matricesWeights:weights});return {data,spans,layers};
}

// group: whose look the skin wears ('player': the warrior's own, hero-blink.js).
export function createFaceSheet({scene,nodes,skin,id,url,data:source,group='npc'}){
 const head=nodes.find(node=>/(^|:)Head$/.test(node.name));if(!source||!head||!url)return null;
 const flesh=source.joints?skin?.skeleton:null;if(source.joints&&!flesh)return null;
 const bones=flesh&&new Map(flesh.bones.map(one=>[one.name.replace(/^.*mixamorig:/,''),one.getIndex()])),bone=flesh&&(name=>bones.get(name.replace('mixamorig:',''))??0);
 const {data,spans,layers}=faceData(source,bone),rest=source.rest??null,ground=source.cells.base?'rest':null,vowels=['A','E','O','I','U'].filter(v=>source.cells.mouth?.[v]),mesh=new Mesh(id+' / face',scene),uv=new Float32Array(data.uvs),color=new Float32Array(data.colors);data.applyToMesh(mesh,true);
 // first of all that is see-through: it is skin, and the ink of the hair in front (character-outlines.js: blended, set back in depth) goes over it
 mesh.alphaIndex=0;mesh.parent=head;
 if(flesh){mesh.parent=skin.parent;mesh.position.copyFrom(skin.position);mesh.rotationQuaternion=skin.rotationQuaternion?.clone()??null;mesh.rotation.copyFrom(skin.rotation);mesh.scaling.copyFrom(skin.scaling);mesh.skeleton=flesh;}
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.hasVertexAlpha=true;
 const paint=new PBRMaterial(id+' / face-painted-unlit',scene),texture=new Texture(url,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE});
 texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;
 paint.albedoTexture=texture;paint.useAlphaFromAlbedoTexture=true;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;
 paint.backFaceCulling=false;paint.disableDepthWrite=true;paint.zOffset=-2;paint.zOffsetUnits=-2;
 if(skin?.material){paint.albedoColor=skin.material.albedoColor.clone();paint.imageProcessingConfiguration=skin.material.imageProcessingConfiguration;}
 mesh.material=paint;applyCharacterSurfaceStyle({meshes:[mesh]},group);if(group==='npc')new NpcToonBands(paint);
 mesh.metadata={...mesh.metadata,characterStyleGroup:group,...(group==='npc'?{npcLook:skin?.metadata?.npcLook,npcCharacterStyle:skin?.metadata?.npcCharacterStyle}:{})};mesh.isVisible=false;
 const parts={eyes:newPart(),mouth:newPart(),cheek:newPart()},drawn=spans.map(()=>({name:null,alpha:0}));
 let close=false,face='neutral',word=null,lid=null,moving=false,dirtyUv=false,dirtyColor=false;
 function put(layer,name,alpha){
  const span=spans[layer],now=drawn[layer],[part]=layers[layer];
  if(name&&now.name!==name){const cell=source.cells[place(part,source.cells)][name];now.name=name;for(let i=0,o=span.first*2,u=span.sheet.u;i<span.count*2;i+=2){uv[o+i]=cell[0]+u[i]*cell[2];uv[o+i+1]=cell[1]+u[i+1]*cell[3];}dirtyUv=true;}
  if(now.alpha!==alpha){now.alpha=alpha;for(let i=0,o=span.first*4+3;i<span.count;i++)color[o+i*4]=alpha;dirtyColor=true;}
 }
 function write(){
  let any=false;for(let layer=0;layer<layers.length;layer++){const [part,over]=layers[layer];if(part==='base')put(layer,ground,close?1:0);else if(part==='lid')put(layer,lid,lid?1:0);else{const p=parts[part];put(layer,over?p.over:p.under,over?p.b:p.a);}any||=drawn[layer].alpha>0;}
  if(dirtyUv)mesh.updateVerticesData(VertexBuffer.UVKind,uv);if(dirtyColor)mesh.updateVerticesData(VertexBuffer.ColorKind,color);dirtyUv=dirtyColor=false;mesh.isVisible=any&&(close||!rest);
 }
 const known=name=>FACES[name]?name:'neutral',has=(part,name)=>source.cells[part]?.[name]?name:null;   // a face that has no drawing for a part (his smile has no blush) leaves it as painted
 if(rest){parts.eyes.over=rest;stepPart(parts.eyes,0);}
 return {id,mesh,paint,get vowels(){return mouthsOf(vowels,face,id);},
  // Whether the camera is near enough for eyes that lie on the sheet while they are open.
  near(on){if(!rest&&!ground||on===close)return;close=on;write();},
  get stage(){return lid==='lid-closed'?2:lid==='lid-half'?1:lid?0:-1;},get face(){return face;},
  set(name='neutral',{blend=FACE_BLEND.face}={}){
   name=known(name);if(name===face)return;face=name;const f=FACES[name];turnPart(parts.eyes,has('eyes',f.eyes)??rest,blend);turnPart(parts.cheek,has('cheek',f.cheek),blend*1.4);if(!word)turnPart(parts.mouth,has('mouth',f.mouth),blend);moving=true;
  },
  say(vowel=null,{blend=FACE_BLEND.mouth}={}){
   vowel=source.cells.mouth?.[vowel]?vowel:null;if(vowel===word)return;word=vowel;turnPart(parts.mouth,word??has('mouth',FACES[face].mouth),blend);moving=true;
  },
  // eyes lowered over what the hands do (shut < .45): an expression has its own lids for that; a blink goes over all of them.
  show(shut){const next=SHUT.has(FACES[face].eyes)&&parts.eyes.t>=1||shut<.45&&parts.eyes.over&&parts.eyes.over!==rest?null:lidCell(shut);if(next===lid)return;lid=next;write();},
  step(seconds){
   if(!moving)return;moving=false;for(const key in parts){stepPart(parts[key],seconds);moving||=parts[key].t<1;}write();
  },
  rest(){for(const key in parts){const p=parts[key];p.under=p.over=null;p.t=1;p.a=p.b=0;}if(rest)parts.eyes.over=rest;stepPart(parts.eyes,0);face='neutral';word=null;lid=null;moving=false;write();},
  ready:()=>paint.forceCompilationAsync(mesh),
  dispose(){mesh.dispose(false,false);texture.dispose();paint.dispose();}};
}
