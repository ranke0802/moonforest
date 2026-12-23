import {villageToPlains,VILLAGE_PLAINS_BOUNDARY} from '../village-plains-boundary.js';
import {villageHeight} from '../village-terrain.js';
import vistaModels from './gate-vista-assets.json' with {type:'json'};
import campModels from './forest-camp-assets.json' with {type:'json'};
import {COLLIDER_SHAPES} from '../village-layout-base.js';
import {FOREST_CAVE} from '../monster-forest-layout.js';
import {isSoftVegetation} from '../scenery-collision-policy.js';
import {CAVE_BREACH_PLACEMENT} from './data/destructibles.js';
import {PLAINS_ROUTES} from '../great-plains-layout-base.js';

// Seven cliff buttresses were planted at sea level. These four either pierce
// the bear's fighting shelf or place an invisible solid underneath its path.
// The three outlying buttresses and the independent cliff-edge guard remain.
const summitRocks = new Set(['lookout-rock-0','lookout-rock-1','lookout-rock-2','lookout-rock-5']);
const excludedVillagePlacements = new Set([
  'tree-01-round-oak-129','rail-fence-533','handcart-553', // Footprint of the inn addition.
  // All four shipped meshes of this vista copy are at least 2.57m below the outskirts terrain.
  'village-plains-outskirts-lookout-rock-5',
]);
const extensions = new WeakMap();
const immutableBases = new WeakMap();

// .moonmap revisions identify the exact editor layout. A gameplay-only overlay
// has the same base, but developer replacements and test maps keep their own.
export const settlementBase = placements => immutableBases.get(placements) ?? placements;

function structure(id,asset,x,z,yaw,kind,scale=1,extra={}) {
  return {id,asset,x,z,yaw,kind,scale,...COLLIDER_SHAPES[asset],...extra};
}

export const villageGate = [];
for (const side of [-1,1]) {
  const wing = side < 0 ? 'west' : 'east';
  villageGate.push(structure('v03-gate-'+wing+'-tower','watchtower',side*5.4,55.7,
    side*.13,'tower',.94));
  // Two slightly angled lengths turn back towards the forest and existing wall.
  for (const [index,distance,z,angle] of [[1,8.8,55.6,.15],[2,12.55,54.67,.33]]) {
    const section=structure('v03-gate-'+wing+'-stockade-'+index,'wood-01-palisade',
      side*distance,z,side*angle,'wall');
    section.length=4;
    section.footprint=[4,.64];
    villageGate.push(section);
  }
}

// The tall timber house becomes the guest wing of home-18's existing broad,
// low workshop roof. Its east-facing frontage opens onto the innkeeper's lane.
const inn = structure('v03-moonlight-inn-guest-wing','house-02-tall-home',-8.65,11.45,
  Math.PI/2,'building',1.05);

// 0.3 Montheim Village environmental storytelling: sealed mountain-pass framing at
// the closed south gate (0,-42) plus thematic blacksmith & herbalist work nooks.
export const villagePolish = Object.freeze([
  structure('v03-south-gate-barricade-w','wood-02-cross-barricade',-3.2,-40.2,.35,'wall',.95),
  structure('v03-south-gate-barricade-e','wood-02-cross-barricade',3.2,-40.2,-.35,'wall',.95),
  structure('v03-south-gate-crates','crate-barrel-cluster',-5.4,-39.8,.2,'prop',.78),
  structure('v03-south-gate-firewood','firewood',5.3,-39.9,-.15,'prop',.82),
  structure('v03-south-gate-rock-w','rock-01-mossy-boulder',-7.2,-40.3,.9,'rock',.44,{yOffset:-.18}),
  structure('v03-south-gate-rock-e','rock-01-mossy-boulder',7.2,-40.3,2.3,'rock',.42,{yOffset:-.16}),
  structure('v03-smith-firewood','firewood',10.6,3.5,.25,'prop',.82),
  structure('v03-smith-crates','crate-barrel-cluster',11.8,5.1,-.4,'prop',.75),
  structure('v03-smith-cart','handcart',13.6,3.1,1.7,'prop',.72),
  {id:'v03-herbalist-garden',asset:'garden-bed',x:-8.6,z:-3.2,yaw:.88,scale:.82,kind:'garden'},
  structure('v03-herbalist-crates','crate-barrel-cluster',-5.4,-7.4,.4,'prop',.62),
]);

// 0.3 Montheim Village -> Great Plains north-gate true 3D continuity: reuse existing
// village.json KTX2 assets (covered-wagon + rail-fence, 0 extra textures/models) at exact
// plainsToVillage coordinates matching Great Plains entrance landmarks (wagon + road fences).
export const villagePlainsVistaProps = Object.freeze([
  {id:'v03-vista-opening-wagon',asset:'covered-wagon',x:0.79,z:100.30,yaw:-3.244,scale:1,elevation:0.213,kind:'prop',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-25',asset:'rail-fence',x:5.60,z:85.72,yaw:-1.466,scale:0.85,elevation:0.120,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-26',asset:'rail-fence',x:7.05,z:91.63,yaw:-1.466,scale:0.85,elevation:0.137,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-27',asset:'rail-fence',x:6.65,z:98.32,yaw:-1.566,scale:0.85,elevation:0.117,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-9',asset:'rail-fence',x:-21.05,z:127.60,yaw:-1.666,scale:0.85,elevation:0.618,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-10',asset:'rail-fence',x:-22.37,z:134.69,yaw:-1.666,scale:0.85,elevation:0.201,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-11',asset:'rail-fence',x:-13.44,z:150.45,yaw:-1.716,scale:0.85,elevation:-0.039,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-12',asset:'rail-fence',x:-14.75,z:157.54,yaw:-1.766,scale:0.85,elevation:-0.126,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
  {id:'v03-vista-rail-13',asset:'rail-fence',x:-16.98,z:165.03,yaw:-1.816,scale:0.85,elevation:0.050,kind:'fence',decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true},
]);

// 0.3 Great Plains shallow river fords (flat stepping stones + bank markers that
// invite players to wade across and trigger the plains-river ripple shader).
export const plainsFords = Object.freeze([
  // Mid-east ford around (77.6, 14.5)
  {id:'v03-ford-mid-step-0',asset:'rock-01-mossy-boulder',x:75.8,z:13.6,yaw:.4,scale:.22,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.32},
  {id:'v03-ford-mid-step-1',asset:'rock-01-mossy-boulder',x:77.1,z:14.3,yaw:1.7,scale:.24,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.35},
  {id:'v03-ford-mid-step-2',asset:'rock-01-mossy-boulder',x:78.4,z:14.9,yaw:2.9,scale:.21,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.31},
  {id:'v03-ford-mid-step-3',asset:'rock-01-mossy-boulder',x:79.6,z:15.5,yaw:4.1,scale:.22,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.32},
  {id:'v03-ford-mid-post-w',asset:'waypost',x:73.1,z:15.0,yaw:.52,scale:.78,kind:'prop',colliderRadius:.3},
  {id:'v03-ford-mid-post-e',asset:'waypost',x:81.9,z:13.7,yaw:3.66,scale:.78,kind:'prop',colliderRadius:.3},
  // Central-east ford around (82.6, -0.9)
  {id:'v03-ford-cen-step-0',asset:'rock-01-mossy-boulder',x:80.7,z:-.4,yaw:.8,scale:.22,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.32},
  {id:'v03-ford-cen-step-1',asset:'rock-01-mossy-boulder',x:82.0,z:-.8,yaw:2.2,scale:.24,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.35},
  {id:'v03-ford-cen-step-2',asset:'rock-01-mossy-boulder',x:83.4,z:-1.1,yaw:3.5,scale:.21,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.31},
  {id:'v03-ford-cen-step-3',asset:'rock-01-mossy-boulder',x:84.7,z:-1.5,yaw:5.0,scale:.22,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.32},
  {id:'v03-ford-cen-post-w',asset:'waypost',x:78.4,z:-2.6,yaw:-.26,scale:.78,kind:'prop',colliderRadius:.3},
  {id:'v03-ford-cen-post-e',asset:'waypost',x:86.9,z:.8,yaw:2.88,scale:.78,kind:'prop',colliderRadius:.3},
]);

// 0.3 Great Plains weathered stone watch-ruin landmark in the quiet SE pocket.
export const plainsRuins = Object.freeze([
  {id:'v03-se-ruin-pillar-0',asset:'rock-02-jagged-outcrop',x:10.6,z:-77.6,yaw:.45,scale:.68,kind:'rock',colliderRadius:1.5,yOffset:-.25},
  {id:'v03-se-ruin-pillar-1',asset:'rock-02-jagged-outcrop',x:15.6,z:-78.8,yaw:1.9,scale:.74,kind:'rock',colliderRadius:1.6,yOffset:-.28},
  {id:'v03-se-ruin-pillar-2',asset:'rock-02-jagged-outcrop',x:18.8,z:-75.4,yaw:2.75,scale:.58,kind:'rock',colliderRadius:1.3,yOffset:-.22},
  {id:'v03-se-ruin-altar',asset:'rock-01-mossy-boulder',x:13.8,z:-75.6,yaw:.8,scale:.48,kind:'rock',colliderRadius:.95,yOffset:-.26},
  {id:'v03-se-ruin-block-0',asset:'rock-01-mossy-boulder',x:10.8,z:-73.8,yaw:2.1,scale:.34,kind:'rock',colliderRadius:.68,yOffset:-.18},
  {id:'v03-se-ruin-waypost',asset:'waypost',x:9.2,z:-72.0,yaw:-.65,scale:.92,kind:'prop',colliderRadius:.35},
  {id:'v03-se-ruin-log',asset:'forest-03-fallen-log',x:14.0,z:-79.8,yaw:.25,scale:.78,kind:'prop',colliderRadius:1.2},
  {id:'v03-se-ruin-crates',asset:'crate-barrel-cluster',x:16.4,z:-76.2,yaw:1.1,scale:.68,kind:'prop',colliderRadius:.75},
  {id:'v03-se-ruin-bush-0',asset:'bush',x:12.1,z:-78.4,yaw:.9,scale:.78,kind:'shrub',colliderRadius:.35},
  {id:'v03-se-ruin-bramble-0',asset:'forest-05-thorn-bramble',x:18.0,z:-77.6,yaw:2.2,scale:.82,kind:'shrub',colliderRadius:.4},
]);

// Approved village prop LOD graphs reused for the 0.3 Monster Forest goblin camp
// without adding any new model or texture files.
export const forestCampAssets = Object.freeze({...campModels});

// 0.3 Monster Forest Goblin Camp around central clearing (0,0) and eastern outpost
// perimeter, keeping all four forest trails, clearings and goblin spawns unobstructed.
export const forestGoblinCamp = Object.freeze([
  // NW camp barricades & stolen supplies
  structure('v03-goblin-barricade-nw1','wood-02-cross-barricade',-6.2,6.4,.65,'prop',.95),
  structure('v03-goblin-barricade-nw2','wood-02-cross-barricade',-8.3,4.5,1.05,'prop',.9),
  structure('v03-goblin-crates-nw','crate-barrel-cluster',-5.4,8.2,.4,'prop',.85),
  structure('v03-goblin-firewood-nw','firewood',-7.6,6.8,-.35,'prop',.85),
  // NE plundered handcart & crate stash
  structure('v03-goblin-handcart-ne','handcart',6.8,6.2,-2.1,'prop',.88),
  structure('v03-goblin-crates-ne','crate-barrel-cluster',8.4,4.2,1.2,'prop',.82),
  structure('v03-goblin-barricade-ne','wood-02-cross-barricade',5.4,8.4,-.55,'prop',.92),
  // SE campfire hearth ring, fuel pile & log benches
  {id:'v03-goblin-hearth-wood',asset:'firewood',x:5.8,z:-5.6,yaw:.78,scale:.72,kind:'prop',colliderRadius:.8},
  {id:'v03-goblin-hearth-stone-0',asset:'rock-01-mossy-boulder',x:4.9,z:-5.2,yaw:.2,scale:.22,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.24},
  {id:'v03-goblin-hearth-stone-1',asset:'rock-01-mossy-boulder',x:6.7,z:-5.1,yaw:1.5,scale:.21,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.24},
  {id:'v03-goblin-hearth-stone-2',asset:'rock-01-mossy-boulder',x:6.5,z:-6.5,yaw:2.8,scale:.23,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.25},
  {id:'v03-goblin-hearth-stone-3',asset:'rock-01-mossy-boulder',x:5.0,z:-6.4,yaw:4.1,scale:.21,kind:'rock',decorative:true,colliderRadius:0,yOffset:-.23},
  {id:'v03-goblin-bench-se1',asset:'forest-03-fallen-log',x:3.4,z:-7.6,yaw:.55,scale:.72,kind:'prop',colliderRadius:1.0},
  {id:'v03-goblin-bench-se2',asset:'forest-03-fallen-log',x:8.1,z:-3.8,yaw:2.1,scale:.7,kind:'prop',colliderRadius:1.0},
  structure('v03-goblin-crates-se','crate-barrel-cluster',7.8,-7.1,.9,'prop',.76),
  // SW flank barricade
  structure('v03-goblin-barricade-sw','wood-02-cross-barricade',-7.4,-3.2,2.25,'prop',.92),
  structure('v03-goblin-firewood-sw','firewood',-7.2,-5.4,.5,'prop',.8),
  // Eastern outpost rim on NW side of (29,12) clearing (off all trails)
  structure('v03-goblin-east-barricade','wood-02-cross-barricade',25.2,18.4,.55,'prop',.92),
  structure('v03-goblin-east-crates','crate-barrel-cluster',23.0,16.5,.4,'prop',.8),
  structure('v03-goblin-east-firewood','firewood',27.4,19.2,1.1,'prop',.78),
]);

// 0.3 Monster Forest -> Witch Cave threshold continuity: reuse approved cave columns, eroded walls,
// votive sanctuary lanterns, and bioluminescent fungi clusters to preview the moonlit underground
// cathedral right at FOREST_CAVE (28,-43) while keeping the approach trail & clearing unobstructed.
export const forestCaveApproach = Object.freeze([
  // Ruined moonlit cathedral twin columns flanking the cave threshold
  {id:'v03-forest-cave-col-w',asset:'cave-03-great-column',x:20.6,z:-39.2,yaw:.55,scale:.48,kind:'rock',colliderRadius:1.4,yOffset:-.35},
  {id:'v03-forest-cave-col-e',asset:'cave-03-great-column',x:34.8,z:-38.8,yaw:-.75,scale:.46,kind:'rock',colliderRadius:1.4,yOffset:-.35},
  // Cave-interior stone wall shoulders bridging the cave mouth with forest rock outcrops
  {id:'v03-forest-cave-wall-w',asset:'cave-01-eroded-wall',x:21.5,z:-43.2,yaw:.58,scale:.82,kind:'rock',colliderRadius:1.6,yOffset:-.25},
  {id:'v03-forest-cave-wall-e',asset:'cave-01-eroded-wall',x:34.5,z:-43.0,yaw:-.52,scale:.82,kind:'rock',colliderRadius:1.6,yOffset:-.25},
  // Four votive sanctuary lanterns lining the approach from clearing (27,-34) to cave mouth (28,-43)
  {id:'v03-forest-cave-lantern-w1',asset:'cave-13-votive-lantern',x:24.2,z:-39.6,yaw:.28,scale:.95,kind:'prop',colliderRadius:.3},
  {id:'v03-forest-cave-lantern-e1',asset:'cave-13-votive-lantern',x:31.8,z:-39.6,yaw:-.28,scale:.95,kind:'prop',colliderRadius:.3},
  {id:'v03-forest-cave-lantern-w2',asset:'cave-13-votive-lantern',x:22.4,z:-35.4,yaw:.42,scale:.92,kind:'prop',colliderRadius:.3},
  {id:'v03-forest-cave-lantern-e2',asset:'cave-13-votive-lantern',x:33.2,z:-35.0,yaw:-.42,scale:.92,kind:'prop',colliderRadius:.3},
  // Bioluminescent cave fungi clusters framing the columns, lanterns, and cave mouth shoulders (zero collision)
  {id:'v03-forest-cave-fungi-0',asset:'forest-04-poison-fungi',x:23.8,z:-40.8,yaw:.4,scale:1.15,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-1',asset:'forest-04-poison-fungi',x:32.2,z:-40.8,yaw:2.1,scale:1.18,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-2',asset:'forest-04-poison-fungi',x:21.4,z:-37.6,yaw:1.3,scale:1.25,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-3',asset:'forest-04-poison-fungi',x:34.0,z:-37.4,yaw:3.7,scale:1.22,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-4',asset:'forest-04-poison-fungi',x:24.6,z:-38.2,yaw:4.8,scale:.95,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-5',asset:'forest-04-poison-fungi',x:31.2,z:-38.0,yaw:.9,scale:.98,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-6',asset:'forest-04-poison-fungi',x:20.8,z:-34.8,yaw:2.8,scale:1.10,kind:'garden',colliderRadius:0},
  {id:'v03-forest-cave-fungi-7',asset:'forest-04-poison-fungi',x:34.2,z:-34.4,yaw:5.2,scale:1.12,kind:'garden',colliderRadius:0},
]);

const FOREST_OUTER_TREE_MAX_R = 70;
function clampForestOuterTree(p) {
  let next = p.id === 'forest-rock-01-mossy-boulder-71' ? {...p, scale: .38} : p;
  if (next.kind === 'tree') {
    const r = Math.hypot(next.x, next.z);
    if (r > FOREST_OUTER_TREE_MAX_R) {
      const k = 69.5 / r;
      next = {...next, x: next.x * k, z: next.z * k};
    }
  }
  return next;
}

// The trees of the forest's edge come from the forest map's own scatter: a few stood at the very edge of the road, one in the side
// track to the resting place. They step back until a horse with its rider passes beside the track (user 2026-12-23).
export const TREE_ROAD_ROOM=.9;
function roadEdge(x,z){let best=null,least=Infinity;for(const route of PLAINS_ROUTES)for(const [px,pz] of route.samples){const d=Math.hypot(x-px,z-pz)-route.width/2;if(d<least){least=d;best=[px,pz];}}return {gap:least,x:best[0],z:best[1]};}
function besideRoad(p){
  if(p.kind!=='tree'||p.decorative||!p.colliderRadius)return p;
  let {x,z}=p,edge=roadEdge(x,z);if(edge.gap-p.colliderRadius>=TREE_ROAD_ROOM)return p;
  for(let i=0;i<8&&edge.gap-p.colliderRadius<TREE_ROAD_ROOM;i++){const dx=x-edge.x,dz=z-edge.z,d=Math.hypot(dx,dz)||1,step=TREE_ROAD_ROOM+.01-(edge.gap-p.colliderRadius);x+=dx/d*step;z+=dz/d*step;edge=roadEdge(x,z);}
  return {...p,x,z};
}

// 0.3 monster-forest obstacle builder that honors goblin camp box footprints and
// clamped outer trees while leaving monster-forest-layout.js untouched for 0.2.
export function forestSettlementObstacles(placements) {
  const obstacles = [];
  for (const p of placements) {
    if (p.decorative || p.kind === 'garden' || isSoftVegetation(p)) continue;
    const scale = p.scale ?? 1;
    if (p.colliderFootprint) {
      const cos = Math.cos(p.yaw ?? 0), sin = Math.sin(p.yaw ?? 0), offset = p.colliderOffset ?? [0, 0];
      const parts = p.colliderParts ?? [{x: offset[0], z: offset[1], footprint: p.colliderFootprint}];
      for (const [i, part] of parts.entries()) {
        const [w, d] = part.footprint.map(n => n * scale);
        obstacles.push({
          id: parts.length > 1 ? `${p.id}-${i}` : p.id,
          x: p.x + (part.x * cos + part.z * sin) * scale,
          z: p.z + (-part.x * sin + part.z * cos) * scale,
          shape: 'box',
          halfWidth: w * .5,
          halfDepth: d * .5,
          yaw: (p.yaw ?? 0) + (part.yaw ?? 0),
          radius: Math.hypot(w, d) * .5,
          height: (part.height ?? p.colliderHeight ?? 1.4) * scale,
        });
      }
      continue;
    }
    if (p.colliderRadius) {
      obstacles.push({id: p.id, x: p.x, z: p.z, radius: p.colliderRadius, height: p.kind === 'tree' ? 6 : p.kind === 'rock' ? 2.2 : 1.2});
    }
  }
  for (const [dx, dz, w, d] of [[-3, 0, 2.3, 5.5], [3, 0, 2.3, 5.5], [0, -2.7, 6, .5]]) {
    obstacles.push({id: 'cave-rock-' + dx + ':' + dz, x: FOREST_CAVE.x + dx, z: FOREST_CAVE.z + dz, shape: 'box', halfWidth: w / 2, halfDepth: d / 2, yaw: 0, radius: Math.hypot(w, d) / 2, height: 5.5});
  }
  return obstacles;
}

// The plains only ever instantiates the existing far meshes. Identical URLs
// at all three demand tiers are coalesced by hasVillageGeometry().
export const plainsGateAssets=Object.fromEntries(Object.entries(vistaModels).map(([id,{far,...shape}])=>{
  const lods=[0,1,2].map(level=>({...far,level}));
  return [id,{...shape,category:'background',geometryLod:true,lods,mobileNear:lods[0]}];
}));
const farGate = villageGate.map(p=>{
  const {x,z}=villageToPlains(p);
  const half=(p.length??0)/2,dx=Math.cos(p.yaw)*half,dz=-Math.sin(p.yaw)*half;
  const elevation=Math.min(villageHeight(p.x,p.z),villageHeight(p.x+dx,p.z+dz),villageHeight(p.x-dx,p.z-dz));
  return {...p,id:'vista-'+p.id,x,z,yaw:p.yaw+VILLAGE_PLAINS_BOUNDARY.yaw,elevation,
    decorative:true,background:true,colliderFootprint:undefined,colliderRadius:0};
});

export function settlementPlacements(mapId,base) {
  if(mapId!=='village'&&mapId!=='great-plains'&&mapId!=='witch-cave'&&mapId!=='monster-forest')return base;
  const cached=extensions.get(base);
  if(cached)return cached.mapId===mapId?cached.placements:base;
  let placements;
  if(mapId==='witch-cave'){
    if(!base.some(p=>p.asset===CAVE_BREACH_PLACEMENT.asset))return base;
    placements=[...base,CAVE_BREACH_PLACEMENT];
  }else if(mapId==='monster-forest'){
    placements=[...base.map(clampForestOuterTree),...forestGoblinCamp,...forestCaveApproach];
  }else if(mapId==='village'){
    placements=[...base.filter(p=>!excludedVillagePlacements.has(p.id)),inn,...villageGate,...villagePolish,...villagePlainsVistaProps];
  }else{
    placements=[...base.filter(p=>!summitRocks.has(p.id)).map(besideRoad),...farGate,...plainsFords,...plainsRuins];
  }
  extensions.set(base,{mapId,placements});
  immutableBases.set(placements,base);
  return placements;
}
