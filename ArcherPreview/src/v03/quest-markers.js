// Floating ? / ! above quest NPCs. Two shared materials (one per glyph) and one
// small billboard per NPC: unlit, unpicked, no shadow. ? = a quest waits here,
// ! = come back here, the work is done.
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {ballSeen,peopleLeftOut} from './cast-lighter.js';

// Dot-style glyphs in the game's palette: moon gold "?" (a quest waits) and
// pale moon teal "!" (report back). Blocky 5×7 shapes drawn at 8 px per dot
// with a thin ink outline (the cast's outline colour) and a one-step bevel:
// light top edge, dark bottom edge. No per-row stripes.
// Pale lilac (key "+"): an optional errand (선택 의뢰) is offered here (2026-11-24); drawn as "?" since 2026-12-02.
// Crimson (key "*"): a special boss errand (특수 의뢰, e.g. Alpha Wolf M06), drawn as a red "?" (2026-12-04).
export const MARKER_COLORS=Object.freeze({'?':{fill:'#e6c97e',light:'#fbeab4',dark:'#a8833f'},'!':{fill:'#9fd9c4',light:'#d8f6ea',dark:'#5f9e8a'},'+':{fill:'#cfc6ee',light:'#f0ecff',dark:'#8d82b8'},'*':{fill:'#e87070',light:'#ffc4c4',dark:'#9e3838'}});
const GLYPH_NAMES=Object.freeze({'?':'q','!':'x','+':'p','*':'s'});
const OUTLINE='#0b080c',DOT=8,EDGE=2,PAD=3;
const GLYPHS=Object.freeze({
 '?':['.###.','#...#','....#','...#.','..#..','.....','..#..'],
 '!':['..#..','..#..','..#..','..#..','..#..','.....','..#..'],
 // The optional errand wears the "?" too, in its own lilac (2026-12-02 user: "+ 로 되어있는데, ?로 변경 … 색상은 그대로").
 '+':['.###.','#...#','....#','...#.','..#..','.....','..#..'],
 '*':['.###.','#...#','....#','...#.','..#..','.....','..#..'],
});
export const MARKER_TEXELS=Object.freeze({width:5*DOT+PAD*2,height:7*DOT+PAD*2});
function drawGlyph(texture,glyph){
 const {width,height}=MARKER_TEXELS,rows=GLYPHS[glyph],tone=MARKER_COLORS[glyph],ctx=texture.getContext();
 if(!ctx)return;
 const lit=(c,r)=>rows[r]?.[c]==='#',x=c=>PAD+c*DOT,y=r=>PAD+r*DOT;
 ctx.clearRect(0,0,width,height);
 ctx.fillStyle=OUTLINE;
 for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(lit(c,r))ctx.fillRect(x(c)-EDGE,y(r)-EDGE,DOT+EDGE*2,DOT+EDGE*2);
 for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(lit(c,r)){
  ctx.fillStyle=tone.fill;ctx.fillRect(x(c),y(r),DOT,DOT);
  if(!lit(c,r-1)){ctx.fillStyle=tone.light;ctx.fillRect(x(c),y(r),DOT,EDGE);}
  if(!lit(c,r+1)){ctx.fillStyle=tone.dark;ctx.fillRect(x(c),y(r)+DOT-EDGE,DOT,EDGE);}
 }
 texture.update(true);
}
function glyphMaterial(scene,glyph){
 const {width,height}=MARKER_TEXELS,name=`v03-marker-${GLYPH_NAMES[glyph]}`;
 const texture=new DynamicTexture(name,{width,height},scene,true);
 drawGlyph(texture,glyph);texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
 const material=new StandardMaterial(name,scene);
 material.disableLighting=true;material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;material.emissiveColor=Color3.White();
 material.specularColor=Color3.Black();material.backFaceCulling=false;material.fogEnabled=false;material.freeze();
 return material;
}
// U02 (2026-11-29 player review): a mark the camera passed close to filled the top of the screen
// with three big orange blocks. Nearer than NEAR_FULL metres a mark keeps the size it has on screen
// at NEAR_FULL; nearer than NEAR_HIDE (inside the camera's own space, past the NPC's head) it is not drawn.
export const MARKER_NEAR=Object.freeze({full:4.5,hide:1.6});
export function createQuestMarkers(scene){
 const materials={},marks=new Map(),probes=new Map();
 const material=glyph=>materials[glyph]??=glyphMaterial(scene,glyph);
 const engine=scene.getEngine?.();
 const restoreObserver=engine?.onContextRestoredObservable?.add(()=>{
  for(const glyph in materials){
   const mat=materials[glyph],tex=mat?.diffuseTexture;
   if(!mat||!tex)continue;
   mat.unfreeze();
   drawGlyph(tex,glyph);
   mat.freeze();
  }
 })??null;
 return {
  // id → glyph ('?' | '!' | null) at a fixed head height.
  set(id,glyph,x,y,z){
   let mark=marks.get(id);
   if(!glyph){mark?.mesh.setEnabled(false);if(mark)mark.glyph=null;return;}
   if(!mark){
    const mesh=MeshBuilder.CreatePlane(`v03-marker-${id}`,{width:.4,height:.4*MARKER_TEXELS.height/MARKER_TEXELS.width},scene);
    mesh.billboardMode=7;mesh.isPickable=false;mesh.doNotSyncBoundingInfo=true;
    // A sheet of 0.4 by 0.6 m at most that turns to the eye: a ball round its middle says whether it is in the picture (?fast-people=0: always drawn).
    mesh.isInFrustum=planes=>!peopleLeftOut()||ballSeen(planes,mesh.position._x,mesh.position._y,mesh.position._z,.7);
    // Drawn with the world's depth (2026-12-04, user: Jeffrey's "!" showed through a tree). Until then the marks
    // were in rendering group 1, which is drawn over everything in group 0.
    mark={mesh,glyph:null,x,y,z,size:1};marks.set(id,mark);
   }
   mark.x=x;mark.y=y;mark.z=z;
   if(mark.glyph!==glyph){mark.glyph=glyph;mark.mesh.material=material(glyph);}
   mark.mesh.setEnabled(true);
  },
  // A stepped bob (whole pixels, a few frames per step) suits the pixel glyph.
  // Every frame: no allocation; the scale and visibility are written only when they change.
  update(time){
   const eye=scene.activeCamera?.globalPosition;
   for(const mark of marks.values())if(mark.glyph){
    const bob=Math.round(Math.sin(time*2.4+mark.x)*3)*.03,y=mark.y+bob;mark.mesh.position.set(mark.x,y,mark.z);
    let size=1,shown=true;
    if(eye){const dx=mark.x-eye.x,dy=y-eye.y,dz=mark.z-eye.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<MARKER_NEAR.full)size=Math.round(d/MARKER_NEAR.full*50)/50;shown=d>MARKER_NEAR.hide;}
    if(mark.size!==size){mark.size=size;mark.mesh.scaling.setAll(size);}
    if(mark.mesh.isVisible!==shown)mark.mesh.isVisible=shown;
   }
  },
  clear(){for(const [,mark] of marks)mark.mesh.dispose();marks.clear();},
  // Builds the glyph shaders ahead of first use (see guide-wisp.js warm).
  // The probe planes stay (disabled) until dispose: Babylon 9.31 counts an
  // effect's users and drops it with its last mesh, so a probe that is
  // disposed after compiling leaves nothing prepared (measured 2026-11-20).
  // Each call reads the variant the probes would draw with now (story.arrive calls it behind every
  // arrival cover): a scene setting that changes between maps changes the program, and the old
  // forceCompilationAsync warm-up built a different one (2026-12-01 phone record: the elder's
  // mark built in play on the village arrival, 48 ms). Already-ready probes cost a readiness read.
  warm(glyphs=['?','!','+','*']){
   const meshes=[];
   for(const glyph of glyphs)try{
    let probe=probes.get(glyph);
    if(!probe){
     probe=MeshBuilder.CreatePlane('v03-marker-warm-'+GLYPH_NAMES[glyph],{width:.4,height:.4},scene);probe.isPickable=false;probe.setEnabled(false);probe.billboardMode=7;
     probes.set(glyph,probe);probe.material=material(glyph);
    }
    meshes.push(probe);
   }catch{/* compiled on first use instead */}
   return meshes.length?prepareModelShaders({meshes},{includeInstanceVariants:false}).then(()=>true,()=>false):Promise.resolve(false);
  },
  dispose(){if(restoreObserver)engine?.onContextRestoredObservable?.remove(restoreObserver);this.clear();for(const probe of probes.values())probe.dispose();probes.clear();for(const glyph in materials){materials[glyph].diffuseTexture?.dispose();materials[glyph].dispose();}},
 };
}
