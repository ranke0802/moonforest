import {TerrainHeightField} from './terrain.js';
import {PLAINS_SPAN,PLAINS_CLEARINGS,PLAINS_LOOKOUT,PLAINS_ROUTES,PLAINS_STREAM,plainsStreamDistance} from './great-plains-layout-base.js';
import {plainsToVillage,VILLAGE_PLAINS_BOUNDARY as boundary} from './village-plains-boundary.js';
import {villageHeight} from './village-terrain.js';
import {forestEdgeWeight,forestEdgeHeight} from './plains-forest-edge.js';
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const STREAM_CHANNEL_RADIUS=1.2,STREAM_BANK_WIDTH=3.2,STREAM_BANK_LIMIT=STREAM_CHANNEL_RADIUS+STREAM_BANK_WIDTH;
let streamMinX=Infinity,streamMaxX=-Infinity;
for(const [x] of PLAINS_STREAM){
 streamMinX=Math.min(streamMinX,x);
 streamMaxX=Math.max(streamMaxX,x);
}

// Beyond the outer bank the river weight is zero. Axis distances are lower
// bounds for the exact distance, so skip far samples before calling Math.hypot.
function boundedStreamDistance(x,z){
 if(streamMinX-x>STREAM_BANK_LIMIT||x-streamMaxX>STREAM_BANK_LIMIT)return STREAM_BANK_LIMIT;
 let best=STREAM_BANK_LIMIT;
 for(const [px,pz] of PLAINS_STREAM){
  const dx=x-px,dz=z-pz;
  if(Math.abs(dx)>best||Math.abs(dz)>best)continue;
  best=Math.min(best,Math.hypot(dx,dz));
 }
 return best;
}

// The way up the lookout hill. Until 2026-12-28 it was a dam eighteen metres wide straight along z=-20, and it lay across the
// village road: there the road leant 48 degrees to the side (user: "언덕에 걸쳐있는 길인데 경사 없애고"). Now the track leaves the road
// (PLAINS_ROUTES lookout-top) and the hill falls away from it to both sides, as far as there is room: on the side of the
// road its foot is always CLIMB.verge metres short of the road's edge, however near that is.
const CLIMB=Object.freeze({from:5,to:23.5,half:1.7,verge:.9,wide:8,round:.45});
const climbTrack=(()=>{
 const rows=[];let along=0,last=null;
 for(const [x,z] of PLAINS_ROUTES.find(r=>r.id==='lookout-top').samples){if(last)along+=Math.hypot(x-last[0],z-last[1]);last=[x,z];rows.push([x,z,along]);if(along>CLIMB.to+1)break;}
 return rows;
})();
const besideRoad=PLAINS_ROUTES.find(r=>r.id==='village-road'),besideSamples=besideRoad.samples.filter(([x,z])=>x>-76&&x<-18&&z>-38&&z<12);
function lookoutClimb(x,z){
 const reach=CLIMB.wide+CLIMB.half;
 if(x<-61-reach||x>-37+reach||z<-24-reach||z>-20+reach)return 0;
 let away=Infinity,along=0;
 for(let i=1;i<climbTrack.length;i++){
  const a=climbTrack[i-1],b=climbTrack[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
  if(d<away){away=d;along=a[2]+(b[2]-a[2])*t;}
 }
 const side=Math.max(0,away-CLIMB.half);if(side>=CLIMB.wide)return 0;
 let road=Infinity;for(const [rx,rz] of besideSamples)road=Math.min(road,Math.hypot(x-rx,z-rz));
 const room=Math.max(0,road-besideRoad.width/2-CLIMB.verge);if(room<=0)return 0;
 const fall=Math.max(side/(side+room),side/CLIMB.wide),up=(along-CLIMB.from)/(CLIMB.to-CLIMB.from);
 return PLAINS_LOOKOUT.height*ease(up)*(1-ease(fall));
}
// Between a plain slope and a fully rounded one: the rounded one is half as steep again in its middle.
function ease(t){t=Math.max(0,Math.min(1,t));return smooth(t)*CLIMB.round+t*(1-CLIMB.round);}

function sampleGreatPlainsHeight(x,z,streamDistance){
 let h=.25+.34*Math.sin(x*.059+.8*Math.sin(z*.031))*Math.cos(z*.053)+.12*Math.sin((x+z)*.14);
 for(const [cx,cz,rise,radius]of [[-61,-56,4.3,27],[8,-62,3.5,31],[-65,65,3.2,26],[39,39,2.3,26],[-35,82,1.7,26]]){const d=Math.hypot(x-cx,z-cz)/radius;if(d<1)h+=rise*(1-d*d)**2;}
 for(const [cx,cz,rise,rx,rz]of [[-71,7,1.8,23,17],[-18,49,1.9,25,19],[21,3,1.25,21,18],[41,76,1.1,24,16],[-40,-63,1.6,23,19]]){const d=((x-cx)/rx)**2+((z-cz)/rz)**2;if(d<1)h+=rise*(1-d)**2;}
 const hill=PLAINS_LOOKOUT,lookout=Math.hypot((x-hill.x)/hill.stretchX,z-hill.z);
 const shelf=hill.height*(1-smooth((lookout-hill.capRadius)/hill.cliffWidth));
 h+=Math.max(shelf,lookoutClimb(x,z));
 for(const c of PLAINS_CLEARINGS){const w=1-smooth((Math.hypot(x-c.x,z-c.z)-c.r)/4);h=h*(1-w)+c.y*w;}
 const gate=1-smooth((Math.hypot(x-boundary.plainsPortal.x,z-boundary.plainsPortal.z)-8)/13);h=h*(1-gate)+boundary.height*gate;
 const local=plainsToVillage({x,z}),village=(1-smooth((Math.abs(local.x)-38)/8))*(1-smooth((30-local.z)/8))*(1-smooth((local.z-88)/10));if(village>0)h=h*(1-village)+villageHeight(local.x,local.z)*village;
 const river=1-smooth((streamDistance(x,z)-STREAM_CHANNEL_RADIUS)/STREAM_BANK_WIDTH);h=h*(1-river)-.64*river;
 const forest=forestEdgeWeight(x,z);if(forest>0)h=h*(1-forest)+forestEdgeHeight(x,z)*forest;
 return h;
}
export const greatPlainsHeight=(x,z)=>sampleGreatPlainsHeight(x,z,plainsStreamDistance);
const plainsField=height=>({size:PLAINS_SPAN,subdivisions:216,height});
const createHeightField=height=>new TerrainHeightField(plainsField(height));
const v03Height=(x,z)=>sampleGreatPlainsHeight(x,z,boundedStreamDistance);
// The same number in a third of the time, for who asks in every picture (v03/village-blossoms.js; tests/v04-petal-ground.test.js).
export const quickPlainsHeight=v03Height;
export const createGreatPlainsTerrain=()=>createHeightField(greatPlainsHeight);
export const createGreatPlainsV03Terrain=()=>createHeightField(v03Height);
// The same terrain a row at a time (map-terrain-cache.js warmMapTerrain).
createGreatPlainsTerrain.sliced=()=>TerrainHeightField.rows(plainsField(greatPlainsHeight));
createGreatPlainsV03Terrain.sliced=()=>TerrainHeightField.rows(plainsField(v03Height));
