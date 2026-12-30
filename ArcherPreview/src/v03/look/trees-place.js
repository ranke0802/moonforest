// Which shape stands where. The places are the map's own (great-plains-layout.js, village-layout.js, monster-forest-layout.js, cherry-layout.js): the foot, the girth of the trunk and the
// height stay what they are, because people walk round them; what the crown looks like is chosen here, by the place's own number, so it is the same at every visit.
// Groups are of a kind (limes by the road, oaks in the meadow, beeches and birches towards the wood), and the shape next to one is never the same one.
import {PLAINS_CLEARINGS,PLAINS_LOOKOUT,PLAINS_ROUTES,PLAINS_STREAM} from '../../great-plains-layout-base.js';
import {villageRoadDistance} from '../../village-layout-base.js';
import {FOREST_CLEARINGS,FOREST_ROUTES} from '../../monster-forest-layout.js';
import {plainsToVillage,villageToPlains,VILLAGE_PLAINS_BOUNDARY} from '../../village-plains-boundary.js';
import {BOUNDARY_NEIGHBOURS,BOUNDARY_ORDER,VISTA_CHERRIES,VISTA_NEIGHBOURS} from '../../generated/village-plains-vista.js';
const hash=(x,z,k=0)=>{const v=Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453;return v-Math.floor(v);},clamp=(v,a,b)=>v<a?a:v>b?b:v;
// The present models: height in metres at scale 1 and their trunk's radius at a man's breast.
export const OLD=Object.freeze({'tree-01-round-oak':{height:9,trunk:.60},'tree-02-slender-pine':{height:12,trunk:.36},'forest-01-sickly-oak':{height:6,trunk:.44},'forest-02-dead-tree':{height:6,trunk:.36},bush:{height:1.3,trunk:0},'forest-05-thorn-bramble':{height:1.3,trunk:0},'forest-03-fallen-log':{height:1.15,trunk:0},fern:{height:.62,trunk:0},sapling:{height:4.4,trunk:0},cherry:{height:7,trunk:.27}});
export function kindOf(place,map){
 const {asset,x,z,id=''}=place,h=(OLD[asset]?.height??0)*(place.scale??1),r=hash(Math.round(x/17),Math.round(z/17),1),own=hash(x,z,2);
 if(asset==='tree-01-round-oak'){
  if(id==='lookout-oak'||id==='v04-stream-oak')return 'oak';if(h<5.2)return own<.55?'young':'lime';
  const wood=map==='great-plains'?clamp((x-20)/60,0,1):0;
  if(r<.42-.2*wood)return own<.82?'oak':'lime';if(r<.66-.1*wood)return own<.8?'lime':'birches';if(r<.88)return own<.78?'beech':'oak';return own<.75?'birches':'beech';
 }
 if(asset==='tree-02-slender-pine')return map!=='monster-forest'&&r>.80&&own<.7?'birch':'fir';
 if(asset==='cherry')return 'cherry';
 if(asset==='forest-01-sickly-oak')return map==='monster-forest'?'sick':own<.34?'oak':own<.62?'birches':own<.82?'beech':'lime';
 if(asset==='forest-02-dead-tree')return 'dead';
 if(asset==='bush'||asset==='forest-05-thorn-bramble')return 'bush';
 if(asset==='forest-03-fallen-log')return 'log';if(asset==='fern')return 'fern';if(asset==='sapling')return own<.5?'young':'birch';
 return null;
}
// The same distance as cherry-layout.js plainsRoadGap(), asked six hundred times while a map is planted: the points of all roads in one flat list (a hundredth of the time; compared in the tests).
let ways=null;
export function plainsGap(x,z){
 if(!ways){const list=[];for(const r of PLAINS_ROUTES)for(const [a,b] of r.samples)list.push(a,b,r.width*.5);for(const c of PLAINS_CLEARINGS)list.push(c.x,c.z,c.r);ways=Float64Array.from(list);}
 let best=1e9;for(let i=0;i<ways.length;i+=3){const a=x-ways[i],b=z-ways[i+1],d=Math.sqrt(a*a+b*b)-ways[i+2];if(d<best)best=d;}
 const L=PLAINS_LOOKOUT,along=Math.max(L.rampStartX-x,x-L.rampTopX,0),across=Math.max(Math.abs(z-L.z)-L.rampHalfWidth,0),ramp=along||across?Math.sqrt(along*along+across*across):Math.abs(z-L.z)-L.rampHalfWidth;return Math.min(best,ramp);
}
export function streamGap(x,z){let best=1e9;for(let i=0;i<PLAINS_STREAM.length;i++){const p=PLAINS_STREAM[i],a=x-p[0],b=z-p[1],d=a*a+b*b;if(d<best)best=d;}return Math.sqrt(best);}
/** Metres to the edge of the nearest road (or lane) of the map; far where the map has none that we know. */
// The same distance as monster-forest-layout.js forestRoadDistance() (compared in the tests); that one builds a pair of numbers for every point of every path at each question, and a forest asks two thousand times.
let paths=null;
export function forestGap(x,z){
 if(!paths){const list=[];for(const route of FOREST_ROUTES)for(const [px,pz] of route.samples)list.push(px,pz,route.width*.5);for(const c of FOREST_CLEARINGS)list.push(c.x,c.z,c.r);paths=Float64Array.from(list);}
 let best=1e9;for(let i=0;i<paths.length;i+=3){const dx=x-paths[i],dz=z-paths[i+1],r=best+paths[i+2],q=dx*dx+dz*dz;if(r>0&&q<r*r)best=Math.sqrt(q)-paths[i+2];}
 return best;
}
export function roadGap(map,x,z){return map==='great-plains'?plainsGap(x,z):map==='village'?villageRoadDistance(x,z)-1.4:map==='monster-forest'?forestGap(x,z):99;}
// The lens stands five to six metres behind her, 1.5 to 2.5 m high: leaves begin above it. A fir away from the roads may hang lower; a small tree is one the eye passes over, by a road it is pruned.
export const CLEAR=Object.freeze({crown:3.2,cherry:3.35,fir:1.05,firByRoad:2.7,young:2.3,most:2.4});
const TINT={r:.09,g:.05,b:.08,v:.10};
/** One tree, one look: what stands on the plains and is seen from the village's gate too (and the other way round) is chosen by its place on its OWN map, among its neighbours there. Until 2026-12-30 the same tree was a birch from the
 *  village and an oak on arriving (author: "마을에서 보는 대평원이랑 대평원와서 보는 광경이랑 좀 다른 부분이 있네"). list: the trees of a map as they are going to be planted. Whoever is at home on the other map gets home: {map,x,z,id,
 *  n (its number in that map's list),turn}; neighbours that are not seen here come with it as ghosts (they have their say and are not planted), and all of them stand in the order of their own map, after what is at home here. */
export function acrossTheBorder(list,map){
 if(map!=='village'&&map!=='great-plains')return list;const out=map==='village',to=out?villageToPlains:plainsToVillage,turn=(out?-1:1)*VILLAGE_PLAINS_BOUNDARY.yaw,other=out?'great-plains':'village';let any=false;const met=new Set();
 for(const p of list){
  if(!(out?p.beyond:p.villageBoundary))continue;any=true;let {x,z}=to(p),n=p.n??0,id=p.sourcePlacementId??p.id;
  // (the cherries of the vista are written down to the millimetre only: their true places come from the plains' own list)
  if(out&&p.asset==='cherry'){let c=null,d=.05;for(const q of VISTA_CHERRIES){const e=Math.hypot(q[0]-x,q[1]-z);if(e<d){d=e;c=q;}}if(c){[x,z,n,p.scale]=c;met.add(c);}}
  if(!out){id=p.id.replace(/^village-boundary-/,'');n=BOUNDARY_ORDER[id]??0;}
  p.home={map:other,x,z,id,n,turn};
 }
 if(!any)return list;
 const ghost=(p,x,z)=>{const at=out?plainsToVillage({x,z}):villageToPlains({x,z});list.push({...p,x:at.x,z:at.z,y:0,ghost:true,home:{map:other,x,z,id:p.id,n:p.n,turn}});};
 if(out){for(const p of VISTA_NEIGHBOURS){const at=villageToPlains(p);ghost(p,at.x,at.z);}for(const c of VISTA_CHERRIES)if(!met.has(c))ghost({id:'cherry-'+c[2],asset:'cherry',scale:c[3],n:c[2]},c[0],c[1]);}
 else for(const p of BOUNDARY_NEIGHBOURS)ghost(p,p.x,p.z);
 return list.sort((a,b)=>(a.home?a.home.n:-1)-(b.home?b.home.n:-1));
}
const HERE=new Map([['great-plains',plainsToVillage],['village',villageToPlains]]);   // from the metres of a home to those of the map one stands on
/** places: [{id,asset,x,y,z,scale,yaw,room?,home?}] (room: metres free around the trunk) → rows for TreeField.setTrees(); each keeps `place`, its row in the list given. */
export function plant(places,library,map){const steps=planting(places,library,map);let r;do r=steps.next();while(!r.done);return r.value;}
// Things a crown does not grow into, besides houses, towers and walls.
const TALL=new Set(['market-stall','covered-wagon','well','waypost']),HIGH=new Set(['building','tower','wall','landmark']);
/** For every place in list: room, the metres from its stem to the next house, wall or well, by the true footprint of that thing as it stands (turned as village-collision.js turns it). records: the things of the map. */
export function makeRoom(list,records){
 const solid=[];for(const r of records){const p=r.placement;if(p&&(HIGH.has(p.kind)||TALL.has(p.asset)))solid.push([p.x,p.z,Math.cos(p.yaw??0),Math.sin(p.yaw??0),(p.footprint?.[0]??2.4)*.5,(p.footprint?.[1]??2.4)*.5]);}
 for(const p of list){let free=1e9;for(const [x,z,c,s,w,d] of solid){const lx=p.x-x,lz=p.z-z,a=Math.max(0,Math.abs(lx*c-lz*s)-w),b=Math.max(0,Math.abs(lx*s+lz*c)-d);free=Math.min(free,Math.hypot(a,b));}p.room=free;}
 return list;
}
export function* planting(places,library,map){
 const byKind=new Map();library.shapes.forEach((s,i)=>{if(!byKind.has(s.kind))byKind.set(s.kind,[]);byKind.get(s.kind).push(i);});
 const out=[],near=new Map();
 for(let index=0;index<places.length;index++){const p=places[index];if(index%16===15)yield;
  // (X, Z, on: where it is at home; K: only those of the same home are its neighbours)
  const own=p.home??null,X=own?own.x:p.x,Z=own?own.z:p.z,on=own?own.map:map,K=own?own.map+' ':'',cx=Math.round(X/14),cz=Math.round(Z/14),kind=kindOf(own?{asset:p.asset,x:X,z:Z,id:own.id,scale:p.scale}:p,on),shapes=byKind.get(kind);if(!shapes)continue;const old=OLD[p.asset],r=k=>hash(X,Z,k);
  // shapes that already stand close by are taken last
  const seen=new Map();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of near.get(K+(cx+i)+':'+(cz+j))??[]){const d=Math.hypot(q.x-X,q.z-Z);seen.set(q.shape,Math.min(seen.get(q.shape)??1e9,d));}
  let shape=shapes[0],best=-1;shapes.forEach((s,k)=>{const v=Math.min(seen.get(s)??60,60)+r(10+k)*16;if(v>best){best=v;shape=s;}});
  // close to a house the slimmest of its kind
  if((p.room??1e9)<library.shapes[shape].reach*old.height*(p.scale??1)/library.shapes[shape].height)shape=shapes.reduce((a,b)=>library.shapes[b].reach/library.shapes[b].height<library.shapes[a].reach/library.shapes[a].height?b:a);
  // where the same shape has to stand near by once more, it shows another side
  let twin=null,gap=14;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of near.get(K+(cx+i)+':'+(cz+j))??[])if(q.shape===shape){const d=Math.hypot(q.x-X,q.z-Z);if(d<gap){gap=d;twin=q;}}
  const yaw=kind==='log'?p.yaw-(own?.turn??0):twin?twin.yaw+Math.PI*(.55+.9*r(6)):r(6)*Math.PI*2;
  const s=library.shapes[shape],h=old.height*(p.scale??1),size=h/s.height*(.93+.16*r(3)),want=Math.min(old.trunk*(p.scale??1),p.collider>.1?p.collider:1e9);   // (never thicker than what stops a walker)
  const broad=p.broad??1,wide=clamp((p.room??1e9)/(s.reach*size),.40,.94+.12*r(4))*(broad===1?1:clamp(broad,.6,1.5)),by=roadGap(on,X,Z)<5,foot=!s.cn||p.soft||kind==='bush'||kind==='log'||kind==='fern'?0:kind==='fir'?(by?CLEAR.firByRoad:CLEAR.fir):h<5.4?(by?CLEAR.young:0):kind==='cherry'?CLEAR.cherry:CLEAR.crown,lift=clamp(foot-s.low*size,0,CLEAR.most),v=1+(r(5)-.5)*2*TINT.v,row={place:index,shape,kind,x:p.x,y:p.y,z:p.z,yaw:yaw+(own?.turn??0),size:kind==='log'?p.scale??1:size,wide:kind==='log'?1:wide,lift,girth:want>0?clamp(want*broad/(s.trunk*size),.7,2):kind==='log'?1:wide,phase:r(7)*6.283,dress:s.dress,bark:s.bark,veil:1,cut:0,bends:kind==='bush'||kind==='fern'||!!p.soft,last:kind==='fern'?47:p.soft?70:0,
   tint:[v*(1+(r(8)-.5)*2*TINT.r),v*(1+(r(8)-.5)*-TINT.g),v*(1+(r(9)-.5)*2*TINT.b)]};
  // ferns grow where a crown keeps the sun away: they never stand in full light
  if(kind==='fern'){row.tint[0]*=.56;row.tint[1]*=.68;row.tint[2]*=.62;}
  // a fallen trunk is damp, brown wood
  if(kind==='log'){row.tint[0]*=1.02;row.tint[1]*=.86;row.tint[2]*=.66;}
  if(!p.ghost)out.push(row);const key=K+cx+':'+cz;if(!near.has(key))near.set(key,[]);near.get(key).push({x:X,z:Z,shape,yaw});
 }
 return out;
}

/** What grows by the trees and belongs to no list of the map, because nobody has to walk round it: ferns and young stems on the shaded side of trunks and rocks where the wood begins. They bend aside.
 *  places: the trees and bushes that stand; toward: the way to the light. Never on a road, in water, in a house's yard or on another trunk. */
export function undergrowth(places,map,toward){const steps=undergrowing(places,map,toward);let r;do r=steps.next();while(!r.done);return r.value;}
export function* undergrowing(places,map,toward){
 const id=map?.mapId,out=[],trees=places.filter(p=>p.asset!=='bush'&&p.asset!=='cherry'),flat=(x,z)=>map.terrain?.heightAt?.(x,z)??0,away=Math.atan2(-toward.z,-toward.x);
 const near=new Map(),put=(x,z,r)=>{const k=Math.round(x/6)+':'+Math.round(z/6);if(!near.has(k))near.set(k,[]);near.get(k).push([x,z,r]);},free=(x,z,r)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of near.get(Math.round(x/6)+i+':'+(Math.round(z/6)+j))??[])if((q[0]-x)**2+(q[1]-z)**2<(q[2]+r)**2)return false;return true;};
 for(const r of map?.villageRenderRecords??[]){const p=r.placement;if(!p||p.kind==='ground-detail')continue;put(p.x,p.z,p.kind==='rock'?.7*(p.scale??1):p.kind==='tree'?.5*(p.scale??1):p.footprint?Math.hypot(...p.footprint)*.5+.4:.5);}
 const OPEN={'great-plains':(x,z)=>plainsGap(x,z)>.9&&streamGap(x,z)>3.6,village:(x,z)=>villageRoadDistance(x,z)>1.6&&Math.hypot(x,z)>16,'monster-forest':(x,z)=>forestGap(x,z)>.7},at={x:0,z:0};
 let step=0;for(const p of trees){if(++step%6===0)yield;if(p.ghost)continue;
  // (what grows by a tree of the other map grows where it does there: reckoned in the metres of its home, laid down in ours)
  const own=p.home??null,X=own?own.x:p.x,Z=own?own.z:p.z,on=own?own.map:id,open=OPEN[on]??(()=>true),side=away+(own?.turn??0),h=k=>hash(X,Z,40+k),wood=on==='monster-forest'?.85:on==='village'?(Math.hypot(X,Z)>44?.5:.12):clamp((X-6)/46,.10,.75);if(p.asset==='tree-02-slender-pine'?h(0)>wood*.7:h(0)>wood)continue;
  const n=1+Math.floor(h(1)*3.2),trunk=(OLD[p.asset]?.trunk??.4)*(p.scale??1),lay=(x,z,r,row)=>{const q=own?((at.x=x,at.z=z),HERE.get(own.map)(at)):at;if(!own){q.x=x;q.z=z;}if(!free(q.x,q.z,row.room??r)||!open(x,z))return;put(q.x,q.z,r);delete row.room;out.push({...row,x:q.x,z:q.z,y:(own&&p.beyond?p.y+.03:flat(q.x,q.z))+row.y,soft:true,...(own?{home:{map:own.map,x,z,id:row.id,n:0,turn:own.turn}}:{})});};
  for(let i=0;i<n;i++){
   const a=side+(h(3+i)-.5)*3.4,d=trunk+.42+h(9+i)**1.5*1.5,x=X+Math.cos(a)*d,z=Z+Math.sin(a)*d,big=.75+h(15+i)*.65;lay(x,z,.30,{id:p.id+'-fern-'+i,asset:'fern',y:-.02,scale:big,room:.26});
  }
  if(h(22)<.16*wood*1.6){const a=side+(h(23)-.5)*4.4,d=trunk+1.3+h(24)*2.4,x=X+Math.cos(a)*d,z=Z+Math.sin(a)*d;lay(x,z,.5,{id:p.id+'-sapling',asset:'sapling',y:-.03,scale:.30+h(25)*.30});}
 }
 return out;
}
const KIND={fir:1,cherry:2,bush:3,fern:3,dead:4};
/** For the ground and its shade: eight numbers a tree: x, y, z, radius of the trunk at the ground, reach of the crown, foot of the crown, its top (metres over y), kind (0 broad, 1 fir, 2 cherry, 3 bush, 4 dead). */
export function spotsOf(rows,places,library){
 const out=new Float32Array(rows.length*8);
 rows.forEach((t,i)=>{const s=library.shapes[t.shape];out.set([t.x,t.y+.03,t.z,s.trunk*t.size*t.girth*1.25,s.cn?s.reach*t.size*t.wide*.90:1.6*t.size,s.cn?s.low*t.size+t.lift:s.top*.4*t.size,s.top*t.size+t.lift,KIND[t.kind]??0],i*8);});return out;
}
