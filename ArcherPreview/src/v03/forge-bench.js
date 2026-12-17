// The smith's bench in first person (2026-11-27, user review: "put the real model of
// the piece on the anvil, hold it with the left hand and strike with the hammer in
// the right"). A few meshes drawn into the paused game's framebuffer with the game's
// own scene and camera (the same way as the character portrait), by the temper
// view's one animation frame; the world is not drawn and the camera is not moved.
//
// Lifetime: created when the smith's bench view opens, disposed when it closes
// (town-shop.js); it holds only its own meshes and shares the worn piece's geometry
// and material. Cost: anvil, left hand, hammer arm, piece (+ its ink shell), heat
// glow, and, for a moment after a strike, the anvil flash and one spark batch.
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
import {benchArm} from './forge-arm.js';
import {outlineMaterial} from '../character-outlines.js';
import {createPropVisual} from './placeholder-actor.js';

const SMITHY_BG_URL=new URL('./art/forge-smithy-bg.jpg',import.meta.url).href;
const SMITHY_BG_ASPECT=16/9;
const FORGE_INK_TINT=new Color3(.032,.024,.026);
const FORGE_LIGHT_LOCAL=new Vector3(-.44,.72,.54).normalize();

// Not in any camera's default mask: the main render never draws these.
export const FORGE_LAYER=0x10000000;
// look: degrees below the horizon; half: the half extent (m) that must fit the view.
// arm: elbow to grip (m); length: a piece's long side. In the game's own proportions (2026-12-02, user: the
// hands were too big for the sword; measured on the warrior: elbow to grip 0.31, field sword 0.74, shield 0.70,
// where the bench had 0.38, 0.64 and 0.42). The anvil and hammer models are in the same units.
export const FORGE_VIEW=Object.freeze({look:48,halfX:.56,halfY:.36,distance:6,arm:.31,
 length:Object.freeze({sword:.74,shield:.7,armor:.46}),
 // A blade lies slightly centred so the left hand holds the grip cleanly inside natural shoulder width
 // while the hammer lands mid-blade and the tip rests over the anvil horn.
 shift:Object.freeze({sword:-.01}),
 // Hammer: elbow direction from the strike point, raised and struck angles (radians). The rig's +z
 // points toward the eye (the game scene is right-handed): the elbow sits in front of the player's
 // right shoulder (2026-12-17: narrowed from [0.74,0.2,0.5] to match the 160 cm knight's real shoulders).
 elbow:Object.freeze([.40,.16,.74]),rest:.4,strikeMs:85,holdMs:70,liftMs:380});
// Per grade: sparks, flash strength, shake (px), colour of the flash and the heat.
export const FORGE_FX=Object.freeze({
 Perfect:Object.freeze({sparks:72,flash:1.15,shake:9,color:'#ffd54a',spark:'#ffe066'}),
 Success:Object.freeze({sparks:34,flash:.75,shake:5,color:'#62d85c',spark:'#ffd27a'}),
 'Near miss':Object.freeze({sparks:12,flash:.45,shake:3,color:'#b9b9b9',spark:'#e7a15c'}),
 Failed:Object.freeze({sparks:5,flash:.35,shake:9,color:'#5a2a22',spark:'#a0503a'}),
});
const HEAT='#ff7a2a',SPARKS=72,GRAVITY=-4.2,BACKGROUND=new Color4(.07,.045,.03,1);
const ARM_REACH=Math.hypot(.765,.11);// elbow to the hammer face (placeholder-actor 'forge-hammer')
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
function buildForgeBench({scene,camera,canvas,piece=null,itemId=null,warriorMeshes=[],slot='sword',reduced=()=>false,random=Math.random,models=null}){
 const engine=scene.getEngine(),meshes=[],nodes=[],owned=[];
 const root=new TransformNode('v03-forge-bench',scene);root.rotationQuaternion=new Quaternion();nodes.push(root);
 const backdropRoot=new TransformNode('v03-forge-smithy-bg-root',scene);backdropRoot.rotationQuaternion=new Quaternion();nodes.push(backdropRoot);
 const keep=mesh=>{mesh.layerMask=FORGE_LAYER;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;meshes.push(mesh);return mesh;};
 const own=visual=>{owned.push(visual);return keep(visual.mesh);};
 // Warm hand-painted village smithy backdrop (1-draw, no depth write, cover-fit to any aspect ratio).
 const hasImage=typeof Image==='function';
 const backdropTex=hasImage
  ? new Texture(SMITHY_BG_URL,scene,true,true,Texture.BILINEAR_SAMPLINGMODE)
  : RawTexture.CreateRGBATexture(new Uint8Array([46,32,24,255]),1,1,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
 if(!hasImage&&backdropTex.getInternalTexture?.())backdropTex.getInternalTexture().isReady=true;
 backdropTex.name='v03-forge-smithy-bg-tex';
 backdropTex.wrapU=Texture.CLAMP_ADDRESSMODE;backdropTex.wrapV=Texture.CLAMP_ADDRESSMODE;
 const backdropMat=new StandardMaterial('v03-forge-smithy-bg-mat',scene);
 backdropMat.disableLighting=true;backdropMat.diffuseColor=Color3.Black();backdropMat.specularColor=Color3.Black();
 backdropMat.emissiveTexture=backdropTex.isReady()?backdropTex:null;
 if(!backdropMat.emissiveTexture)backdropTex.onLoadObservable.addOnce(()=>{if(!disposed&&!backdropMat.isDisposed?.())backdropMat.emissiveTexture=backdropTex;});
 backdropMat.emissiveColor=new Color3(.94,.90,.85);
 backdropMat.disableDepthWrite=true;backdropMat.backFaceCulling=false;backdropMat.fogEnabled=false;
 const backdrop=keep(CreatePlane('v03-forge-smithy-bg',{size:1},scene));
 backdrop.material=backdropMat;backdrop.parent=backdropRoot;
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
 const size=FORGE_VIEW.length[slot]??FORGE_VIEW.length.sword;
 const scale=size/(surface.geometry.moonforestReferenceLength||axes.extent[axes.length]||1);
 const world=[new Vector3(),new Vector3(),new Vector3()];
 world[axes.length].set(axes.gripLow?1:-1,0,0);world[axes.width].set(0,0,1);world[axes.thin].set(0,1,0);
 if(Vector3.Dot(world[0],Vector3.Cross(world[1],world[2]))<0)world[axes.width].scaleInPlace(-1);
 surface.rotationQuaternion=Quaternion.RotationQuaternionFromAxis(world[0],world[1],world[2]);
 surface.scaling.setAll(scale);
 const centre=box.center.scale(scale),turned=new Vector3();
 Vector3.TransformCoordinatesToRef(centre,Matrix.FromQuaternionToRef(surface.rotationQuaternion,new Matrix()),turned);
 const top=axes.extent[axes.thin]*scale;
 surface.position.set(-turned.x,top/2-turned.y,-turned.z);
 const shift=FORGE_VIEW.shift[slot]??0;holder.position.x=shift;
 // Heat glow: the same surface again, additive, tinted (warm, then the grade's colour).
 const heatMaterial=additive(scene,'v03-forge-heat'),heat=keep(new Mesh('v03-forge-heat',scene));
 surface.geometry.applyToMesh(heat);heat.useVertexColors=false;heat.material=heatMaterial;heat.parent=surface;heat.visibility=.04;
 const grip=new Vector3(shift-axes.extent[axes.length]*scale/2+(slot==='sword'?.115:.09),top+.01,.008);
 for(const mesh of benchArm(warriorMeshes,'Left',root,grip,new Vector3(-.18,-.42,1),Vector3.Right(),FORGE_VIEW.arm))outlined(keep(mesh),.34);
 // Hammer arm: elbow in front of the player's right shoulder, swung about the elbow in a vertical plane.
 const strike=new Vector3(.03,top,0),elbow=new Vector3(...FORGE_VIEW.elbow).normalize().scaleInPlace(ARM_REACH).addInPlace(strike);
 const aim=new TransformNode('v03-forge-arm',scene),swing=new TransformNode('v03-forge-swing',scene);
 aim.parent=root;swing.parent=aim;nodes.push(aim,swing);aim.position.copyFrom(elbow);
 {
  const u=new Vector3(-.765,-.11,0).normalize(),z=new Vector3(0,0,1),v=Vector3.Cross(z,u);
  const w=strike.subtract(elbow).normalize(),zw=Vector3.Cross(w,Vector3.Up()).normalize(),vw=Vector3.Cross(zw,w);
  aim.rotationQuaternion=Quaternion.RotationQuaternionFromAxis(w,vw,zw).multiply(Quaternion.RotationQuaternionFromAxis(u,v,z).conjugate());
 }
 const hammer=keep(models?.hammer?copyOf(models.hammer,'v03-forge-hammer',1.12):forgeModel(scene,'hammer'));hammer.parent=swing;outlined(hammer,.40);
 // Right hand grips the middle of the leather wrap (x = -0.465 on forge-hammer.glb, leaving ~13.5 cm of
 // handle butt behind the palm). Because `aim` flips swing +Y to world -Y, across = (0,-1,0) aligns the
 // thumb upward along the shaft with the palm wrapped inward around the grip.
 for(const mesh of benchArm(warriorMeshes,'Right',swing,new Vector3(-.465,-.012,.008),new Vector3(.95,.10,.22),new Vector3(0,-1,0),FORGE_VIEW.arm))outlined(keep(mesh),.34);
 // Which way of the swing raises the head (checked, not assumed).
 swing.rotation.z=.2;root.computeWorldMatrix(true);aim.computeWorldMatrix(true);swing.computeWorldMatrix(true);
 const probe=Vector3.TransformCoordinates(new Vector3(-.765,0,0),swing.getWorldMatrix()).y;
 swing.rotation.z=0;swing.computeWorldMatrix(true);
 const raise=probe>Vector3.TransformCoordinates(new Vector3(-.765,0,0),swing.getWorldMatrix()).y?1:-1;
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
 for(const node of nodes.slice(1))node.computeWorldMatrix(true);
 const renderer=new ObjectRenderer('v03-forge-bench',scene);
 renderer.renderParticles=false;renderer.renderSprites=false;renderer.renderList=meshes;renderer.activeCamera=camera;
 // View placement (set by layout): the rig's frame in the camera's view space.
 const inverse=new Matrix(),local=new Matrix(),placed=new Matrix(),bgLocal=new Matrix(),bgPlaced=new Matrix(),tilt=new Quaternion(),bgRot=Quaternion.Identity(),offset=new Vector3(),spread=new Vector3(),bgOffset=new Vector3(),bgScale=new Vector3(),lightView=new Vector3();
 // The game scene is right-handed, so camera-forward is negative view Z.
 const forward=scene.useRightHandedSystem?-1:1;
 lightView.set(FORGE_LIGHT_LOCAL.x,FORGE_LIGHT_LOCAL.y,-forward*FORGE_LIGHT_LOCAL.z).normalize();
 {const look=FORGE_VIEW.look*Math.PI/180,c=Math.cos(look),s=forward*Math.sin(look);
  Quaternion.RotationQuaternionFromAxisToRef(new Vector3(1,0,0),new Vector3(0,c,-s),new Vector3(0,s,c),tilt);}
 let fit=1,focusX=0,focusY=0,pixelHeight=1,viewAspect=SMITHY_BG_ASPECT,laid=false,disposed=false;
 const heatColor=Color3.FromHexString(HEAT),gradeColor=new Color3(),glow=new Color3();
 let strikeAt=-1e9,grade=null,fx=null,impacted=false,strikeFrom=FORGE_VIEW.rest,livePulse=1,strikeFinal=true;
 const pulseAngle=e=>FORGE_VIEW.rest*(.14+1.01*clamp(e,0,1));
 const observer=scene.onDisposeObservable.addOnce(()=>api.dispose());
 // focus: where the strike point sits, in CSS pixels of the page; rect: the canvas's.
 function layout(focus,rect){
  if(disposed||!rect?.width||!rect?.height)return 0;
  const tan=Math.tan((camera.fov??.8)/2),aspect=rect.width/rect.height;
  viewAspect=aspect;
  if(aspect>=SMITHY_BG_ASPECT){
   backdropTex.uScale=1;backdropTex.uOffset=0;
   backdropTex.vScale=SMITHY_BG_ASPECT/aspect;backdropTex.vOffset=(1-backdropTex.vScale)*.5;
  }else{
   backdropTex.vScale=1;backdropTex.vOffset=0;
   backdropTex.uScale=aspect/SMITHY_BG_ASPECT;backdropTex.uOffset=(1-backdropTex.uScale)*.5;
  }
  const natural=Math.max(FORGE_VIEW.halfX/(tan*aspect),FORGE_VIEW.halfY/tan);
  fit=FORGE_VIEW.distance/natural;
  focusX=focus.x-rect.left-rect.width/2;focusY=rect.top+rect.height/2-focus.y;pixelHeight=rect.height;laid=true;
  // Pixels per metre at the strike point: the ring's size follows the piece.
  return rect.height/(2*natural*tan);
 }
 function place(shakeX,shakeY){
  const tan=Math.tan((camera.fov??.8)/2),metres=2*FORGE_VIEW.distance*tan/pixelHeight;
  offset.set((focusX+shakeX)*metres,(focusY+shakeY)*metres,forward*FORGE_VIEW.distance);spread.setAll(fit);
  Matrix.ComposeToRef(spread,tilt,offset,local);
  camera.getViewMatrix().invertToRef(inverse);local.multiplyToRef(inverse,placed);
  placed.decompose(root.scaling,root.rotationQuaternion,root.position);
  // Cover-fit smithy backdrop sitting behind the anvil in camera view space (subtle parallax shake).
  const bgDist=FORGE_VIEW.distance+2.5,bgH=2*bgDist*tan*1.12,bgW=bgH*viewAspect,bgMetres=2*bgDist*tan/pixelHeight;
  bgOffset.set(shakeX*bgMetres*.35,shakeY*bgMetres*.35,forward*bgDist);bgScale.set(bgW,bgH,1);
  Matrix.ComposeToRef(bgScale,bgRot,bgOffset,bgLocal);bgLocal.multiplyToRef(inverse,bgPlaced);
  bgPlaced.decompose(backdropRoot.scaling,backdropRoot.rotationQuaternion,backdropRoot.position);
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
  swing.rotation.z=raise*hammerAngle(t);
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
  if(backdropMat.emissiveTexture){
   backdropMat.emissiveColor.set(clamp(.93+flicker+bgFlash*1.2,0,1.2),clamp(.89+flicker*.75+bgFlash*.75,0,1.15),clamp(.84+flicker*.4+bgFlash*.3,0,1.1));
  }else{
   backdropMat.emissiveColor.set(clamp(.16+flicker*.2+bgFlash*.25,0,1),clamp(.10+flicker*.14+bgFlash*.16,0,1),clamp(.07+flicker*.08+bgFlash*.08,0,1));
  }
  const hearthGlow=clamp(.35+flicker*2+bgFlash*2.8,0,1.3);
  for(const m of forgeToonMeshes)if(m.metadata)m.metadata.forgeHearthGlow=hearthGlow;
  let sx=0,sy=0;
  if(fx&&hit&&!reduced()){const s=(since-FORGE_VIEW.strikeMs)/180;if(s<1){const a=fx.shake*(1-s);sx=Math.sin(since*.09)*a;sy=Math.cos(since*.13)*a*.6;}}
  place(sx,sy);
 }
 const api={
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
   let init=false;
   engine.beginFrame();
   try{
    engine.restoreDefaultFramebuffer();
    if(!renderer.isReadyForRendering(width,height))return false;
    engine.clear(BACKGROUND,true,true,true);
    renderer.initRender(width,height);init=true;renderer.render();
    return true;
   }finally{
    if(init)renderer.finishRender();
    engine.currentRenderPassId=pass;scene.resetCachedMaterial();engine.endFrame();
   }
  },
  dispose(){
   if(disposed)return;disposed=true;scene.onDisposeObservable.remove(observer);
   renderer.dispose();sps.dispose();
   for(const mesh of meshes)if(!mesh.isDisposed()&&!owned.some(v=>v.mesh===mesh))mesh.dispose(false,false);
   for(const visual of owned)visual.dispose();
   heatMaterial.dispose();flashMaterial.dispose();backdropMat.dispose(true,true);if(!backdropTex.isDisposed?.())backdropTex.dispose();
   for(const node of nodes)node.dispose();
   if(piece?.dispose&&!piece.mesh)piece.dispose();
   forgeToonMeshes.length=0;meshes.length=0;
  },
 };
 return api;
}
