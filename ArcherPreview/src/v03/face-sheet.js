// The faces of the two of chapter 2 (user 2026-12-24: "가능하면 표정묘사도 가능하게 … 감정적으로 플레이어가 몰입할 수 있어야"). An expression is the art's own drawing of
// eyes with brows, mouth and cheeks, laid on the face's own triangles (scripts/cast-rig/faces.py): one mesh, one atlas a person, one draw, and none at all while the
// face is as it is painted. A blink lies over whatever the eyes do and leaves the brows alone.
//  - set('worried'): all of the face, over `blend` seconds; the new drawing comes in over the old one, never through the plain face.
//  - say('A'): only the mouth, for speaking; say(null): back to the mouth of the expression.
//  - show(shut): the lids, as living-face.js asks for them.
// The people of the cast (cast-life.js) have a smaller sheet: lids, and for most a mouth of three vowels; no cheeks, no expressions. `rest` in the data names a drawing of open
// eyes that lies there while the camera is near (REST_NEAR); nobody has one since the coachman's new head (2026-12-26), whose own paint is what one sees until something moves.
// 'base' is all of a face drawn anew (castfaces/draw.py, user 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고 생활반응 없음"): clean skin, eyes, brows, nose, closed mouth, with the light on it
// as on one round face; it lies there while the camera is near, like `rest`, and those faces have the expressions smile, worried, angry and surprised, and lids on a net of their own.
// Nothing is made while it runs: places in the atlas are written when an expression changes, strengths while one is changing.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {applyCharacterSurfaceStyle} from '../character-style.js';
import {NpcToonBands} from '../npc-look.js';
import {writeVertices} from '../vertex-write.js';
import {goesWithFigure} from './cast-lighter.js';

const same=name=>Object.freeze({eyes:name,mouth:name});
// What each expression is made of. neutral: the painted face itself.
export const FACES=Object.freeze({
 neutral:Object.freeze({}),smile:Object.freeze({eyes:'smile',mouth:'smile',cheek:'smile'}),warm:Object.freeze({eyes:'warm',mouth:'warm',cheek:'warm'}),bright:Object.freeze({eyes:'bright',mouth:'bright',cheek:'warm'}),sad:same('sad'),cry:Object.freeze({eyes:'cry',mouth:'cry',cheek:'cry'}),shy:Object.freeze({eyes:'shy',mouth:'shy',cheek:'shy'}),
 worried:same('worried'),angry:same('angry'),pain:same('pain'),surprised:same('surprised'),tired:Object.freeze({eyes:'tired'}),closed:Object.freeze({eyes:'closed'}),half:Object.freeze({eyes:'half'}),
 blush:Object.freeze({cheek:'shy'}),/* she laughs in tears (c2-table): the art's wide open mouth, its corners up */laughcry:Object.freeze({eyes:'cry',mouth:'E',cheek:'cry'}),gentle:Object.freeze({eyes:'closed',mouth:'warm',cheek:'warm'}),
});
// What a fight does to a face that has it drawn (the new Rika's, rika-new/page/src/battle-face.js): her eyes, and her lips pressed; a mouth that shouts is drawn by itself.
export const FIGHT_FACES=Object.freeze({focus:same('focus'),ease:same('ease'),...Object.fromEntries(['shout','roar','teeth','effort'].map(eyes=>[eyes,Object.freeze({eyes,mouth:'focus'})]))});
const faceOf=name=>FACES[name]??FIGHT_FACES[name];
// Metres from which on eyes that are drawn on the sheet even while open are left to the face's own paint: there an eye is five pixels wide.
export const REST_NEAR=8;
// Milliseconds before a picture that did not come is asked for again.
export const SHEET_TRIES=Object.freeze([1500,4000,9000,20000]);
export const FACE_BLEND=Object.freeze({face:.22,mouth:.05});
// The mouths a heavy face speaks with: the art's E (and his A) is wide with its corners up, so she seemed to smile while she accused Halian (seen 2026-12-25).
// Only for the two of chapter 2, who have all five vowels; `pain` is the art's drawn-back mouth, its corners down.
const HEAVY=new Set(['sad','cry','worried','angry','pain','tired']),HEAVY_MOUTHS=Object.freeze({joachim:Object.freeze(['O','U','I','pain'])}),HEAVY_MOUTH=Object.freeze(['A','O','U','I']);
export const mouthsOf=(all,face,id)=>all.length>=5&&HEAVY.has(face)?HEAVY_MOUTHS[id]??HEAVY_MOUTH:all;
// Who speaks a word at a time, half open on the way to wide open (speech-line.js phrasePlan, user 2026-12-28: "입모양은 d안으로 가자"): everybody but Elena, whose drawings and whose way of
// speaking stay as they are.
const ELENA=new Set(['elena','fallen-elena']);
// Joachim has no half open mouths of his own ('e', 'o', castfaces/softmouth.py): of the art's five his O is a low one and his U a small one. A heavy face speaks without the two whose corners go up.
const JOACHIM=Object.freeze({A:'A',E:'E',O:'U',e:'O',o:'U'}),JOACHIM_HEAVY=Object.freeze({A:'O',E:'I',O:'O',e:'U',o:'U'});
// Who smiles speaks with the corners up ('S', 's'): his straight mouths between two smiles looked like another mood. The round ones are the same.
const SMILING=new Set(['smile','warm','bright']),SMILES=Object.freeze({A:'S',E:'S',e:'s'});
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
// cut: a sheet whose mouth changes at once (createFaceSheet): there is never an old mouth under the new one, so it has no net either.
export function faceData({sheets,joints=null},bone=null,cut=false){
 const layers=LAYERS.filter(([part,over])=>sheets[place(part,sheets)]&&!(cut&&part==='mouth'&&!over));
 const data=new VertexData(),positions=[],normals=[],uvs=[],indices=[],colors=[],spans=[],holds=[],weights=[];
 for(const [part] of layers){
  const sheet=sheets[place(part,sheets)],first=positions.length/3,count=sheet.p.length/3;positions.push(...sheet.p);normals.push(...sheet.n);uvs.push(...sheet.u);
  for(let i=0;i<count;i++)colors.push(1,1,1,0);for(const i of sheet.i)indices.push(first+i);spans.push({first,count,sheet});if(joints&&bone){for(const j of sheet.j)holds.push(bone(joints[j]));weights.push(...sheet.w);}
 }
 Object.assign(data,{positions,normals,uvs,indices,colors});if(holds.length)Object.assign(data,{matricesIndices:holds,matricesWeights:weights});return {data,spans,layers};
}

// How far a joint has to have turned (parts of one) or moved (of the model's unit) against the head before the sheet is laid anew: far less than the third of a millimetre it lies over the skin.
const HELD=Object.freeze({turn:6e-5,way:6e-5}),toHead=new Matrix(),one=new Matrix();
// from: corners or directions (point 1 or 0); each goes with its joints (now: their matrices one after another).
function putCorners(from,to,point,joints,weights,now){for(let i=0;i<from.length;i+=3){let x=0,y=0,z=0;const a=from[i],b=from[i+1],c=from[i+2],v=i/3*4;for(let q=0;q<4;q++){const w=weights[v+q];if(!w)continue;const o=joints[v+q]*16;x+=w*(a*now[o]+b*now[o+4]+c*now[o+8]+point*now[o+12]);y+=w*(a*now[o+1]+b*now[o+5]+c*now[o+9]+point*now[o+13]);z+=w*(a*now[o+2]+b*now[o+6]+c*now[o+10]+point*now[o+14]);}to[i]=x;to[i+1]=y;to[i+2]=z;}}
// Places and directions of the model where it is bound, as the head joint sees them.
function intoHead(data,from){const m=from.m,turn=(list,point)=>{for(let i=0;i<list.length;i+=3){const x=list[i],y=list[i+1],z=list[i+2];for(let k=0;k<3;k++)list[i+k]=x*m[k]+y*m[4+k]+z*m[8+k]+point*m[12+k];if(!point){const l=Math.hypot(list[i],list[i+1],list[i+2])||1;for(let k=0;k<3;k++)list[i+k]/=l;}}};turn(data.positions,1);turn(data.normals,0);}
// group: whose look the skin wears ('player': the warrior's own, hero-blink.js).
// firm: the face under this sheet is the head's alone (face-care.js firmUnder), so the sheet hangs from the head as it was made, whatever joints its data names: one buffer of places, written
// once, like Elena's and Jena's. (user 2026-12-26: the coachman's face, whose places were laid anew while it was drawn, showed no life on the phone, theirs did.)
// cut: a mouth, and eyes that go aside, change from one drawing to the next at once. Faded, an open mouth lay half seen on the shut one for some frames, a brown stain beside the lips (user
// 2026-12-26 of the coachman: "눈이나 입에 이상한 얼룩"). The villagers'; the two of chapter 2 keep their .05 seconds.
export function createFaceSheet({scene,nodes,skin,id,url,data:source,group='npc',firm=false,cut=false}){
 const head=nodes.find(node=>/(^|:)Head$/.test(node.name));if(!source||!head||!url)return null;
 let flesh=source.joints?skin?.skeleton:null;if(source.joints&&!flesh)return null;
 const own=firm&&flesh?flesh.bones.find(one=>/(^|:)Head$/.test(one.name)):null;if(own)flesh=null;
 const bones=flesh&&new Map(flesh.bones.map(one=>[one.name.replace(/^.*mixamorig:/,''),one.getIndex()])),bone=flesh&&(name=>bones.get(name.replace('mixamorig:',''))??0);
 const {data,spans,layers}=faceData(source,bone,cut),rest=source.rest??null,ground=source.cells.base?'rest':null,vowels=['A','E','O','I','U'].filter(v=>source.cells.mouth?.[v]),mesh=new Mesh(id+' / face',scene),uv=new Float32Array(data.uvs),color=new Float32Array(data.colors);if(own)intoHead(data,own.getAbsoluteInverseBindMatrix());data.applyToMesh(mesh,true);
 // first of all that is see-through: it is skin, and the ink of the hair in front (character-outlines.js: blended, set back in depth) goes over it
 mesh.alphaIndex=0;mesh.parent=head;
 if(flesh){mesh.parent=skin.parent;mesh.position.copyFrom(skin.position);mesh.rotationQuaternion=skin.rotationQuaternion?.clone()??null;mesh.rotation.copyFrom(skin.rotation);mesh.scaling.copyFrom(skin.scaling);mesh.skeleton=flesh;}
 mesh.isPickable=false;goesWithFigure(mesh);mesh.hasVertexAlpha=true;
 const paint=new PBRMaterial(id+' / face-painted-unlit',scene);
 // A picture that did not come (a phone on the move) is asked for again, each time after a longer while; without it nothing of the sheet is drawn.
 let tries=0,later=null;const again=()=>{if(tries>=SHEET_TRIES.length||scene.isDisposed)return;later=setTimeout(()=>{later=null;if(scene.isDisposed)return;texture._delayedOnError=again;texture.updateURL(url);},SHEET_TRIES[tries++]);};
 const texture=new Texture(url,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,onError:again});
 texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;
 paint.albedoTexture=texture;paint.useAlphaFromAlbedoTexture=true;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;
 paint.backFaceCulling=false;paint.disableDepthWrite=true;paint.zOffset=-2;paint.zOffsetUnits=-2;
 if(skin?.material){paint.albedoColor=skin.material.albedoColor.clone();paint.imageProcessingConfiguration=skin.material.imageProcessingConfiguration;}
 mesh.material=paint;applyCharacterSurfaceStyle({meshes:[mesh]},group);if(group==='npc')new NpcToonBands(paint);
 mesh.metadata={...mesh.metadata,characterStyleGroup:group,...(group==='npc'?{npcLook:skin?.metadata?.npcLook,npcCharacterStyle:skin?.metadata?.npcCharacterStyle}:{})};mesh.isVisible=false;
 // A sheet that is held by several joints is laid on the skin here, corner by corner, and hangs from the head like the others. Drawn by the skin's own joints it never showed on
 // the phone (Galaxy S23, user 2026-12-26: the coachman's, the chief's, Halian's and Baltan's mouths stood still, everybody's whose sheet hangs from the head moved). It is
 // worked out just before it is drawn, and only when neck and head have turned against each other (HELD). Called once, by ready(), when nobody shapes the net any more.
 let held=null;
 function hang(){
  if(!flesh||held||!mesh.skeleton)return;
  const places=Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),joints=Array.from(mesh.getVerticesData(VertexBuffer.MatricesIndicesKind)),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind),normals=mesh.getVerticesData(VertexBuffer.NormalKind);
  const used=[...new Set(joints.filter((_,i)=>weights[i]>0))],slot=new Map(used.map((bone,k)=>[bone,k]));
  held={places,joints:Uint8Array.from(joints,bone=>slot.get(bone)??0),weights:Float32Array.from(weights),used,now:new Float32Array(used.length*16).fill(1e9),out:new Float32Array(places.length),normals};
  mesh.skeleton=null;mesh.removeVerticesData(VertexBuffer.MatricesIndicesKind);mesh.removeVerticesData(VertexBuffer.MatricesWeightsKind);mesh.parent=head;mesh.position.setAll(0);mesh.rotationQuaternion=null;mesh.rotation.setAll(0);mesh.scaling.setAll(1);
  mesh.onBeforeRenderObservable.add(lay);lay();
 }
 function lay(){
  const {places,joints,weights,used,now,out}=held,bones=flesh.getTransformMatrices(skin);head.getWorldMatrix().invertToRef(toHead);skin.getWorldMatrix().multiplyToRef(toHead,toHead);
  let turned=false;
  for(let k=0;k<used.length;k++){Matrix.FromArrayToRef(bones,used[k]*16,one);one.multiplyToRef(toHead,one);const m=one.m;for(let i=0;i<16;i++)if(Math.abs(m[i]-now[k*16+i])>(i<12?HELD.turn:HELD.way)){turned=true;break;}}
  if(!turned)return;
  for(let k=0;k<used.length;k++){Matrix.FromArrayToRef(bones,used[k]*16,one);one.multiplyToRef(toHead,one);one.copyToArray(now,k*16);}
  putCorners(places,out,1,joints,weights,now);mesh.updateVerticesData(VertexBuffer.PositionKind,out,false,false);
  // The light of a face stays where it was drawn: the normals once are enough.
  if(held.normals){const n=new Float32Array(held.normals.length);putCorners(held.normals,n,0,joints,weights,now);for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;}mesh.setVerticesData(VertexBuffer.NormalKind,n,true);held.normals=null;}
 }
 const parts={eyes:newPart(),mouth:newPart(),cheek:newPart()},drawn=spans.map(()=>({name:null,alpha:0}));
 let close=false,face='neutral',word=null,lid=null,aside=null,moving=false,dirtyUv=false,dirtyColor=false;
 function put(layer,name,alpha){
  const span=spans[layer],now=drawn[layer],[part]=layers[layer];
  if(name&&now.name!==name){const cell=source.cells[place(part,source.cells)][name];now.name=name;for(let i=0,o=span.first*2,u=span.sheet.u;i<span.count*2;i+=2){uv[o+i]=cell[0]+u[i]*cell[2];uv[o+i+1]=cell[1]+u[i+1]*cell[3];}dirtyUv=true;}
  if(now.alpha!==alpha){now.alpha=alpha;for(let i=0,o=span.first*4+3;i<span.count;i++)color[o+i*4]=alpha;dirtyColor=true;}
 }
 function write(){
  let any=false;for(let layer=0;layer<layers.length;layer++){const [part,over]=layers[layer];if(part==='base')put(layer,ground,close?1:0);else if(part==='lid')put(layer,lid,lid?1:0);else{const p=parts[part];put(layer,over?p.over:p.under,over?p.b:p.a);}any||=drawn[layer].alpha>0;}
  if(dirtyUv)writeVertices(mesh,VertexBuffer.UVKind,uv);if(dirtyColor)writeVertices(mesh,VertexBuffer.ColorKind,color);dirtyUv=dirtyColor=false;mesh.isVisible=any&&(close||!rest);
 }
 const at=()=>aside??rest;   // the open eyes of a face at rest: straight ahead, to a side, or under raised brows
 const known=name=>faceOf(name)?name:'neutral',has=(part,name)=>source.cells[part]?.[name]?name:null;   // a face that has no drawing for a part (his smile has no blush) leaves it as painted
 if(rest){parts.eyes.over=rest;stepPart(parts.eyes,0);}
 return {id,mesh,paint,get vowels(){return mouthsOf(vowels,face,id);},
  // Whether the camera is near enough for eyes that lie on the sheet while they are open.
  near(on){if(!rest&&!ground||on===close)return;close=on;write();},
  get stage(){return lid==='lid-closed'?2:lid==='lid-half'?1:lid?0:-1;},get face(){return face;},
  set(name='neutral',{blend=FACE_BLEND.face}={}){
   name=known(name);if(name===face)return;face=name;const f=faceOf(name);turnPart(parts.eyes,has('eyes',f.eyes)??at(),blend);turnPart(parts.cheek,has('cheek',f.cheek),blend*1.4);if(!word)turnPart(parts.mouth,has('mouth',f.mouth),cut?0:blend);moving=true;
  },
  // A mouth of phrasePlan ('A','E','O' wide, 'e','o' half open) as this sheet has it and as the face goes; a sheet without half open ones shows its whole ones.
  phrased:!ELENA.has(id)&&vowels.length>0,
  shape(mouth){if(!mouth)return null;if(id==='joachim')return (HEAVY.has(face)?JOACHIM_HEAVY:JOACHIM)[mouth];const glad=SMILING.has(face)?SMILES[mouth]:null;return glad&&source.cells.mouth?.[glad]?glad:source.cells.mouth?.[mouth]?mouth:mouth.toUpperCase();},
  say(vowel=null,{blend=FACE_BLEND.mouth}={}){
   vowel=source.cells.mouth?.[vowel]?vowel:null;if(vowel===word)return;word=vowel;turnPart(parts.mouth,word??has('mouth',faceOf(face).mouth),cut?0:blend);moving=true;
  },
  // Other open eyes than the straight ones, on a sheet that has them drawn (the coachman's): 'left', 'right' (the face's own), 'raise' (the brows go up with a word); null: straight.
  // Only while the face has no expression of its own.
  get looks(){return source.cells.eyes?.left?source.cells.eyes:null;},
  glance(name=null,{blend=.07}={}){name=source.cells.eyes?.[name]?name:null;if(name===aside)return;if(cut&&(name??aside)!=='raise')blend=0;aside=name;if(faceOf(face).eyes&&source.cells.eyes[faceOf(face).eyes])return;turnPart(parts.eyes,at(),blend);moving=true;},
  // eyes lowered over what the hands do (shut < .45): an expression has its own lids for that; a blink goes over all of them.
  show(shut){const next=SHUT.has(faceOf(face).eyes)&&parts.eyes.t>=1||shut<.45&&parts.eyes.over&&parts.eyes.over!==at()?null:lidCell(shut);if(next===lid)return;lid=next;write();},
  step(seconds){
   if(!moving)return;moving=false;for(const key in parts){stepPart(parts[key],seconds);moving||=parts[key].t<1;}write();
  },
  rest(){aside=null;for(const key in parts){const p=parts[key];p.under=p.over=null;p.t=1;p.a=p.b=0;}if(rest)parts.eyes.over=rest;stepPart(parts.eyes,0);face='neutral';word=null;lid=null;moving=false;write();},
  ready:()=>{hang();return paint.forceCompilationAsync(mesh);},
  dispose(){clearTimeout(later);tries=SHEET_TRIES.length;mesh.dispose(false,false);texture.dispose();paint.dispose();}};
}
