// A tree that stands half in the picture is sent by halves (src/v03/look/trees-blocks.js, trees-draw.js within()): no block is left out of which a corner can be seen, whatever wind, snow and the lens do before the lists are written again.
// The places of corners are reckoned here as the shaders do it (trees-glsl.js COMMON, leafVertex, woodVertex); how it looks is compared point by point in the lab page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Matrix,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {CARD,PATCH,PATCH_POINTS,POINT} from '../src/v03/look/trees-grow.js';
import {fromHalf,readLibrary} from '../src/v03/look/trees-library.js';
import {LEAF_BLOCK,WOOD_BLOCK} from '../src/v03/look/trees-glsl.js';
import {HANGS,inBlocks,knit} from '../src/v03/look/trees-blocks.js';
import {TreeField,TreeStock} from '../src/v03/look/trees-draw.js';
import {farLayout} from '../src/v03/look/trees-far.js';
import {MORNING} from '../src/v03/look/trees-dress.js';
import {OLD,makeRoom,plant,undergrowth} from '../src/v03/look/trees-place.js';
import {strip} from '../src/v03/look/kept-strip.js';
import {CHERRY,cherryPlaces} from '../src/v03/cherry-layout.js';
import {greatPlainsHeight} from '../src/great-plains-terrain.js';
import {villageHeight} from '../src/village-terrain.js';
import {monsterForestHeight} from '../src/monster-forest-terrain.js';
import {FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';

const library=await readLibrary(fs.readFileSync(new URL('../src/v03/look/files/trees.bin',import.meta.url)));
const card=(k,i)=>fromHalf(library.cards[k*CARD+i]),STEP=PATCH/PATCH_POINTS,number=(o)=>fromHalf(library.wood[o]);
let seed=3;const some=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;

test('every block has a ball and lies in it; what is left out farther off begins with a block of its own',()=>{
 let leaves=0,wood=0,n=0;
 for(const s of library.shapes){
  const {leaf,twig,wood:own}=s.balls;assert.equal(leaf.length,Math.ceil(s.cn/LEAF_BLOCK)*4);assert.equal(twig.length,Math.ceil((s.wn??0)/LEAF_BLOCK)*4);assert.equal(own.length,s.wood[0][1]/WOOD_BLOCK*4);for(const [,count] of s.wood)assert.equal(count%WOOD_BLOCK,0);
  const lies=(balls,k,p,reach)=>{const o=k*4,d=Math.hypot(p[0]-balls[o]/100,p[1]-balls[o+1]/100,p[2]-balls[o+2]/100)+reach;assert.ok(d<=balls[o+3]/100+.012,`${s.name}: ${d.toFixed(3)} m of ${balls[o+3]/100}`);};
  for(const [first,count,balls,hangs] of [[s.c0,s.cn,leaf,HANGS.leaf],[s.w0,s.wn??0,twig,HANGS.twig]])for(let i=0;i<count;i++)lies(balls,Math.floor(i/LEAF_BLOCK),[card(first+i,0),card(first+i,1),card(first+i,2)],card(first+i,3)*hangs);
  for(let i=0;i<s.wood[0][1];i++)for(let q=0;q<PATCH_POINTS;q+=3){const o=(s.wood[0][0]+i)*PATCH+q*POINT;lies(own,Math.floor(i/WOOD_BLOCK),[number(o),number(o+1),number(o+2)],0);}
  if(s.kind==='oak'){n++;for(let k=3;k<leaf.length;k+=4)leaves+=leaf[k]/100/(leaf.length/4);for(let k=3;k<own.length;k+=4)wood+=own[k]/100/(own.length/4);}
 }
 // (an oak is ten metres high and eleven wide; as it grew a block of its wood was 2.3 m, one of its leaves 3.9 and a metre more for what they hang over)
 assert.ok(wood/n<1.45,'wood of an oak '+(wood/n).toFixed(2));assert.ok(leaves/n<3.7,'leaves of an oak '+(leaves/n).toFixed(2));
});

test('the order: the same things, each in its own part, and the block that is not full stays the last',()=>{
 const n=70,cards=new Float32Array(n*CARD);for(let i=0;i<n;i++){cards[i*CARD]=some()*9;cards[i*CARD+1]=some()*9;cards[i*CARD+2]=some()*9;cards[i*CARD+3]=.3;cards[i*CARD+15]=i;}
 const patches=(from,count)=>{const p=new Float32Array(count*PATCH);for(let i=0;i<count;i++){const x=some()*9,y=some()*9;for(let o=i*PATCH;o<(i+1)*PATCH;o+=POINT){p[o]=x;p[o+1]=y;p[o+9]=from+i;}}return p;};
 const thick=patches(0,12),limbs=patches(100,18),twigs=patches(200,30),all=new Float32Array(60*PATCH);all.set(thick);all.set(limbs,12*PATCH);all.set(twigs,30*PATCH);
 const got=inBlocks({cards,twigs:[],wood:[all,all.subarray(0,30*PATCH),all.subarray(0,12*PATCH)]}),names=[];for(let i=0;i<60;i++)names.push(got.wood[0][i*PATCH+9]);
 assert.deepEqual([...names].sort((a,b)=>a-b),[...Array(12).keys(),...Array.from({length:18},(_,i)=>100+i),...Array.from({length:30},(_,i)=>200+i)]);assert.ok(names.slice(0,12).every(v=>v<100)&&names.slice(12,30).every(v=>v>=100&&v<200)&&names.slice(30).every(v=>v>=200));
 assert.deepEqual(got.wood.map(l=>l.length/PATCH),[60,30,12]);assert.equal(got.balls.wood.length,40);assert.equal(got.balls.leaf.length,12);const seen=new Set();for(let i=0;i<n;i++)seen.add(got.cards[i*CARD+15]);assert.equal(seen.size,n);
 const ids=Int32Array.from({length:14},(_,i)=>i),at=new Float64Array(42);for(let i=0;i<14;i++)at[i*3]=(i*5)%14;knit(ids,0,14,4,at);for(let k=0;k<12;k+=4){const g=[...ids.subarray(k,k+4)].map(i=>at[i*3]);assert.equal(Math.max(...g)-Math.min(...g),3);}
});

// ---- the maps
const maps=[['great-plains',plains,greatPlainsHeight],['village',village,villageHeight],['monster-forest',FOREST_PLACEMENTS,monsterForestHeight]].map(([id,list,heightAt])=>{
 const map={mapId:id,terrain:{heightAt},placements:list,villageRenderRecords:list.map(placement=>({placement}))},places=list.filter(p=>OLD[p.asset]).map(p=>({...p,collider:p.colliderRadius,y:heightAt(p.x,p.z)}));if(id==='great-plains')for(const p of cherryPlaces(list))places.push({...p,asset:'cherry',collider:CHERRY.trunk*p.scale,y:heightAt(p.x,p.z)});
 makeRoom(places,map.villageRenderRecords);places.push(...undergrowth(places,map,{x:.575,y:.811,z:-.107}));return {id,heightAt,rows:plant(places,library,id)};});
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Where the shader puts it: a point of the tree's own room. leaves: 1 a bunch, 2 a spray of winter, 0 wood. air: {gust, clock, way, snow, who} */
function placed(t,x,y,z,leaves,air){
 const len=Math.hypot(x,z),broad=leaves===1?t.wide:t.girth+(t.wide-t.girth)*smooth(.55,2.2,len),c=Math.cos(t.yaw),s=Math.sin(t.yaw),lift=k=>t.lift*Math.max(0,Math.min(1,y/k));
 let X=(x*broad*c+z*broad*s)*t.size,Z=(-x*broad*s+z*broad*c)*t.size,Y=y*t.size+(leaves===1?t.lift:leaves===2?lift(1.4):lift(t.dress===5?.9:1.4));if(t.dress===5&&(leaves||y>.9))Y-=.024*air.snow*(x*x+z*z)*t.size;
 const up=Math.max(Y,0),run=(t.x*air.way[0]+t.z*air.way[1])*.10-air.clock*.9,gust=.30+.70*air.gust+.35*Math.sin(run)*Math.sin(run*.37+1.3),k=.0019*up*Math.sqrt(up),swing=Math.sin(air.clock*1.05+t.phase)+.45*Math.sin(air.clock*1.93+t.phase*2.7),side=.28*Math.sin(air.clock*.83+t.phase*1.9);
 X+=(air.way[0]*(gust*1.5+.42*swing)-air.way[1]*side)*k;Z+=(air.way[1]*(gust*1.5+.42*swing)+air.way[0]*side)*k;
 if(leaves){const own=1.5*.020*t.size*(.35+air.gust)*(.4+len*.12);X+=air.way[0]*own;Y-=.35*own;Z+=air.way[1]*own;const dx=t.x+X-air.who.x,dz=t.z+Z-air.who.z,l=Math.hypot(dx,dz),q=(1-smooth(.62*.35,.62,l))*smooth(.02,.5,Y)*(1-smooth(1.5,2.4,Y))*(Math.abs(t.y+Y-air.who.y-.6)<=2.4?1:0)*.62*.72/Math.max(l,.05);X+=dx*q;Z+=dz*q;}
 else Y+=air.snow*.05;return [t.x+X,t.y+Y,t.z+Z];
}
const key=(A,o)=>A[o]+' '+A[o+1]+' '+A[o+2]+' '+A[o+7]+' '+(A[o+11]>15.5&&A[o+11]<40?1:0);
// A field of trees on an engine that draws nothing; the lens is set by hand.
function yard(){
 const engine=new NullEngine();engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const size=[1755,810];engine.getRenderHeight=()=>size[1];engine.getRenderWidth=()=>size[0];engine.getAspectRatio=()=>size[0]/size[1];
 const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,2,8),scene);camera.fov=.8;camera.minZ=.1;camera.maxZ=900;const light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0)},glsl:'',names:[],samplers:[],wear:m=>m};
 const field=(map,season)=>{const cells={data:new Uint8Array(256*256*4),layers:1},layout=farLayout(library.shapes),far={shade:new Uint8Array(layout.width*layout.height*2),way:new Uint8Array(layout.width*layout.height/2),width:layout.width,height:layout.height},f=new TreeField({scene,light,library,cells,far,season:()=>season,bloom:()=>false});
  scene.onBeforeCameraRenderObservable.remove(f.observer);f.setTrees(map.rows.map(r=>({...r})));f.shown=true;f.update(null,.016);assert.equal(f.blocks,true);return f;};
 const see=()=>{camera.computeWorldMatrix(true);scene.setTransformMatrix(camera.getViewMatrix(true),camera.getProjectionMatrix(true));return scene.getTransformMatrix().m;};
 // before a tree now and then, else anywhere; from close by and from farther off; upright and lying
 const stand=(map,i)=>{
  size[0]=i%3?1755:810;size[1]=i%3?810:1463;const half=map.id==='great-plains'?120:60,t0=map.rows[Math.floor(some()*map.rows.length)],x=i%2?t0.x+(some()-.5)*7:(some()-.5)*2*half,z=i%2?t0.z+(some()-.5)*7:(some()-.5)*2*half,a=some()*Math.PI*2,r=i%4===3?2.2:6,y=map.heightAt(x,z)+1.5,b=1.05+some()*.55;
  camera.position.set(x+Math.cos(a)*Math.sin(b)*r,y+Math.cos(b)*r,z+Math.sin(a)*Math.sin(b)*r);camera.setTarget(new Vector3(x,y,z));see();return {x,y,z};};
 return {engine,scene,camera,size,field,see,stand,end(){scene.dispose();engine.dispose();}};
}
const some3=()=>new Vector3(some()-.5,some()-.5,some()-.5).normalize();
// What the wind does, and the sides of the picture (their inside positive, metres); left, right: of its width only this share.
const weather=(at,season)=>{const w=some()*6.283;return {gust:some(),clock:some()*900,way:[Math.cos(w),Math.sin(w)],snow:season==='winter'?1:0,who:{x:at.x,y:at.y-1.5,z:at.z}};};
const sides=(m,left=0,right=1)=>{const P=[];for(let k=0;k<6;k++){const c=k>>1,s=k&1?-1:1,w=k===0?1-2*left:k===1?2*right-1:1,A=w*m[3]+s*m[c],B=w*m[7]+s*m[4+c],C=w*m[11]+s*m[8+c],l=Math.hypot(A,B,C);P.push([A/l,B/l,C/l,(w*m[15]+s*m[12+c])/l]);}return P;};
/** May a corner of this row of a list be seen? A: its sixteen numbers. (A patch is a small piece of bark: beyond when all its points are beyond the same side.) */
function shows(A,leaf,t,air,P){
 const first=Math.round(A[7]),beyond=(p,reach)=>P.some(q=>q[0]*p[0]+q[1]*p[1]+q[2]*p[2]+q[3]<-reach);
 if(leaf){const sprays=A[11]>15.5;for(let q=first;q<first+Math.min(LEAF_BLOCK,A[8]);q++)if(!beyond(placed(t,card(q,0),card(q,1),card(q,2),sprays?2:1,air),card(q,3)*t.size*(sprays?2.3:1.8)))return true;return false;}
 for(let q=first;q<first+WOOD_BLOCK;q++){const points=[];for(let j=0;j<PATCH_POINTS;j++){const o=q*PATCH+j*POINT;points.push(placed(t,number(o),number(o+1),number(o+2),0,air));}if(!P.some(s=>points.every(p=>s[0]*p[0]+s[1]*p[1]+s[2]*p[2]+s[3]<0)))return true;}
 return false;
}
const treeOf=(map,A)=>{const t=map.rows.find(q=>Math.fround(q.x)===A[0]&&Math.fround(q.z)===A[2]&&Math.fround(q.y)===A[1]);assert.ok(t);return t;};
const listsOf=field=>[[field.leaf,1],[field.fine,0],[field.wood,0],[field.slim,0]];
test('on three maps, summer and winter: of what is left out nothing can be seen, before the lists are written again',()=>{
 const Y=yard(),{camera}=Y;
 try{
  for(const map of maps)for(const season of ['summer','winter']){
   const field=Y.field(map,season);let left=0,sent=0,near=0,nearAll=0;
   for(let i=0;i<18;i++){
    const at=Y.stand(map,i),eye=camera.position.clone(),lists=blocks=>{field.blocks=blocks;field.dirty=true;field.choose(camera);const out=new Map();for(const [list,kind] of listsOf(field))for(let k=0;k<list.n;k++)out.set(key(list.data,k*16)+(kind?'l':'w'),list.data.slice(k*16,k*16+16));return out;};
    field.update(null,1);lists(true);field.update(null,1);const whole=lists(false),fine=field.fine.n,some_=lists(true);near+=field.fine.n;nearAll+=fine;sent+=some_.size;for(const k of some_.keys())assert.ok(whole.has(k));
    // Now the lens goes on a little without the lists being written again, and the wind blows as it likes.
    camera.position.addInPlace(some3().scale(.13));camera.setTarget(camera.position.add(new Vector3(at.x,at.y,at.z).subtract(eye).normalize().add(some3().scale(.014))));const P=sides(Y.see()),air=weather(at,season);
    for(const [k,A] of whole){if(some_.has(k))continue;left++;const t=treeOf(map,A);assert.ok(!t.bends&&!t.cut);if(shows(A,k.endsWith('l'),t,air,P))assert.fail(`${map.id}, ${season}, lens ${i}: ${k.endsWith('l')?'a bunch':'wood'} of ${t.kind} can be seen and is not sent`);}
   }
   console.log(`  ${map.id}, ${season}: ${left} blocks left out, ${sent} sent; near wood ${near} of ${nearAll}`);assert.ok(left>60,'left out '+left);assert.ok(near<nearAll*.72,`near wood ${near} of ${nearAll}`);field.dispose();
  }
 }finally{Y.end();}
});

test('one strip of the kept land: only the rows that reach into it are drawn, and none of them is left out; near ones first again when nobody draws strips any more',()=>{
 const Y=yard(),{camera,engine,size}=Y;
 try{
  // what the graphics chip would hear: from which row on, how many
  const heard=[];let row=0;engine._gl={ARRAY_BUFFER:1,FLOAT:2,bindBuffer(){},vertexAttribPointer(at,n,type,norm,stride,offset){if(at===7)row=offset/64;}};const program={getAttributeLocationByName:n=>({world0:7,world1:8,world2:9,world3:10})[n]??-1};engine._currentBoundBuffer={};engine.drawElementsType=(mode,from,count,pieces)=>heard.push([row,pieces]);
  for(const map of maps){
   const field=Y.field(map,'summer'),part={indexStart:0,indexCount:6};let all=0,parts=0;engine._currentEffect=program;
   for(let i=0;i<12;i++){
    const at=Y.stand(map,i),n=i%4?3:2;field.update(null,1);field.dirty=true;field.choose(camera);field.update(null,1);field.dirty=true;field.choose(camera);
    const before=listsOf(field).map(([l])=>Array.from({length:l.n},(_,k)=>key(l.data,k*16))),edge=k=>k===n?1:Math.round(size[0]*k/n/4)*4/size[0],air=weather(at,'summer');
    const draw=(list,k)=>{heard.length=0;row=0;strip.from=edge(k);strip.to=edge(k+1);try{list.draw(part,list.n);}finally{strip.from=0;strip.to=1;}assert.equal(row,0,'the rows begin where they began');return heard.slice();};
    if(before.every(l=>!l.length))continue;   // (no tree in sight)
    // the first time the rows do not stand in that order yet: all of them
    if(field.cut!==n){for(const [list] of listsOf(field))if(list.n)assert.deepEqual(draw(list,1),[[0,list.n]]);field.choose(camera);}
    assert.equal(field.cut,n);listsOf(field).forEach(([l],q)=>assert.deepEqual(Array.from({length:l.n},(_,k)=>key(l.data,k*16)).sort(),before[q].slice().sort(),'the same rows'));
    camera.position.addInPlace(some3().scale(.06));Y.see();const m=Y.see();
    for(const [list,leaf] of listsOf(field)){
     if(!list.n)continue;all+=list.n;
     for(let k=0;k<n;k++){const ranges=draw(list,k),drawn=new Uint8Array(list.n);assert.ok(ranges.length<=2);for(const [from,count] of ranges)drawn.fill(1,from,from+count);parts+=ranges.reduce((s,r)=>s+r[1],0);assert.equal(list.sent,ranges.reduce((s,r)=>s+r[1],0));const P=sides(m,edge(k),edge(k+1));
      for(let r=0;r<list.n;r++){if(drawn[r])continue;const A=list.data.subarray(r*16,r*16+16),t=treeOf(map,A);if(shows(A,leaf,t,air,P))assert.fail(`${map.id}, lens ${i}, strip ${k} of ${n}: ${leaf?'a bunch':'wood'} of ${t.kind} can be seen and is not drawn`);}}
     // drawn whole it is one draw as ever
     heard.length=0;list.draw(part,list.n);assert.deepEqual(heard,[[0,list.n]]);
    }
   }
   console.log(`  ${map.id}: all strips together ${(parts/all).toFixed(2)} times the rows of the whole picture`);assert.ok(parts<all*2);
   // The lens goes on: after a while no order but the distance.
   assert.ok(field.cut>0);for(let k=0;k<45;k++)field.choose(camera);assert.equal(field.cut,0);const far=[];for(let k=0;k<field.leaf.n;k++){const o=k*16,d=Math.hypot(field.leaf.data[o]-camera.position.x,field.leaf.data[o+2]-camera.position.z);far.push(d);}let back=0;for(let k=1;k<far.length;k++)if(far[k]<far[k-1]-8)back++;assert.ok(back<=far.length*.03,'near ones first: '+back+' of '+far.length);field.dispose();
  }
 }finally{engine._gl=undefined;Y.end();}
});

test('in a crown near blocks stand before far ones, from every side, and none is written twice or forgotten',()=>{
 const Y=yard(),{camera}=Y;
 try{
  const map=maps[0],field=Y.field(map,'summer'),t=map.rows.find(r=>r.kind==='oak'),s=library.shapes[t.shape],blocks=Math.ceil(s.cn/LEAF_BLOCK),{leaf}=s.balls;let good=0,all=0;
  for(const yaw of [0,1,4])for(let k=0;k<24;k++){
   const one={...t,x:0,y:0,z:0,lift:0,yaw};field.setTrees([one]);const a=k/24*Math.PI*2,d=16;camera.position.set(Math.cos(a)*d,2,Math.sin(a)*d);camera.setTarget(new Vector3(0,5,0));Y.see();field.choose(camera);const {n,data}=field.leaf;assert.equal(n,blocks);
   const seen=new Set(),far=[];for(let i=0;i<n;i++){const q=(Math.round(data[i*16+7])-s.c0)/LEAF_BLOCK,x=leaf[q*4]/100,z=leaf[q*4+2]/100,c=Math.cos(yaw),w=Math.sin(yaw);assert.equal(data[i*16+8],s.cn-q*LEAF_BLOCK);seen.add(q);far.push(Math.hypot((x*c+z*w)*one.wide*one.size-camera.position.x,(z*c-x*w)*one.wide*one.size-camera.position.z));}
   assert.equal(seen.size,blocks);for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(Math.abs(far[i]-far[j])<.5)continue;all++;if(far[i]<far[j])good++;}
  }
  assert.ok(good>all*.97,`${good} of ${all} pairs stand in the right order`);
  // wood is drawn before the leaves that hide it or stand behind it (Babylon draws in the order of making)
  const at=mesh=>Y.scene.meshes.indexOf(mesh);assert.ok(Math.max(at(field.fine.mesh),at(field.wood.mesh),at(field.slim.mesh))<at(field.leaf.mesh));field.dispose();
 }finally{Y.end();}
});

test('a file without balls: every tree is sent whole, as it was',()=>{
 const engine=new NullEngine();engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);const scene=new Scene(engine);
 try{const bare={...library,shapes:library.shapes.map(({balls,...s})=>s)},stock=new TreeStock({scene,library:bare,cells:{data:new Uint8Array(256*256*4),layers:1}});assert.equal(stock.library.balls,null);stock.dispose();}finally{scene.dispose();engine.dispose();}
});
