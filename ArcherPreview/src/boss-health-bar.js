import {setHidden,setStyle} from './dom-write.js';
import {canvasCss} from './canvas-size.js';
import { Matrix, Vector3 } from '@babylonjs/core';
import {primaryHealthBoss,encounterInCombat} from './combat-readability.js';
import {tr} from './v03/i18n.js';

// CSS coordinates, independent of render resolution / device pixel ratio.
export function projectBossHealth(scene,position,width,height){
  const engine=scene.getEngine(),renderWidth=engine.getRenderWidth(),renderHeight=engine.getRenderHeight();
  const p=Vector3.Project(position,Matrix.Identity(),scene.getTransformMatrix(),scene.activeCamera.viewport.toGlobal(renderWidth,renderHeight));
  return {x:p.x*width/renderWidth,y:p.y*height/renderHeight,visible:p.z>=0&&p.z<=1&&p.x>=0&&p.x<=renderWidth&&p.y>=0&&p.y<=renderHeight};
}

const PAWS=['fore.L.paw','fore.R.paw','hind.L.paw','hind.R.paw'];
const FEET=['Foot.L','Foot.R'];
const CHAPTER_GOBLIN_FEET=[...FEET,'Toe.L','Toe.R'];
const MIXAMO_FEET=['mixamorig:LeftFoot','mixamorig:RightFoot'];
const GOBLIN_FEET=[...MIXAMO_FEET,'mixamorig:LeftToeBase','mixamorig:RightToeBase','mixamorig:LeftToe_End','mixamorig:RightToe_End'];

function footJoints(encounter){
  if(encounter.model?.soleVertices)return CHAPTER_GOBLIN_FEET;
  if(encounter.nodes[PAWS[0]])return PAWS;
  if(encounter.nodes[FEET[0]])return FEET;
  return encounter.kind==='goblin'?GOBLIN_FEET:MIXAMO_FEET;
}

// Where the last world-following bar was drawn (CSS px; visible false when none). Reused, frame path.
const placed={x:0,y:0,visible:false};
export function updateBossHealthPosition(scene,encounter,element,projection,{fixed=false,underFeet=false,fadingCorpse=false}={}){
  placed.visible=false;
  if(!encounter?.active||encounter.corpseGone||(!fadingCorpse&&!encounterInCombat(encounter))||encounter.renderVisible===false||encounter.fogVisible===false){setHidden(element,true);return placed;}
  const hud=fixed?'fixed':'world';if(element.dataset&&element.dataset.hud!==hud)element.dataset.hud=hud;
  if(fixed){setHidden(element,false);setStyle(element.style,'left','');setStyle(element.style,'top','');setStyle(element.style,'transform','translateX(-50%)');return placed;}
  setStyle(element.style,'left','0');setStyle(element.style,'top','0');
  const engine=projection?null:scene.getEngine(),canvas=engine?.getRenderingCanvas();
  const css=canvas?canvasCss(engine):null,width=css?.width??engine?.getRenderWidth(),height=css?.height??engine?.getRenderHeight();
  const position=underFeet?encounter.actor.position:(encounter.healthBarPosition?.()??encounter.actor.position);
  const p=projection?projection.project(position):projectBossHealth(scene,position,width,height);
  let {x,y,visible}=p;
  // Prefer the skinned soles when available; other rigs use their rendered joints.
  if(underFeet&&encounter.nodes){
    const nodes=encounter.nodes,surface=encounter.healthFootprint?.();
    const feet=surface??footJoints(encounter);
    let left=Infinity,right=-Infinity,bottom=-Infinity;
    for(const foot of feet){
      const sole=surface?foot:nodes[foot]?.getAbsolutePosition();if(!sole)continue;
      const point=projection?projection.project(sole):projectBossHealth(scene,sole,width,height);
      if(!point.visible)continue;
      left=Math.min(left,point.x);right=Math.max(right,point.x);bottom=Math.max(bottom,point.y);
    }
    if(right>=left){x=(left+right)/2;y=bottom;visible=true;}
  }
  setHidden(element,!visible);
  if(!visible)return placed;
  const transform=underFeet
    ?`translate3d(${x}px,${y+4}px,0) translateX(-50%) scale(var(--v03-ui,1))`
    :`translate3d(${x}px,${y+8}px,0) translateX(-50%)`;
  if(element.style.transform!==transform)element.style.transform=transform;
  placed.x=x;placed.y=y;placed.visible=true;return placed;
}

// update() helpers: the options object updateBossHealthPosition destructures at once, a NaN-aware equality,
// and the per-item step over the bars not listed this frame (Map.forEach: no [id,item] array per entry).
const placeOptions={fixed:false,underFeet:false,fadingCorpse:false};
const same=(a,b)=>a===b||a!==a&&b!==b;
function hideUnlisted(item,id,items){
  if(item.seen===this.frameStamp)return;
  setHidden(item.element,true);
  let listed=false;for(let i=0,list=this.frameEncounters;i<list.length;i++)if(list[i].id===id){listed=true;break;}
  if(!listed){if(item.element!==this.template)item.element.remove();items.delete(id);}
}
export class BossHealthBars {
  // showNumbers:false (0.3) hides the "hp / max" figures; the bar alone shows health.
  // yieldToPlayer (0.3): a dead foe's bar fades with its body and goes when the body is gone. That is all it does
  // now. A bar of a living foe stays where it is, at full strength (2026-12-05, user: "no moving the bar about,
  // no see-through in a fight; see-through only when the monster dies"). U42 (11-29) had faded a bar that landed
  // on the hero's head to 22 %, and 12-04 had drawn it above the head instead; both are gone.
  constructor(template,{showNumbers=true,underFeet=false,yieldToPlayer=false}={}) { this.template = template; this.items = new Map(); this.showNumbers = showNumbers; this.underFeet=underFeet; this.yieldToPlayer=yieldToPlayer; }
  update(scene, encounters, projection, {playerPosition}={}) {
    const primary=primaryHealthBoss(encounters,playerPosition??scene.activeCamera?.target,this.primaryId);this.primaryId=primary?.id;
    // A bar listed this frame carries this frame's stamp (was a new Set of ids per frame).
    const stamp=this.frameStamp=(this.frameStamp??0)+1;let anyVisible=false;
    for (let e=0;e<encounters.length;e++) {
      const boss=encounters[e];
      let item=this.items.get(boss.id);
      const fadingCorpse=this.yieldToPlayer&&boss.brain?.hp<=0&&item&&!item.element.hidden;
      if(!boss.active||boss.corpseGone||(!fadingCorpse&&!encounterInCombat(boss)))continue;
      anyVisible=true;
      if (!item) {
        const element = boss.id === 1 ? this.template : this.template.cloneNode(true);
        if (boss.id !== 1) {
          element.id = `boss-hud-${boss.id}`;
          for (const child of element.querySelectorAll('[id]')) child.id += `-${boss.id}`;
          this.template.parentElement.append(element);
        }
        element.style.left='0';element.style.top='0';
        element.dataset.bossId = String(boss.id);
        const minor=boss.regularWolfId||(this.underFeet&&boss.minorEnemy&&boss.kind.startsWith('goblin-'));
        element.dataset.kind = minor?'monster':boss.kind;
        element.setAttribute('aria-label', `${tr(boss.displayName??(boss.kind==='goblin'?'고블린':'그리즐리 베어'))} ${boss.number??boss.id} ${tr('체력')}`);
        item = { element, progress: element.querySelector('progress'), state: element.querySelector('.sr-only'), text: element.querySelector('span:last-child') };
        item.progress.setAttribute('aria-label', tr(minor?'일반 몬스터 체력':boss.kind === 'goblin' ? '고블린 체력' : '보스 체력'));
        this.items.set(boss.id, item);
      }
      item.seen=stamp;
      // The snapshot text is rebuilt only when one of its six parts changed (same text, same test).
      const hp=boss.brain.hp,maxHp=boss.brain.maxHp,label=boss.brain.label,mode=boss.brain.mode,stagger=boss.brain.stagger > 0,count=encounters.length;
      if(!item.parts||!same(item.partHp,hp)||!same(item.partMax,maxHp)||item.partLabel!==label||item.partMode!==mode||item.partStagger!==stagger||item.partCount!==count){
      item.parts=true;item.partHp=hp;item.partMax=maxHp;item.partLabel=label;item.partMode=mode;item.partStagger=stagger;item.partCount=count;
      const snapshot = `${hp}:${maxHp}:${label}:${mode}:${stagger}:${count}`;
      if (item.snapshot !== snapshot) {
        item.snapshot = snapshot;
        item.progress.max = boss.brain.maxHp; item.progress.value = boss.brain.hp;
        const defeatTag=boss.brain.hp<=0&&(this.showNumbers||(boss.kind==='elena'&&boss.phase===1))?tr(boss.kind==='elena'&&boss.phase===1?'광폭화':'격파')+' · ':'';
        item.text.textContent = `${boss.displayName?tr(boss.displayName)+' · ':encounters.length > 1 && boss.kind !== 'goblin' ? `${tr('곰')} ${boss.number??boss.id} · ` : ''}${defeatTag}${this.showNumbers?`${boss.brain.hp} / ${boss.brain.maxHp}`:''}`.replace(/ · $/,'');
        item.state.textContent = boss.brain.label;
        item.element.dataset.state = boss.brain.stagger > 0 ? 'stagger' : boss.brain.mode;
      }
      }
      if(this.yieldToPlayer){
        const opacity=boss.brain.hp<=0?(boss.death?.opacity??1):1;
        if(item.opacity!==opacity){
          item.opacity=opacity;
          if(opacity<1){
            item.element.style.setProperty('--corpse-opacity',String(opacity));
            item.element.dataset.fading='';
          }else{
            item.element.style.removeProperty('--corpse-opacity');delete item.element.dataset.fading;
          }
        }
      }
      this.decorate?.(item.element,boss);
      const options=placeOptions;options.fixed=boss===primary;options.underFeet=this.underFeet;options.fadingCorpse=fadingCorpse;
      updateBossHealthPosition(scene, boss, item.element, projection,options);
    }
    this.frameEncounters=encounters;this.items.forEach(hideUnlisted,this);this.frameEncounters=null;
    if (!anyVisible) setHidden(this.template,true);
  }
}
