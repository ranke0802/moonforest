// People who come together around the hero for a told scene (0.4, user 2026-12-22: the village meets Rika as she comes
// home). A 'scene' step may carry `gather`: [{id, x, z, near, pace}]. While that step waits, those residents stand at
// (x,z) instead of their own place, looking up the road; as the scene opens they come up to her (near: metres, pace:
// metres a second) and face her; when it closes they walk home by the roads and stroll there as before.
//
// Owns nothing: it moves members of the story's cast (story.js) and leans the camera in while the scene is told.
const LEAN=Object.freeze({radius:9.6,beta:1.12,rate:1.6,back:2.4});
export function createGather({api,cast,log}){
 const lean={on:false,radius:null,beta:null,left:0};let rows=null,step=null;
 const post=(npc,now=log.step())=>now?.gather?.find(row=>row.id===npc.id)??null;
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 function send(member,x,z,{yaw,speed,via=null}){
  if(typeof member.visual.walkTo==='function')member.visual.walkTo(x,z,{yaw,heightAt:ground,speed,via});
  else member.visual.place(x,ground(x,z),z,yaw);
 }
 return {
  // Where a resident stands while the step waits: his post (no strolling), or his own place.
  place(npc){const row=post(npc);return row?{...npc,x:row.x,z:row.z,yaw:row.yaw??0,roam:false}:npc;},
  begin(now){
   if(!now?.gather)return;const hero=api.getPlayer?.()?.position;if(!hero)return;step=now;rows=[];
   for(const row of now.gather){
    const member=cast.find(one=>one.npc.id===row.id);if(!member)continue;
    member.visual.roam?.(null);
    const from=member.visual.position??member,dx=from.x-hero.x,dz=from.z-hero.z,d=Math.hypot(dx,dz)||1,near=Math.min(d,row.near??1.6);
    const x=hero.x+dx/d*near,z=hero.z+dz/d*near;rows.push(member);
    if(d-near>.25)send(member,x,z,{yaw:Math.atan2(hero.x-x,hero.z-z),speed:row.pace??1.6});
   }
   const camera=api.world?.camera;if(camera&&Number.isFinite(camera.radius)&&rows.length){lean.on=true;lean.radius=camera.radius;lean.beta=camera.beta;lean.left=0;}
  },
  end(){
   if(!rows)return;const was=step;
   for(const member of rows){
    if(!cast.includes(member))continue;const {npc}=member,from=member.visual.position??member,home={x:npc.x,z:npc.z},far=Math.hypot(home.x-from.x,home.z-from.z);
    const row=was.gather.find(one=>one.id===npc.id),speed=Math.min(1.9,Math.max(1.2,row?.pace??1.4));
    let via=null;try{const path=api.world?.navigation?.path?.({x:from.x,z:from.z},home);if(path?.length>1)via=path.slice(0,-1).map(p=>({x:p.x,z:p.z}));}catch{/* straight home */}
    let distance=0,at=from;for(const p of [...(via??[]),home]){distance+=Math.hypot(p.x-at.x,p.z-at.z);at=p;}
    if(far<.4)continue;
    send(member,home.x,home.z,{yaw:npc.yaw??0,speed,via});member.walkingIn={spot:home,left:distance/speed+8,ready:true,home:true};
   }
   rows=null;step=null;if(lean.on){lean.on=false;lean.left=1.2;}
  },
  update(dt){
   const camera=api.world?.camera;if(!camera||lean.radius===null||!(dt>0))return;
   if(lean.on){const k=1-Math.exp(-LEAN.rate*dt);camera.radius+=(Math.min(lean.radius,LEAN.radius)-camera.radius)*k;camera.beta+=(Math.max(lean.beta,LEAN.beta)-camera.beta)*k;}
   else if(lean.left>0){lean.left-=dt;const k=1-Math.exp(-LEAN.back*dt);camera.radius+=(lean.radius-camera.radius)*k;camera.beta+=(lean.beta-camera.beta)*k;if(lean.left<=0){lean.radius=lean.beta=null;}}
  },
  clear(){const camera=api.world?.camera;if(camera&&lean.radius!==null){camera.radius=lean.radius;camera.beta=lean.beta;}lean.on=false;lean.radius=lean.beta=null;lean.left=0;rows=null;step=null;},
  get active(){return !!rows;},
 };
}
