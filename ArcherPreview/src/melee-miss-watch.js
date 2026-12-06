import {segmentDistanceSquared} from './melee-collision.js';

const MAX_RECORDS=24;
const NEAR_RADIUS=3.5;
const round2=v=>Number.isFinite(v)?Math.round(v*100)/100:null;
const round3=v=>Number.isFinite(v)?Math.round(v*1000)/1000:null;

// Diagnostic-only recorder for missed close-range melee swings.
// Never mutates combat state, never runs when frame diagnostics are off,
// and retains only plain scalars/strings in its bounded ring buffer.
export class MeleeMissWatch {
  constructor({maxRecords=MAX_RECORDS,nearRadius=NEAR_RADIUS,now=()=>Date.now()}={}){
    this.maxRecords=maxRecords;
    this.nearRadius=nearRadius;
    this.now=now;
    this.records=[];
    this._lastHitActionId=null;
    this._lastDeflectActionId=null;
    this._clearPending();
  }
  _clearPending(){
    this.actionId=null;
    this.state=null;
    this.mapId=null;
    this.manual=false;
    this.airborne=false;
    this.hitAny=false;
    this.deflected=false;
    this.hadWindow=false;
    this.sightBlocked=false;
    this.blockerId=null;
    this.defense=null;
    this.skipped=false;
    this.aimMatched=false;
    this.aimTargetKind=null;
    this.minPitch=Infinity;
    this.maxPitch=-Infinity;
    this.minGap=Infinity;
    this.bestDist=Infinity;
    this.dy=0;
    this.px=0;this.py=0;this.pz=0;
    this.fx=0;this.fy=0;this.fz=0;
    this.foeKind=null;
    this.foeId=null;
    this.foeMode=null;
    this.foeState=null;
  }
  reset(){
    this._clearPending();
    this._lastHitActionId=null;
    this._lastDeflectActionId=null;
    this.records.length=0;
  }
  flush(){
    if(this.actionId===null)return null;
    let entry=null;
    if(!this.hitAny&&this.foeKind!==null&&this.bestDist<=this.nearRadius){
      const reason=this.deflected?'deflected'
        :this.skipped?'far-skipped'
        :this.sightBlocked?'sight-blocked'
        :this.defense?'defense'
        :!this.hadWindow?'no-window'
        :'blade-gap';
      entry={
        at:this.now(),
        map:this.mapId,
        actionId:this.actionId,
        state:this.state,
        reason,
        foeKind:this.foeKind,
        foeId:this.foeId,
        foeMode:this.foeMode,
        foeState:this.foeState,
        dXZ:round2(this.bestDist),
        dy:round2(this.dy),
        minGap:this.minGap<Infinity?round3(this.minGap):null,
        aimMatched:this.aimMatched,
        aimTargetKind:this.aimTargetKind,
        pitch:this.minPitch<Infinity?[round2(this.minPitch),round2(this.maxPitch)]:null,
        manual:this.manual,
        airborne:this.airborne,
        blockerId:this.blockerId,
        defense:this.defense,
        player:[round2(this.px),round2(this.py),round2(this.pz)],
        foe:[round2(this.fx),round2(this.fy),round2(this.fz)],
      };
      if(this.records.length>=this.maxRecords)this.records.shift();
      this.records.push(entry);
    }
    this._clearPending();
    return entry;
  }
  noteHit(actionId){
    if(actionId!=null)this._lastHitActionId=actionId;
    if(this.actionId!==null&&(actionId==null||actionId===this.actionId))this.hitAny=true;
  }
  noteDeflect(actionId){
    if(actionId!=null)this._lastDeflectActionId=actionId;
    if(this.actionId!==null&&(actionId==null||actionId===this.actionId))this.deflected=true;
  }
  // Called only when diagnostics are enabled during a player swing frame.
  // Positional arguments avoid per-frame option object allocation.
  observe(mapId,player,result,sample,encounters,navigation,meleeAim,manual=false){
    const id=result?.actionId;
    if(id==null||result.captured||result.staggered||result.guarding||result.shieldPending||result.state==='dodge'){
      this.flush();
      return;
    }
    if(this.actionId!==id){
      this.flush();
      this.actionId=id;
      this.state=result.state??null;
      this.mapId=mapId??null;
      this.manual=!!manual;
      if(this._lastHitActionId===id)this.hitAny=true;
      if(this._lastDeflectActionId===id)this.deflected=true;
    }
    if(result.airborne)this.airborne=true;
    if(this.hitAny||!player?.position||!encounters?.length)return;

    // Pick the nearest living foe within nearRadius without allocating.
    const pp=player.position,limit2=this.nearRadius*this.nearRadius;
    let closest=null,best2=limit2;
    for(let i=0;i<encounters.length;i++){
      const e=encounters[i];
      if(!e?.active||e.corpseGone||!e.brain||e.brain.hp<=0||e.category==='npc'||e.type==='npc'||!e.actor?.position)continue;
      const dx=e.actor.position.x-pp.x,dz=e.actor.position.z-pp.z,d2=dx*dx+dz*dz;
      if(d2<=best2){best2=d2;closest=e;}
    }
    if(!closest)return;

    const dXZ=Math.sqrt(best2),fp=closest.actor.position;
    if(dXZ<this.bestDist){
      this.bestDist=dXZ;
      this.dy=fp.y-pp.y;
      this.px=pp.x;this.py=pp.y;this.pz=pp.z;
      this.fx=fp.x;this.fy=fp.y;this.fz=fp.z;
      this.foeKind=closest.summonKind??closest.regularWolfId??closest.actorDefinitionId??closest.kind??null;
      this.foeId=closest.actorId??closest.id??null;
      this.foeMode=closest.brain.mode??null;
      this.foeState=closest.brain.state??null;
    }
    if(meleeAim){
      if(meleeAim.target===closest)this.aimMatched=true;
      else if(meleeAim.target&&!this.aimTargetKind)this.aimTargetKind=meleeAim.target.summonKind??meleeAim.target.kind??null;
      if(Number.isFinite(meleeAim.pitch)){
        if(meleeAim.pitch<this.minPitch)this.minPitch=meleeAim.pitch;
        if(meleeAim.pitch>this.maxPitch)this.maxPitch=meleeAim.pitch;
      }
    }
    if(closest._far||(closest._ambientSleeping&&closest.ambientUpdatePeriod?.(player)>0))this.skipped=true;
    if(closest.brain.defense)this.defense=closest.brain.defense;

    const contacts=sample?.contacts;
    if(!contacts?.length)return;
    this.hadWindow=true;

    if(navigation&&!navigation.segmentClear(pp,fp,0,true)){
      this.sightBlocked=true;
      if(!this.blockerId&&navigation.segmentObstacles){
        const vx=fp.x-pp.x,vz=fp.z-pp.z,len2=vx*vx+vz*vz;
        let bestClear=Infinity,picked=null;
        for(const o of navigation.segmentObstacles(pp,fp,0)){
          if(o.height<1||o.id?.startsWith?.('dummy-'))continue;
          const t=len2>1e-9?Math.max(0,Math.min(1,((o.x-pp.x)*vx+(o.z-pp.z)*vz)/len2)):0;
          const clear=Math.hypot(pp.x+vx*t-o.x,pp.z+vz*t-o.z)-(o.radius??0);
          if(clear<bestClear){bestClear=clear;picked=o.id??'obstacle';}
        }
        if(picked)this.blockerId=picked;
      }
    }
    const capsules=closest.hurtCapsules?.();
    if(!capsules?.length)return;
    const bladeRadius=sample.bladeRadius??0;
    for(let ci=0;ci<contacts.length;ci++){
      const c=contacts[ci],blade=c.blade??sample.blade;
      if(!blade)continue;
      for(let pi=0;pi<capsules.length;pi++){
        const cap=capsules[pi];
        const gap=Math.sqrt(segmentDistanceSquared(blade[0],blade[1],cap.points[0],cap.points[1]))-cap.radius-bladeRadius;
        if(gap<this.minGap)this.minGap=gap;
      }
    }
  }
  snapshot(){
    return this.records.slice();
  }
}
