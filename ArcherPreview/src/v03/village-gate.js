// The doors of the north gate (0.4, village-works.js, user 2026-12-24: "몬스터가 몰려오는 마을치고 입구가 너무 개방적임").
// Open while nobody attacks. When a raid stands before the palisade they close behind those who go out to meet it: the fight stays
// outside, as the story has it. For the player they always open: who walks at them gets through, in and out, on foot or in the saddle.
// Shut, they are a body like any wall (village-collision.js passable). The route grids are built with the gate open: a foe comes up
// to the doors and is held there. One village visit owns it (chapter-resident-visits.js); nothing here outlives the map.
import {GATE_DOOR_ID,GATE_LEAVES,VILLAGE_GATE as GATE} from './village-works.js';

export const GATE_OPEN=1.4; // radians: the leaves lie along the passage, 3.7 m of it stay free
const SWING=1.15,LINGER=1.1,LATEST=16,PRESSED=4,PATIENCE=40;
const smooth=t=>t*t*(3-2*t);

// Pure: what the doors do. person: the player; bodies(fn): calls fn(x,z) for everybody whom a closing leaf must not strike.
export function createGateWatch(){
 let amount=1,target=1,raid=false,shutOnce=false,since=0,linger=0,lastX=NaN,lastZ=NaN;
 return {
  get amount(){return amount;},get target(){return target;},get raid(){return raid;},
  // Passable from the first quarter of the swing on, and until the doors are all but shut.
  get passable(){return target===1?amount>.22:amount>.1;},
  step(dt,{fighting=false,x=NaN,z=NaN,waiting=false,pressed=false,crowded=false,mate=false}={}){
   if(fighting!==raid){raid=fighting;since=0;shutOnce=false;}
   since+=dt;linger=Math.max(0,linger-dt);
   const dx=x-GATE.x,dz=z-GATE.z,vz=dt>0&&lastZ===lastZ?(z-lastZ)/dt:0,vx=dt>0&&lastX===lastX?(x-lastX)/dt:0;lastX=x;lastZ=z;
   let open=1;
   if(raid){
    const outside=dz>1.9,within=Math.abs(dx)<GATE.half+.6&&Math.abs(dz)<2.2,near=Math.hypot(dx,dz)<4+Math.min(4,Math.abs(vz)*.4);
    // He comes at the doors: towards them, and at the opening rather than along the wall (a jump by a scene is not one); a rider is seen from further off.
    if(within||near&&Math.abs(dx+vx*.4)<GATE.half+.9&&vz*Math.sign(-dz)>.5&&Math.abs(vz)<30)linger=LINGER;
    // waiting: somebody of the village is still on his way out to the line.
    const held=waiting&&since<PATIENCE;if(!shutOnce&&!held&&(outside||pressed||since>LATEST))shutOnce=true;
    open=!shutOnce||held||linger>0||crowded||mate?1:0;
   }
   target=open;
   const step=dt/SWING;amount=target>amount?Math.min(target,amount+step):Math.max(target,amount-step);
   return amount;
  },
 };
}

export function createVillageGate(world,{getPlayer,battle,raid=()=>null,onSwing=()=>{}}){
 const watch=createGateWatch(),leaves=[],input={fighting:false,x:NaN,z:NaN,waiting:false,pressed:false,crowded:false,mate:false};
 let door=null,shown=1,ready=false,look=0,moving=false;
 const map=world.mapId;
 // Everybody whom the leaves would sweep: they turn inwards.
 const swept=p=>!!p&&Math.abs(p.x-GATE.x)<GATE.hinge&&p.z>GATE.z-2.6&&p.z<GATE.z+.7;
 function find(){
  door=world.navigation?.obstacles?.find(o=>o.id===GATE_DOOR_ID)??null;
  if(ready)return;
  leaves.length=0;
  for(const [i,leaf] of GATE_LEAVES.entries()){
   const record=world.villagePrepared?.records?.find(r=>r.placement.id===leaf.id);
   if(!record?.meshes.length||record.root.isDisposed?.())return;
   leaves.push({root:record.root,nodes:[record.root,...record.root.getDescendants(false)],sign:i?-1:1,base:i?Math.PI:0});
  }
  ready=leaves.length===GATE_LEAVES.length;
 }
 function pose(){
  for(const {root,nodes,sign,base} of leaves){
   root.rotation.y=base+sign*GATE_OPEN*smooth(shown);
   for(const node of nodes){node.unfreezeWorldMatrix();node.computeWorldMatrix(true);node.freezeWorldMatrix();}
  }
  world.lighting?.staticShadows?.invalidate?.();
 }
 return {
  get open(){return watch.target===1;},get amount(){return watch.amount;},get raid(){return watch.raid;},
  // The watch of the village holds the doors for those still on their way out (militia/militia.js; a function, or null).
  waiting:null,
  inspect:()=>({amount:watch.amount,target:watch.target,raid:watch.raid,passable:door?.passable??null,ready}),
  update(dt){
   if(world.mapId!==map)return;
   if((look-=dt)<=0){look=ready?.5:.25;if(!ready||!world.navigation?.obstacles?.includes(door))find();
    const run=raid(),foes=battle?.encounters;input.fighting=!!run?.running&&run.left>0;input.pressed=false;
    if(input.fighting&&foes)for(const foe of foes){const p=foe?.actor?.position;if(p&&foe.brain?.hp>0&&(p.x-GATE.x)**2+(p.z-GATE.z)**2<PRESSED*PRESSED)input.pressed=true;}
   }
   const p=getPlayer()?.position,foes=battle?.encounters;input.x=p?.x??NaN;input.z=p?.z??NaN;input.waiting=this.waiting?.()===true;input.crowded=input.mate=false;
   if(watch.raid){
    // The companion on the other side of the doors has come up to them: he is let through too.
    const mate=world.v03?.party?.companion??null;input.mate=!!mate&&!!p&&(mate.z-GATE.z)*(p.z-GATE.z)<0&&Math.hypot(mate.x-GATE.x,mate.z-GATE.z)<4;input.crowded=swept(p)||swept(mate);
    if(foes&&watch.amount>0)for(const foe of foes)if(foe?.brain?.hp>0&&swept(foe.actor?.position))input.crowded=true;
   }
   const before=watch.target;watch.step(dt,input);
   if(door)door.passable=watch.passable;
   if(watch.target!==before)onSwing(watch.target===1);
   if(!ready)return;
   if(shown!==watch.amount||moving){moving=shown!==watch.amount;shown=watch.amount;pose();}
  },
  dispose(){if(door)door.passable=true;leaves.length=0;door=null;ready=false;},
 };
}
