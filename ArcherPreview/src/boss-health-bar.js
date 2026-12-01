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
const HEAD=new Vector3(),HERO_HEAD=1.5,HEAD_HALF=24,HEAD_ABOVE=30,HEAD_BELOW=20,BAR_HALF=64,BAR_TALL=26;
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
  const transform=underFeet
    ?`translate3d(${x}px,${y+4}px,0) translateX(-50%) scale(var(--v03-ui,1))`
    :`translate3d(${x}px,${y+8}px,0) translateX(-50%)`;
  if(element.style.transform!==transform)element.style.transform=transform;
  placed.x=x;placed.y=y;placed.visible=true;return placed;
}

export class BossHealthBars {
  // showNumbers:false (0.3) hides the "hp / max" figures; the bar alone shows health.
  // yieldToPlayer (0.3, U42): a world bar of a foe behind the hero (farther from the camera) that lands on
  // the hero's head on screen fades while it does. Estimated boxes, no layout read; class written on change.
  constructor(template,{showNumbers=true,underFeet=false,yieldToPlayer=false}={}) { this.template = template; this.items = new Map(); this.showNumbers = showNumbers; this.underFeet=underFeet; this.yieldToPlayer=yieldToPlayer; }
  update(scene, encounters, projection, {playerPosition}={}) {
    const primary=primaryHealthBoss(encounters,playerPosition??scene.activeCamera?.target,this.primaryId);this.primaryId=primary?.id;
    const eye=this.yieldToPlayer&&projection&&playerPosition?scene.activeCamera?.globalPosition:null;
    let headX=0,headY=0,heroDistance=0,headShown=false;
    if(eye){
      HEAD.set(playerPosition.x,playerPosition.y+HERO_HEAD,playerPosition.z);
      const head=projection.project(HEAD);headShown=head.visible;headX=head.x;headY=head.y;
      heroDistance=Vector3.DistanceSquared(eye,playerPosition);
    }
    const visible = new Set();
    for (const boss of encounters) {
      let item=this.items.get(boss.id);
      const fadingCorpse=this.yieldToPlayer&&boss.brain?.hp<=0&&item&&!item.element.hidden;
      if(!boss.active||boss.corpseGone||(!fadingCorpse&&!encounterInCombat(boss)))continue;
      visible.add(boss.id);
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
      const snapshot = `${boss.brain.hp}:${boss.brain.maxHp}:${boss.brain.label}:${boss.brain.mode}:${boss.brain.stagger > 0}:${encounters.length}`;
      if (item.snapshot !== snapshot) {
        item.snapshot = snapshot;
        item.progress.max = boss.brain.maxHp; item.progress.value = boss.brain.hp;
        item.text.textContent = `${boss.displayName?tr(boss.displayName)+' · ':encounters.length > 1 && boss.kind !== 'goblin' ? `${tr('곰')} ${boss.number??boss.id} · ` : ''}${boss.brain.hp<=0?tr(boss.kind==='elena'&&boss.phase===1?'광폭화':'격파')+' · ':''}${this.showNumbers?`${boss.brain.hp} / ${boss.brain.maxHp}`:''}`.replace(/ · $/,'');
        item.state.textContent = boss.brain.label;
        item.element.dataset.state = boss.brain.stagger > 0 ? 'stagger' : boss.brain.mode;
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
      const at=updateBossHealthPosition(scene, boss, item.element, projection,{fixed:boss===primary,underFeet:this.underFeet,fadingCorpse});
      if(eye){
        // The bar's box: centred on x, starting just below y (under the feet) - about 128 x 26 px.
        const top=at.y+4,behind=at.visible&&headShown&&Math.abs(at.x-headX)<BAR_HALF+HEAD_HALF&&top<headY+HEAD_BELOW&&top+BAR_TALL>headY-HEAD_ABOVE&&Vector3.DistanceSquared(eye,boss.actor.position)>heroDistance;
        if(item.behind!==behind){item.behind=behind;item.element.classList.toggle('is-behind',behind);}
      }else if(item.behind){item.behind=false;item.element.classList.remove('is-behind');}
    }
    for (const [id, item] of this.items) if (!visible.has(id)) {
      item.element.hidden = true;
      if(!encounters.some(boss=>boss.id===id)){if(item.element!==this.template)item.element.remove();this.items.delete(id);}
    }
    if (!visible.size) this.template.hidden = true;
  }
}
