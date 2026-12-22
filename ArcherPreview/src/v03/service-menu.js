// What the smith, the herbalist and the innkeeper offer when spoken to (2026-11-26, user): talk first,
// then their services, and always last, ending the talk. The ids are the views
// town-services.openShop() takes ('shop', 'forge'); 'talk' and 'leave' belong to the story.
import {t} from './i18n.js';
// The herbalist's brewing is its own entry, like the smith's tempering (2026-12-02, user): 'brew' opens the
// brewing list alone, and her shop keeps buying and selling.
export const SERVICE_MENUS=Object.freeze({smith:Object.freeze(['shop','forge']),herbalist:Object.freeze(['shop','brew']),innkeeper:Object.freeze(['rest'])});
// Services the story runs itself (no shop window): the innkeeper's night's rest (2026-11-27,
// user: talking to him used to rest at once; now resting is a choice like the shops).
export const STORY_SERVICES=Object.freeze(['rest']);
// pending: a quest or errand line is waiting with this person (the talk entry is marked).
export function serviceMenu(npc,pending=false){
 const services=SERVICE_MENUS[npc];
 if(!services)return null;
 return [{id:'talk',label:t('talk.menu.talk'),mark:!!pending},...services.map(id=>({id,label:t('talk.menu.'+id)})),{id:'leave',label:t('talk.menu.leave')}];
}

// 2026-12-08 (user: the smith's choices were unclear): 1. repair 2. make, then enhance.
export function smithingMenu(){
 return [{id:'repair',label:t('shop.repairGear')},{id:'make',label:t('shop.makeGear')},{id:'forge',label:t('shop.enhanceGear')},{id:'leave',label:t('talk.menu.leave')}];
}

// Sword Instructor Baltan (foster-father): talk + Village Doppelganger Swordsmanship Sparring menu.
export function baltanMenu(pending=false){
 return [{id:'talk',label:t('talk.menu.talk'),mark:!!pending},{id:'duel-doppelganger',label:t('talk.menu.duel-doppelganger')},{id:'leave',label:t('talk.menu.leave')}];
}

export function doppelgangerDifficultyMenu(){
 return [
  {id:'novice',label:t('talk.doppelganger.novice')},
  {id:'beginner',label:t('talk.doppelganger.beginner')},
  {id:'intermediate',label:t('talk.doppelganger.intermediate')},
  {id:'advanced',label:t('talk.doppelganger.advanced')},
  {id:'master',label:t('talk.doppelganger.master')},
  {id:'leave',label:t('talk.menu.leave')},
 ];
}
