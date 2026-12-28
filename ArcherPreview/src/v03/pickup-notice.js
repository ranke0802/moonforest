import {createAcquisitionRow} from '../item-acquisition-notice.js';
import {language,t} from './i18n.js';
import {townItemIcon} from './town-item-art.js';
import {itemName} from './town-items.js';

const SHOW_MS=4800,MIN_UPDATE_MS=1200,REWARD_MS=6000,REWARD_WAITING=3,FADE_MS=500;

// Whatever hides the stack (v03.css).
const UNSEEN=['data-v03-talk','data-v03-window','data-v03-cinema','data-v04-stage','data-v04-still','data-loading'];

// compare(id): how much a picked-up piece of gear beats the one worn in its slot (a number > 0), or null.
// equip(id): wears it. A better piece's row gets a "+N 착용" button (2026-12-08, user); a press wears it and the
// row says so. The row keeps its time; the button is the only control in the stack.
// wearer(): the name of the one it goes on, where that is not always the player (chapter 2: party-gear.js).
export function createPickupNotice(root,{compare=null,equip=null,wearer=null}={}){
 const doc=root.ownerDocument,stack=doc.createElement('div');
 stack.className='acquisition-stack mf-pickup-notice';
 stack.setAttribute('role','status');stack.setAttribute('aria-live','polite');stack.setAttribute('aria-atomic','false');
 root.append(stack);
 // Quest and errand rewards share this place (2026-11-29, U13~U19): one row for the
 // whole reward (experience, gold, items), so it never stacks with a second copy.
 const visible=new Map(),waiting=new Map(),rewards=[];let rewardSeq=0;
 const html=doc.documentElement,unseen=()=>UNSEEN.some(name=>html?.hasAttribute?.(name)===true);
 function name(id,n){
  const count=n.toLocaleString(language());
  return id==='gold'?t('reward.gold',{n:count}):itemName(id)+(n>1?' × '+count:'');
 }
 function expireAfter(id,entry,ms){
  clearTimeout(entry.fadeTimer);clearTimeout(entry.timer);
  entry.row.classList.remove('is-fading');
  entry.expires=Date.now()+ms;
  const fadeAt=Math.max(0,ms-FADE_MS);
  entry.fadeTimer=setTimeout(()=>{entry.row.classList.add('is-fading');},fadeAt);
  // Its time ran out behind a talk, a picture or a window: nobody has read it. It stays until it has been seen for a moment.
  entry.timer=setTimeout(()=>{if(unseen()){expireAfter(id,entry,MIN_UPDATE_MS);return;}entry.row.remove();visible.delete(id);reveal();},ms);
 }
 function reveal(){
  // On a phone lying down the ribbons lay over half the width of a fight (2026-12-24): there the thing's name says it all, with a plus.
  const low=!!doc.defaultView.matchMedia?.('(max-height:500px)')?.matches,limit=low?2:3;
  while(rewards.length&&visible.size<limit){
   const id='reward#'+(++rewardSeq),row=createAcquisitionRow(doc,'gold',rewards.shift(),t('reward.got',{items:'{item}'}),townItemIcon);
   row.classList.add('is-reward');
   const entry={row,count:0,timer:null,fadeTimer:null,extended:true};
   visible.set(id,entry);stack.append(row);expireAfter(id,entry,REWARD_MS);
  }
  for(const [id,count] of waiting){
   if(visible.size>=limit)break;
   if(visible.has(id))continue;
   waiting.delete(id);
   const row=createAcquisitionRow(doc,id,name(id,count),low?'+ {item}':t('pickup.received'),townItemIcon);
   const better=compare&&equip?compare(id):null;
   if(better>0){
    const wear=doc.createElement('button');wear.type='button';wear.className='mf-pickup-wear';const who=wearer?.()||null;wear.textContent=who?t('pickup.wearFor',{n:better,who}):t('pickup.wear',{n:better});
    wear.addEventListener('click',event=>{event.stopPropagation();if(!(compare(id)>0)){wear.disabled=true;return;}if(equip(id)){wear.textContent=t('pickup.worn');wear.disabled=true;}});
    row.append(wear);row.classList.add('has-wear');
   }
   const entry={row,count,timer:null,fadeTimer:null,extended:false};
   visible.set(id,entry);stack.append(row);expireAfter(id,entry,SHOW_MS);
  }
 }
 function clear(){
  for(const {timer,fadeTimer} of visible.values()){clearTimeout(fadeTimer);clearTimeout(timer);}
  visible.clear();waiting.clear();rewards.length=0;stack.replaceChildren();
 }
 return {
  show(gains){
   for(const [id,n] of Object.entries(gains)){
    if(!Number.isSafeInteger(n)||n<=0)continue;
    const entry=visible.get(id);
    const nearExpiry=entry&&entry.expires-Date.now()<MIN_UPDATE_MS;
    // Each row gets one short extension. Further late pickups take their turn in the queue.
    if(!entry||(nearExpiry&&entry.extended)){waiting.set(id,(waiting.get(id)??0)+n);continue;}
    entry.count+=n;entry.row.querySelector('strong').textContent=name(id,entry.count);
    if(nearExpiry){entry.extended=true;expireAfter(id,entry,MIN_UPDATE_MS);}
   }
   reveal();
  },
  // text: the reward already joined ("경험치 +60 · 30 G · 회복 물약 1개").
  reward(text){
   if(typeof text!=='string'||!text)return false;
   rewards.push(text);if(rewards.length>REWARD_WAITING)rewards.shift();
   reveal();return true;
  },
  clear,dispose(){clear();stack.remove();},
 };
}
