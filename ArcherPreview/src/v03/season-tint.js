// The leaves of the season the chapter is told in (chapter 2, E28 to E31: "벌써 잎이 떨어지네요" was said under summer trees, and the
// painting of the promise shows bare branches; 2026-12-24). The broad-leaved trees, the bushes and the cherries without their bloom are
// painted over by one colour of their material: no new texture, no new shader, nothing at all while no season is asked for.
export const SEASON_TINT=Object.freeze({autumn:Object.freeze([1.3,.8,.5])});
export const LEAVES=/^(tree-01-round-oak|bush_|cherry-green|v04-cherry-ghost)/;
export function createSeasonTint({every=.8}={}){
 const worn=new Map();let season=null,wait=0;   // material → {base, put}
 const near=(a,b)=>Math.abs(a.r-b[0])<1e-4&&Math.abs(a.g-b[1])<1e-4&&Math.abs(a.b-b[2])<1e-4;
 function off(){for(const [material,row] of worn)if(material.albedoColor&&near(material.albedoColor,row.put))material.albedoColor.set(...row.base);worn.clear();}
 function paint(scene,tint){
  for(const material of scene.materials){
   const color=LEAVES.test(material.name)?material.albedoColor:null;if(!color)continue;
   // Trees stream in, and the light of the hour may write their colour anew: what stands there then is the ground to paint on.
   const was=worn.get(material);if(was&&near(color,was.put))continue;
   // A material copied from one that wore the season already, or lit from a colour noted while it did (the avenue at the gate), was painted a second
   // time: red trunks, in some visits and not in others (seen while filming, 2026-12-28). Leaves are white under their texture, darker with the hour,
   // but never of the season's own proportions.
   const lit=color.r/tint[0];if(lit>.02&&Math.abs(color.g/tint[1]-lit)<.004*lit&&Math.abs(color.b/tint[2]-lit)<.004*lit){worn.set(material,{base:[lit,lit,lit],put:[color.r,color.g,color.b]});continue;}
   const base=[color.r,color.g,color.b],put=base.map((v,i)=>v*tint[i]);color.set(...put);if(material.isFrozen)material.markDirty?.(true);worn.set(material,{base,put});
  }
  for(const material of worn.keys())if(!scene.materials.includes(material))worn.delete(material);
 }
 return {
  get season(){return season;},get count(){return worn.size;},
  update(dt,scene,name){
   name=SEASON_TINT[name]?name:null;if(name!==season){off();season=name;wait=0;}
   if(!season||!scene?.materials||(wait-=dt)>0)return;wait=every;paint(scene,SEASON_TINT[season]);
  },
  dispose(){off();season=null;},
 };
}
