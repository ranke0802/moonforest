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
// U42: the hero's head on screen and a world bar's box, in CSS px (estimates; the bar is about 128 x 26).
const HEAD=new Vector3(),HEAD_AT={x:0,y:0},HERO_HEAD=1.5,HEAD_HALF=24,HEAD_ABOVE=30,HEAD_BELOW=20,BAR_HALF=64,BAR_TALL=26,HOLD=10;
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
const placed={x:0,y:0,visible:false,lifted:false};
// head (0.3): the hero's head on screen {x,y}; a bar of a foe farther from the camera than the hero that would
// land on it is drawn above the head instead (stack: how many bars are already there this frame; held: it
// was there last frame, so it leaves only once it is clear by HOLD px).
export function updateBossHealthPosition(scene,encounter,element,projection,{fixed=false,underFeet=false,fadingCorpse=false,head=null,farther=false,stack=0,held=false}={}){
  placed.visible=false;placed.lifted=false;
  if(!encounter?.active||encounter.corpseGone||(!fadingCorpse&&!encounterInCombat(encounter))||encounter.renderVisible===false||encounter.fogVisible===false){element.hidden=true;return placed;}
  if(element.dataset)element.dataset.hud=fixed?'fixed':'world';
  if(fixed){element.hidden=false;element.style.left='';element.style.top='';element.style.transform='translateX(-50%)';return placed;}
  element.style.left='0';element.style.top='0';
  const engine=projection?null:scene.getEngine(),canvas=engine?.getRenderingCanvas();
  const width=canvas?.clientWidth??engine?.getRenderWidth(),height=canvas?.clientHeight??engine?.getRenderHeight();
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
  element.hidden=!visible;
  if(!visible)return placed;
  if(head&&farther){
    const top=y+4,hold=held?HOLD:0;
    if(Math.abs(x-head.x)<BAR_HALF+HEAD_HALF+hold&&top<head.y+HEAD_BELOW+hold&&top+BAR_TALL>head.y-HEAD_ABOVE-hold){y=head.y-HEAD_ABOVE-BAR_TALL-4-stack*(BAR_TALL+2);placed.lifted=true;}
  }
  const transform=underFeet
    ?`translate3d(${x}px,${y+4}px,0) translateX(-50%) scale(var(--v03-ui,1))`
    :`translate3d(${x}px,${y+8}px,0) translateX(-50%)`;
  if(element.style.transform!==transform)element.style.transform=transform;
  placed.x=x;placed.y=y;placed.visible=true;return placed;
}

// update() helpers: the options object updateBossHealthPosition destructures at once, a NaN-aware equality,
// and the per-item step over the bars not listed this frame (Map.forEach: no [id,item] array per entry).
const placeOptions={fixed:false,underFeet:false,fadingCorpse:false,head:null,farther:false,stack:0,held:false};
const same=(a,b)=>a===b||a!==a&&b!==b;
function hideUnlisted(item,id,items){
  if(item.seen===this.frameStamp)return;
  item.element.hidden = true;
  let listed=false;for(let i=0,list=this.frameEncounters;i<list.length;i++)if(list[i].id===id){listed=true;break;}
  if(!listed){if(item.element!==this.template)item.element.remove();items.delete(id);}
}
export class BossHealthBars {
  // showNumbers:false (0.3) hides the "hp / max" figures; the bar alone shows health.
  // yieldToPlayer (0.3, U42): a world bar of a foe behind the hero (farther from the camera) that would land on
  // the hero's head on screen is drawn above the head instead, one above another when there are several
  // (2026-12-04, user: in a fight the names and bars kept fading; until then such a bar faded to 22 %).
  // Estimated boxes, no layout read; class written on change.
  constructor(template,{showNumbers=true,underFeet=false,yieldToPlayer=false}={}) { this.template = template; this.items = new Map(); this.showNumbers = showNumbers; this.underFeet=underFeet; this.yieldToPlayer=yieldToPlayer; }
  update(scene, encounters, projection, {playerPosition}={}) {
    const primary=primaryHealthBoss(encounters,playerPosition??scene.activeCamera?.target,this.primaryId);this.primaryId=primary?.id;
    const eye=this.yieldToPlayer&&projection&&playerPosition?scene.activeCamera?.globalPosition:null;
    let headX=0,headY=0,heroDistance=0,headShown=false;
    if(eye){
      HEAD.set(playerPosition.x,playerPosition.y+HERO_HEAD,playerPosition.z);
      const head=projection.project(HEAD);headShown=head.visible;headX=head.x;headY=head.y;HEAD_AT.x=headX;HEAD_AT.y=headY;
      heroDistance=Vector3.DistanceSquared(eye,playerPosition);
    }
    // A bar listed this frame carries this frame's stamp (was a new Set of ids per frame).
    const stamp=this.frameStamp=(this.frameStamp??0)+1;let anyVisible=false,lifted=0;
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
        element.setAttribute('aria-label', `${tr(boss.displayName??(boss.kind==='goblin'?'고블린':'곰 보스'))} ${boss.number??boss.id} ${tr('체력')}`);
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
        item.text.textContent = `${boss.displayName?tr(boss.displayName)+' · ':encounters.length > 1 && boss.kind !== 'goblin' ? `${tr('곰')} ${boss.number??boss.id} · ` : ''}${boss.brain.hp<=0?tr(boss.kind==='elena'&&boss.phase===1?'광폭화':'격파')+' · ':''}${this.showNumbers?`${boss.brain.hp} / ${boss.brain.maxHp}`:''}`.replace(/ · $/,'');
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
      // The bar's box: centred on x, starting just below y (under the feet) - about 128 x 26 px.
      options.head=eye&&headShown?HEAD_AT:null;options.farther=!!eye&&Vector3.DistanceSquared(eye,boss.actor.position)>heroDistance;options.stack=lifted;options.held=item.behind===true;
      const at=updateBossHealthPosition(scene, boss, item.element, projection,options),behind=at.lifted;
      if(behind)lifted++;
      if((item.behind===true)!==behind){item.behind=behind;item.element.classList.toggle('is-lifted',behind);}
    }
    this.frameEncounters=encounters;this.items.forEach(hideUnlisted,this);this.frameEncounters=null;
    if (!anyVisible) this.template.hidden = true;
  }
}
