import { Vector3 } from '@babylonjs/core';
// 0.3 spread: a hit on the same target within this many seconds of another one steps aside.
export const SPREAD_RECENT=.45;
const BESIDE=.5; // m squared: over one and the same person
// keepOut (0.3, v03/damage-keep-out.js): moves a number's screen spot {x,y} out of the HUD
// corners. Without it (0.2) numbers sit where their target is, as before.
// spread (0.3): a burst's numbers sit one number-width apart (ch = a digit of the number's own font, so
// no layout read), and a quick follow-up hit on the same target steps aside instead of landing on the
// number still rising. Off (0.2) keeps the old 24px burst offsets.
// criticalLabel: the word before a critical hit's number (0.3: in the player's language); null keeps 'Critical'.
// near (0.3, U53): a number that follows its target starts at the target's damageNumberNear() (just over
// the head or torso) when it has one; 0.2 keeps damageNumberPosition() (well above the body).
// burstStep: px between a heavy combo's numbers. 0.2: 24 (side by side). 0.3: 8, so they overlap like
// single hits and still show there were three (user 2026-11-29: numbers overlap, no row).
export function createDamageNumbers(scene,host,{visibleAt=()=>true,keepOut=null,spread=false,criticalLabel=null,near=false,burstStep=24}={}){
  const critWord=criticalLabel||'Critical';
  const records=[],pool=[],anchor=new Vector3(),spot={x:0,y:0};
  const release=record=>{record.element.remove();pool.push(record.element);};
  return {
    show(position,damage,heavy=false,kind='enemy',burstIndex=0,critical=false,owner=null){
      if(!visibleAt(position))return;
      if(records.length>=24)release(records.shift());
      const element=pool.pop()??document.createElement('span');element.className=`damage-number ${kind}${heavy?' heavy':''}${critical?' critical':''}`;
      element.style.left='0';element.style.top='0';
      element.style.transform='translate(-50%,-100%)';element.style.opacity='1';
      element.style.display='none';const text=critical?`${critWord} ${damage}`:String(damage);element.textContent=text;host.append(element);
      let offsetX=burstIndex?(burstIndex-2)*burstStep:0,shift='';
      if(spread){
        let lane=0;offsetX=0;
        if(burstIndex)lane=burstIndex-2;
        else if(owner){let recent=0;for(let i=0;i<records.length;i++)if(records[i].owner===owner&&records[i].age<SPREAD_RECENT)recent++;lane=recent?(recent%2?1:-1)*Math.ceil(recent/2):0;}
        if(lane)shift=` translateX(${(lane*(text.length+.6)).toFixed(1)}ch)`;
        // What is said over the player has no owner: a "+5" that comes while "BLOCK" still rises stands beside it, not in it (seen by a newcomer, 2026-12-31).
        else if(!burstIndex&&!owner){let aside=0;for(let i=0;i<records.length;i++){const r=records[i];if(!r.owner&&r.age<SPREAD_RECENT&&Vector3.DistanceSquared(r.position,position)<BESIDE)aside=Math.max(aside,(r.element.textContent.length+text.length)/2+.6);}if(aside)shift=` translateX(${aside.toFixed(1)}ch)`;}
      }
      const at=near&&owner?.damageNumberNear?owner.damageNumberNear():position;
      records.push({element,position:at.clone(),owner,brain:owner?.brain,age:0,offsetX,shift,shown:false,opacity:1});
    },
    update(dt,projection){
      if(!records.length)return;
      for(let i=records.length-1;i>=0;i--){
        const r=records[i];r.age+=dt;if(r.age>=1.1){release(r);records.splice(i,1);continue;}
        if(r.owner){
          if(!r.owner.active||r.owner.corpseGone||r.brain!==r.owner.brain){release(r);records.splice(i,1);continue;}
          // Whoever has no place of its own for it keeps the number where it was struck: a number never stops the game.
          const over=near&&r.owner.damageNumberNear?r.owner.damageNumberNear():r.owner.damageNumberPosition?.();if(over)r.position.copyFrom(over);
        }
        anchor.copyFrom(r.position);anchor.y+=r.age*.65;
        const p=projection.project(anchor);
        const shown=!!(p.visible&&visibleAt(r.position));
        if(r.shown!==shown){r.shown=shown;r.element.style.display=shown?'':'none';}
        if(!shown)continue;
        spot.x=p.x;spot.y=p.y;if(keepOut)keepOut.place(spot);
        r.element.style.transform=`translate3d(${spot.x+r.offsetX}px,${spot.y}px,0) translate(-50%,-100%)${r.shift}`;
        const opacity=Math.min(1,(1.1-r.age)/.4);
        if(r.opacity!==opacity){r.opacity=opacity;r.element.style.opacity=String(opacity);}
      }
    },
    clear(){while(records.length)release(records.pop());},
    inspect(){return {active:records.length,pooled:pool.length,created:records.length+pool.length};},
    dispose(){for(const r of records)r.element.remove();for(const element of pool)element.remove();records.length=pool.length=0;},
  };
}
