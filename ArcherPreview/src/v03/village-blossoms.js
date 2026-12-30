// The blossom road of the plains as it is seen from the village, over the wall and through the north gate (0.4, user 2026-12-24:
// "마을에서 보이는 대평원도 최신화 해줘 벚꽃나무 있음"). What lies beyond the gate is no picture: the village shows the plains' own trees,
// rocks and fences standing where they stand there (village-plains-outskirts.js), and so do these: the same model, the same season and
// the same light of the hour (cherry-trees.js). They come a moment after the village, not under its loading veil, and are out of
// anybody's reach: beyond the portal nobody walks, so they stop nobody and throw no shadow.
// [x, z, height of the ground, yaw, scale] in the village; tests/v04-village-blossoms.test.js holds them to cherry-layout.js.
import {createCherryRoad,petalsQuick} from './cherry-trees.js';
import {greatPlainsHeight,quickPlainsHeight} from '../great-plains-terrain.js';
import {villageToPlains} from '../village-plains-boundary.js';
import {sceneryFeatureEnabled} from './scenery-diagnostics.js';
export const VILLAGE_BLOSSOMS=Object.freeze([
 [-4.793,76.116,0.12,2.758,1.108], [5.968,76.648,0.12,0.013,1.077], [-4.323,81.453,0.12,3.979,1.014],
 [-3.802,87.903,0.12,0.274,1.065], [4.872,103.414,0.188,2.635,1.187], [-4.982,105.682,0.478,1.352,0.927],
 [-5.77,109.955,0.561,3.58,1.005], [-5.543,118.514,0.432,2.314,1.159], [-7.795,121.377,0.321,0.664,1.04],
 [-6.16,124.723,0.209,-0.638,1.105], [-9.394,127.398,0.126,-0.499,0.914], [-8.155,130.662,0.071,4.346,1.14],
 [0.541,138,0.019,-0.226,1.08], [-8.806,136.691,0.064,2.199,1.099], [0.111,141.76,0.044,1.904,1.168],
 [-10.039,142.604,0.08,2.151,1.084], [-2.122,147.729,0.05,0.525,0.907], [-3.54,154.057,-0.052,3.785,1.165],
 [-13.565,154.239,-0.108,-0.935,1.109],
].map(([x,z,y,yaw,scale],i)=>Object.freeze({id:'v04-vista-cherry-'+i,x,z,y,yaw,scale})));
export const BLOSSOMS_AFTER=3; // seconds of play in the village, or at once for who stands in its northern half
const ground=(x,z)=>{const p=villageToPlains({x,z});return (petalsQuick()?quickPlainsHeight:greatPlainsHeight)(p.x,p.z);};
export function createVillageBlossoms({world,scene,season='bloom',day,told,make=createCherryRoad}){
 let road=null,left=BLOSSOMS_AFTER,disposed=!sceneryFeatureEnabled(world,'vista'); // ?vista=0: none of the plains
 return {
  get road(){return road;},
  update(dt,z=0){
   if(disposed||road||(left-=dt)>0&&z<20)return;
   try{road=make({world,scene,places:VILLAGE_BLOSSOMS,season,day,told,ground,shadows:false});}catch(error){disposed=true;console.warn('[MoonForest 0.4] blossoms beyond the gate skipped',error);}
  },
  dispose(){disposed=true;road?.dispose();road=null;},
 };
}
