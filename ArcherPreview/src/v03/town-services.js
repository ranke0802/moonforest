import {createTownEconomy} from './town-economy.js';
import {TOWN_ITEMS,BOOSTS,cloakChoiceOfItem,itemName,gearName,itemNote,itemUsage,boostText} from './town-items.js';
import {chooseCloak,cloakChoice} from './cloak-choice.js';
import {t} from './i18n.js';
import {monsterExperience,levelHp,levelAttack} from './character-progression.js';
import {FINISH_XP} from './combat-feel.js';
import {createTownTreasure} from './town-treasure.js';
import {createWeaponConditionHud} from './weapon-condition-hud.js';
import {createPotionHud} from './potion-hud.js';
import {LEDGER_PERSON,personName} from './party-gear.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {SMITHY} from './village-works.js';

// random: the economy's dice (temper wear, blessed crafting); tests fix it.
export function setupTownServices({root,world,wallet,legacy,player,battle,controls,appearance,getWarriorMeshes,canInteract,onPause,notify,sound,usePotion,canOpenPotionPicker,onPotionLayout,onLevelUp=null,random=Math.random}){
 const economy=createTownEconomy(wallet,{...legacy(),...(world.gameplayV03?{cloak:cloakChoice()}:null)},{random}),win=root.ownerDocument.defaultView;
 const healthHud=root.querySelector('#player-hud'),durabilityHud=healthHud?createWeaponConditionHud(healthHud):null;
 const xpBar=healthHud?root.ownerDocument.createElement('progress'):null;
 if(xpBar){xpBar.id='player-experience';xpBar.max=1;xpBar.value=0;healthHud.append(xpBar);}
 let shop=null,generation=0,disposed=false,wasPlaying=false,lastGear=null,dressed=null,appliedTo=null,treasure=null,levelBonus=0;
 const items=()=>economy.state;
 // Elena is played: the sword by the health bar is not hers (party-gear.js). Checked every tick, written when hands change.
 let bladeShown=true;
 function syncDurability(){
  bladeShown=world.v03?.party?.casting!==true;
  if(durabilityHud){const id=bladeShown?items().equipped.sword:null;durabilityHud.update(id,id?economy.gear(id):null);}
 }
 // In a chapter played by two whatever is bought or found is Joachim's to wear. null: one person's chapter; false: he is not there.
 function wearer(){const party=world.v03?.party;return party?.on?party.members.includes(LEDGER_PERSON)?personName(LEDGER_PERSON):false:null;}
 // The worn sword's and shield's ink in their crafted quality's colour (2026-12-08, user: the soft green,
 // red and gold frames also on the worn gear and in the status window, which shows the same meshes).
 // Their outline hulls take it through character-outlines.js outlineTint; plain and lower keep the ink.
 // Checked every tick by identity (no allocation); written only when the mesh or the quality changes.
 const QUALITY_INK=Object.freeze({sharp:Color3.FromHexString('#4fae5c'),excellent:Color3.FromHexString('#c4483d'),legendary:Color3.FromHexString('#e0b232')});
 const inked={sword:{mesh:null,ink:null},shield:{mesh:null,ink:null}};
 function inkWorn(){
  const e=appearance(),s=items();if(!e?.slots)return;
  for(const slot of ['sword','shield']){
   const mesh=e.slots[slot]?.mesh,ink=QUALITY_INK[s.condition[s.equipped[slot]]?.quality]??null,seen=inked[slot];
   if(!mesh||mesh.isDisposed?.()||(seen.mesh===mesh&&seen.ink===ink))continue;
   seen.mesh=mesh;seen.ink=ink;
   const shells=mesh.getChildMeshes(true);
   for(let i=0;i<shells.length;i++){
    const shell=shells[i];if(!shell.metadata?.moonforestOutline)continue;
    const metadata={...shell.metadata};if(ink)metadata.outlineTint=ink;else delete metadata.outlineTint;shell.metadata=metadata;
   }
  }
 }
 function syncShieldMeshVisibility(e,equipped){
  const shieldMesh=e?.slots?.shield?.mesh;
  if(!shieldMesh||shieldMesh.isDisposed?.())return;
  const visible=Boolean(equipped);
  shieldMesh.setEnabled(visible);
  for(const child of shieldMesh.getChildMeshes?.(true)??[])child.setEnabled(visible);
  const root=shieldMesh.parent?.parent??shieldMesh.parent;
  for(const node of root?.getDescendants?.(false)??[]){
   if(node!==shieldMesh&&!node.isDisposed?.()&&/^Shield_/.test(node.name??''))node.setEnabled(visible);
  }
 }
 // Sword, shield and cloak on the model that is there. The load asks for it while she is still behind the cover (main.js loadCharacter), so that shape and painting are there when it goes; everything else of apply() comes when play or the title begins.
 let cloakSynced=null,manualCloak=false;
 function syncCloak(s,force=false){
  if(world.v03?.party?.on)return;
  if(world.gameplayV03||world.newRika){
   economy.ensureCloaks(cloakChoice());
   s=items();
  }
  const urlCloak=(()=>{try{return new URLSearchParams(win?.location?.search??'').get('cloak');}catch{return null;}})();
  const desired=cloakChoiceOfItem(s.equipped.cloak);
  if((force||!urlCloak)&&(world.gameplayV03||world.newRika||force)&&cloakSynced!==desired){
   cloakSynced=desired;
   chooseCloak(desired);
  }
  const royal=world.royalCape;
  if(royal?.portraitMeshes){
   const on=Boolean(s.equipped.cloak);
   for(const m of royal.portraitMeshes)if(m&&!m.isDisposed?.())m.setEnabled(on);
  }
 }
 function putOn(){
  // At the title it is the longsword in both hands, whatever the record wears (user 2026-12-24); play puts its own things on again.
  const title=world.v03?.titleFight===true,e=appearance();
  syncCloak(items(),manualCloak);
  const s=items(),sword=TOWN_ITEMS[title&&TOWN_ITEMS[s.equipped.sword]?.profile?.startsWith?.('trophy:')?'field-sword':s.equipped.sword],shield=!title&&s.equipped.shield?TOWN_ITEMS[s.equipped.shield]:null;
  const gearKey=`${s.equipped.sword}/${s.equipped.shield??'none'}/${s.equipped.cloak??'none'}${title?'/title':''}`;
  if(e&&(lastGear!==gearKey||dressed!==e)){
   e.selectTrophy(sword.finish,sword.profile);
   if(shield)e.select('shield',shield.finish);
   syncShieldMeshVisibility(e,!!shield&&!shield.chain);
   lastGear=gearKey;dressed=e;
  }
  return title;
 }
 function apply(){
  const title=putOn(),e=appearance(),s=items();if(e)appliedTo=e;
  // The shield slot may hold the Chain of Light (boot.js, light-chain.js) or be unequipped (null -> enables Swordsmanship mode).
  world.v03?.setOffhand?.(title?null:s.equipped.shield??null);
  const progress=economy.progression;syncExperience(progress);levelBonus=levelAttack(progress.level);
  const b=battle();if(b){b.combat.defense=economy.defense;fitHealth(b.combat,progress.level);}
  const c=controls();
  if(c){
   c.staminaRecoveryScale=economy.regen;
   c.greatAttackLevel=s.progression.skills.greatAttack;
   c.doubleJumpLevel=s.progression.skills.doubleJump??0;
   world.v03?.prepareGreatAttack?.(c.greatAttackLevel);
   c.swordWaveLevel=s.progression.skills.swordWave??0;
   world.v03?.prepareSwordWave?.(c.swordWaveLevel);
  }
  syncDurability();inkWorn();
 }
 // Maximum health from the level (character-progression.js); a higher maximum adds the difference to
 // the current health, a lower one (a new record) only clamps it.
 function fitHealth(combat,level){
  const max=levelHp(level);if(!(combat.maxHp>0))return;
  if(combat.maxHp===max){if(combat.hp>max)combat.hp=max;return;}
  const grow=max-combat.maxHp;combat.maxHp=max;
  combat.hp=grow>0&&combat.hp>0?Math.min(max,combat.hp+grow):Math.min(combat.hp,max);
 }
 // xpRatio: how far into the current level the bar stood at the last gain (the banner fills from it).
 let xpRatio=null;
 const ratioOf=p=>p.nextXp?p.xp/p.nextXp:1;
 function syncExperience(progress){
  xpRatio=ratioOf(progress);
  if(xpBar){xpBar.value=xpRatio;xpBar.setAttribute('aria-label',t('char.progressXp'));}
 }
 function announceLevel(previous){
  const p=economy.progression,level=p.level,fromRatio=xpRatio??0;syncExperience(p);
  if(level<=previous)return;
  apply();
  const hp=levelHp(level)-levelHp(previous),attack=levelAttack(level)-levelAttack(previous);
  // 0.3 level-up moment (reward-celebration.js); the old message when nothing takes it.
  if(onLevelUp?.({level,points:level-previous,cap:p.cap,ratio:xpRatio,fromRatio,hp,attack})!==true)notify(t('reward.levelUp',{level}));
 }
 function canDrink(slot=items().selectedQuickSlot){
  const b=battle(),s=items(),id=s.quickSlots[slot];if(!b||b.loading||b.grab?.active||!b.playerAlive||b.playerHp<=0||!s.bag[id])return false;
  if(id==='potion')return b.playerHp<b.playerMaxHp&&!b.potions.active;
  if(BOOSTS[id]?.heal)return (b.playerHp<b.playerMaxHp&&!b.potions.active)||s.boost<=0;
  return s.boost<=0;
 }
 function bag(){
  const s=items(),equipment=[];
  // Keep a depleted registration editable until the player removes it.
  for(const id of new Set([...Object.keys(s.bag),...s.quickSlots.filter(Boolean)])){
   const it=TOWN_ITEMS[id],count=s.bag[id]??0;if(!it)continue;
   const row={id,name:it.slot?gearName(id,s.condition[id]?.blessed===true,s.condition[id]?.quality):itemName(id),type:it.type,icon:id,quantity:count,
    worn:!!it.slot&&s.equipped[it.slot]===id,slot:it.slot,tradeId:id,quick:it.quick,quickSlot:it.quick?s.quickSlots.indexOf(id):-1};
   if(it.slot&&!it.cosmetic){
    const gear=economy.gear(id);row.level=gear.level;if(gear.quality)row.quality=gear.quality;if(!it.chain)row.forgeGrades=s.condition[id]?.grades??'';row.broken=gear.hp===0;
    row.stat=it.slot==='sword'?'attack':'defense';row.value=gear[row.stat];
    row.delta=row.value-(it.slot==='sword'?economy.attack:economy.gear(s.equipped[it.slot])?.defense??0);
    if(gear.level)row.name+=' +'+gear.level;
    row.note=t('char.durability',{hp:gear.hp,max:gear.max})+(it.usage?' · '+itemUsage(id):'');
   }else if(it.cosmetic){
    row.cosmetic=true;row.note=itemNote(id)??'';
   }else row.note=itemNote(id)??t('char.materialNote');
   equipment.push(row);
  }
  return equipment;
 }
 function flush(){economy.flush();}
 const onVisibility=()=>{if(root.ownerDocument.hidden)flush();};
 win.addEventListener('pagehide',flush);root.ownerDocument.addEventListener('visibilitychange',onVisibility);
 const potionButton=root.querySelector('#potion-button');
 const potionHud=usePotion&&potionButton?createPotionHud({root,button:potionButton,read:items,canDrink,use:usePotion,canOpen:canOpenPotionPicker,
  select:slot=>economy.selectQuickSlot(slot),onPause,onLayout:onPotionLayout}):null;
 function reset(keepOld){generation++;xpRatio=null;shop?.close();potionHud?.clear();treasure?.clear();economy.reset(keepOld?legacy():{});lastGear=null;cloakSynced=null;manualCloak=false;wasPlaying=false;apply();}
 // A sword or shield on the ground is the real piece (drop-looks.js): an owned copy from the equipment.
 const gearPiece=id=>{const item=TOWN_ITEMS[id],gear=appearance();return item&&gear?.piece?gear.piece(item.slot,item.finish,item.profile):null;};
 function getTreasure(){return treasure??=createTownTreasure({root,world,economy,player,canInteract,sound,gear:gearPiece,equip:id=>equipGear(id),wearer});}
 function equipGear(id){if(!economy.equip(id))return false;if(TOWN_ITEMS[id]?.slot==='cloak'){manualCloak=true;cloakSynced=null;}apply();sound('equip');return true;}
 function unequipGear(slot){if(!economy.unequip(slot))return false;if(slot==='cloak'){manualCloak=true;cloakSynced=null;}apply();sound('equip');return true;}
 // The 3D smith's bench: the game's scene and camera, and the piece: the worn mesh when it is
 // the one worn; other swords and shields borrow the same source used for equipment drops.
 function forgeStage(){
  const scene=world.scene,camera=world.camera,canvas=scene?.getEngine?.()?.getRenderingCanvas?.();
  if(!scene||scene.isDisposed||!camera||!canvas)return null;
  // The village's own smithy round the bench (forge-smithy.js), where it stands loaded, and the smith by his fire.
  const mesh=world.villageRenderRecords?.find(record=>record.placement?.id===SMITHY.id)?.meshes?.[0]??null;
  const smithy=mesh&&!mesh.isDisposed?.()?{mesh,smith:world.v03?.story?.castVisual?.('smith')??null}:null;
  return {scene,camera,canvas,smithy,warriorMeshes:getWarriorMeshes?.()??[],piece(id){
   const item=TOWN_ITEMS[id],slot=item?.slot,gear=appearance(),worn=gear?.slots?.[slot]?.mesh;
   if((slot==='sword'||slot==='shield')&&items().equipped[slot]===id&&worn?.geometry)return {mesh:worn};
   if((slot==='sword'||slot==='shield')&&gear?.piece)return gear.piece(slot,item.finish,item.profile).catch(error=>{console.warn('[Forge bench] piece unavailable',id,error);return null;});
   return null;
  }};
 }
 const initial=economy.progression;syncExperience(initial);
 const initialCombat=battle()?.combat;if(initialCombat)fitHealth(initialCombat,initial.level);
 return {economy,bag,canDrink,apply,putOn,
  prepareDrops(){return getTreasure().prepare?.()??Promise.resolve();},
  collectGold(amount){getTreasure().collectGold(amount);},
  noticeReward(text){return getTreasure().noticeReward(text);},
  updatePotionHud(playing,unlocked){potionHud?.update(playing,unlocked);},
  get remaining(){const s=items();return s.bag[s.quickSlots[s.selectedQuickSlot]]??0;},
  // The potion choice strip is not a pause (potion-hud.js): only the shop counts as open.
  get open(){return !!shop?.open;},
  get potionChoicesOpen(){return !!potionHud?.open;},
  // The world waits while the shop is open, the sound does not (Astra 0018, 2026-11-29: a purchase's chime and the
  // forge's fire): main.js syncPlayback() leaves the shop out of the windows that stop it (tests/v03-sfx-extra.test.js).
  get armorDefense(){return economy.gear(items().equipped.armor)?.defense??0;},
  get equippedFinishes(){const e=items().equipped;return {sword:TOWN_ITEMS[e.sword].finish,shield:e.shield&&TOWN_ITEMS[e.shield]?TOWN_ITEMS[e.shield].finish:null};},
  get shieldSlotEmpty(){return !items().equipped.shield;},
  get shieldWorn(){const id=items().equipped.shield;return !!id&&!TOWN_ITEMS[id]?.chain;},
  get equippedSwordId(){return items().equipped.sword;},
  // What the worn pieces alone are worth, without the level and the training (party-gear.js).
  get worth(){return {attack:economy.attack,defense:economy.defense-items().progression.skills.guardTraining};},
  drink(slot=items().selectedQuickSlot){
   if(!canDrink(slot))return false;
   const b=battle(),id=items().quickSlots[slot],boost=BOOSTS[id];if(!economy.drink(slot))return false;
   if(id==='potion'||boost?.heal){
    if(b.playerHp<b.playerMaxHp&&!b.potions.active){b.potions.remaining=(items().bag[id]??0)+1;b.potions.use(b.playerHp,b.playerMaxHp);}
   }
   if(boost){notify(boostText('item.boosted',id));apply();}
   return true;
  },
  equip(id){return equipGear(id);},
  unequip(slot){return unequipGear(slot);},
  // Only completed durability points need feedback. Repeated contacts of the
  // same swing and the fractional wear between points stay in the economy.
  weaponHit(actionId){
   const id=items().equipped.sword;
   const before=id?economy.gear(id)?.hp:null;
   if(!economy.damageWeapon(actionId))return false;
   syncDurability();
   const after=economy.gear(id);
   if(after){
    const name=gearName(id,after.blessed,after.quality);
    if(after.hp===0){sound('ui_error');notify(t('shop.weaponBroken',{name}));}
    else if(after.max>0&&before!=null&&before/after.max>.2&&after.hp/after.max<=.2){
     // Weapon already surfaces low condition on the weapon HUD (data-low); warn via audio without a mid-fight toast.
     sound('ui_error');
    }
   }
   return true;
  },
  defenseHit(blocked){
   const slot=blocked?'shield':'armor',id=items().equipped[slot];
   const before=id?economy.gear(id)?.hp:null;
   if(!economy.wearDefense(blocked))return false;
   const after=economy.gear(id);
   if(after){
    const name=gearName(id,after.blessed,after.quality);
    if(after.hp===0){sound('ui_error');notify(name+' · '+t('char.repairAtSmith'));}
    else if(after.max>0&&before!=null&&before/after.max>.2&&after.hp/after.max<=.2){
     sound('ui_error');notify(name+' · '+t('char.durability',{hp:after.hp,max:after.max}));
    }
   }
   return true;
  },
  // Diagnostics only: the worn blade after a hit (plain values).
  weaponMark(){const id=items().equipped.sword,w=economy.gear(id);return w?{id,level:w.level,hp:w.hp,max:w.max,attack:w.attack}:null;},
  register:(id,slot)=>economy.register(id,slot),unregister:slot=>economy.unregister(slot),
  grantArmor(id){if(id!=='leather'||items().bag['leather-coat'])return false;
   if(!economy.grant('leather-coat'))return false;if(!items().equipped.armor)economy.equip('leather-coat');apply();return true;},
  addPotions(count){return economy.grant('potion',count)?count:0;},
  rest(){const n=3-(items().bag.potion??0);if(n>0)economy.grant('potion',n);},
  // The sword's attack and the level's (read by main.js for every sampled strike: no allocation).
  get attackPower(){return economy.attack+levelBonus;},
  get equippedSwordName(){const id=items().equipped.sword;return gearName(id,economy.gear(id)?.blessed,economy.gear(id)?.quality);},
  reset,clear(){generation++;shop?.close();potionHud?.clear();treasure?.clear();flush();},
  // view: 'shop' (buy, sell, make) or 'forge' (the smith's bench: repair and temper).
  async openShop(id,view='shop'){
   if(!['smith','herbalist'].includes(id)||!world.v03?.playing||world.mapId!=='village')return;
   const token=generation;const [{createTownShop}]=await Promise.all([import('./town-shop.js'),import('./town-shop.css'),import('./forge-bench.css'),import('./alchemy-bench.css')]);
   if(disposed||generation!==token||!world.v03?.playing||world.mapId!=='village')return;
   shop??=createTownShop({root,economy,onPause,onChange:apply,sound,stage:forgeStage});return shop.show(id,view);
  },
  // The chapter's own start (data/chapter-kits.js); true when it was given now.
  begin(kit){if(!economy.begin(kit))return false;lastGear=null;apply();const b=battle();if(b?.combat)b.combat.hp=b.combat.maxHp;potionHud?.refresh?.();return true;},
  creditQuestExperience(ids,quiet=false,chapter=null){
   const previous=economy.progression.level,gain=economy.creditQuests(ids,quiet,chapter);
   if(gain){if(quiet)apply();else announceLevel(previous);}
   return gain;
  },
  settleQuest(quest,step){
   const previous=economy.progression.level,paid=economy.settleQuest(quest,step);
   if(paid?.armor)apply();if(paid?.xp)announceLevel(previous);return paid;
  },
  defeat(event){
   if(!world.v03?.playing||!event?.position)return;
   let xp=world.v03.story?.replaying?0:monsterExperience(event.kind);
   // A heavy attack's finishing blow earns half again (combat-feel.js).
   if(xp&&world.v03.finishBonus?.(event.kind)===true)xp+=Math.max(4,Math.round(xp*FINISH_XP));
   const previous=xp?economy.progression.level:0;
   // Keep the kill and its random loot in one ledger write. A kill still
   // earns XP when no item rolls or the field has reached its pickup cap.
   if(!getTreasure().defeat(event,xp)&&xp)economy.gainExperience(xp);
   if(xp)announceLevel(previous);
  },
  tick(dt){
   inkWorn();
   if(!world.v03?.playing){if(wasPlaying){treasure?.clear();flush();}wasPlaying=false;return;}
   if(!wasPlaying||appearance()!==appliedTo){wasPlaying=true;apply();}
   if(bladeShown===(world.v03?.party?.casting===true))syncDurability();
   economy.tick(dt);const c=controls();if(c&&c.staminaRecoveryScale!==economy.regen)c.staminaRecoveryScale=economy.regen;
   getTreasure().tick(dt);
  },
  dispose(){disposed=true;generation++;xpBar?.remove();flush();shop?.dispose();potionHud?.dispose();treasure?.dispose();durabilityHud?.dispose();win.removeEventListener('pagehide',flush);root.ownerDocument.removeEventListener('visibilitychange',onVisibility);}
 };
}
