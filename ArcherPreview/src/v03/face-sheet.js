// The faces of the two of chapter 2 (user 2026-12-24: "가능하면 표정묘사도 가능하게 … 감정적으로 플레이어가 몰입할 수 있어야"). An expression is the art's own drawing of
// eyes with brows, mouth and cheeks, laid on the face's own triangles (scripts/cast-rig/faces.py): one mesh, one atlas a person, one draw, and none at all while the
// face is as it is painted. A blink lies over whatever the eyes do and leaves the brows alone.
//  - set('worried'): all of the face, over `blend` seconds; the new drawing comes in over the old one, never through the plain face.
//  - say('A'): only the mouth, for speaking; say(null): back to the mouth of the expression.
//  - show(shut): the lids, as living-face.js asks for them.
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
export const FACE_BLEND=Object.freeze({face:.22,mouth:.05});
// Eyes that are shut already have no lids to close.
const SHUT=new Set(['closed','pain']);
// Each part lies twice, the old drawing under the new one; the lids over all.
export const LAYERS=Object.freeze([['eyes',0],['eyes',1],['cheek',0],['cheek',1],['lid',0],['mouth',0],['mouth',1]]);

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
export const lidCell=shut=>shut<.18?null:shut<.45?'lid-low':shut<.75?'lid-half':'lid-closed';

export function faceData({sheets}){
 const data=new VertexData(),positions=[],normals=[],uvs=[],indices=[],colors=[],spans=[];
 for(const [part] of LAYERS){
  const sheet=sheets[part==='lid'?'eyes':part],first=positions.length/3,count=sheet.p.length/3;positions.push(...sheet.p);normals.push(...sheet.n);uvs.push(...sheet.u);
  for(let i=0;i<count;i++)colors.push(1,1,1,0);for(const i of sheet.i)indices.push(first+i);spans.push({first,count,sheet});
 }
 Object.assign(data,{positions,normals,uvs,indices,colors});return {data,spans};
}

export function createFaceSheet({scene,nodes,skin,id,url,data:source}){
 const head=nodes.find(node=>/(^|:)Head$/.test(node.name));if(!source||!head||!url)return null;
 const {data,spans}=faceData(source),mesh=new Mesh(id+' / face',scene),uv=new Float32Array(data.uvs),color=new Float32Array(data.colors);data.applyToMesh(mesh,true);
 // first of all that is see-through: it is skin, and the ink of the hair in front (character-outlines.js: blended, set back in depth) goes over it
 mesh.alphaIndex=0;mesh.parent=head;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.hasVertexAlpha=true;
 const paint=new PBRMaterial(id+' / face-painted-unlit',scene),texture=new Texture(url,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE});
 texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;
 paint.albedoTexture=texture;paint.useAlphaFromAlbedoTexture=true;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;
 paint.backFaceCulling=false;paint.disableDepthWrite=true;paint.zOffset=-2;paint.zOffsetUnits=-2;
 if(skin?.material){paint.albedoColor=skin.material.albedoColor.clone();paint.imageProcessingConfiguration=skin.material.imageProcessingConfiguration;}
 mesh.material=paint;applyCharacterSurfaceStyle({meshes:[mesh]},'npc');new NpcToonBands(paint);
 mesh.metadata={...mesh.metadata,characterStyleGroup:'npc',npcLook:skin?.metadata?.npcLook,npcCharacterStyle:skin?.metadata?.npcCharacterStyle};mesh.isVisible=false;
 const parts={eyes:newPart(),mouth:newPart(),cheek:newPart()},drawn=spans.map(()=>({name:null,alpha:0}));
 let face='neutral',word=null,lid=null,moving=false,dirtyUv=false,dirtyColor=false;
 function put(layer,name,alpha){
  const span=spans[layer],now=drawn[layer],[part]=LAYERS[layer];
  if(name&&now.name!==name){const cell=source.cells[part==='lid'?'eyes':part][name];now.name=name;for(let i=0,o=span.first*2,u=span.sheet.u;i<span.count*2;i+=2){uv[o+i]=cell[0]+u[i]*cell[2];uv[o+i+1]=cell[1]+u[i+1]*cell[3];}dirtyUv=true;}
  if(now.alpha!==alpha){now.alpha=alpha;for(let i=0,o=span.first*4+3;i<span.count;i++)color[o+i*4]=alpha;dirtyColor=true;}
 }
 function write(){
  let any=false;for(let layer=0;layer<LAYERS.length;layer++){const [part,over]=LAYERS[layer];if(part==='lid')put(layer,lid,lid?1:0);else{const p=parts[part];put(layer,over?p.over:p.under,over?p.b:p.a);}any||=drawn[layer].alpha>0;}
  if(dirtyUv)mesh.updateVerticesData(VertexBuffer.UVKind,uv);if(dirtyColor)mesh.updateVerticesData(VertexBuffer.ColorKind,color);dirtyUv=dirtyColor=false;mesh.isVisible=any;
 }
 const known=name=>FACES[name]?name:'neutral',has=(part,name)=>source.cells[part]?.[name]?name:null;   // a face that has no drawing for a part (his smile has no blush) leaves it as painted
 return {id,mesh,paint,
  get stage(){return lid==='lid-closed'?2:lid==='lid-half'?1:lid?0:-1;},get face(){return face;},
  set(name='neutral',{blend=FACE_BLEND.face}={}){
   name=known(name);if(name===face)return;face=name;const f=FACES[name];turnPart(parts.eyes,has('eyes',f.eyes),blend);turnPart(parts.cheek,has('cheek',f.cheek),blend*1.4);if(!word)turnPart(parts.mouth,has('mouth',f.mouth),blend);moving=true;
  },
  say(vowel=null,{blend=FACE_BLEND.mouth}={}){
   vowel=source.cells.mouth[vowel]?vowel:null;if(vowel===word)return;word=vowel;turnPart(parts.mouth,word??has('mouth',FACES[face].mouth),blend);moving=true;
  },
  // eyes lowered over what the hands do (shut < .45): an expression has its own lids for that; a blink goes over all of them.
  show(shut){const next=SHUT.has(FACES[face].eyes)&&parts.eyes.t>=1||shut<.45&&parts.eyes.over?null:lidCell(shut);if(next===lid)return;lid=next;write();},
  step(seconds){
   if(!moving)return;moving=false;for(const key in parts){stepPart(parts[key],seconds);moving||=parts[key].t<1;}write();
  },
  rest(){for(const key in parts){const p=parts[key];p.under=p.over=null;p.t=1;p.a=p.b=0;}face='neutral';word=null;lid=null;moving=false;write();},
  ready:()=>paint.forceCompilationAsync(mesh),
  dispose(){mesh.dispose(false,false);texture.dispose();paint.dispose();}};
}
