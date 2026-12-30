import { MaterialPluginBase, Vector3 } from '@babylonjs/core';
import { TreeViewSurface } from './tree-view-surface.js';
import {LEGACY_PLAYER_DIMENSIONS} from './player-dimensions.js';
import {CROWN_SHARE,LENS_NEAR,LENS_RAYS,crownShare,lensDepth,lensRayEnd} from './crown-share.js';

// Cheap candidate rejection only. Empty space inside this box cannot cause fading.
function blocksViewScalar(cx, cy, cz, tx, ty, tz, minX, minY, minZ, maxX, maxY, maxZ, padding) {
  let enter = 0, leave = 1;
  let delta = tx - cx, low = minX - padding, high = maxX + padding;
  if (Math.abs(delta) < 1e-8) {
    if (cx < low || cx > high) return false;
  } else {
    const a = (low - cx) / delta, b = (high - cx) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  delta = ty - cy; low = minY - padding; high = maxY + padding;
  if (Math.abs(delta) < 1e-8) {
    if (cy < low || cy > high) return false;
  } else {
    const a = (low - cy) / delta, b = (high - cy) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  delta = tz - cz; low = minZ - padding; high = maxZ + padding;
  if (Math.abs(delta) < 1e-8) {
    if (cz < low || cz > high) return false;
  } else {
    const a = (low - cz) / delta, b = (high - cz) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  return leave > .002 && enter < .995;
}
export function blocksView(camera, target, min, max, padding = .18) {
  return blocksViewScalar(camera.x, camera.y, camera.z, target.x, target.y, target.z, min.x, min.y, min.z, max.x, max.y, max.z, padding);
}

// 0.4 (2026-12-24): what stands before her is taken out of the picture whole, down to its lowest hand's breadths: a grid of dots
// over half a phone's screen, and over her, was no better than the roof. The low rim says where the wall still is.
export const STUB_HEIGHT=.7;
const STUB_KINDS=new Set(['tree','building','tower','landmark','wall']);
// The old oaks people sit under (that of the lookout hill, and since 2026-12-30 the one by the stream, E25): three metres of roots with nothing over them were a brown lump beside the two (2026-12-29). Where only its leaves go
// because they fill the picture, its trunk stays whole up to where the leaves begin: no dots on it. Standing between the eye and her it goes like every other tree.
const TRUNK_KEPT=new Set(['lookout-oak','v04-stream-oak']),TRUNK=Object.freeze({from:4.3,to:4.8,steps:64,reach:3.4});
// Its foot is wide: when the way from the lens to her passes this near its middle, it lies over the foreground.
function trunkInWay(tree,camera,player){
  const cx=(tree.minX+tree.maxX)/2-camera.x,cz=(tree.minZ+tree.maxZ)/2-camera.z,dx=player.x-camera.x,dz=player.z-camera.z,long=dx*dx+dz*dz;
  const t=long>0?Math.max(0,Math.min(1,(cx*dx+cz*dz)/long)):0,x=cx-dx*t,z=cz-dz*t;
  return x*x+z*z<TRUNK.reach*TRUNK.reach;
}
/** What the shader gets for such a tree: how much of the trunk stays (0 to 1) and its coverage in one number below zero. */
export const trunkCoverage=(value,trunk=0)=>-(1+Math.round(trunk*TRUNK.steps)+value/2),readCoverage=value=>value<0?(-value-1-Math.floor(-value-1))*2:value;
/** Only what is tall keeps one: of a bush or a pile of wood it would be nearly all. */
export const keepsStub=(world,category,id)=>world?.gameplayV03===true&&(STUB_KINDS.has(category)||TALL_PROPS.has(id));
// Screen-door transparency keeps opaque depth testing and native GPU instances.
// Unlike alpha blending it adds no transparent pass or per-tree material copies.
class TreeCoverage extends MaterialPluginBase {
  constructor(material,stub) { super(material, 'MoonforestTreeCoverage', 400, {MOONFOREST_TREE_COVERAGE:true,MOONFOREST_TREE_STUB:stub}, true, true);this.doNotSerialize=true; }
  getClassName(){return 'MoonforestTreeCoverage';}
  getAttributes(attributes) { attributes.push('treeCoverage'); }
  getCustomCode(type) {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
        varying float vTreeCoverage;
        #ifdef MOONFOREST_TREE_STUB
        varying float vTreeHigh;
        varying float vTreeTrunk;
        #endif
        #ifdef INSTANCES
        attribute float treeCoverage;
        #endif`,
      CUSTOM_VERTEX_MAIN_BEGIN: `
        vTreeCoverage = 1.0;
        #ifdef INSTANCES
        vTreeCoverage = treeCoverage < 0.0 ? fract(-treeCoverage) * 2.0 : treeCoverage;
        #endif`,
      CUSTOM_VERTEX_MAIN_END: `
        #ifdef MOONFOREST_TREE_STUB
        vTreeHigh = worldPos.y - finalWorld[3].y;
        vTreeTrunk = 0.0;
        #ifdef INSTANCES
        vTreeTrunk = treeCoverage < 0.0 ? floor(-treeCoverage - 1.0) / ${TRUNK.steps.toFixed(1)} : 0.0;
        #endif
        #endif`,
    };
    if (type === 'fragment') return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        varying float vTreeCoverage;
        #ifdef MOONFOREST_TREE_STUB
        varying float vTreeHigh;
        varying float vTreeTrunk;
        #endif
        float treeBayer2(vec2 p) { return 2.0 * mod(p.x + p.y, 2.0) + mod(p.y, 2.0); }`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
        #ifndef MOONFOREST_SOLID
        if (vTreeCoverage < 0.999) {
          vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
          float threshold = (4.0 * treeBayer2(mod(p, 2.0)) + treeBayer2(floor(p / 2.0)) + 0.5) / 16.0;
          #ifdef MOONFOREST_TREE_STUB
          float kept = max(vTreeCoverage, vTreeTrunk * (1.0 - smoothstep(${TRUNK.from.toFixed(2)}, ${TRUNK.to.toFixed(2)}, vTreeHigh)));
          if (vTreeHigh > ${STUB_HEIGHT.toFixed(2)} && kept < threshold) discard;
          #else
          if (vTreeCoverage < threshold) discard;
          #endif
        }
        #endif`,
    };
    return null;
  }
}

// Props tall and wide enough to hide the player: they fade like trees and
// buildings when they stand between the camera and the player.
export const TALL_PROPS=new Set(['watchtower','well','market-stall','covered-wagon','wood-03-plank-gate','gate-leaf','palisade','bell-tower']);
// 0.3 (2026-11-29, user, checklist U04): low roadside props also fade when they come
// between the camera and the hero (the firewood after a dodge covered half the screen).
// Their meshes already carry the coverage plugin; this only lists them for the check.
export const LOW_COVER_PROPS=new Set(['firewood','handcart','crate-barrel-cluster']);
// 0.4 (2026-12-28): too low or slight to hide her for long, but a lens beside one of these sees nothing else. They only
// go out of the way of the lens itself (LENS_NEAR); standing between it and her they stay as they are.
export const NEAR_LENS_ASSETS=new Set(['bush','forest-05-thorn-bramble','rail-fence','forest-03-fallen-log','training-dummy','apothecary']);
// What a wall is made of never goes for the lens' sake alone: behind it lies a room or the other side of a yard.
const STRUCTURE_KINDS=new Set(['building','tower','wall','landmark']),STRUCTURE_CATEGORIES=new Set(['building','tower','wall','defense','background','ground']);
/** Written on a placement's root: how its scenery makes way (viewCrown, viewNear). Caves keep their own camera and walls. */
// placed: which one of them it is.
export function viewRole(world,kind,category,id,placed=null){
  const role={};
  if(world?.gameplayV03===true&&TRUNK_KEPT.has(placed))role.viewTrunk=true;
  if(kind==='tree'||category==='tree')role.viewCrown=true;
  if(world?.gameplayV03!==true||world.cave)return role;
  if(NEAR_LENS_ASSETS.has(id))role.viewNear='only';
  else if(!STRUCTURE_KINDS.has(kind)&&!STRUCTURE_CATEGORIES.has(category))role.viewNear=true;
  return role;
}
// stub: what is thinned out keeps its lowest rim (keepsStub).
export function prepareTreeOcclusion(meshes,{stub=false}={}) {
  for (const mesh of meshes) {
    if (!mesh.getTotalVertices?.()) continue;
    mesh.registerInstancedBuffer('treeCoverage', 1);
    mesh.instancedBuffers.treeCoverage = 1;
    const material = mesh.material;
    if (!material || material.pluginManager?.getPlugin('MoonforestTreeCoverage')) continue;
    const frozen = material.isFrozen;
    material.unfreeze();
    new TreeCoverage(material,stub);
    if (frozen) material.freeze();
  }
}

// Inside a crown the leaves are at the lens: keep one pixel in eight.
const CROWN_INSET=0,CROWN_TRUNK=.3,CROWN_COVERAGE=.125;
// Scenery between the camera and the player keeps this share of its pixels.
// It was .45: a crown in the way laid a dense dot screen over the whole view.
const VIEW_COVERAGE=.15;
// At the lens a quarter of a second of leaves is a green flash over the whole picture: there it goes in a tenth.
const NEAR_HASTE=2.5;
function stepCoverage(trees,step){
  for (let t=0,len=trees.length;t<len;t++) {
    const tree=trees[t];
    const stands = tree.trunk && (tree.whole || tree.target === 1) ? 1 : 0;
    if (tree.coverage === tree.target && (!tree.trunk || tree.stands === stands)) continue;
    if (tree.trunk) tree.stands += Math.sign(stands - tree.stands) * Math.min(step, Math.abs(stands - tree.stands));
    tree.coverage += Math.sign(tree.target - tree.coverage) * Math.min(tree.atLens ? step * NEAR_HASTE : step, Math.abs(tree.target - tree.coverage));
    for (let m=0,meshes=tree.meshes;m<meshes.length;m++) meshes[m].instancedBuffers.treeCoverage = tree.trunk ? trunkCoverage(tree.coverage,tree.stands) : tree.coverage;
  }
}
export class TreeOcclusion {
  // crownCoverage: what is left of a crown with the camera inside it. 0.3 passes 0: a
  // screen-door eighth of the leaves still read as a green film over the view (U05).
  constructor(roots,{crownCoverage=CROWN_COVERAGE,viewCoverage=VIEW_COVERAGE}={}) {
    this.crownCoverage=crownCoverage;this.viewCoverage=viewCoverage;
    const surfaces=new WeakMap();
    const surfaceFor=mesh=>{
      if (!mesh) return null;
      const geometry=mesh.geometry;
      if (!surfaces.has(geometry)) surfaces.set(geometry,new TreeViewSurface(mesh));
      return surfaces.get(geometry);
    };
    this.surfaceFor=surfaceFor;this.byRoot=new Map();this.trees=[];this.treeBounds=new Float64Array(64);this.refreshRoots(roots);
    this.checkIn = 0;
    this.head = new Vector3(); this.chest = new Vector3();
    this.localCamera=new Vector3();this.localTarget=new Vector3();this.rayEnd=new Vector3();
    // 0.3 conversations (U48, 2026-11-29): the one being talked to is kept in view too
    // (an oak hid the seated foster father). Numbers only, no reference to the NPC.
    this.partner=false;this.partnerX=0;this.partnerZ=0;this.partnerUpper=new Vector3();this.partnerLower=new Vector3();
  }
  setPartner(x,z){this.partner=Number.isFinite(x)&&Number.isFinite(z);this.partnerX=x;this.partnerZ=z;this.checkIn=0;}
  clearPartner(){if(this.partner){this.partner=false;this.checkIn=0;}}
  refreshRoots(roots){
    const surfaceFor=this.surfaceFor;
    for(const root of roots){
      const meshes = root.getChildMeshes(false).filter(mesh => mesh.getTotalVertices() > 0);
      const min = new Vector3(Infinity, Infinity, Infinity), max = min.negate();
      for (const mesh of meshes) {
        const box = mesh.getBoundingInfo().boundingBox;
        min.minimizeInPlace(box.minimumWorld); max.maximizeInPlace(box.maximumWorld);
      }
      const parts=meshes.map(mesh=>{
        const source=mesh.sourceMesh??mesh;
        const screenCoverage=source.useLODScreenCoverage;
        const levels=[{distance:screenCoverage?Infinity:0,surface:surfaceFor(source)},...source.getLODLevels().map(l=>({distance:l.distanceOrScreenCoverage,surface:surfaceFor(l.mesh)}))].sort((a,b)=>screenCoverage?b.distance-a.distance:a.distance-b.distance);
        const sphere=mesh.getBoundingInfo().boundingSphere,center=sphere.centerWorld.clone();
        return {inverse:mesh.getWorldMatrix().clone().invert(),center,cx:center._x,cy:center._y,cz:center._z,radius:sphere.radiusWorld,levels,screenCoverage,camera:mesh.getScene().activeCamera};
      });
      const minX=min._x,minY=min._y,minZ=min._z,maxX=max._x,maxY=max._y,maxZ=max._z;
      // Trees only: the crown part of the box (above the trunk, corners cut).
      const crown=root.metadata?.viewCrown===true?{minX:minX+(maxX-minX)*CROWN_INSET,maxX:maxX-(maxX-minX)*CROWN_INSET,minY:minY+(maxY-minY)*CROWN_TRUNK,maxY,minZ:minZ+(maxZ-minZ)*CROWN_INSET,maxZ:maxZ-(maxZ-minZ)*CROWN_INSET}:null;
      const old=this.byRoot.get(root),index=old?.index??this.trees.length;
      const tree={meshes,parts,min,max,minX,minY,minZ,maxX,maxY,maxZ,crown,near:root.metadata?.viewNear!==undefined,nearOnly:root.metadata?.viewNear==='only',trunk:root.metadata?.viewTrunk===true,atLens:old?.atLens??false,whole:old?.whole??false,stands:old?.stands??1,linger:old?.linger??0,out:old?.out??false,index,coverage:old?.coverage??1,target:old?.target??1};
      const need=(index+1)*4;
      if(need>this.treeBounds.length){
        let cap=Math.max(64,this.treeBounds.length);
        while(cap<need)cap*=2;
        const nextBounds=new Float64Array(cap);nextBounds.set(this.treeBounds);this.treeBounds=nextBounds;
      }
      const b=index*4;
      this.treeBounds[b]=minX;this.treeBounds[b+1]=maxX;this.treeBounds[b+2]=minZ;this.treeBounds[b+3]=maxZ;
      for(const mesh of meshes)mesh.instancedBuffers.treeCoverage=tree.trunk?trunkCoverage(tree.coverage,tree.stands):tree.coverage;
      this.byRoot.set(root,tree);
      this.trees[index]=tree;
    }
    this.checkIn=0;
  }
  // The level of detail of a part that is drawn from here.
  drawnSurface(part,camX,camY,camZ){
    const dx=camX-part.cx,dy=camY-part.cy,dz=camZ-part.cz;
    const distance=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const projectionDistance=part.screenCoverage&&part.camera.mode===1?part.camera.minZ:distance;
    const coverage=part.screenCoverage?Math.PI*(part.radius*part.camera.minZ/Math.max(projectionDistance,.001))**2/part.camera.screenArea:0;
    let surface=part.levels[0].surface;
    for (let i=1,levels=part.levels;i<levels.length;i++) {
      if (part.screenCoverage?coverage>=levels[i].distance:distance<=levels[i].distance) break;
      surface=levels[i].surface;
    }
    return surface;
  }
  // Whether a thing lies over the picture right before the lens, though she may stand in the open: some of nine sight lines spread
  // over the frame meet its real surface at once (LENS_NEAR). The empty corners of its box, and all that is beside or behind the
  // lens, count for nothing. `ahead`: her own depth; what is past her hides nothing.
  coversLens(tree,camera,lens,held,ahead){
    const camX=camera.x,camY=camera.y,camZ=camera.z,reach=Math.min(LENS_NEAR.out,ahead)+(held?LENS_NEAR.slack:0);
    if(camY<tree.minY-LENS_NEAR.far||camY>tree.maxY+LENS_NEAR.far)return false;
    // Inside a crown there are leaves on every side; it is left by half a metre before it comes back.
    const crown=tree.crown,room=held?LENS_NEAR.room:0;
    if(crown&&camX>crown.minX-room&&camX<crown.maxX+room&&camY>crown.minY-room&&camY<crown.maxY+room&&camZ>crown.minZ-room&&camZ<crown.maxZ+room)return true;
    // The eye is her own (first person): what she walks up to stays.
    if(ahead<LENS_NEAR.least)return false;
    const need=held?LENS_NEAR.keep:LENS_NEAR.hits,end=this.rayEnd;
    let hits=0;
    for(let p=0,parts=tree.parts;p<parts.length;p++){
      const part=parts[p],surface=this.drawnSurface(part,camX,camY,camZ);
      if(!surface)continue;
      Vector3.TransformCoordinatesFromFloatsToRef(camX,camY,camZ,part.inverse,this.localCamera);
      for(let i=0;i<LENS_RAYS;i++){
        lensRayEnd(lens,camera,i,reach,end);
        if(!blocksViewScalar(camX,camY,camZ,end._x,end._y,end._z,tree.minX,tree.minY,tree.minZ,tree.maxX,tree.maxY,tree.maxZ,0))continue;
        Vector3.TransformCoordinatesFromFloatsToRef(end._x,end._y,end._z,part.inverse,this.localTarget);
        if(surface.intersects(this.localCamera,this.localTarget)&&++hits>=need)return true;
      }
    }
    return false;
  }
  obstructs(tree,camera,target) {
    const camX=camera.x,camY=camera.y,camZ=camera.z,tgtX=target.x,tgtY=target.y,tgtZ=target.z;
    if (!blocksViewScalar(camX,camY,camZ,tgtX,tgtY,tgtZ,tree.minX,tree.minY,tree.minZ,tree.maxX,tree.maxY,tree.maxZ,0)) return false;
    for (let p=0,parts=tree.parts;p<parts.length;p++) {
      const part=parts[p],surface=this.drawnSurface(part,camX,camY,camZ);
      if (!surface) continue;
      Vector3.TransformCoordinatesFromFloatsToRef(camX,camY,camZ,part.inverse,this.localCamera);
      Vector3.TransformCoordinatesFromFloatsToRef(tgtX,tgtY,tgtZ,part.inverse,this.localTarget);
      if (surface.intersects(this.localCamera,this.localTarget)) return true;
    }
    return false;
  }
  checkTargets(camera,player,dimensions,lens=null) {
    this.sortTargets(camera,player,dimensions,lens);
    for(let t=0,trees=this.trees;t<trees.length;t++){const tree=trees[t];if(tree.trunk&&tree.whole&&trunkInWay(tree,camera,player))tree.whole=false;}
  }
  sortTargets(camera,player,dimensions,lens) {
    const camX=camera.x,camY=camera.y,camZ=camera.z,plX=player.x,plY=player.y,plZ=player.z;
    this.head._x=plX;this.head._y=plY+dimensions.headHeight;this.head._z=plZ;this.head._isDirty=true;
    this.chest._x=plX;this.chest._y=plY+dimensions.chestHeight;this.chest._z=plZ;this.chest._isDirty=true;
    // The partner's chest and the middle of chest and head: a seated or a standing NPC.
    const partner=this.partner,px=partner?this.partnerX:plX,pz=partner?this.partnerZ:plZ;
    if(partner){
      this.partnerLower._x=px;this.partnerLower._y=plY+dimensions.chestHeight;this.partnerLower._z=pz;this.partnerLower._isDirty=true;
      this.partnerUpper._x=px;this.partnerUpper._y=plY+(dimensions.chestHeight+dimensions.headHeight)/2;this.partnerUpper._z=pz;this.partnerUpper._isDirty=true;
    }
    // Both eye rays end at the same XZ point. A disjoint XZ bounding box
    // cannot intersect either segment, even for rotated/scaled geometry.
    // Keep exact 3D and surface/LOD tests for every overlapping box.
    const minX=Math.min(camX,plX,px),maxX=Math.max(camX,plX,px),minZ=Math.min(camZ,plZ,pz),maxZ=Math.max(camZ,plZ,pz);
    // Indexed loops + flattened Float64Array bounds avoid Vector3 getters and HeapNumbers per tree.
    const trees=this.trees,bounds=this.treeBounds,depth=lens?lensDepth(lens,plX,plY+dimensions.chestHeight,plZ)-CROWN_SHARE.nearer:0,reach=CROWN_SHARE.reach,far=LENS_NEAR.far;
    for (let t=0,b=0,len=trees.length;t<len;t++,b+=4) {
      const tree=trees[t],held=tree.target===0;
      tree.atLens=false;tree.whole=false;
      // Not in this one picture of a talk or a told scene (v03/lens-things.js): it is back at the next cut.
      if(tree.out){tree.target=0;continue;}
      // 0.4: a crown that fills a corner of the picture, though nobody stands behind it (crown-share.js).
      // Once gone it is held until its middle is as far off as she is: at that border it came and went with every step.
      const over=tree.crown;
      if(lens&&over&&camX>bounds[b]-reach&&camX<bounds[b+1]+reach&&camZ>bounds[b+2]-reach&&camZ<bounds[b+3]+reach){
        const share=crownShare(lens,(over.minX+over.maxX)/2,(over.minY+over.maxY)/2,(over.minZ+over.maxZ)/2,(over.maxX-over.minX+over.maxZ-over.minZ+over.maxY-over.minY)/6,held?depth+CROWN_SHARE.nearer:depth);
        if(share>(held?CROWN_SHARE.back:CROWN_SHARE.out)){tree.target=0;tree.whole=true;continue;}
      }
      // 0.4 (2026-12-28, user: leaves over the whole picture though she stood in the open): whatever hangs right before the lens.
      if(lens&&tree.near&&camX>bounds[b]-far&&camX<bounds[b+1]+far&&camZ>bounds[b+2]-far&&camZ<bounds[b+3]+far&&this.coversLens(tree,camera,lens,held,depth+CROWN_SHARE.nearer)){tree.target=0;tree.atLens=tree.whole=true;tree.linger=LENS_NEAR.linger;continue;}
      // Between two sprays of leaves the lens is free for a step: that is no reason to bring them back.
      if(tree.linger>0){tree.linger--;tree.target=0;tree.whole=true;continue;}
      if(tree.nearOnly){if(tree.target!==1)tree.target=1;continue;}
      if(maxX<bounds[b]||minX>bounds[b+1]||maxZ<bounds[b+2]||minZ>bounds[b+3]){if(tree.target!==1)tree.target=1;continue;}
      // A camera inside a crown sees leaves across the whole screen even
      // when its line to the player passes between them (village arrival).
      const crown=tree.crown;
      if(crown&&camX>crown.minX&&camX<crown.maxX&&camY>crown.minY&&camY<crown.maxY&&camZ>crown.minZ&&camZ<crown.maxZ){tree.target=this.crownCoverage;continue;}
      tree.target = this.obstructs(tree,camera,this.head) ||
        this.obstructs(tree,camera,this.chest) ||
        partner&&(this.obstructs(tree,camera,this.partnerUpper)||this.obstructs(tree,camera,this.partnerLower)) ? this.viewCoverage : 1;
    }
  }
  // whole: a staged scene places its own eye (0.4, stage-director.js); nothing is thinned out for the player's sake.
  update(camera, player, dt,dimensions=LEGACY_PLAYER_DIMENSIONS,whole=false,lens=null) {
    if(whole){for(const tree of this.trees){tree.target=tree.out?0:1;tree.whole=tree.atLens=false;tree.linger=0;}this.checkIn=0;stepCoverage(this.trees,1);return;}
    this.checkIn -= dt;
    if (this.checkIn <= 0) {
      this.checkIn = .1;
      this.checkTargets(camera,player,dimensions,lens);
    }
    stepCoverage(this.trees,Math.min(dt,.1)*4);
  }
}
