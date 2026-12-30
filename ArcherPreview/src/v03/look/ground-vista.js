// The land beyond the village's gate (new look, L1, 2026-12-30): the plains as far as one sees them from there, in the village's own metres. The village's own map of roads and feet ends at eighty metres; where the vista begins
// (village-plains-vista.js) this one goes on, so that the same meadow stands on both sides of the line and nobody walks up to a painted field. A map of its own like the others (ground-site.js siteRows), its middle not at 0,0.
import {PLAINS_CLEARINGS,PLAINS_ROUTES,PLAINS_STREAM} from '../../great-plains-layout-base.js';
import {plainsToVillage} from '../../village-plains-boundary.js';
import {villageHeight} from '../../village-terrain.js';
import {vistaNetHeight} from '../village-plains-vista.js';

/** its middle and half its width, metres of the village; from which z on something grows (before that it is the village's meadow) */
export const VISTA=Object.freeze({x:0,z:111,half:64,begins:80});
const here=([x,z])=>{const p=plainsToVillage({x,z});return [p.x-VISTA.x,p.z-VISTA.z];};
export function vistaField(){
 return {half:VISTA.half,routes:PLAINS_ROUTES.map(r=>({width:r.width,samples:r.samples.map(here),cart:r.width>=3.4?1:0})),clearings:PLAINS_CLEARINGS.map(c=>{const [x,z]=here([c.x,c.z]);return {...c,x,z};}),stream:PLAINS_STREAM.map(here),streamHalf:2.1,growth:1,fine:512,floor:(x,z)=>z+VISTA.z<VISTA.begins};
}
/** What stands out there (settlement-scenery.js: villagePlainsThings), measured from the middle of this map. */
export const vistaStands=placements=>placements.filter(p=>p.villagePlainsOutskirts&&p.kind!=='ground-detail'&&Math.abs(p.x-VISTA.x)<VISTA.half+6&&Math.abs(p.z-VISTA.z)<VISTA.half+6).map(p=>({...p,x:p.x-VISTA.x,z:p.z-VISTA.z}));
/** Its heights, a metre apart: the very net that is drawn, the village's own ground before it. In pieces of a few rows, as everything that is worked out while one walks. */
export function* vistaTerrain(height=vistaNetHeight){
 const size=VISTA.half*2,n=size+1,heights=new Float32Array(n*n);
 for(let r=0;r<n;r++){const z=VISTA.z+VISTA.half-r;for(let c=0;c<n;c++){const x=VISTA.x-VISTA.half+c;let h=z<79?villageHeight(x,z):height(Math.max(-63.99,Math.min(63.98,x)),Math.min(142.98,z));if(!Number.isFinite(h))h=villageHeight(x,78);heights[r*n+c]=h;}if((r&3)===3)yield;}
 const at=(c,r)=>heights[Math.max(0,Math.min(n-1,r))*n+Math.max(0,Math.min(n-1,c))];
 return {size,subdivisions:size,heights,heightAt(x,z){const u=x+VISTA.half,v=VISTA.half-z,c=Math.floor(u),r=Math.floor(v),a=u-c,b=v-r;return (at(c,r)*(1-a)+at(c+1,r)*a)*(1-b)+(at(c,r+1)*(1-a)+at(c+1,r+1)*a)*b;}};
}
