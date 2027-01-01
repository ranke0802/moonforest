import {statusEquipment} from './status-equipment.js';
import {forgeHistory} from './forge-history.js';
import {bagContents,characterItems,combatSkills,PASSIVE_CELLS,SAINT_BRANCHES,SAINT_PASSIVES,saintSkills,SKILL_BRANCHES,SKILL_COLUMNS,SKILL_OPEN,SLOTS} from './character-menu-data.js';
import {personName} from './party-gear.js';
import {TIP_TEXT} from './data/chapter2/text.js';
import {PASSIVE_LIMITS,SKILL_REFUND_GOLD} from './character-progression.js';
import {swordWaveText} from './sword-wave-data.js';
import {createCharacterPortrait,PORTRAIT_PITCH} from './character-menu-camera.js';
import {createMountPage} from './character-mount-page.js';
import {mountMenuLabels} from './character-mount-locale.js';
import {orbitCamera} from '../input.js';
import {townEquipmentIcon,townItemIcon} from './town-item-art.js';
import {blowText} from './strike-power.js';
import {t,speaker,language,cloneChapter,localizeChapter} from './i18n.js';
import {COMBAT_HINTS,TIPS} from './data/chapter1.js';
import {upgradeSelect} from './custom-picker.js';

// Page, filter and sort values are stable ids; the words come from t() at
// every show(), so a language change at the title applies on the next open.
const LESSONS=Object.freeze({COMBAT_HINTS,TIPS});
const STATUS_ZOOM=1.7;
const SVG='http://www.w3.org/2000/svg';
const ORBIT_KEYS=new Map([['ArrowLeft',[-36,0]],['ArrowRight',[36,0]],['ArrowUp',[0,-36]],['ArrowDown',[0,36]]]);
// Line art for the three skill branches (the mockup's sword, shield and boot).
const BRANCH_ART=Object.freeze({
  // Two blades met.
  parry:['M4 20 18.500 5.500M16 4h4v4','M20 20 5.500 5.500M8 4H4v4M3.500 16.500l4 4M20.500 16.500l-4 4'],
  sword:['M19 3l-9.5 9.5M9 11l4 4M5 19l3.5-3.5M19 3v3l-8 8-3-3 8-8z'],
  shield:['M12 3l7 2.5v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V5.5z','M12 7v9M8.5 11h7'],
  footwork:['M9 4h5v9l5 3v4H9z','M9 16h10'],
  // Elena's: a light with its rays, and two hands laid together.
  light:['M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z','M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1'],
  prayer:['M12 3.5c-1.6 3-2.6 6-2.6 9.2L6 16.5V20h5.2l.8-1.6.8 1.6H18v-3.5l-3.4-3.8c0-3.2-1-6.2-2.6-9.2z','M12 3.5v14.9']
});

export function createCharacterMenu({root,read,equip,equipItem,unequipItem,registerItem,unregisterItem,usePotion,subject,mount,onPause,learnSkill,refundSkills}){
  const doc=root.ownerDocument,win=doc.defaultView;
  const make=(tag,cls='',text='')=>{
    const node=doc.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  function button(text,fn){
    const node=make('button','',text);
    node.type='button';node.addEventListener('click',fn);
    return node;
  }
  const dialog=make('dialog','mf-character-menu'),nav=make('nav'),body=make('div','mf-menu-body');
  const tabs=['Status','Inventory','Skills','Mount'];
  const tabButtons=tabs.map(name=>button('',()=>show(name)));
  const gold=make('output','mf-menu-gold'),exit=button('×',requestClose);
  function relabel(){
    dialog.setAttribute('aria-label',t('char.aria'));nav.setAttribute('aria-label',t('char.pages'));
    tabs.forEach((name,i)=>{tabButtons[i].textContent=name==='Mount'?mountMenuLabels(language()).tab:t('char.tab.'+name);});
    exit.setAttribute('aria-label',t('dialogue.close'));exit.title=t('dialogue.close');
  }
  const bagTitle=make('strong','mf-menu-bag-title');
  nav.append(gold,exit);dialog.append(nav,body);root.append(dialog);
  const HORSE_DEFAULT_ALPHA=Math.PI*.21;
  const warriorView={alpha:0,beta:PORTRAIT_PITCH,zoom:STATUS_ZOOM},horseView={alpha:HORSE_DEFAULT_ALPHA,beta:PORTRAIT_PITCH,zoom:1};
  let orbit=warriorView,mountPage=null,mountModel=null;
  let page='Status',filter='All',sort='Type',selected='',poseFrame=null,bagScrollTop=0,restoreBagFocus=false;
  // Whose pages these are in a chapter played by two (party-gear.js): the one who is played, until the other is asked for.
  let viewed=null,shownPerson=null;
  let slotPicker=null;
  let pendingDraw=0,disposed=false,portrait=null,portraitScene=null,retryDraw=0,lessons=null,lessonLang='',skillPick='';
  const lang=()=>doc.documentElement.lang||'ko';
  function invalidate(){
    if(pendingDraw||!dialog.open||!poseFrame||(page!=='Status'&&page!=='Mount')||(page==='Mount'&&!mountModel))return;
    pendingDraw=win.requestAnimationFrame(drawPortrait);
  }
  function drawPortrait(){
      pendingDraw=0;
      const live=subject(viewed);
      if(!live||!dialog.open||!poseFrame||doc.hidden||disposed)return;
      if(portraitScene!==live.scene){portrait?.dispose();portrait=createCharacterPortrait(live.scene);portraitScene=live.scene;}
      const model=page==='Mount'?mountModel:live;
      if(!model)return;
      let drawn;
      try{drawn=portrait.draw({camera:live.camera,canvasRect:live.canvasRect,actor:model.actor,meshes:model.meshes,royalCape:model.royalCape??null,height:model.height,width:model.width,standingIdle:model.standingIdle,stand:model.stand,level:model.level,seen:model.seen,ridingEquipment:model.ridingEquipment,
        frameRect:poseFrame.getBoundingClientRect(),turn:orbit.alpha,pitch:orbit.beta,zoom:orbit.zoom});}
      catch(error){if(page!=='Mount')throw error;mountPage?.fail();return;}
      if(drawn){root.dataset.characterPortrait='';mountPage?.drawn();}
      else if(page==='Status')invalidate();
      else if(!retryDraw){mountPage?.waiting();retryDraw=win.setTimeout(()=>{retryDraw=0;invalidate();},100);}
  }
  function zoomBy(factor){orbit.zoom=Math.min(2.8,Math.max(1,orbit.zoom*factor));invalidate();}
  const icon=row=>townItemIcon(doc,row.tradeId??row.icon);
  function stat(list,label,value,cls=''){
    const pair=make('div');pair.append(make('dt','',label),make('dd',cls,String(value)));list.append(pair);
  }
  function rotate(dx,dy){orbitCamera(orbit,dx,dy);invalidate();}
  function attachGestures(view){
    const touches=new Map();
    const camera=subject()?.camera;
    orbit.lowerBetaLimit=camera?.lowerBetaLimit;
    orbit.upperBetaLimit=camera?.upperBetaLimit;
    const span=()=>{const [a,b]=touches.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
    view.addEventListener('pointerdown',e=>{
      if(e.button!==0&&!(e.pointerType==='mouse'&&e.button===2))return;
      e.preventDefault();
      view.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    });
    view.addEventListener('contextmenu',e=>e.preventDefault());
    view.addEventListener('pointermove',e=>{
      const point=touches.get(e.pointerId);if(!point)return;
      const gap=span(),dx=e.clientX-point.x,dy=e.clientY-point.y;
      point.x=e.clientX;point.y=e.clientY;
      if(touches.size===1)rotate(dx,dy);
      else if(gap>5){const distance=span();if(distance>5)zoomBy(distance/gap);}
    });
    const end=e=>touches.delete(e.pointerId);
    for(const key of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(key,end);
    view.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(Math.max(-.3,Math.min(.3,-e.deltaY*.002))));},{passive:false});
    view.addEventListener('keydown',e=>{
      const delta=ORBIT_KEYS.get(e.key);
      if(delta){e.preventDefault();rotate(...delta);}
      else if(['+','=','-'].includes(e.key)){e.preventDefault();zoomBy(e.key==='-'?.86:1.16);}
    });
  }
  function portraitFrame(label){
    const frame=make('div','mf-menu-pose');frame.tabIndex=0;frame.setAttribute('role','group');frame.setAttribute('aria-label',label);
    attachGestures(frame);return frame;
  }
  // The two of them, side by side, over their page. Alone, or in a chapter of one: nothing.
  function people(state,page){
    if(!(state.people?.length>1))return null;
    const row=make('div','mf-menu-people');row.setAttribute('role','group');row.setAttribute('aria-label',t('char.people'));
    for(const one of state.people){
      const entry=button('',()=>{viewed=one.id;show(page);body.querySelector('.mf-menu-people [aria-pressed=true]')?.focus();});
      entry.dataset.person=one.id;entry.setAttribute('aria-pressed',String(one.id===state.person));
      entry.append(make('span','',speaker(one.name)));if(one.playing)entry.append(make('small','',t('char.playing')));row.append(entry);
    }
    return row;
  }
  function status(state,items){
    // Only what goes on this one.
    if(state.fits)items=items.filter(state.fits);
    const stats=make('section','mf-menu-card mf-menu-stats'),details=make('dl'),two=people(state,'Status');
    if(two)stats.append(two,details);else stats.append(make('h2','',speaker(state.name||'리카')),details);
    const progress=state.progression;
    if(progress){
      stat(details,t('char.progressLevel'),progress.level>=progress.cap?progress.level+' (MAX)':progress.level);
      stat(details,t('char.progressXp'),progress.level>=progress.cap?'MAX':progress.xp+' / '+progress.nextXp);
    }
    stat(details,t('char.health'),Math.ceil(state.hp)+' / '+state.maxHp);
    stat(details,t('char.stamina'),Math.ceil(state.stamina)+' / '+state.maxStamina);
    // What a blow of the played character takes from a foe (strike-power.js, the numbers the fight uses); the bare bonus only where there is no such table.
    if(state.blows)for(const row of state.blows)stat(details,t('char.blow.'+row.key),blowText(row));
    else stat(details,t('char.attack'),'+'+state.attackBonus);
    stat(details,t('char.defense'),state.defense);
    if(state.rearCritical!==false)stat(details,t('char.critical'),t('char.criticalRule'));
    state.wardrobe?.(stats,invalidate); // the new Rika's cape (rika-new/wardrobe.js)
    poseFrame=portraitFrame(t('char.view'));
    const model=make('section','mf-menu-model'),left=make('div','mf-menu-slots'),right=make('div','mf-menu-slots');
    model.setAttribute('aria-label',t('char.worn'));
    model.append(left,poseFrame,right);body.append(stats,model);
    slotPicker=statusEquipment({doc,win,dialog,stats,model,left,right,items,make,button,equip(row){
      const result=row.tradeId?equipItem?.(row.tradeId):equip(row.slot,row.style);
      if(result!==false){show('Status');body.querySelector('[data-gear-slot="'+row.slot+'"]')?.focus();void state.cloakHung?.().then?.(invalidate);}
    },unequip:unequipItem?(slot=>{
      const result=unequipItem(slot);
      if(result!==false){show('Status');body.querySelector('[data-gear-slot="'+slot+'"]')?.focus();void state.cloakHung?.().then?.(invalidate);}
    }):null});
    for(const [index,slot] of (state.slots??SLOTS).entries()){
      const label=t(state.slotLabels?.[slot]??'char.slot.'+slot);
      const worn=items.find(row=>row.slot===slot&&row.worn);
      const entry=make('button');entry.type='button';entry.dataset.gearSlot=slot;
      if(worn?.quality)entry.dataset.quality=worn.quality;
      entry.append(make('small','',label));
      if(worn){const shown=icon(worn);if(worn.quality)shown.dataset.quality=worn.quality;entry.append(shown);}
      entry.append(make('span','',worn?.name??'—'));
      slotPicker.bind(entry,slot,worn,label,index%2===0?'left':'right');
      (index%2===0?left:right).append(entry);
    }
    drawPortrait();
  }
  function inventory(state,items){
    const bag=make('section','mf-menu-card mf-menu-bag'),tools=make('div','mf-menu-filters');
    for(const type of ['All','Gear','Supplies',...(state.tradeBag?['Materials']:[])]){
      const item=button(t(type==='All'?'char.filter.All':'char.type.'+type),()=>{filter=type;show('Inventory');});
      item.setAttribute('aria-pressed',String(type===filter));tools.append(item);
    }
    const sorter=make('select');sorter.setAttribute('aria-label',t('char.sort'));
    for(const value of ['Type','Name']){
      const option=make('option','',t('char.sort.'+value));option.value=value;option.selected=value===sort;sorter.append(option);
    }
    sorter.onchange=()=>{sort=sorter.value;show('Inventory');};tools.append(sorter);upgradeSelect(sorter);
    const grid=make('div','mf-menu-grid mf-a11y-fixed');bag.append(tools,grid);
    const list=bagContents(items,filter,sort,lang()),detail=make('section','mf-menu-card mf-menu-item');
    body.append(bag,detail);
    const nodes=new Map();
    const bagIcon=row=>row.level===undefined?icon(row):townEquipmentIcon(doc,row.tradeId,row.level,row.quality);
    function inspect(row){
      selected=row?.id??'';detail.replaceChildren();
      for(const [id,node] of nodes)node.setAttribute('aria-pressed',String(id===selected));
      if(!row){detail.append(make('p','',t('char.empty')));return;}
      const category=make('small','',t('char.type.'+row.type)),title=make('h2','',row.name);
      const amount=row.quantity!==undefined?make('small','mf-menu-quantity',t('shop.inBag',{n:row.quantity})):null;
      if(row.level!==undefined){
        const header=make('div','mf-equipment-card'),description=make('div');
        description.append(category,title);if(amount)description.append(amount);
        header.append(bagIcon(row),description);detail.append(header);
      }else{
        detail.append(category,bagIcon(row),title);if(amount)detail.append(amount);
      }
      if(row.broken)detail.append(make('p','mf-menu-break-note',t('char.repairAtSmith')));
      if(row.stat){
        const stats=make('dl');stat(stats,t('char.'+row.stat),'+'+row.value);
        if(!row.worn)stat(stats,t('char.change'),row.delta>0?'+'+row.delta:String(row.delta),row.delta>0?'is-up':row.delta<0?'is-down':'');detail.append(stats);
      }
      if(row.note)detail.append(make('p','',row.note));
      if(row.forgeGrades!==undefined)detail.append(forgeHistory(root.ownerDocument,row.level,row.forgeGrades));
      if(row.worn){
        detail.append(make('span','mf-menu-equipped',row.wearer?t('char.wornBy',{who:personName(row.wearer)}):t('char.equipped')));
        if(unequipItem&&!row.fixed&&(row.slot==='shield'||row.slot==='armor'||row.slot==='cloak')){
          detail.append(button(t('char.unequip'),()=>{restoreBagFocus=true;unequipItem(row.slot);show('Inventory');}));
        }
        return;
      }
      // His to wear, and he is not here: it stays in the bag.
      if(row.person&&row.slot&&!state.equipFor){detail.append(make('p','',t('char.unfit',{who:personName(state.person)})));return;}
      if(row.tradeId&&row.slot){detail.append(button(row.person?t('char.equipFor',{who:personName(row.person)}):t('char.equip'),()=>{restoreBagFocus=true;equipItem?.(row.tradeId);show('Inventory');}));return;}
      if(row.quick){
        const targets=make('div','mf-menu-potion-slots');
        targets.setAttribute('role','group');targets.setAttribute('aria-label',t('char.quickAssign'));
        detail.append(make('small','',t('char.quickAssign')),targets);
        state.quickSlots?.forEach((id,i)=>{
          const slot=button(String(i+1),()=>{restoreBagFocus=true;registerItem?.(row.tradeId,i);show('Inventory');});
          if(id)slot.append(townItemIcon(doc,id));
          slot.title=t('potion.slot',{n:i+1})+' · '+(id?t('item.'+id):t('potion.empty'));
          slot.setAttribute('aria-label',slot.title);slot.setAttribute('aria-pressed',String(row.quickSlot===i));
          targets.append(slot);
        });
        if(row.quickSlot>=0){
          const actions=make('div','mf-menu-actions');
          const use=button(t('char.use'),()=>{if(read().canUseSlot?.(row.quickSlot)){dialog.close();usePotion(row.quickSlot);}});
          use.disabled=!state.canUseSlot?.(row.quickSlot);
          actions.append(use,button(t('potion.remove'),()=>{restoreBagFocus=true;unregisterItem?.(row.quickSlot);show('Inventory');}));
          detail.append(actions);
        }
        return;
      }
      if(row.style){detail.append(button(t('char.equip'),()=>{restoreBagFocus=true;equip(row.slot,row.style);show('Inventory');}));return;}
      if(row.id==='potion'){
        const use=button(t('char.usePotion'),()=>{if(!read().canUsePotion)return;dialog.close();usePotion();});
        use.disabled=!state.canUsePotion;detail.append(use);
      }
    }
    for(const row of list){
      const tile=button('',()=>inspect(row));
      const labels=[row.level===0?row.name+' +0':row.name];
      if(row.worn)labels.push(row.wearer?t('char.wornBy',{who:personName(row.wearer)}):t('char.equipped'));
      if(row.broken)labels.push(t('char.gearBroken'));
      if(row.quantity>1)labels.push(t('shop.inBag',{n:row.quantity}));
      tile.title=row.broken?row.name+' · '+t('char.gearBroken'):row.name;
      tile.setAttribute('aria-label',labels.join(' · '));
      if(row.broken)tile.dataset.broken='';
      if(row.level!==undefined)tile.className='mf-menu-gear-tile';
      tile.append(bagIcon(row));
      if(row.worn)tile.append(make('small','mf-menu-worn','✓'));
      if(row.quantity!==undefined&&(!row.worn||row.quantity>1)){
        const count=make('small','mf-menu-count',String(row.quantity));
        if(row.level!==undefined&&row.quantity>99)count.classList.add('is-large');
        tile.append(count);
      }
      nodes.set(row.id,tile);grid.append(tile);
    }
    for(let i=list.length;i<Math.ceil(list.length/6)*6;i++){const blank=make('i','mf-menu-empty');blank.setAttribute('aria-hidden','true');grid.append(blank);}
    const current=list.find(row=>row.id===selected)??list[0];
    inspect(current);
    if(bagScrollTop>0)bag.scrollTop=bagScrollTop;
    if(restoreBagFocus){restoreBagFocus=false;nodes.get(current?.id)?.focus?.({preventScroll:true});}
  }
  function vector(tag,attributes){
    const node=doc.createElementNS(SVG,tag);
    for(const key in attributes)node.setAttribute(key,attributes[key]);
    return node;
  }
  function branchIcon(branch){
    const box=make('span','mf-skill-icon mf-a11y-fixed'),art=vector('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
    for(const d of BRANCH_ART[branch])art.append(vector('path',{d}));
    box.append(art);return box;
  }
  // A tree that grows left to right: branch labels on the left, one grid cell
  // per skill, a line from each skill to the one it builds on, and the picked
  // skill's controls and description on the right.
  function skills(state){
    // The lesson hints in the chosen language: localized once per language.
    if(!lessons||lessonLang!==language()){lessons=localizeChapter(cloneChapter(LESSONS),LESSONS);lessonLang=language();}
    const saint=state.light===true,blade=!saint&&state.shield===false,BRANCHES=saint?SAINT_BRANCHES:blade?SKILL_BRANCHES.map(branch=>branch==='shield'?'parry':branch):SKILL_BRANCHES,cells=saint?PASSIVE_CELLS.filter(cell=>SAINT_PASSIVES.includes(cell.id)):PASSIVE_CELLS;
    const list=saint?saintSkills(lessons,state.touch,state.allows,TIP_TEXT,language()):combatSkills(lessons,state.touch,state.allows,state.shield!==false),progress=state.progression;
    if(progress)for(const passive of cells){
      const rank=progress.skills[passive.id]??0,limit=PASSIVE_LIMITS[passive.id];
      list.push({...passive,name:t('char.skill.'+passive.id),rank,limit,need:passive.need??[],available:rank>0});
    }
    // No shield, no picture of one: the row belongs to the blade.
    if(blade)for(const skill of list)if(skill.branch==='shield')skill.branch='parry';
    const byId=new Map(list.map(skill=>[skill.id,skill]));
    const rows=BRANCHES.length*2;
    const tree=make('section','mf-menu-card mf-skill-tree'),detail=make('section','mf-menu-card mf-skill-detail');
    tree.setAttribute('aria-label',t('char.skill.tree'));
    const branches=make('div','mf-skill-branches');
    for(const branch of BRANCHES)branches.append(make('span','',t('char.branch.'+branch)));
    if(progress){
      const bar=make('div','mf-skill-training'),two=people(state,'Skills');
      const points=make('output','',t('char.skill.points',{n:progress.points}));
      const reset=button(t('char.skill.reset',{gold:SKILL_REFUND_GOLD}),()=>{
        if(!bar.isConnected||reset.disabled)return;
        const confirm=button(t('confirm.ok'),()=>{
          if(!confirm.isConnected||confirm.disabled||!dialog.open)return;
          confirm.disabled=true;
          const saved=refundSkills();
          show('Skills');
          if(!saved)trainingMessage(t('toast.failed'));
          treeFocus();
        });
        const cancel=button(t('confirm.cancel'),()=>{bar.replaceChildren(...(two?[two]:[]),points,reset);reset.focus();});
        bar.replaceChildren(make('span','',t('char.skill.refundConfirm',{n:progress.spent,gold:SKILL_REFUND_GOLD})),confirm,cancel);
        cancel.focus();
      });
      reset.disabled=!refundSkills||progress.spent===0||state.gold<SKILL_REFUND_GOLD;
      if(reset.disabled&&refundSkills)reset.title=progress.spent===0?t('char.skill.points',{n:progress.points}):t('shop.noGold');
      bar.append(...(two?[two]:[]),points,reset);tree.classList.add('has-training');tree.append(bar);
    }
    function treeFocus(){
      body.querySelector('.mf-skill-node[aria-pressed=true]')?.focus();
    }
    function trainingMessage(message){
      const notice=make('p','',message);notice.setAttribute('role','status');body.querySelector('.mf-skill-description')?.prepend(notice);
    }
    const grid=make('div','mf-skill-nodes'),lines=vector('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'});
    grid.style.setProperty('--mf-skill-cols',String(SKILL_COLUMNS));grid.style.setProperty('--mf-skill-rows',String(rows));
    const x=col=>(col-.5)/SKILL_COLUMNS*100,y=row=>(row-.5)/rows*100;
    for(const skill of list)for(const id of skill.need){
      const from=byId.get(id);
      const d=from.col===skill.col?`M${x(from.col)} ${y(from.row)}V${y(skill.row)}`
        :`M${x(from.col)} ${y(from.row)}H${from.col/SKILL_COLUMNS*100}V${y(skill.row)}H${x(skill.col)}`;
      lines.append(vector('path',from.available&&skill.available?{d,class:'on'}:{d}));
    }
    grid.append(lines);
    const nodes=new Map();
    function inspect(skill){
      skillPick=skill.id;
      const description=make('div','mf-skill-description');
      detail.replaceChildren(description);
      for(const [id,node] of nodes)node.setAttribute('aria-pressed',String(id===skillPick));
      const head=make('div','mf-skill-head'),title=make('div'),tags=make('div','mf-skill-tags');
      const passive=skill.rank!==undefined;
      for(const tag of [t('char.branch.'+skill.branch),t(passive?'char.skill.passive':'char.skill.basic')])tags.append(make('i','',tag));
      title.append(make('h2','',skill.name),tags);head.append(branchIcon(skill.branch),title);
      if(passive){
        const rank=make('p','mf-skill-rank',t('char.skill.rank',{rank:skill.rank,max:skill.limit}));
        const effect=make('p','',t('char.skillText.'+skill.id,{percent:100+20*Math.max(1,skill.rank),...swordWaveText(skill.rank)}));
        const nextRank=skill.rank<skill.limit?skill.rank+1:null;
        const nextPreview=nextRank?make('p','mf-skill-next',`Lv.${skill.rank} → Lv.${nextRank} · `+t('char.skillText.'+skill.id,{percent:100+20*nextRank,...swordWaveText(nextRank)})):null;
        const needs=make('ul','mf-skill-needs');
        for(const id of skill.need??[]){const from=byId.get(id);if(from)needs.append(make('li',from.available?'is-met':'',t('char.skill.needs',{name:from.name})));}
        const learn=button(t(skill.rank>=skill.limit?'char.skill.mastered':'char.skill.invest'),()=>{
          if(!learn.isConnected||learn.disabled||!dialog.open)return;
          learn.disabled=true;
          const saved=learnSkill(skill.id);
          show('Skills');
          if(!saved)trainingMessage(t('toast.failed'));
          const next=body.querySelector('.mf-skill-invest');
          if(next&&!next.disabled)next.focus();else treeFocus();
        });
        learn.className='mf-skill-invest';
        learn.disabled=!learnSkill||skill.rank>=skill.limit||progress.points<1;
        const reason=learn.disabled&&learnSkill&&skill.rank<skill.limit&&progress.points<1?make('p','mf-skill-reason',t('char.skill.points',{n:0})):null;
        description.append(head,rank,effect);
        if(nextPreview)description.append(nextPreview);
        if(needs.childElementCount)description.append(needs);
        if(reason)description.append(reason);
        detail.append(learn);
        return;
      }
      // The current input mode first, the other one under it.
      const controls=make('dl','mf-skill-keys');
      for(const mode of state.touch?['touch','keys']:['keys','touch']){
        const pair=make('div');pair.append(make('dt','',t('guide.'+mode)),make('dd','',skill[mode]));controls.append(pair);
      }
      description.append(head,controls,make('p','',skill.text));
      const needs=make('ul','mf-skill-needs');
      for(const id of skill.need){const from=byId.get(id);needs.append(make('li',from.available?'is-met':'',t('char.skill.needs',{name:from.name})));}
      if(!skill.available)needs.append(make('li','',t('char.locked')));
      if(needs.childElementCount)description.append(needs);
      description.append(make('span','mf-menu-equipped',t(skill.available?'char.skill.ready':'char.skill.lockedShort')));
    }
    for(const skill of list){
      const state=skill.rank!==undefined?t('char.skill.rank',{rank:skill.rank,max:skill.limit}):t(skill.available?'char.skill.ready':'char.skill.lockedShort');
      const node=button('',()=>inspect(skill)),label=make('span');
      node.className='mf-skill-node '+(skill.available?'is-ready':skill.rank!==undefined?'is-trainable':'is-locked');node.style.gridArea=skill.row+' / '+skill.col;
      node.setAttribute('aria-label',skill.name+', '+state);
      label.append(make('b','',skill.name),make('em','',state));node.append(branchIcon(skill.branch),label);
      nodes.set(skill.id,node);grid.append(node);
    }
    for(const [row,col] of saint?[]:SKILL_OPEN){
      if(progress&&cells.some(skill=>skill.row===row&&skill.col===col))continue;
      // U59 (2026-11-29): an empty dashed place keeps the tree's shape; it no longer reads "추후 추가".
      const slot=make('i','mf-skill-node is-open');slot.style.gridArea=row+' / '+col;
      slot.setAttribute('aria-hidden','true');grid.append(slot);
    }
    tree.append(branches,grid);body.append(tree,detail);
    inspect(byId.get(skillPick)??byId.get(saint?'lance':'weaponCare')??list[0]);
  }
  function show(name){
    if(disposed)return;
    const prevBag=page==='Inventory'&&name==='Inventory'?body.querySelector('.mf-menu-bag'):null;
    bagScrollTop=prevBag?prevBag.scrollTop:0;
    if(pendingDraw)win.cancelAnimationFrame(pendingDraw);pendingDraw=0;
    slotPicker?.dispose();slotPicker=null;clearMount();page=name;poseFrame=null;delete root.dataset.characterPortrait;relabel();
    if(!dialog.open){
      filter='All';viewed=null;Object.assign(warriorView,{alpha:0,beta:PORTRAIT_PITCH,zoom:STATUS_ZOOM});
      Object.assign(horseView,{alpha:HORSE_DEFAULT_ALPHA,beta:PORTRAIT_PITCH,zoom:1});dialog.showModal();root.dataset.characterMenu='';onPause();
    }
    orbit=name==='Mount'?horseView:warriorView;
    const state=read(viewed);dialog.dataset.person=state.person??'';
    if(shownPerson!==(state.person??null)){shownPerson=state.person??null;Object.assign(warriorView,{alpha:0,beta:PORTRAIT_PITCH,zoom:STATUS_ZOOM});}
    gold.textContent=state.gold.toLocaleString(lang())+' G';dialog.dataset.page=name;
    bagTitle.textContent=t('char.tab.Inventory');
    if(name==='Inventory'){
      dialog.setAttribute('aria-label',bagTitle.textContent);
      nav.replaceChildren(bagTitle,gold,exit);
    }else{
      const pages=tabButtons.filter((_,i)=>tabs[i]!=='Inventory');
      nav.replaceChildren(...pages,gold,exit);
      for(let i=0;i<tabs.length;i++)tabButtons[i].setAttribute('aria-pressed',String(tabs[i]===name));
    }
    body.replaceChildren();
    if(name==='Skills')skills(state);
    else if(name==='Status')status(state,characterItems(state));
    else if(name==='Mount'){
      const labels=mountMenuLabels(language());poseFrame=portraitFrame(labels.view);
      mountPage=createMountPage({body,dialog,wardrobe:mount?.(),make,button,stat,frame:poseFrame,labels,locale:lang(),
        scene:subject()?.scene,onSceneEnd:requestClose,rotate,zoomBy,onPreview:model=>{
          mountModel=model;
          if(model)invalidate();
          else{delete root.dataset.characterPortrait;portrait?.dispose();portrait=portraitScene=null;}
        },invalidate,retry:()=>show('Mount')});
    }else inventory(state,characterItems(state));
  }
  function clearMount(){
    if(!mountPage)return;
    const previous=mountPage;mountPage=null;mountModel=null;poseFrame=null;
    if(pendingDraw)win.cancelAnimationFrame(pendingDraw);pendingDraw=0;
    if(retryDraw)win.clearTimeout(retryDraw);retryDraw=0;
    previous.close();portrait?.dispose();portrait=portraitScene=null;
  }
  function requestClose(){clearMount();if(dialog.open)dialog.close();}
  dialog.addEventListener('cancel',e=>{if(e.target!==dialog)return;if(slotPicker?.escape()){e.preventDefault();return;}clearMount();});
  const dismiss=()=>{
    if(dialog.open)return;
    slotPicker?.dispose();slotPicker=null;clearMount();poseFrame=null;
    if(pendingDraw)win.cancelAnimationFrame(pendingDraw);pendingDraw=0;
    if(retryDraw)win.clearTimeout(retryDraw);retryDraw=0;
    delete root.dataset.characterMenu;delete root.dataset.characterPortrait;
    portrait?.dispose();portrait=portraitScene=null;
    if(!disposed)onPause();
  };
  dialog.addEventListener('close',dismiss);
  const observer=new win.ResizeObserver(()=>{slotPicker?.layout();invalidate();});observer.observe(body);
  return {show,get open(){return dialog.open;},close:requestClose,dispose(){
    if(disposed)return;disposed=true;observer.disconnect();
    requestClose();dismiss();dialog.remove();
  }};
}
