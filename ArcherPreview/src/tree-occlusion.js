import { MaterialPluginBase, Vector3 } from '@babylonjs/core';
import { TreeViewSurface } from './tree-view-surface.js';
import {LEGACY_PLAYER_DIMENSIONS} from './player-dimensions.js';

// Cheap candidate rejection only. Empty space inside this box cannot cause fading.
export function blocksView(camera, target, min, max, padding = .18) {
  let enter = 0, leave = 1;
  for (const axis of ['x', 'y', 'z']) {
    const origin = camera[axis], delta = target[axis] - origin;
    const low = min[axis] - padding, high = max[axis] + padding;
    if (Math.abs(delta) < 1e-8) {
      if (origin < low || origin > high) return false;
      continue;
    }
    const a = (low - origin) / delta, b = (high - origin) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  return leave > .002 && enter < .995;
}

// Screen-door transparency keeps opaque depth testing and native GPU instances.
// Unlike alpha blending it adds no transparent pass or per-tree material copies.
class TreeCoverage extends MaterialPluginBase {
  constructor(material) { super(material, 'MoonforestTreeCoverage', 400, {MOONFOREST_TREE_COVERAGE:true}, true, true);this.doNotSerialize=true; }
  getClassName(){return 'MoonforestTreeCoverage';}
  getAttributes(attributes) { attributes.push('treeCoverage'); }
  getCustomCode(type) {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
        varying float vTreeCoverage;
        #ifdef INSTANCES
        attribute float treeCoverage;
        #endif`,
      CUSTOM_VERTEX_MAIN_BEGIN: `
        vTreeCoverage = 1.0;
        #ifdef INSTANCES
        vTreeCoverage = treeCoverage;
        #endif`,
    };
    if (type === 'fragment') return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        varying float vTreeCoverage;
        float treeBayer2(vec2 p) { return 2.0 * mod(p.x + p.y, 2.0) + mod(p.y, 2.0); }`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
        if (vTreeCoverage < 0.999) {
          vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
          float threshold = (4.0 * treeBayer2(mod(p, 2.0)) + treeBayer2(floor(p / 2.0)) + 0.5) / 16.0;
          if (vTreeCoverage < threshold) discard;
        }`,
    };
    return null;
  }
}

// Props tall and wide enough to hide the player: they fade like trees and
// buildings when they stand between the camera and the player.
export const TALL_PROPS=new Set(['watchtower','well','market-stall','covered-wagon','wood-03-plank-gate']);
// 0.3 (2026-11-29, user, checklist U04): low roadside props also fade when they come
// between the camera and the hero (the firewood after a dodge covered half the screen).
// Their meshes already carry the coverage plugin; this only lists them for the check.
export const LOW_COVER_PROPS=new Set(['firewood','handcart','crate-barrel-cluster']);
export function prepareTreeOcclusion(meshes) {
  for (const mesh of meshes) {
    if (!mesh.getTotalVertices?.()) continue;
    mesh.registerInstancedBuffer('treeCoverage', 1);
    mesh.instancedBuffers.treeCoverage = 1;
    const material = mesh.material;
    if (!material || material.pluginManager?.getPlugin('MoonforestTreeCoverage')) continue;
    const frozen = material.isFrozen;
    material.unfreeze();
    new TreeCoverage(material);
    if (frozen) material.freeze();
  }
}

// Inside a crown the leaves are at the lens: keep one pixel in eight.
const CROWN_INSET=0,CROWN_TRUNK=.3,CROWN_COVERAGE=.125;
// Scenery between the camera and the player keeps this share of its pixels.
// It was .45: a crown in the way laid a dense dot screen over the whole view.
const VIEW_COVERAGE=.15;
export class TreeOcclusion {
  // crownCoverage: what is left of a crown with the camera inside it. 0.3 passes 0: a
  // screen-door eighth of the leaves still read as a green film over the view (U05).
  constructor(roots,{crownCoverage=CROWN_COVERAGE}={}) {
    this.crownCoverage=crownCoverage;
    const surfaces=new WeakMap();
    const surfaceFor=mesh=>{
      if (!mesh) return null;
      const geometry=mesh.geometry;
      if (!surfaces.has(geometry)) surfaces.set(geometry,new TreeViewSurface(mesh));
      return surfaces.get(geometry);
    };
    this.surfaceFor=surfaceFor;this.byRoot=new Map();this.trees=[];this.refreshRoots(roots);
    this.checkIn = 0;
    this.head = new Vector3(); this.chest = new Vector3();
    this.localCamera=new Vector3();this.localTarget=new Vector3();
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
        const sphere=mesh.getBoundingInfo().boundingSphere;
        return {inverse:mesh.getWorldMatrix().clone().invert(),center:sphere.centerWorld.clone(),radius:sphere.radiusWorld,levels,screenCoverage,camera:mesh.getScene().activeCamera};
      });
      // Trees only: the crown part of the box (above the trunk, corners cut).
      const crown=root.metadata?.viewCrown===true?{minX:min.x+(max.x-min.x)*CROWN_INSET,maxX:max.x-(max.x-min.x)*CROWN_INSET,minY:min.y+(max.y-min.y)*CROWN_TRUNK,maxY:max.y,minZ:min.z+(max.z-min.z)*CROWN_INSET,maxZ:max.z-(max.z-min.z)*CROWN_INSET}:null;
      const old=this.byRoot.get(root),tree={meshes,parts,min,max,crown,index:old?.index??this.trees.length,coverage:old?.coverage??1,target:old?.target??1};
      for(const mesh of meshes)mesh.instancedBuffers.treeCoverage=tree.coverage;
      this.byRoot.set(root,tree);
      this.trees[tree.index]=tree;
    }
    this.checkIn=0;
  }
  obstructs(tree,camera,target) {
    if (!blocksView(camera,target,tree.min,tree.max,0)) return false;
    for (const part of tree.parts) {
      const distance=Vector3.Distance(camera,part.center);
      const projectionDistance=part.screenCoverage&&part.camera.mode===1?part.camera.minZ:distance;
      const coverage=part.screenCoverage?Math.PI*(part.radius*part.camera.minZ/Math.max(projectionDistance,.001))**2/part.camera.screenArea:0;
      let surface=part.levels[0].surface;
      for (let i=1;i<part.levels.length;i++) {
        if (part.screenCoverage?coverage>=part.levels[i].distance:distance<=part.levels[i].distance) break;
        surface=part.levels[i].surface;
      }
      if (!surface) continue;
      Vector3.TransformCoordinatesToRef(camera,part.inverse,this.localCamera);
      Vector3.TransformCoordinatesToRef(target,part.inverse,this.localTarget);
      if (surface.intersects(this.localCamera,this.localTarget)) return true;
    }
    return false;
  }
  update(camera, player, dt,dimensions=LEGACY_PLAYER_DIMENSIONS) {
    this.checkIn -= dt;
    if (this.checkIn <= 0) {
      this.checkIn = .1;
      this.head.copyFrom(player); this.head.y += dimensions.headHeight;
      this.chest.copyFrom(player); this.chest.y += dimensions.chestHeight;
      // The partner's chest and the middle of chest and head: a seated or a standing NPC.
      const partner=this.partner,px=partner?this.partnerX:player.x,pz=partner?this.partnerZ:player.z;
      if(partner){this.partnerLower.set(px,player.y+dimensions.chestHeight,pz);this.partnerUpper.set(px,player.y+(dimensions.chestHeight+dimensions.headHeight)/2,pz);}
      // Both eye rays end at the same XZ point. A disjoint XZ bounding box
      // cannot intersect either segment, even for rotated/scaled geometry.
      // Keep exact 3D and surface/LOD tests for every overlapping box.
      const minX=Math.min(camera.x,player.x,px),maxX=Math.max(camera.x,player.x,px),minZ=Math.min(camera.z,player.z,pz),maxZ=Math.max(camera.z,player.z,pz);
      // Indexed loops: for-of made an iterator result per tree per frame (alloc-probe 2026-12-05, ~10 KB a frame).
      for (let t=0,trees=this.trees;t<trees.length;t++) {
        const tree=trees[t];
        if(maxX<tree.min.x||minX>tree.max.x||maxZ<tree.min.z||minZ>tree.max.z){tree.target=1;continue;}
        // A camera inside a crown sees leaves across the whole screen even
        // when its line to the player passes between them (village arrival).
        const crown=tree.crown;
        if(crown&&camera.x>crown.minX&&camera.x<crown.maxX&&camera.y>crown.minY&&camera.y<crown.maxY&&camera.z>crown.minZ&&camera.z<crown.maxZ){tree.target=this.crownCoverage;continue;}
        tree.target = this.obstructs(tree,camera,this.head) ||
          this.obstructs(tree,camera,this.chest) ||
          partner&&(this.obstructs(tree,camera,this.partnerUpper)||this.obstructs(tree,camera,this.partnerLower)) ? VIEW_COVERAGE : 1;
      }
    }
    const step = Math.min(dt, .1) * 4;
    for (let t=0,trees=this.trees;t<trees.length;t++) {
      const tree=trees[t];
      if (tree.coverage === tree.target) continue;
      tree.coverage += Math.sign(tree.target - tree.coverage) * Math.min(step, Math.abs(tree.target - tree.coverage));
      for (let m=0,meshes=tree.meshes;m<meshes.length;m++) meshes[m].instancedBuffers.treeCoverage = tree.coverage;
    }
  }
}
