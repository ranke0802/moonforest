// The smith's bench in first person (2026-11-27, user review: "put the real model of
// the piece on the anvil, hold it with the left hand and strike with the hammer in
// the right"). A few meshes drawn into the paused game's framebuffer with the game's
// own scene (the same way as the character portrait), by the temper
// view's one animation frame; the world is not drawn and its camera is not moved.
// 2026-12-28 (user: "대장간에서 작업하게 해주고, 팔 끊겨있는거 자연스럽게"): it stands in the village's own smithy
// (forge-smithy.js), seen by a camera of its own at the anvil, with whole arms (forge-arm.js).
//
// Lifetime: created when the smith's bench view opens, disposed when it closes
// (town-shop.js); it holds only its own meshes and shares the worn piece's geometry
// and material. Cost: anvil, both arms (one mesh), hammer, piece (each + its ink shell), heat
// glow, the smithy and its fire, the smith, and, for a moment after a strike, the anvil flash and one spark batch.
import {canvasPicture} from './look/sky-canvas.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {ObjectRenderer} from '@babylonjs/core/Rendering/objectRenderer.js';
import {SolidParticleSystem} from '@babylonjs/core/Particles/solidParticleSystem.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {CreateDisc} from '@babylonjs/core/Meshes/Builders/discBuilder.js';
import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import {forgeModel} from './forge-tools.js';
import {createForgeArms} from './forge-arm.js';
import {createForgeSmithy} from './forge-smithy.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {TOWN_ITEMS} from './town-items.js';
import {outlineMaterial} from '../character-outlines.js';
import {createPropVisual} from './placeholder-actor.js';

const SMITHY_BG_URL=new URL('./art/forge-smithy-bg.jpg',import.meta.url).href;
const SMITHY_BG_ASPECT=16/9;
const FORGE_INK_TINT=new Color3(.032,.024,.026);
const FORGE_LIGHT_LOCAL=new Vector3(-.44,.72,.54).normalize();

// Not in any camera's default mask: the main render never draws these.
export const FORGE_LAYER=0x10000000;
// 2026-12-29 (user: "팔 모양 이상함. 1인칭으로 하고 상완부 부분은 안보여도 되니까 위치나 비율 잘 조절해줘"): her own eyes over the anvil. The eye
// always stands before the strike point, and a wide or narrow layout only moves the picture over it (a shifted lens, place()): the two
// arms come from the lower corners alike on every screen, and nothing above the elbow is ever in the picture.
// look: degrees below the horizon; fov: the eye's own (radians, upright); near: from the eye to the strike point along its look (m);
// under: how far the strike point lies under the look (share of near); wide: the least half width of the picture (share of the
// distance: an upright phone opens the lens until both hands' work is in it); side: the most it shows to the right of the strike point
// (a very wide screen closes the lens a little, or her right elbow would come in).
// arm: elbow to grip (m); length: a piece's long side. In the game's own proportions (2026-12-02, user: the
// hands were too big for the sword; measured on the warrior: elbow to grip 0.31, field sword 0.74, shield 0.70,
// where the bench had 0.38, 0.64 and 0.42). The anvil and hammer models are in the same units.
export const FORGE_VIEW=Object.freeze({look:15,fov:1.24,near:.49,under:.195,wide:.5,side:1.42,distance:6,arm:.31,
 length:Object.freeze({sword:.74,shield:.7,armor:.46}),
 // A blade lies with its guard at the anvil's edge, so that a hand can close round the grip; the hammer lands mid-blade.
 // pommel, grip: where the pommel lies and how far from it the hand holds (a longer blade grows the other way).
 // turn: the blade lies slantwise over the anvil (degrees), its grip towards her: her elbow stays by her side, out of the picture.
 pommel:-.42,grip:.107,turn:28,
 // The hammer's handle, from the strike to the hand, seen from above (degrees from the eye's way towards the right) and how far it rises.
 // size: of the shared hammer model, whose handle was as thick as her wrist.
 handle:Object.freeze({side:73,rise:1,size:.74,radius:.0205}),
 // The open hand that holds a shield or a coat down: where it lies (x, z), on what is there, and how far it is turned inwards.
 palm:Object.freeze({shield:Object.freeze([-.20,.15]),armor:Object.freeze([-.17,.11]),turn:14}),
 // The shoulders, under and behind her eyes, and where each elbow points; both from the strike point. Neither is ever seen: they give
 // the forearms their way into the picture (from its lower corners) and the wrists their ease.
 shoulder:Object.freeze({Left:Object.freeze([-.18,-.14,.586]),Right:Object.freeze([.172,-.044,.531])}),
 pole:Object.freeze({Left:Object.freeze([-.50,.87,.06]),Right:Object.freeze([.72,.66,-.18])}),
 rest:.4,strikeMs:85,holdMs:70,liftMs:380});
// Per grade: sparks, flash strength, shake (px), colour of the flash and the heat.
export const FORGE_FX=Object.freeze({
 Perfect:Object.freeze({sparks:72,flash:1.15,shake:9,color:'#ffd54a',spark:'#ffe066'}),
 Success:Object.freeze({sparks:34,flash:.75,shake:5,color:'#62d85c',spark:'#ffd27a'}),
 'Near miss':Object.freeze({sparks:12,flash:.45,shake:3,color:'#b9b9b9',spark:'#e7a15c'}),
 Failed:Object.freeze({sparks:5,flash:.35,shake:9,color:'#5a2a22',spark:'#a0503a'}),
});
// The smithy's own anvil has its face at .95 m, the bench's model at .63: it stands so much higher there (its foot is below the picture).
const YARD_RAISE=.16;
const HEAT='#ff7a2a',SPARKS=72,GRAVITY=-4.2,BACKGROUND=new Color4(.07,.045,.03,1);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Parsed once: a strike reads these without allocating.
const COLORS=new Map();
function fxColor(hex,into){let c=COLORS.get(hex);if(!c){c=Color3.FromHexString(hex);COLORS.set(hex,c);}return into.copyFrom(c);}

// Which axes of a piece's own bounding box are its length, width and thickness, and
// which end of the length is the grip. positions (optional): the piece's vertex
// positions. Along the length, the widest slice is the guard of a blade (inside the
// piece, nearer the grip) or the head of a club or cleaver (at the far end); without
// positions, the end nearer the model's origin (where a worn piece meets the hand).
export function pieceAxes(min,max,positions=null){
 const extent=[max.x-min.x,max.y-min.y,max.z-min.z],order=[0,1,2].sort((a,b)=>extent[b]-extent[a]);
 const lo=[min.x,min.y,min.z],hi=[max.x,max.y,max.z],L=order[0],W=order[1];
 let gripLow=Math.abs(lo[L])<=Math.abs(hi[L]);
 if(positions?.length>=9&&extent[L]>0){
  const slices=16,widest=new Float32Array(slices),mid=(lo[W]+hi[W])/2;
  for(let i=0;i<positions.length;i+=3){
   const k=Math.min(slices-1,Math.floor((positions[i+L]-lo[L])/extent[L]*slices)),w=Math.abs(positions[i+W]-mid);
   if(w>widest[k])widest[k]=w;
  }
  let g=0;for(let k=1;k<slices;k++)if(widest[k]>widest[g])g=k;
  const nearLow=g<slices-1-g,atEnd=Math.min(g,slices-1-g)<=1;
  gripLow=atEnd?!nearLow:nearLow;
 }
 return {length:L,width:W,thin:order[2],extent,gripLow};
}

function additive(scene,name){
 const m=new StandardMaterial(name,scene);m.disableLighting=true;m.diffuseColor=Color3.Black();m.specularColor=Color3.Black();
 m.emissiveColor=Color3.FromHexString(HEAT);m.alphaMode=1;m.alpha=.999;m.disableDepthWrite=true;m.backFaceCulling=false;m.zOffset=-2;
 return m;
}

// scene, camera: the game's. canvas: its canvas. piece: {mesh} the worn mesh to copy, or null.
// slot: 'sword' | 'shield' | 'armor'. reduced: () => reduced motion.
// models (optional, prop-models.js createForgeModels): {anvil, hammer, armor:{[itemId]}} template meshes
// in the same frames as forgeModel's; the bench draws copies that share their geometry and material.
export function createForgeBench(options){
 const scene=options?.scene;
 if(!scene||!options.camera||!options.canvas||scene.isDisposed)throw new Error('forge bench: no scene');
 // A bench that fails halfway leaves nothing behind (2026-12-02: each failed open left its anvil,
 // piece and heat copies in the scene). The build is synchronous, so what is new in the scene's lists
 // is the bench's; shared materials (outline, prop paint) are caches and stay.
 const before={meshes:new Set(scene.meshes),nodes:new Set(scene.transformNodes),materials:new Set(scene.materials),textures:new Set(scene.textures)};
 try{return buildForgeBench(options);}
 catch(error){
  for(const mesh of scene.meshes.slice())if(!before.meshes.has(mesh)&&!mesh.isDisposed())mesh.dispose(false,false);
  for(const node of scene.transformNodes.slice())if(!before.nodes.has(node))node.dispose();
  for(const material of scene.materials.slice())if(!before.materials.has(material)&&material.name.startsWith('v03-forge-'))material.dispose();
  for(const texture of scene.textures.slice())if(!before.textures.has(texture)&&texture.name.startsWith('v03-forge-'))texture.dispose();
  throw error;
 }
}
function buildForgeBench({scene,camera,canvas,piece=null,itemId=null,warriorMeshes=[],slot='sword',reduced=()=>false,random=Math.random,models=null,smithy=null}){
 const engine=scene.getEngine(),meshes=[],nodes=[],owned=[];
 let fit=1,focusX=0,focusY=0,pixelHeight=1,viewAspect=SMITHY_BG_ASPECT,laid=false,disposed=false;
 const root=new TransformNode('v03-forge-bench',scene);root.rotationQuaternion=new Quaternion();nodes.push(root);
 const keep=mesh=>{mesh.layerMask=FORGE_LAYER;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;meshes.push(mesh);return mesh;};
 const own=visual=>{owned.push(visual);return keep(visual.mesh);};
 // The smithy itself, where the village has one; a painted picture of it elsewhere (or when its paint will not come).
 // The picture is laid on, not added to a colour (2026-12-28, user's phone: StandardMaterial adds emissiveColor to the texture, and the
 // whole view went white behind the anvil).
 let yard=null,backdrop=null;
 function hangBackdrop(){
  if(backdrop)return;
  const node=new TransformNode('v03-forge-smithy-bg-root',scene);node.rotationQuaternion=new Quaternion();
  const hasImage=typeof Image==='function';
  const texture=hasImage
   ? new Texture(SMITHY_BG_URL,scene,true,true,Texture.BILINEAR_SAMPLINGMODE)
   : RawTexture.CreateRGBATexture(new Uint8Array([46,32,24,255]),1,1,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
  if(!hasImage&&texture.getInternalTexture?.())texture.getInternalTexture().isReady=true;
  texture.name='v03-forge-smithy-bg-tex';
  texture.wrapU=Texture.CLAMP_ADDRESSMODE;texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  const material=new StandardMaterial('v03-forge-smithy-bg-mat',scene);
  material.disableLighting=true;material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();
  material.disableDepthWrite=true;material.backFaceCulling=false;material.fogEnabled=false;
  backdrop={node,texture,material};
  const lay=()=>{if(disposed||!backdrop)return;material.emissiveColor=Color3.Black();material.emissiveTexture=texture;};
  material.emissiveColor=new Color3(.16,.10,.07);
  if(texture.isReady())lay();else texture.onLoadObservable.addOnce(lay);
  const plane=keep(CreatePlane('v03-forge-smithy-bg',{size:1},scene));plane.material=material;plane.parent=node;
  // Behind everything: drawn first.
  const at=meshes.indexOf(plane);if(at>0){meshes.splice(at,1);meshes.unshift(plane);}
  fitBackdrop();
 }
 function fitBackdrop(){
  if(!backdrop)return;const {texture}=backdrop;
  if(viewAspect>=SMITHY_BG_ASPECT){
   texture.uScale=1;texture.uOffset=0;
   texture.vScale=SMITHY_BG_ASPECT/viewAspect;texture.vOffset=(1-texture.vScale)*.5;
  }else{
   texture.vScale=1;texture.vOffset=0;
   texture.uScale=viewAspect/SMITHY_BG_ASPECT;texture.uOffset=(1-texture.uScale)*.5;
  }
 }
 // Shared camera-locked smithy key light direction updated in place() for NpcToonBands (forgeToon).
 const forgeLightDir=FORGE_LIGHT_LOCAL.clone(),forgeToonMeshes=[];
 const tagForgeToon=(mesh,brightness=1.12)=>{
  mesh.metadata={...mesh.metadata,forgeToon:true,forgeLightDir,forgeHearthGlow:.35,npcLook:{...(mesh.metadata?.npcLook??{}),brightness}};
  forgeToonMeshes.push(mesh);
  return mesh;
 };
 function outlined(body,pixels=.40){
  const shell=keep(new Mesh(body.name+'-ink',scene));body.geometry.applyToMesh(shell);
  shell.metadata={moonforestOutline:true,outlinePixels:pixels,outlineTint:FORGE_INK_TINT,forgeOutline:true};shell.material=outlineMaterial(scene);
  shell.sideOrientation=body.sideOrientation;shell.parent=body;
  return shell;
 }
 // A copy of a loaded template (the shop session keeps the template and its geometry and material).
 function copyOf(template,name,brightness=1.12){
  const mesh=new Mesh(name,scene);template.geometry.applyToMesh(mesh);mesh.material=template.material;
  mesh.sideOrientation=template.sideOrientation;mesh.metadata={...template.metadata};
  return tagForgeToon(mesh,brightness);
 }
 const anvil=keep(models?.anvil?copyOf(models.anvil,'v03-forge-anvil',1.10):forgeModel(scene,'anvil'));anvil.parent=root;outlined(anvil,.44);
 // The anvil model stands on its foot (y 0 to 0.63) where the block has its face at y 0: the face goes
 // to the strike plane, or the stump fills the view and hides the piece (2026-12-02, browser check).
 if(models?.anvil){anvil.refreshBoundingInfo?.();anvil.position.y=-anvil.getBoundingInfo().boundingBox.maximum.y;}
 const anvilHeight=models?.anvil?-anvil.position.y:.63;
 // The piece: a copy of the worn surface and its ink shell, or a stand-in block.
 const holder=new TransformNode('v03-forge-piece',scene);holder.parent=root;nodes.push(holder);
 let surface,ink=null;
 if(piece?.mesh?.geometry){
  const source=piece.mesh;surface=keep(new Mesh('v03-forge-piece-surface',scene));
  // Character materials read the drawn mesh's style metadata in their bind hooks (outline width, paint):
  // a copy without it threw there and dropped the bench to 2D (2026-11-27 browser playtest).
  source.geometry.applyToMesh(surface);surface.material=source.material;surface.sideOrientation=source.sideOrientation;surface.metadata={...source.metadata};
  const inkSource=source.getChildMeshes?.(true).find(m=>m.metadata?.moonforestOutline&&m.geometry);
  if(inkSource){ink=keep(new Mesh('v03-forge-piece-ink',scene));inkSource.geometry.applyToMesh(ink);ink.material=inkSource.material;ink.sideOrientation=inkSource.sideOrientation;ink.metadata={...inkSource.metadata,moonforestOutline:true,outlinePixels:.36,outlineTint:FORGE_INK_TINT,forgeOutline:true};ink.parent=surface;}
 }else if(piece?.geometry&&piece.material){
  // A piece that is not worn (2026-11-30, user: no block for a real sword): equipment.js forgePiece, owned
  // by this bench (geometry and material go with it); its ink shell borrows the worn outline's material.
  surface=keep(new Mesh('v03-forge-piece-surface',scene));piece.geometry.applyToMesh(surface);surface.material=piece.material;
  if(piece.sideOrientation!=null)surface.sideOrientation=piece.sideOrientation;surface.metadata={...piece.metadata};
  if(piece.ink){ink=keep(new Mesh('v03-forge-piece-ink',scene));piece.geometry.applyToMesh(ink);ink.material=piece.ink.material;ink.sideOrientation=piece.ink.sideOrientation;ink.metadata={...piece.ink.metadata,moonforestOutline:true,outlinePixels:.36,outlineTint:FORGE_INK_TINT,forgeOutline:true};ink.parent=surface;}
 }else if(slot==='armor'){const armour=models?.armor?.[itemId??'leather-coat'];surface=keep(armour?copyOf(armour,'v03-forge-armor',1.12):forgeModel(scene,itemId??'leather-coat'));}
 else surface=own(createPropVisual(scene,slot==='shield'?'forge-shield':slot==='armor'?'forge-armor':'forge-blade'));
 surface.parent=holder;if(!ink)ink=outlined(surface,slot==='armor'?.40:.36);
 // Lay it flat: length along +x (grip to the left hand), thickness up, centred on the face.
 surface.refreshBoundingInfo?.();
 const box=surface.getBoundingInfo().boundingBox,axes=pieceAxes(box.minimum,box.maximum,surface.getVerticesData('position'));
 // Every sword of the equipment points down its own Y (equipment.js trophyBladeGeometry): a cleaver's blade is wider than its guard, and the
 // hand closed on its point. The field weapons (trophy:) have each their own shape and are read by it.
 if(slot==='sword'&&axes.length===1&&TOWN_ITEMS[itemId]&&!TOWN_ITEMS[itemId].profile.startsWith('trophy:'))axes.gripLow=false;
 const size=FORGE_VIEW.length[slot]??FORGE_VIEW.length.sword;
 const scale=size/(surface.geometry.moonforestReferenceLength||axes.extent[axes.length]||1);
 const world=[new Vector3(),new Vector3(),new Vector3()];
 world[axes.length].set(axes.gripLow?1:-1,0,0);world[axes.width].set(0,0,1);world[axes.thin].set(0,1,0);
 if(Vector3.Dot(world[0],Vector3.Cross(world[1],world[2]))<0)world[axes.width].scaleInPlace(-1);
 surface.rotationQuaternion=Quaternion.RotationQuaternionFromAxis(world[0],world[1],world[2]);
 surface.scaling.setAll(scale);
 const centre=box.center.scale(scale),turned=new Vector3();
 Vector3.TransformCoordinatesToRef(centre,Matrix.FromQuaternionToRef(surface.rotationQuaternion,new Matrix()),turned);
 const thick=axes.extent[axes.thin]*scale,half=axes.extent[axes.length]*scale/2,shift=slot==='sword'?FORGE_VIEW.pommel+half:0;
 surface.position.set(-turned.x,thick/2-turned.y,-turned.z);
 const lies=slot==='sword'?FORGE_VIEW.turn*Math.PI/180:0,lieX=Math.cos(lies),lieZ=-Math.sin(lies);
 // What lies over the anvil touches it (a guard or a pommel is thicker than the blade and hangs free at its edge); where the hammer
 // lands, and what the hand closes on, are read off the piece itself.
 const strike=new Vector3(.03,thick,0),palm=FORGE_VIEW.palm[slot],gripX=palm?palm[0]:shift-half+FORGE_VIEW.grip,held={x:gripX,y:thick/2,z:palm?palm[1]:0,radius:.013,top:thick};
 {const P=surface.getVerticesData('position'),lay=Matrix.Compose(surface.scaling,surface.rotationQuaternion,surface.position),p=new Vector3();
  let low=9,high=-9,a=9,b=-9,c=9,d=-9;
  for(let i=0;i<(P?.length??0);i+=3){
   Vector3.TransformCoordinatesFromFloatsToRef(P[i],P[i+1],P[i+2],lay,p);const x=p.x+shift;
   if(x>-.29&&x<.23&&p.y<low)low=p.y;
   if(Math.abs(x-strike.x)<.06&&Math.abs(p.z)<.06&&p.y>high)high=p.y;
   if(Math.abs(x-gripX)<.03&&(slot==='sword'||Math.abs(p.z-held.z)<.04)){if(p.y<a)a=p.y;if(p.y>b)b=p.y;if(p.z<c)c=p.z;if(p.z>d)d=p.z;}
  }
  if(low<9&&high>-9){surface.position.y-=low;strike.y=high-low;}else low=0;
  if(b>a){held.y=(a+b)/2-low;if(slot==='sword')held.z=(c+d)/2;held.top=b-low;held.radius=clamp((b-a+d-c)/4,.007,.028);}
  // Turned about the strike point.
  holder.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),lies);holder.position.set(strike.x+(shift-strike.x)*lieX,0,(shift-strike.x)*lieZ);
  if(slot==='sword'){const x=gripX-strike.x;held.x=strike.x+x*lieX-held.z*lieZ;held.z=x*lieZ+held.z*lieX;}}
 // Heat glow: the same surface again, additive, tinted (warm, then the grade's colour).
 const heatMaterial=additive(scene,'v03-forge-heat'),heat=keep(new Mesh('v03-forge-heat',scene));
 surface.geometry.applyToMesh(heat);heat.useVertexColors=false;heat.material=heatMaterial;heat.parent=surface;heat.visibility=.04;
 // The hammer: its handle comes from the player's right, level at the strike, its face flat on the piece (forge-hammer.glb: the head at
 // x -.765, the leather wrap at -.465, the butt at -.33). Its broad face looks up and its peen down in the file: turned half round its
 // handle, the broad face strikes (user 2026-12-28: "망치 쥐는 방향이 잘못된거 같은데? 내려쳐야하는 부분이 위에있음").
 const hammer=keep(models?.hammer?copyOf(models.hammer,'v03-forge-hammer',1.12):forgeModel(scene,'hammer'));
 const swing=new TransformNode('v03-forge-swing',scene);swing.parent=root;swing.rotationQuaternion=new Quaternion();nodes.push(swing);
 hammer.parent=swing;outlined(hammer,.40);
 const tool=FORGE_VIEW.handle.size,modelled=!!models?.hammer,face=new Vector3(-.765,-.11,0),wrap=new Vector3(-.465,modelled?.012:-.012,0);hammer.scaling.setAll(tool);
 if(modelled)hammer.rotationQuaternion=new Quaternion(1,0,0,0);
 {hammer.refreshBoundingInfo?.();const box=hammer.getBoundingInfo().boundingBox,low=modelled?-box.maximum.y:box.minimum.y;if(low<-.05&&low>-.3)face.y=low;face.scaleInPlace(tool);wrap.scaleInPlace(tool);}
 const butt=new Vector3(),lift=new Vector3(),square=new Vector3(),X=new Vector3(),Y=new Vector3(),Z=new Vector3(),hold=new Vector3(),along=new Vector3(),shoulder=new Vector3();
 {const a=FORGE_VIEW.handle.side*Math.PI/180,t=FORGE_VIEW.handle.rise*Math.PI/180;butt.set(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t));
  lift.copyFrom(Vector3.Up()).subtractInPlace(butt.scale(butt.y)).normalize();Vector3.CrossToRef(butt,lift,square);}
 const rest=strike.add(butt.scale(wrap.x-face.x)).addInPlace(lift.scale(wrap.y-face.y));
 const arms=createForgeArms(scene,warriorMeshes,{parent:root,reach:FORGE_VIEW.arm});
 if(arms){
  for(const mesh of arms.meshes){keep(mesh);const ink=outlined(mesh,.34);ink.skeleton=arms.skeleton;ink.numBoneInfluencers=mesh.numBoneInfluencers;}
  arms.hold('Right',FORGE_VIEW.handle.radius);
  // The left hand closes on a sword's grip; a shield or a coat it holds down with the flat of the hand.
  if(slot==='sword')arms.hold('Left',held.radius);else arms.hold('Left',0,{open:true});
  shoulder.set(...FORGE_VIEW.shoulder.Left).addInPlace(strike);arms.pose('Left',shoulder,new Vector3(held.x,slot==='sword'?held.y:held.top+.004,held.z),slot==='sword'?new Vector3(lieX,0,lieZ):new Vector3(Math.cos(FORGE_VIEW.palm.turn*Math.PI/180),0,-Math.sin(FORGE_VIEW.palm.turn*Math.PI/180)),new Vector3(...FORGE_VIEW.pole.Left));
 }
 const poleRight=new Vector3(...FORGE_VIEW.pole.Right);
 // The blow (angle: hammerAngle's radians over the struck pose): the wrist turns the hammer up, elbow and shoulder carry the hand after it.
 function swingTo(angle){
  const turn=angle*1.25,c=Math.cos(turn),n=Math.sin(turn);
  X.set(butt.x*c-lift.x*n,butt.y*c-lift.y*n,butt.z*c-lift.z*n);Y.set(butt.x*n+lift.x*c,butt.y*n+lift.y*c,butt.z*n+lift.z*c);Vector3.CrossToRef(X,Y,Z);
  hold.set(rest.x+angle*.05,rest.y+angle*.13,rest.z+angle*.10);
  Quaternion.RotationQuaternionFromAxisToRef(X,Y,Z,swing.rotationQuaternion);
  swing.position.set(hold.x-X.x*wrap.x-Y.x*wrap.y,hold.y-X.y*wrap.x-Y.y*wrap.y,hold.z-X.z*wrap.x-Y.z*wrap.y);
  if(arms){const s=FORGE_VIEW.shoulder.Right;shoulder.set(strike.x+s[0]+angle*.02,strike.y+s[1]+angle*.06,s[2]+angle*.04);along.copyFrom(X).scaleInPlace(-1);arms.pose('Right',shoulder,hold,along,poleRight);arms.flush();}
 }
 // Anvil flash: a disc, white in the middle and black (nothing, additive) at the rim.
 const flashMaterial=additive(scene,'v03-forge-flash'),flash=keep(CreateDisc('v03-forge-flash',{radius:.24,tessellation:28},scene));
 {const n=flash.getTotalVertices(),colors=new Float32Array(n*4);for(let i=0;i<n;i++){const c=i===0?1:0;colors.set([c,c,c,1],i*4);}flash.setVerticesData('color',colors);}
 flash.material=flashMaterial;flash.parent=root;flash.position.set(strike.x,.004,0);flash.rotation.x=Math.PI/2;flash.isVisible=false;
 // Sparks: one batch of small bars, positions from the strike time (no per-spark objects).
 const sps=new SolidParticleSystem('v03-forge-sparks',scene,{updatable:true,isPickable:false});
 const bar=CreateBox('v03-forge-spark',{width:.024,height:.006,depth:.006},scene);sps.addShape(bar,SPARKS);bar.dispose();
 const sparks=keep(sps.buildMesh());sparks.parent=root;sparks.material=anvil.material;sparks.isVisible=false;
 sps.computeParticleTexture=false;sps.computeBoundingBox=false;
 const vx=new Float32Array(SPARKS),vy=new Float32Array(SPARKS),vz=new Float32Array(SPARKS),life=new Float32Array(SPARKS);
 const sparkColor=new Color3(),sparkTail=Color3.FromHexString('#ff5a1a');let sparkAge=0,sparkCount=0;
 sps.updateParticle=p=>{
  const i=p.idx,t=sparkAge;
  if(i>=sparkCount||t>=life[i]){p.scaling.setAll(0);return p;}
  const k=t/life[i];
  p.position.set(strike.x+vx[i]*t,strike.y+.01+vy[i]*t+.5*GRAVITY*t*t,vz[i]*t);
  p.scaling.set(.5+1.3*(1-k),1-.6*k,1-.6*k);
  Color3.LerpToRef(sparkColor,sparkTail,k,p.color);p.color.a=1;
  return p;
 };
 // An eye of its own: the game's camera stays where it is.
 const eye=new FreeCamera('v03-forge-eye',Vector3.Zero(),scene,false);eye.minZ=.06;eye.maxZ=60;eye.fov=FORGE_VIEW.fov;eye.rotationQuaternion=new Quaternion();eye.layerMask=FORGE_LAYER;eye.inertia=0;
 if(smithy)yard=createForgeSmithy(scene,smithy,keep);
 if(!yard)hangBackdrop();
 const renderer=new ObjectRenderer('v03-forge-bench',scene);
 renderer.renderParticles=false;renderer.renderSprites=false;renderer.renderList=meshes;renderer.activeCamera=eye;
 // View placement (set by layout): the rig's frame in the camera's view space.
 const inverse=new Matrix(),local=new Matrix(),placed=new Matrix(),view=new Matrix(),unused=new Vector3(),bgLocal=new Matrix(),bgPlaced=new Matrix(),tilt=new Quaternion(),bgRot=Quaternion.Identity(),offset=new Vector3(),before=new Vector3(),spread=new Vector3(),bgOffset=new Vector3(),lens=new Matrix(),bgScale=new Vector3(),lightView=new Vector3();
 let away=FORGE_VIEW.distance,reach=1,ground=null,tan=Math.tan(FORGE_VIEW.fov/2);
 // The game scene is right-handed, so camera-forward is negative view Z.
 const forward=scene.useRightHandedSystem?-1:1;
 lightView.set(FORGE_LIGHT_LOCAL.x,FORGE_LIGHT_LOCAL.y,-forward*FORGE_LIGHT_LOCAL.z).normalize();
 {const look=FORGE_VIEW.look*Math.PI/180,c=Math.cos(look),s=forward*Math.sin(look);
  Quaternion.RotationQuaternionFromAxisToRef(new Vector3(1,0,0),new Vector3(0,c,-s),new Vector3(0,s,c),tilt);}
 const heatColor=Color3.FromHexString(HEAT),gradeColor=new Color3(),glow=new Color3();
 let strikeAt=-1e9,grade=null,fx=null,impacted=false,strikeFrom=FORGE_VIEW.rest,livePulse=1,strikeFinal=true;
 const pulseAngle=e=>FORGE_VIEW.rest*(.14+1.01*clamp(e,0,1));
 const observer=scene.onDisposeObservable.addOnce(()=>api.dispose());
 // focus: where the strike point sits, in CSS pixels of the page; rect: the canvas's.
 function layout(focus,rect){
  if(disposed||!rect?.width||!rect?.height)return 0;
  const aspect=rect.width/rect.height;const beside=(1-(focus.x-rect.left)/rect.width)*2*aspect;tan=Math.max(Math.min(Math.tan(FORGE_VIEW.fov/2),FORGE_VIEW.side/beside),FORGE_VIEW.wide/aspect);eye.fov=2*Math.atan(tan);
  viewAspect=aspect;fitBackdrop();
  const natural=FORGE_VIEW.near;
  // In the smithy the bench has its own size and the eye goes to it; before a picture it is laid before the game's camera.
  away=yard?natural:FORGE_VIEW.distance;reach=natural;fit=away/natural;
  focusX=focus.x-rect.left-rect.width/2;focusY=rect.top+rect.height/2-focus.y;pixelHeight=rect.height;laid=true;
  // Pixels per metre at the strike point: the ring's size follows the piece.
  return rect.height/(2*natural*tan);
 }
 function place(shakeX,shakeY){
  const metres=2*away*tan/pixelHeight,under=FORGE_VIEW.under;
  offset.set(shakeX*metres,shakeY*metres-under*away,forward*away);spread.setAll(fit);offset.subtractInPlace(before.copyFrom(strike).scaleInPlace(fit).applyRotationQuaternionInPlace(tilt));
  // The lens: the strike point, straight before the eye, is drawn where the ring is.
  const right=2*focusX/(pixelHeight*viewAspect),up=2*focusY/pixelHeight+under/tan;
  eye.unfreezeProjectionMatrix();lens.copyFrom(eye.getProjectionMatrix(true));
  {const m=lens.m;Matrix.FromValuesToRef(m[0],m[1],m[2],m[3],m[4],m[5],m[6],m[7],m[8]+right*m[11],m[9]+up*m[11],m[10],m[11],m[12],m[13],m[14],m[15],lens);}
  eye.freezeProjectionMatrix(lens);
  Matrix.ComposeToRef(spread,tilt,offset,local);
  if(yard){
   // The bench stands on the floor of the smithy; the eye is where that puts it.
   placed.copyFrom(ground??=yard.frame(anvilHeight+YARD_RAISE));placed.decompose(root.scaling,root.rotationQuaternion,root.position);
   local.invertToRef(inverse);inverse.multiplyToRef(placed,inverse);
  }else{
   camera.getViewMatrix().invertToRef(inverse);local.multiplyToRef(inverse,placed);
   placed.decompose(root.scaling,root.rotationQuaternion,root.position);
   // The picture sits behind the anvil (a little less shaken than it).
   const bgDist=away+2.5,bgH=2*bgDist*tan*1.12,bgW=bgH*viewAspect,bgMetres=2*bgDist*tan/pixelHeight;
   bgOffset.set(shakeX*bgMetres*.35-right*bgDist*tan*viewAspect,shakeY*bgMetres*.35-up*bgDist*tan,forward*bgDist);bgScale.set(bgW,bgH,1);
   Matrix.ComposeToRef(bgScale,bgRot,bgOffset,bgLocal);bgLocal.multiplyToRef(inverse,bgPlaced);
   bgPlaced.decompose(backdrop.node.scaling,backdrop.node.rotationQuaternion,backdrop.node.position);backdrop.node.computeWorldMatrix(true);
  }
  inverse.decompose(unused,eye.rotationQuaternion,eye.position);
  // Update camera-locked smithy hearth key light in world space for NpcToonBands.
  Vector3.TransformNormalToRef(lightView,inverse,forgeLightDir);
  if(forgeLightDir.lengthSquared()>1e-6)forgeLightDir.normalize();
  for(const node of nodes)node.computeWorldMatrix(true);
  for(const mesh of meshes)mesh.computeWorldMatrix(true);
 }
 // The hammer's angle above the struck pose at this time.
 function hammerAngle(t){
  // Synced 1:1 with the timing ring pulse (2026-12-09, user review): as the ring widens (1)
  // the hammer lifts away from the anvil; as the ring shrinks toward centre (0) the hammer
  // approaches steadily; tapping drops it cleanly from its live height at any pulse speed.
  const since=t-strikeAt,synced=pulseAngle(livePulse);
  if(since<0||since>FORGE_VIEW.strikeMs+FORGE_VIEW.holdMs+FORGE_VIEW.liftMs)return grade&&since>=0?(strikeFinal?FORGE_VIEW.rest*.35:pulseAngle(1)):synced;
  if(since<FORGE_VIEW.strikeMs){const k=since/FORGE_VIEW.strikeMs;return strikeFrom*(1-k*k);}
  if(since<FORGE_VIEW.strikeMs+FORGE_VIEW.holdMs)return 0;
  const k=(since-FORGE_VIEW.strikeMs-FORGE_VIEW.holdMs)/FORGE_VIEW.liftMs;
  const liftTo=strikeFinal?FORGE_VIEW.rest*.35:pulseAngle(1);
  return liftTo*(1-(1-k)*(1-k));
 }
 function impact(){
  const n=fx.sparks*(reduced()?.5:1)|0;sparkCount=n;fxColor(fx.spark,sparkColor);
  for(let i=0;i<n;i++){
   const turn=random()*Math.PI*2,up=.35+.6*random(),side=Math.sqrt(1-up*up),speed=(.7+1.3*random())*(.6+.4*fx.flash);
   vx[i]=Math.cos(turn)*side*speed*1.5;vy[i]=up*speed*1.3;vz[i]=Math.sin(turn)*side*speed;life[i]=.22+.4*random();
   const p=sps.particles[i];p.rotation.set(0,-Math.atan2(vz[i],vx[i]),Math.atan2(vy[i],Math.hypot(vx[i],vz[i])));
  }
  sparks.isVisible=n>0;
 }
 function animate(t){
  const since=t-strikeAt,hit=since>=FORGE_VIEW.strikeMs;
  swingTo(hammerAngle(t));
  if(fx&&hit&&sparks.isVisible){sparkAge=(since-FORGE_VIEW.strikeMs)/1000;if(sparkAge>.75){sparks.isVisible=false;}else sps.setParticles();}
  const flashK=fx&&hit?Math.exp(-(since-FORGE_VIEW.strikeMs)/(reduced()?90:140)):0;
  flash.isVisible=flashK>.02;flash.visibility=flashK*(fx?.flash??0)*(reduced()?.5:1);
  // Heat: a warm idle glow; the grade's colour flashes on the blade and settles.
  const settle=fx&&hit?Math.exp(-(since-FORGE_VIEW.strikeMs)/600):0;
  Color3.LerpToRef(heatColor,gradeColor,fx?Math.min(1,settle*1.6+(grade?.5:0)):0,glow);heatMaterial.emissiveColor.copyFrom(glow);
  heat.visibility=clamp((reduced()?.04:.04+.015*Math.sin(t/330))+.32*settle*(fx?.flash??0),0,1);
  flashMaterial.emissiveColor.copyFrom(gradeColor);
  // Subtle warm smithy hearth flicker + strike bounce on backdrop and toon props.
  const flicker=reduced()?0:.035*Math.sin(t/290)+.02*Math.sin(t/173);
  const bgFlash=flashK*(fx?.flash??0)*(reduced()?.06:.14);
  if(backdrop)backdrop.texture.level=clamp(.93+flicker+bgFlash*1.2,0,1.2);
  yard?.update(t,flashK*(fx?.flash??0),reduced());
  const hearthGlow=clamp(.35+flicker*2+bgFlash*2.8,0,1.3);
  for(const m of forgeToonMeshes)if(m.metadata)m.metadata.forgeHearthGlow=hearthGlow;
  let sx=0,sy=0;
  if(fx&&hit&&!reduced()){const s=(since-FORGE_VIEW.strikeMs)/180;if(s<1){const a=fx.shake*(1-s);sx=Math.sin(since*.09)*a;sy=Math.cos(since*.13)*a*.6;}}
  place(sx,sy);
 }
 let waited=0;const WAIT_FOR_YARD=120;
 function dropYard(){const names=/^v03-forge-(smithy|fire|smith:)/;for(let i=meshes.length-1;i>=0;i--)if(names.test(meshes[i].name)){const [mesh]=meshes.splice(i,1);if(mesh.name.startsWith('v03-forge-smith:'))mesh.skeleton=null;mesh.dispose(false,false);}yard.dispose();yard=null;away=FORGE_VIEW.distance;fit=away/reach;hangBackdrop();}
 const api={
  arms,eye,get smithy(){return yard;},
  get meshes(){return meshes;},get placeholders(){return owned.filter(v=>v.placeholder).map(v=>v.key);},layout,
  // Hidden preparation: compile every material for these meshes.
  warm(){return Promise.all(meshes.map(m=>m.material?.forceCompilationAsync?.(m).catch?.(()=>{}))).then(()=>!disposed);},
  // The hammer falls now; sparks and flash come when it lands.
  strike(g,t,final=true){strikeFrom=grade?pulseAngle(livePulse):hammerAngle(t);grade=g;strikeFinal=final!==false;fx=FORGE_FX[g]??FORGE_FX.Failed;fxColor(fx.color,gradeColor);strikeAt=t;impacted=false;},
  reset(){grade=null;fx=null;strikeAt=-1e9;impacted=false;livePulse=1;strikeFinal=true;sparks.isVisible=false;flash.isVisible=false;},
  setPulse(e){if(Number.isFinite(e))livePulse=clamp(e,0,1);},
  angleAt(t,pulse){if(Number.isFinite(pulse))livePulse=clamp(pulse,0,1);return hammerAngle(t);},
  // Draw at time t (ms). False until every mesh is ready.
  draw(t,pulse){
   if(disposed||!laid||scene.isDisposed)return false;
   if(Number.isFinite(pulse))livePulse=clamp(pulse,0,1);
   if(fx&&!impacted&&t-strikeAt>=FORGE_VIEW.strikeMs){impacted=true;impact();}
   animate(t);
   const width=engine.getRenderWidth(),height=engine.getRenderHeight(),pass=engine.currentRenderPassId;
   let init=false,leave=null,drawn=false;
   engine.beginFrame();
   try{
    leave=canvasPicture(engine);
    if(!renderer.isReadyForRendering(width,height)){
     // The building's paint does not come: the picture instead, before the shop gives the 3D bench up.
     if(yard&&++waited>WAIT_FOR_YARD)dropYard();
     return false;
    }
    engine.clear(yard?yard.outside:BACKGROUND,true,true,true);
    renderer.initRender(width,height);init=true;renderer.render();
    drawn=true;return true;
   }finally{
    if(init)renderer.finishRender();
    leave?.(drawn);
    engine.currentRenderPassId=pass;scene.resetCachedMaterial();engine.endFrame();
   }
  },
  dispose(){
   if(disposed)return;disposed=true;scene.onDisposeObservable.remove(observer);
   renderer.dispose();sps.dispose();yard?.dispose();
   for(const mesh of meshes)if(!mesh.isDisposed()&&!owned.some(v=>v.mesh===mesh))mesh.dispose(false,false);
   for(const visual of owned)visual.dispose();
   heatMaterial.dispose();flashMaterial.dispose();backdrop?.material.dispose();backdrop?.texture.dispose();backdrop?.node.dispose();arms?.dispose();eye.dispose();
   for(const node of nodes)node.dispose();
   if(piece?.dispose&&!piece.mesh)piece.dispose();
   forgeToonMeshes.length=0;meshes.length=0;
  },
 };
 return api;
}
