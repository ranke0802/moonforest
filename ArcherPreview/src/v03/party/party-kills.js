// Who of the two brought down how many of a raid (0.4, 2026-12-26: "넷. 성녀님은요?" "셋이요" is said with what they really did).
// The blow that ends a raider belongs to whoever struck it: what the player strikes to the one who is played at that moment, a
// companion's blow and every light of hers to that one, a villager's to nobody of the two. Only raiders count (defense-waves.js).
//
// counts: {elena, joachim}, or null: nobody has counted this raid (a record from before, opened in the middle of one).
// store {get, set}: kept with the record, so that a raid taken up again goes on counting. No allocation per frame.
const whole=v=>Number.isInteger(v)&&v>=0&&v<1000;
export function readKills(text){try{const v=JSON.parse(text);return whole(v?.elena)&&whole(v?.joachim)?{elena:v.elena,joachim:v.joachim}:null;}catch{return null;}}
export function createKills({foes=()=>null,active=()=>null,store=null}={}){
 let counts=null,read=false,by=new WeakMap(),stood=new WeakSet();
 const load=()=>{if(!read){read=true;counts=readKills(store?.get?.()??null);}return counts;};
 const save=()=>store?.set?.(JSON.stringify(counts));
 // Whoever stood when last looked at and does not now has fallen.
 function step(){
  const list=foes();if(!list)return;
  for(let i=0;i<list.length;i++){
   const foe=list[i];if(!foe?.raider||!foe.brain)continue;
   if(foe.brain.hp>0){if(!stood.has(foe)){stood.add(foe);by.delete(foe);}continue;}
   if(!stood.delete(foe))continue;const who=by.has(foe)?by.get(foe):active();
   if(load()&&who!=null&&who in counts){counts[who]++;save();}
  }
 }
 return {
  step,
  // A blow that did not come from the player's own hand has ended this one: whose it was (null: neither of the two).
  fell(foe,who){if(foe&&!(foe.brain?.hp>0)&&stood.has(foe)&&!by.has(foe))by.set(foe,who);},
  get counts(){step();return load();},
  // A raid begins.
  reset(){step();read=true;counts={elena:0,joachim:0};save();},
  // Another record: what it knows is read when it is asked for.
  forget(){counts=null;read=false;by=new WeakMap();stood=new WeakSet();},
 };
}
