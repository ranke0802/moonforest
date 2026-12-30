// The new ground of the land (src/v03/look/ground-*.js): the site map says what the map's own data say, the meadow keeps off roads, trunks and water, stones keep the surface one stands on,
// grass bends down where a blow is told, and the shaders' words hang together. Arithmetic only; how it looks is judged in the lab page and on the processor (look-lab/L1/soft).
import test from 'node:test';
import assert from 'node:assert/strict';
import {EDGE_IN,EDGE_OUT,FOOT_REACH,PLACE_N,WAY_N,askSite,createSite,siteMaps,trodden} from '../src/v03/look/ground-site.js';
import {CLOVER,PART,ROWS_OF,SEED,TILE_SIZE,TUFT,TURF,growTile,manyAt} from '../src/v03/look/ground-blades.js';
import {BED,NUMBERS as FLOWER_NUMBERS,PATCH,SEASONS,STEMS,bedSteps,growBed} from '../src/v03/look/ground-flowers.js';
import {FORMS,OLD_BOULDERS,OLD_CRAGS,growTable} from '../src/v03/look/ground-stones-grow.js';
import {OLD_ROCKS,STONE_NUMBERS,layStones,pickStones,rockFoot,stampStones,stoneLists} from '../src/v03/look/ground-stones-place.js';
import {RAMP_COUNT,ROWS,groundRamp} from '../src/v03/look/ground-colours.js';
import {CLEARINGS,RICH,ROTTEN,blocksAround,tileTable,turnOf} from '../src/v03/look/ground-grass.js';
import {BY_TUSSOCK,LIST_GLSL,createPicker} from '../src/v03/look/ground-pick.js';
import {NOTHING} from '../src/v03/look/ground-list.js';
import {LOW_FOR,createClearings} from '../src/v03/look/ground-clear.js';
import {GROUND_BODY,GROUND_DEFINITIONS,SITE_GLSL,STAND_GLSL} from '../src/v03/look/ground-glsl.js';
import {BLADE_GLSL,TURN_OF_GLSL} from '../src/v03/look/ground-grass-glsl.js';
import {FLOWER_GLSL} from '../src/v03/look/ground-flower-glsl.js';
import {STONE_FRAGMENT_GLSL,STONE_VERTEX_GLSL} from '../src/v03/look/ground-stones-glsl.js';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {SNOW_GLSL} from '../src/v03/look/ground-snow-glsl.js';
import {TRACE_GLSL} from '../src/v03/look/trace-glsl.js';
import {WATER_GROUND_DECLARE,WATER_GROUND_GLSL,WATER_GROUND_PICTURES} from '../src/v03/look/water-ground.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import {PLAINS_ROUTES,PLAINS_STREAM} from '../src/great-plains-layout-base.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';
import {FOREST_PLACEMENTS,FOREST_ROUTES} from '../src/monster-forest-layout.js';
import {VILLAGE_GROUND_ROUTES} from '../src/village-ground-layout.js';
import {villageToPlains} from '../src/village-plains-boundary.js';
import {siteRows} from '../src/v03/look/ground-site.js';
import {VISTA,vistaField,vistaStands,vistaTerrain} from '../src/v03/look/ground-vista.js';
import {netHeights,readVistaGround} from '../src/v03/village-plains-vista.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';
import {readFileSync} from 'node:fs';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const done=rows=>{let r;do r=rows.next();while(!r.done);return r.value;};   // what the game works out in pieces, at once
const terrain=mapTerrainFactory('great-plains',true)(),site=createSite({id:'great-plains',terrain,placements:plains}),stones=layStones({placements:plains,terrain,site}),table=growTable();

test('the site map: roads, feet, water and meadow lie where the map has them',()=>{
 assert.deepEqual([...siteMaps].sort(),['great-plains','monster-forest','village']);assert.equal(site.way.length,WAY_N*WAY_N*4);assert.equal(site.place.length,PLACE_N*PLACE_N*4);
 let road=0;for(const r of PLAINS_ROUTES)for(const [x,z] of r.samples){if(Math.abs(x)>105||Math.abs(z)>105)continue;const q=askSite(site,x,z);assert.ok(q.edge<-.3*Math.min(1,r.width/3),`the middle of a road at ${x},${z}: ${q.edge}`);assert.ok(q.edge>=-EDGE_IN&&q.edge<=EDGE_OUT);road++;}assert.ok(road>200);
 let trunks=0;for(const p of plains){if(p.kind!=='tree'||Math.abs(p.x)>105||Math.abs(p.z)>105)continue;const [ox,oz]=p.colliderOffset??[0,0],q=askSite(site,p.x,p.z);assert.ok(q.foot<.75*(p.scale??1)+Math.hypot(ox,oz)+.35,p.id);assert.ok(q.crown>.5,p.id+' has its crown overhead');trunks++;}assert.ok(trunks>40);
 for(const [x,z] of PLAINS_STREAM){if(Math.abs(x)>105||Math.abs(z)>105)continue;const q=askSite(site,x,z);assert.ok(q.damp>.5,'damp in the stream');assert.ok(q.grow<.2,'nothing grows in the stream');}
 const open=askSite(site,-14,34);assert.ok(open.foot===FOOT_REACH||open.foot>1);
});
test('village and forest have their site too, and the plains before the gate lie where the village sees them',()=>{
 for(const [id,list,routes] of [['village',village,VILLAGE_GROUND_ROUTES.map(r=>({width:r.width,at:r.points[1]}))],['monster-forest',FOREST_PLACEMENTS,FOREST_ROUTES.map(r=>({width:r.width,at:r.samples[r.samples.length>>1]}))]]){
  const ground=mapTerrainFactory(id,true)(),one=createSite({id,terrain:ground,placements:list}),rocks=layStones({placements:list,terrain:ground,site:one,kin:id==='village'?0:.5});let sum=0;for(const {at:[x,z]} of routes)if(Math.abs(x)<78&&Math.abs(z)<78){assert.ok(askSite(one,x,z).edge<.1,`${id}: a way at ${x},${z}`);sum++;}assert.ok(sum>=3);
  for(const v of rocks.rows)assert.ok(Number.isFinite(v));assert.equal(rocks.own,list.filter(p=>OLD_ROCKS[p.asset]&&!p.hidden).length);assert.ok(rocks.count<4000,id+' '+rocks.count);const t=tileTable(one,ground);assert.ok(t.grow.some(v=>v>100));
  let feet=0;for(const p of list)if(p.kind==='tree'&&Math.hypot(p.x,p.z)<70){feet++;assert.ok(askSite(one,p.x,p.z).foot<1.1*(p.scale??1),p.id);}assert.ok(feet>10);
 }
 // beyond the gate: the plains' own roads and slopes, in the village's metres; grass begins where the village's ends, trees and stones out there have their feet
 const file=readFileSync(new URL('../src/v03/art/village-plains-vista-ground.bin',import.meta.url)),net=netHeights(readVistaGround(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))),ground=done(vistaTerrain((x,z)=>net[Math.round(z-79)*129+Math.round(x+64)])),stands=vistaStands(settlementPlacements('village',[...village,...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]));assert.ok(stands.length>40);
 const one=createSite({id:'village-vista',terrain:ground,placements:stands,field:vistaField()}),out={},there={};assert.equal(one.place.length,512*512*4);let ways=0,off=0;
 for(let x=-50;x<=50;x+=2)for(let z=84;z<=140;z+=2){const q=villageToPlains({x,z});askSite(one,x-VISTA.x,z-VISTA.z,out);askSite(site,q.x,q.z,there);if(there.edge<-.6)ways++;off=Math.max(off,there.edge<2.5&&there.edge>-1.5?Math.abs(out.edge-there.edge):0);assert.ok(Math.abs(ground.heightAt(x-VISTA.x,z-VISTA.z)-net[Math.round(z-79)*129+Math.round(x+64)])<.6);}assert.ok(ways>20,'the road goes on: '+ways);assert.ok(off<.7,'in the same place: '+off.toFixed(2));
 assert.ok(askSite(one,20-VISTA.x,72-VISTA.z,out).grow<.02,'the village has a meadow of its own');const t=tileTable(one,ground);let grass=0;for(let i=0;i<t.grow.length;i++){const z=(Math.floor(i/t.n)+.5)*2-one.half+VISTA.z;if(z<VISTA.begins-1)assert.ok(t.grow[i]<16);else if(t.grow[i]>100)grass++;}assert.ok(grass>900,'a meadow: '+grass);
});
test('a square of the meadow: broad blades that close over the ground, every beginning of the list a whole meadow',()=>{
 const n=RICH.touch.count,tile=growTile(n),d=tile.data,x=i=>d[i*4],z=i=>d[i*4+1],high=i=>d[(n+i)*4+2],stem=i=>d[(n+i)*4+3],half=i=>d[(n*2+i)*4],kind=i=>d[(n*2+i)*4+2],rank=i=>d[(n*2+i)*4+3];
 assert.equal(d.length,n*4*ROWS_OF);for(const v of d)assert.ok(Number.isFinite(v));let last=0,leaf=0;const kinds=[0,0,0,0];
 for(let i=0;i<n;i++){
  assert.ok(rank(i)>last);last=rank(i);kinds[kind(i)]++;assert.ok(Math.abs(x(i))<=TILE_SIZE/2&&Math.abs(z(i))<=TILE_SIZE/2);assert.ok(high(i)<=.70,'no blade higher than a knee');leaf+=half(i)*2*high(i)*.66;
  // the author on his phone: "잔디가 너무 얇음"
  if(kind(i)!==SEED)assert.ok(half(i)*2>=.0199&&half(i)*2<=.0355,'a blade is two to three and a half centimetres broad: '+half(i)*2);if(kind(i)===CLOVER)assert.ok(high(i)<.12);
 }
 assert.ok(leaf/TILE_SIZE**2>.7,'leaf over a square metre: '+(leaf/4).toFixed(2));assert.ok(kinds[TURF]>n*.35&&kinds[TUFT]>n*.25&&kinds[CLOVER]>n*.03&&kinds[SEED]>4&&kinds[SEED]<n*.04,'turf, tufts, a few stalks, clover: '+kinds);
 for(const share of [.15,.35,1]){const m=Math.round(n*share),cells=new Array(16).fill(0);for(let i=0;i<m;i++)cells[Math.min(3,Math.floor((x(i)+1)*2))*4+Math.min(3,Math.floor((z(i)+1)*2))]++;assert.ok(Math.max(...cells)<m/16*1.8&&Math.min(...cells)>m/16*.4,'evenly over the square at '+share+': '+cells);}
 // the author: "저 멀리 잔디가 없다가 달려가면서 실시간으로 잔디가 자라남": every blade comes out of one that has long stood there, close by, of the same tussock, about as high; only the first few and the stalks have none
 let far=0,own=0,tall=0,none=0;for(let i=0;i<n;i++){const o=stem(i);if(o<0){none++;assert.ok(i<20||kind(i)===SEED,'blade '+i+' comes out of nothing');continue;}assert.ok(rank(o)*PART<rank(i),'its stem has come to its own place before');assert.notEqual(kind(o),SEED);const way=Math.hypot(x(o)-x(i),z(o)-z(i));if(i>200){far=Math.max(far,way);tall=Math.max(tall,high(i)-high(o));}if(kind(o)===kind(i))own++;}
 assert.ok(none<40&&own>n*.85,`${none} ${own}`);assert.ok(far<.5,'never farther than half a metre: '+far.toFixed(2));assert.ok(tall<.16,'none shoots up: '+tall.toFixed(2));
 // seen from afar the first ones are as high as the whole
 const mean=m=>{let sum=0;for(let i=0;i<m;i++)sum+=high(i);return sum/m;};assert.ok(mean(40)>mean(n)*1.1);
 // the law of the distance: all near by, fewer and fewer beyond, without a step
 let was=Infinity;for(let m=1;m<120;m+=.5){const v=manyAt(m,7.5,28);assert.ok(v<was&&v>was*.4||was===Infinity);was=v;}assert.ok(manyAt(7.4,7.5,28)>1&&manyAt(7.6,7.5,28)<1);assert.ok(Math.abs(manyAt(27.999,7.5,28)-manyAt(28.001,7.5,28))<1e-4);
 for(const [c,r] of [[0,0],[3,7],[111,56],[55,111]]){const m=1n<<32n;let h=(BigInt(c)*374761393n%m)^(BigInt(r)*668265263n%m);h=((h^(h>>13n))*1274126177n)%m;assert.equal(turnOf(c,r),Number((h>>16n)&7n),'the shader turns a square as the processor does');}
});
// (which blades of a square are sent, and that none is missing that stands: v04-look-tufts.test.js)
test('the meadow stands to the end of what one sees, and how much of it is sent',()=>{
 const t=tileTable(site,terrain);assert.equal(t.n,112);let empty=0;for(const v of t.grow)if(v<16)empty++;assert.ok(empty>150&&empty<t.n*t.n*.3,'squares of road, rock and water are never asked: '+empty);
 for(const [name,rich,shape,scale,most,middle] of [['a phone lying',RICH.touch,2.17,.62,106000,83000],['a phone upright',RICH.touch,.49,1,88000,74000],['desk',RICH.desk,1.78,1,318000,282000]]){
  const law={count:rich.count,full:rich.full*scale,even:rich.even*(.4+.6*scale),end:rich.end,knees:rich.knees.map(v=>v*scale),blocks:rich.blocks.map(v=>v*scale),near:rich.blocks[0]*scale,around:blocksAround(rich.end)},picker=createPicker({table:t,tile:growTile(rich.count),site,noise:null,rooms:rich.room}),all=[];
  for(let i=0;i<60;i++){
   // the camera of the game: 5 m behind and over the shoulder
   const x=(i*37)%170-85,z=(i*53)%170-85,yaw=i*1.7,pitch=.12+(i%5)*.07,f=[Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],eye=new Vector3(x,terrain.heightAt(x,z)+1.3+5*Math.sin(pitch),z),m=Matrix.LookAtRH(eye,eye.add(new Vector3(...f)),Vector3.Up()).multiply(Matrix.PerspectiveFovRH(.8,shape,.1,900,false)).m;
   picker.pick(m,eye,law);all.push(picker.lists.reduce((s,l,q)=>s+l.n*[20,12,4][q],0));const laid=new Set();
   for(const l of picker.lists){assert.ok(l.n<l.room,name+': no room left');for(let k=0;k<l.n;k++){const w=l.numbers[l.at+k];assert.notEqual(w,NOTHING);const id=(w>>>8&255)*t.n+(w&255);if(w&BY_TUSSOCK)laid.add(id);else for(const q of [0,1,t.n,t.n+1])laid.add(id+q);}}
   // none is missing: whatever can grow something and has its middle in the picture
   if(i<12)for(let id=0;id<t.grow.length;id++){if(t.grow[id]<16)continue;const X=(id%t.n+.5)*2-site.half,Z=(Math.floor(id/t.n)+.5)*2-site.half,Y=t.high[id],w=X*m[3]+Y*m[7]+Z*m[11]+m[15];if(w<.5||Math.hypot(X-eye.x,Z-eye.z)>rich.end||Math.abs(X*m[0]+Y*m[4]+Z*m[8]+m[12])>w||Math.abs(X*m[1]+Y*m[5]+Z*m[9]+m[13])>w)continue;assert.ok(laid.has(id),`${name}: no grass ${Math.hypot(X-eye.x,Z-eye.z).toFixed(0)} m away`);}
  }
  // a told scene looks straight down from high above: every square under it has room
  for(const up of [6,16,28,40])for(const [x,z] of [[0,0],[-55,37],[60,-40]]){const eye=new Vector3(x,terrain.heightAt(x,z)+up,z),m=Matrix.LookAtRH(eye,eye.add(new Vector3(.02,-1,.01)),Vector3.Up()).multiply(Matrix.PerspectiveFovRH(.8,shape,.1,900,false)).m;picker.pick(m,eye,law);for(const l of picker.lists)assert.ok(l.n<l.room,`${name}, ${up} m straight down: no room left`);}
  all.sort((a,b)=>a-b);console.log(`  ${name}: ${Math.round(all[30])} triangles of grass in the middle, up to ${Math.round(all[59])}`);assert.ok(all[59]<most,`${name}: up to ${Math.round(all[59])} triangles`);assert.ok(all[30]<middle,`${name}: ${Math.round(all[30])} triangles in the middle`);assert.ok(all[59]>14000);
 }
});
test('flowers: families of four kinds, beds only where the shader puts some, none in autumn that do not bloom then',()=>{
 const bed=growBed();assert.equal(bed.data.length%FLOWER_NUMBERS,0);const corners=bed.data.length/FLOWER_NUMBERS;for(const list of [bed.indices,bed.far,bed.dots])assert.ok(Math.max(...list)<corners);assert.ok(bed.farTriangles<=STEMS*7);assert.equal(bed.dots.length,STEMS*3,'far away a dot for every plant');
 const noise=new Uint8Array(256*256*4).map((_,i)=>i%4===1?((i>>2)%256<40?250:60):128),go=()=>{const s=bedSteps({noise,n:256,site});let r;do r=s.next();while(!r.done);return r.value;};
 const beds=go();assert.equal(beds.wide,site.half*2/BED);assert.ok(beds.table.some(v=>v>0)&&beds.table.some(v=>v===0));assert.equal(SEASONS.autumn[1],0,'no buttercups in autumn');for(const row of Object.values(SEASONS))assert.equal(row.length,4);assert.ok(PATCH>.5);
});
// ---- rocks
const topOf=(form,x,z)=>{const l=table.levels[0],o0=(l.first+form*l.corners)*8;let best=-Infinity;for(let t=0;t<l.triangles[form];t++){const o=o0+t*24,d=table.data,ax=d[o],az=d[o+2],bx=d[o+8],bz=d[o+10],cx=d[o+16],cz=d[o+18],k=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(k)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/k,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/k,w=1-u-v;if(u<-1e-6||v<-1e-6||w<-1e-6)continue;best=Math.max(best,u*d[o+1]+v*d[o+9]+w*d[o+17]);}return best;};
// tops of the game's own two rocks over nine by nine places (-.42 .. .42 of their width), as a share of their height; null: no rock there
const N_=null,OLD_TOP=[
 [[N_,N_,.392,.507,.509,.345,.169,N_,N_],[N_,.437,.597,.689,.72,.629,.57,.382,.228],[.393,.627,.756,.849,.82,.8,.742,.562,.306],[.549,.685,.824,.883,.895,.866,.85,.728,.484],[.63,.798,.909,.939,.958,.935,.907,.8,.527],[.55,.833,.929,.965,.964,.968,.934,.871,.5],[.313,.772,.939,.991,.965,.952,.918,.796,.389],[N_,.601,.79,.918,.878,.898,.853,.583,N_],[N_,N_,.333,.541,.503,.402,.198,N_,N_]],
 [[N_,N_,.059,N_,.1,.208,.124,N_,N_],[N_,.305,.45,.364,.331,.428,.355,.169,.007],[.108,.519,.776,.649,.396,.545,.485,.299,.125],[.178,.61,.935,.868,.495,.567,.537,.362,.129],[.169,.646,.982,.918,.523,.538,.556,.323,.114],[.212,.597,.776,.8,.395,.494,.487,.238,.12],[.167,.387,.554,.456,.313,.254,.229,.19,.116],[.133,.243,.363,.382,.24,.225,.208,.165,N_],[N_,.139,.196,.158,.1,.065,.085,.066,N_]]];
test('forms of rock are whole, look outward, and stay within their box',()=>{
 assert.equal(table.levels.length,3);for(const v of table.data)assert.ok(Number.isFinite(v));const most=[850,240,90];
 table.levels.forEach((l,level)=>{assert.equal(l.triangles.length,FORMS.length);l.triangles.forEach((n,f)=>{
  assert.ok(n>=12&&n<=most[level],`${FORMS[f]} at ${level}: ${n} triangles`);let high=-9,wide=0;
  for(let t=0;t<n;t++){const o=(l.first+f*l.corners)*8+t*24,d=table.data,p=k=>[d[o+k*8],d[o+k*8+1],d[o+k*8+2]],[a,b,c]=[p(0),p(1),p(2)],u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]),m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   assert.ok(m[0]*(d[o+4]+d[o+12]+d[o+20])+m[1]*(d[o+5]+d[o+13]+d[o+21])+m[2]*(d[o+6]+d[o+14]+d[o+22])>=-1e-9);for(const q of [a,b,c]){high=Math.max(high,q[1]);wide=Math.max(wide,Math.hypot(q[0],q[2]));}}
  assert.ok(high>.35&&high<1.35,`${FORMS[f]} is ${high} high`);assert.ok(wide<1.05,`${FORMS[f]} is ${wide} wide`);});});
});
test('who stands on a rock stands on the new one too',()=>{
 for(const [list,old,size,half,most] of [[OLD_BOULDERS,OLD_TOP[0],OLD_ROCKS['rock-01-mossy-boulder'],.056,.20],[OLD_CRAGS,OLD_TOP[1],OLD_ROCKS['rock-02-jagged-outcrop'],.20,.60]])for(const form of list){
  const off=[];for(let r=1;r<8;r++)for(let c=1;c<8;c++){const h=old[r][c],n=topOf(form,-.42+c*.105,-.42+r*.105);if(h===null||h<.55*(list===OLD_CRAGS?.8:1)||n===-Infinity)continue;off.push(Math.abs(n-h)*size[1]);}
  off.sort((a,b)=>a-b);assert.ok(off.length>9,String(off.length));assert.ok(off[off.length>>1]<half,`form ${form}: half of it within ${off[off.length>>1].toFixed(3)} m at full size`);assert.ok(off[Math.floor(off.length*.9)]<most,`form ${form}: nine tenths within ${off[Math.floor(off.length*.9)].toFixed(3)} m`);}
});
test('every rock of the map has its stone, small ones lie beside the way and in nobody\'s path',()=>{
 const own=plains.filter(p=>OLD_ROCKS[p.asset]&&!p.hidden);assert.equal(stones.own,own.length);assert.equal(stones.ids.length,own.length);
 own.forEach((p,i)=>{const o=i*STONE_NUMBERS,r=stones.rows,size=OLD_ROCKS[p.asset],k=p.scale??1;assert.equal(stones.ids[i],p.id);assert.ok(Math.abs(r[o]-p.x)<1e-4&&Math.abs(r[o+2]-p.z)<1e-4);assert.ok(Math.abs(r[o+5]-size[1]*k)<1e-3);assert.ok(Math.abs(r[o+1]-rockFoot(p,terrain,size))<1e-4);
  if(p.asset==='rock-01-mossy-boulder'&&size[1]*k<1.8&&!p.background&&!p.decorative&&Math.abs(p.x)<112&&Math.abs(p.z)<112)assert.ok(OLD_BOULDERS.includes(r[o+7]),p.id+' is one to stand on');});
 for(let i=stones.own;i<stones.count;i++){const o=i*STONE_NUMBERS,r=stones.rows,q=askSite(site,r[o],r[o+2]);assert.ok(r[o+5]*.7<.5,'higher than a shin is a rock');assert.ok(q.edge>-1.2||r[o+5]<.16,'in the middle of the road');assert.ok(q.damp<.62&&q.grow>.2);}
 assert.ok(stones.count-stones.own>300&&stones.count<3000,String(stones.count));
 const copy={...site,place:site.place.slice()},i=stones.own+5,o=i*STONE_NUMBERS;stampStones(copy,stones);assert.ok(askSite(copy,stones.rows[o],stones.rows[o+2]).foot<=askSite(site,stones.rows[o],stones.rows[o+2]).foot);
});
test('which stones are drawn, and how fine',()=>{
 const out=stoneLists([14,56,300,4]),fine=[.20,.035],k=Math.tan(.4),wide=k*2.1,look=(x,z,yaw)=>{pickStones(stones,table.levels,out,x,terrain.heightAt(x,z)+1.7,z,Math.sin(yaw),0,Math.cos(yaw),-Math.cos(yaw),0,Math.sin(yaw),0,1,0,k,wide,fine);return [...out.count];};
 let most=[0,0,0,0];for(let i=0;i<40;i++){const n=look((i*37)%160-80,(i*53)%160-80,i);n.forEach((v,q)=>{assert.ok(v<=out.room[q]);most[q]=Math.max(most[q],v);});
  for(let q=0;q<3;q++)for(let s=0;s<n[q];s++){const first=out.size[q][s*4+3],l=table.levels[q];assert.ok(first>=l.first&&first<l.first+l.corners*FORMS.length&&(first-l.first)%l.corners===0);const ahead=(out.stone[q][s*4]-((i*37)%160-80))*Math.sin(i)+(out.stone[q][s*4+2]-((i*53)%160-80))*Math.cos(i);assert.ok(ahead>-Math.max(out.size[q][s*4],out.size[q][s*4+1],out.size[q][s*4+2]));}}
 assert.ok(most[2]>10);const at=10,seen=stones.rows[2*STONE_NUMBERS+at],p=[stones.rows[2*STONE_NUMBERS],stones.rows[2*STONE_NUMBERS+2]];const before=look(p[0]-9,p[1],Math.PI/2).reduce((a,b)=>a+b);stones.rows[2*STONE_NUMBERS+at]=0;assert.ok(look(p[0]-9,p[1],Math.PI/2).reduce((a,b)=>a+b)<before,'one that is gone is not drawn');stones.rows[2*STONE_NUMBERS+at]=.25;const veil=look(p[0]-9,p[1],Math.PI/2);assert.equal(veil[3],1,'one that gives way is a glaze of its own');assert.equal(out.kind[3][2],.25);stones.rows[2*STONE_NUMBERS+at]=seen;
 // between two levels both are drawn, each in the pixels the other leaves out
 let both=0;for(let d=4;d<60;d+=.5){look(p[0]-d,p[1],Math.PI/2);for(const q of [1,2])for(let s=0;s<out.count[q];s++)if(out.kind[q][s*4+2]<0){both++;let other=0;for(let k=0;k<out.count[q-1];k++)if(out.stone[q-1][k*4]===out.stone[q][s*4]&&out.stone[q-1][k*4+2]===out.stone[q][s*4+2])other=out.kind[q-1][k*4+2];assert.ok(Math.abs(other+out.kind[q][s*4+2])<1e-6,'the two shares make one stone');}}assert.ok(both>5);
});
test('grass bends down where a blow is told and where loot lies, and gets up again',()=>{
 const box=(x,z,r)=>({boundingSphere:{centerWorld:{x,y:0,z},radiusWorld:r}}),mesh=(name,x)=>({name,isVisible:true,isEnabled:()=>true,isDisposed:()=>false,getBoundingInfo:()=>box(x,0,.5)}),scene={meshes:[mesh('gold-drop7-0',3),mesh('tree',4),mesh('v03-drop-piece-9',-6)],metadata:{}},map={},clear=createClearings({scene,map,focus:()=>({x:0,y:0,z:0})});
 clear.update(.2);assert.equal(clear.count,2);assert.ok(Math.abs(clear.numbers[0]-3)<1e-6,'the nearest comes first');for(let i=0;i<10;i++){scene.metadata.lookClear(1,1,2.5,.25);clear.update(.05);}assert.equal(clear.count,3);assert.equal(clear.numbers[2],2.5);assert.ok(clear.numbers[3]>.99,'down');
 scene.meshes.length=0;for(let i=0;i<5;i++)clear.update(.1);assert.ok(clear.count>0&&clear.numbers[3]<1,'it gets up slowly');for(let i=0;i<12;i++)clear.update(.1);assert.equal(clear.count,0);
 for(let i=0;i<40;i++)map.lookClear(i*2,0,1,1);clear.update(.01);assert.equal(clear.count,CLEARINGS);for(let i=1;i<CLEARINGS;i++)assert.ok(clear.numbers[i*4]>=clear.numbers[i*4-4]);
 assert.ok(LOW_FOR.test('item-drop-shadow-3')&&LOW_FOR.test('v03-poison-pool-1'));assert.ok(!LOW_FOR.test('gold-coin-template')&&!LOW_FOR.test('v03-drop-card-source-x')&&!LOW_FOR.test('look-meadow-0'));clear.dispose();assert.equal(map.lookClear,undefined);assert.equal(scene.metadata.lookClear,undefined);
});
test('colours: every season has its whole row, autumn is drier than summer',()=>{
 for(const s of ['spring','summer','autumn','winter']){const r=groundRamp(s);assert.equal(r.length,RAMP_COUNT*4);for(const v of r)assert.ok(v>0&&v<=1);for(const [from,count] of Object.values(ROWS))assert.ok(from+count<=RAMP_COUNT);}
 const a=groundRamp('autumn'),b=groundRamp('summer');assert.ok(a[4]/a[5]>b[4]/b[5]);
});
test('what is trodden: bare on the way, grass beside it, soft between, and nothing beyond the map',()=>{
 const terrain=mapTerrainFactory('great-plains',true)(),site=createSite({id:'great-plains',terrain,placements:plains}),q={};let on=0,off=0,between=0,road=0,lawn=0;
 for(let x=-100;x<100;x+=3.1)for(let z=-100;z<100;z+=3.7){askSite(site,x,z,q);const t=trodden(site,x,z);assert.ok(t>=0&&t<=1);if(q.edge<-.3){road++;if(t>.99)on++;}else if(q.edge>.3&&q.grow>.4){lawn++;if(t<.01)off++;}else if(t>.02&&t<.98)between++;}
 assert.ok(road>60&&on===road,'every way is bare');assert.ok(lawn>800&&off===lawn,'grass is grass');assert.ok(between>5);assert.equal(trodden(site,500,0),0);
});
// ---- winter
test('snow: a dusting, a cover, deep snow, and nothing at all of it while none lies',()=>{
 // the two words everybody else builds on (roofs, limbs, hats) keep their form
 assert.ok(SNOW_GLSL.includes('vec2 lkSnowOn(vec3 p,vec3 n,float open,float fray)')&&SNOW_GLSL.includes('vec3 lkSnowLit(vec3 p,vec3 n,vec2 snow,float sun,float open)')&&!SNOW_GLSL.includes('//'),'the shared words');
 const [,k,low,power]=SNOW_GLSL.match(/return ([\d.]+)\*pow\(max\(lkSnow\.x,([\d.]+)\),([\d.]+)\)/),much=x=>+k*Math.max(x,+low)**+power;
 assert.ok(Math.abs(much(.15)-.5)<.03,'a dusting: half of what is level');assert.ok(much(.5)>1&&much(.5)<1.12,'six centimetres: only what stands out looks out');assert.ok(much(1)>1.55);
 // without snow the ground asks one comparison and paints as before
 assert.match(GROUND_BODY,/float lay=-9\.,[^;]*;\s*if\(lkSnow\.x>0\.\)\{/);assert.match(GROUND_BODY,/if\(on>-\.32\)\{/);assert.match(BLADE_GLSL,/if\(lkSnow\.x>0\.\)\{float lay=/);assert.match(STONE_FRAGMENT_GLSL,/if\(lkSnow\.x>0\.&&up>\.30\)\{vec2 snow=/);
 // what lies deep under it is not painted, so that a white land costs no more than a green one
 assert.equal((GROUND_BODY.match(/if\(open_&&/g)??[]).length,4);
 assert.ok(BLADE_GLSL.includes(`grow*=1.-${String(ROTTEN).replace('0.','.')}*cold`),'what the shader leaves out in winter is not sent either');
 assert.deepEqual([...SEASONS.winter],[0,0,0,0]);const w=groundRamp('winter'),s=groundRamp('summer');for(let i=0;i<4;i++)assert.ok(w[i*4]/w[i*4+1]>s[i*4]/s[i*4+1]+.05,'winter grass is straw, not green');
});
// ---- the words of the shaders
test('the shaders know every word they use',()=>{
 const bare=t=>t.replace(/\/\/[^\n]*/g,''),base=LOOK_LIGHT_GLSL+SNOW_GLSL,texts={
  ground:LOOK_LIGHT_GLSL+TRACE_GLSL+WATER_GROUND_DECLARE+WATER_GROUND_PICTURES+WATER_GROUND_GLSL+GROUND_DEFINITIONS+GROUND_BODY,
  meadow:'uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgKnees;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgWorm;uniform int lgCount;uniform int lgClearings;uniform vec4 lgClear[8];uniform vec4 lgRamp[1];uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;uniform sampler2D lgTile;uniform highp usampler2D lgList;'+base+TRACE_GLSL+SITE_GLSL+BLADE_GLSL+TURN_OF_GLSL+LIST_GLSL,
  flowers:'uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgPatch;uniform float lgSeason[4];uniform float lgGlow;uniform float lgFar_;uniform int lgClearings;uniform vec4 lgClear[8];uniform vec4 lgRamp[1];uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;'+base+SITE_GLSL+BLADE_GLSL.slice(0,BLADE_GLSL.indexOf('float lgMany'))+FLOWER_GLSL,
  stones:'uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgWorm;uniform vec4 lgRamp[1];uniform sampler2D lgLayers;uniform sampler2D lgNoise;uniform sampler2D lgHold;uniform sampler2D lgForms;'+base+SITE_GLSL+STAND_GLSL+STONE_VERTEX_GLSL+STONE_FRAGMENT_GLSL};
 for(const [name,raw] of Object.entries(texts)){
  const text=bare(raw);assert.equal((text.match(/\{/g)??[]).length,(text.match(/\}/g)??[]).length,name+': braces');assert.equal((text.match(/\(/g)??[]).length,(text.match(/\)/g)??[]).length,name+': brackets');
  const known=new Set();for(const m of text.matchAll(/\b(?:uniform|const)\s+(?:highp\s+|mediump\s+)?\w+\s+(\w+)/g))known.add(m[1]);for(const m of text.matchAll(/\b(?:float|vec2|vec3|vec4|void|int|bool|mat4|ivec2)\s+(\w+)/g))known.add(m[1]);for(const m of text.matchAll(/\b(?:float|vec2|vec3|vec4|int)\s+[^;(){}]*?;/g))for(const q of m[0].matchAll(/(?:^\w+\s+|,)\s*(lg\w+)/g))known.add(q[1]);for(const m of text.matchAll(/,\s*(lg[A-Z]\w*)\s*=[^=]/g))known.add(m[1]);
  for(const m of text.matchAll(/\b((?:lg|lk|wg|water)[A-Z]\w*)\b/g))assert.ok(known.has(m[1]),`${name}: ${m[1]} is used and nowhere said`);
  // Babylon has a macro of this name; undefined and unfilled places of a template would be words as well
  assert.ok(!/\b(?:float|vec[234])\s+(?:[\w=.,\s]*,\s*)?E\b/.test(text),name+': E is taken');assert.ok(!/undefined|NaN|\[object/.test(text),name);
 }
});
