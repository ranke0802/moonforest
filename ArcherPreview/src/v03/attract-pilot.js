import {classifyTransition} from '../longsword-review/meisterhau-data.js';
import {foeBody} from './party/party-duelist.js';
import {LINE_GUARD} from './attack-lines.js';
// Title-screen autopilot. It drives the real player controller through the
// same movement vector and action calls as the input device: no scripted
// animation, no special combat path. One reusable movement object, no
// per-frame allocation.
// HIT: swing only this close (edge to edge) so the blows land; farther in the
// ring it circles, then steps in. Fewer swings at air (user, 2026-11-19).
const ENGAGE=3.1,TOO_CLOSE=.45,THREAT=5.2,HIT=1.15;
export function createAttractPilot({random=Math.random}={}){
 const movement={x:0,y:0,run:false};
 let attackWait=.9,commit=0,defendWait=0,escapeWait=0,strafe=1,strafeWait=1.8,moving=false,combo=0;
 function steer(wx,wz,alpha){
  // Inverse of main.js: world = forward*y + right*x, forward=(-cos a,-sin a), right=(sin a,-cos a).
  const cos=Math.cos(alpha),sin=Math.sin(alpha);
  movement.y=-(wx*cos+wz*sin);movement.x=wx*sin-wz*cos;
 }
 function stop(){movement.x=0;movement.y=0;movement.run=false;}
 return {
  movement,
  reset(){stop();attackWait=.9;commit=0;defendWait=0;escapeWait=0;strafeWait=1.8;moving=false;combo=0;},
  // player/target: {x,z}. Returns nothing; issues actions as side effects.
  update(dt,{player,target,targetRadius=1,targetAttacking=false,targetRam=false,cameraAlpha=0,captured=false,busy=false,actions}){
   dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   attackWait-=dt;commit-=dt;defendWait-=dt;escapeWait-=dt;strafeWait-=dt;
   if(captured){stop();moving=false;if(escapeWait<=0){escapeWait=.16;actions.attack();}return;}
   if(!target||!player){stop();moving=false;return;}
   const dx=target.x-player.x,dz=target.z-player.z,gap=Math.hypot(dx,dz)||1e-6,nx=dx/gap,nz=dz/gap,reach=gap-targetRadius;
   if(strafeWait<=0){strafe=random()<.5?-1:1;strafeWait=1.4+random()*1.8;}
   // Read the enemy first: sidestep or shield-push as its attack begins.
   // Unblockable momentum rams always sidestep-dodge rather than blocking into knockdown/maul.
   if((targetAttacking||targetRam)&&reach<(targetRam?THREAT+2.4:THREAT)&&defendWait<=0&&!busy){
    defendWait=targetRam?.75+random()*.3:1.15+random()*.5;commit=0;
    if(targetRam||random()<.68){steer(-nz*strafe,nx*strafe,cameraAlpha);actions.dodge();}
    else{stop();actions.guard();}
    return;
   }
   if(commit>0){stop();moving=false;return;}
   if(reach>ENGAGE){steer(nx,nz,cameraAlpha);movement.run=reach>9;}
   else if(reach<TOO_CLOSE&&!targetAttacking){steer(-nx*.7-nz*strafe*.5,-nz*.7+nx*strafe*.5,cameraAlpha);movement.run=false;}
   else{
    movement.run=false;
    if(attackWait<=0&&!busy&&reach<=HIT){
     // Stand still for the swing so the game's own melee aim faces the target.
     stop();combo=(combo+1)%3;commit=.42;attackWait=combo===0?1.1+random()*.7:.38+random()*.2;actions.attack();
    }else if(attackWait<=0&&!busy){steer(nx,nz,cameraAlpha);combo=0;}// ready: close in, then swing
    else steer(-nz*strafe*.8+nx*.25,nx*strafe*.8+nz*.25,cameraAlpha);
   }
   const now=movement.x!==0||movement.y!==0;
   if(now&&!moving)actions.move();
   moving=now;
  },
 };
}

// The two-handed longsword at the title (0.4, user 2026-12-24: "리카가 방패랑 검을 들고 싸우는데, 검술이 기본값으로 바뀐상태야"). Her own
// guards and cuts, through the very lever a player pulls (v03-longsword-runtime.js `lever`): she comes in with the blade over the
// shoulder and cuts down, then two to four cuts flow from guard to guard, a pause in guard round the foe, and a bite is met on the
// side it comes from, guard and cut in one, or rolled away from. The runtime turns her to the foe, steps her in and lands the blows.
// Only which guard comes next is decided here. No allocation per frame.
export const SWORD_PILOT=Object.freeze({stand:1.34,leap:3.9,far:7,chain:Object.freeze([2,4]),link:.10,rest:Object.freeze([.55,1.15]),meet:.40,roll:.24,late:.10,tap:.13});
const WAITING=Object.freeze(['ochs_right','pflug_right','ochs_left','vom_tag','pflug_left']);
// Where the blade may go from each guard: strikes that keep it moving. The first of a list is the favoured one.
const FLOW=Object.freeze({
 zwerch_hub:[],
 vom_tag:['alber','pflug_left','pflug_right'],
 alber:['vom_tag','ochs_right','ochs_left','zwerch_left'],
 pflug_left:['ochs_right','pflug_right','zwerch_right','vom_tag'],
 pflug_right:['thrust','ochs_left','pflug_left','zwerch_left'],
 ochs_left:['pflug_right','alber','pflug_left','zwerch_right'],
 ochs_right:['pflug_left','alber','pflug_right','zwerch_left'],
 zwerch_left:['pflug_right','zwerch_right','ochs_right','alber'],
 zwerch_right:['pflug_left','zwerch_left','ochs_left','vom_tag'],
});
export function createSwordPilot({random=Math.random}={}){
 const movement={x:0,y:0,run:false};
 let left=0,rest=0,link=0,side=1,sideFor=1,answered=-1,rolling=0,last=null,opened=false,moving=false,tap=0;
 const between=([a,b])=>a+random()*(b-a);
 function steer(wx,wz,alpha){const cos=Math.cos(alpha),sin=Math.sin(alpha);movement.y=-(wx*cos+wz*sin);movement.x=wx*sin-wz*cos;}
 function stop(){movement.x=0;movement.y=0;movement.run=false;}
 const strikes=(from,to)=>to==='thrust'||classifyTransition(from,to,{}).isStrike;
 function next(from){
  const list=FLOW[from]??[];let first=null,n=0;for(let i=0;i<list.length;i++)if(strikes(from,list[i])&&list[i]!==last){first??=list[i];n++;}
  if(!n)return null;if(random()<.4)return first;let k=Math.floor(random()*n);for(let i=0;i<list.length;i++)if(strikes(from,list[i])&&list[i]!==last&&k--===0)return list[i];return first;
 }
 return {
  movement,
  reset(){stop();left=0;rest=.2;link=0;answered=-1;rolling=0;last=null;opened=false;moving=false;},
  // The bare facts of one frame as createAttractPilot.update has them, and: lever, threat (attack-lines.js), foe.
  update(dt,{player,target,foe=null,targetRam=false,cameraAlpha=0,captured=false,down=false,busy=false,actions,lever,threat=null}){
   dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;link-=dt;sideFor-=dt;rolling-=dt;stop();
   // In the jaws: the same quick presses that free a player (user 2026-12-26: at the title he lay under the wolf for good).
   if(captured){moving=false;left=0;opened=false;rolling=0;answered=-1;if((tap-=dt)<=0){tap=SWORD_PILOT.tap;actions.attack();}return;}
   if(down||!target||!player||!lever){moving=false;return;}
   const dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz)||1e-6,nx=dx/d,nz=dz/d,want=SWORD_PILOT.stand+foeBody(foe)*.72,s=lever.state,cutting=s.mode==='lever_move'&&!!s.transition?.isStrike;
   if(sideFor<=0){side=-side;sideFor=.9+random()*1.1;}
   if(rolling>0){steer(-nz*side*.9-nx*.4,nx*side*.9-nz*.4,cameraAlpha);if(!moving)actions.move();moving=true;return;}
   const roll=()=>{rolling=.3;steer(-nz*side*.9-nx*.4,nx*side*.9-nz*.4,cameraAlpha);actions.dodge();moving=true;};
   if(!busy){
    // A charge is never met with the blade.
    if(targetRam&&d<8&&answered!==-2){answered=-2;roll();return;}
    if(!targetRam&&answered===-2)answered=-1;
    if(threat?.line&&threat.serial!==answered&&threat.remaining<SWORD_PILOT.meet&&!cutting){
     answered=threat.serial;if(random()<SWORD_PILOT.roll){roll();return;}
     // Into the lit guard: guard and cut in one, and on from there.
     const to=LINE_GUARD[threat.line];if(to==='zwerch_hub'&&s.currentGuard==='zwerch_hub')lever.triggerGuard('vom_tag',{keepHolding:true});
     lever.triggerGuard(to,{keepHolding:true});last=to;link=.16;rest=0;left=Math.max(left,2);moving=false;return;
    }
   }
   const held=s.mode==='lever_hold';let fx=0,fz=0;
   if(d>SWORD_PILOT.far){fx=nx;fz=nz;movement.run=true;}
   else if(!s.active||s.mode==='idle'||s.mode==='lever_exit'){lever.triggerGuard(d>SWORD_PILOT.leap*.7?'vom_tag':'ochs_right',{keepHolding:true});link=.35;}
   else if(rest>0&&!cutting){
    // Round the foe in guard, a little farther out, and now and then another guard.
    rest-=dt;const out=d<want+.35?-.7:d>want+1.3?.6:0;fx=-nz*side*.8+nx*out;fz=nx*side*.8+nz*out;
    if(rest<=0){left=Math.round(between(SWORD_PILOT.chain));link=.12;}
    else if(held&&link<=0){const to=WAITING[Math.floor(random()*WAITING.length)];link=.55+random()*.5;if(to!==s.currentGuard&&!strikes(s.currentGuard,to))lever.triggerGuard(to,{keepHolding:true});}
   }else if(!cutting){
    const reach=opened?want+.9:SWORD_PILOT.leap;
    if(d>reach){fx=nx;fz=nz;if(!opened&&held&&s.currentGuard!=='vom_tag'){lever.triggerGuard('vom_tag',{keepHolding:true});link=.3;}}
    else if(d<want-.4){fx=-nx;fz=-nz;}
    if(d<=reach&&held&&link<=0){
     const to=!opened&&s.currentGuard==='vom_tag'?'alber':next(s.currentGuard);opened=true;
     if(to==='thrust')lever.triggerThrust({});else if(to)lever.triggerGuard(to,{keepHolding:true});else{lever.triggerGuard('ochs_right',{keepHolding:true});left++;}
     last=to;link=SWORD_PILOT.link;if(--left<=0){rest=between(SWORD_PILOT.rest);left=0;if(random()<.35)opened=false;}
    }
   }
   if(fx||fz)steer(fx,fz,cameraAlpha);const now=movement.x!==0||movement.y!==0;if(now&&!moving)actions.move();moving=now;
  },
 };
}
