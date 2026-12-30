import {VillageNavigation} from './village-navigation.js';
import {caveClearance} from './witch-cave-terrain.js';
import {caveMeshClearance} from './witch-cave-collision.js';
import {ARENA_RADIUS} from './world-limits.js';
import {caveLaboratoryClearance} from './cave-laboratory-collision.js';
import {CAVE_NEW} from './v03/cave-new/switch.js';
// The old coarse geometry/terrain policies remain unchanged. Only the new
// native structure uses its exact, conservatively quantised local certificate.
const clearance=CAVE_NEW?caveClearance:(x,z)=>Math.min(caveClearance(x,z),caveMeshClearance(x,z),caveLaboratoryClearance(x,z));
export class CaveNavigation extends VillageNavigation {
  // Cave corridors are narrow: every actor keeps its exact route grid.
  sharedRouteGrids=false;
  // 0.3-only optional hook (null on 0.2): opens lake stepping-stone corridors ONLY when JumpSurfaces passes its corridor token in `over`.
  platformClearance=null;
  // 0.3-only Domain Expansion flat open arena ({ x, z, radius, onBarrier?: fn }); null outside Domain.
  domainArena=null;
  domainSource=null;
  get activeDomainArena(){return this.domainSource?.domainArena??this.domainArena??null;}
  clearanceAt(x,z,radius=0,over=null){
    const arena=this.activeDomainArena;
    if(arena)return arena.radius-Math.hypot(x-arena.x,z-arena.z);
    const base=clearance(x,z);
    return over&&this.platformClearance?Math.max(base,this.platformClearance(x,z,radius,over)):base;
  }
  free(p,radius,limit=ARENA_RADIUS,over){
    const arena=this.activeDomainArena;
    if(arena){
      const maxR=Math.max(.5,arena.radius-radius);
      return Math.hypot(p.x-arena.x,p.z-arena.z)<=maxR+1e-5;
    }
    return this.clearanceAt(p.x,p.z,radius,over)>=radius+.08&&super.free(p,radius,limit,over);
  }
  findFree(p,radius,limit=ARENA_RADIUS,occupied){
    const arena=this.activeDomainArena;
    if(arena){
      const maxR=Math.max(.5,arena.radius-radius);
      const dx=p.x-arena.x,dz=p.z-arena.z,d=Math.hypot(dx,dz);
      if(d<=maxR)return {x:p.x,z:p.z};
      const scale=maxR/(d||1);
      return {x:arena.x+dx*scale,z:arena.z+dz*scale};
    }
    return super.findFree(p,radius,limit,occupied);
  }
  segmentClear(a,b,radius=0,combat=false){
    const arena=this.activeDomainArena;
    if(arena){
      const maxR=Math.max(.5,arena.radius-radius);
      return Math.hypot(a.x-arena.x,a.z-arena.z)<=maxR+1e-5&&Math.hypot(b.x-arena.x,b.z-arena.z)<=maxR+1e-5;
    }
    if(!super.segmentClear(a,b,radius,combat))return false;
    const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.4));
    for(let i=0;i<=count;i++){const t=i/count;if(this.clearanceAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,radius)<radius+.08)return false;}
    return true;
  }
  move(from,to,radius,limit=ARENA_RADIUS,over){
    const arena=this.activeDomainArena;
    if(arena){
      const maxR=Math.max(.5,arena.radius-radius);
      const dx=to.x-arena.x,dz=to.z-arena.z,d=Math.hypot(dx,dz);
      if(d<=maxR)return {x:to.x,z:to.z};
      const scale=maxR/(d||1);
      arena.lastBlockedAt=performance.now();
      return {x:arena.x+dx*scale,z:arena.z+dz*scale};
    }
    return super.move(from,to,radius,limit,over);
  }
  obstacleContact(from,delta,radius,over){
    const arena=this.activeDomainArena;
    if(arena){
      const maxR=Math.max(.5,arena.radius-radius);
      const fx=from.x-arena.x,fz=from.z-arena.z;
      const ex=fx+delta.x,ez=fz+delta.z;
      if(Math.hypot(ex,ez)<=maxR)return null;
      const aa=delta.x*delta.x+delta.z*delta.z;
      if(aa<1e-14)return null;
      const bb=fx*delta.x+fz*delta.z,cc=fx*fx+fz*fz-maxR*maxR,disc=bb*bb-aa*cc;
      arena.lastBlockedAt=performance.now();
      if(disc<0){const fd=Math.hypot(fx,fz)||1;return {time:0,nx:-fx/fd,nz:-fz/fd,enemy:false,domainBarrier:true};}
      const t=Math.max(0,Math.min(1,(-bb+Math.sqrt(disc))/aa));
      const hx=fx+delta.x*t,hz=fz+delta.z*t,hd=Math.hypot(hx,hz)||1;
      return {time:t,nx:-hx/hd,nz:-hz/hd,enemy:false,domainBarrier:true};
    }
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
