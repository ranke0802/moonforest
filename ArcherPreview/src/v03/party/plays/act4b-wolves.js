// The wolves that did not listen (the last line of c2-road; stage.js watch; until 2026-12-30 a painting over the dark). She stands at the edge of the trees, a hand held out after them: three of them come from behind her,
// past her on both sides and over the grass to the wagon; it stops, the horse goes up. Then her face. Nobody is bitten here: chapter 1 begins with what comes next.
// The beasts are the plains' own (authored-monster-runtime.js guest), made as those are, never in the fight, given back with the picture.

// Metres in her own frame, on the way from her to the horse: [ahead, aside] where each comes from, how far from the horse he stops and on which side of it; late: seconds he is behind the first.
// (wide enough of her: the lens is over her shoulder, and none of them fills a fifth of the picture as he comes past it)
export const PACK=Object.freeze([Object.freeze({from:[-3.4,2.15],stops:[2.35,1.3],late:0}),Object.freeze({from:[-4.6,-3.1],stops:[2.7,-1.5],late:.22}),Object.freeze({from:[-6.2,3.4],stops:[3.3,2.9],late:.46})]);
// Metres a second, and of the clip at its own pace; seconds: when the horse goes up, how long that takes, when the lens is on her face.
export const RUSH=Object.freeze({speed:6.4,clip:6.2,rears:.95,rearing:2.1,face:3.4});
const RUN='Wolf_Run_R5',WATCH='Circle_Watch_R5',KIND='gray-wolf.r1';
export default function make(stage){
 const pack=[];let since=-1,closed=false,reared=0,turned=false;
 async function wolf(row){
  const world=stage.api.world,guest=world?.authoredMonsters?.guest;if(!guest)return;const adapter=guest(KIND,{mapId:world.mapId,isCurrent:()=>!closed},()=>{});if(!adapter)return;
  try{await adapter.prepareVisible({isCurrent:()=>!closed});}catch(error){await adapter.dispose();if(error?.name!=='AbortError')throw error;return;}
  if(closed){await adapter.dispose();return;}
  const {actor,asset}=adapter.encounter,groups=new Map(asset.animationGroups.map(group=>[group.name.replace(/^.*[ :]/,''),group]));for(const group of asset.animationGroups)group.stop();actor.setEnabled(false);
  pack.push({row,adapter,actor,groups,playing:null,at:0,far:0,x:0,z:0,dx:0,dz:0});
 }
 const play=(one,name,rate=1)=>{const group=one.groups.get(name);if(!group||one.playing===group)return;one.playing?.stop();one.playing=group;group.start(true,rate);};
 // The horse's middle, as it stands before the wagon (story.js carriage: 3.55 m ahead of the wagon's own place).
 function sets(){
  const e=stage.people.get('e'),{at,yaw}=stage.set;if(!e)return;const hx=at.x+Math.sin(yaw)*3.9,hz=at.z+Math.cos(yaw)*3.9,l=Math.hypot(hx-e.x,hz-e.z)||1,ax=(hx-e.x)/l,az=(hz-e.z)/l;
  for(const one of pack){const {from:[f,s],stops:[gap,side]}=one.row,x0=e.x+ax*f+az*s,z0=e.z+az*f-ax*s,x1=hx-ax*gap+az*side,z1=hz-az*gap-ax*side,d=Math.hypot(x1-x0,z1-z0)||1;one.x=x0;one.z=z0;one.dx=(x1-x0)/d;one.dz=(z1-z0)/d;one.far=d;one.at=0;}
 }
 return {
  // The picture waits for none of them: they are wanted at its end.
  prepare(){void (async()=>{for(const row of PACK)await wolf(row);})().catch(error=>console.warn('[MoonForest 0.4] the wolves',error));return Promise.resolve();},
  open(){since=-1;},
  act(what){if(what!=='wolves')return;since=0;reared=0;turned=false;sets();stage.horse?.('Horse_Nervous');},
  update(dt){
   if(since<0)return;since+=dt;
   for(const one of pack){
    if(!(one.far>0))continue;const t=since-one.row.late;if(t<0)continue;const left=one.far-one.at;if(left>.02)one.at=Math.min(one.far,one.at+RUSH.speed*Math.min(1,.12+left/1.6)*dt);
    const x=one.x+one.dx*one.at,z=one.z+one.dz*one.at;one.actor.position.set(x,stage.height(x,z),z);one.actor.rotationQuaternion=null;one.actor.rotation.set(0,Math.atan2(one.dx,one.dz),0);if(!one.actor.isEnabled(false))one.actor.setEnabled(true);
    if(left>.5)play(one,RUN,RUSH.speed/RUSH.clip);else play(one,WATCH,.9);
   }
   if(reared<1&&since>=RUSH.rears){reared=1;stage.horse?.('Horse_Rear');}
   if(reared<2&&since>=RUSH.rears+RUSH.rearing){reared=2;stage.horse?.('Horse_Nervous');}
   if(!turned&&since>=RUSH.face){turned=true;stage.cue({cam:'eface',e:{face:'worried'}});}
  },
  close(){closed=true;for(const one of pack.splice(0)){one.playing?.stop();void one.adapter.dispose();}},
  inspect:()=>({wolves:pack.length,since,left:pack.map(one=>+(one.far-one.at).toFixed(2))}),
 };
}
