// One land on both sides of the border (author, 2026-12-30, 16:56: "마을에서 보는 대평원이랑 대평원와서 보는 광경이랑 좀 다른 부분이 있네. 특히 길이 가장 눈에 띔. 마을에서 볼 때 대평원 길이 안보임"): the road goes on, ruts, slopes and
// heights are the plains' own, every tree and rock is the very one that stands there on arriving, and it throws its shade.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {InternalTexture,MeshBuilder,NullEngine,RawTexture,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {createGroundCover} from '../src/v03/look/ground-cover.js';
import {askSite,createSite} from '../src/v03/look/ground-site.js';
import {VISTA,vistaField,vistaStands,vistaTerrain} from '../src/v03/look/ground-vista.js';
import {STONE_NUMBERS,layStones} from '../src/v03/look/ground-stones-place.js';
import {standsOf} from '../src/v03/look/ground-places.js';
import {readLibrary} from '../src/v03/look/trees-library.js';
import {OLD,acrossTheBorder,makeRoom,plant} from '../src/v03/look/trees-place.js';
import {BEYOND,createShade} from '../src/v03/look/sky-shade.js';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {villagePlainsThings,vistaGroundData} from '../src/v03/village-plains-vista.js';
import {VILLAGE_BLOSSOMS} from '../src/v03/village-blossoms.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import {plainsToVillage,villageToPlains,VILLAGE_PLAINS_BOUNDARY as border} from '../src/village-plains-boundary.js';
import plainsList from '../src/generated/great-plains-placements.js';
import villageList from '../src/generated/village-placements.js';

const run=steps=>{let r;do r=steps.next();while(!r.done);return r.value;},read=name=>fs.readFileSync(new URL(name,import.meta.url)),own=JSON.parse(read('../public/authored/maps/great-plains.r220.json'));
await vistaGroundData(async()=>{const b=read('../src/v03/art/village-plains-vista-ground.bin');return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);});
const plains=settlementPlacements('great-plains',plainsList),village=[...settlementPlacements('village',villageList),...villagePlainsThings],land=mapTerrainFactory('great-plains',true)(),home=mapTerrainFactory('village',true)(),net=run(vistaTerrain());
const there=createSite({id:'great-plains',terrain:land,placements:standsOf({mapId:'great-plains',placements:plains,placementOverlay:own})}),here=createSite({id:'village',terrain:home,placements:village}),beyond=createSite({id:'village-vista',terrain:net,placements:vistaStands(village),field:vistaField()});

test('the road goes on over the border: the same edge, ruts, growth and height as on the plains, at forty points and across them',()=>{
 let onRoad=0;for(let i=0;i<40;i++){const z=61+i*1.6;for(const off of [-6,-3,-1.2,0,1.2,3,6]){
  const x=.35+off,p=villageToPlains({x,z}),b={...askSite(there,p.x,p.z)},a={...(z<80?askSite(here,x,z):askSite(beyond,x-VISTA.x,z-VISTA.z))},h=z<80?home.heightAt(x,z):net.heightAt(x-VISTA.x,z-VISTA.z);
  // (far out the drawn net is coarser than the plains' own: on the flank of the hill the two part by what it falls in half a cell)
  assert.ok(Math.abs(h-land.heightAt(p.x,p.z))<(z<101?.06:.3),`height at ${x.toFixed(1)}, ${z.toFixed(1)}: ${h.toFixed(2)} and ${land.heightAt(p.x,p.z).toFixed(2)}`);
  if(z>81&&b.edge<3.5){assert.ok(Math.abs(a.edge-b.edge)<.22,`edge of the road at ${x.toFixed(1)}, ${z.toFixed(1)}: ${a.edge.toFixed(2)} and ${b.edge.toFixed(2)}`);assert.ok(Math.abs(a.grow-b.grow)<(z<101?.12:.3),`what grows at ${x.toFixed(1)}, ${z.toFixed(1)}: ${a.grow.toFixed(2)} and ${b.grow.toFixed(2)}`);}
  if(z>81&&b.edge<-.4){onRoad++;assert.ok(Math.abs(a.cart-b.cart)<.3,`ruts at ${x.toFixed(1)}, ${z.toFixed(1)}: ${a.cart.toFixed(2)} and ${b.cart.toFixed(2)}`);}
 }}assert.ok(onRoad>50,'most of these points lie on the road: '+onRoad);
});

test('two grounds that share one program each read their own map of roads: where a site lies is written again when the other one was drawn in between',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.mock.method(StandardMaterial.prototype,'forceCompilationAsync',async()=>{});try{
  const picture=()=>RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene),art={ready:true,layers:picture(),noise:picture()},tone={on:[1,1,1,1],worm:[0,0,0,0],sun:[0,1,0,1],ramp:new Float32Array(84),glow:1,turned:0,frame:7},light={glsl:'',names:[],samplers:[],bind(){}},water={glsl:'',each(){}},trace={glsl:'',uniforms:[],samplers:[],each(){}};
  const make=(half,from,name)=>{const mesh=MeshBuilder.CreateGround(name,{width:2,height:2},scene);mesh.material=new StandardMaterial(name+'-old',scene);return createGroundCover({scene,map:{ground:mesh},art,site:{half,litter:.6,from,wayTexture:picture(),placeTexture:picture()},tone,light,water,trace,name}).material.pluginManager.getPlugin('MoonforestLookGround');};
  const one=make(80,undefined,'its own'),two=make(VISTA.half,[VISTA.x,VISTA.z,0,0],'beyond'),now={},writes=[],effect={setFloat4:(name,...v)=>{now[name]=v;writes.push(name);},setTexture(){},setArray4(){},setMatrix(){}},draw=plugin=>plugin.hardBindForSubMesh(null,scene,engine,{effect});
  for(let frame=0;frame<3;frame++){tone.frame++;draw(one);assert.deepEqual(now.lgFrom,[0,0,0,0]);assert.equal(now.lgSite[0],80);draw(two);assert.deepEqual(now.lgFrom,[VISTA.x,VISTA.z,0,0]);assert.equal(now.lgSite[0],VISTA.half);const n=writes.length;draw(two);assert.equal(writes.length,n,'its second piece costs nothing');}
 }finally{scene.dispose();engine.dispose();}
});

const survey=list=>{const out=[];for(const p of list)if(OLD[p.asset])out.push({...p,scale:p.scale??1,yaw:p.yaw??0,collider:p.foot??p.colliderRadius,y:0,beyond:p.villagePlainsOutskirts===true});return out;};
test('every tree seen from the gate is the one that stands there on arriving: shape, turn, size and colour; and so are the village\'s trees seen from the plains',async()=>{
 const library=await readLibrary(read('../src/v03/look/files/trees.bin')),A=survey(plains),B=survey(village);
 for(const p of cherryPlaces(plains))A.push({...p,asset:'cherry',y:0});for(const row of own.instances)if(OLD[row.assetId])A.push({id:row.instanceId,asset:row.assetId,x:row.transform.position[0],z:row.transform.position[2],scale:row.transform.scale,yaw:0,y:0});
 for(const p of VILLAGE_BLOSSOMS)B.push({...p,asset:'cherry',y:0,beyond:true});const rows=[['great-plains',A,plains],['village',B,village]].map(([map,list,all])=>{acrossTheBorder(list,map);makeRoom(list,all.map(placement=>({placement})));return plant(list,library,map);});
 assert.ok(!rows[1].some(t=>B[t.place].ghost),'neighbours have their say and are not planted');
 const compare=(from,list,to,lists,over,turn,want)=>{let same=0;const other=[];for(const t of from){const p=list[t.place];if(p.home?.map!==want)continue;const at=over(t);let twin=null,d=.05;for(const q of to){const e=Math.hypot(q.x-at.x,q.z-at.z);if(e<d&&lists[q.place].asset===p.asset){d=e;twin=q;}}
   if(twin&&twin.shape===t.shape&&Math.abs(Math.sin((twin.yaw+turn-t.yaw)/2))<1e-3&&Math.abs(twin.size-t.size)<.002*t.size&&Math.abs(twin.tint[0]-t.tint[0])<1e-3)same++;else other.push(p.id+(twin?': '+library.shapes[twin.shape].name+' there, '+library.shapes[t.shape].name+' here':': no twin'));}return {same,other};};
 const seen=compare(rows[1],B,rows[0],A,villageToPlains,-border.yaw,'great-plains');assert.ok(seen.same>85&&seen.other.length<=1,seen.same+' the same, other: '+seen.other.join(', '));
 // (a few of the village's have been moved by the author's hand, or have a neighbour that was)
 const back=compare(rows[0],A,rows[1],B,plainsToVillage,border.yaw,'village');assert.ok(back.same>=22&&back.other.length<=8,back.same+' the same, other: '+back.other.join(', '));
});

test('every rock seen from the gate has the form it has on the plains, and stands as high',()=>{
 const P=layStones({placements:standsOf({mapId:'great-plains',placements:plains,placementOverlay:own}),terrain:land,site:there,great:3}),V=layStones({placements:village,terrain:home,site:here,great:3}),by=new Map(P.ids.map((id,i)=>[id,i])),N=STONE_NUMBERS;let n=0;
 V.ids.forEach((id,i)=>{if(!id.startsWith('village-plains-outskirts-'))return;const j=by.get(id.slice(25));assert.ok(j!==undefined,id);n++;const v=V.rows.subarray(i*N,i*N+N),p=P.rows.subarray(j*N,j*N+N);assert.equal(v[7],p[7],id+': its form');assert.ok(Math.abs(v[8]-p[8])<1e-6,'its seed');assert.ok(Math.abs(v[4]-p[4])<.01&&Math.abs(v[5]-p[5])<.5&&Math.abs(v[1]-p[1])<.32,id+': its size and foot');});assert.ok(n>100);
});

test('the shade of the village reaches on over the plains before its gate, on the ground that is drawn there; on other maps nothing has changed',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);Object.defineProperty(engine,'webGLVersion',{value:2});engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};
 try{
  let place=null;const light={sun:{toward:new Vector3(.51,.78,-.35).normalize()},tile:RawTexture.CreateRGBATexture(new Uint8Array(64),4,4,scene),setShade(p){if(p)place=p;}},make=map=>{place=null;const shade=createShade({scene,engine,map,light});for(let i=0;i<3;i++)shade.update(.016);return shade;};
  const one=make({mapId:'village',terrain:home,placements:village});assert.equal(place.size,160+BEYOND);assert.equal(place.z,-80);assert.equal(place.x,-(160+BEYOND)/2);assert.ok(place.alone>78&&place.alone<81);
  const far=[...one.crowns,...one.solids].filter(b=>b.z>82);assert.ok(far.length>40,'what stands out there: '+far.length);for(const b of far)if(Math.abs(b.x)<60&&b.z<140&&b.type===0)assert.ok(Math.abs(b.ground-net.heightAt(b.x-VISTA.x,b.z-VISTA.z))<.9,'stands on the plains\' ground');assert.ok(far.every(b=>b.z<80+BEYOND+15));one.dispose();
  const two=make({mapId:'great-plains',terrain:land,placements:plains});assert.equal(place.size,land.size);assert.equal(place.alone,0);two.dispose();
  const bare=make({mapId:'village',terrain:home,placements:villageList});assert.equal(place.size,160,'without the plains before the gate the village has its own land only');bare.dispose();
 }finally{scene.dispose();engine.dispose();}
 assert.match(LOOK_LIGHT_GLSL,/lkShadeAt\.w>1\.\?smoothstep\(lkShadeAt\.w-1\.5,lkShadeAt\.w\+1\.5,p\.z\)/,'beyond the border the baked shade holds near by too');
});
