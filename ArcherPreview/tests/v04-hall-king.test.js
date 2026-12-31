// Chapter 2, c2-table: the one on the throne, what his finger does to the air, and the man under the cloth (user 2026-12-30: "마왕 뿔이 너무 커"; a crack in the air, not a feather; a man under the cloth, not snow).
import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {DRAW,RENT,createHallFx,fingertip} from '../src/v03/party/plays/act4b-hall-fx.js';
import {bannerShape,hallShape} from '../src/v03/party/plays/act4b-hall-shape.js';
import {LORD_KIND,lordShape,onOutline,rounder} from '../src/v03/party/plays/act4b-lord-shape.js';
import {SHROUD,shroudShape} from '../src/v03/party/plays/act4b-shroud-shape.js';

const sound=({positions,normals,indices})=>{const n=positions.length/3;for(const list of [positions,normals])for(const v of list)if(!Number.isFinite(v))return false;for(const i of indices)if(!(i>=0&&i<n))return false;return true;};
test('he is whole and light: every corner a number, 25,000 faces at most, 300 KB at most; his horns are no longer than his head is high, and rise less than that over his hair',()=>{
 const lord=lordShape(),faces=Object.values(lord).reduce((n,s)=>n+s.indices.length/3,0);assert.ok(faces<=25000,faces+' faces');for(const s of [...Object.values(lord),hallShape(),bannerShape(),shroudShape(),rounder(lord.still,onOutline),rounder(lord.arm)])assert.ok(sound(s));
 assert.ok(statSync(fileURLToPath(new URL('../src/v03/party/plays/act4b-lord-data.js',import.meta.url))).size<300000);
 let horn=-9,hair=-9;const {positions:P,paint:C}=lord.still;for(let i=0;i<P.length/3;i++){const kind=Math.round(C[i*4+2]*8),near=Math.abs(P[i*3]-.04)<.25&&P[i*3+1]>1.2;if(!near)continue;if(kind===LORD_KIND.horn)horn=Math.max(horn,P[i*3+1]);else if(kind===LORD_KIND.body)hair=Math.max(hair,P[i*3+1]);}
 assert.ok(horn>hair&&horn-hair<.7*.285,'horns over his hair: '+(horn-hair).toFixed(3));
});

const lord=lordShape(),peg=()=>({position:new Vector3(),scaling:new Vector3(1,1,1),rotationQuaternion:null,on:true,setEnabled(v){this.on=v;},isEnabled(){return this.on;},material:new Proxy({},{get:()=>()=>{}})});
const apart=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w)))*180/Math.PI;
function stage(){const made={};const fx=createHallFx({mesh:n=>made[n]=peg(),paint:()=>({}),home:new Vector3(),seat:null,lord,both:n=>[made[n]=peg(),made[n+'-rim']=peg()]});return {made,fx};}
const PACES={60:[1/60],144:[1/144],uneven:[1/60,1/25,1/90,1/12,1/60,1/144,1/40]},SLOW=[[.3,'draw'],[6,'shade'],[11,'flick'],[16,'hold']],QUICK=[[.2,'draw'],[.7,'shade'],[1.3,'flick'],[1.85,'hold']];
for(const [pace,steps] of Object.entries(PACES))for(const [who,plan] of [['slow',SLOW],['quick',QUICK]])test(`his arm never jerks, the air breaks once and then stands still (${pace} pictures, a ${who} reader)`,()=>{
 const {made,fx}=stage();let t=0,i=0,next=0,q=null,was=null,torn=0,still=null,opened=null,stopped=null;const end=plan.at(-1)[0]+3;
 while(t<end){const dt=steps[i++%steps.length];while(next<plan.length&&plan[next][0]<=t)fx.act(plan[next++][1]);fx.update(dt);t+=dt;const s=fx.inspect(),now=made.arm.rotationQuaternion.clone();
  assert.ok(apart(now,made['arm-rim'].rotationQuaternion)<.01,'the light goes with the arm');
  if(q){const v=apart(q,now)/dt;assert.ok(v<240,`${v.toFixed(0)} degrees a second at ${t.toFixed(2)}`);if(was!==null&&dt<.02)assert.ok(Math.abs(v-was)<90,`a jerk of ${Math.abs(v-was).toFixed(0)} at ${t.toFixed(2)}`);was=dt<.02?v:null;}q=now;
  if(s.name==='draw'){
   if(s.t>DRAW.from&&s.t<DRAW.till){const tip=fingertip(s.arm),p=RENT.way[Math.round(s.drawn*(RENT.way.length-1))];assert.ok(Math.hypot(tip[0]-p[0],tip[1]-p[1],tip[2]-p[2])<.04,'the line ends at his finger');assert.equal(s.torn,0);}
   assert.ok(s.torn>=torn,'it only runs on');torn=s.torn;if(torn>0)stopped??=t;if(torn>=1){opened??=t;still??=s.wide;assert.equal(s.wide,still,'and then stands still');}
  }}
 if(who==='slow'){assert.ok(opened-stopped<=DRAW.break+.1,'in '+(opened-stopped).toFixed(2)+' s');}
});
test('his hand keeps clear of the hourglass',()=>{
 const {made,fx}=stage(),v=new Vector3(),o=new Vector3(),place=(P,m)=>{const out=[];for(let i=0;i<P.length;i+=6){v.set(P[i],P[i+1],P[i+2]);v.rotateByQuaternionToRef(m.rotationQuaternion??Quaternion.Identity(),o);out.push([o.x+m.position.x,o.y+m.position.y,o.z+m.position.z]);}return out;};let least=9,next=0;
 for(let f=0,t=0;t<18;f++,t+=1/30){while(next<SLOW.length&&SLOW[next][0]<=t)fx.act(SLOW[next++][1]);fx.update(1/30);if(f%5)continue;const a=place(lord.arm.positions,made.arm),g=place(lord.glass.positions,made.brass);for(const p of a)for(const q of g)least=Math.min(least,Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]));}
 assert.ok(least>.05,(least*100).toFixed(1)+' cm');
});
test('a man of 1.80 m lies under the cloth: brow, hands, knees and feet stand over neck, belly and shins; the hem lies on the stone, her ribbon over his hands',()=>{
 const {positions:P,colors:C}=shroudShape(),high=(a,b)=>{let y=0;for(let i=0;i<P.length;i+=3){const x=SHROUD.x-P[i];if(x>=a&&x<=b)y=Math.max(y,P[i+1]);}return y;},ridge=(a,b)=>{let low=9;for(let x=a;x<=b;x+=.02)low=Math.min(low,high(x-.012,x+.012));return low;};
 const brow=high(.10,.20),neck=ridge(.26,.33),hands=high(.49,.57),belly=ridge(.70,.95),knees=high(1.32,1.38),shins=ridge(1.50,1.68),toes=high(1.74,1.80);
 for(const [name,over,under] of [['brow',brow,neck],['hands',hands,neck],['hands over belly',hands,belly],['knees',knees,shins],['toes',toes,shins]])assert.ok(over-under>.035,`${name}: ${over.toFixed(3)} over ${under.toFixed(3)}`);
 assert.ok(high(-.13,-.06)<.05&&high(1.90,1.95)<.05,'flat beyond his crown and his toes');let hem=0,violet=0;const w=[];for(let i=0;i<P.length/3;i++){const z=Math.abs(P[i*3+2]-SHROUD.z);if(z>.485)hem=Math.max(hem,P[i*3+1]);if(C[i*4+2]>C[i*4]*1.4){violet=Math.max(violet,P[i*3+1]);w.push(SHROUD.x-P[i*3]);}}
 assert.ok(hem<.03,'the hem: '+hem);assert.ok(violet>=hands-.004,'over his hands');assert.ok(Math.max(...w)-Math.min(...w)<.09);
});

test('approved Candidate A small dragon horns and single-pass Fresnel LORD_FS without duplicate -rim hulls',async t=>{
 const {default:makeHall}=await import('../src/v03/party/plays/act4b-hall.js');
 const {LORD_FS}=await import('../src/v03/party/plays/act4b-hall-glsl.js');
 const {bareStage}=await import('./helpers/party-stage.js');
 // Candidate A small dragon horns stay sleek above hair (0.06..0.15m)
 let horn=-9,hair=-9;const {positions:P,paint:C}=lord.still;
 for(let i=0;i<P.length/3;i++){const kind=Math.round(C[i*4+2]*8),near=Math.abs(P[i*3]-.04)<.25&&P[i*3+1]>1.2;if(!near)continue;if(kind===LORD_KIND.horn)horn=Math.max(horn,P[i*3+1]);else if(kind===LORD_KIND.body)hair=Math.max(hair,P[i*3+1]);}
 const rise=horn-hair;
 assert.ok(rise>.06&&rise<.15,'Candidate A small dragon horn rise over hair: '+rise.toFixed(3));
 // Single-pass Fresnel rim in LORD_FS
 assert.match(LORD_FS,/fres=pow\(1\.-nv,2\.75\)/);
 assert.match(LORD_FS,/hornBoost/);
 // Live hall scene has zero duplicate -rim meshes and <= 25,000 lord+arm+brass triangles
 const {ShaderMaterial}=await import('@babylonjs/core/Materials/shaderMaterial.js');
 const origCompile=ShaderMaterial.prototype.forceCompilationAsync;
 ShaderMaterial.prototype.forceCompilationAsync=()=>Promise.resolve();
 t.after(()=>{ShaderMaterial.prototype.forceCompilationAsync=origCompile;});
 const {scene}=bareStage(t);
 const hall=makeHall({scene,spot:()=>new Vector3(),people:new Map(),lens(){},sound(){},api:{world:{camera:scene.activeCamera}}});
 await hall.prepare();
 hall.open();
 const meshes=scene.meshes.filter(m=>m.name.startsWith('v04-hall-'));
 assert.equal(meshes.filter(m=>m.name.endsWith('-rim')).length,0,'no duplicate -rim hull meshes');
 const lordTris=meshes.filter(m=>/^v04-hall-(lord|arm|brass)$/.test(m.name)).reduce((s,m)=>s+(m.getTotalIndices()/3),0);
 assert.ok(lordTris>20000&&lordTris<=25000,'single-pass lord tris: '+lordTris);
 hall.close();
});
