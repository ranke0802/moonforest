import {treeSectionSupport, poseSplitTree, TREE_SPLIT_SECONDS} from './fallen-tree.js';
import {supportColumns} from './structure-fragments.js';
import {Matrix, Mesh, Quaternion, TransformNode, Vector3, VertexData} from '@babylonjs/core';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {rubbleFootprint} from './rubble-footprint.js';
import {prepareMapMaterials} from '../map-shader-cache.js';

// The designated placements are static. Cut their already-decoded scenery into closed pieces
// ahead of contact, preserving the exterior paint/UVs. Only transforms change on impact.
const EPS = 1e-5;
const identity = Quaternion.Identity();
const clamp01 = value => Math.max(0, Math.min(1, value));
const minPoint = () => new Vector3(Infinity, Infinity, Infinity);
const maxPoint = () => new Vector3(-Infinity, -Infinity, -Infinity);

function split(axis, fraction, skewX = 0, skewY = 0, low = null, high = null) {
  return {axis, fraction, skewX, skewY, low, high};
}
function fracturePlan(kind, placed) {
  const panels = () => split('x', .49, 0, .08,
    split('z', .47, .11, 0, split('x', .24, 0, .14)), split('z', .54, -.13, 0, null, split('x', .76, 0, -.12)));
  switch (kind) {
    case 'fence': return split('x', .34, 0, .06, null, split('x', .69, 0, -.07));
    case 'cart': return split('x', .5, 0, .06, split('z', .45), split('z', .53));
    case 'tree': return split('y', .065, .065, 0, null,
      placed ? split('y',.32,.07,0,null,split('y',.57,-.06)) : null);
    case 'house': return split('y', .53, -.035, 0, panels(), panels());
    case 'cave-wall': return split('x', .52, 0, -.21, split('y', .46, .29, 0, null, split('x', .28, 0, .18)), split('y', .59, -.23, 0, split('x', .72, 0, -.22)));
    case 'stone': return split('x', .53, 0, .28, null, split('z', .55, -.35));
    case 'boulder': return split('x', .48, 0, -.42, split('z', .46, .29, .16), split('y', .52, -.27, 0, null, split('z', .54, -.38)));
    case 'foliage': return split('x',.48,.12,0,null,split('z',.52));
    case 'tower': return split('y',.48,.06,0,split('x',.52),split('z',.48));
    default: return split('x',.48,.16,.05,split('y',.46),split('z',.53));
  }
}

function* readSurface(instance, source, worldToLocal, limits) {
  const positions = source.getVerticesData('position'), indices = source.getIndices();
  if (!positions || !indices?.length) return [];
  const normals = source.getVerticesData('normal'), uv = source.getVerticesData('uv'), colors = source.getVerticesData('color');
  const matrix = instance.computeWorldMatrix(true).multiply(worldToLocal);
  const normalMatrix = Matrix.Transpose(matrix.clone().invert());
  const vertices = [], triangles = [], flipped = matrix.determinant() < 0;
  for (let i = 0; i < positions.length / 3; i++) {
    if ((i & 255) === 0) yield;
    const p = Vector3.TransformCoordinates(Vector3.FromArray(positions, i * 3), matrix);
    const n = normals ? Vector3.TransformNormal(Vector3.FromArray(normals, i * 3), normalMatrix).normalize() : Vector3.Up();
    limits.min.minimizeInPlace(p); limits.max.maximizeInPlace(p);
    vertices.push({p, n, u:uv?.[i*2] ?? 0, v:uv?.[i*2+1] ?? 0,
      r:colors?.[i*4] ?? 1, g:colors?.[i*4+1] ?? 1, b:colors?.[i*4+2] ?? 1});
  }
  for (let i = 0; i < indices.length; i += 3) {
    if ((i % 768) === 0) yield;
    triangles.push([vertices[indices[i]], vertices[indices[i + (flipped ? 2 : 1)]], vertices[indices[i + (flipped ? 1 : 2)]]]);
  }
  return triangles;
}

function intersection(a, b, t) {
  const u = 1 - t;
  return {p:Vector3.Lerp(a.p,b.p,t), n:Vector3.Lerp(a.n,b.n,t).normalize(), u:a.u*u+b.u*t, v:a.v*u+b.v*t,
    r:a.r*u+b.r*t, g:a.g*u+b.g*t, b:a.b*u+b.b*t};
}
function fan(polygon, out) {
  for (let i = 2; i < polygon.length; i++) out.push([polygon[0],polygon[i-1],polygon[i]]);
}
// Split the previous cut faces too, so every newly exposed face follows its own shard.
// The cut loop traverses the surface in the opposite winding on its two sides.
function* partition(triangles, plan, limits, out, roughness, path = '') {
  if (!triangles.length) return;
  if (!plan) { out.push({triangles, path}); return; }
  const {axis, fraction, skewX, skewY} = plan;
  const normal = new Vector3(skewX,skewY,0); normal[axis] = 1; normal.normalize();
  const anchor = Vector3.Center(limits.min,limits.max);
  anchor[axis] = limits.min[axis] + (limits.max[axis]-limits.min[axis])*fraction;
  const distance = Vector3.Dot(anchor,normal), low = [], high = [], edges = [];
  const u=axis==='x'?'y':'x', v=axis==='z'?'y':'z', scale=limits.max.subtract(limits.min);
  const amplitude=roughness*Math.min(scale[axis],scale[u],scale[v]);
  const signed=p=>{
    const a=(p[u]-limits.min[u])/Math.max(EPS,scale[u]), b=(p[v]-limits.min[v])/Math.max(EPS,scale[v]);
    return Vector3.Dot(p,normal)-distance+amplitude*(.65*Math.sin(11*a+5*b)+.35*Math.sin(4*a-13*b));
  };
  const centre = Vector3.Zero();
  let paint=null, bestArea=0;
  for (let i = 0; i < triangles.length; i++) {
    if ((i & 127) === 0) yield;
    const tri = triangles[i], ds = tri.map(v => signed(v.p));
    if (ds.every(d => d <= EPS)) { low.push(tri); continue; }
    if (ds.every(d => d >= -EPS)) { high.push(tri); continue; }
    const below = [], above = [], cut = [];
    for (let a = 0; a < 3; a++) {
      const b = (a+1)%3, d = ds[a], next = ds[b];
      if (d <= EPS) below.push(tri[a]);
      if (d >= -EPS) above.push(tri[a]);
      if ((d < -EPS && next > EPS) || (d > EPS && next < -EPS)) {
        const v = intersection(tri[a],tri[b],d/(d-next));
        below.push(v); above.push(v); cut.push(v);
      } else if (Math.abs(d) <= EPS) cut.push(tri[a]);
    }
    fan(below,low); fan(above,high);
    if (cut.length === 2) {
      const first = below.indexOf(cut[0]), second = below.indexOf(cut[1]);
      const edge = (first+1)%below.length === second ? [cut[1],cut[0]] : cut;
      edges.push(edge); centre.addInPlace(edge[0].p); centre.addInPlace(edge[1].p);
      // Use one continuous patch of the neighbouring texture atlas for the exposed face.
      // Interpolating UVs from unrelated islands to the centre makes a radial pinwheel.
      const [a,b,c]=tri;
      const area=Math.abs((b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u));
      if (area>bestArea) {bestArea=area;paint=tri;}
    }
  }
  if (edges.length) {
    centre.scaleInPlace(.5/edges.length);
    yield* closeCut(edges,centre,normal,paint??triangles[0],low,high);
  }
  yield* partition(low,plan.low,limits,out,roughness,path+'0');
  yield* partition(high,plan.high,limits,out,roughness,path+'1');
}

function* closeCut(edges,centre,normal,paint,low,high) {
  const across=Vector3.Cross(Math.abs(normal.y)>.9?Vector3.Right():Vector3.Up(),normal).normalize();
  const up=Vector3.Cross(normal,across);
  let left=Infinity, right=-Infinity, bottom=Infinity, top=-Infinity;
  for (const edge of edges) for (const {p} of edge) {
    const x=Vector3.Dot(p,across), y=Vector3.Dot(p,up);
    left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
  }
  const [pa,pb,pc]=paint, w=Math.max(EPS,right-left), h=Math.max(EPS,top-bottom);
  // Splintered/cleft core: a shallow irregular facet, shared by both halves until they part.
  centre.addInPlace(normal.scale(.065*Math.min(w,h)));
  const cutVertex=(p,n,shade)=>{
    const x=.035+.45*(Vector3.Dot(p,across)-left)/w, y=.035+.45*(Vector3.Dot(p,up)-bottom)/h;
    return {p,n,u:pa.u+(pb.u-pa.u)*x+(pc.u-pa.u)*y,v:pa.v+(pb.v-pa.v)*x+(pc.v-pa.v)*y,r:shade,g:shade*.97,b:shade*.93};
  };
  for (let i = 0; i < edges.length; i++) {
    if ((i & 127) === 0) yield;
    const [a,b] = edges[i], n=Vector3.Cross(b.p.subtract(a.p),centre.subtract(a.p)).normalize();
    if (Vector3.Dot(n,normal)<0) n.negateInPlace();
    const opposite=n.negate();
    low.push([cutVertex(a.p,n,.84),cutVertex(b.p,n,.84),cutVertex(centre,n,.75)]);
    high.push([cutVertex(b.p,opposite,.84),cutVertex(a.p,opposite,.84),cutVertex(centre,opposite,.75)]);
  }
}

function* pieceGeometry(triangles, pivot) {
  const positions=[], normals=[], uvs=[], colors=[], indices=[], seen=new Map();
  for (let i=0; i<triangles.length; i++) {
    if ((i & 127) === 0) yield;
    for (const v of triangles[i]) {
      let k=seen.get(v);
      if (k===undefined) {
        k=seen.size; seen.set(v,k);
        positions.push(v.p.x-pivot.x,v.p.y-pivot.y,v.p.z-pivot.z); normals.push(v.n.x,v.n.y,v.n.z);
        uvs.push(v.u,v.v); colors.push(v.r,v.g,v.b,1);
      }
      indices.push(k);
    }
  }
  return Object.assign(new VertexData(),{positions,normals,uvs,colors,indices});
}

function* piecesFromRecord(world, record, descriptor, state) {
  const plan=fracturePlan(descriptor.kind,descriptor.placed), limits={min:minPoint(),max:maxPoint()}, surfaces=[];
  if (!plan) return;
  const toLocal=state.root.computeWorldMatrix(true).clone().invert();
  const asset=record.entry??world.villagePrepared?.assets?.get(record.placement?.asset);
  for (const instance of record.meshes) {
    const base=instance.sourceMesh??instance;
    if (!base.material || base.metadata?.moonforestOutline) continue;
    const i=asset?.baseMeshes?.indexOf(base)??-1;
    const levels=asset?.tiers;
    const source=(descriptor.placed?levels?.get(2)?.meshes[i]:null)??levels?.get(1)?.meshes[i]??levels?.get(2)?.meshes[i]??base;
    const triangles=yield* readSurface(instance,source,toLocal,limits);
    if (triangles.length) surfaces.push({source,triangles});
  }
  if((descriptor.kind==='house'||descriptor.kind==='tower')&&surfaces.length){
    state.dustWidth=Math.max(limits.max.x-limits.min.x,limits.max.z-limits.min.z);
    state.dustHeight=limits.max.y-limits.min.y;
  }
  const groups=new Map();
  for (const {source,triangles} of surfaces) {
    const blocks=[];
    const roughness=descriptor.kind==='tree'?.022:descriptor.kind==='house'?.045:.12;
    yield* partition(triangles,plan,limits,blocks,roughness);
    for (const block of blocks) {
      // The three sections share a single hinge until the fallen tree is hit again.
      const section=descriptor.placed&&descriptor.kind==='tree'&&block.path.startsWith('1')?block.path:null;
      const path=section?'1':block.path;
      let group=groups.get(path);
      if (!group) {
        group={path,min:minPoint(),max:maxPoint(),surfaces:[]}; groups.set(path,group);
      }
      group.surfaces.push({source,section,triangles:block.triangles});
      for (let i=0; i<block.triangles.length; i++) {
        if ((i & 255)===0) yield;
        for (const v of block.triangles[i]) { group.min.minimizeInPlace(v.p); group.max.maximizeInPlace(v.p); }
      }
    }
  }
  const tree=descriptor.kind==='tree', height=limits.max.y-limits.min.y;
  for (const group of groups.values()) {
    const pivot=Vector3.Center(group.min,group.max);
    if (tree && group.path==='1') pivot.set(0,limits.min.y+.065*height,0);
    const node=new TransformNode('wreck-'+descriptor.id+'-'+group.path,world.scene);
    node.parent=state.root; node.position.copyFrom(pivot); node.rotationQuaternion=Quaternion.Identity();
    const piece={node,path:group.path,pivot,min:group.min.subtract(pivot),max:group.max.subtract(pivot),
      end:Vector3.Zero(),turn:Quaternion.Identity(),scale:1,arc:0,delay:0};
    state.pieces.push(piece);
    for (const {source,triangles,section} of group.surfaces) {
      const data=yield* pieceGeometry(triangles,pivot);
      const mesh=new Mesh(node.name+'-paint',world.scene);
      mesh.parent=node; mesh.material=source.material; mesh.sideOrientation=source.sideOrientation;
      mesh.receiveShadows=true; mesh.isPickable=false; mesh.hasVertexAlpha=false;
      mesh.renderingGroupId=source.renderingGroupId; mesh.layerMask=source.layerMask;
      if(section){
        mesh.metadata={treeSection:section};
        piece.sections??=new Map();
        let support=piece.sections.get(section);
        if(!support){support={min:minPoint(),max:maxPoint()};piece.sections.set(section,support);}
        yield* treeSectionSupport(support,data.positions);
      }
      state.meshes.push(mesh); data.applyToMesh(mesh);
      yield;
    }
  }
}

// A roof tile or a wall slab rests on its broad face. Choose its thinnest direction
// from the actual surface (the bounding box of an inclined roof is nearly cubic).
const supports=[
  [0,1,0],[1,0,0],[0,0,1],[0,1,1],[0,1,-1],[1,1,0],[-1,1,0],[1,0,1],[-1,0,1],
  [1,1,1],[-1,1,1],[1,1,-1],[-1,1,-1],
].map(([x,y,z])=>new Vector3(x,y,z).normalize());
function* restSlab(piece,yaw) {
  const meshes=piece.node.getChildMeshes();
  let narrowest=Infinity, up=Vector3.Up();
  for (const direction of supports) {
    let min=Infinity,max=-Infinity;
    for (const mesh of meshes) {
      const p=mesh.getVerticesData('position');
      for (let i=0;i<p.length;i+=3) {
        if (i%1536===0) yield;
        const d=p[i]*direction.x+p[i+1]*direction.y+p[i+2]*direction.z;
        min=Math.min(min,d); max=Math.max(max,d);
      }
    }
    if (max-min<narrowest) { narrowest=max-min; up=direction; }
  }
  const align=Quaternion.Identity();
  Quaternion.FromUnitVectorsToRef(up,Vector3.Up(),align);
  Quaternion.RotationAxisToRef(Vector3.Up(),yaw,piece.turn);
  piece.turn.multiplyInPlace(align);
}

function* planRubble(world, state) {
  const {descriptor:d,pieces,root}=state;
  const tree=d.kind==='tree', caveWall=d.kind==='cave-wall', building=d.kind==='house'||d.kind==='tower';
  const sin=Math.sin(d.yaw), cos=Math.cos(d.yaw);
  state.duration=building?1.55:tree?1.35:caveWall?.52:.7;
  for (let i=0; i<pieces.length; i++) {
    const p=pieces[i], sign=p.path.startsWith('0')?-1:1;
    const side=Math.sign(p.pivot.x)||sign, jitter=Math.sin(1.8+i*43.21);
    if (tree) {
      p.end.copyFrom(p.pivot);
      if (p.path==='1') {
        // The same fallen trunk must reappear after saving. The hit changes only its
        // initial sway; its final direction is local +Z (the placement's authored yaw).
        const rise=Math.max(.01,p.max.y*.86);
        const ground=world.terrain.heightAt(d.x+sin*rise,d.z+cos*rise);
        const slope=Math.atan2(ground-root.position.y,rise);
        Quaternion.RotationAxisToRef(Vector3.Right(),1.49-Math.max(-.2,Math.min(.25,slope)),p.turn);
        p.swayAxis=Vector3.Zero(); p.sway=Quaternion.Identity();
      }
      const blocker=!d.placed&&(yield* rubbleFootprint(world,d,p,root.position.y));
      if(blocker)state.blockers.push(blocker);
      continue;
    }
    const roof=(d.kind==='house'||d.kind==='tower')&&p.path[0]==='1';
    p.delay=building?(roof ? .22 : .015)+(i%4)*.027:i*.018;
    p.scale=caveWall ? .28+.045*jitter : building ? .84+.045*jitter : .74+.1*jitter;
    p.arc=caveWall?.10:building?0:Math.min(.85,.23+d.footprint[0]*.15);
    if(building){
      p.landAt=(roof ? .80 : .56)+(jitter+1)*.055;
      p.dust=i===0||i===Math.floor(pieces.length/2)||i===pieces.length-1;
    }
    if (building) yield* restSlab(p,(roof?.45:-.38)*sign+.8*jitter);
    else Quaternion.RotationYawPitchRollToRef(.24*jitter,(.65+.26*jitter)*sign,.61*jitter,p.turn);
    const rotation=Matrix.FromQuaternionToRef(p.turn,Matrix.Identity());
    const endMin=minPoint(),endMax=maxPoint(),contact=Vector3.Zero(),point=Vector3.Zero();
    for (const mesh of p.node.getChildMeshes()) {
      const positions=mesh.getVerticesData('position');
      for (let k=0; k<positions.length; k+=3) {
        if ((k%768)===0) yield;
        Vector3.FromArrayToRef(positions,k,point);
        Vector3.TransformNormalToRef(point,rotation,point); point.scaleInPlace(p.scale);
        if (point.y<endMin.y) contact.copyFrom(point);
        endMin.minimizeInPlace(point); endMax.maximizeInPlace(point);
      }
    }
    // House and wall rubble lie outside a two-metre aisle along the placement's +Z axis.
    const lateral=(building||caveWall||d.kind==='boulder')?1.08+.30*(i%3)+(side>0?-endMin.x:endMax.x):Math.abs(p.pivot.x)+d.footprint[0]*(.18+.03*(i%3));
    const x=side*lateral, z=p.pivot.z*(building?1.04:.9)+(building?.42:.18)*jitter, footX=x+contact.x, footZ=z+contact.z;
    const y=world.terrain.heightAt(d.x+cos*footX+sin*footZ,d.z-sin*footX+cos*footZ)-root.position.y;
    p.end.set(x,y-endMin.y-.035,z);
    if(d.placed||building)p.foot=new Vector3(footX,endMin.y,footZ);
    if(d.placed&&(d.kind==='house'||d.kind==='tower')){
      p.standingColumns=yield* supportColumns(p,false);
      p.fallenColumns=yield* supportColumns(p,true);
    }
    const blocker=!d.placed&&(yield* rubbleFootprint(world,d,p,root.position.y));
    if(blocker)state.blockers.push(blocker);
  }
}

function aimTree(state,direction) {
  const d=state.descriptor, top=state.pieces.find(p=>p.path==='1');
  if (!top) return;
  let dx=direction?.x??0, dz=direction?.z??1;
  const length=Math.hypot(dx,dz);
  if (length>EPS) { dx/=length; dz/=length; } else { dx=0; dz=1; }
  const sin=Math.sin(d.yaw), cos=Math.cos(d.yaw);
  top.swayAxis.set(sin*dx+cos*dz,0,-cos*dx+sin*dz);
}

export function poseRubble(state, t) {
  const tree=state.descriptor.kind==='tree';
  for (const p of state.pieces) {
    const clock=p.fallTime===undefined?t:Math.max(0,p.fallTime)/state.duration;
    const u=clamp01((clock-p.delay)/((p.landAt??1)-p.delay)), v=tree?u*u*(2-u):u*u*(3-2*u);
    const size=1+(p.scale-1)*v;
    p.node.scaling.setAll(size);
    Quaternion.SlerpToRef(identity,p.turn,v,p.node.rotationQuaternion);
    if (p.swayAxis&&u>0&&u<1) {
      Quaternion.RotationAxisToRef(p.swayAxis,.12*Math.sin(u*Math.PI*2)*(1-u),p.sway);
      p.node.rotationQuaternion.multiplyInPlace(p.sway);
    }
    Vector3.LerpToRef(p.pivot,p.end,v,p.node.position);
    if(p.landAt){
      // The panels tip, accelerate into the soil, then settle without a second bounce.
      p.node.position.y=p.pivot.y+(p.end.y-p.pivot.y)*u*u;
      const settle=clamp01((clock-p.landAt)/.08);
      p.node.position.y+=.025*Math.sin(Math.PI*settle)*(1-settle);
    }else p.node.position.y+=4*p.arc*u*(1-u);
  }
}

const impactPoint=Vector3.Zero();
export function advanceRubble(world,state,dt){
  if(dt<=0||state.time>=state.duration)return;
  if(state.splitTree){
    state.time+=dt;
    poseSplitTree(state,Math.min(1,state.time/TREE_SPLIT_SECONDS));
    if(state.time>=TREE_SPLIT_SECONDS)state.time=state.duration;
    return;
  }
  const before=state.time/state.duration;
  state.time=Math.min(state.duration,state.time+dt);
  const after=state.time/state.duration;
  for(const p of state.pieces)if(p.fallTime!==undefined){
    p.previousFall=p.fallTime;
    if(p.fallTime>=0)p.fallTime=Math.min(state.duration,p.fallTime+dt);
  }
  poseRubble(state,after);

  for(const p of state.pieces){
    const now=p.fallTime===undefined?after:p.fallTime/state.duration;
    const prev=p.fallTime===undefined?before:p.previousFall/state.duration;
    const end=p.landAt??1;
    if(state.hazard&&p.path!=='0'&&now>p.delay+.08&&prev<end)world.destruction?.fallingContact?.(state,p);
    if(!(p.dust||p.localDust)||!p.foot||prev>=end||now<end||!state.root.isEnabled()||!world.destruction?.landDust)continue;
    Vector3.TransformCoordinatesFromFloatsToRef(p.foot.x,p.end.y+p.foot.y,p.foot.z,state.root.getWorldMatrix(),impactPoint);
    const scale=state.root.absoluteScaling;
    world.destruction.landDust(impactPoint.x,world.terrain.heightAt(impactPoint.x,impactPoint.z),impactPoint.z,p.path[0]==='1'?1.4:1,
      (state.dustWidth??0)*Math.max(Math.abs(scale.x),Math.abs(scale.z)),(state.dustHeight??0)*Math.abs(scale.y));
  }
}

// Camera-local real casters share a single budget across streamed and designated
// pieces. Selection only changes after a new owner or a substantial camera move.
const shadowPools=new WeakMap();
export function registerRubbleShadows(world,root,meshes){
  if(!world.shadows)return;
  let pool=shadowPools.get(world);
  if(!pool){pool={owners:new Map(),cast:new Set(),next:new Set(),ranked:[],dirty:true,x:Infinity,z:Infinity};shadowPools.set(world,pool);}
  const owner={root,meshes,distance:0};
  pool.owners.set(root,owner);pool.dirty=true;
  root.onDisposeObservable.addOnce(()=>{
    pool.owners.delete(root);pool.dirty=true;pool.ranked.length=0;
    for(const mesh of meshes){pool.next.delete(mesh);if(pool.cast.delete(mesh))world.shadows?.removeShadowCaster(mesh,false);}
    if(!pool.owners.size)shadowPools.delete(world);
  });
}
export function refreshRubbleShadows(world){
  const pool=shadowPools.get(world),focus=world.camera?.target??world.camera?.position;
  if(!pool||!focus||!world.shadows)return;
  if(!pool.dirty&&Math.abs(focus.x-pool.x)<1&&Math.abs(focus.z-pool.z)<1)return;
  pool.dirty=false;pool.x=focus.x;pool.z=focus.z;
  const ranked=pool.ranked;ranked.length=0;
  const reach=world.touchDevice?22:32,limit=world.touchDevice?24:48;
  for(const owner of pool.owners.values()){
    const p=owner.root.getWorldMatrix().m;
    owner.distance=(p[12]-focus.x)**2+(p[14]-focus.z)**2;
    if(owner.distance<reach*reach&&owner.root.isEnabled())ranked.push(owner);
  }
  ranked.sort((a,b)=>a.distance-b.distance);
  const selected=pool.next;selected.clear();
  for(const owner of ranked){
    for(const mesh of owner.meshes)if(selected.size<limit&&mesh.isEnabled())selected.add(mesh);
    if(selected.size>=limit)break;
  }
  for(const mesh of pool.cast)if(!selected.has(mesh))world.shadows.removeShadowCaster(mesh,false);
  for(const mesh of selected)if(!pool.cast.has(mesh))world.shadows.addShadowCaster(mesh,false);
  pool.next=pool.cast;pool.next.clear();pool.cast=selected;
}
export function rubbleVisibilityChanged(world){const pool=shadowPools.get(world);if(pool)pool.dirty=true;}

export function createDestructionVisual(world) {
  const states=new Map(), collapsed=new Set();
  let disposed=false;
  function prepare(record,descriptor) {
    if (disposed||!record?.meshes?.length||!descriptor||world.mapId!==descriptor.mapId) return Promise.resolve(false);
    const exists=states.get(record);
    if (exists) return exists.promise;
    const root=new TransformNode('wreck-'+descriptor.id,world.scene);
    root.position.set(descriptor.x,world.terrain.heightAt(descriptor.x,descriptor.z),descriptor.z);
    root.rotation.y=descriptor.yaw; root.setEnabled(false);
    const state={record,descriptor,root,pieces:[],meshes:[],blockers:[],ready:false,broken:false,time:0};
    if(descriptor.placed){
      const basis=(record.facing??record.root).computeWorldMatrix(true);
      state.relativeFrame=root.computeWorldMatrix(true).multiply(basis.clone().invert());
    }
    states.set(record,state);
    const cancelled=()=>disposed||world.mapId!==descriptor.mapId||world.scene.isDisposed||record.root?.isDisposed?.();
    const job=createBossPreparation({label:'destruction',scene:world.scene,isCurrent:()=>!cancelled(),maxBlocks:48});
    state.job=job;
    state.promise=(async()=>{
      try {
        await job.run(piecesFromRecord(world,record,descriptor,state));
        if (!state.meshes.length) return false;
        await job.run(planRubble(world,state));
        await prepareMapMaterials(state.meshes,{instances:false,cancelled,preparation:job});
        if(!cancelled()&&world.scene.shadowsEnabled&&world.shadows?.getShadowMap?.()){
          // Cut geometry has a shared position/normal/UV/colour layout. Warm one
          // real non-instanced caster per material before any piece can be shown.
          const representatives=new Map();
          for(const mesh of state.meshes)if(!representatives.has(mesh.material))representatives.set(mesh.material,mesh);
          await prepareModelShaders({meshes:[...representatives.values()]},{preparation:job,shadows:world.shadows,includeInstanceVariants:false,keepPrograms:false});
        }
        if(!cancelled())await world.sceneryInk?.prepareRubble(state.meshes,{cancelled,preparation:job});
        state.ready=!cancelled();
        return state.ready;
      } catch (error) {
        if (error.name==='AbortError') return false;
        throw error;
      } finally {
        state.job=null;
        if (!state.ready) { root.dispose(); states.delete(record); }
      }
    })();
    return state.promise;
  }
  function collapse(record,descriptor,direction,instant=false) {
    const state=states.get(record);
    if (!state?.ready||state.descriptor.id!==descriptor.id||disposed) return false;
    if (!state.broken) {
      if (descriptor.kind==='tree') aimTree(state,direction);
      state.broken=true; collapsed.add(state);
      world.sceneryInk?.addRubble(state.root,state.meshes,descriptor.kind);
      registerRubbleShadows(world,state.root,state.meshes);
      if(!instant&&descriptor.kind==='tree')state.hazard=new Set();
    }
    if (instant) state.time=state.duration;
    poseRubble(state,state.time/state.duration);
    state.root.setEnabled(record.fogVisible!==false);
    return true;
  }
  // A cut is prepared once per source model. Copies reuse its painted geometry
  // and materials, but live independently from the native placement's culled root.
  function copyPrepared(reference,record,descriptor,direction,instant){
    const template=states.get(reference);
    if(!template?.ready)return null;
    const basis=(record.facing??record.root).computeWorldMatrix(true);
    const matrix=template.relativeFrame.multiply(basis);
    const root=new TransformNode('fallen-'+descriptor.id,world.scene);
    root.freezeWorldMatrix(matrix);
    const pieces=template.pieces.map(source=>{
      const node=new TransformNode(root.name+'-'+source.path,world.scene);
      node.parent=root;node.rotationQuaternion=Quaternion.Identity();
      for(const original of source.node.getChildMeshes()){
        original.clone(node.name+'-paint',node,true);
      }
      const p={...source,node,end:source.end.clone(),turn:source.turn.clone(),swayAxis:source.swayAxis?.clone(),sway:source.sway?.clone()};
      if(p.foot){
        // Match the landing to this instance's hillside rather than to the hill
        // where the first copy of this model happened to break.
        const foot=Vector3.TransformCoordinates(new Vector3(p.foot.x,p.end.y+p.foot.y,p.foot.z),matrix);
        p.end.y+=(world.terrain.heightAt(foot.x,foot.z)-.025-foot.y)/(matrix.m[5]||1);
      }else if(p.swayAxis){
        const rise=Math.max(.01,p.max.y*.86),base=Vector3.TransformCoordinates(p.pivot,matrix);
        const tip=Vector3.TransformCoordinates(p.pivot.add(new Vector3(0,0,rise)),matrix);
        const slope=Math.atan2(world.terrain.heightAt(tip.x,tip.z)-world.terrain.heightAt(base.x,base.z),Math.hypot(tip.x-base.x,tip.z-base.z)||1);
        Quaternion.RotationAxisToRef(Vector3.Right(),1.49-Math.max(-.4,Math.min(.4,slope)),p.turn);
      }
      return p;
    });
    const state={root,pieces,descriptor,time:instant?template.duration:0,duration:template.duration,dustWidth:template.dustWidth,dustHeight:template.dustHeight};
    if(descriptor.kind==='tree')aimTree(state,direction);
    const paint=root.getChildMeshes();
    world.sceneryInk?.addRubble(root,paint,descriptor.kind);
    registerRubbleShadows(world,root,paint);
    poseRubble(state,instant?1:0);
    return state;
  }
  function release(record){
    const state=states.get(record);if(!state)return;
    states.delete(record);collapsed.delete(state);state.job?.cancel();state.root.dispose();
  }
  function update(dt) {
    for (const state of collapsed) {
      const visible=state.record.fogVisible!==false;
      if (state.root.isEnabled(false)!==visible){state.root.setEnabled(visible);rubbleVisibilityChanged(world);}
      if (state.time<state.duration && dt>0) {
        advanceRubble(world,state,dt);
      }
    }
  }
  function dispose() {
    disposed=true;
    for (const state of states.values()) { state.job?.cancel(); state.root.dispose(); }
    collapsed.clear(); states.clear();
  }
  return {prepare,collapse,copyPrepared,release,update,dispose,getBlockers:record=>states.get(record)?.blockers??[]};
}
