import {VillageNavigation} from './village-navigation.js';
import {caveClearance} from './witch-cave-terrain.js';
import {caveMeshClearance} from './witch-cave-collision.js';
import {ARENA_RADIUS} from './world-limits.js';
import {caveLaboratoryClearance} from './cave-laboratory-collision.js';
// The old coarse geometry/terrain policies remain unchanged. Only the new
// native structure uses its exact, conservatively quantised local certificate.
const clearance=(x,z)=>Math.min(caveClearance(x,z),caveMeshClearance(x,z),caveLaboratoryClearance(x,z));
export class CaveNavigation extends VillageNavigation {
  // Cave corridors are narrow: every actor keeps its exact route grid.
  sharedRouteGrids=false;
  // 0.3-only optional hook (null on 0.2): opens lake stepping-stone corridors ONLY when JumpSurfaces passes its corridor token in `over`.
  platformClearance=null;
  clearanceAt(x,z,radius=0,over=null){
    const base=clearance(x,z);
    return over&&this.platformClearance?Math.max(base,this.platformClearance(x,z,radius,over)):base;
  }
  free(p,radius,limit=ARENA_RADIUS,over){return this.clearanceAt(p.x,p.z,radius,over)>=radius+.08&&super.free(p,radius,limit,over);}
  segmentClear(a,b,radius=0,combat=false){
    if(!super.segmentClear(a,b,radius,combat))return false;
    const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.4));
    for(let i=0;i<=count;i++){const t=i/count;if(this.clearanceAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,radius)<radius+.08)return false;}
    return true;
  }
  obstacleContact(from,delta,radius,over){
    let hit=super.obstacleContact(from,delta,radius,over);
    const count=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.2)),end=hit?.time??1;
    for(let i=1;i<=count;i++){
      const time=Math.min(end,i/count),x=from.x+delta.x*time,z=from.z+delta.z*time;
      if(this.clearanceAt(x,z,radius,over)<radius+.08){
        let low=Math.max(0,(i-1)/count),high=time;
        for(let j=0;j<12;j++){const mid=(low+high)/2;if(this.clearanceAt(from.x+delta.x*mid,from.z+delta.z*mid,radius,over)>=radius+.08)low=mid;else high=mid;}
        const px=from.x+delta.x*low,pz=from.z+delta.z*low;
        const nx=this.clearanceAt(px+.05,pz,radius,over)-this.clearanceAt(px-.05,pz,radius,over),nz=this.clearanceAt(px,pz+.05,radius,over)-this.clearanceAt(px,pz-.05,radius,over),d=Math.hypot(nx,nz)||1;
        return {time:low,nx:nx/d,nz:nz/d,enemy:false};
      }
      if(time===end)break;
    }
    return hit;
  }
}
