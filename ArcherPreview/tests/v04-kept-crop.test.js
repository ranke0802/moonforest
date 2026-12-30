// A strip of the kept land gets only what reaches into it (src/v03/look/kept-crop.js): the small village on the stand-in graphics context that writes down everything each draw reads, here instance by instance. In every strip stands
// whoever has a corner in it, once, with the very numbers of the usual picture and in its turn; whoever is left out lies beside it with all corners; and while lens and things rest nothing of them is sent to the chip again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBuilder,TransformNode,VertexData} from '@babylonjs/core';
import {createYard} from './helpers/ledger-village.js';
// The short way of drawing, as the game has it: it asks the strip's lists.
import '../src/draw-lane.js';
import {createKept,KEPT} from '../src/v03/look/kept-land.js';
import {BESIDE,Wedge,boxOf} from '../src/v03/look/kept-crop.js';
import {strip} from '../src/v03/look/kept-strip.js';
import {VillageOutlines} from '../src/village-outlines.js';
import {readFileSync} from 'node:fs';
import {readGreat} from '../src/v03/look/ground-rocks.js';
import {growTable} from '../src/v03/look/ground-stones-grow.js';
import {formBoxes,stoneBeside} from '../src/v03/look/ground-stones-place.js';
import {rowsByStrip,stretchesSeen} from '../src/v03/look/kept-crop.js';
import {roomsOf} from '../src/v03/look/water-bank.js';
import {growBank,planThread} from '../src/v03/look/water-grow.js';
import {RILL} from '../src/v03/look/water-ground.js';
import {RUNS} from '../src/ground-squares.js';

const WIDE=780,yard=await createYard({scenery:7,people:2,each:7,frames:50}),{scene,engine,camera,ledger,draw,instances,sources}=yard;
// The ink of the houses, as the game draws it: over a few of a list, right after it.
const root=new TransformNode('houses',scene),records=instances.map(mesh=>({root,meshes:[mesh],placement:{kind:'house'}})),ink=new VillageOutlines({scene,camera,touchDevice:false,gameplayV03:true},records,{},{minimumCoverage:1e-6,fadeCoverage:0});await ink.prepare();
for(let i=0;i<40;i++){ink.next=0;draw();if(i<20)await new Promise(r=>setTimeout(r,4));}
const kept=createKept({scene,engine,camera,on:false,ground:()=>0,now:()=>0,proof:false,strips:3}),{counts}=kept,DRAWS=/^draw/;
const run=(n=12)=>{for(let i=0;i<n;i++){kept.update(1/60);draw();}},rest=()=>{kept.on=true;let quiet=0;for(let i=0;i<120&&quiet<KEPT.still+6;i++){const was=counts.piece;kept.update(1/60);draw();quiet=kept.resting&&counts.piece===was?quiet+1:0;}assert.equal(kept.resting,true);};
const record=()=>{ledger.apart=true;try{return ledger.record(draw).filter(e=>DRAWS.test(e.kind));}finally{ledger.apart=false;}};
// One line for every instance of a draw: everything it reads, without how many others are drawn with it, and in which window.
const lines=e=>{const {rows,target,viewport,scissor,...o}=e,own=JSON.stringify(rows??null);void target;void viewport;void scissor;if(!rows)return [{line:JSON.stringify(o),row:null}];o.args=o.args.split(',').slice(0,4).join();for(const k in rows[0])delete o['attribute'+k];void own;return rows.map(row=>({line:JSON.stringify(o)+JSON.stringify(row),row:Object.values(row)}));};
const isCopy=l=>/landColour/.test(l.line),bony=l=>/boneSampler|mBones/.test(l.line);
/** The usual picture's lines of the land, in their turn; and the lines of each strip. */
function both(){
 // (whose ink is drawn is chosen anew seven times a second: here once, before both)
 kept.on=false;ink.next=0;draw();ink.next=Infinity;const plain=record(),main=plain.at(-1).target,others=new Set(plain.map(e=>e.target)),usual=plain.filter(e=>e.target===main).flatMap(lines);rest();
 const strips=[0,1,2].map(()=>{kept.update(1/60);const got=record(),own=got.filter(e=>!others.has(e.target));return {x:Math.abs(own[0].viewport.split(',')[0]),lines:own.flatMap(lines),events:own,back:got.filter(e=>e.target===main).flatMap(lines)};}).sort((a,b)=>a.x-b.x);
 const inStrips=new Set(strips.flatMap(s=>s.lines.map(l=>l.line))),over=new Set(strips.flatMap(s=>s.back.map(l=>l.line)));return {usual,land:usual.filter(l=>inStrips.has(l.line)||!over.has(l.line)),strips};
}
const matrixOf=mesh=>{const m=mesh.getWorldMatrix().m;return [0,1,2,3].map(k=>Array.from(m.subarray(k*4,k*4+4)).join());},whose=()=>new Map(instances.filter(m=>!m.isDisposed()).map(m=>[matrixOf(m).join('|'),m]));
const instanceOf=(row,all)=>{for(const [key,mesh] of all)if(key.split('|').every(part=>row.includes(part)))return mesh;return null;};
// From where to where across the picture the true corners of a thing reach, whichever of its shapes is drawn; pushed out as far as its ink.
function span(mesh){
 const m=scene.getTransformMatrix().m,w=mesh.getWorldMatrix().m,shapes=[mesh.sourceMesh,...mesh.sourceMesh.getLODLevels().map(l=>l.mesh)].filter(Boolean);let a=Infinity,b=-Infinity;
 for(const shape of shapes){const p=shape.getVerticesData('position'),n=shape.getVerticesData('normal');for(let i=0;i<p.length;i+=3)for(const out of [0,.02]){const x=p[i]+n[i]*out,y=p[i+1]+n[i+1]*out,z=p[i+2]+n[i+2]*out,X=x*w[0]+y*w[4]+z*w[8]+w[12],Y=x*w[1]+y*w[5]+z*w[9]+w[13],Z=x*w[2]+y*w[6]+z*w[10]+w[14],q=X*m[3]+Y*m[7]+Z*m[11]+m[15];if(q<=0)return [-Infinity,Infinity];const at=((X*m[0]+Y*m[4]+Z*m[8]+m[12])/q*.5+.5)*WIDE;if(at<a)a=at;if(at>b)b=at;}}
 return [a,b];
}
function check(what){
 const {land,strips,usual}=both(),all=whose(),usualLines=new Set(usual.map(l=>l.line));let left=0,sent=0,inked=0;assert.deepEqual(strips.map(s=>s.x),[0,260,520]);
 for(const s of strips){
  const mine=new Set(s.lines.map(l=>l.line));assert.equal(mine.size,s.lines.length,what+': nothing twice');for(const l of s.lines)assert.ok(usualLines.has(l.line),what+': with the numbers of the usual picture: '+l.line.slice(0,300));
  // in the turn of the usual picture
  assert.deepEqual(s.lines.map(l=>l.line),land.filter(l=>mine.has(l.line)).map(l=>l.line),what+': in their turn');
  for(const l of land){if(mine.has(l.line)){sent++;if(l.row&&/uniform inkColor/.test(l.line))inked++;continue;}left++;const one=l.row?instanceOf(l.row,all):null;if(!one)continue;const [a,b]=span(one);assert.ok(b<s.x-.5||a>s.x+260.5,what+': '+one.name+' reaches from '+a.toFixed(1)+' to '+b.toFixed(1)+' and is not in the strip at '+s.x);}
 }
 // (whoever is in none of them lies beside all three, so beside the picture: Babylon asks the ball round a thing, not its box; what stands alone is asked here)
 for(const l of land)if(!l.row||!instanceOf(l.row,all))assert.ok(strips.some(s=>s.lines.some(q=>q.line===l.line)),what+': all of it is somewhere');
 return {left,sent,inked};
}

test('each strip has whoever has a corner in it, with the numbers of the usual picture and in its turn, the ink too; whoever is left out lies beside it',()=>{
 const {left,sent,inked}=check('at first');assert.ok(left>12,left+' left out, '+sent+' sent');assert.ok(inked>3,'ink of '+inked);assert.deepEqual([strip.from,strip.to,strip.crops],[0,1,null]);
 // (without lists of their own every kind is sent whole as soon as one of it reaches in)
 const whole=createKept({scene,engine,camera,on:false,ground:()=>0,now:()=>0,proof:false,strips:3,crop:false});kept.on=false;whole.on=true;for(let i=0;i<60;i++){whole.update(1/60);draw();}ledger.apart=true;let more=0;for(let i=0;i<3;i++){whole.update(1/60);const e=ledger.record(draw).filter(q=>DRAWS.test(q.kind));more+=e.filter(q=>/^-?\d+,0,780,360$/.test(q.viewport)&&q.target!==e.at(-1).target).flatMap(lines).length;}ledger.apart=false;whole.dispose();assert.ok(more>sent,`${more} instead of ${sent}`);
});

test('while lens and things rest nothing of them is sent again',()=>{
 rest();run(6);const calls=ledger.calls,count=()=>['bufferData','bufferSubData','createBuffer','createVertexArray'].map(k=>calls[k]??0);let sent=0;const {updateDynamicVertexBuffer:native}=engine;engine.updateDynamicVertexBuffer=function(...a){if(strip.crops)sent++;return native.apply(this,a);};
 try{const had=count(),strips=counts.strip;run(12);assert.equal(counts.strip-strips,12);assert.equal(sent,0);assert.equal(count()[2],had[2]);assert.equal(count()[3],had[3]);}finally{delete engine.updateDynamicVertexBuffer;}
});

test('whoever moves, goes, comes, fades or gets another shape is right in all strips afterwards',async()=>{
 const one=instances[3],place=one.position.clone();one.unfreezeWorldMatrix();one.position.x+=3.5;one.computeWorldMatrix(true);one.freezeWorldMatrix();check('moved');one.unfreezeWorldMatrix();one.position.copyFrom(place);one.computeWorldMatrix(true);one.freezeWorldMatrix();
 instances[5].setEnabled(false);check('gone');instances[5].setEnabled(true);check('back again');
 instances[6].instancedBuffers.treeCoverage=.4;instances[2].instancedBuffers.villageShadowFade=.5;check('half faded');instances[6].instancedBuffers.treeCoverage=1;instances[2].instancedBuffers.villageShadowFade=1;
 // one more than there is room for
 const source=sources[1];for(let k=0;k<14;k++){const more=source.createInstance('more'+k);more.position.set(k*1.3-9,.4,(k%5)*2-4);more.instancedBuffers.villageShadowFade=1;more.instancedBuffers.treeCoverage=1;more.freezeWorldMatrix();instances.push(more);}check('fourteen more');
 // the lens goes nearer: other shapes (addLODLevel), another choice
 camera.radius=11;for(let i=0;i<20;i++){ink.next=0;draw();}check('nearer');camera.radius=16;draw();
 // another net for one kind: its arrays of corners are made anew
 const data=new VertexData(),box=MeshBuilder.CreateBox('other',{width:2.6,height:.5,depth:.4},scene);data.positions=box.getVerticesData('position');data.normals=box.getVerticesData('normal');data.uvs=box.getVerticesData('uv');data.indices=box.getIndices();box.dispose();const turn=boxOf(sources[0]).turn;data.applyToMesh(sources[0],true);sources[0].refreshBoundingInfo();for(const m of sources[0].instances)m.refreshBoundingInfo();assert.ok(boxOf(sources[0]).turn>turn);check('another net');
});

test('a lost picture, another map, another size: nothing of before is used, and as much is let go as was made',async()=>{
 const {calls}=ledger,made=()=>['Buffer','VertexArray'].map(k=>(calls['create'+k]??0)-(calls['delete'+k]??0));kept.on=false;run(4);const bare=made();rest();run(6);const held=made();assert.ok(held[0]>bare[0]&&held[1]>bare[1],'something is made: '+held+' '+bare);
 for(let i=0;i<4;i++){kept.mapChanged();rest();run(6);}assert.deepEqual(made(),held,'four maps later as much as before');
 await yard.lose();rest();run(6);ledger.apart=true;assert.equal(record().some(e=>/DEAD/.test(JSON.stringify(e))),false);check('after the loss');
 // a kind that goes from the map takes its lists along, in every strip
 rest();run(6);const goes=sources[5],lists=()=>kept.pictures.tiles.reduce((s,q)=>s+[q.crops.fills,q.crops.inks].filter(m=>m.has(goes)).length,0);assert.ok(lists()>0,'it has lists');goes.dispose();assert.equal(lists(),0);for(let i=instances.length-1;i>=0;i--)if(instances[i].isDisposed())instances.splice(i,1);draw();check('one kind less');
 kept.on=false;run(2);const now=made();rest();run(6);kept.dispose();
 // (the two buffers of the sheet with which strips are put down go as well)
 assert.deepEqual(made(),[now[0]-2,now[1]],'thrown away, nothing is left');draw();
});

test('the wedge: a box, however it is turned and stretched, is beside it only with all corners, by its room and two points; a ball likewise',()=>{
 const wedge=new Wedge(),m=scene.getTransformMatrix().m,box={minimum:{x:-1.2,y:0,z:-.3},maximum:{x:1.2,y:2,z:.3}};assert.equal(wedge.aim(m,WIDE,260,520),true);assert.equal(wedge.aim(m,WIDE,260,520),false);assert.equal(wedge.aim(m,WIDE,0,260),true);wedge.aim(m,WIDE,260,520);
 let seed=5,out=0,near=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,node=new TransformNode('turned',scene);
 for(let i=0;i<4000;i++){
  node.position.set(rnd()*30-15,rnd()*3,rnd()*30-15);node.rotation.set(rnd()*6,rnd()*6,rnd()*6);node.scaling.set(.3+rnd()*2,.3+rnd()*2,(rnd()<.2?-1:1)*(.3+rnd()));const w=node.computeWorldMatrix(true).m;let left=true,right=true;
  for(let k=0;k<8;k++){const x=k&1?1.2:-1.2,y=k&2?2:0,z=k&4?.3:-.3,X=x*w[0]+y*w[4]+z*w[8]+w[12],Y=x*w[1]+y*w[5]+z*w[9]+w[13],Z=x*w[2]+y*w[6]+z*w[10]+w[14],c=X*m[0]+Y*m[4]+Z*m[8]+m[12],q=X*m[3]+Y*m[7]+Z*m[11]+m[15];if(c-(260/WIDE*2-1)*q>=0)left=false;if(c-(520/WIDE*2-1)*q<=0)right=false;}
  const beside=wedge.beside(box,w);if(beside){out++;assert.ok(left||right,'it reaches in');}else if(left||right)near++;
 }
 assert.ok(out>1000,'beside: '+out);assert.ok(near<out*.15,'as good as beside: '+near);node.dispose();assert.ok(BESIDE>=.03);
});

const across=(m,x,y,z)=>{const q=x*m[3]+y*m[7]+z*m[11]+m[15];return [(x*m[0]+y*m[4]+z*m[8]+m[12]),(x*m[1]+y*m[5]+z*m[9]+m[13]),q];};
test('a stone, great or small, is left out of a strip only when all corners its program will make of it lie beside it',()=>{
 const file=readFileSync(new URL('../src/v03/look/files/ground-rocks.bin',import.meta.url)),table=growTable(readGreat(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))),boxes=formBoxes(table),{data,levels}=table;
 let seed=11,out=0,near=0,blades=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,wedge=new Wedge(),m=scene.getTransformMatrix().m;assert.ok(levels.length>=6);wedge.aim(m,WIDE,260,520);
 for(const {first,corners,triangles} of levels)for(let form=0;form<triangles.length;form++)for(let k=0;k<60;k++){
  const from=first+form*corners,turn=rnd()*6.3,place=Float32Array.of(rnd()*30-15,rnd()*2-1,rnd()*30-15,turn),size=Float32Array.of(.2+rnd()*6,.2+rnd()*5,.2+rnd()*6,from),beside=stoneBeside(boxes,place,size,0,wedge),c=Math.cos(place[3]),s=Math.sin(place[3]);let left=true,right=true;
  for(let i=from*8;i<(from+triangles[form]*3)*8;i+=8){
   // (as ground-stones-glsl.js: a blade of grass on a ledge sways by up to 35 mm)
   const sway=data[i+3]>2?data[i+3]-2:0;if(sway)blades++;for(const w of sway?[-1,1]:[0]){const x=data[i]*size[0]+.030*sway*w,y=data[i+1]*size[1],z=data[i+2]*size[2]+.018*sway*w,[a,,q]=across(m,c*x+s*z+place[0],y+place[1],c*z-s*x+place[2]);if(a-(260/WIDE*2-1)*q>=0)left=false;if(a-(520/WIDE*2-1)*q<=0)right=false;}
  }
  if(beside){out++;assert.ok(left||right,`a stone of ${size} at ${place} reaches in`);}else if(left||right)near++;
 }
 assert.ok(blades>0);assert.ok(out>300,'beside '+out);assert.ok(near<out,'as good as beside '+near+' of '+out);
});

test('a list of thin rows: a strip gets those that reach into it, with their values and in their turn, once; the whole list as soon as nobody draws a strip',()=>{
 const mesh=MeshBuilder.CreateBox('pebbles',{size:.2},scene),n=60,still=new Float32Array(n*16),place=new Float32Array(n*4);let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){still[i*16]=still[i*16+5]=still[i*16+10]=still[i*16+15]=1;place.set([rnd()*24-12,0,rnd()*24-12,i],i*4);}
 mesh.material=sources[0].material.clone('pebbles');mesh.thinInstanceSetBuffer('matrix',still,16,true);mesh.thinInstanceSetBuffer('aStone',place,4,false);mesh.thinInstanceCount=n;mesh.alwaysSelectAsActiveMesh=true;rowsByStrip(mesh,['aStone'],(i,wedge)=>wedge.misses(place[i*4],place[i*4+1],place[i*4+2],.2));
 const land=createKept({scene,engine,camera,on:true,ground:()=>0,now:()=>0,proof:false,strips:3}),asked=[],own=mesh[RUNS].draw;mesh[RUNS].draw=(part,pieces)=>{const sum=own(part,pieces),crop=strip.crops?.thins.get(mesh);asked.push({from:strip.from,sum:sum/part.indexCount,rows:crop?Array.from({length:crop.count},(_,i)=>crop.rows.get('aStone').data[i*4+3]):null});return sum;};
 for(let i=0;i<60;i++){land.update(1/60);draw();}asked.length=0;for(let i=0;i<6;i++){land.update(1/60);draw();}assert.equal(asked.length,6);const m=scene.getTransformMatrix().m;let sent=0;
 for(const {from,sum,rows} of asked){
  assert.equal(sum,rows.length);sent+=sum;assert.deepEqual(rows,[...rows].sort((a,b)=>a-b),'in their turn');const x0=(from*2-1),x1=(from+1/3)*2-1;
  for(let i=0;i<n;i++)if(!rows.includes(i)){const [a,,q]=across(m,place[i*4],place[i*4+1],place[i*4+2]);assert.ok(a/q<x0-.001||a/q>x1+.001,'row '+i+' stands in it');}
 }
 assert.ok(sent<n*6*.7,'sent '+sent+' of '+n*6);
 // one of them is rolled away: told by whoever sends the list
 place[4*4]=place[5*4];place[4*4+2]=place[5*4+2];mesh.thinInstanceBufferUpdated('aStone');asked.length=0;for(let i=0;i<5;i++){land.update(1/60);draw();}
 // (what is not right yet in the first of these pictures is drawn straight into it, with the whole list)
 const later=asked.filter(a=>a.rows);assert.ok(later.length>=3);for(const {rows} of later)assert.equal(rows.includes(4),rows.includes(5));
 land.on=false;asked.length=0;draw();assert.deepEqual(asked.filter(a=>a.rows).length,0);land.dispose();mesh.dispose();
});

test('the bank of the stream: every stalk and stone that can be seen lies in a stretch that is drawn, however far a gust bends it; what lies behind the lens is not sent',()=>{
 let k=0;const corners=[],indices=[],marks=[0];let seed=9;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 // (a bank of the same make: cells of four metres along z, nine numbers a corner)
 for(let c=0;c<24;c++){for(let q=0;q<30;q++){const x=rnd()*8-4,z=-48+c*4+rnd()*4,h=.2+rnd()*1.5;for(const [dx,dy] of [[0,0],[.05,0],[.02,h]]){corners.push(x+dx,dy,z,0,0,0,0,0,0);indices.push(k++);}}marks.push(indices.length);}
 const grown={corners:Float32Array.from(corners),indices:Uint32Array.from(indices),marks:Uint32Array.from(marks)},rooms=roomsOf(grown),mesh=MeshBuilder.CreateBox('bank',{size:1},scene),part=mesh.subMeshes[0];stretchesSeen(mesh,grown.marks,rooms);
 const native=engine.drawElementsType,drawn=[];engine.drawElementsType=(mode,from,count)=>{drawn.push([from,from+count]);};const look=()=>{drawn.length=0;const sum=mesh[RUNS].draw(part,0);assert.equal(sum,drawn.reduce((s,[a,b])=>s+b-a,0));return sum;};
 try{
  const m=scene.getTransformMatrix().m,seen=(i,x0,x1)=>{const o=indices[i]*9;for(const [bx,by,bz] of [[0,0,0],[1.1,-.5,.5],[-1,-.5,-.6],[0,-1.4,0]]){const [a,b,q]=across(m,corners[o]+bx,corners[o+1]+by,corners[o+2]+bz);if(q>.1&&a/q>=x0&&a/q<=x1&&Math.abs(b/q)<=1)return true;}return false;};
  part.indexStart=0;part.indexCount=indices.length;const whole=look();assert.ok(whole<indices.length,'some of it is behind the lens');
  let least=1e9;for(const [from,to] of [[0,1],[0,1/3],[1/3,2/3],[2/3,1]]){strip.from=from;strip.to=to;const sum=look();if(to-from<1&&sum<least)least=sum;for(let i=0;i<indices.length;i++)if(seen(i,from*2-1,to*2-1))assert.ok(drawn.some(([a,b])=>i>=a&&i<b),'corner '+i+' is seen from '+from+' to '+to);}
  strip.from=0;strip.to=1;assert.ok(least<=whole);
  // only what is within reach (indexStart, indexCount) is ever drawn
  part.indexStart=marks[10];part.indexCount=marks[14]-marks[10];look();for(const [a,b] of drawn)assert.ok(a>=marks[10]&&b<=marks[14]);
 }finally{strip.from=0;strip.to=1;engine.drawElementsType=native;mesh.dispose();}
 // of a bank the game grows: every corner lies in the space of its stretch, bent as far as its program can bend it (water-bank.js: the strongest gust .78 m, whoever wades there .34 m, times how limp the place is)
 const own=growBank(planThread(RILL,()=>0),{light:true}),space=roomsOf(own);let limp=0;assert.equal(space.length,(own.marks.length-1)*6);
 for(let c=0;c<own.marks.length-1;c++)for(let i=own.marks[c];i<own.marks[c+1];i++){const o=own.indices[i]*9,x=own.corners[o],y=own.corners[o+1],z=own.corners[o+2],bend=Math.max(0,own.corners[o+5])*1.12;if(bend>limp)limp=bend;assert.ok(x-bend>=space[c*6]&&x+bend<=space[c*6+3]&&z-bend>=space[c*6+2]&&z+bend<=space[c*6+5]&&y<=space[c*6+4]&&y>=space[c*6+1],'corner '+i);}
 assert.ok(limp>.2,'something bends: '+limp);
});
