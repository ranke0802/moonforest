import {forgeHistory} from './forge-history.js';
import {itemSource,TOWN_ITEMS,STOCK,RECIPES,FORGE_RULES,FORGE_MATERIALS,FORGE_WEAR_RANGE,GRADE_KEYS,craftStrikeSpeed,forgeCursor,forgeError,forgeGradeWear,forgePulse,gradeStrike,combineForgeStrikes,TEMPER_STRIKES,CRAFT_STRIKES,QUALITY,craftQuality,qualityWord,forgeZones,forgeGain,gearName,itemName,itemNote,gradeLabel} from './town-items.js';
import {t} from './i18n.js';
import {townEquipmentIcon,townItemIcon} from './town-item-art.js';
import {createForgeRing} from './forge-ring.js';
import {createForgeBench} from './forge-bench.js';
import {createForgeModels} from './prop-models.js';
import {forgeSound} from './forge-sound.js';
import {reducedMotion} from './accessibility.js';
import {ALCHEMY_RECIPES} from './alchemy-brew.js';
import {mountAlchemyView} from './alchemy-view.js';

// 2026-11-26, user: every shop works the same way. Pick a quantity beside each
// item, then press the one button that stays at the bottom. The smith's bench
// (repair, temper) is its own view, reached from the conversation menu.
const GEAR_PER_TRADE=1,GOODS_PER_TRADE=99,TAB_KEYS=['buy','sell','make'],TRADE_KEYS=['buy','sell'],BREW_KEYS=['make'];
// sound(cue, options): the game's sound hook. stage(): {scene, camera, canvas, piece(id)}
// for the 3D smith's bench, or null (the 2D bench).
export function createTownShop({root,economy,onChange,onPause,sound=null,stage=null,random=Math.random}){
 const doc=root.ownerDocument,win=doc.defaultView,dialog=doc.createElement('dialog');
 dialog.className='mf-town-shop';root.append(dialog);
 let current=null,mode='shop',tab='buy',cart={},cursor=0,rows=[],resolveClose=null,frame=0,started=0,smithTarget=null,forging=null,armTimer=0,sparkTimer=0;
 let nextService=null;
 // The herbalist: her shop buys and sells; 'brew' (her own menu entry) shows the brewing list alone.
 let brewing=false,alchemyView=null;
 const tabKeys=()=>current==='herbalist'?(brewing?BREW_KEYS:TRADE_KEYS):TAB_KEYS;
 function askSmith(){nextService='smithing';dialog.close();}
 let bench=null,benchFor=null,benchCanvas=null,benchTicket=0,benchPending=false;
 // The bench's anvil, hammer and armour models for this shop session (prop-models.js): loaded with the
 // first bench, released when the shop closes (finish). Until they are ready the 2D bench shows.
 let forgeModels=null,forgeScene=null;
 // The last trade (U25, 2026-11-29): the next render shows what changed (gold delta, a pop on the receipt).
 let shownGold=null,traded=null;
 const element=(tag,text)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 function addButton(parent,label,action,disabled=false){
  const node=element('button',label);node.type='button';node.disabled=disabled;node.onclick=action;parent.append(node);return node;
 }
 function stop(){
  if(frame)win.cancelAnimationFrame(frame);frame=0;
  if(armTimer)win.clearTimeout(armTimer);armTimer=0;
  if(sparkTimer)win.clearTimeout(sparkTimer);sparkTimer=0;
 }
 const receipt=element('p');receipt.className='mf-shop-receipt';receipt.setAttribute('role','status');
 // The bar under the list: what the chosen quantities come to, and the one button.
 const bar=element('footer'),sum=element('strong'),act=element('button');
 bar.className='mf-shop-bar';act.type='button';act.className='mf-shop-act';act.onclick=()=>commit();bar.append(sum,act);
 function finish(){stop();endForge();alchemyView?.dispose();alchemyView=null;dropBench();forgeModels?.dispose();forgeModels=null;forgeScene=null;if(relockTimer)win.clearTimeout(relockTimer);relockTimer=0;dialog.style.height='';delete root.dataset.forgeStale;current=null;onPause();resolveClose?.(nextService);resolveClose=null;nextService=null;}
 dialog.addEventListener('close',finish);
 // U50 (2026-11-29): one height for the three tabs, so the bottom button stays put when the
 // player changes tab. Measured when the shop opens and after the window is resized (layout
 // read only then): each tab is laid out once and the tallest wins; a list that grows later scrolls.
 let measuring=false,relockTimer=0;
 function lockHeight(){
  dialog.style.height='';
  if(mode!=='shop'||!dialog.open)return;
  const keepTab=tab,keepCart={...cart},keepCursor=cursor;let tallest=0;
  measuring=true;
  try{for(const key of tabKeys()){tab=key;render();tallest=Math.max(tallest,dialog.offsetHeight||0);}}
  finally{measuring=false;tab=keepTab;cart=keepCart;cursor=keepCursor;}
  render();
  if(tallest>0)dialog.style.height=tallest+'px';
 }
 const onResize=()=>{
  if(!dialog.open||mode!=='shop')return;
  if(relockTimer)win.clearTimeout(relockTimer);
  relockTimer=win.setTimeout(()=>{relockTimer=0;lockHeight();},150);
 };
 win.addEventListener('resize',onResize);
 // The temper strikes on a tap or click anywhere on the dialog (its backdrop
 // included) or Space/Enter, never on its own buttons (2026-11-25, user).
 const outsideControls=target=>!target?.closest?.('button,select');
 let closeOpenPicker=null;
 dialog.addEventListener('pointerdown',event=>{
  if(closeOpenPicker&&!event.target?.closest?.('.mf-bench-picker'))closeOpenPicker(false);
  if(forging&&!forging.struck&&outsideControls(event.target)){event.preventDefault?.();strike();}
 });
 dialog.addEventListener('cancel',event=>{
  if(closeOpenPicker){event.preventDefault();closeOpenPicker(true);}
 });
 dialog.addEventListener('keydown',event=>{
  if(closeOpenPicker&&event.key==='Escape'){event.preventDefault();event.stopPropagation();closeOpenPicker(true);return;}
  if(forging){
   if(forging.struck||event.repeat||(event.code!=='Space'&&event.code!=='Enter')||!outsideControls(event.target))return;
   event.preventDefault();strike();return;
  }
  // Keyboard on the lists: W/S or the arrows move between items, A/D change the
  // quantity, Enter presses the bottom button.
  if(mode!=='shop'||!rows.length||event.target?.closest?.('select'))return;
  const code=event.code;
  if(code==='KeyW'||code==='ArrowUp')select(cursor-1);
  else if(code==='KeyS'||code==='ArrowDown')select(cursor+1);
  else if(code==='KeyA'||code==='ArrowLeft')change(rows[cursor].id,-1);
  else if(code==='KeyD'||code==='ArrowRight')change(rows[cursor].id,1);
  else if(code==='Enter'&&!event.target?.closest?.('button')){event.preventDefault();commit();return;}
  else return;
  event.preventDefault();focusList();
 });
 const lang=()=>doc.documentElement.lang||'ko';
 const price=n=>n.toLocaleString(lang())+' G';
 const limit=id=>TOWN_ITEMS[id].slot?GEAR_PER_TRADE:GOODS_PER_TRADE;
 // Whether the bag and the purse cover this cart on the open tab.
 function fits(next){
  const state=economy.state,entries=Object.entries(next);
  if(tab==='sell')return entries.every(([id,n])=>n<=(state.bag[id]??0));
  if(entries.some(([id,n])=>n>limit(id)))return false;
  if(tab==='buy')return entries.reduce((total,[id,n])=>total+STOCK[current][id]*n,0)<=economy.gold;
  const need={};let gold=0;
  for(const [id,n] of entries){const recipe=RECIPES[current][id];gold+=recipe.gold*n;for(const [key,each] of Object.entries(recipe.inputs))need[key]=(need[key]??0)+each*n;}
  return gold<=economy.gold&&Object.entries(need).every(([key,n])=>(state.bag[key]??0)>=n);
 }
 // Why one more of an item does not fit (U24, 2026-11-29: + only greyed out, no reason).
 function whyNot(id){
  if(tab==='sell')return null;
  const n=(cart[id]??0)+1;if(n>limit(id))return 'shop.atLimit';
  if(tab==='buy')return 'shop.noGold';
  let gold=0;const need={};
  for(const [key,count] of Object.entries({...cart,[id]:n})){const recipe=RECIPES[current][key];gold+=recipe.gold*count;for(const [input,each] of Object.entries(recipe.inputs))need[input]=(need[input]??0)+each*count;}
  return gold>economy.gold?'shop.noGold':'shop.noMaterial';
 }
 const unit=id=>tab==='buy'?STOCK[current][id]:tab==='sell'?TOWN_ITEMS[id].sell:RECIPES[current][id].gold;
 const total=()=>Object.entries(cart).reduce((all,[id,n])=>all+unit(id)*n,0);
 function change(id,delta){
  if(rows.some(row=>row.pick))return;   // the smith's make list: one piece, chosen by its row
  const next={...cart,[id]:(cart[id]??0)+delta};
  if(next[id]<=0)delete next[id];
  if(delta>0&&!fits(next))return;
  cart=next;refresh();
 }
 function select(index){
  if(!rows.length)return;
  cursor=Math.max(0,Math.min(rows.length-1,index));
  if(rows[cursor].pick)pickPiece(rows[cursor].id);
  refresh();
 }
 function focusList(){
  const target=rows[cursor]?.line??dialog.querySelector('.mf-shop-tabs [aria-selected="true"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
 }
 const makeLabel=()=>t(current==='smith'?'shop.makeAction':'shop.brew');
 function refresh(){
  rows.forEach((row,index)=>{
   if(row.pick){const on=index===cursor;row.line.classList.toggle('is-selected',on);row.line.setAttribute('aria-selected',String(on));return;}
   const n=cart[row.id]??0;
   row.count.textContent=String(n);row.less.disabled=!n;row.more.disabled=!fits({...cart,[row.id]:n+1});
   const reason=row.more.disabled?whyNot(row.id):null,why=reason?t(reason):'';
   if(row.why.textContent!==why){row.why.textContent=why;row.why.hidden=!why;}
   row.line.classList.toggle('is-selected',index===cursor);row.line.classList.toggle('is-picked',n>0);
  });
  sum.textContent=t(tab==='sell'?'shop.totalGain':'shop.total',{n:total().toLocaleString(lang())});
  act.textContent=tab==='buy'?t('shop.buy'):tab==='sell'?t('shop.sell'):makeLabel();
  act.disabled=!Object.keys(cart).length||!fits(cart);
  // The smith's make list: what the chosen piece costs, or what is still missing for it.
  const chosen=rows[cursor]?.pick?rows[cursor].id:null,short=chosen?shortOf(chosen):null;
  bar.classList.toggle('is-short',!!short);
  if(chosen)sum.textContent=short??t('shop.total',{n:RECIPES[current][chosen].gold.toLocaleString(lang())});
 }
 function commit(){
  const entries=Object.entries(cart);if(mode!=='shop'||!entries.length)return;
  const items=entries.map(([id,n])=>itemName(id)+' ×'+n).join(', ');
  let ok,text;
  if(tab==='buy'){ok=economy.buyAll(current,cart);text=t('shop.boughtItems',{items});}
  else if(tab==='sell'){ok=economy.sellAll(current,cart);text=t('shop.soldItems',{items});}
  else{
   // A piece of gear at the smith's is hammered out at the bench (2026-12-08, user): five strikes name its quality.
   const piece=current==='smith'?entries.find(([id])=>TOWN_ITEMS[id].slot&&!TOWN_ITEMS[id].chain)?.[0]:null;
   if(piece&&fits({[piece]:1})){beginCraft(piece);return;}
   const made=economy.craftAll(current,cart);ok=!!made;text=t('shop.madeItems',{items});
   if(made?.blessed.length)text+=' '+t('shop.blessedMade',{name:made.blessed.map(id=>gearName(id,true)).join(', ')});
  }
  receipt.textContent=ok?text:t('shop.failed');
  if(ok){cart={};onChange();traded=tab;sound?.(tab==='make'?'equip':'gold_pickup',{volume:.7});}
  render();
 }
 const row=(parent,name,detail,id)=>{const line=element('div'),meta=element('span');meta.append(element('strong',name),element('small',detail));
  if(id){const ic=townItemIcon(doc,id);ic.classList.add('mf-a11y-fixed');line.append(ic);}
  line.className='mf-shop-row';line.append(meta);parent.append(line);return line;};
 // A list row with its price and a quantity stepper.
 function stepRow(parent,id,name,detail,cost){
  const line=row(parent,name,detail,id),index=rows.length,tag=element('b',cost),step=element('div'),count=element('output','0');
  line.dataset.item=id;tag.className='mf-shop-price';step.className='mf-shop-step mf-a11y-fixed';
  const why=element('small','');why.className='mf-shop-why';why.hidden=true;line.lastElementChild.append(why);   // the name/detail column, after the icon
  line.tabIndex=-1;line.setAttribute('role','group');line.setAttribute('aria-label',name);
  line.addEventListener('focusin',()=>{if(cursor!==index)select(index);});
  function stepBy(event,delta){
   cursor=index;change(id,delta);
   if(event.currentTarget.disabled)focusList();
  }
  const less=addButton(step,'−',event=>stepBy(event,-1));step.append(count);
  const more=addButton(step,'+',event=>stepBy(event,1));
  less.setAttribute('aria-label',t('shop.less',{name}));more.setAttribute('aria-label',t('shop.more',{name}));
  line.append(tag,step);rows.push({id,line,less,more,count,why});
 }
 // The smith's make list (2026-12-24): one piece is chosen on the left and seen whole on the right - what it does next to the
 // one worn now, what it takes and what the bag has. The pieces that can be made come first.
 let makeDetail=null;
 function shortOf(id){
  const recipe=RECIPES[current][id],bag=economy.state.bag;
  const lack=Object.entries(recipe.inputs).filter(([key,n])=>(bag[key]??0)<n).map(([key,n])=>t('shop.makeShort',{name:itemName(key),n:n-(bag[key]??0)}));
  if(economy.gold<recipe.gold)lack.push(t('shop.noGold'));
  return lack.length?lack.join(' · '):null;
 }
 // The stat of a piece next to the one worn in its place: [label, value, difference, worn value].
 function versus(id){
  const item=TOWN_ITEMS[id],sword=item.slot==='sword',worn=economy.gear(economy.state.equipped[item.slot]),value=(sword?item.attack:item.defense)??0,now=(sword?worn?.attack:worn?.defense)??0;
  return {label:t(sword?'shop.attack':'shop.defense',{n:value}),value,now,more:value-now};
 }
 const moreMark=more=>{const mark=element('em',more>0?'▲'+more:more<0?'▼'+-more:'=');mark.className='mf-make-more';mark.dataset.sign=more>0?'up':more<0?'down':'same';return mark;};
 function pickPiece(id){
  cart=fits({[id]:1})?{[id]:1}:{};
  if(!makeDetail||makeDetail.dataset.item===id)return;
  const recipe=RECIPES[current][id],bag=economy.state.bag,item=TOWN_ITEMS[id];makeDetail.dataset.item=id;
  const head=element('div'),icon=townItemIcon(doc,id),title=element('div');head.className='mf-make-head';icon.classList.add('mf-a11y-fixed');
  title.append(element('strong',itemName(id)));
  if(item.slot&&!item.chain){
   const v=versus(id),stat=element('p',v.label+' ');stat.className='mf-make-stat';
   stat.append(moreMark(v.more),element('small',v.more?t('shop.versusWorn',{n:v.now}):t('shop.versusSame')));title.append(stat);
  }else if(itemNote(id))title.append(element('small',itemNote(id)));
  if(bag[id])title.append(element('small',t('shop.inBag',{n:bag[id]})));
  head.append(icon,title);
  const list=element('ul');list.className='mf-make-needs';list.setAttribute('aria-label',t('shop.materials'));
  for(const [key,n] of Object.entries(recipe.inputs)){
   const line=element('li'),have=bag[key]??0,pic=townItemIcon(doc,key),count=element('b',have+' / '+n);pic.classList.add('mf-a11y-fixed');
   // Short of it: where it comes from.
   const name=element('span',itemName(key)),source=have>=n?null:itemSource(key);if(source)name.append(element('small',source));
   line.dataset.enough=String(have>=n);line.append(pic,name,count);list.append(line);
  }
  const rule=item.slot&&!item.chain?element('p',t('craft.rule')):null;if(rule)rule.className='mf-make-rule';
  makeDetail.replaceChildren(head,element('h3',t('shop.materials')),list,...(rule?[rule,qualityList(item)]:[]));
 }
 function renderMake(body,scroll){
  makeDetail=element('aside');makeDetail.className='mf-make-detail';body.append(scroll,makeDetail);
  scroll.setAttribute('role','listbox');scroll.setAttribute('aria-label',t('shop.makeGear'));
  const ready=id=>fits({[id]:1}),ids=Object.keys(RECIPES.smith);
  // First what can be made, then what lacks the least.
  const lack=id=>Object.entries(RECIPES.smith[id].inputs).reduce((sum,[key,n])=>sum+Math.max(0,n-(economy.state.bag[key]??0)),0);
  for(const id of [...ids.filter(ready),...ids.filter(id=>!ready(id)).sort((a,b)=>lack(a)-lack(b))]){
   const can=ready(id),item=TOWN_ITEMS[id],line=row(scroll,itemName(id),'',id),index=rows.length,small=line.querySelector('small');
   if(item.slot&&!item.chain){const v=versus(id);small.append(v.label+' ',moreMark(v.more));}else small.textContent=itemNote(id)??'';
   line.dataset.item=id;line.dataset.ready=String(can);line.classList.add('mf-make-row');line.tabIndex=-1;line.setAttribute('role','option');
   const mark=element('i',can?'✓':'');mark.className='mf-make-ready';mark.title=can?t('shop.makeReady'):t('shop.noMaterial');mark.setAttribute('aria-label',mark.title);line.append(mark);
   line.addEventListener('focusin',()=>{if(cursor!==index)select(index);});line.onclick=()=>select(index);
   rows.push({id,line,pick:true});
  }
 }
 function header(title,backAction=null){
  const head=element('header');
  const purse=element('span'),gold=element('strong',price(economy.gold));purse.className='mf-shop-purse';purse.append(gold);head.append(element('h2',title),purse);
  // After a trade: the balance pops and the change floats up from it (transform/opacity only).
  // With motion reduced (the device or the game's setting) the new balance and the receipt say it
  // plainly: no floating tag over the balance (Astra 0016: it stayed on top of the number).
  if(shownGold!==null&&shownGold!==economy.gold&&!reducedMotion()){
   const delta=economy.gold-shownGold,tag=element('span',(delta>0?'+':'−')+price(Math.abs(delta)));
   tag.className='mf-shop-delta';tag.dataset.sign=delta>0?'up':'down';gold.classList.add('is-changed');purse.append(tag);
   tag.addEventListener('animationend',()=>tag.remove(),{once:true});   // nothing stays behind once it has floated off
  }
  shownGold=economy.gold;
  if(backAction){
   const actions=element('div');actions.className='mf-shop-head-actions';
   addButton(actions,t('panel.back'),backAction);addButton(actions,t('dialogue.close'),()=>dialog.close());
   head.append(actions);
  }else addButton(head,t('dialogue.close'),()=>dialog.close());
  dialog.append(head);
 }
 function render(){
  closeOpenPicker=null;
  alchemyView?.dispose();alchemyView=null;
  const leaving=!!forging;stop();endForge();if(leaving)onPause();rows=[];dialog.classList.remove('is-forging');dialog.replaceChildren();dialog.setAttribute('aria-label',t('shop.aria'));dialog.dataset.mode=mode;dialog.dataset.tab=tab;
  const state=economy.state;
  if(mode==='forge'){renderBench(state);return;}
  if(mode==='repair'){renderRepair(state);return;}
  if(mode==='alchemy'){
   alchemyView=mountAlchemyView({dialog,doc,win,economy,header,onBack:()=>{mode='shop';brewing=true;tab='make';render();if(dialog.open){lockHeight();focusList();}},onChange,sound});
   return;
  }
  header(t(current==='smith'?'shop.smith':brewing?'shop.brew':'shop.herbalist'));
  const tabs=element('nav');tabs.className='mf-shop-tabs';tabs.setAttribute('role','tablist');tabs.hidden=brewing;
  for(const key of tabKeys()){
   const label=key==='buy'?t('shop.buy'):key==='sell'?t('shop.sell'):t(current==='smith'?tab==='make'?'shop.makeGear':'talk.menu.forge':'shop.brew');
   const button=addButton(tabs,label,()=>{
    if(key==='make'&&current==='smith'){askSmith();return;}
    if(tab===key)return;
    tab=key;cart={};cursor=0;receipt.textContent='';render();
   });
   button.setAttribute('role','tab');button.setAttribute('aria-selected',String(tab===key));
  }
  const scroll=element('section');scroll.className='mf-shop-scroll';
  if(current==='herbalist'&&brewing){
   const entry=element('div'),copy=element('span');entry.className='mf-alchemy-entry';copy.className='mf-alchemy-entry-copy';
   const found=(state.alchemyDiscovered??[]).length;
   copy.append(element('strong',t('alchemy.entryTitle',{n:found,total:ALCHEMY_RECIPES.length})),element('small',t('alchemy.entryNote')));
   const openBtn=addButton(entry,t('alchemy.open'),()=>{mode='alchemy';render();});openBtn.className='mf-alchemy-entry-btn';openBtn.dataset.alchemyOpen='';
   entry.prepend(copy);dialog.append(tabs,entry,scroll,receipt,bar);
  }else if(tab==='make'&&current==='smith'){const body=element('div');body.className='mf-make-body';renderMake(body,scroll);dialog.append(tabs,body,receipt,bar);}
  else dialog.append(tabs,scroll,receipt,bar);
  // A trade just went through: the receipt line pops once (layout read only here, at the trade).
  if(traded){receipt.classList.remove('is-done');if(!reducedMotion()){void receipt.offsetWidth;receipt.classList.add('is-done');}traded=null;}
  if(tab==='buy')for(const [id,cost] of Object.entries(STOCK[current]))stepRow(scroll,id,itemName(id),itemNote(id)??t('shop.inBag',{n:state.bag[id]??0}),price(cost));
  else if(tab==='sell'){
   for(const [id,n] of Object.entries(state.bag))if(n&&TOWN_ITEMS[id]?.sell)stepRow(scroll,id,itemName(id),t('shop.inBag',{n}),price(TOWN_ITEMS[id].sell));
   if(!rows.length)scroll.append(element('p',t('shop.nothingToSell')));
  }else if(current!=='smith')for(const [id,recipe] of Object.entries(RECIPES[current])){
   const details=Object.entries(recipe.inputs).map(([key,n])=>itemName(key)+' '+(state.bag[key]??0)+'/'+n);
   stepRow(scroll,id,itemName(id),details.join(' · '),price(recipe.gold));
   // What it does, and how many there are already (2026-12-24).
   const line=rows.at(-1).line,note=itemNote(id);
   if(note){const what=element('small',note);what.className='mf-brew-note';line.querySelector('strong').after(what);}
   line.querySelector('strong').append(Object.assign(element('em',t('shop.inBag',{n:state.bag[id]??0})),{className:'mf-brew-owned'}));
  }
  cursor=Math.min(cursor,Math.max(0,rows.length-1));
  if(rows[cursor]?.pick){makeDetail.dataset.item='';pickPiece(rows[cursor].id);}
  for(const id of Object.keys(cart))if(!rows.some(line=>line.id===id))delete cart[id];
  refresh();if(leaving&&mode==='shop'&&dialog.open&&!measuring){lockHeight();return;}
  if(dialog.open&&!measuring)focusList();
 }
 // The smith's repair (2026-12-08): every worn piece that is not at full durability, each with its cost,
 // and one button for all of them.
 function renderRepair(state){
  header(t('shop.repairTitle'),askSmith);
  const scroll=element('section');scroll.className='mf-shop-scroll';dialog.append(scroll,receipt);
  if(traded){receipt.classList.remove('is-done');if(!reducedMotion()){void receipt.offsetWidth;receipt.classList.add('is-done');}traded=null;}
  const pieces=Object.keys(state.bag).filter(id=>TOWN_ITEMS[id]?.slot&&!TOWN_ITEMS[id].chain&&economy.repairCost(id)>0);
  let all=0;
  for(const id of pieces){
   const w=economy.gear(id),cost=economy.repairCost(id);all+=cost;
   const line=row(scroll,gearName(id,w.blessed,w.quality)+(w.level?' +'+w.level:''),t('char.durability',{hp:w.hp,max:w.max})+(w.hp===0?' · '+t('shop.broken'):''),id);
   const tag=element('b',price(cost));tag.className='mf-shop-price';line.append(tag);
   addButton(line,t('shop.repairOne'),()=>{const ok=economy.repair(id);receipt.textContent=ok?t('shop.repairedItem',{name:itemName(id)}):t('shop.failed');if(ok){onChange();traded='repair';sound?.('gold_pickup',{volume:.7});}render();},economy.gold<cost);
  }
  if(!pieces.length)scroll.append(element('p',t('shop.nothingToRepair')));
  const bar=element('div');bar.className='mf-shop-bar';
  const sumLine=element('strong',t('shop.total',{n:all.toLocaleString(lang())}));bar.append(sumLine);
  addButton(bar,t('shop.repairAll'),()=>{
   let done=0;for(const id of pieces)if(economy.repairCost(id)>0&&economy.gold>=economy.repairCost(id)&&economy.repair(id))done++;
   receipt.textContent=done?t('shop.repairedAll',{n:done}):t('shop.failed');if(done){onChange();traded='repair';sound?.('gold_pickup',{volume:.7});}render();
  },!pieces.length||economy.gold<all).classList.add('mf-shop-act');
  dialog.append(bar);
 }
 // The smith's bench: choose a piece, repair it, temper it.
 function renderBench(state){
  header(t('shop.workbench'),askSmith);
  const scroll=element('section');scroll.className='mf-shop-scroll';dialog.append(scroll,receipt);
  if(traded){receipt.classList.remove('is-done');if(!reducedMotion()){void receipt.offsetWidth;receipt.classList.add('is-done');}traded=null;}
  const id=smithTarget??state.equipped.sword,w=economy.gear(id),item=TOWN_ITEMS[id],name=gearName(id,w.blessed,w.quality);
  const ownedIds=Object.keys(state.bag).filter(k=>!!TOWN_ITEMS[k].slot&&!TOWN_ITEMS[k].chain);
  const select=element('select');select.className='mf-bench-select-native';select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.setAttribute('aria-label',t('shop.target'));
  for(const key of ownedIds){const option=element('option',gearName(key,economy.gear(key).blessed,economy.gear(key).quality));option.value=key;option.selected=key===id;select.append(option);}
  select.onchange=()=>{smithTarget=select.value;render();};
  // In-theme custom equipment picker (2026-12-09, user review): replaces the white iOS native
  // <select> sheet while keeping the synchronized hidden <select> for tests and legacy scripts.
  const picker=element('div');picker.className='mf-bench-picker';
  const pickerBtn=element('button');pickerBtn.type='button';pickerBtn.className='mf-bench-picker-btn';
  pickerBtn.setAttribute('aria-haspopup','listbox');pickerBtn.setAttribute('aria-expanded','false');pickerBtn.setAttribute('aria-label',t('shop.target'));
  const badgeText=(key,kw,ki)=>{
   const badges=[];
   if(state.equipped?.[ki.slot]===key)badges.push(t('char.equipped'));
   if(kw.hp===0)badges.push(t('shop.broken'));
   return badges;
  };
  const appendBadges=(parent,key,kw,ki)=>{
   for(const label of badgeText(key,kw,ki)){
    const b=element('em',label);b.className='mf-bench-badge'+(kw.hp===0&&label===t('shop.broken')?' is-broken':'');parent.append(b);
   }
  };
  const curIcon=townItemIcon(doc,id);curIcon.classList.add('mf-a11y-fixed');if(w.quality)curIcon.dataset.quality=w.quality;
  const curLabel=element('span');curLabel.className='mf-bench-picker-label';
  const curTitle=element('strong',name+(w.level?' +'+w.level:''));if(w.quality){curTitle.className='mf-craft-name';curTitle.dataset.quality=w.quality;}
  const curMeta=element('small',(item.slot==='sword'?t('shop.attack',{n:w.attack}):t('shop.defense',{n:w.defense}))+' · '+t('char.durability',{hp:w.hp,max:w.max}));
  curLabel.append(curTitle,curMeta);appendBadges(curLabel,id,w,item);pickerBtn.append(curIcon,curLabel);
  const pickerMenu=element('ul');pickerMenu.className='mf-bench-picker-menu';pickerMenu.setAttribute('role','listbox');pickerMenu.hidden=true;
  const optionButtons=[];
  const setPickerOpen=(open,restoreFocus=false)=>{
   pickerMenu.hidden=!open;pickerBtn.setAttribute('aria-expanded',String(open));
   closeOpenPicker=open?(focusBack=>setPickerOpen(false,focusBack)):null;
   if(open){const active=optionButtons.find(b=>b.getAttribute('aria-selected')==='true')??optionButtons[0];active?.focus?.({preventScroll:true});}
   else if(restoreFocus)pickerBtn.focus?.({preventScroll:true});
  };
  for(const key of ownedIds){
   const kw=economy.gear(key),ki=TOWN_ITEMS[key],kName=gearName(key,kw.blessed,kw.quality);
   const li=element('li'),optBtn=element('button');optBtn.type='button';optBtn.className='mf-bench-picker-item';
   optBtn.setAttribute('role','option');optBtn.setAttribute('aria-selected',String(key===id));optBtn.dataset.item=key;
   const check=element('span',key===id?'✓':'');check.className='mf-bench-picker-check mf-a11y-fixed';check.setAttribute('aria-hidden','true');
   const optIcon=townItemIcon(doc,key);optIcon.classList.add('mf-a11y-fixed');if(kw.quality)optIcon.dataset.quality=kw.quality;
   const optLabel=element('span');optLabel.className='mf-bench-picker-label';
   const optTitle=element('strong',kName+(kw.level?' +'+kw.level:''));if(kw.quality){optTitle.className='mf-craft-name';optTitle.dataset.quality=kw.quality;}
   const optMeta=element('small',(ki.slot==='sword'?t('shop.attack',{n:kw.attack}):t('shop.defense',{n:kw.defense}))+' · '+t('char.durability',{hp:kw.hp,max:kw.max}));
   optLabel.append(optTitle,optMeta);appendBadges(optLabel,key,kw,ki);optBtn.append(check,optIcon,optLabel);
   optBtn.onclick=()=>{smithTarget=key;render();dialog.querySelector('.mf-bench-picker-btn')?.focus?.({preventScroll:true});};
   li.append(optBtn);pickerMenu.append(li);optionButtons.push(optBtn);
  }
  pickerMenu.addEventListener('keydown',event=>{
   if(!optionButtons.length)return;
   const idx=optionButtons.indexOf(doc.activeElement);
   let next=-1;
   if(event.key==='ArrowDown')next=(idx+1)%optionButtons.length;
   else if(event.key==='ArrowUp')next=(idx<=0?optionButtons.length:idx)-1;
   else if(event.key==='Home')next=0;
   else if(event.key==='End')next=optionButtons.length-1;
   else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setPickerOpen(false,true);return;}
   else return;
   event.preventDefault();optionButtons[next]?.focus?.({preventScroll:true});
  });
  pickerBtn.onclick=()=>setPickerOpen(pickerMenu.hidden,false);
  pickerBtn.addEventListener('keydown',event=>{if((event.key==='ArrowDown'||event.key==='ArrowUp')&&pickerMenu.hidden){event.preventDefault();setPickerOpen(true,false);}});
  picker.append(select,pickerBtn,pickerMenu);scroll.append(picker);
  // One panel for the piece (2026-12-24): what the next attempt makes of it, how worn it is, and what it costs. The
  // name is in the picker above; the one big button is at the bottom.
  const stat=item.slot==='sword'?w.attack:w.defense,gain=grade=>signed(stat+forgeGain(item.slot,grade,w.blessed)),full=w.level>=FORGE_RULES.maxLevel;
  const panel=element('div');panel.className='mf-enhance';
  const next=element('section');next.className='mf-enhance-next';
  const arrow=element('p');arrow.className='mf-enhance-stat';arrow.append(element('small',statName(id)),element('b',signed(stat)));
  if(!full)arrow.append(element('i','→'),element('strong',gain('Success')),element('em',t('shop.forgeOnPerfect',{value:gain('Perfect')})));
  const track=element('p',t('shop.forgeCount')+' '+w.level+' / '+FORGE_RULES.maxLevel);track.className='mf-enhance-count';
  next.append(arrow,track,forgeHistory(doc,w.level,state.condition[id]?.grades));
  const wear=element('div');wear.className='mf-shop-row mf-enhance-wear';
  const cost=economy.repairCost(id),wearText=element('span'),meter=element('i');meter.className='mf-enhance-meter';meter.setAttribute('aria-hidden','true');
  meter.style.setProperty('--full',(w.max?Math.round(w.hp/w.max*100):0)+'%');if(w.hp===0)meter.dataset.broken='';
  wearText.append(element('small',t('char.durability',{hp:w.hp,max:w.max})+(w.hp===0?' · '+t('shop.broken'):'')),meter);wear.append(wearText);
  if(cost&&economy.gold<cost){const why=element('small',t('shop.noGold'));why.className='mf-shop-why';wearText.append(why);}
  addButton(wear,cost?t('shop.repair',{cost}):t('shop.repairFull'),()=>{const ok=economy.repair(id);receipt.textContent=ok?t('shop.repaired'):t('shop.failed');if(ok){onChange();traded='repair';sound?.('gold_pickup',{volume:.7});}render();},!cost||economy.gold<cost);
  // U51 (2026-11-29): one short line here; the gains and the wear are on the enhancing screen itself.
  const forge=element('section');forge.className='mf-shop-row mf-enhance-cost';
  const about=element('span'),uses=FORGE_MATERIALS.find(key=>state.bag[key]),chips=element('ul');chips.className='mf-make-needs';
  about.append(element('strong',t('shop.materials')+' · '+t('shop.usesOne')));
  // With none in the bag, the kinds that would do, each at zero.
  for(const key of FORGE_MATERIALS)if(state.bag[key]||!uses){
   const chip=element('li'),pic=townItemIcon(doc,key);pic.classList.add('mf-a11y-fixed');chip.dataset.enough=String(!!state.bag[key]);if(key===uses)chip.dataset.next='';
   chip.append(pic,element('span',itemName(key)),element('b','×'+(state.bag[key]??0)));if(!state.bag[key])chip.title=itemSource(key)??'';chips.append(chip);
  }
  about.append(chips);
  const note=element('small',t('forge.temperNoteShort',{maxLevel:FORGE_RULES.maxLevel}));
  note.title=t('forge.temperNote',FORGE_RULES);   // the whole rule (the durability floor) on hover
  const saved=element('small',t('shop.forgeSaved'));saved.className='mf-forge-saved';about.append(note,saved);forge.append(about);
  panel.append(next,wear,forge);scroll.append(panel);
  const foot=element('div');foot.className='mf-shop-bar mf-enhance-bar';
  // Why it cannot be enhanced now (U51: the button was only greyed out). Full: the button says so itself.
  const short=w.hp===0?'shop.broken':full||economy.canForge(id)?null:!uses?'shop.noMaterial':'shop.noGold';
  const words=element('strong',short?t(short):uses&&!full?itemName(uses)+' ×1':'');if(short)words.className='mf-shop-why';foot.append(words);
  addButton(foot,full?t('shop.forgeMaxed',FORGE_RULES):t('shop.forge',{cost:economy.forgeCost(id)}),()=>beginForge(id),!economy.canForge(id)).classList.add('mf-shop-act');
  dialog.append(foot);
  if(economy.canForge(id))prepareBench(id);
 }
 // The temper (2026-11-27, user review: "no background sound, no effect, too plain").
 // A first-person bench: the piece on the anvil, the left hand on its grip, the hammer
 // in the right (forge-bench.js: the game's own scene and camera; a 2D bench when that
 // is unavailable or not ready). A ring centred on the piece grows and shrinks
 // (forge-ring.js); its size when struck is the grade: yellow great success, green
 // success, grey near miss, black failed. The timing is the 2026-11-26 sweep
 // (forgePulse: the ring closes when the old mark crossed the middle, faster with each
 // attempt made); +N counts attempts and each is saved at once. The result's buttons
 // wait 0.45 s so the striking tap cannot also press them.
 const ZONES=[['Perfect','perfect'],['Success','success'],['Near miss','near'],['Failed','failed']];
 // About 1.5 s of frames for the 3D bench to become ready before the 2D bench stays, counted once the hold
 // below has ended. The ring holds still (taps ignored) while the 3D bench is still being made or drawn for
 // the first time, up to BENCH_HOLD_MS: the strike is meant on the 3D bench (2026-12-02: with the new anvil
 // and hammer models the phone missed the 1.5 s window and every temper stayed on the 2D bench).
 const FLAT_AFTER_FRAMES=90,BENCH_HOLD_MS=4500;
 // The beat between the strikes of one attempt: the hammer lands and lifts, the ring starts again.
 const STRIKE_BEAT_MS=560;
 const signed=n=>(n>0?'+':'')+n;
 const statName=id=>t(TOWN_ITEMS[id].slot==='sword'?'char.attack':'char.defense');
 const gainText=(id,n)=>t('shop.gradeGain',{stat:statName(id),n});
 function wearText(grade){
  const low=forgeGradeWear(grade,FORGE_WEAR_RANGE.min),high=forgeGradeWear(grade,FORGE_WEAR_RANGE.max);
  return high?t('forge.wearRange',{min:low,max:high}):t('forge.noWear');
 }
 function forgeStock(lastUsed){
  const bag=economy.state.bag;
  const items=FORGE_MATERIALS.filter(id=>bag[id]||id===lastUsed).map(id=>itemName(id)+' ×'+(bag[id]??0));
  const stock=element('small',t('shop.forgeStock',{items:items.join(' · ')||'0'}));
  stock.className='mf-forge-stock';
  return stock;
 }
 function forgeCard(id,lastUsed){
  const item=TOWN_ITEMS[id],w=economy.gear(id),attack=item.slot==='sword',now=attack?w.attack:w.defense;
  const card=element('div'),icon=townEquipmentIcon(doc,id,w.level,w.quality),text=element('div'),stats=element('dl');
  card.className='mf-forge-item mf-equipment-card';icon.classList.add('mf-forge-icon');
  const stat=(label,value)=>{const pair=element('div');pair.append(element('dt',label),value);stats.append(pair);};
  const change=element('dd');change.append(signed(now)+' → ',element('strong',signed(now+forgeGain(item.slot,'Success',w.blessed))));
  change.append(' ',element('small',t('shop.forgeOnPerfect',{value:signed(now+forgeGain(item.slot,'Perfect',w.blessed))})));
  stat(statName(id),change);
  stat(t('shop.forgeDurability'),element('dd',w.hp+'/'+w.max));
  stat(t('shop.forgeCount'),element('dd',w.level+' / '+FORGE_RULES.maxLevel));
  const material=FORGE_MATERIALS.find(key=>economy.state.bag[key]);
  const cost=element('small',material?t('shop.forgeCost',{cost:economy.forgeCost(id),material:itemName(material),n:economy.state.bag[material]}):t('shop.forgeNeedsMaterial'));
  cost.className='mf-forge-cost';text.append(element('strong',gearName(id,w.blessed,w.quality)+' +'+w.level),stats,forgeHistory(doc,w.level,economy.state.condition[id]?.grades),cost,forgeStock(lastUsed));
  card.append(icon,text);return card;
 }
 // The four grades: their colour, what the stat gains and what the maximum loses.
 function forgeLegend(id){
  const legend=element('ol'),w=economy.gear(id),slot=TOWN_ITEMS[id].slot;legend.className='mf-bench-legend';
  const same=new Set(ZONES.map(([grade])=>wearText(grade))).size===1;
  for(const [grade,key] of ZONES){
   const line=element('li'),swatch=element('i');line.dataset.zone=key;swatch.setAttribute('aria-hidden','true');
   line.append(swatch,element('b',gradeLabel(grade)),element('span',gainText(id,forgeGain(slot,grade,w.blessed))));
   if(!same)line.append(element('small',wearText(grade)));
   legend.append(line);
  }
  if(same)legend.append(Object.assign(element('li',wearText(ZONES[0][0])),{className:'mf-bench-legend-wear'}));   // every grade wears it the same: said once
  return legend;
 }
 // The 3D bench for this piece, made while the bench view is open (shaders compile
 // before the temper starts) and dropped when the shop closes or the piece changes.
 // A piece may come later (a sword that is not worn loads its shape): the 2D bench shows until then,
 // and a piece that arrives for a bench no longer wanted is disposed at once.
 function prepareBench(id){
  if(benchFor===id&&(bench||benchPending))return;
  dropBench();
  let place=null;
  try{place=stage?.();}catch{place=null;}
  if(!place)return;
  const ticket=++benchTicket;benchFor=id;
  warmForgeModels(place);
  const make=(piece,models=null)=>{
   if(ticket!==benchTicket||benchFor!==id){if(!piece?.mesh)piece?.dispose?.();return;}
   benchPending=false;
   try{
    bench=createForgeBench({scene:place.scene,camera:place.camera,canvas:place.canvas,piece,itemId:id,warriorMeshes:place.warriorMeshes,slot:TOWN_ITEMS[id].slot,reduced:reducedMotion,models,smithy:place.smithy??null});
    benchCanvas=place.canvas;void bench.warm();
    if(forging?.id===id){bench.reset();layoutBench();}
   }catch(error){if(!piece?.mesh)piece?.dispose?.();console.warn('[Forge bench] 3D bench unavailable',error);bench=null;benchFor=null;}
  };
  let piece=null;try{piece=place.piece?.(id)??null;}catch{piece=null;}
  // Models loaded (or none to load) and the piece at hand: the bench is built now, as before the models.
  const waiting=typeof piece?.then==='function',modelsLater=forgeModels&&!forgeModels.settledFor(id);
  if(!waiting&&!modelsLater){make(piece,forgeModels?.models??null);return;}
  const pieceReady=waiting?piece.then(value=>value,()=>null):Promise.resolve(piece);
  benchPending=true;
  void Promise.all([pieceReady,modelsLater?forgeModels.piece(id).catch(()=>null):forgeModels?.models??null]).then(([value,models])=>make(value,models));
 }
 // The smith's anvil, hammer and armour models (prop-models.js) start loading when his shop opens, so the
 // bench rarely waits for them; one set per shop session and scene, released by finish().
 function warmForgeModels(place){
  if(!place?.scene||forgeScene===place.scene)return;
  forgeModels?.dispose();forgeModels=createForgeModels(place.scene);forgeScene=place.scene;
 }
 function showFlat(){
  const f=forging;if(f){f.flat=true;f.area.classList.add('is-flat');}
  dialog.classList.remove('is-3d');delete root.dataset.forgeDrawn;
 }
 function dropBench(){
  benchTicket++;benchPending=false;
  // No 3D bench after all: the held ring starts now on the 2D bench.
  if(forging?.holding){forging.holding=false;started=win.performance.now();forging.area.classList.remove('is-holding');}
  if(bench){try{bench.dispose();}catch(error){console.warn('[Forge bench]',error);}}
  bench=null;benchFor=null;benchCanvas=null;showFlat();
 }
 // Where the ring sits and how big it is: read when the view opens and on resize only.
 function layoutBench(){
  const f=forging;if(!f)return;
  const area=f.area.getBoundingClientRect?.(),spot=f.focus.getBoundingClientRect?.();
  if(!area?.width||!spot?.width)return;
  // In 3D the strike point lies a little low, so that the smithy shows above it (on a wide field the smith's face under the title), and there a little
  // to the right, so that the hand on the sword's grip clears the panels.
  const deep=!!bench,wide=spot.width>spot.height*1.6,x=spot.left+spot.width*(deep&&wide?.53:.5),y=spot.top+spot.height*(deep?wide?.62:.57:.5);
  let radius=Math.min(spot.width,spot.height)*.46;
  if(bench&&benchCanvas){
   const pixels=bench.layout({x,y},benchCanvas.getBoundingClientRect());
   if(pixels)radius=Math.max(44,Math.min(radius*1.15,pixels*.27));
  }
  f.ring.place(x-area.left,y-area.top,radius);
  // A resize clears the canvas: draw the bench again even when it is at rest.
  if(bench&&!frame)frame=win.requestAnimationFrame(drawBench);
 }
 // Leaving the temper (back to the bench, another attempt, or closing).
 function endForge(){
  if(!forging)return;
  win.removeEventListener?.('resize',layoutBench);
  if(forging.next){win.clearTimeout(forging.next);forging.next=0;}
  forgeSound(sound,'forge:ambience:end');
  // The paused world under the dialog still shows the bench's last frame; hide it until the shop closes.
  if(dialog.classList.contains('is-3d'))root.dataset.forgeStale='';
  forging=null;dialog.classList.remove('is-bench','is-3d');delete root.dataset.forgeBench;delete root.dataset.forgeDrawn;
  bench?.reset();
 }
 function drawBench(time){
  frame=0;const f=forging;if(!f)return;
  // Held: the 3D bench is still coming (made or warming). The pulse starts from rest when it draws.
  if(f.holding&&(!f.flat||time>=f.holdUntil||!(bench||benchPending))){f.holding=false;started=time;f.area.classList.remove('is-holding');}
  if(f.holding)started=time;
  if(!f.struck){
   const pulse=forgePulse(time-started,f.level,f.speedScale);
   f.lastPulse=pulse;f.ring.set(pulse);
  }
  if(bench){
   let drawn=false;
   try{drawn=bench.draw(time,f.lastPulse);}catch(error){console.warn('[Forge bench] draw failed; 2D bench',error);dropBench();}
   if(drawn&&f.flat){
    f.flat=false;f.area.classList.remove('is-flat');dialog.classList.add('is-3d');
    // The first 3D frame ends the hold: the pulse starts from rest now.
    if(f.holding){f.holding=false;started=time;f.area.classList.remove('is-holding');}
    delete root.dataset.forgeStale;root.dataset.forgeDrawn='';
   }
   else if(!drawn&&f.flat&&!f.holding&&++f.waits>FLAT_AFTER_FRAMES)dropBench();
  }
  if(!f.struck||(bench&&!f.flat&&time<f.until))frame=win.requestAnimationFrame(drawBench);
 }
 // Making a piece at the bench: the same anvil, ring and hammer as the temper, five strikes, no cost until
 // the last. Its quality comes from the strikes (craftQuality) and goes into its name and its icon's frame.
 // What each quality adds to a piece or takes from it.
 function qualityList(item){
  const list=element('ol');list.className='mf-craft-qualities';
  for(const q of QUALITY){
   const line=element('li'),bonus=item.slot==='sword'?q.attack:q.defense;line.dataset.quality=q.key;
   line.append(element('b',qualityWord(q.key,item.slot)),element('span',bonus?((bonus>0?'+':'')+bonus):'±0'));list.append(line);
  }
  return list;
 }
 function craftCard(id){
  const item=TOWN_ITEMS[id],recipe=RECIPES[current][id],card=element('div'),text=element('div'),stats=element('dl');
  card.className='mf-forge-item mf-equipment-card';const icon=townItemIcon(doc,id);icon.classList.add('mf-forge-icon');
  const pair=(label,value)=>{const row=element('div');row.append(element('dt',label),element('dd',value));stats.append(row);};
  if(item.attack)pair(t('char.attack'),'+'+item.attack);
  if(item.defense)pair(t('char.defense'),'+'+item.defense);
  pair('G',price(recipe.gold));
  const need=Object.entries(recipe.inputs).map(([key,n])=>itemName(key)+' '+(economy.state.bag[key]??0)+'/'+n).join(' · ');
  const mats=element('small',need);mats.className='mf-craft-materials';
  text.append(element('strong',itemName(id)),stats,mats,qualityList(item));card.append(icon,text);return card;
 }
 function beginCraft(id){
  stop();endForge();rows=[];dialog.replaceChildren();dialog.style.height='';dialog.dataset.mode='bench';dialog.classList.add('is-bench');receipt.textContent='';
  const head=element('header');
  head.append(element('h2',t('craft.title',{name:itemName(id)})));addButton(head,t('panel.back'),render);dialog.append(head);
  const area=element('section');area.className='mf-bench is-flat is-craft';area.tabIndex=0;area.setAttribute('aria-label',t('forge.tap'));
  const focus=element('div'),flat=element('div'),anvil=element('i'),piece=townItemIcon(doc,id);
  focus.className='mf-bench-focus';focus.setAttribute('role','img');focus.setAttribute('aria-label',t('forge.ring'));
  flat.className='mf-bench-flat';flat.setAttribute('aria-hidden','true');anvil.className='mf-bench-anvil';piece.classList.add('mf-bench-piece');
  flat.append(anvil,piece);focus.append(flat);
  const ring=createForgeRing(doc,forgeZones(0));
  const burst=element('div');burst.className='mf-bench-burst';
  for(const name of ['glow','rays','smoke','crack'])burst.append(Object.assign(element('i'),{className:'mf-bench-'+name}));
  ring.node.append(burst);
  const side=element('div');side.className='mf-bench-side';side.append(craftCard(id));
  const speedScale=craftStrikeSpeed(random);
  const hint=element('p',t('forge.tap')+' · '+t('forge.speed',{n:Math.round(speedScale*100)}));hint.className='mf-bench-hint';
  const hits=element('p');hits.className='mf-bench-hits';hits.setAttribute('aria-label',t('forge.strikeOf',{n:1,total:CRAFT_STRIKES}));
  for(let i=0;i<CRAFT_STRIKES;i++)hits.append(element('i'));
  const rule=element('p',t('craft.rule'));rule.className='mf-bench-saved mf-bench-rule';
  const foot=element('div');foot.className='mf-bench-foot';foot.append(hits,hint,rule);
  const result=element('div');result.className='mf-bench-result';result.hidden=true;result.setAttribute('role','status');
  area.append(focus,ring.node,side,foot,result);dialog.append(area);
  forging={id,level:0,speedScale,lastPulse:1,craft:true,area,focus,ring,burst,hint,hits,foot,result,side,struck:false,flat:true,waits:0,until:0,holding:false,holdUntil:0,strikes:[],next:0};
  root.dataset.forgeBench='';
  prepareBench(id);bench?.reset();
  ring.set(1);started=win.performance.now();
  if(bench||benchPending){forging.holding=true;forging.holdUntil=started+BENCH_HOLD_MS;area.classList.add('is-holding');}
  layoutBench();win.addEventListener?.('resize',layoutBench);
  forgeSound(sound,'forge:ambience');onPause();
  if(!frame)frame=win.requestAnimationFrame(drawBench);area.focus?.({preventScroll:true});
 }
 function finishCraft(f,hit,hitKey,time){
  const quality=craftQuality(f.strikes),made=economy.craftAll(current,{[f.id]:1},{quality});
  const resultKey=made?(quality==='legendary'||quality==='excellent'?'perfect':quality==='sharp'||quality==='plain'?'success':quality==='rough'?'near':'failed'):'failed';
  if(made){const next={...cart};delete next[f.id];cart=next;onChange();traded='make';}
  const name=made?t('item.withQuality',{q:qualityWord(quality,TOWN_ITEMS[f.id].slot),name:itemName(f.id)}):t('shop.failed');
  receipt.textContent=made?t('shop.madeItems',{items:name+' ×1'})+(made.blessed.length?' '+t('shop.blessedMade',{name:gearName(f.id,true,quality)}):''):t('shop.failed');
  f.area.classList.add('is-struck');f.area.dataset.grade=resultKey;f.burst.dataset.grade=resultKey;f.area.dataset.quality=quality;
  forgeSound(sound,'forge:strike:'+hitKey);if(made)forgeSound(sound,'forge:result:'+resultKey);
  if(bench&&!f.flat){bench.strike(hit,time);f.until=time+1600;}
  else flatSparks(f.burst,hit);
  f.foot.hidden=true;
  const actions=element('div');actions.className='mf-bench-actions';
  const again=addButton(actions,t('craft.again'),()=>{if(fits({[f.id]:1}))beginCraft(f.id);},true);
  const back=addButton(actions,t('panel.back'),render,true);
  const marks=f.hits.cloneNode(true);marks.removeAttribute('aria-label');
  const title=element('strong',name);title.className='mf-craft-name';if(made)title.dataset.quality=quality;
  const icon=townItemIcon(doc,f.id);icon.classList.add('mf-craft-icon','mf-a11y-fixed');if(made)icon.dataset.quality=quality;
  const canMore=fits({[f.id]:1}),whyText=!canMore?(RECIPES[current]?.[f.id]?.gold>economy.gold?t('shop.noGold'):t('shop.noMaterial')):'';
  const whyEl=whyText?Object.assign(element('small',whyText),{className:'mf-shop-why'}):null;
  f.result.replaceChildren(...[icon,title,marks,element('span',made?t('craft.qualityNote.'+quality):''),whyEl,actions].filter(Boolean));
  f.result.hidden=false;
  armTimer=win.setTimeout(()=>{armTimer=0;again.disabled=!fits({[f.id]:1});back.disabled=false;(again.disabled?back:again).focus?.({preventScroll:true});},450);
 }
 function beginForge(id){
  if(!economy.canForge(id))return;
  stop();endForge();rows=[];dialog.replaceChildren();dialog.style.height='';dialog.dataset.mode='bench';dialog.classList.add('is-bench');receipt.textContent='';
  const w=economy.gear(id),level=w.level,head=element('header');
  head.append(element('h2',t('shop.temperTitle',{name:gearName(id,w.blessed,w.quality)})));addButton(head,t('panel.back'),render);dialog.append(head);
  const area=element('section');area.className='mf-bench is-flat';area.tabIndex=0;area.setAttribute('aria-label',t('forge.tap'));
  // The free middle of the view: the strike point (and the ring) sit at its centre; the
  // 2D bench draws its anvil and the piece's picture there.
  const focus=element('div'),flat=element('div'),anvil=element('i'),piece=townEquipmentIcon(doc,id,level);
  focus.className='mf-bench-focus';focus.setAttribute('role','img');focus.setAttribute('aria-label',t('forge.ring'));
  flat.className='mf-bench-flat';flat.setAttribute('aria-hidden','true');anvil.className='mf-bench-anvil';piece.classList.add('mf-bench-piece');
  flat.append(anvil,piece);focus.append(flat);
  const ring=createForgeRing(doc,forgeZones(level));
  // Result effects, centred on the ring: burst (great), glow (success), smoke (near), crack (failed).
  const burst=element('div');burst.className='mf-bench-burst';
  for(const name of ['glow','rays','smoke','crack'])burst.append(Object.assign(element('i'),{className:'mf-bench-'+name}));
  ring.node.append(burst);
  const side=element('div');side.className='mf-bench-side';side.append(forgeCard(id),forgeLegend(id));
  const hint=element('p',t('forge.tap')+' · '+t('forge.speed',{n:Math.round(100*(1+FORGE_RULES.speedPerLevel*level))}));hint.className='mf-bench-hint';
  const saved=element('p',t('shop.forgeSaved'));saved.className='mf-bench-saved';
  // Three strikes make one attempt (2026-12-08, user): a mark per strike, and the rule.
  const hits=element('p');hits.className='mf-bench-hits';hits.setAttribute('aria-label',t('forge.strikeOf',{n:1,total:TEMPER_STRIKES}));
  for(let i=0;i<TEMPER_STRIKES;i++)hits.append(element('i'));
  const rule=element('p',t('forge.threeRule'));rule.className='mf-bench-saved mf-bench-rule';
  const foot=element('div');foot.className='mf-bench-foot';foot.append(hits,hint,saved,rule);
  const result=element('div');result.className='mf-bench-result';result.hidden=true;result.setAttribute('role','status');
  area.append(focus,ring.node,side,foot,result);dialog.append(area);
  forging={id,level,speedScale:1,lastPulse:1,area,focus,ring,burst,hint,hits,foot,result,side,struck:false,flat:true,waits:0,until:0,holding:false,holdUntil:0,strikes:[],next:0};
  root.dataset.forgeBench='';
  prepareBench(id);bench?.reset();
  ring.set(1);started=win.performance.now();
  // A 3D bench on its way: hold the ring until it draws (drawBench), at most BENCH_HOLD_MS.
  if(bench||benchPending){forging.holding=true;forging.holdUntil=started+BENCH_HOLD_MS;area.classList.add('is-holding');}
  layoutBench();win.addEventListener?.('resize',layoutBench);
  forgeSound(sound,'forge:ambience');onPause();
  if(!frame)frame=win.requestAnimationFrame(drawBench);area.focus?.({preventScroll:true});
 }
 // The 2D bench's sparks (the 3D bench throws its own).
 function flatSparks(burst,grade){
  const count=reducedMotion()?0:{Perfect:14,Success:8,'Near miss':4}[grade]??0;
  for(let i=0;i<count;i++){
   const spark=element('i');spark.className='mf-bench-spark';
   const angle=Math.PI*(1.05+.9*i/Math.max(1,count-1)),reach=2.2+1.6*((i*7)%5)/4;
   spark.style.setProperty('--dx',(Math.cos(angle)*reach).toFixed(2)+'rem');spark.style.setProperty('--dy',(Math.sin(angle)*reach).toFixed(2)+'rem');
   burst.append(spark);
  }
  if(count)sparkTimer=win.setTimeout(()=>{sparkTimer=0;for(const spark of [...burst.querySelectorAll('.mf-bench-spark')])spark.remove();},900);
 }
 function strike(){
  const f=forging;if(!f||f.struck||f.holding)return;
  f.struck=true;
  const time=win.performance.now(),position=forgeCursor(time-started,f.level,f.speedScale),hit=gradeStrike(position,f.level),hitKey=GRADE_KEYS[hit];
  f.lastPulse=forgeError(position);f.ring.set(f.lastPulse);bench?.setPulse?.(f.lastPulse);
  if(frame&&(!bench||f.flat)){win.cancelAnimationFrame(frame);frame=0;}
  f.strikes.push(hit);
  const mark=f.hits.children[f.strikes.length-1];if(mark)mark.dataset.grade=hitKey;
  const total=f.craft?CRAFT_STRIKES:TEMPER_STRIKES;
  if(f.strikes.length<total){
   // Not the last strike: its sound, sparks and colour, then the ring starts again after a beat.
   f.area.dataset.grade=hitKey;f.burst.dataset.grade=hitKey;forgeSound(sound,'forge:strike:'+hitKey);
   if(bench&&!f.flat){bench.strike(hit,time,false);f.until=time+STRIKE_BEAT_MS;if(!frame)frame=win.requestAnimationFrame(drawBench);}
   else flatSparks(f.burst,hit);
   f.hits.setAttribute('aria-label',t('forge.strikeOf',{n:f.strikes.length+1,total}));
   f.next=win.setTimeout(()=>{
    f.next=0;if(forging!==f)return;
    if(f.craft){f.speedScale=craftStrikeSpeed(random);f.hint.textContent=t('forge.tap')+' · '+t('forge.speed',{n:Math.round(f.speedScale*100)});}
    f.struck=false;f.lastPulse=1;f.ring.set(1);delete f.area.dataset.grade;delete f.burst.dataset.grade;bench?.reset();started=win.performance.now();
    if(!frame)frame=win.requestAnimationFrame(drawBench);
   },STRIKE_BEAT_MS);
   return;
  }
  if(f.craft){finishCraft(f,hit,hitKey,time);return;}
  const before=economy.gear(f.id),paid=FORGE_MATERIALS.find(id=>economy.state.bag[id]),grade=economy.forgeGrade(combineForgeStrikes(f.strikes),f.id);
  if(grade)onChange();
  const w=economy.gear(f.id),key=grade?GRADE_KEYS[grade]:'failed',name=gearName(f.id,w.blessed,w.quality)+' +'+w.level;
  receipt.textContent=grade?gradeLabel(grade)+' · '+name:t('shop.failed');
  f.area.classList.add('is-struck');f.area.dataset.grade=key;f.burst.dataset.grade=key;
  forgeSound(sound,'forge:strike:'+hitKey);if(grade)forgeSound(sound,'forge:result:'+key);
  if(bench&&!f.flat){bench.strike(hit,time);f.until=time+1600;}
  else flatSparks(f.burst,hit);
  f.side.replaceChildren(forgeCard(f.id,grade?paid:null),forgeLegend(f.id));f.foot.hidden=true;
  const actions=element('div');actions.className='mf-bench-actions';
  const again=addButton(actions,w.level>=FORGE_RULES.maxLevel?t('shop.forgeMaxed',FORGE_RULES):t('shop.forgeAgain',{cost:economy.forgeCost(f.id)}),()=>beginForge(f.id),true);
  const back=addButton(actions,t('panel.back'),render,true);
  const change=element('dl');change.className='mf-bench-change';
  const pair=(label,from,to,note)=>{
   const line=element('div'),value=element('dd');value.append(from+' → ',element('b',to));
   if(note)value.append(' ',element('small',note));line.append(element('dt',label),value);change.append(line);
  };
  if(grade){
   const stat=TOWN_ITEMS[f.id].slot==='sword'?'attack':'defense';
   pair(t('shop.forgeCount'),'+'+before.level,'+'+w.level);
   pair(statName(f.id),signed(before[stat]),signed(w[stat]),gainText(f.id,w.bonus-before.bonus));
   pair(t('forge.maxDurability'),String(before.max),String(w.max),before.max===w.max?t('forge.kept'):t('shop.forgeWore',{d:before.max-w.max}));
  }
  const marks=f.hits.cloneNode(true);marks.removeAttribute('aria-label');
  const whyForge=w.level<FORGE_RULES.maxLevel&&!economy.canForge(f.id)?Object.assign(element('small',t(!FORGE_MATERIALS.some(k=>economy.state.bag[k])?'shop.noMaterial':'shop.noGold')),{className:'mf-shop-why'}):null;
  f.result.replaceChildren(...[element('strong',grade?gradeLabel(grade):t('shop.failed')),marks,change,element('span',grade?name+' · '+t('char.durability',{hp:w.hp,max:w.max}):''),forgeHistory(doc,w.level,economy.state.condition[f.id]?.grades),whyForge,actions].filter(Boolean));
  f.result.hidden=false;
  armTimer=win.setTimeout(()=>{armTimer=0;again.disabled=!economy.canForge(f.id);back.disabled=false;(again.disabled?back:again).focus?.({preventScroll:true});},450);
 }
 // view: 'shop' (buy, sell, and the smith's make), 'make' (the smith's), 'brew' (the herbalist's) or 'forge' (the smith's bench).
 return {get open(){return dialog.open;},get forging(){return !!forging;},show(shop,view='shop'){
  if(!STOCK[shop]||dialog.open)return Promise.resolve();
  if(shop==='smith'){let place=null;try{place=stage?.();}catch{place=null;}warmForgeModels(place);}
  nextService=null;current=shop;brewing=shop==='herbalist'&&(view==='brew'||view==='alchemy');mode=shop==='smith'&&(view==='forge'||view==='repair')?view:shop==='herbalist'&&view==='alchemy'?'alchemy':'shop';tab=(view==='make'&&shop==='smith')||brewing?'make':'buy';cart={};cursor=0;smithTarget=null;receipt.textContent='';shownGold=null;traded=null;receipt.classList.remove('is-done');dialog.style.height='';render();dialog.showModal();onPause();
  if(mode==='shop'){lockHeight();focusList();}
  return new Promise(res=>{resolveClose=res;});
 },close(){if(dialog.open)dialog.close();},dispose(){if(dialog.open)dialog.close();finish();win.removeEventListener('resize',onResize);dialog.remove();}};
}
