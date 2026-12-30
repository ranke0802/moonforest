// Teaches Rika how to stand against Elena's light (src/v03/party/rival-mind.js), with the game's own bout (party-rival.js) and nothing
// drawn. Elena is played here by many hands: who taps as fast as the light goes, who gathers lances, who keeps her distance, who rolls
// late, who stands still. Every bout has another one.
//   node scripts/train-rival.mjs train [bouts=12000] [seed=1]   writes src/v03/party/rival-learned.js
//   node scripts/train-rival.mjs polish [bouts=4000] [states=10] [seed=1]   goes on from what she knows (after her own swordsmanship has changed): minutes, not hours
//   node scripts/train-rival.mjs test  [bouts=60]               the learned one beside one who has learned nothing
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {parseHTML} from 'linkedom';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {DEEDS,STATES,createMind,pack,unpack} from '../src/v03/party/rival-mind.js';
import {LEARNED} from '../src/v03/party/rival-learned.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {lightBolt,lightLance} from '../src/v03/strike-power.js';

const HERE=fileURLToPath(new URL('.',import.meta.url)),OUT=HERE+'../src/v03/party/rival-learned.js';
const dodge=JSON.parse(fs.readFileSync(HERE+'../public/assets/warrior-v3-mobile2k.json','utf8')).dodge;
const {document}=parseHTML('<html><body><main id="app"></main></body></html>');
const steps=Object.fromEntries(elenaJournal('ko').QUESTS.find(q=>q.id==='E33').steps.map(s=>[s.id,s]));
export const dice=seed=>{let s=(seed*48271)%2147483647||1;return ()=>(s=(s*16807)%2147483647)/2147483647;};

// Ways of playing Elena. pace: seconds between the end of a cast and the next; lance: share of held ones; keep: how far off she wants to be;
// run: how much of her pace she uses for it; roll: how surely she rolls from the blade; late: seconds she needs for that; still: she does not
// move while she casts.
export const HANDS=Object.freeze({
 beginner:{pace:.45,lance:.05,keep:2,run:.3,roll:.15,late:.4,heal:.3},
 tapper:{pace:.03,lance:0,keep:5,run:.6,roll:.45,late:.25,heal:.6},
 lancer:{pace:.08,lance:.8,keep:7,run:.8,roll:.6,late:.22,heal:.6},
 kiter:{pace:.12,lance:.3,keep:9,run:1,roll:.75,late:.18,heal:.8},
 mixed:{pace:.06,lance:.35,keep:5.5,run:.8,roll:.7,late:.2,heal:.8},
 brawler:{pace:.02,lance:.15,keep:2.5,run:.5,roll:.85,late:.14,heal:.9},
});
const between=(rnd,a,b)=>a+rnd()*(b-a);
export function anyHand(rnd){
 const names=Object.keys(HANDS),a=HANDS[names[Math.floor(rnd()*names.length)]],b=HANDS[names[Math.floor(rnd()*names.length)]],t=rnd()*.5,hand={};
 for(const k in a)hand[k]=(a[k]+(b[k]-a[k])*t)*between(rnd,.8,1.25);return hand;
}
export async function bout({hand,mind,bout:terms,attack=20,defense=4,rnd,spec=null}){
 const scene={onBeforeRenderObservable:{add:f=>f,remove(){}}},hero={position:new Vector3(0,0,0)},combat={hp:230,maxHp:230,defense,invulnerable:0};
 let bolts=[],cast=null,hold=0,ids=0,breath=100,quiet=0,roll=0,rx=0,rz=0,reflex=0,next=.6,heal=0,time=0,side=1,sideFor=0,regen=0;
 const R=12.5,inside=p=>{const d=Math.hypot(p.x,p.z);if(d>R){p.x*=R/d;p.z*=R/d;}};
 const api={world:{scene,terrain:{heightAt:()=>0},navigation:{free:p=>Math.hypot(p.x,p.z)<R,constrain:inside,segmentClear:()=>true}},battle:{combat,playerMaxHp:230,get playerHp(){return combat.hp;}},getPlayer:()=>hero,save:null};
 const threat={id:0,heavy:false,seconds:0},seen={hit:0,blocked:0,evaded:0,missed:0,thrown:0,lances:0,lanceHit:0};
 const rival=createPartyRival({api,doc:document,host:null,random:rnd,spec,makeMind:()=>mind,gathering:()=>hold>.23,
  makeFencer:async()=>({config:{dodge},pose(){},trail(){},cloth(){},show(){},roll(){},dispose(){}}),
  incoming:()=>{let any=false;const far=Math.hypot(rival.self.x-hero.position.x,rival.self.z-hero.position.z);
   if(cast?.heavy&&!cast.gone){any=true;threat.id=cast.id;threat.heavy=true;threat.seconds=cast.at-cast.t+far/24;}
   for(const b of bolts){if(b.past)continue;const s=b.left/b.speed;if(!any||s<threat.seconds){any=true;threat.id=b.id;threat.heavy=b.heavy;threat.seconds=s;}}return any?threat:null;}});
 await rival.load();rival.place(0,6.4,Math.PI);rival.begin(terms);let over=null,taken=0,last=combat.hp;const dt=1/30;
 while(!over&&time<200){
  time+=dt;combat.invulnerable=Math.max(0,combat.invulnerable-dt);const p=hero.position,dx=p.x-rival.self.x,dz=p.z-rival.self.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,up=!rival.down;
  if(quiet>0)quiet-=dt;else breath=Math.min(100,breath+18*dt);
  // The blade is near: after her reflex she rolls, out and aside.
  if(up&&d<2.5&&roll<=0){reflex+=dt;if(reflex>hand.late){reflex=-between(rnd,.3,.9);if(breath>=10&&rnd()<hand.roll){breath-=10;quiet=.4;roll=.7;combat.invulnerable=Math.max(combat.invulnerable,.42);const s=rnd()<.5?1:-1;rx=ux*.75-uz*s*.66;rz=uz*.75+ux*s*.66;cast=null;hold=0;}}}else if(d>=2.5)reflex=Math.max(0,reflex);
  if(roll>0){roll-=dt;p.x+=rx*4.8*dt;p.z+=rz*4.8*dt;}
  else{
   if((sideFor-=dt)<=0){sideFor=between(rnd,.8,2);side=-side;}
   const busy=cast||hold>0?.35:1,v=4.1*hand.run*busy*dt,out=d<hand.keep?1:0;p.x+=(ux*out-uz*side*.6)*v;p.z+=(uz*out+ux*side*.6)*v;
   if(hold>0){hold+=dt;if(hold>=.44){hold=0;if(breath>=20){breath-=20;quiet=.4;cast={heavy:true,t:0,at:.207,end:.6,id:++ids};}}}
   else if(cast){cast.t+=dt;if(!cast.gone&&cast.t>=cast.at){cast.gone=true;seen.thrown++;if(cast.heavy)seen.lances++;bolts.push({id:cast.id,heavy:cast.heavy,left:d,speed:cast.heavy?24:17,x:p.x,z:p.z});}if(cast.t>=cast.end){cast=null;next=hand.pace*between(rnd,.5,1.5);}}
   else if((next-=dt)<=0&&up){
    if(heal<=0&&combat.hp<115&&rnd()<hand.heal*dt*3){heal=12;combat.hp=Math.min(230,combat.hp+60);next=.65;}
    else if(rnd()<hand.lance&&breath>=20)hold=dt;else if(breath>=6){breath-=6;quiet=.4;cast={heavy:false,t:0,at:.171,end:.469,id:++ids};}
   }
  }
  heal-=dt;inside(p);
  for(const b of bolts){
   const far=Math.hypot(rival.self.x-b.x,rival.self.z-b.z)||1,go=b.speed*dt;b.life=(b.life??0)+dt;
   if(b.past){b.dead=b.life>1.4;continue;}b.left=far;if(far<=go+.5){const how=up?rival.take({damage:b.heavy?lightLance(attack):lightBolt(attack),heavy:b.heavy,x:(rival.self.x-b.x)/far,z:(rival.self.z-b.z)/far}):'missed';seen[how]++;if(how==='hit'&&b.heavy)seen.lanceHit++;if(how==='evaded')b.past=true;else b.dead=true;}else{b.x+=(rival.self.x-b.x)/far*go;b.z+=(rival.self.z-b.z)/far*go;}
   if(b.life>1.5)b.dead=true;
  }
  bolts=bolts.filter(b=>!b.dead);if((regen+=dt)>2){regen=0;combat.hp=Math.min(230,combat.hp+5);}
  const was=combat.hp;over=rival.update(dt,true);taken+=was-combat.hp;last=combat.hp;
 }
 const rises=rival.rises,fallen=rises+(rival.down?1:0);rival.dispose();return {over,time,hp:last,taken,fallen,...seen};
}
// The lessons: neither side has a floor or a clock, so that nothing but the fight itself teaches.
const LESSON={rises:3,least:0,ends:.02,longest:75};
async function train(count,seed,{from=null,states=Infinity,rounds=3}={}){
 const rnd=dice(seed),n=DEEDS.length,q=from?Float32Array.from(from):new Float32Array(STATES*n),seen=new Uint32Array(q.length);let best=null;const began=Date.now(),say=row=>console.log(((Date.now()-began)/1000).toFixed(0)+'s',JSON.stringify(row));
 if(from){const row=await test(300,q,99);best={worth:row.worth,q:Float32Array.from(q)};say(['as she is',row]);}
 for(let i=0;i<count;i++){
  const t=i/count,mind=createMind({random:rnd,table:q,learn:(from?.04:.12)*(1-t)+.012});mind.count=seen;
  await bout({hand:anyHand(rnd),mind:exploring(mind,rnd,(from?.12:.45)*(1-t)**1.5+.04),bout:{...LESSON,skill:Array(2).fill(rnd()<.7?1:0)},attack:between(rnd,14,28),defense:Math.round(between(rnd,2,8)),rnd});q.set(mind.q);
  // What she knows is weighed now and then, and the best of it kept: a table that is still learning goes up and down.
  if((i+1)%1000===0&&i>count*.3){const row=await test(300,q,99);if(!best||row.worth>best.worth){best={worth:row.worth,q:Float32Array.from(q)};say([i+1,row]);}}
 }
 q.set(best.q);
 // Then one situation after another, the ones she is in most often first: is another answer better in the same bouts? Kept only if it is.
 const often=[...Array(STATES).keys()].map(s=>({s,n:seen.slice(s*n,s*n+n).reduce((a,b)=>a+b,0)})).filter(row=>row.n>count*.05).sort((a,b)=>b.n-a.n).slice(0,states);
 for(let round=0;round<rounds;round++){let worth=(await test(480,q,200+round)).worth,changed=0;
  for(const {s} of often){let b=0;for(let k=1;k<n;k++)if(q[s*n+k]>q[s*n+b])b=k;let top=b;
   for(let k=0;k<n;k++){if(k===b)continue;const was=q[s*n+k];q[s*n+k]=q[s*n+top]+.06;const now=(await test(480,q,200+round)).worth;if(now>worth+.01){worth=now;top=k;changed++;}else q[s*n+k]=was;}}
  say(['round',round,'changed',changed,'of',often.length,worth]);}
 const scale=Math.max(...q.map(Math.abs)),told={};
 fs.writeFileSync(OUT,`// Written by scripts/train-rival.mjs (${from?'polished: '+count+' more':count} practice bouts, seed ${seed}): do not edit by hand.\nexport const LEARNED=Object.freeze({scale:${scale.toFixed(5)},table:${JSON.stringify(pack(q,scale))}});\n`);
 for(let s=0;s<STATES;s++){let b=0;for(let k=1;k<n;k++)if(q[s*n+k]>q[s*n+b])b=k;(told[DEEDS[b]]??=[]).push(s);}
 console.log('seen',seen.filter(v=>v>30).length+'/'+seen.length,Object.entries(told).map(([k,v])=>k+':'+v.length).join(' '),JSON.stringify(await test(1200,q,7)));
}
// The same mind, which now and then does something at random.
const exploring=(mind,rnd,rate)=>({begin:mind.begin,reward:mind.reward,fell:mind.fell,set slip(v){},choose(s){mind.slip=rate;return mind.choose(s);}});
export async function test(count,table,seed=5,terms={rises:0,skill:[1,1],least:0,ends:.02,longest:75},learn=0){
 const out={won:0,time:0,taken:0,fallen:0,blocked:0,evaded:0,hit:0,lances:0,lanceHit:0,worth:0};let i=0;
 for(const name of Object.keys(HANDS))for(let k=0;k<Math.max(1,Math.round(count/6));k++,i++){
  const rnd=dice(seed*1000+i),mind=createMind({random:rnd,table,learn});const r=await bout({hand:HANDS[name],mind,bout:terms,rnd});
  out.won+=r.fallen===0&&r.hp<=230*.03+1?1:0;for(const key of ['time','taken','fallen','blocked','evaded','hit','lances','lanceHit'])out[key]+=r[key];
 }
 for(const key in out)out[key]=+(out[key]/i).toFixed(3);out.worth=+(out.won*.6-out.fallen*.4+out.taken/230*.6-out.time*.004).toFixed(4);return out;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [,,what='test',a,b,c]=process.argv;
 if(what==='train')await train(Number(a??12000),Number(b??1));
 else if(what==='polish')await train(Number(a??4000),Number(c??1),{from:unpack(LEARNED.table,LEARNED.scale),states:Number(b??10),rounds:1});
 else{const n=Number(a??60);console.log('nothing learned',JSON.stringify(await test(n,new Float32Array(STATES*DEEDS.length))));console.log('learned        ',JSON.stringify(await test(n,null)));
  for(const id of ['duel','witch'])for(const [name,hand] of Object.entries(HANDS)){const rnd=dice(7),r=await bout({hand,mind:createMind({random:rnd}),bout:steps[id].bout,rnd});console.log(id,name.padEnd(9),r.over,r.time.toFixed(0)+'s','hp',r.hp,'fallen',r.fallen,'blocked',r.blocked,'evaded',r.evaded,'hit',r.hit);}}
}
