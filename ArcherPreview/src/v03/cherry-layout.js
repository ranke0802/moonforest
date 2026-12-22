// The blossom road (0.4, user 2026-12-22: "윈드몬 대평원 벚꽃나무 … 심을까?"): cherry trees on both sides of the plains'
// village road, the way Elena comes to Mondheim and the one she and Joachim mean to walk together. Pure data: where each
// tree stands (cherry-trees.js draws them) and what stops a walker (world.js navigation). No scene, no assets.
import {PLAINS_ROUTES} from '../great-plains-layout-base.js';
export const CHERRY=Object.freeze({step:5.4,near:2.1,spread:1.5,from:-106,to:-24,trunk:.3});
// Kept clear: the two wagons by the road with their horse, the driver, the lookout loop's mouth, the crossing.
const CLEAR=Object.freeze([[-78.4,-29.4,6.6],[-85.2,-32.2,3.4],[-68,-24,3.2],[-61,-20,5.4],[-104.5,-37.5,3.2]]);
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
export function cherryPlaces(taken=[]){
 const road=PLAINS_ROUTES.find(row=>row.id==='village-road'),out=[];let gone=0,serial=0;
 for(let i=1;i<road.samples.length-1;i++){
  const [x0,z0]=road.samples[i-1],[x,z]=road.samples[i],[x1,z1]=road.samples[i+1];gone+=Math.hypot(x-x0,z-z0);
  if(x<CHERRY.from||x>CHERRY.to||gone<CHERRY.step*.5)continue;gone=0;serial++;
  const side=serial%2?1:-1,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,away=road.width/2+CHERRY.near+hash(serial)*CHERRY.spread,px=x-dz/l*side*away,pz=z+dx/l*side*away;
  if(CLEAR.some(([cx,cz,r])=>Math.hypot(px-cx,pz-cz)<r)||taken.some(p=>Math.hypot(px-p.x,pz-p.z)<(p.colliderRadius??.6)+1.9))continue;
  out.push(Object.freeze({id:'v04-cherry-'+out.length,x:px,z:pz,yaw:hash(serial+90)*Math.PI*2,scale:.86+hash(serial+40)*.34}));
 }
 return Object.freeze(out);
}
export const cherryObstacles=places=>places.map(p=>({id:p.id,x:p.x,z:p.z,radius:CHERRY.trunk*p.scale,height:5,source:'v04-cherry'}));
