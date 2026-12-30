// How far it is to the nearest road, stream or clearing (2026-12-30). A road is a row of some hundred samples, and the heights of the plains, the forest's edge and the places of the trees ask for tens of thousands of points on every visit, before
// there is a picture. Until then every sample was measured with Math.hypot. Here one whose distance along one axis alone is already larger is passed over: it cannot be the nearest. So the answer is the same number to the last bit
// (tests/v04-nearest-sample.test.js), 9 to 12 times sooner.
// SURE: what a rounded sum may be off; a sample that is as near as the best one is measured, not passed over.
const SURE=1+1e-12,LEAST=1e-12;
/** ways: {width, samples:[[x,z],…]} each, a road's edge lies half a width beside its samples · rounds: {x,z,r}. (x,z) => metres to the nearest edge, less than 0 inside. */
export function nearestEdge(ways,rounds=[]){
 const rows=ways.map(way=>({half:way.width*.5,at:Float64Array.from(way.samples.flatMap(([x,z])=>[x,z]))}));
 return (x,z)=>{
  let best=Infinity;
  for(let i=0;i<rounds.length;i++){const c=rounds[i];best=Math.min(best,Math.hypot(x-c.x,z-c.z)-c.r);}
  for(let k=0;k<rows.length;k++){
   const {half,at}=rows[k];let reach=(best+half)*SURE+LEAST;
   for(let i=0;i<at.length;i+=2){
    const dx=x-at[i],dz=z-at[i+1];if(dx>reach||-dx>reach||dz>reach||-dz>reach)continue;
    const d=Math.hypot(dx,dz)-half;if(d<best){best=d;reach=(best+half)*SURE+LEAST;}
   }
  }
  return best;
 };
}
