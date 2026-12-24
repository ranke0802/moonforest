// The doors of the north gate (0.4, village-works.js, user 2026-12-24: "몬스터가 몰려오는 마을치고 입구가 너무 개방적임", and the same
// day: "전투 시에만 닫기. 전투 시작하면 닫는 모션 나오게 하고 종 소리와 문 닫히는 소리"). Open by day and by night while nobody attacks.
// A raid stands before the palisade: the bell rings, those who fight go out, and the leaves fall shut behind them: a heavy start, faster
// and faster, a blow, a small spring back and dust. After the fight they open again, slower. For the player they always open: who
// walks at them gets through, in and out, on foot or in the saddle. Shut, they are a body like any wall (village-collision.js passable).
// The route grids are built with the gate open: a foe comes up to the doors and is held there. A leaf waits for whoever stands in its
// way. One village visit owns it (chapter-resident-visits.js); nothing here outlives the map.
import {BELL_TOWER,GATE_DOOR_ID,GATE_HOUSE_ID,GATE_LEAVES,VILLAGE_GATE as GATE} from './village-works.js';
import {createGateDust} from './gate-dust.js';

export const GATE_VEIL=0; // the share of their pixels that stays when they are in the way (.06 was a grid of dots over her; they open for her anyway)
// In a fight the gatehouse itself, with the camera on its other side: it stood over two thirds of the first one there is, and the
// goblins behind its beams (seen in play, 2026-12-24). A little stays, so that one knows where the way in is. In peace it is whole.
export const HOUSE_VEIL=.2;
export const GATE_OPEN=1.4; // radians: the leaves lie along the passage, 3.7 m of it stay free
// Seconds. close: until the leaves meet (as long as the creak lasts); reopen: after a fight, begun lead after the bar is heard; quick: for
// the player. calm: from the end of a fight until they open. bell: how long they wait for its first stroke. glance: how much longer for the player's look.
export const GATE_TIMES=Object.freeze({close:2,reopen:2.65,lead:.35,quick:.95,calm:1.2,bell:6,glance:2.5,settle:.62});
// Fights in which the doors stay as they are: E22, he holds the gate alone outside and she comes to him from inside.
export const STAYS_OPEN=Object.freeze(['E22']);
const LINGER=1.1,LATEST=16,PRESSED=4,PATIENCE=40,HELD=7;
const smooth=t=>t*t*(3-2*t);

// Pure: what the doors do, step by step.
export function createGateWatch(){
 let amount=1,target=1,raid=false,shutOnce=false,since=0,linger=0,lastX=NaN,lastZ=NaN,from=1,t=0,span=1,lead=0,shut=9,glance=0,held=0,quick=false,event='';
 function turn(next,fast){target=next;from=amount;t=0;held=0;quick=fast;lead=0;if(next){span=(fast?GATE_TIMES.quick:GATE_TIMES.reopen)*Math.max(.3,1-amount);if(!fast&&amount<.05)lead=GATE_TIMES.lead;}else span=GATE_TIMES.close*Math.max(.2,amount);}
 return {
  get amount(){return amount;},get target(){return target;},get raid(){return raid;},
  // How far open they are seen: what they spring back when they have met comes on top.
  get shown(){return shut<GATE_TIMES.settle?amount+.034*Math.abs(Math.sin(Math.PI*shut/.31))*Math.exp(-5*shut):amount;},
  // What began or ended in this step: 'close' and 'shut', 'open' (after a fight) or 'let' (for him), 'opened'.
  get event(){return event;},
  // Passable from the first third of the swing on, and until the doors are all but shut.
  get passable(){return target===1?amount>.3:amount>.1;},
  // rung: the bell has been heard. seen: the player has the gate before him.
  step(dt,{fighting=false,x=NaN,z=NaN,waiting=false,pressed=false,crowded=false,mate=false,rung=true,seen=true,stay=false}={}){
   event='';if(fighting!==raid){raid=fighting;since=0;shutOnce=false;glance=0;}
   since+=dt;linger=Math.max(0,linger-dt);
   const dx=x-GATE.x,dz=z-GATE.z,vz=dt>0&&lastZ===lastZ?(z-lastZ)/dt:0,vx=dt>0&&lastX===lastX?(x-lastX)/dt:0;lastX=x;lastZ=z;
   // He comes at the doors: towards them, and at the opening rather than along the wall (a jump by a scene is not one); a rider is seen from further off.
   const outside=dz>1.9,within=Math.abs(dx)<GATE.half+.6&&Math.abs(dz)<2.2,near=Math.hypot(dx,dz)<4+Math.min(4,Math.abs(vz)*.4);
   if((raid||target===0||amount<1)&&(within||near&&Math.abs(dx+vx*.4)<GATE.half+.9&&vz*Math.sign(-dz)>.5&&Math.abs(vz)<30))linger=LINGER;
   let open=1;
   if(raid&&!stay){
    // waiting: somebody of the village is still on his way out to the line.
    const patient=waiting&&since<PATIENCE;
    if(!shutOnce&&!patient&&(pressed||since>LATEST||outside&&(rung||since>GATE_TIMES.bell))){if(!seen&&!pressed&&(glance+=dt)<GATE_TIMES.glance)open=1;else shutOnce=true;}
    open=!shutOnce||patient||linger>0||mate?1:0;
   }else if(!raid&&target===0&&linger<=0&&since<GATE_TIMES.calm)open=0;
   if(open!==target){turn(open,open===1&&(linger>0||mate||raid));event=open?quick?'let':'open':'close';}
   else if(open===1&&!quick&&amount<1&&linger>0){turn(1,true);event='let';}
   if(target!==amount){
    if(lead>0)lead-=dt;
    // Somebody in the way of the leaves: they wait for him, but not for ever; for the player's own way through they do not.
    else if(crowded&&!(target===1&&quick)&&(target===0||(held+=dt)<HELD)){}
    else{t+=dt;const k=Math.min(1,t/span);amount=k>=1?target:target?from+(1-from)*smooth(k):from*(1-k**2.2);if(k>=1){event=event||(target?'opened':'shut');if(!target)shut=0;}}
   }
   if(target===0&&amount===0)shut+=event==='shut'?0:dt;else shut=9;
   return amount;
  },
 };
}

// sound(cue,{position,volume,rate}). told(): a told scene has the screen: no sound of the gate goes into it, and the doors are where they
// have to be without a swing.
export function createVillageGate(world,{getPlayer,battle,raid=()=>null,sound=()=>{},told=()=>false,makeDust=createGateDust}){
 const watch=createGateWatch(),leaves=[],input={fighting:false,x:NaN,z:NaN,waiting:false,pressed:false,crowded:false,mate:false,rung:true,seen:true,stay:false};
 let door=null,shown=1,ready=false,look=0,moving=false,dust=null,raiding=false,quietly=0,times=0,thin=1,house=[],houseRoot=null,houseThin=1;
 const map=world.mapId,at={x:GATE.x,y:0,z:GATE.z},bell={x:BELL_TOWER.x,y:0,z:BELL_TOWER.z},play=(cue,options)=>{if(!told())sound(cue,options);};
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
  const built=world.villagePrepared?.records?.find(r=>r.placement.id===GATE_HOUSE_ID);houseRoot=built?.root.isDisposed?.()===false?built.root:null;house=houseRoot?.getDescendants(false)??[];
  ready=leaves.length===GATE_LEAVES.length;
 }
 function pose(){
  for(const {root,nodes,sign,base} of leaves){
   root.rotation.y=base+sign*GATE_OPEN*shown;
   for(const node of nodes){node.unfreezeWorldMatrix();node.computeWorldMatrix(true);node.freezeWorldMatrix();}
  }
  world.lighting?.staticShadows?.invalidate?.();
 }
 // Shut behind her, with the camera still inside, the leaves were a black wall over the lower third of a fight (a phone, 2026-12-24).
 // They are thinned out like a tree in the way (tree-occlusion.js, whose boxes know them only as they stand open).
 function veil(dt,p){
  const eye=world.camera?.globalPosition,inWay=!!p&&!!eye&&!told()&&eye.z<GATE.z&&p.z>GATE.z&&p.z<GATE.z+(shown<.8?14:8)&&Math.abs(p.x-GATE.x)<12,to=inWay?GATE_VEIL:1;
  veilHouse(dt,p,eye);
  if(thin===1&&to===1)return;thin=told()?1:to<thin?Math.max(to,thin-dt*4):Math.min(to,thin+dt*4);
  for(const {nodes} of leaves)for(const node of nodes)if(node.instancedBuffers&&'treeCoverage' in node.instancedBuffers)node.instancedBuffers.treeCoverage=thin;
 }
 function veilHouse(dt,p,eye){
  const inside=!!eye&&eye.z<GATE.z,past=inside?(p?.z??NaN)-GATE.z:GATE.z-(p?.z??NaN),by=!!p&&!!eye&&!told()&&Math.abs(p.x-GATE.x)<12&&past<14;
  // Out in front of it, its roof hangs before the lens: no share of it is left, or she stands behind a dot screen (E24, seen in play).
  const to=!by?1:inside&&past>2.2?0:input.fighting&&past>(inside?-5:0)?HOUSE_VEIL:1;
  if(houseThin===1&&to===1)return;houseThin=told()?1:to<houseThin?Math.max(to,houseThin-dt*2.5):Math.min(to,houseThin+dt*2.5);
  // The trees' rule (tree-occlusion.js) thins it too and writes only what changes: it is handed back as that has it.
  const own=world.treeOcclusion?.byRoot?.get(houseRoot)?.coverage??1,share=Math.min(own,houseThin);
  for(const node of house)if(node.instancedBuffers&&'treeCoverage' in node.instancedBuffers)node.instancedBuffers.treeCoverage=share;
 }
 // Whether the gate stands before the camera, for one who is near enough to see it fall shut.
 function before(p){
  if(!p||Math.hypot(p.x-GATE.x,p.z-GATE.z)>16)return true;const camera=world.camera,eye=camera?.globalPosition,aim=camera?.target;if(!eye||!aim)return true;
  const ax=aim.x-eye.x,az=aim.z-eye.z,bx=GATE.x-eye.x,bz=GATE.z-eye.z;return ax*bx+az*bz>.72*Math.hypot(ax,az)*Math.hypot(bx,bz);
 }
 function tell(event){
  if(event==='close'){play('v04_gate_creak',{position:at,volume:times++?.6:1});}
  else if(event==='shut'){play('v04_gate_slam',{position:at,volume:times>1?.7:1});if(!told()){at.y=world.terrain?.heightAt?.(GATE.x,GATE.z)??0;dust?.raise(Math.max(.2,Math.min(1,world.lighting?.key?.intensity??1)));}}
  else if(event==='open')play('v04_gate_open',{position:at,volume:1});
  else if(event==='let')play('v04_gate_open',{position:at,volume:.45,rate:1.7});
 }
 return {
  get open(){return watch.target===1;},get amount(){return watch.amount;},get raid(){return watch.raid;},
  // The watch of the village (militia/militia.js) says who is still on his way out to the line, that a guard is at the bell or on his
  // way to it, who stands about (a list of {x,z}), and, at the first stroke, that it has rung. Functions, or null.
  waiting:null,ringer:null,others:null,rung(){input.rung=true;},
  inspect:()=>({thin,house:houseThin,amount:watch.amount,target:watch.target,raid:watch.raid,passable:door?.passable??null,ready,rung:input.rung}),
  update(dt){
   if(world.mapId!==map)return;
   if((look-=dt)<=0){look=ready?.5:.25;if(!ready||!world.navigation?.obstacles?.includes(door))find();
    const run=raid(),foes=battle?.encounters;input.fighting=!!run?.running&&run.left>0;input.pressed=false;
    if(input.fighting&&foes)for(const foe of foes){const p=foe?.actor?.position;if(p&&foe.brain?.hp>0&&(p.x-GATE.x)**2+(p.z-GATE.z)**2<PRESSED*PRESSED)input.pressed=true;}
   }
   if(input.fighting!==raiding){
    raiding=input.fighting;quietly=0;times=0;input.stay=raiding&&STAYS_OPEN.includes(world.v03?.story?.log?.quest?.()?.id);input.rung=!raiding||input.stay;
    if(raiding&&!input.stay&&!dust&&typeof world.scene?.getUniqueId==='function')try{dust=makeDust(world.scene,{x:GATE.x,y:world.terrain?.heightAt?.(GATE.x,GATE.z)??0,z:GATE.z,half:GATE.half});}catch(error){console.warn('[MoonForest 0.4] gate dust',error);}
   }
   // Nobody of the village runs to the bell: it is rung all the same.
   if(raiding&&!input.rung&&!told()&&this.ringer?.()!==true&&(quietly+=dt)>.9){input.rung=true;play('v03_alarm_bell',{position:bell,volume:.8});}
   const p=getPlayer()?.position,foes=battle?.encounters;input.x=p?.x??NaN;input.z=p?.z??NaN;input.waiting=this.waiting?.()===true;input.crowded=input.mate=false;input.seen=true;
   if(watch.raid||watch.amount<1){
    // The companion on the other side of the doors has come up to them: he is let through too.
    const mate=world.v03?.party?.companion??null;input.mate=watch.raid&&!!mate&&!!p&&(mate.z-GATE.z)*(p.z-GATE.z)<0&&Math.hypot(mate.x-GATE.x,mate.z-GATE.z)<4;input.crowded=swept(p)||swept(mate);input.seen=before(p);
    const others=this.others?.();if(others)for(let i=0;i<others.length&&!input.crowded;i++)input.crowded=swept(others[i]);
    if(foes&&watch.amount>0)for(const foe of foes)if(foe?.brain?.hp>0&&swept(foe.actor?.position))input.crowded=true;
   }
   watch.step(dt,input);
   // Behind a told picture they do not swing: they stand open or shut.
   if(told()&&watch.amount!==watch.target)for(let i=0;i<4&&watch.amount!==watch.target&&!input.crowded;i++)watch.step(1,input);
   if(door)door.passable=watch.passable;
   if(watch.event)tell(watch.event);
   dust?.update(dt);if(dust&&!raiding&&!dust.flying){dust.dispose();dust=null;}
   if(!ready)return;
   const now=watch.shown;if(shown!==now||moving){moving=shown!==now;shown=now;pose();}
   veil(dt,p);
  },
  dispose(){if(door)door.passable=true;leaves.length=0;house=[];houseRoot=null;door=null;ready=false;dust?.dispose();dust=null;},
 };
}
