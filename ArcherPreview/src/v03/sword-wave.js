import {Constants,Mesh,ShaderMaterial,Vector3,VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {applyHitFlash} from '../hit-feedback.js';
import {canStrike} from '../foe-seen.js';
import {boostSwordStrike} from '../equipment-stats.js';
import {PLAYER_STRIKES,TAP_STRIKES} from '../player-strikes.js';
import {SWORD_WAVE_CAPACITY,WAVE_FLIGHT,swordWaveStats,waveDamage,wavesOf} from './sword-wave-data.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// The slash, thrust, follow-cut and each ordinary Judgment hit send a crescent along
// the nearest live foe at release, or straight ahead. Its roll follows the blade's sweep.
//
// Flight: it starts at the blade tip's forward reach and flies WAVE_FLIGHT.speed m/s for the level's
// range, settling from the tip's height to a little under waist height over the ground (it keeps
// the height of a swing made in the air). Walls, rocks and trees (navigation.segmentClear, as the
// heavy's groove) and steep ground end it with a small burst; straight paths are clipped and sampled once at launch. After a turn only the next flight step is checked.
// Foes: each foe on its path is cut once per wave, nearest first, up to the level's count; a foe the
// same swing already cut in melee is passed (noteMelee). A guarding foe stops it. Hits go through the
// foe's own brain and callbacks (damage numbers, sounds, defeat, rewards and quests), like the mounted
// ram (riding-charge.js); the sword is not worn by them.
//
// Look: ONE mesh with SWORD_WAVE_CAPACITY thin instances and one premultiplied crescent material: an
// inked contour, a white cutting edge, torn brush hairs behind it, a thin upright sheet for thickness. The cave sight mask is always bound (hit-marks.js approach). The mesh is disabled when no
// wave flies: zero draws. A low wave leaves a short glowing scar on the ground through hit-marks.js
// (onScar / onScarTrim), and a wall burst uses its contact flash (onBurst): no second mesh for either.
//
// Lifetime: scene-scoped, made by boot.js when the skill is learned or behind a map-loading cover, its
// program prepared then (prepareModelShaders). reset() on map leave empties the slots and lets go of
// every foe reference; dispose() (skill refunded, scene or boot disposed) releases the mesh, its
// geometry and material. Waves hold foes only while flying, in fixed slots cleared when they end.

export const ARC_SEGMENTS=24;
export const WAVE_VERTICES=(ARC_SEGMENTS+1)*4,WAVE_INDICES=ARC_SEGMENTS*12;
// Local shape for a half span of 1: the arc's opening, the horns trail this far behind the front.
const ARC_HALF=60*Math.PI/180,ARC_RADIUS=1/Math.sin(ARC_HALF),ARC_DEPTH=ARC_RADIUS*(1-Math.cos(ARC_HALF));
const SHEET_WIDTH=.52,SHEET_FRONT=.35,THICK=.085;
// Ground stations under a path (m) and the step between two of them that ends a wave (a ledge).
const STATION=.5,STATIONS=Math.ceil((WAVE_FLIGHT.startMax+12)/STATION)+2,LEDGE=1;
// A cut wave reaches this little across when it lies upright; the hit band above and below it.
export const WAVE_TURN_RATE=1.5*Math.PI; // 270 degrees per game second.
const NARROW=.3,BAND=.45,PUSH=3.2;

const waveVertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec3 waveShape;
 attribute vec4 waveInfo;
 #ifdef INSTANCES
 attribute vec4 world0;
 attribute vec4 world1;
 attribute vec4 world2;
 attribute vec4 world3;
 #else
 uniform mat4 world;
 #endif
 uniform mat4 viewProjection;
 varying vec3 wavePoint;
 varying vec4 waveLook;
 varying vec3 waveSeed;
 void main(){
   #ifdef INSTANCES
   mat4 m=mat4(world0,world1,world2,world3);
   #else
   mat4 m=world;
   #endif
   vec3 painted=position;
   // Give the higher ranks room for a forked wake behind the cutting edge.
   if(waveShape.z<0.5 && waveShape.y<0.)painted.z-=(waveInfo.w-1.)*.095*(1.-waveShape.x*waveShape.x);
   vec4 p=m*vec4(painted,1.0);
   wavePoint=p.xyz;
   waveLook=vec4(waveShape,waveInfo.x);
   waveSeed=waveInfo.zyw;
   gl_Position=waveInfo.x<=0.001?vec4(2.,2.,2.,1.):viewProjection*p;
 }`;
const waveFragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 varying vec3 wavePoint;
 varying vec4 waveLook;
 varying vec3 waveSeed;
 ${CAVE_FOG_GLSL}
 void main(){
   if(caveFogHidesInk(wavePoint))discard;
   // A flying cut of ink and steel (2026-12-23): it was a sheet of blue light added onto the world. A dark contour, a
   // white edge just behind it, then brush hairs drawn out against the flight. Higher ranks carry a second edge inside,
   // the highest two a thread of gold in it.
   float u=abs(waveLook.x),vRaw=waveLook.y,alpha=waveLook.w,rank=waveSeed.z;
   float v=vRaw*0.5+0.5; // 0 torn wake .. 1 cutting edge
   float horns=1.-smoothstep(0.62,1.,u),gild=smoothstep(3.4,4.4,rank);
   const vec3 INK=vec3(0.030,0.032,0.044);
   vec3 steel=vec3(0.32,0.50,0.80),white=vec3(0.95,0.97,1.0);
   if(waveLook.z>=0.5){
     // The upright rib keeps the cut readable when the eye lies in its plane.
     // From behind, where the player mostly is, this rib is the wave: white, with ink on either side of it.
     float d=abs(vRaw)/max(0.05,1.-u*u*0.75);
     float a=(1.-smoothstep(0.88,0.98,d))*alpha*0.96;
     gl_FragColor=vec4(mix(INK,mix(white,vec3(1.0,0.86,0.56),gild),1.-smoothstep(0.58,0.66,d))*a,a);
     return;
   }
   vec4 hair=texture2D(uAtlas,vec2(v*0.55-waveSeed.y*1.6,waveLook.x*0.62+0.5+waveSeed.x)),fine=texture2D(uAtlas,vec2(v*1.1-waveSeed.y*2.6,waveLook.x*1.7+waveSeed.x*3.));
   float edge=(1.-smoothstep(0.085,0.105,abs(v-0.83)))*step(u,0.93)*smoothstep(0.02,0.14,hair.r+0.45-u*0.35-(1.-alpha)*0.5),contour=smoothstep(0.925,0.945,v)*(1.-smoothstep(0.985,1.,v))*(1.-smoothstep(0.90,1.,u));
   float tear=mix(0.86,0.12,smoothstep(0.,0.80,v))+(1.-alpha)*0.55+u*u*0.22;
   float body=smoothstep(tear,tear+0.07,hair.r*0.58+fine.r*0.28+hair.g*0.30)*(1.-smoothstep(0.90,0.94,v));
   float inner=rank>=3.?(1.-smoothstep(0.030,0.042,abs(v-0.56)))*step(u,0.86)*smoothstep(0.35,0.42,hair.r+0.25*fine.g):0.;
   float sheen=step(0.40,v)*step(v,0.76)*smoothstep(0.52,0.58,fine.r)*0.55;
   float inkA=clamp(body*0.86+contour*0.86,0.,0.90);
   vec3 line=mix(white,vec3(1.0,0.80,0.42),gild);
   vec3 col=mix(INK,steel,sheen);
   float bright=clamp(edge+inner*0.80,0.,1.);
   col=mix(col,edge>inner?white:line,bright);
   float a=clamp(max(inkA,bright*0.95),0.,0.94)*alpha;
   gl_FragColor=vec4(col*a,a);
 }`;

const CAVE_UNIFORMS=['caveFogRect','caveFogActive','caveFogOrigin'];
function crescentGeometry(){
 const positions=new Float32Array(WAVE_VERTICES*3),shape=new Float32Array(WAVE_VERTICES*3),indices=new Uint16Array(WAVE_INDICES);
 let v=0;
 const put=(x,y,z,u,across,part)=>{positions[3*v]=x;positions[3*v+1]=y;positions[3*v+2]=z;shape[3*v]=u;shape[3*v+1]=across;shape[3*v+2]=part;v++;};
 for(let i=0;i<=ARC_SEGMENTS;i++){
  const u=i/ARC_SEGMENTS*2-1,a=u*ARC_HALF,sx=Math.sin(a),cz=Math.cos(a);
  const cx=ARC_RADIUS*sx,ccz=ARC_RADIUS*cz-ARC_RADIUS;
  const w=Math.max(.02,SHEET_WIDTH*Math.pow(1-u*u,.55)),t=.01+THICK*Math.sqrt(1-u*u);
  // Blade sheet across the arc: trail (inside) to the leading edge (outside).
  put(cx-sx*w,0,ccz-cz*w,u,-1,0);
  put(cx+sx*w*SHEET_FRONT,0,ccz+cz*w*SHEET_FRONT,u,1,0);
  // Upright sheet on the arc, a little behind the edge.
  const ox=cx+sx*w*.1,oz=ccz+cz*w*.1;
  put(ox,-t,oz,u,-1,1);
  put(ox,t,oz,u,1,1);
 }
 let k=0;
 for(let i=0;i<ARC_SEGMENTS;i++)for(let part=0;part<2;part++){
  const a=i*4+part*2,b=a+4;
  indices[k++]=a;indices[k++]=a+1;indices[k++]=b;indices[k++]=b;indices[k++]=a+1;indices[k++]=b+1;
 }
 const data=new VertexData();data.positions=positions;data.indices=indices;
 return {data,shape};
}

const unit=x=>x<0?0:x>1?1:x;
const strikeWindow=(state,id,cut=null)=>{const list=(cut?TAP_STRIKES:PLAYER_STRIKES)[state];if(list)for(let i=0;i<list.length;i++)if(list[i].id===id)return list[i];return null;};
function eligible(e){
 return canStrike(e)&&!e.death?.started&&!e._far&&!e.storyNpcId&&!e.grab?.active&&!!e.actor.position;
}

// Shared by the warrior's wind-up and each actual release. Ties retain encounter order.
export function nearestWaveTargetIndex(list,x,z,range){
 let index=-1,best=range*range;
 for(let i=0;i<(list?.length??0);i++){
  const foe=list[i];if(!eligible(foe))continue;
  const p=foe.actor.position,dx=p.x-x,dz=p.z-z,distance=dx*dx+dz*dz;
  if(distance>1e-8&&(distance<best||(index<0&&distance===best))){best=distance;index=i;}
 }
 return index;
}

// A curved flight checks short segments against the same circles, rotated boxes and cave
// clearance as navigation. The broad phase runs once per launch, never per steering frame.
function curvedSegmentClear(nav,obstacles,a,b){
 const vx=b.x-a.x,vz=b.z-a.z,length2=vx*vx+vz*vz;
 for(let i=0;i<obstacles.length;i++){
  const o=obstacles[i];if(o.height<1||o.id.startsWith('dummy-'))continue;
  const x=a.x-o.x,z=a.z-o.z;
  if(o.shape==='box'){
   const c=Math.cos(o.yaw),s=Math.sin(o.yaw);
   const hx=(c*vx-s*vz)*.5,hz=(s*vx+c*vz)*.5;
   const mx=c*x-s*z+hx,mz=s*x+c*z+hz;
   const width=o.halfWidth+.002,depth=o.halfDepth+.002;
   if(Math.abs(mx)<=width+Math.abs(hx)&&Math.abs(mz)<=depth+Math.abs(hz)&&
      Math.abs(mx*hz-mz*hx)<=width*Math.abs(hz)+depth*Math.abs(hx))return false;
  }else{
   const t=length2?unit(-(x*vx+z*vz)/length2):0;
   if((x+t*vx)**2+(z+t*vz)**2<=(o.radius+.002)**2)return false;
  }
 }
 if(nav.clearanceAt){
  const steps=Math.max(1,Math.ceil(Math.sqrt(length2)/.4));
  for(let i=0;i<=steps;i++)if(nav.clearanceAt(a.x+vx*i/steps,a.z+vz*i/steps,0)<.08)return false;
 }
 return true;
}

export function createSwordWave({scene,navigation=null,ground=()=>NaN,clear=()=>true,encounters=()=>null,lightHit=()=>null,
 scenery=()=>null,onAim=null,onBurst=null,onScar=null,onScarTrim=null}){
 const mesh=new Mesh('v03-sword-wave',scene);
 const {data,shape}=crescentGeometry();
 data.applyToMesh(mesh,false);
 mesh.setVerticesData('waveShape',shape,false,3);
 const matrices=new Float32Array(SWORD_WAVE_CAPACITY*16),info=new Float32Array(SWORD_WAVE_CAPACITY*4);
 mesh.doNotSyncBoundingInfo=true;
 mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
 mesh.thinInstanceSetBuffer('waveInfo',info,4,false);
 // Keep one instance so the instanced program is the one prepared and drawn.
 mesh.thinInstanceCount=1;
 const atlas=acquireVfxAtlas(scene);
 const material=new ShaderMaterial('v03-sword-wave',scene,{vertexSource:waveVertex,fragmentSource:waveFragment},{
  attributes:['position','waveShape','waveInfo'],uniforms:['viewProjection','world',...CAVE_UNIFORMS],samplers:['uAtlas','caveFogMap'],needAlphaBlending:true,
 });
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;
 material.depthFunction=Constants.LEQUAL;
 if(atlas)material.setTexture('uAtlas',atlas);
 bindCaveFogMaterial(scene,material);
 material.onBindObservable.add(()=>bindCaveFogMaterial(scene,material,material._activeEffect));
 mesh.material=material;
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.setEnabled(false);
 const bounds=mesh.getBoundingInfo(),minimum=new Vector3(),maximum=new Vector3();

 // Fixed wave slots: no allocation while fighting.
 const waves=[];
 for(let i=0;i<SWORD_WAVE_CAPACITY;i++)waves.push({live:false,fading:false,blocked:false,actionId:null,serial:0,
  surface:null,heavy:false,target:null,targetSlot:-1,nav:null,blockers:[],curved:false,offset:0,range:0,tipX:0,tipZ:0,ox:0,oy:0,oz:0,fx:0,fz:1,px:1,pz:0,start:0,along:0,end:0,lift:0,goal:0,air:0,cos:1,sin:0,span:1,depth:1,reach:1,band:BAND,thrust:false,
  damage:0,hitsLeft:0,hits:0,age:0,delay:0,rank:1,width:1,fadeAge:0,seed:0,scar:0,scarLength:0,heights:new Float32Array(STATIONS),stations:0,
  hit:{id:'sword-wave',damage:0,heavy:false,stun:0,interruptsBoss:false},
  struck:new Array(8).fill(null),struckCount:0,melee:new Array(8).fill(null),meleeCount:0,window:null});
 // Melee hits before release go to the upcoming wave; an in-flight wave keeps its own
 // exclusions when the next swing starts (including the follow-cut of the same action).
 const melee=new Array(8).fill(null);let meleeCount=0,meleeWindow=null;
 const from={x:0,y:0,z:0},to={x:0,y:0,z:0},burstAt={x:0,y:0,z:0};
 const surfaceProbe={id:null,distance:0};
 let feetX=0,feetY=0,feetZ=0,watch=null,customWatch=false,facing=0,lastClip=Infinity,serial=0,live=0,drawn=0,disposed=false,striking=false,firstStrike=false;
 const stats={fired:0,hits:0,blocked:0,bursts:0,kills:0};

 let ready=false;
 const preparation=prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false})
  .then(()=>{ready=!disposed;})
  .catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] sword wave preparation',error);});

 function heightAt(w,along){
  const at=Math.max(0,along-w.offset)/STATION,i=Math.min(w.stations-1,Math.floor(at)),j=Math.min(w.stations-1,i+1),f=Math.min(1,at-i);
  return w.heights[i]+(w.heights[j]-w.heights[i])*f;
 }
 function release(w){
  w.surface=null;w.nav=null;w.blockers.length=0;w.target=null;w.live=false;w.fading=false;w.actionId=null;w.scar=0;
  for(let i=0;i<w.struckCount;i++)w.struck[i]=null;
  for(let i=0;i<w.meleeCount;i++)w.melee[i]=null;
  w.struckCount=0;w.meleeCount=0;
 }
 function take(){
  let pick=null,oldest=null;
  for(let i=0;i<waves.length;i++){const w=waves[i];if(!w.live){pick=w;break;}if(!oldest||w.serial<oldest.serial)oldest=w;}
  if(!pick){pick=oldest;release(pick);}
  return pick;
 }
 function burst(w,along){
  stats.bursts++;
  burstAt.x=w.ox+w.fx*along;burstAt.z=w.oz+w.fz*along;burstAt.y=heightAt(w,along)+w.lift;
  onBurst?.(burstAt.x,burstAt.y,burstAt.z);
 }
 // Wave ends: at a wall it bursts; after its last foe or at the end of its range it fades.
 function finish(w){
  if(w.fading)return;
  w.target=null;w.fading=true;w.fadeAge=0;
  if(w.blocked){
   burst(w,w.along);
   if(w.surface)scenery()?.waveHit(w.surface,burstAt,w.heavy);
  }
  w.surface=null;
  if(w.scar&&w.scarLength>0&&w.along<w.start+w.scarLength-.05)onScarTrim?.(w.scar,(w.along-w.start)/w.scarLength);
 }

 // Sample ground and obstacles in the current straight segment. Distances are cumulative
 // along the flight, so turning cannot reset the range or tunnel through a corner.
 function trace(w,x,y,z,offset,limit){
  const length=limit-offset;
  w.offset=offset;w.heights[0]=y;w.stations=1;
  let reach=length,previous=y;
  for(let i=1;i<STATIONS;i++){
   const d=Math.min(i*STATION,length);
   let h=ground(x+w.fx*d,z+w.fz*d);if(!Number.isFinite(h))h=previous;
   if(Math.abs(h-previous)>LEDGE){reach=(i-1)*STATION;break;}
   // Interpolate correctly when the final step is shorter than one station.
   w.heights[i]=previous+(h-previous)*STATION/Math.max(.000001,d-(i-1)*STATION);
   previous=h;w.stations=i+1;
   if(d>=length)break;
  }
  surfaceProbe.id=null;w.surface=null;
  scenery()?.waveContact(x,z,w.fx,w.fz,reach,y,w.air,surfaceProbe);
  const surface=surfaceProbe.id,distance=surfaceProbe.distance;
  // Check the flight up to the near face, including non-destructible cover and cave walls.
  if(surface)reach=Math.max(0,distance-.006);
  from.x=x;from.y=y;from.z=z;
  let low=0,high=reach;
  const nav=w.curved&&navigation?.();
  for(let i=0;i<=8;i++){
   const d=i?(low+high)*.5:reach;
   to.x=x+w.fx*d;to.y=heightAt(w,offset+d);to.z=z+w.fz*d;
   const pass=nav?curvedSegmentClear(nav,nav===w.nav?w.blockers:nav.obstacles,from,to):clear(from,to);
   if(pass){
    if(!i){w.surface=surface;return offset+(surface?distance:reach);}
    low=d;
   }else high=d;
  }
  return offset+low;
 }
 function fireSpec({actionId,windowId,blow,heavy,roll,thrust,delay=0},blade,feet,level,strikeLift){
  const stats_=swordWaveStats(level);if(!stats_)return false;
  const damage=waveDamage(blow,level);if(!(damage>0))return false;
  const w=take(),tip=blade?.[1];serial++;
  w.heavy=!!heavy;w.range=stats_.range;w.tipX=tip?tip[0]-feet.x:0;w.tipZ=tip?tip[2]-feet.z:0;
  w.live=true;w.fading=false;w.curved=false;w.blocked=false;w.actionId=actionId;w.serial=serial;
  w.window=windowId;
  if(meleeWindow===w.window){
   for(let i=0;i<meleeCount;i++)w.melee[i]=melee[i];
   w.meleeCount=meleeCount;
  }
  w.ox=feet.x;w.oy=feet.y;w.oz=feet.z;
  let base=ground(feet.x,feet.z);if(!Number.isFinite(base))base=feet.y;
  w.base=base;w.air=Math.max(0,feet.y-base)+Math.max(0,strikeLift);
  w.goal=w.air+WAVE_FLIGHT.cruise;w.lift=w.air+(tip?Math.max(.4,Math.min(2.6,tip[1]-feet.y)):WAVE_FLIGHT.cruise);
  w.cos=Math.cos(roll);w.sin=Math.sin(roll);w.thrust=!!thrust;
  w.span=w.thrust?WAVE_FLIGHT.thrustSpan:WAVE_FLIGHT.span;w.depth=ARC_DEPTH*(w.thrust?1.6:1);
  w.rank=Math.min(5,Math.trunc(level));w.width=stats_.width;w.reach=w.width*Math.max(NARROW,w.span*Math.abs(w.cos));w.band=BAND+w.span*Math.abs(w.sin);
  w.damage=damage;w.hit.damage=damage;w.hit.stun=w.heavy ? .16 : .11;w.hitsLeft=stats_.hits;w.hits=0;w.age=0;w.fadeAge=0;w.seed=(serial*.618034)%1;
  w.scar=0;w.scarLength=0;w.delay=delay;
  if(!w.delay)launch(w,true);
  return w;
 }
 function fire(swing,state,actionId,blade,feet,level,attackBonus,strikeLift,cut=null){
  const window=strikeWindow(state,swing.window,cut);
  const blow=swing.burstIndex!=null?window.burst[swing.burstIndex]+attackBonus:boostSwordStrike(window,attackBonus).damage;
  return fireSpec({actionId,windowId:swing.window,blow,heavy:state==='judgment',roll:swing.roll,thrust:!!swing.thrust,delay:swing.delay??0},blade,feet,level,strikeLift);
 }
 function launch(w,scar){
  stats.fired++;
  if(w.ox!==feetX||w.oy!==feetY||w.oz!==feetZ){
   w.ox=feetX;w.oy=feetY;w.oz=feetZ;
   const base=ground(feetX,feetZ);w.base=Number.isFinite(base)?base:feetY;
  }
  const list=encounters();
  w.targetSlot=nearestWaveTargetIndex(list,w.ox,w.oz,w.range);
  const nearest=w.target=w.targetSlot>=0?list[w.targetSlot]:null;
  w.nav=nearest?navigation?.():null;
  if(w.nav){
   const obstacles=w.nav.obstacles;
   for(let i=0;i<obstacles.length;i++){
    const o=obstacles[i],radius=w.range+WAVE_FLIGHT.startMax+o.radius+.01;
    if(Math.abs(o.x-w.ox)<=radius&&Math.abs(o.z-w.oz)<=radius)w.blockers.push(o);
   }
  }
  if(nearest){
   const p=nearest.actor.position,dx=p.x-w.ox,dz=p.z-w.oz,length=Math.hypot(dx,dz);
   w.fx=dx/length;w.fz=dz/length;
   onAim?.(Math.atan2(dx,dz),w.actionId);
  }else{w.fx=Math.sin(facing);w.fz=Math.cos(facing);}
  w.px=w.fz;w.pz=-w.fx;
  w.start=Math.max(WAVE_FLIGHT.startMin,Math.min(WAVE_FLIGHT.startMax,w.tipX*w.fx+w.tipZ*w.fz));
  w.limit=w.start+w.range;w.end=trace(w,w.ox,w.base,w.oz,0,w.limit);
  w.blocked=w.surface!==null||w.end<w.limit-1e-3;w.along=Math.min(w.start,w.end);

  if(w.end<=w.start+.05){
   // The blade is already at a wall: the light breaks there.
   stats.blocked++;w.along=Math.max(0,w.end-.05);finish(w);
  }else{
   if(w.blocked)stats.blocked++;
   // A wave low over the ground cuts a scar along its path, opening at its own speed.
   if(scar&&w.air<.6&&onScar){
    from.x=w.ox;from.y=w.heights[0];from.z=w.oz;
    const length=w.end-w.start;
    const id=onScar(from,Math.atan2(w.fx,w.fz),w.start,length,length/WAVE_FLIGHT.speed);
    if(id){w.scar=id;w.scarLength=length;}
   }
  }
 }

 function track(w,step){
  if(!w.target&&!w.curved)return;
  const x=w.ox+w.fx*w.along,z=w.oz+w.fz*w.along,y=heightAt(w,w.along);
  if(w.target){
   const list=encounters();
   if(!eligible(w.target)||!list)w.target=null;
   else if(list[w.targetSlot]!==w.target){
    w.targetSlot=list.indexOf(w.target);if(w.targetSlot<0)w.target=null;
   }
  }
  if(w.target){
    const p=w.target.actor.position,dx=p.x-x,dz=p.z-z;
    const cross=w.fz*dx-w.fx*dz,dot=w.fx*dx+w.fz*dz;
    // A front which started beyond a point-blank target continues through it.
    if(dot<=0&&(w.age===0||Math.abs(cross)<=w.reach+(w.target.radius??.5)))w.target=null;
    else if(Math.abs(cross)>.00001||dot<0){
     const turn=Math.max(-WAVE_TURN_RATE*step,Math.min(WAVE_TURN_RATE*step,Math.atan2(cross,dot)));
     const yaw=Math.atan2(w.fx,w.fz)+turn;
     w.fx=Math.sin(yaw);w.fz=Math.cos(yaw);w.px=w.fz;w.pz=-w.fx;
     w.ox=x-w.fx*w.along;w.oz=z-w.fz*w.along;w.curved=true;
     if(w.scar){onScarTrim?.(w.scar,(w.along-w.start)/w.scarLength);w.scar=0;}
    }
  }
  if(w.curved){
   const next=Math.min(w.limit,w.along+WAVE_FLIGHT.speed*step);
   if(next<=w.along)return;
   const clipped=trace(w,x,y,z,w.along,next);
   w.blocked=w.surface!==null||clipped<next-1e-6;w.end=w.blocked?clipped:w.limit;
   if(w.blocked)stats.blocked++;
  }
 }
 // The foes the wave passes between `before` and `after` (fronts along its line), nearest first.
 function sweep(w,before,after){
  const list=encounters();if(!list||!w.hitsLeft)return;
  for(let n=0;n<8&&w.hitsLeft>0;n++){
   let best=null,bestAlong=Infinity,bestRadius=0;
   for(let i=0;i<list.length;i++){
    const e=list[i];if(!eligible(e))continue;
    let skip=false;
    for(let k=0;k<w.struckCount;k++)if(w.struck[k]===e){skip=true;break;}
    if(!skip)for(let k=0;k<w.meleeCount;k++)if(w.melee[k]===e){skip=true;break;}
    if(skip)continue;
    const p=e.actor.position,dx=p.x-w.ox,dz=p.z-w.oz,along=dx*w.fx+dz*w.fz,across=dx*w.px+dz*w.pz;
    const r=Number.isFinite(e.radius)?e.radius:.5;
    if(Math.abs(across)>w.reach+r)continue;
    // The horns trail behind the front: a foe to the side is met a little later.
    const side=Math.min(1,Math.abs(across)/(w.span*w.width)),lag=w.depth*side*side*w.span;
    if(along+r<before-lag||along-r>after-lag)continue;
    if(along<w.start-r||(w.blocked&&along>w.end)||(w.curved&&along>after))continue;
    const y=heightAt(w,along)+w.lift,feet=p.y,top=feet+Math.max(1,e.height??1.8);
    if(y+w.band<feet-.2||y-w.band>top)continue;
    if(along<bestAlong){best=e;bestAlong=along;bestRadius=r;}
   }
   if(!best)break;
   if(w.struckCount<w.struck.length)w.struck[w.struckCount++]=best;
   if(best===w.target)w.target=null;
   const outcome=cut(best,w,bestAlong,bestRadius);
   if(outcome==='blocked'){w.surface=null;w.blocked=true;w.end=Math.max(w.start,Math.min(w.end,bestAlong-bestRadius));w.along=Math.min(w.along,w.end);return;}
   // Its last foe: it cuts through and fades there (no burst, even if a wall lay further on).
   if(outcome==='hit'&&--w.hitsLeft===0){w.surface=null;w.blocked=false;w.end=Math.max(w.start,Math.min(w.end,bestAlong));return;}
  }
 }
 // Resolve the visible contact against the posed hurt capsules after the existing hit test.
 // The crescent may hit well to the side of its centre or below a tall enemy's head.
 const touch=new Vector3(),waveDirection=new Vector3();
 function contactPoint(e,w,along,radius){
  const p=e.actor.position,side=(p.x-w.ox)*w.px+(p.z-w.oz)*w.pz;
  const offset=Math.max(-w.reach,Math.min(w.reach,side)),front=along-radius;
  const x=w.ox+w.fx*front+w.px*offset,z=w.oz+w.fz*front+w.pz*offset;
  const y=heightAt(w,along)+w.lift+(Math.abs(w.cos)>.25?offset*w.sin/(w.cos*w.width):0);
  touch.set(x,Math.max(p.y+.05,Math.min(p.y+(e.height??1.8),y)),z);
  let best=Infinity;
  // A partially streamed rig can have a torso before every named bone is bound.
  let capsules;
  try{capsules=e.hurtCapsules?.();}catch{return;}
  if(!capsules)return;
  for(const cap of capsules){
   const a=cap.points?.[0],b=cap.points?.[1];if(!a||!b)continue;
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
   const t=unit(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz||1));
   const cx=a[0]+dx*t,cy=a[1]+dy*t,cz=a[2]+dz*t;
   const distance=Math.hypot(x-cx,y-cy,z-cz),r=cap.radius??0,gap=Math.abs(distance-r);
   if(gap>=best)continue;
   best=gap;
   if(distance>.0001)touch.set(cx+(x-cx)*r/distance,cy+(y-cy)*r/distance,cz+(z-cz)*r/distance);
   else touch.set(cx-w.fx*r,cy,cz-w.fz*r);
  }
 }
 function cut(e,w,along,radius){
  const brain=e.brain;
  // A raised guard stops the wave; a foe already dodging lets it pass.
  if(brain.defense)return brain.defense==='block'?'blocked':'passed';
  striking=true;firstStrike=w.hits===0;
  try{
   const hands=e.combat?.blade??e.combat?.hands??null;
   if(!brain.hit(hands?hands.take(e,w.hit):w.hit))return 'passed';
   contactPoint(e,w,along,radius);
   w.hits++;stats.hits++;
   const alive=brain.hp>0,light=lightHit();
   if(!alive)stats.kills++;
   if(hands){if(alive)hands.shove(e,w.fx,w.fz,w.heavy);}
   else if(alive&&e.world?.heavyImpacts?.wave){
    waveDirection.set(w.fx,0,w.fz);
    e.world.heavyImpacts.wave(e,waveDirection,w.heavy);
   }else if(alive&&light&&!light.skip?.includes(e.kind)&&brain.mode!=='down'&&!brain.unflinching)e.knockVelocity?.set(w.fx*PUSH,0,w.fz*PUSH);
   if(alive)e.animator?.reactToHit?.();
   e.hitCount=(e.hitCount??0)+1;
   applyHitFlash(e.asset?.meshes,brain.flash,brain.flashDuration);
   e.lastHit='검기 명중';
   const at=e.damageNumberPosition?.()??e.actor.position;
   e.onDamage?.(at,w.damage,false,'enemy',0,false,e);
   e.onChange?.(e);
  }finally{striking=false;}
  return 'hit';
 }

 function write(){
  let n=0;
  minimum.set(Infinity,Infinity,Infinity);maximum.set(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<waves.length;i++){
   const w=waves[i];if(!w.live||w.delay>0)continue;
   const fade=w.fading?unit(1-w.fadeAge/WAVE_FLIGHT.burst):1;
   const tail=w.blocked?1:unit((w.end-w.along)/1.2)*.85+.15;
   const alpha=unit((w.age+.016)/.04)*fade*(w.fading?1:tail);
   const grow=(1+.18*unit(w.age/.5))*(w.fading?1+.25*(1-fade):1);
   const sx=w.span*grow,sz=w.span*grow*(w.thrust?1.6:1),sy=w.span*grow;
   const x=w.ox+w.fx*w.along,z=w.oz+w.fz*w.along,y=heightAt(w,w.along)+w.lift;
   const m=n*16,c=w.cos,s=w.sin;
   // Rows: the crescent's span axis (left turned toward up by the roll), its thickness axis, forward.
   matrices[m]=w.px*c*sx*w.width;matrices[m+1]=s*sx;matrices[m+2]=w.pz*c*sx*w.width;matrices[m+3]=0;
   matrices[m+4]=-w.px*s*sy*w.width;matrices[m+5]=c*sy;matrices[m+6]=-w.pz*s*sy*w.width;matrices[m+7]=0;
   matrices[m+8]=w.fx*sz;matrices[m+9]=0;matrices[m+10]=w.fz*sz;matrices[m+11]=0;
   matrices[m+12]=x;matrices[m+13]=y;matrices[m+14]=z;matrices[m+15]=1;
   const k=n*4;info[k]=alpha;info[k+1]=w.age;info[k+2]=w.seed;info[k+3]=w.rank;
   const r=sx*w.width+sz;
   minimum.minimizeInPlaceFromFloats(x-r,y-r,z-r);maximum.maximizeInPlaceFromFloats(x+r,y+r,z+r);
   n++;
  }
  if(n===0&&drawn===0)return;
  drawn=n;
  mesh.thinInstanceCount=Math.max(1,n);
  mesh.thinInstanceBufferUpdated('matrix');mesh.thinInstanceBufferUpdated('waveInfo');
  const visible=n>0;
  if(mesh.isEnabled(false)!==visible)mesh.setEnabled(visible);
  if(n)bounds.reConstruct(minimum,maximum,mesh.getWorldMatrix());
 }

 function dispose(){
  if(disposed)return;disposed=true;
  scene.onDisposeObservable.remove(observer);
  for(const w of waves)release(w);
  for(let i=0;i<melee.length;i++)melee[i]=null;
  mesh.dispose();material.dispose();
  releaseVfxAtlas(scene);
 }
 const observer=scene.onDisposeObservable.addOnce(dispose);
 return {
  scene,mesh,
  get ready(){return ready;},
  preparation,
  get active(){return live>0;},
  // True while a wave's hit is being delivered (boot.js tells combat-feel it was a wave), and whether
  // that foe is the wave's first.
  get striking(){return striking;},
  get firstStrike(){return firstStrike;},
  get contact(){return striking?touch:null;},
  // Every warrior frame after the strike sample (boot.strikeFrame): fires at each swing's contact moment.
  // level: the skill's rank (0: nothing); attackBonus: the sword's attack added to the swing's damage.
  strike(result,blade,feet,heading,level,attackBonus=0,strikeLift=0){
   if(feet){feetX=feet.x;feetY=feet.y;feetZ=feet.z;}
   if(Number.isFinite(heading))facing=heading;
   const swings=result&&wavesOf(result);
   if(disposed||!swings||result.greatAttack||result.actionId==null||result.staggered||result.captured||!(level>0)||!feet){
    if(!customWatch){
     if(meleeCount){melee.fill(null,0,meleeCount);meleeCount=0;}
     watch=null;meleeWindow=null;
    }
    return 0;
   }
   customWatch=false;
   if(watch!==result.actionId){
    watch=result.actionId;lastClip=-Infinity;meleeWindow=null;
   }
   const clip=result.clipTime??0;let fired=0;
   for(let i=0;i<swings.length;i++){
    const swing=swings[i];
    const windowStart=strikeWindow(result.state,swing.window,result.cut).from;
    if(meleeWindow===null||(swing.window!==meleeWindow&&lastClip<windowStart&&clip>=windowStart)){
     melee.fill(null,0,meleeCount);meleeCount=0;meleeWindow=swing.window;
    }
    if(lastClip<swing.at&&clip>=swing.at){
     const w=fire(swing,result.state,result.actionId,blade,feet,level,attackBonus,strikeLift,result.cut);
     if(w)fired++;
    }
   }
   lastClip=clip;
   // Shown in this very frame (strikeFrame runs after the animations, before the meshes are drawn).
   if(fired){live=0;for(const w of waves)if(w.live)live++;write();}
   return fired;
  },
  // Custom directional wave (0.3 Medieval Swordsmanship Mode): preserves the exact melee exclusion
  // list across the swing and fires one crescent tilted along the actual blade sweep angle `spec.roll`.
  strikeCustom(spec,blade,feet,heading,level,strikeLift=0){
   if(feet){feetX=feet.x;feetY=feet.y;feetZ=feet.z;}
   if(Number.isFinite(heading))facing=heading;
   if(disposed||!spec||spec.actionId==null||!(level>0)||!feet){
    if(customWatch){
     if(meleeCount){melee.fill(null,0,meleeCount);meleeCount=0;}
     watch=null;meleeWindow=null;customWatch=false;
    }
    return 0;
   }
   customWatch=true;
   if(watch!==spec.actionId||meleeWindow!==spec.windowId){
    watch=spec.actionId;meleeWindow=spec.windowId??'longsword';
    if(meleeCount){melee.fill(null,0,meleeCount);meleeCount=0;}
   }
   if(!spec.fire)return 0;
   const w=fireSpec({actionId:spec.actionId,windowId:meleeWindow,blow:spec.damage,heavy:!!spec.heavy,roll:spec.roll,thrust:!!spec.thrust,delay:0},blade,feet,level,strikeLift);
   if(!w)return 0;
   live=0;for(const slot of waves)if(slot.live)live++;write();
   return 1;
  },
  // A melee blow of the current swing landed on this foe.
  noteMelee(foe){
   if(disposed||!foe||watch===null)return;
   for(let i=0;i<meleeCount;i++)if(melee[i]===foe)return;
   if(meleeCount<melee.length)melee[meleeCount++]=foe;
   for(const w of waves)if(w.live&&w.actionId===watch&&w.window===meleeWindow&&w.meleeCount<w.melee.length)w.melee[w.meleeCount++]=foe;
  },
  // Game time (hit stop and slow motion included).
  update(dt){
   if(disposed||(!live&&!drawn))return;
   const step=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   if(step===0)return;
   live=0;
   for(let i=0;i<waves.length;i++){
    const w=waves[i];if(!w.live)continue;
    if(w.fading){
     w.fadeAge+=step;
     if(w.fadeAge>=WAVE_FLIGHT.burst){release(w);continue;}
     live++;continue;
    }
    let flightStep=step;
    if(w.delay>0){
     const delay=w.delay;w.delay=Math.max(0,delay-step);
     if(w.delay>1e-9){live++;continue;}
     w.delay=0;launch(w,false);flightStep=Math.max(0,step-delay);
     if(w.fading){live++;continue;}
    }
    if(flightStep>0)track(w,flightStep);
    w.age+=flightStep;
    w.lift+=(w.goal-w.lift)*(1-Math.exp(-flightStep/WAVE_FLIGHT.settle));
    const before=w.along,after=Math.min(w.end,before+WAVE_FLIGHT.speed*flightStep);
    if(after>before)sweep(w,before,after);
    w.along=Math.min(after,w.end);
    if(w.along>=w.end-1e-6)finish(w);
    live++;
   }
   write();
  },
  reset(){
   watch=null;customWatch=false;lastClip=Infinity;
   for(let i=0;i<meleeCount;i++)melee[i]=null;
   meleeCount=0;meleeWindow=null;
   for(const w of waves)release(w);
   live=0;write();
  },
  inspect(){
   let flying=0,fading=0,pending=0;
   for(const w of waves)if(w.live){if(w.delay>0)pending++;else if(w.fading)fading++;else flying++;}
   return {...stats,flying,fading,pending,ready,enabled:mesh.isEnabled(false),instances:mesh.thinInstanceCount,
    vertices:mesh.getTotalVertices(),indices:mesh.getTotalIndices(),capacity:SWORD_WAVE_CAPACITY};
  },
  // Read-only view of the slots (tests, QA): front point, heading, roll and damage.
  waves(){
   const out=[];
   for(const w of waves)if(w.live&&w.delay===0)out.push({actionId:w.actionId,x:w.ox+w.fx*w.along,y:heightAt(w,w.along)+w.lift,z:w.oz+w.fz*w.along,
    along:w.along,start:w.start,end:w.end,heading:Math.atan2(w.fx,w.fz),roll:Math.atan2(w.sin,w.cos),thrust:w.thrust,damage:w.damage,
    hitsLeft:w.hitsLeft,hits:w.hits,blocked:w.blocked,fading:w.fading,span:w.span,width:w.width,reach:w.reach});
   return out;
  },
  dispose,
 };
}
