import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {AmbientView} from '../ambient-view.js';
import {applyMonsterToon} from '../monster-toon.js';
import {attachCharacterOutlines,isRuntimeOutline,outlineMaterial} from '../character-outlines.js';
import {inkScreenFadeEnabled} from '../character-ink-shaders.js';
import {PERSON_LOOK,oneLook} from '../npc-look.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {createBossPreparation,preparationCovered} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {loadOwnedModel} from './owned-model.js';
import {PET_MODELS} from './village-pet-assets.js';
import {figureHeight,lightenCast} from './cast-lighter.js';
import {fastOn} from '../fast-switch.js';
import {closeCracks} from './net-cracks.js';
import {blockBodies} from './body-block.js';
import {createPetPose,petState} from './pet-pose.js';
import {villageTravelLimit} from '../village-ground-layout.js';
import {ARENA_RADIUS} from '../world-limits.js';
import {FOLLOW,placeAside,placeBehind,placeUnseen} from './pet-place.js';

export const VILLAGE_PETS = Object.freeze([
  {id:'adventurer-dog', origin:[-4.1,13.9], speed:.59, roam:4.2, radius:.22},
  {id:'scarf-cat', origin:[4,6.6], speed:.38, roam:3.3, radius:.15},
  {id:'courier-bird', origin:[1.5,-3.8], speed:.34, roam:2.1, radius:.09},
  {id:'map-mouse', origin:[-4.2,-.2], speed:.22, roam:2.3, radius:.08},
]);
// How far an animal's side stays from the lines of a talk.
const PET_ROOM=.4;
// Round somebody who has gone down on her knees beside one of them.
const SKIRT_ROOM=.72;
// Half of somebody who stands there, his feet apart.
const BODY_ROOM=.34;
const LOAD_RADIUS=14, HIDE_RADIUS=23, NEAR_PREP_RADIUS=4.5;
const NOTHING=Object.freeze({});
// Those that go with somebody look for their way on one of the three grids the game has (monsters' smallest); how near the lens one is not drawn; the speed at home, sent there or come to a hand.
const PATH_RADIUS=.34,LENS=1.1,ERRAND=1.35;
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

function findPetHome(nav,home,radius){
  if(nav.free(home,radius))return home;
  // A new inn or a stall may cover a former anchor. Keep the pet within
  // its own yard and bound the work even if no adjacent ground is open.
  for(const ring of [.4,1,2]){
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4;
      const next={x:home.x+ring*Math.cos(angle),z:home.z+ring*Math.sin(angle)};
      if(nav.free(next,radius))return next;
    }
  }
  return null;
}

// Endpoints and their swept connection must be walkable. Test a handful of
// local directions only when setting out. No grid searches on the render loop.
export function pickPetStep(nav,origin,at,config,seed) {
  for(let i=0;i<8;i++){
    const angle=(seed+i*.381966)*Math.PI*2;
    const length=config.roam*(.55+.45*Math.abs(Math.sin(i+seed*3)));
    const next={x:origin.x+Math.sin(angle)*length,z:origin.z+Math.cos(angle)*length};
    if(distance2(at,next)<.64||!nav.free(next,config.radius)||!nav.segmentClear(at,next,config.radius))continue;
    return next;
  }
  return null;
}

// Their outer edge alone, in the people's line (user 2026-12-28, over the dog: "강아지, 고양이, 쥐, 새는 내부선 안그려도 될거같은데 너무 지저분해"). The black flecks on the body were no lines but the ink hull,
// seen through cracks of the net. The cracks are filled (net-cracks.js); where a wider one is left, the inside of the body is drawn, and where the body is, the stencil lets no ink through.
function wearOneLine(owner){
  if(!oneLook())return;
  for(const mesh of owner.meshes){
    if(!mesh.material)continue;
    if(!isRuntimeOutline(mesh)){mesh.material.backFaceCulling=false;continue;}
    if(!inkScreenFadeEnabled())continue;
    mesh.material=outlineMaterial(mesh.getScene(),'pet-line');mesh.metadata={...mesh.metadata,outlineTint:new Color3(...PERSON_LOOK.ink)};
  }
}

// shadows: the sun's map. Until 2026-12-29 the animals only received shadows and stood on nothing (the user, of the film: "영상에서 동물들 그림자가 없네"). One draw each in that map, at most four; it leaves
// out whoever is hidden or beyond the range of the device's tier (scene-lighting.js).
async function loadVisual(scene,url,id,signal,shadows=null){
  const owner=await loadOwnedModel(scene,url,{signal}),casters=[];
  let root;
  try{
    signal?.throwIfAborted();
    root=new TransformNode('v03-pet-'+id,scene);root.setEnabled(false);
    for(const node of owner.rootNodes)node.parent=root;
    for(const mesh of owner.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
    const job=createBossPreparation({label:'pet',scene,isCurrent:()=>!signal?.aborted&&!scene.isDisposed});
    for(const group of owner.animationGroups)group.stop();
    if(oneLook())for(const mesh of owner.meshes)if(mesh.getTotalVertices())await job.step('pet-net',()=>closeCracks(mesh));
    await job.step('pet-paint',()=>{
      applyMonsterToon(owner);
      for(const mesh of owner.meshes){
        mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf',exteriorInkOnly:true};
        if(mesh.material?.metadata?.moonforestMonsterToon)owner.own(mesh.material);
      }
    });
    await job.step('pet-outline',()=>{attachCharacterOutlines(owner,'wolf',{skipBoneProof:true});wearOneLine(owner);});
    await prepareModelShaders(owner,{preparation:job,includeInstanceVariants:false,keepPrograms:false,shadows});
    if(shadows)for(const mesh of owner.meshes)if(mesh.getTotalVertices()&&!isRuntimeOutline(mesh)){shadows.addShadowCaster(mesh,false);casters.push(mesh);}
    const clips=new Map(owner.animationGroups.map(g=>[g.name,g])),body=createPetPose({root,nodes:owner.transformNodes,clips});
    let current,sleepClip=null,sleepFrame=0,sleepTime=0;
    return {
      root,body,meshes:owner.meshes,
      // Somebody is with it, or it is with somebody (pet-pose.js). pose() takes it over again.
      act(state,dt){current?.stop();current=null;sleepClip=null;body.apply(state,dt);},
      pose(x,y,z,yaw,walking,speed,visible,clock=0){
        if(body.active){body.release();root.rotation.x=0;}
        root.setEnabled(visible);
        const desired=visible?clips.get(walking?'Walk':'Idle'):null;
        if(current!==desired){
          if(!visible&&current){sleepClip=current;sleepFrame=current.getCurrentFrame();sleepTime=clock;}
          current?.stop();current=desired;
          if(current){
            const rate=walking?speed:1;
            current.start(true,rate);
            const span=current.to-current.from,fps=current.targetedAnimations[0].animation.framePerSecond;
            const phase=current===sleepClip&&span>0?(sleepFrame-current.from+(clock-sleepTime)*fps*rate)%span:0;
            current.goToFrame(current.from+phase);
            sleepClip=null;
          }
        }
        if(visible){root.position.set(x,y,z);root.rotation.y=yaw;}
      },
      dispose(){for(const mesh of casters)shadows.removeShadowCaster(mesh,false);casters.length=0;owner.dispose();root.dispose();}
    };
  }catch(error){for(const mesh of casters)shadows.removeShadowCaster(mesh,false);owner.dispose();root?.dispose();throw error;}
}

// Created per playable village visit, disposed on title / travel. The pending
// import owns late disposal, even when it finishes in another scene.
// bonds (pet-bond.js): how fond they are; those who are follow her about, on this map and, with outside, on another one, where nobody else of them is. battle: who fights.
export function createVillagePets(world,{models=PET_MODELS,load=loadVisual,view=new AmbientView(),bonds=null,outside=false,battle=null}={}){
  let disposed=false,pending=false,still=false,talking=false,clock=0,nearSleepers=false,playerX=0,playerZ=0;const player={x:0,z:0};
  const visit=new AbortController();
  const residents=VILLAGE_PETS.filter(s=>models[s.id]).map((config,i)=>{
    const home={x:config.origin[0],z:config.origin[1]};
    return {config,home,x:home.x,z:home.z,y:world.terrain?.heightAt?.(home.x,home.z)??0,yaw:i*1.4,wait:1.2+i*.85,serial:i,
      target:null,visual:null,nextCheck:0,lastUpdate:0,hidden:true,walking:false,retryAt:0,anchored:false,
      // mode 'home': as ever; 'with': it follows; 'met': somebody's hand is on it, or on the way to it (goal, facing); 'leaving': sent home; 'gone': from another map.
      mode:outside?'gone':'home',state:petState(),route:{route:null,age:0},speed:0,going:false,rest:0,stuck:0,aside:0,sit:0,fly:0,goal:{x:0,z:0,yaw:0},spot:{x:home.x,z:home.z},unseen:false,slot:0};
  });
  const keepsOut=(x,z,room)=>world.v03?.story?.keepsOut?.(x,z,room)===true;
  // Seconds it sits before it sets out again.
  const restOf=p=>2.5+(p.serial*.618034%1)*5.5;
  const nearer=(b,p,x,z,room)=>{const d=(b.x-x)**2+(b.z-z)**2;return d<room*room&&d<(b.x-p.x)**2+(b.z-p.z)**2;};
  // One more step would bring it into somebody who stands or walks there: the player, the villagers, another animal.
  function underfoot(p,x,z){
    const room=BODY_ROOM+p.config.radius;player.x=playerX;player.z=playerZ;if(nearer(player,p,x,z,room))return true;
    const cast=world.v03?.story?.people;if(cast)for(let i=0;i<cast.length;i++){const one=cast[i];if(one.npc?.clue===true)continue;const at=one.visual?.position??one;if(nearer(at,p,x,z,room))return true;}
    for(const other of residents)if(other!==p&&other.visual&&nearer(other,p,x,z,p.config.radius+other.config.radius+.06))return true;
    return false;
  }
  // ----- those that follow -----
  const circles=[],before={x:0,z:0},next={x:0,z:0},foe={x:0,z:0},NOBODY=Object.freeze([]);let trail=0,trailX=NaN,trailZ=NaN,standing=0,pace=0,fight=false,away=false,cut=false,count=0,viewed=false;
  const terrain=(x,z)=>world.terrain?.heightAt?.(x,z)??0,eye=()=>world.camera?.globalPosition??null,apart=(p,x,z)=>{for(const other of residents)if(other!==p&&other.visual&&!other.unseen&&other.mode!=='gone'&&(other.x-x)**2+(other.z-z)**2<(p.config.radius+other.config.radius+.2)**2)return false;return true;},openAt=p=>(x,z)=>{next.x=x;next.z=z;return world.navigation.free(next,p.config.radius,reach(next))&&!keepsOut(x,z,PET_ROOM+p.config.radius)&&apart(p,x,z);};
  const look=()=>{if(!viewed){view.prepare(world,false);viewed=true;}},seen=(x,z)=>{look();return !view.hidden(x,terrain(x,z)+.4,z,.9);};
  const follower=p=>p.mode==='with';
  // As far as she goes herself: out of the gate and down the road too (it stopped at the village's own circle, 48 m, and she went the last twenty alone).
  const reach=at=>world.mapId==='village'?villageTravelLimit(at,ARENA_RADIUS):undefined;
  // Everybody it is not to walk through: her, the people, the one who goes with her, monsters, the others of its kind.
  function heldBy(){for(const one of residents)if(one.mode==='met')return one;return null;}
  function round(p){
    let n=0;const own=p.config.radius,put=(x,z,room)=>{circles[n*3]=x;circles[n*3+1]=z;circles[n*3+2]=room;n++;};
    put(playerX,playerZ,BODY_ROOM+own);
    // She is down beside one of them: her skirt lies round her and before her (the cat stood in it, 2026-12-29).
    const held=heldBy();if(held&&held!==p){const dx=held.x-playerX,dz=held.z-playerZ,l=Math.hypot(dx,dz)||1;put(playerX+dx/l*.25,playerZ+dz/l*.25,SKIRT_ROOM+own);}
    const story=world.v03?.story,cast=story?.people;if(cast)for(let i=0;i<cast.length;i++){const one=cast[i];if(one.npc?.clue===true)continue;const at=one.visual?.position??one;put(at.x,at.z,BODY_ROOM+own);}
    const ally=world.v03?.party?.ally;if(ally&&Number.isFinite(ally.x))put(ally.x,ally.z,BODY_ROOM+own);
    const foes=battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const one=foes[i],at=one.actor?.position;if(one.active&&at)put(at.x,at.z,(one.bodyRadius??one.radius??.45)+own+.35);}
    for(const other of residents)if(other!==p&&other.visual&&other.mode!=='gone'&&!other.unseen)put(other.x,other.z,own+other.config.radius+.10);
    return n;
  }
  // One step of `length` metres toward `to`, round whoever stands there and along walls. Returns how far it came.
  function stride(p,to,length,dt){
    const at=world.navigation.steer?world.navigation.steer(p,to,PATH_RADIUS,p.route,dt):to,dx=at.x-p.x,dz=at.z-p.z,d=Math.hypot(dx,dz);
    if(d>1e-4){const desired=Math.atan2(dx,dz),diff=wrap(desired-p.yaw),most=9*dt;p.yaw=wrap(p.yaw+Math.max(-most,Math.min(most,diff)));length*=Math.max(.15,Math.cos(Math.min(1.5,Math.abs(wrap(desired-p.yaw)))));}
    before.x=p.x;before.z=p.z;const step=Math.min(d,length);if(d>1e-4){p.x+=dx/d*step;p.z+=dz/d*step;}
    const n=round(p);if(blockBodies(p,before,circles,n)&&d>.05){
      // Somebody stands right in its way: past him on the side it is on already.
      let k=0,best=Infinity;for(let i=0;i<n;i++){const q=Math.hypot(circles[i*3]-p.x,circles[i*3+1]-p.z)-circles[i*3+2];if(q<best){best=q;k=i;}}
      const ax=circles[k*3]-before.x,az=circles[k*3+1]-before.z,l=Math.hypot(ax,az)||1,side=(ax*dz-az*dx)>0?1:-1;p.x=before.x+(az/l*side*-1)*step*.8+(p.x-before.x)*.2;p.z=before.z+(ax/l*side)*step*.8+(p.z-before.z)*.2;blockBodies(p,before,circles,n);
    }
    world.navigation.constrain?.(p,before,p.config.radius,reach(before));return Math.hypot(p.x-before.x,p.z-before.z);
  }
  // Somebody has walked up to it: out of her way.
  function giveWay(p){
    const n=round(p);for(let i=0;i<n;i++){const dx=p.x-circles[i*3],dz=p.z-circles[i*3+1],d=Math.hypot(dx,dz),room=circles[i*3+2];if(d>=room-.004)continue;before.x=p.x;before.z=p.z;const by=Math.min(room-d,.05);p.x+=(d>1e-4?dx/d:1)*by;p.z+=(d>1e-4?dz/d:0)*by;world.navigation.constrain?.(p,before,p.config.radius,reach(before));}
  }
  // Out of sight behind the lens; when there is no such place it waits where it is, unseen.
  function setDown(p){
    const found=placeUnseen(p.spot,p.slot,player,eye(),openAt(p),seen);p.stuck=0;p.route.route=null;if(!found){p.unseen=true;return false;}
    p.x=found.x;p.z=found.z;p.yaw=Math.atan2(playerX-p.x,playerZ-p.z);p.unseen=false;p.speed=0;p.going=true;return true;
  }
  function wantsAt(p){
    if(fight){if(!p.aside||(p.aside-=1)<=0){p.aside=40;if(!placeAside(p.spot,p.slot,player,foe,eye(),openAt(p))){p.spot.x=p.x;p.spot.z=p.z;}}return p.spot;}
    p.aside=0;return placeBehind(p.spot,p.slot,playerX,playerZ,trail);
  }
  function tickFollow(p,dt){
    const o=p.state;let speed=0;
    if(away||cut){p.unseen=true;}
    else if(p.unseen){if(!setDown(p))p.unseen=true;}
    if(!p.unseen){
      const far=Math.hypot(p.x-playerX,p.z-playerZ);if(far>FOLLOW.lost||p.stuck>FOLLOW.stuck&&!seen(p.x,p.z))setDown(p);
      const to=wantsAt(p),gap=Math.hypot(to.x-p.x,to.z-p.z),room=PET_ROOM+p.config.radius,crowded=talking&&keepsOut(p.x,p.z,room);
      if(p.going?gap<FOLLOW.stop:gap>FOLLOW.start||crowded||far<.62&&standing<.2)p.going=!p.going;
      if(p.going&&(crowded||!keepsOut(to.x,to.z,room)||talking!==true)){
        const wish=Math.min(FOLLOW.most,Math.max(p.config.speed,Math.min(gap*FOLLOW.pull,Math.max(FOLLOW.walk,pace*1.12+gap*.55))));p.speed+=(wish-p.speed)*Math.min(1,dt*6);
        const came=stride(p,to,p.speed*dt,dt);speed=dt>0?came/dt:0;p.stuck=came<p.speed*dt*.25?p.stuck+dt:Math.max(0,p.stuck-dt*2);if(p.stuck>1.2&&gap<1.6)p.going=false;p.rest=0;
      }else{
        p.speed=0;p.stuck=0;p.rest+=dt;giveWay(p);
        const turned=wrap(Math.atan2(playerX-p.x,playerZ-p.z)-p.yaw);if(p.rest>.5&&Math.abs(turned)>.5||p.turns){p.turns=Math.abs(turned)>.06;p.yaw=wrap(p.yaw+Math.max(-3*dt,Math.min(3*dt,turned)));}
      }
    }
    dress(p,dt,speed,!p.unseen);
  }
  // What it does with its body at that speed.
  function dress(p,dt,speed,visible){
    const o=p.state,lens=eye(),bird=p.config.id==='courier-bird',sits=p.mode==='with'&&speed<.05&&p.rest>FOLLOW.settle&&!fight;
    p.y=terrain(p.x,p.z);p.sit+=((sits?1:0)-p.sit)*(1-Math.exp(-dt*7));if(p.sit<.003)p.sit=0;const flies=bird&&(speed>1.0||p.fly>.2&&speed>.4)?1:0;p.fly+=(flies-p.fly)*(1-Math.exp(-dt*6));if(p.fly<.003)p.fly=0;
    o.x=p.x;o.y=p.y;o.z=p.z;o.yaw=p.yaw;o.clip=speed>.05&&p.fly<.5?'Walk':'Idle';o.rate=o.clip==='Walk'?Math.max(.7,Math.min(2.7,speed/p.config.speed)):1;
    o.hop=speed>1.9&&!bird?Math.min(.085,p.config.radius*.36)*Math.min(1,(speed-1.9)/1.6):0;o.sit=p.sit;o.fly=p.fly;if(p.mode!=='met')o.wag=p.config.id==='adventurer-dog'&&(sits||speed>0)?.55:0;
    look();const close=!!lens&&(lens.x-p.x)**2+(lens.z-p.z)**2<LENS*LENS&&Math.abs(lens.y-p.y)<1.3;
    const hidden=!visible||p.visual.root?.metadata?.stageHidden===true||close||(p.x-playerX)**2+(p.z-playerZ)**2>HIDE_RADIUS**2||view.hidden(p.x,p.y+.4,p.z,1.3);
    if(hidden&&p.hidden&&!p.state.visible){p.lastUpdate=clock;return;}
    p.hidden=hidden;o.visible=!hidden;p.lastUpdate=clock;if(p.visual.act)p.visual.act(o,dt);else p.visual.pose(p.x,p.y,p.z,p.yaw,speed>.05,o.rate,!hidden,clock);
  }
  // On its way to a hand, and under it (pet-meeting.js sets the goal and what its body answers).
  function tickMet(p,dt){
    const gap=Math.hypot(p.goal.x-p.x,p.goal.z-p.z);let speed=0;
    if(gap>.012){p.speed+=(Math.min(ERRAND*(p.hurry??1),gap*5+.15)-p.speed)*Math.min(1,dt*9);const dx=p.goal.x-p.x,dz=p.goal.z-p.z,step=Math.min(gap,p.speed*dt),desired=gap>.12?Math.atan2(dx,dz):p.goal.yaw,diff=wrap(desired-p.yaw);p.yaw=wrap(p.yaw+Math.max(-7*dt,Math.min(7*dt,diff)));p.x+=dx/gap*step;p.z+=dz/gap*step;speed=dt>0?step/dt:0;}
    else{p.x=p.goal.x;p.z=p.goal.z;const diff=wrap(p.goal.yaw-p.yaw);p.yaw=wrap(p.yaw+Math.max(-5*dt,Math.min(5*dt,diff)));}
    p.arrived=gap<=.012&&Math.abs(wrap(p.goal.yaw-p.yaw))<.03;dress(p,dt,speed,true);
  }
  function tickLeaving(p,dt){
    const to=outside?p.goal:p.home,gap=Math.hypot(to.x-p.x,to.z-p.z);p.speed+=(ERRAND*1.4-p.speed)*Math.min(1,dt*5);const came=stride(p,to,p.speed*dt,dt);p.stuck=came<p.speed*dt*.25?p.stuck+dt:0;
    const far=Math.hypot(p.x-playerX,p.z-playerZ),unseen=far>4&&!seen(p.x,p.z);
    if(outside?unseen&&far>6||far>HIDE_RADIUS||p.stuck>4:gap<.4||unseen&&(far>9||p.stuck>2)){
      if(outside){p.mode='gone';p.hidden=true;leave(p);return;}
      if(gap>=.4){p.x=p.home.x;p.z=p.home.z;}p.mode='home';p.target=null;p.wait=restOf(p);p.hidden=false;p.y=terrain(p.x,p.z);p.sit=p.fly=0;p.visual.pose(p.x,p.y,p.z,p.yaw,false,1,true,clock);p.walking=false;return;
    }
    dress(p,dt,dt>0?came/dt:0,true);
  }
  // Once a frame, before any of them: which way she goes, whether there is a fight, and who goes with her.
  function company(dt){
    if(!bonds)return;const moved=Number.isFinite(trailX)?Math.hypot(playerX-trailX,playerZ-trailZ):0;
    if(moved>4){trail=Math.atan2(playerX-trailX,playerZ-trailZ);}else if(moved>.01&&dt>0){const way=Math.atan2(playerX-trailX,playerZ-trailZ);trail=wrap(trail+wrap(way-trail)*Math.min(1,moved*1.6));}
    pace+=((dt>0?Math.min(9,moved/dt):0)-pace)*Math.min(1,dt*5);standing=moved>.004?0:standing+dt;trailX=playerX;trailZ=playerZ;
    fight=(battle?.combatCount??0)>0;if(fight){let n=0;foe.x=foe.z=0;for(const one of battle.encounters??NOBODY){const at=one.active&&one.actor?.position;if(!at||(at.x-playerX)**2+(at.z-playerZ)**2>18*18)continue;foe.x+=at.x;foe.z+=at.z;n++;}if(n){foe.x/=n;foe.z/=n;}else{foe.x=playerX+Math.sin(trail);foe.z=playerZ+Math.cos(trail);}}
    const riding=world.riding;away=riding?.active===true||/^(mounting|mounted|dismounting)$/.test(riding?.phase??'');
    count=0;for(const p of residents){
      const fond=bonds.follows(p.config.id);
      if(fond&&(p.mode==='home'||p.mode==='gone'||p.mode==='leaving')){const here=p.visual&&!p.hidden;p.mode='with';p.unseen=!here;p.going=true;p.rest=0;p.speed=0;p.target=null;p.route.route=null;}
      else if(!fond&&p.mode==='with'){p.mode='leaving';p.speed=0;p.stuck=0;p.sit=0;if(outside&&!placeUnseen(p.goal,p.slot,player,eye(),openAt(p),seen)){p.goal.x=playerX-Math.sin(trail)*12;p.goal.z=playerZ-Math.cos(trail)*12;}}
      if(p.mode==='with'||p.mode==='met'&&fond)p.slot=count++;
    }
  }
  function tickPet(p,elapsed){
    // A told picture is up: it sits where it is, and walks into no shot of it.
    if(still){p.target=null;p.wait=Math.max(p.wait,.5);return false;}
    if(!p.target){
      p.wait-=elapsed;
      if(p.wait<=0){
        p.target=pickPetStep(world.navigation,p.home,p,p.config,(++p.serial*.618034)%1);
        if(!p.target)p.wait=2;
      }
    }
    let walking=false;
    if(p.target){
      const dx=p.target.x-p.x,dz=p.target.z-p.z,d=Math.hypot(dx,dz);
      // A step that ends a hair before the place is the end of the way too. Until 2026-12-28 that hair (under a millimetre) was never walked and no
      // other way was chosen: one of the cat's ways in six ended so at 60 frames a second, and it stood there for the rest of the visit.
      if(d<=.004){p.target=null;p.wait=restOf(p);return false;}
      const desired=Math.atan2(dx,dz),diff=wrap(desired-p.yaw);
      p.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),4.8*elapsed);
      if(Math.abs(wrap(desired-p.yaw))<.25){
        const step=Math.min(d,p.config.speed*elapsed),x=p.x+dx/d*step,z=p.z+dz/d*step,room=PET_ROOM+p.config.radius;
        // Two talk there, or their picture is taken from there (talk-room.js): it stops short of it and thinks of something else.
        // Nor into anybody's feet.
        if(keepsOut(x,z,room)&&!keepsOut(p.x,p.z,room)||underfoot(p,x,z)){p.target=null;p.wait=.8+(p.serial%3)*.5;}
        else{
          p.x=x;p.z=z;walking=step>0;
          if(step>=d){p.target=null;p.wait=restOf(p);}
        }
      }
    }else if(!talking){
      const pdx=playerX-p.x,pdz=playerZ-p.z,pd2=pdx*pdx+pdz*pdz;
      if(pd2>.04&&pd2<=12.25){
        const diff=wrap(Math.atan2(pdx,pdz)-p.yaw);
        p.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),3.2*elapsed);
      }
    }
    return walking;
  }
  function advance(p,hidden){
    const elapsed=Math.max(0,clock-p.lastUpdate),wasHidden=p.hidden,previousYaw=p.yaw;
    p.lastUpdate=clock;p.nextCheck=clock+1;p.hidden=hidden;
    const walking=elapsed>0?tickPet(p,elapsed):p.walking;
    if(walking&&elapsed>0)p.y=world.terrain?.heightAt?.(p.x,p.z)??0;
    if(hidden){
      if(!wasHidden)p.visual.pose(p.x,p.y,p.z,p.yaw,false,1,false,clock);
    }else if(wasHidden||walking||p.walking||previousYaw!==p.yaw){
      p.visual.pose(p.x,p.y,p.z,p.yaw,walking,1,true,clock);
    }
    p.walking=walking;
  }
  // Camera input/follow can rotate the actual camera after the gameplay tick.
  // Wake a newly revealed pet before mesh selection, even on a fast turn.
  const draw=world.scene?.onBeforeRenderObservable;
  const observer=draw?.add(()=>{
    if(!nearSleepers||disposed)return;
    const camera=view.camera,viewId=view.viewId,projId=view.projId,valid=view.valid;
    view.prepare(world,false);
    if(valid&&view.valid&&camera===view.camera&&viewId===view.viewId&&projId===view.projId)return;
    for(const p of residents){
      if(p.mode==='home'&&p.hidden&&p.visual&&p.visual.root?.metadata?.stageHidden!==true&&(p.x-playerX)**2+(p.z-playerZ)**2<=HIDE_RADIUS**2&&!view.hidden(p.x,p.y+.5,p.z,1.3))advance(p,false);
    }
  });
  // 7,000 to 10,000 triangles each, drawn three times (body, ink, shadow), at the size of a thumb most of the time: from seven metres on, and in the sun's
  // map, the copies the villagers have (cast-lighter.js; a third of a pixel, a sixth of a point of that map). ?fast-lighter=0 turns them off.
  function lighten(visual,id){
    const bodies=visual.meshes?.filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh));if(!bodies?.length||!fastOn('lighter'))return null;
    const height=figureHeight(visual.root,bodies);return height>.05?lightenCast(world,{encounter:{asset:{meshes:visual.meshes},actor:visual.root}},height,{key:'pet-'+id,cull:false}):null;
  }
  // The copies lie on the model's own buffers: they go first.
  function leave(p){p.lighter?.dispose();p.lighter=null;p.visual?.dispose();p.visual=null;}
  // One pet's model, hidden at its home. One at a time (pending).
  function bring(p){
    if(!p.anchored&&p.mode==='home'){
      const free=findPetHome(world.navigation,p.home,p.config.radius);
      if(!free){p.retryAt=clock+5;return null;}
      p.home={x:free.x,z:free.z};p.x=free.x;p.z=free.z;p.anchored=true;
    }
    pending=true;
    return Promise.resolve().then(()=>disposed?null:load(world.scene,models[p.config.id],p.config.id,visit.signal,world.shadows??null)).then(visual=>{
      if(!visual)return;
      if(disposed){visual.dispose();return;}
      p.visual=visual;p.lastUpdate=clock;p.nextCheck=0;p.lighter=lighten(visual,p.config.id);
      p.y=world.terrain?.heightAt?.(p.x,p.z)??0;
      p.hidden=true;p.state.visible=false;if(p.mode==='with')p.unseen=true;
      visual.pose(p.x,p.y,p.z,p.yaw,false,1,false);
    }).catch(error=>{
      p.retryAt=clock+15;
      if(!disposed)console.warn('[MoonForest] village pet loading failed',p.config.id,error);
    }).finally(()=>{pending=false;});
  }
  const own=player;// this file's own copy of where she is; update() is given hers
  return {
    residents,
    /** The nearest one whose middle is within reach of (x, z), before whoever looks that way. */
    nearest(x,z,yaw,reach,cone=.94){
      let best=null,least=reach*reach;for(const p of residents){if(!p.visual||p.hidden||p.mode==='gone'||p.mode==='leaving')continue;const dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz;if(d>=least||Math.abs(wrap(Math.atan2(dx,dz)-yaw))>cone)continue;best=p;least=d;}
      return best;
    },
    // Come to a hand: to (x, z), looking `yaw`; and back to what it did.
    meet(p,x,z,yaw,hurry=1){if(p.mode!=='met')p.was=p.mode;p.mode='met';p.goal.x=x;p.goal.z=z;p.goal.yaw=yaw;p.hurry=hurry;p.speed=0;p.sit=0;p.arrived=false;p.target=null;},
    leave(p){if(p.mode!=='met')return;const o=p.state;o.bow=o.lean=o.press=o.wag=0;p.mode=p.was==='with'?'with':'home';p.rest=0;p.going=false;p.speed=0;p.wait=restOf(p);p.hidden=!o.visible;p.lastUpdate=clock;if(p.mode==='home'&&p.visual)p.visual.pose(p.x,p.y,p.z,p.yaw,false,1,o.visible,clock);p.walking=false;},
    /** Nothing of it is in the picture: a told one, or she is in the saddle. */
    hideFollowers(){for(const p of residents)if(p.mode==='with'&&p.visual&&!p.unseen){p.unseen=true;p.hidden=true;p.state.visible=false;p.visual.act?p.visual.act(p.state,0):p.visual.pose(p.x,p.y,p.z,p.yaw,false,1,false,clock);}},
    get following(){let n=0;for(const p of residents)if(follower(p))n++;return n;},
    inspect(){return {pets:residents.map(p=>({id:p.config.id,mode:p.mode,x:+p.x.toFixed(2),z:+p.z.toFixed(2),shown:!!p.visual&&!p.hidden,loaded:!!p.visual}))};},
    // told: a told scene has the screen (stage-director.js): they stay where they are, alive.
    update(dt,player,{told=false,pictured=told}=NOTHING){
      if(disposed||!player||!residents.length||!world.navigation)return;
      still=told;cut=pictured;talking=world.v03?.story?.chatting===true;
      const step=Math.max(0,Math.min(.25,dt));clock+=step;
      nearSleepers=false;playerX=player.x;playerZ=player.z;own.x=playerX;own.z=playerZ;viewed=false;company(step);
      let viewReady=false;
      let candidate=null,best=LOAD_RADIUS**2;
      for(const p of residents){
        if(p.mode==='gone')continue;
        if(p.mode!=='home'){
          if(!p.visual){if(!pending&&clock>=p.retryAt&&!cut){candidate=p;best=-1;}}
          else if(p.mode==='with')tickFollow(p,step);else if(p.mode==='met')tickMet(p,step);else tickLeaving(p,step);
          continue;
        }
        const d2=distance2(p,player);
        // Hidden when well outside the view: its shadow goes with it.
        if(!viewReady && (p.visual ? d2<=HIDE_RADIUS**2 : !pending&&d2<best&&clock>=p.retryAt)){
          view.prepare(world,false);viewReady=true;
        }
        if(!p.visual){
          if(d2<best&&!pending&&clock>=p.retryAt&&(d2<NEAR_PREP_RADIUS**2||!view.hidden(p.x,p.y+.5,p.z,1.3))){
            candidate=p;best=d2;
          }
          continue;
        }
        const hidden=p.visual.root?.metadata?.stageHidden===true||d2>HIDE_RADIUS**2||view.hidden(p.x,p.y+.5,p.z,1.3);
        if(hidden&&d2<=HIDE_RADIUS**2)nearSleepers=true;
        if(hidden&&p.hidden&&clock<p.nextCheck)continue;
        // One-second offscreen steps preserve activity. On a turn, the same
        // clock advances the actor before its first visible pose is presented.
        advance(p,hidden);
      }
      if(candidate)bring(candidate);
    },
    // Behind the arrival picture (chapter-resident-visits.js awaits this inside the arrival): every pet is loaded,
    // painted, outlined and its programs made there, one after another. Until 2026-12-05 a pet was loaded when the
    // hero first came within 14 m of it, in play (S23 records: outline up to 243 ms, programs 26-54 ms a pet).
    // Not behind a cover (a visit entered from the frame loop) the pets keep loading by distance as before.
    async prepare(){
      if(!preparationCovered())return;
      for(const p of residents){
        if(disposed||!world.navigation)return;
        if(bonds?.follows(p.config.id)&&p.mode!=='with'){p.mode='with';p.unseen=true;}
        if(p.visual||pending||clock<p.retryAt||p.mode==='gone')continue;
        await bring(p);
      }
    },
    dispose(){
      if(disposed)return;
      disposed=true;visit.abort();if(observer)draw.remove(observer);
      for(const p of residents)leave(p);
    }
  };
}
