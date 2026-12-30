import {setHidden} from './dom-write.js';
import {canvasCss} from './canvas-size.js';
import { Vector3 } from '@babylonjs/core';
import { projectBossHealth } from './boss-health-bar.js';
import {markerScreenAngle} from './combat-readability.js';
import {playerDimensions} from './player-dimensions.js';
import {tr} from './v03/i18n.js';
import {lowBeat} from './v03/quiet-motion.js';

export class PlayerHealthBar {
  constructor(label) {
    this.element = document.createElement('section');
    this.element.id = 'player-hud';
    this.element.className = 'player-hud';
    this.element.dataset.hud='fixed';
    this.element.setAttribute('aria-label', tr('플레이어 체력'));
    this.element.hidden = true;
    this.progress = document.createElement('progress');
    this.progress.setAttribute('aria-label', tr('플레이어 HP'));
    this.stamina=document.createElement('progress');this.stamina.id='player-stamina';
    this.stamina.setAttribute('aria-label',tr('플레이어 스태미나'));this.stamina.max=100;this.stamina.value=100;
    this.label = label;
    this.element.append(this.progress,this.stamina,label);
    document.querySelector('#app').append(this.element);
    this.anchor = new Vector3();
    this.foot=new Vector3();this.forward=new Vector3(0,0,1);this.direction=new Vector3();this.tip=new Vector3();
    this.marker=document.createElement('div');this.marker.className='player-ground-marker';this.marker.hidden=true;this.marker.setAttribute('aria-hidden','true');
    this.arrow=document.createElement('i');this.marker.append(this.arrow);this.element.parentElement.append(this.marker);
  }
  update(scene, state, projection) {setHidden(this.marker,!this.draw(scene,state,projection));}
  // True when the ground marker is to be seen this frame.
  draw(scene, { visible, actor, head, hp, maxHp, stamina=100, maxStamina=100, marker }, projection) {
    if (!visible || !actor) { setHidden(this.element,true); return false; }
    const value = Math.max(0, Math.min(maxHp, hp));
    // The snapshot text is rebuilt only when value or maxHp changed (NaN-aware): the same text and test as before.
    if (!this.snapshotParts || !(value === this.snapshotValue || value !== value && this.snapshotValue !== this.snapshotValue) || !(maxHp === this.snapshotMax || maxHp !== maxHp && this.snapshotMax !== this.snapshotMax)) {
    this.snapshotParts = true; this.snapshotValue = value; this.snapshotMax = maxHp;
    const snapshot = `${value}/${maxHp}`;
    if (snapshot !== this.snapshot) {
      this.snapshot = snapshot;
      this.progress.max = maxHp;
      this.progress.value = value;
      this.label.textContent = `HP ${value} / ${maxHp}`;
      this.element.dataset.low = String(value / maxHp <= .3);
      lowBeat(this.element,value / maxHp <= .3);
    }
    }
    const staminaMax=Number.isFinite(maxStamina)&&maxStamina>0?maxStamina:100;
    const staminaValue=Math.max(0,Math.min(staminaMax,Number.isFinite(stamina)?stamina:staminaMax));
    if(staminaValue!==this.staminaValue||staminaMax!==this.staminaMax){
      this.staminaValue=staminaValue;this.staminaMax=staminaMax;this.stamina.max=staminaMax;this.stamina.value=staminaValue;
      // Nearly spent (0.3 colours it, v03.css): written only when the state flips.
      const tired=staminaValue/staminaMax<.25;if(tired!==this.tired){this.tired=tired;this.element.dataset.tired=String(tired);}
    }
    setHidden(this.element,false);
    // A marker is opt-in only with a positive structure line-of-sight check.
    // A missing callback/result never turns this into a through-wall locator.
    if(!marker?.enabled||marker.clearToPlayer!==true||value<=0)return false;
    this.foot.copyFrom(actor.position);if(Number.isFinite(marker.groundY))this.foot.y=marker.groundY;this.foot.y+=.06;
    const css=projection?null:canvasCss(scene.getEngine()),project=point=>projection?projection.project(point):projectBossHealth(scene,point,css.width,css.height);
    const point=project(this.foot);if(!point.visible)return false;const foot={x:point.x,y:point.y};
    actor.getDirectionToRef(this.forward,this.direction);this.direction.normalize();
    const length=playerDimensions(actor).markerLength;
    this.tip.copyFrom(this.foot).addInPlaceFromFloats(this.direction.x*length,this.direction.y*length,this.direction.z*length);
    const tip=project(this.tip);if(!tip.visible)return false;const angle=markerScreenAngle(foot,tip);if(angle===null)return false;
    const transform=`translate3d(${foot.x}px,${foot.y}px,0) translate(-50%,-50%)`;
    if(this.marker.style.transform!==transform)this.marker.style.transform=transform;
    const rotate=`rotate(${angle}rad)`;if(this.arrow.style.transform!==rotate)this.arrow.style.transform=rotate;
    return true;
  }
  dispose(){lowBeat(this.element,false);this.marker.remove();this.element.remove();}
}
