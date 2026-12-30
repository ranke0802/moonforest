// The blossom road (0.4, user 2026-12-22: "윈드몬 대평원 벚꽃나무 … 심을까?"): cherry trees on both sides of the plains'
// village road, the way Elena comes to Mondheim and the one she and Joachim mean to walk together. Pure data: where each
// tree stands (cherry-trees.js draws them) and what stops a walker (world.js navigation). No scene, no assets.
import {PLAINS_LOOKOUT,PLAINS_ROUTES,plainsRoadDistance} from '../great-plains-layout-base.js';
import {greatPlainsHeight} from '../great-plains-terrain.js';
export const CHERRY=Object.freeze({step:5.4,near:2.1,spread:1.5,from:-106,to:-24,trunk:.3});
// Kept clear: the two wagons by the road with their horse, the driver, the lookout loop's mouth, the crossing.
const CLEAR=Object.freeze([[-78.4,-29.4,6.6],[-85.2,-32.2,3.4],[-68,-24,3.2],[-61,-20,5.4],[-104.5,-37.5,3.2]]);
// Every road of the plains stays free, not the village road alone (user 2026-12-23: "언덕길 한가운데 나무가 박혀있음"; one stood in the
// middle of the way up the lookout hill). ROAD_ROOM: metres from a road's edge to a trunk: a horse with its rider beside the track.
export const ROAD_ROOM=1.1;
// Metres from (x,z) to the edge of the nearest road; the whole ramp up the hill is one, wider than the track drawn on it.
export function plainsRoadGap(x,z){
 const L=PLAINS_LOOKOUT,along=Math.max(L.rampStartX-x,x-L.rampTopX,0),across=Math.max(Math.abs(z-L.z)-L.rampHalfWidth,0),ramp=along||across?Math.hypot(along,across):Math.abs(z-L.z)-L.rampHalfWidth;
 return Math.min(plainsRoadDistance(x,z),ramp);
}
// A cherry stands on level ground: metres the ground rises within half a metre of the trunk, not on the flank of the hill; and beside
// its road, not on the hill's top above it: RISE, metres over the road there.
const STEEP=.3,LOOK=.5,RISE=1.2;
function steep(x,z){const y=greatPlainsHeight(x,z);let most=0;for(let i=0;i<8;i++)most=Math.max(most,Math.abs(greatPlainsHeight(x+Math.cos(i*Math.PI/4)*LOOK,z+Math.sin(i*Math.PI/4)*LOOK)-y));return most>STEEP;}
// Where a tree goes that would stand on another road or on the flank: nearer or farther from this road, along it, or over on its
// other side; of the free places the one nearest to where it was meant to be.
const OFF=[0,.5,1,1.5,2.2,3,4,5,6.2],ALONG=[0,1.4,-1.4,2.6,-2.6,4,-4,5.4,-5.4],APART=3.4;
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
// Who walks, who draws the trees and who lays the ground ask for them, three times a start: the places among one list of things are worked out once (2026-12-30). A list that was changed since is another one; one that nobody holds any more goes, and its
// places with it.
const known=new WeakMap(),sumOf=list=>{let sum=list.length;for(let i=0;i<list.length;i++)sum+=list[i].x*(i%97+1)+list[i].z*(i%89+1)+(list[i].colliderRadius??.6);return sum;};
export function cherryPlaces(taken=[]){
 const sum=sumOf(taken),kept=known.get(taken);if(kept?.sum===sum)return kept.places;
 const places=workOut(taken);known.set(taken,{sum,places});return places;
}
function workOut(taken){
 const road=PLAINS_ROUTES.find(row=>row.id==='village-road'),out=[];let gone=0,serial=0;
 const clear=p=>!CLEAR.some(([cx,cz,r])=>Math.hypot(p.x-cx,p.z-cz)<r)&&!taken.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<(q.colliderRadius??.6)+1.9),level=(p,[x,z])=>greatPlainsHeight(p.x,p.z)-greatPlainsHeight(x,z)<RISE,stands=(p,trunk,at)=>plainsRoadGap(p.x,p.z)-trunk>=ROAD_ROOM&&!steep(p.x,p.z)&&level(p,at);
 for(let i=1;i<road.samples.length-1;i++){
  const [x0,z0]=road.samples[i-1],[x,z]=road.samples[i],[x1,z1]=road.samples[i+1];gone+=Math.hypot(x-x0,z-z0);
  if(x<CHERRY.from||x>CHERRY.to||gone<CHERRY.step*.5)continue;gone=0;serial++;
  const side=serial%2?1:-1,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,away=road.width/2+CHERRY.near+hash(serial)*CHERRY.spread,scale=.86+hash(serial+40)*.34,trunk=CHERRY.trunk*scale;
  const spot=(s,off,on)=>({x:x-dz/l*s*off+dx/l*on,z:z+dx/l*s*off+dz/l*on}),at=spot(side,away,0);
  if(clear(at))out.push({at,spot,side,trunk,scale,yaw:hash(serial+90)*Math.PI*2,from:road.samples[i],moves:!stands(at,trunk,road.samples[i])});
 }
 // The ones that stay first: whoever moves keeps off them.
 for(const tree of out)if(tree.moves){
  const meant=tree.at;let least=Infinity,to=null;
  for(const s of [tree.side,-tree.side])for(const off of OFF)for(const on of ALONG){
   const p=tree.spot(s,road.width/2+CHERRY.near+off,on),d=Math.hypot(p.x-meant.x,p.z-meant.z);
   if(d<least&&clear(p)&&out.every(q=>q===tree||q.moves||Math.hypot(p.x-q.at.x,p.z-q.at.z)>=APART)&&stands(p,tree.trunk,tree.from)){least=d;to=p;}
  }
  if(to){tree.at=to;tree.moves=false;}
 }
 return Object.freeze(out.filter(tree=>!tree.moves).map(({at,yaw,scale},i)=>Object.freeze({id:'v04-cherry-'+i,x:at.x,z:at.z,yaw,scale})));
}
export const cherryObstacles=places=>places.map(p=>({id:p.id,x:p.x,z:p.z,radius:CHERRY.trunk*p.scale,height:5,source:'v04-cherry'}));
