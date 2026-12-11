// 0.3 warrior jump (2026-11-30, user): Space jumps, the learned double jump leaps again with a
// forward somersault toward the stick, and the warrior can slash once, plunge (heavy) or guard in
// the air. Pure state, no Babylon: the controller (warrior-v2.js) owns one; the frame applies the
// height to the model (v03/jump-pose.js) and the horizontal travel through navigation (main.js).
// The actor stays the ground anchor: terrain, monsters and grabs keep reading its feet.
// Nothing here allocates per frame; the frame view is one reused object.

const APEX=1.1,AIRTIME=.7,DOUBLE_APEX=1.32;
const CROUCH=.06,PUSH=7/60-CROUCH,PUSH_POWER=1.5;
// The trailing toe stays on the ground through frame 7 of Jump_Start. Match the
// lift baked by jump_stagger.py, then join the ballistic arc at the same speed.
const ballisticTime=AIRTIME-PUSH, integratedPush=PUSH/(PUSH_POWER+1);
const rootG=Math.sqrt(2*APEX)*(integratedPush+ballisticTime)/
  (integratedPush*ballisticTime+ballisticTime*ballisticTime/2);
const GRAVITY=rootG*rootG;
const takeoffSpeed=GRAVITY*ballisticTime-Math.sqrt(2*APEX)*rootG;
// Every jump number lives here (frozen). Heights in metres, times in seconds.
export const JUMP=Object.freeze({
  // Anticipation crouch before the feet leave: short enough that the press feels instant.
  crouchSeconds:CROUCH,pushSeconds:PUSH,pushHeight:integratedPush*takeoffSpeed,
  apex:APEX,airtime:AIRTIME,
  gravity:GRAVITY,takeoffSpeed,landingSpeed:GRAVITY*ballisticTime-takeoffSpeed,
  doubleApex:DOUBLE_APEX,
  doubleSpeed:Math.sqrt(2*GRAVITY*DOUBLE_APEX),
  maxFallSpeed:22,
  // Air control: the air velocity bends toward the stick at this rate (1/s); with the stick
  // released it only coasts down slowly. The ground follows the stick at once.
  airSteer:3.2,airDrag:.8,
  // Facing follows the air velocity at this rate (1/s; the ground turns at 18).
  airTurn:7,
  // A jump pressed this close before an attack or roll ends still jumps when it ends.
  bufferSeconds:.12,
  // Landing contact: knees absorb; any move/attack/jump input cancels it.
  landSeconds:.16,
  // Double jump: somersault length, the quicker finish when an attack or guard starts mid-roll,
  // and the distance covered with the stick held relative to the first leap.
  flipSeconds:.6,flipFinishSeconds:.1,doubleRange:2,
  // Plunge (heavy in the air): hold this long in the air; a short hang, then a fast drop that keeps
  // this share of the air velocity; on landing an area hit, then a recovery that only a roll cancels.
  plungeHold:.2,plungeHangSeconds:.08,plungeSpeed:16,plungeCarry:.25,plungeRecoverySeconds:.32,
  plungeRadius:1.6,plungeDamage:36,
  stamina:Object.freeze({jump:0,doubleJump:5,plunge:25}),
  // Chain of Light flights (v03/light-chain.js): a fall from higher than this (metres) after the
  // chain lets go lands in a roll (breakfall) in the travel direction, never a hard landing.
  breakfallHeight:.6,
});

// Clip time on the existing Sword_Judgment clip while no Jump_Plunge clips are present:
// the raised blade for the drop, then the descending cut from the contact on landing.
export const PLUNGE_FALLBACK=Object.freeze({clip:'judgment',raiseFrom:.62,raiseTo:.9,raiseSeconds:.15,landFrom:.95,landTo:1.27});

const clamp01=x=>x<0?0:x>1?1:x;

// The landing area of a plunge. Read like the Starfall cast (sample.radialAttack.contains).
export class PlungeImpact{
  constructor(){this.center={x:0,y:0,z:0};this.radius=JUMP.plungeRadius;this.strength=1;}
  place(x,y,z,strength){this.center.x=x;this.center.y=y;this.center.z=z;this.strength=strength;this.radius=JUMP.plungeRadius*(.8+.2*strength);}
  contains(position,navigation,targetRadius=0){
    if(!position||Math.abs(position.y-this.center.y)>1.25)return false;
    const dx=position.x-this.center.x,dz=position.z-this.center.z,r=this.radius+Math.max(0,Number(targetRadius)||0);
    return dx*dx+dz*dz<=r*r&&(!navigation||navigation.segmentClear(this.center,position,0,true));
  }
}

export class WarriorJump{
  constructor(){
    // What the frame reads (pose layer, camera, effects). Reused every frame.
    this.view={phase:'ground',airborne:false,height:0,vy:0,airTime:0,phaseTime:0,crouch:0,tuck:0,land:0,landStrength:1,
      flipping:false,flipAngle:0,flipProgress:0,plunge:null,plungeTime:0,dx:0,dz:0,
      takeoffSerial:0,doubleSerial:0,landingSerial:0,impactSerial:0,headingX:0,headingZ:1,landingSpeed:0,landingPlunge:false,impactStrength:0,carried:false};
    this.impact=new PlungeImpact();
    this.takeoffSerial=0;this.doubleSerial=0;this.landingSerial=0;this.impactSerial=0;
    this.reset();
  }
  reset(){
    this.phase='ground';this.height=0;this.vy=0;this.vx=0;this.vz=0;this.phaseTime=0;this.airTime=0;
    this.doubleUsed=false;this.airSlashUsed=false;this.buffer=0;this.flipping=false;this.flipTime=0;this.flipFinish=false;this.flipRate=0;
    this.headingX=0;this.headingZ=1;this.plunge=null;this.plungeTime=0;this.plungeFrom=0;this.plungeClip=0;
    this.landingSpeed=0;this.landingPlunge=false;this.landStrength=1;this.impactStrength=0;
    this.inputX=0;this.inputZ=0;this.inputMagnitude=0;this.dx=0;this.dz=0;this.peak=0;this.quietLanding=false;
    this.pushTime=PUSH;this.pushFloorOffset=0;this.airSpeedFactor=1;
    this.carried=false;this.chainFlight=false;this.breakfall=false;this.breakfallX=0;this.breakfallZ=1;
  }
  // 0.3 Chain of Light: the chain carries the warrior (v03/light-chain.js). It sets the height above
  // the ground anchor and the velocity every frame and moves the anchor itself through navigation;
  // while carried there is no gravity, no steering and no landing. The air rules (one slash, the
  // plunge, the guard) are the jump's own.
  carry(height,vx=0,vy=0,vz=0){
    if(this.phase!=='air'){
      this.phase='air';this.phaseTime=0;this.airTime=0;this.doubleUsed=false;this.airSlashUsed=false;this.plunge=null;this.buffer=0;
      this.flipping=false;this.flipTime=0;this.flipFinish=false;this.flipRate=0;this.peak=0;
    }
    this.pushTime=PUSH;this.airSpeedFactor=1;
    this.carried=true;this.chainFlight=true;this.quietLanding=false;
    this.height=Math.max(0,height);this.vx=vx;this.vy=vy;this.vz=vz;
    if(Math.hypot(vx,vz)>.5){const speed=Math.hypot(vx,vz);this.headingX=vx/speed;this.headingZ=vz/speed;}
  }
  // The chain lets go: gravity from here, the velocity carries on; the fall is measured from here.
  uncarry(){if(!this.carried)return;this.carried=false;this.peak=this.height;}
  get airborne(){return this.phase==='crouch'||this.phase==='air';}
  // Feet off the ground (the crouch has not left it yet).
  get flying(){return this.phase==='air';}
  startCrouch(){this.phase='crouch';this.phaseTime=0;this.buffer=0;this.airTime=0;this.doubleUsed=false;this.airSlashUsed=false;this.plunge=null;this.flipping=false;}
  // Second leap: a fresh upward speed and a roll toward (x,z) (a unit world direction).
  startDouble(x,z,groundSpeed){
    const length=Math.hypot(x,z)||1;x/=length;z/=length;
    this.doubleUsed=true;this.vy=JUMP.doubleSpeed;this.peak=this.height;
    this.pushTime=PUSH;
    const timeToGround=(this.vy+Math.sqrt(this.vy*this.vy+2*GRAVITY*this.height))/GRAVITY;
    this.airSpeedFactor=JUMP.doubleRange*AIRTIME/timeToGround;
    const speed=groundSpeed*this.airSpeedFactor;
    this.vx=x*speed;this.vz=z*speed;
    this.headingX=x;this.headingZ=z;this.flipping=true;this.flipTime=0;this.flipFinish=false;this.flipRate=0;this.doubleSerial++;
  }
  // Heavy in the air: hang, then the fast drop.
  startPlunge(){this.pushTime=PUSH;this.plunge='hang';this.plungeTime=0;this.plungeFrom=this.height;this.flipFinish=this.flipping;}
  // Knockdown, hit or capture in the air. The fall continues safely without a landing pose;
  // a capture (the grab owns the warrior's altitude) puts him on the ground at once.
  interrupt(kind){
    this.pushTime=PUSH;
    this.plunge=null;this.buffer=0;this.flipping=false;this.flipTime=0;this.flipFinish=false;this.flipRate=0;
    if(this.carried){this.carried=false;this.peak=this.height;}
    if(kind==='capture'){this.chainFlight=false;if(this.airborne||this.phase==='land')this.phase='ground';this.height=0;this.vy=0;this.vx=this.vz=0;this.phaseTime=0;return;}
    if(this.phase==='crouch'){this.phase='ground';this.phaseTime=0;return;}
    if(this.phase==='land'){this.phase='ground';this.phaseTime=0;return;}
    if(this.phase==='air'){if(this.vy>0)this.vy=0;this.quietLanding=true;}
  }
  // Ground speed the takeoff carries (m/s), with the stick direction from the frame input.
  readInput(input){
    let x=input?.worldX,z=input?.worldZ;
    if(!Number.isFinite(x)||!Number.isFinite(z)){x=input?.x||0;z=input?.y||0;}
    const magnitude=Math.min(1,Math.hypot(x,z));
    if(magnitude>1e-6){const length=Math.hypot(x,z);this.inputX=x/length;this.inputZ=z/length;}else{this.inputX=0;this.inputZ=0;}
    this.inputMagnitude=magnitude;
  }
  takeoff(groundSpeed){
    this.phase='air';this.phaseTime=0;this.pushTime=0;this.pushFloorOffset=0;this.airSpeedFactor=1;this.vy=0;this.height=0;this.peak=0;
    const speed=this.inputMagnitude>.08?groundSpeed:0;
    this.vx=this.inputX*speed;this.vz=this.inputZ*speed;
    if(speed>0){this.headingX=this.inputX;this.headingZ=this.inputZ;}
    this.takeoffSerial++;
  }
  // Change the floor under a flight without moving the feet in world space.
  shiftFloor(delta){
    this.height+=delta;this.peak+=delta;
    if(this.pushTime<PUSH)this.pushFloorOffset+=delta;
    if(this.plunge)this.plungeFrom+=delta;
  }
  fallFromLedge(height){
    this.startCrouch();this.phase='air';this.phaseTime=0;this.pushTime=PUSH;this.airSpeedFactor=1;
    this.height=height;this.peak=height;this.vy=0;this.vx=0;this.vz=0;
  }
  // Vertical travel for t seconds. Returns true when the feet touch the terrain.
  fly(t){
    this.airTime+=t;this.phaseTime+=t;
    if(this.carried)return false;
    if(this.pushTime<PUSH){
      const used=Math.min(t,PUSH-this.pushTime);
      this.pushTime=Math.min(PUSH,this.pushTime+used);
      const fraction=this.pushTime/PUSH;
      this.vy=JUMP.takeoffSpeed*fraction**PUSH_POWER;
      this.height=this.pushFloorOffset+JUMP.pushHeight*fraction**(PUSH_POWER+1);
      this.peak=this.height;
      t-=used;
      if(t<=0)return false;
    }
    if(this.plunge==='hang'){
      const before=this.plungeTime;this.plungeTime+=t;
      const hang=Math.min(t,Math.max(0,JUMP.plungeHangSeconds-before));this.vy=0;t-=hang;
      if(this.plungeTime>=JUMP.plungeHangSeconds){this.plunge='dive';this.vy=-JUMP.plungeSpeed;this.vx*=JUMP.plungeCarry;this.vz*=JUMP.plungeCarry;}
    }else if(this.plunge==='dive')this.plungeTime+=t;
    if(t>0){
      if(this.plunge==='dive')this.height+=this.vy*t;
      else{this.height+=this.vy*t-.5*JUMP.gravity*t*t;this.vy=Math.max(-JUMP.maxFallSpeed,this.vy-JUMP.gravity*t);}
    }
    if(this.height>this.peak)this.peak=this.height;
    return this.height<=0&&this.vy<=0&&this.plunge!=='hang';
  }
  land(){
    this.landingSpeed=Math.max(0,-this.vy);const plunged=this.plunge==='dive'||this.plunge==='hang';
    // A chain flight's fall: from high enough, a roll on in the travel direction (warrior-v2.js startBreakfall).
    const roll=this.chainFlight&&!plunged&&this.peak>JUMP.breakfallHeight;
    if(roll){
      const speed=Math.hypot(this.vx,this.vz);
      if(speed>.3){this.breakfallX=this.vx/speed;this.breakfallZ=this.vz/speed;}else{this.breakfallX=this.headingX;this.breakfallZ=this.headingZ;}
    }
    this.breakfall=roll;this.chainFlight=false;
    this.height=0;this.vy=0;this.vx=0;this.vz=0;this.phaseTime=0;
    this.doubleUsed=false;this.airSlashUsed=false;this.flipping=false;this.flipTime=0;this.flipFinish=false;this.flipRate=0;
    this.landingPlunge=plunged;this.landingSerial++;
    this.landStrength=Math.max(.5,Math.min(1.2,this.landingSpeed/JUMP.landingSpeed));
    if(plunged){
      this.plunge='land';this.plungeTime=0;this.phase='ground';
      this.impactStrength=Math.max(.4,Math.min(1,.4+.6*this.plungeFrom/JUMP.apex));this.impactSerial++;
    }else this.phase=this.quietLanding||roll?'ground':'land';
    this.quietLanding=false;
  }
  // Air control: bend the air velocity toward the stick at the carried ground speed.
  steer(dt,speed){
    if(dt<=0)return;
    speed*=this.airSpeedFactor;
    if(this.inputMagnitude>.08){
      const k=1-Math.exp(-JUMP.airSteer*dt),tx=this.inputX*speed*this.inputMagnitude,tz=this.inputZ*speed*this.inputMagnitude;
      this.vx+=(tx-this.vx)*k;this.vz+=(tz-this.vz)*k;
    }else{const k=Math.exp(-JUMP.airDrag*dt);this.vx*=k;this.vz*=k;}
  }
  // The frame moved the actor `actual` of the `requested` metres (navigation): walls take the speed.
  commitTravel(requested,actual){
    if(!(requested>1e-6))return;
    const ratio=Math.max(0,Math.min(1,(Number.isFinite(actual)?actual:0)/requested));
    if(ratio<.999){this.vx*=ratio;this.vz*=ratio;}
  }
  flipAngle(){
    if(!this.flipping)return 0;
    const p=clamp01(this.flipTime/JUMP.flipSeconds);
    return Math.PI*2*p*p*(3-2*p);
  }
  advanceFlip(dt,finish){
    if(!this.flipping)return;
    // An attack or guard mid-roll: complete the turn within flipFinishSeconds (a fixed rate from then).
    if(finish&&!this.flipFinish)this.flipFinish=true;
    if(this.flipFinish&&!this.flipRate)this.flipRate=Math.max(1,(JUMP.flipSeconds-this.flipTime)/JUMP.flipFinishSeconds);
    const rate=this.flipFinish?this.flipRate:1;
    this.flipTime+=dt*rate;if(this.flipTime>=JUMP.flipSeconds-1e-9){this.flipping=false;this.flipTime=0;this.flipFinish=false;this.flipRate=0;}
  }
  // The pose layer's weights and the frame's travel for this frame.
  publish(dt){
    const v=this.view;
    v.phase=this.phase;v.airborne=this.airborne;v.height=Math.max(0,this.height);v.vy=this.vy;v.airTime=this.airTime;v.phaseTime=this.phaseTime;
    v.crouch=this.phase==='crouch'?clamp01(this.phaseTime/JUMP.crouchSeconds):0;
    let tuck=0;
    if(this.phase==='air'&&!this.plunge){
      const rise=clamp01(this.airTime/.12);
      // Knees come up after the push and reach for the ground again on the way down.
      tuck=this.flipping?1:rise*(this.vy>0?1:clamp01(this.height/.45));
    }
    v.tuck=tuck;
    const land=this.phase==='land'?clamp01(1-this.phaseTime/JUMP.landSeconds):0;v.land=land*land*(3-2*land);v.landStrength=this.landStrength;
    v.flipping=this.flipping;v.flipAngle=this.flipAngle();v.flipProgress=this.flipping?clamp01(this.flipTime/JUMP.flipSeconds):0;
    v.plunge=this.plunge;v.plungeTime=this.plungeTime;
    // Carried by the chain, the chain moves the anchor itself.
    v.dx=this.phase==='air'&&!this.carried?this.vx*dt:0;v.dz=this.phase==='air'&&!this.carried?this.vz*dt:0;this.dx=v.dx;this.dz=v.dz;v.carried=this.carried;
    v.takeoffSerial=this.takeoffSerial;v.doubleSerial=this.doubleSerial;v.landingSerial=this.landingSerial;v.impactSerial=this.impactSerial;
    v.headingX=this.headingX;v.headingZ=this.headingZ;v.landingSpeed=this.landingSpeed;v.landingPlunge=this.landingPlunge;v.impactStrength=this.impactStrength;
    return v;
  }
}
