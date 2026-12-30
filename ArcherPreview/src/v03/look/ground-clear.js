// Places where grass and flowers stay low, so that nobody has to look for what matters in the meadow: the red warning of a coming blow, loot, a trap, the feet of whoever speaks (new look, L1, 2026-12-30).
// Whoever draws such a thing says scene.metadata.lookClear?.(x,z,radius,seconds,later) for as long as it is there: foresight-fx.js the coming blow, party/stage-director.js and story-driver-lift.js who lies,
// sits or kneels in a told scene, boss-encounter.js whoever has fallen (later: metres by which it stands behind the others when there are more than eight). What simply lies there is found here by its name,
// a few times a second about the hero.
// Lifetime: with the ground's part; numbers written in place, nothing new in a frame.
import {CLEARINGS} from './ground-grass.js';

// The names the game gives what lies on the ground: gold, dropped things and their shadows, what a quest looks for and its ring, a chest, a pool of poison, the old warning ring. (The red of a coming blow says it itself: foresight-fx.js.)
export const LOW_FOR=/^(gold-(?!coin)|item-drop|v03-drop-(card|piece)-(?!source)|quest-(?!marker-source)|v03-poison-pool-|boss-attack-warning)/;
const MOST=24,ROW=6;
export function createClearings({scene,map,focus}){
 // held: x, z, radius, seconds it is still asked for, how far the grass has bent down 0..1, metres it stands behind the others · numbers: what the shader reads (x, z, radius, how far)
 const held=new Float32Array(MOST*ROW),numbers=new Array(CLEARINGS*4).fill(0),near=new Float32Array(CLEARINGS),state={numbers,count:0,busy:false},list=[];let wait=0,known=-1,disposed=false,woken=false;
 const ask=(x,z,radius=1,seconds=.6,later=0)=>{
  let slot=-1,least=1e9;
  for(let i=0;i<MOST;i++){const o=i*ROW;if(held[o+4]>0&&Math.abs(held[o]-x)<.35&&Math.abs(held[o+1]-z)<.35){slot=i;break;}const life=held[o+3]+held[o+4];if(life<least){least=life;slot=i;}}
  const o=slot*ROW;if(Math.abs(held[o]-x)>=.35||Math.abs(held[o+1]-z)>=.35)held[o+4]=.001;held[o]=x;held[o+1]=z;held[o+2]=radius;held[o+3]=Math.max(held[o+3],seconds);held[o+5]=later;if(!state.busy)state.busy=woken=true;
 };
 map.lookClear=ask;if(scene.metadata)scene.metadata.lookClear=ask;else scene.metadata={lookClear:ask};
 function survey(){
  if(scene.meshes.length!==known){known=scene.meshes.length;list.length=0;for(const mesh of scene.meshes)if(LOW_FOR.test(mesh.name))list.push(mesh);}
  const at=focus?.();if(!at)return;
  for(let i=0;i<list.length;i++){const mesh=list[i];if(mesh.isDisposed()||!mesh.isVisible||!mesh.isEnabled())continue;const c=mesh.getBoundingInfo().boundingSphere;if(Math.abs(c.centerWorld.x-at.x)<26&&Math.abs(c.centerWorld.z-at.z)<26)ask(c.centerWorld.x,c.centerWorld.z,Math.min(7,Math.max(.35,c.radiusWorld*.9)),.4);}
 }
 return Object.assign(state,{
  ask,
  // now: the time of this picture alone; what has been asked for since the last time begins with that (the land may not have been asked for a few pictures: index.js).
  update(dt,now=dt){
   if(disposed)return;if((wait-=dt)<=0){wait=.15;survey();}if(woken){woken=false;dt=now;}
   const at=focus?.();let n=0,busy=false;
   for(let i=0;i<MOST;i++){
    const o=i*ROW;if(held[o+4]<=0)continue;held[o+3]-=dt;held[o+4]=held[o+3]>0?Math.min(1,held[o+4]+dt*7):held[o+4]-dt*2.2;if(held[o+4]<=0){held[o+3]=held[o+4]=0;continue;}busy=true;
    const d=at?Math.hypot(held[o]-at.x,held[o+1]-at.z)-held[o+2]+held[o+5]:0;if(d>40)continue;
    // the nearest eight, in order
    let k=n<CLEARINGS?n++:CLEARINGS;while(k>0&&near[k-1]>d){if(k<CLEARINGS){near[k]=near[k-1];const a=k*4,b=a-4;numbers[a]=numbers[b];numbers[a+1]=numbers[b+1];numbers[a+2]=numbers[b+2];numbers[a+3]=numbers[b+3];}k--;}
    if(k<CLEARINGS){near[k]=d;const a=k*4;numbers[a]=held[o];numbers[a+1]=held[o+1];numbers[a+2]=held[o+2];numbers[a+3]=held[o+4];}
   }
   state.count=n;state.busy=busy;
  },
  dispose(){if(disposed)return;disposed=true;if(map.lookClear===ask)delete map.lookClear;if(scene.metadata?.lookClear===ask)delete scene.metadata.lookClear;list.length=0;},
 });
}
