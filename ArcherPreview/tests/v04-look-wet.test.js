// Wet in rain and water, and dry again (0.4, 2026-12-30; the author: "물에 들어가거나 비에 젖으면 자연스럽게 젖도록 하고 싶음", "일정 시간 지나면 마르고").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WET,WHERE,dryingPace,isWet,leap,lowWave,openSky,settle,step,thinOf,wetAt,wetState} from '../src/v03/look/wet.js';
import * as F from '../src/v03/look/wet-figures.js';
import {HEARTHS,createFires,createShelter} from '../src/v03/look/wet-shelter.js';
import {SMITHY_BENCH} from '../src/v03/forge-smithy.js';
import {SMITHY,worksPoint} from '../src/v03/village-works.js';
import {dripsOf} from '../src/v03/look/wet-drops.js';
import {FACE_NAMES,GRAIN,WET_TEXT,grain,skinOf} from '../src/v03/look/wet-shade.js';
import {WET_CAPE} from '../src/v03/look/wet-cape.js';
import {setFigureOver} from '../src/character-style.js';
import {LOOK_WORDS} from '../src/v03/look/look-words.js';
import {SHELTERS} from '../src/v03/rain-shelter.js';
import {villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {villageGeometry} from './helpers/village-geometry.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createClothTrail} from '../src/v03/cloth-trail.js';
import {CLOTH_COLS,CLOTH_ROWS,createClothSim} from '../src/v03/cape-cloth-sim.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {createLook} from '../src/v03/look/index.js';
import {change,disposeLook,setupLook} from '../src/v03/look/options.js';
import figureParts from '../src/v03/look/figures-index.js';

const DT=1/60,sky=o=>({...openSky(),...o}),run=(s,o,seconds)=>{const q=sky(o);for(let t=0;t<seconds-1e-9;t+=DT)step(s,q,DT);return s;},until=(s,o,done,most=600)=>{const q=sky(o);let t=0;while(!done(s)&&t<most){step(s,q,DT);t+=DT;}return t;},soaked=()=>Object.assign(wetState(),{rain:1,fresh:1});
// How wet a place is on average, over all the noise there can be.
const mean=(s,at)=>{let sum=0,n=0;for(let a=.05;a<1;a+=.1)for(let b=.05;b<1;b+=.1){sum+=wetAt(s,{thin:thinOf(at.way,at.up??0,0),...at,low:a*2-1,tongue:a,patch:b,thread:(a+b)%1,spot:0});n++;}return sum/n;};
const HAIR={way:.03,up:.8,h:1.6,hair:1},SHOULDER={way:.17,up:.8,h:1.36},WAIST={way:.4,up:0,h:1},HEM={way:.76,up:0,h:.4},BOOT={way:.93,up:0,h:.12};

test('rain: dry to soaked in 20 to 30 s of full rain, slower in a drizzle; hair and shoulders first, the hem last',()=>{
 const full=until(wetState(),{rain:1},s=>s.rain>=1),drizzle=until(wetState(),{rain:.3},s=>s.rain>=1);assert.ok(full>=20&&full<=30,'soaked after '+full);assert.ok(drizzle>2.5*full,'drizzle '+drizzle);
 const s=wetState();assert.equal(mean(s,HAIR),0);run(s,{rain:1},5);const five=[HAIR,SHOULDER,WAIST,HEM].map(p=>mean(s,p));assert.ok(five[0]>.6&&five[1]>.4&&five[2]<.15&&five[3]===0,'after five seconds '+five.map(v=>v.toFixed(2)));
 run(s,{rain:1},3.5);const mid=[SHOULDER,WAIST,HEM].map(p=>mean(s,p));assert.ok(mid[0]>.65&&mid[1]>.3&&mid[1]<mid[0]&&mid[2]<.12,'after eight and a half '+mid.map(v=>v.toFixed(2)));
 run(s,{rain:1},18);for(const [name,p] of Object.entries({HAIR,SHOULDER,WAIST,HEM,BOOT}))assert.ok(mean(s,p)>.97,name+' is '+mean(s,p));
});
// Her whole outside, a place every two centimetres: round the body and the skirt, up to the crown.
const BODY=[];for(let h=.04;h<1.62;h+=.02){const r=h<.95?.13+.16*(1-Math.max(0,h-.3)/.65):h<1.38?.15:.09;for(let i=0;i<Math.round(r*2*Math.PI/.02);i++){const a=i*.02/r,x=Math.sin(a)*r,z=Math.cos(a)*r,way=(1.64-h)/1.64,up=h>1.5||h>1.3&&h<1.38?.7:0;BODY.push({x,h,z,way,up,low:lowWave(x,h,z),thin:thinOf(way,up,0),hair:h>1.4?1:0});}}
const steep=s=>{let most=0;for(let i=0;i<BODY.length;i+=3){const p=BODY[i],v=wetAt(s,p);for(const [dx,dh] of [[.03,0],[0,.03]]){const x=p.x+dx*Math.cos(i),h=p.h+dh,z=p.z+dx*Math.sin(i),way=(1.64-h)/1.64;most=Math.max(most,Math.abs(wetAt(s,{...p,h,way,low:lowWave(x,h,z),thin:thinOf(way,p.up,0)})-v));}}return most;},
 // how bright white cloth is there, 0..1 of what it is dry (the shader takes away .46 of the light when it is wet through)
 bright=v=>(1-.46*v)**(1/2.2);
test('it soaks and dries evenly: a wide soft front, no island, and in the last third nothing dry is brighter than 1.12 times what is wet (main, 12:53: white patches with hard edges)',()=>{
 const s=wetState();let t=0;const rows=[];
 for(const at of [3,8,12,15,17,20,23,25.5]){run(s,{rain:1},at-t);t=at;const all=BODY.map(p=>wetAt(s,p)),lo=Math.min(...all),hi=Math.max(...all),edge=steep(s);rows.push(`${at}s ${lo.toFixed(2)}..${hi.toFixed(2)} step ${edge.toFixed(2)}`);
  // over three centimetres not more than a sixth of the way from dry to wet: the front is wider than a hand on either side
  assert.ok(edge<.15,rows.at(-1));if(at>=17)assert.ok(bright(lo)/bright(hi)<=1.12,`${at} s: ${(bright(lo)/bright(hi)).toFixed(3)}`);
  if(at>=8)for(const p of BODY.slice(0,400))assert.equal(wetAt(s,{...p,spot:1}),wetAt(s,p),'a drop seen after '+at+' s');}
 assert.ok(BODY.every(p=>wetAt(s,p)>.97));
 t=0;for(const at of [10,20,35,50,70,90]){run(s,{},at-t);t=at;const edge=steep(s);rows.push(`dry ${at}s step ${edge.toFixed(2)}`);assert.ok(edge<.12,rows.at(-1));}
 console.log('# '+rows.join(', '));
 // drops: only in the first seconds
 const d=run(wetState(),{rain:1},2);assert.ok(wetAt(d,{way:.6,h:.7,spot:1})>.35);assert.equal(wetAt(d,{way:.6,h:.7,spot:.3}),0);
});
test('a roof or a thick crown keeps it off: nobody gets wet under it, and he who was wet begins to dry',()=>{
 assert.ok(!isWet(run(wetState(),{rain:1,cover:1},120)));assert.ok(run(wetState(),{rain:1,cover:.97},60).rain<.1,'under a crown');
 const s=run(soaked(),{rain:1,cover:1},40);assert.ok(s.dry>.1&&s.dry<.4,'under the roof '+s.dry);
});
test('water: wet at once up to where it stands, and drawn 3 to 5 cm further in some seconds; the head stays dry; who rolls in it is wet higher up',()=>{
 const s=run(wetState(),{deep:.33},.25);assert.ok(s.line>.33&&s.line<.35,'at once '+s.line);run(s,{deep:.33},8);const drawn=s.line-.33;assert.ok(drawn>=.03&&drawn<=.05,'drawn up '+drawn);assert.ok(mean(s,BOOT)>.99);assert.ok(mean(s,{...HEM,h:.50})<.02);assert.equal(mean(s,HAIR),0);
 // the edge is ragged: over the noise it lies in a band of some centimetres, not on one line
 const edge=[.05,.5,.95].map(tongue=>{let h=0;while(wetAt(s,{way:.8,h,tongue})>.5)h+=.001;return h;});assert.ok(edge[2]-edge[0]>.03&&edge[2]-edge[0]<.08,'ragged by '+(edge[2]-edge[0]));
 run(s,{deep:.33,spray:1},.4);assert.ok(mean(s,SHOULDER)>.5,'rolled: shoulders '+mean(s,SHOULDER));assert.ok(s.line>.5);
});
test('drying: 60 to 120 s, from above, hem and hair last; three times as fast by a fire, faster in the sun and running, slower at night',()=>{
 const time=o=>until(soaked(),o,s=>!isWet(s)),shade=time({}),fire=time({fire:1}),sun=time({sun:1}),both=time({sun:1,speed:4}),night=time({night:1});
 for(const [n,t] of Object.entries({shade,sun,both}))assert.ok(t>=60&&t<=120,n+' '+t);assert.ok(night>shade&&night<130,'night '+night);assert.ok(shade/fire>2.5&&shade/fire<3.2,'fire '+shade/fire);assert.ok(both<sun&&sun<shade);assert.equal(dryingPace(sky({fire:1})),WET.fire);
 // thin places first: shoulders, sleeve ends, the edge of the hem; folds, belt and hair last
 const s=run(soaked(),{},45),[shoulder,skirt,edge,belt,hair,folds,sleeve]=[SHOULDER,{way:.6,h:.7},{way:.80,h:.33},{way:.405,h:.98},HAIR,{way:.6,h:.7,fold:1},{way:.58,h:.7,thin:thinOf(.58,0,.1)}].map(p=>mean(s,p));assert.ok(shoulder<skirt&&edge<skirt&&sleeve<skirt&&belt>skirt&&folds>skirt&&hair>skirt,'after 45 s '+[shoulder,skirt,edge,belt,hair,folds,sleeve].map(v=>v.toFixed(2)));
 const l=wetState();run(l,{deep:.33},8);const legs=until(l,{},s=>!isWet(s));assert.ok(legs>=60&&legs<=120,'legs '+legs);
 // at the very end nothing is left that would vanish at once
 for(const o of [soaked(),Object.assign(wetState(),{line:.4})]){let last=0;const q=sky({});while(isWet(o)){last=Math.max(...[HAIR,SHOULDER,WAIST,HEM,BOOT,{...BOOT,way:1.05}].flatMap(p=>[0,.5,1].map(t=>wetAt(o,{thin:thinOf(p.way,p.up,0),fold:t,...p,low:t*2-1,tongue:t,patch:t,thread:t}))));step(o,q,DT);}assert.ok(last<.02,'left at the end '+last);}
});
test('it never jumps, whatever comes after what: rain, roof, stream, roll, fire, rain again over somebody half dry',()=>{
 const s=wetState(),story=[[{rain:1},9],[{rain:1,cover:1},20],[{rain:.4},12],[{deep:.3},4],[{deep:.3,spray:1},.5],[{deep:.1},3],[{},30],[{rain:1},6],[{fire:1},25],[{rain:1},3],[{},200]],places=[HAIR,SHOULDER,WAIST,HEM,BOOT].flatMap(p=>[.2,.5,.8].map(t=>({thin:thinOf(p.way,p.up,0),...p,low:t*2-1,tongue:t,patch:1-t,thread:t,spot:0}))),before=places.map(()=>0);let worst=0;   // what stands under water is wet at once: that is not a jump, one does not see it
 for(const [o,seconds] of story){const q=sky(o);for(let t=0;t<seconds;t+=DT){step(s,q,DT);places.forEach((p,i)=>{const v=wetAt(s,p);if(!(o.deep>0&&p.h<o.deep+(o.spray?.4:.06)))worst=Math.max(worst,Math.abs(v-before[i]));before[i]=v;});for(const v of Object.values(s))assert.ok(v>=0&&v<=1.0001&&Number.isFinite(v));}}
 assert.ok(!isWet(s));assert.ok(worst<.35,'the largest step from one picture to the next '+worst);
 const calm=wetState();let most=0;const q=sky({rain:1});let was=places.map(()=>0);for(let t=0;t<26;t+=DT){step(calm,q,DT);places.forEach((p,i)=>{const v=wetAt(calm,p);most=Math.max(most,Math.abs(v-was[i]));was[i]=v;});}assert.ok(most<.03,'in the rain '+most);
});
test('out of sight for a while is the same as looked at; met for the first time in the rain he is wet already',()=>{
 const a=run(soaked(),{},50),b=leap(soaked(),sky({}),50);assert.ok(Math.abs(a.dry-b.dry)<.03,`${a.dry} ${b.dry}`);
 assert.equal(settle(wetState(),sky({rain:1})).rain,1);assert.ok(!isWet(settle(soaked(),sky({rain:1,cover:1}))));assert.ok(!isWet(settle(soaked(),sky({}))));
});

// ---- who: somebody of wood on a skeleton, as the engine keeps one
function somebody({names=['Hips','Head','LeftHand','cloth_sk0B'],at=[[0,.95,0],[0,1.5,0],[.3,.8,0],[0,.5,.2]],unit=1,scene={meshes:[]},high=1.64,floor=0,world=null}={}){
 const node=(name,parent)=>({name,parent}),root=node('root',world),holder=node('__root__',root),joints=[];names.forEach((n,i)=>joints.push(node(n,i?joints[0]:holder)));
 const bones=names.map((name,i)=>({name,getIndex:()=>i,getTransformNode:()=>joints[i],getAbsoluteInverseBindMatrix:()=>Matrix.Translation(-at[i][0],-at[i][1],-at[i][2])})),matrices=new Float32Array(names.length*16);for(let i=0;i<names.length;i++)for(const k of [0,5,10,15])matrices[i*16+k]=1;
 const skeleton={bones,_transformMatrices:matrices},place=Matrix.Scaling(unit,unit,unit),mesh=(name,parent,skin=skeleton,low=floor,top=floor+high)=>{const m={name,parent,skeleton:skin,worldMatrixFromCache:place,geometry:{extend:{minimum:{y:low},maximum:{y:top}}},isDisposed:()=>gone,getScene:()=>scene};scene.meshes.push(m);return m;};let gone=false;
 const body=mesh('body',holder);return {root,holder,joints,skeleton,body,head:mesh('head',holder,skeleton,floor+high*.65,floor+high),sword:mesh('sword',joints[2],null,0,1),mesh,go(x,y,z){place.setTranslationFromFloats(x,y,z);},throwAway(){gone=true;}};
}
const air=(o={})=>({map:{},rain:()=>o.rain??0,sun:()=>o.sun??0,night:()=>o.night??0,shelter:o.shelter,fire:o.fire,...o.more});
// one picture: what is drawn is asked for, then the clock goes on
const picture=(list,dt=DT)=>{for(const m of list)F.meet(m);F.update(dt);};

test('body, head and the sword in the hand are one figure with one state; a cart in the same paint is nobody',()=>{
 F.forgetAll();const who=somebody(),cart={name:'cart',parent:{name:'world'},skeleton:null};F.enter(air({rain:1}));
 assert.ok(F.meet(cart)===null);for(let i=0;i<300;i++){picture([who.sword,who.body,who.head]);assert.ok(F.meet(cart)===null);}
 const f=F.meet(who.body);assert.ok(f&&F.meet(who.head)===f&&F.meet(who.sword)===f);assert.equal(F.figures(),1);assert.ok(F.wetOf(who.skeleton)===f.state&&F.wetOf(who.joints[2])===f.state);
 assert.ok(f.shown[0]>.9,'he stands in the rain and was met in it');const s=F.shapeOf(f,who.body);assert.ok(Math.abs(s[0]-1)<1e-6&&s[1]===0&&Math.abs(s[2]-1.64)<1e-6&&s[3]===0);assert.ok(F.shapeOf(f,who.sword)[0]<0,'the sword is stiff');
 const wolf=somebody({names:['pelvis','head','fore.L.paw','tail_3'],high:.78,unit:2.1});F.meet(wolf.body);const w=F.meet(wolf.body);assert.equal(F.shapeOf(w,wolf.body)[3],1,'fur');assert.ok(Math.abs(F.shapeOf(w,wolf.body)[2]-1.638)<1e-3);assert.ok(w!==f);F.forgetAll();
});
test('a second skin on the same joints is the same person, whichever is drawn first, also when it is made in other units',()=>{
 for(const order of [0,1]){
  F.forgetAll();F.enter(air({rain:1}));const a=somebody(),bones=a.skeleton.bones.map(b=>{const m=Matrix.Scaling(1.25,1.25,1.25).multiply(b.getAbsoluteInverseBindMatrix());return {...b,getAbsoluteInverseBindMatrix:()=>m};}),skin={bones,_transformMatrices:a.skeleton._transformMatrices},cape=a.mesh('cape',a.holder,skin,.6,1.5);
  const [x,y]=order?[cape,a.body]:[a.body,cape];picture([x,y]);picture([x,y]);assert.ok(F.meet(a.body)===F.meet(cape));assert.equal(F.figures(),1);const s=F.shapeOf(F.meet(cape),cape),b=F.shapeOf(F.meet(a.body),a.body);assert.ok(Math.abs(b[2]-1.64)<1e-5&&b[0]===1,'his body measures him '+[...b].join(' '));assert.ok(Math.abs(s[0]-1.25)<1e-6&&Math.abs(s[1])<1e-6&&Math.abs(s[2]-1.64)<1e-5,[...s].join(' '));
 }
 F.forgetAll();
});
test('two who hang under the same world are two; whoever sits on another is himself',()=>{
 F.forgetAll();F.enter(air());const scene={meshes:[]},world={name:'world',parent:null},a=somebody({scene,world}),b=somebody({scene,world});assert.ok(F.meet(a.body)!==F.meet(b.body));const rider=somebody({scene,world:a.joints[0]});assert.ok(F.meet(rider.body)!==F.meet(a.body));assert.ok(F.meet(rider.sword)===F.meet(rider.body));F.forgetAll();
});
test('from map to map he keeps it; the villagers there have stood in the same rain; a hero of another chapter begins as the weather is',()=>{
 F.forgetAll();let here={rain:1};const hero=somebody();F.enter(air());picture([hero.body]);F.enter({...air(),rain:()=>here.rain});for(let i=0;i<60*12;i++)picture([hero.body]);const s=F.wetOf(hero.skeleton),before=s.rain;assert.ok(before>.4&&before<.55,'twelve seconds '+before);
 F.enter(null);assert.equal(F.figures(),0);for(let i=0;i<30;i++)F.update(DT);
 here={rain:0};const villager=somebody(),out=somebody();F.enter({...air(),rain:()=>here.rain});picture([hero.body,villager.body]);assert.ok(Math.abs(F.wetOf(hero.skeleton).rain-before)<.03,'she walks in as wet as she was');assert.ok(!isWet(F.wetOf(villager.skeleton)));
 here={rain:1};picture([hero.body,villager.body,out.body]);assert.equal(F.wetOf(out.skeleton).rain,1,'somebody first met in the rain');
 // a saved game: everybody as if he had stood here
 here={rain:0};F.begin();assert.ok(!isWet(F.wetOf(hero.skeleton))&&!isWet(F.wetOf(out.skeleton)));F.forgetAll();
});
test('drawn behind the picture of a journey, before the weather there is known, he is not taken for dry',()=>{
 F.forgetAll();const villager=somebody(),hero=somebody();F.enter(air({rain:1}));picture([hero.body]);picture([hero.body]);const was=[...F.meet(hero.body).shown];F.enter(null);for(let i=0;i<5;i++)picture([villager.body,hero.body]);assert.equal(F.figures(),0);assert.deepEqual([...F.meet(hero.body).shown].slice(0,4),was.slice(0,4),'she looks as she did');
 F.enter(air({rain:1}));picture([villager.body,hero.body]);assert.equal(F.wetOf(villager.skeleton).rain,1);F.forgetAll();
});
test('the hero\'s cape, whose corners are new in every picture, takes its places from its own coordinates; a sword does not',()=>{
 F.forgetAll();F.enter(air({rain:1}));const a=somebody(),sheet=updatable=>({name:'cape',parent:a.joints[0],skeleton:null,worldMatrixFromCache:Matrix.Identity(),geometry:{extend:{minimum:{y:0},maximum:{y:1}}},isDisposed:()=>false,getVertexBuffer:()=>({isUpdatable:()=>updatable}),getVerticesData:k=>k==='position'?[-.5,1.3,0,.5,1.3,0,-.5,.3,.2,.5,.3,.2]:[.4,.42,.5,.42,.4,.5,.5,.5]});picture([a.body]);
 const cape=sheet(true),f=F.meet(cape);assert.ok(f===F.meet(a.body));const s=F.shapeOf(f,cape);assert.equal(s[3],3);assert.ok(Math.abs(s[0]-10)<1e-3&&Math.abs(s[1]-.42)<1e-6&&s[2]>12&&s[2]<13.5,[...s].join(' '));assert.ok(F.shapeOf(f,sheet(false))[0]<0);
 // whose corners stand in the world: hung on nothing, it says whose it is, or it is his who stands in it; a flag far off is nobody's
 const b=somebody();b.go(4,0,4);picture([a.body,b.body]);const free=(o,at=0)=>({...sheet(true),parent:null,metadata:{characterStyleGroup:'player',...o},worldMatrixFromCache:Matrix.Translation(at,0,at)});
 assert.ok(F.meet(free({hangsOn:b.joints[0]}))===F.meet(b.body));assert.ok(F.meet(free({}))===F.meet(a.body));assert.ok(F.meet(free({},4))===F.meet(b.body));assert.ok(F.meet(free({},9))===null);assert.ok(F.meet({...free({}),metadata:{}})===null);
 // before a map is known nobody is given up as a thing
 F.enter(null);const early=free({hangsOn:null});for(let i=0;i<600;i++){assert.ok(F.meet(early)===null);F.update(DT);}F.enter(air({rain:1}));picture([a.body]);assert.ok(F.meet(early)===F.meet(a.body));F.forgetAll();
});
test('out of the picture he costs nothing and dries on; thrown away, nothing of him is left behind',()=>{
 F.forgetAll();const w={rain:1};F.enter({...air(),rain:()=>w.rain});const a=somebody(),b=somebody();for(let i=0;i<60;i++)picture([a.body,b.body]);assert.equal(F.figures(),2);
 w.rain=0;for(let i=0;i<60*70;i++)picture([a.body]);assert.equal(F.figures(),1,'b is not worked on');const seen=F.wetOf(a.skeleton).dry;picture([a.body,b.body]);assert.ok(Math.abs(F.wetOf(b.skeleton).dry-seen)<.05,`${F.wetOf(b.skeleton).dry} ${seen}`);
 b.throwAway();picture([a.body]);for(let i=0;i<10;i++)picture([a.body]);assert.equal(F.figures(),1);
 let gone=new WeakRef(somebody());(()=>{const c=gone.deref();picture([a.body,c.body,c.sword]);assert.equal(F.figures(),2);})();for(let i=0;i<10;i++)picture([a.body]);assert.equal(F.figures(),1);assert.equal(F.figureAt(1),undefined);F.forgetAll();
});
test('who stands in the stream, by a fire, under a roof: asked for each of them where he stands',()=>{
 F.forgetAll();const wader=somebody(),dry=somebody(),map={wading:{of:s=>s===wader.skeleton?{deep:.3,level:.1,spray:0,left:0}:null}};wader.go(5,0,5);dry.go(-5,0,0);
 F.enter({map,rain:()=>1,sun:()=>0,night:()=>0,shelter:(x)=>x<0?1:0,fire:x=>x<0?1:0});for(let i=0;i<60*5;i++)picture([wader.body,dry.body]);
 assert.ok(F.wetOf(wader.skeleton).line>.3);assert.ok(!isWet(F.wetOf(dry.skeleton)));assert.equal(F.meet(dry.body).fire,1);assert.equal(F.meet(wader.body).level,.1);
 // clothes hang heavier, at most by a third
 assert.equal(F.swingOf(dry.skeleton),1);assert.ok(F.swingOf(wader.skeleton)>=2/3-1e-6&&F.swingOf(wader.skeleton)<.8);assert.equal(F.swingOf({}),1);F.forgetAll();
});
test('the switch: off, everybody is dry to look at in the same moment, and on again as he is',()=>{
 F.forgetAll();let share=1;const a=somebody();F.enter({...air({rain:1}),share:()=>share});for(let i=0;i<60;i++)picture([a.body]);const f=F.meet(a.body);assert.ok(f.shown[0]>0);share=0;picture([a.body]);assert.deepEqual([...f.shown.slice(0,4)],[0,0,0,0]);share=1;picture([a.body]);assert.ok(f.shown[0]>0);F.forgetAll();
});
test('eight figures in rain and water cost less than 0.02 ms a frame in the middle',()=>{
 F.forgetAll();const list=Array.from({length:8},()=>somebody()),water={deep:.2,level:0,spray:0,left:0};F.enter({map:{wading:{of:()=>water}},rain:()=>1,sun:()=>.4,night:()=>0,shelter:()=>.2,fire:()=>0});const all=list.map(w=>w.body);for(let i=0;i<4000;i++)picture(all);
 const times=[];for(let i=0;i<1200;i++){for(const m of all)F.meet(m);const t=performance.now();F.update(DT);times.push(performance.now()-t);}times.sort((x,y)=>x-y);console.log('# eight wet figures: '+(times[600]*1000).toFixed(1)+' us in the middle');assert.ok(times[600]<.02,times[600]+' ms');F.forgetAll();
});

test('wet cloth hangs heavier: a cape trails about a third less when soaked, in between when half dry, and to the last bit as before when dry',()=>{
 const trail=swing=>{
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;if(swing)scene.metadata={wetSwing:swing};const root=new TransformNode('r',scene),spine=new TransformNode('mixamorig:Spine2',scene),cape=new TransformNode('cloth_cape',scene);spine.parent=root;spine.position.set(0,1.26,0);cape.parent=spine;cape.position.set(0,.04,-.02);cape.rotationQuaternion=Quaternion.Identity();
  const cloth=createClothTrail(scene,[spine,cape],root,{random:()=>.3}),out=[];let behind=0;for(let i=0;i<150;i++){root.position.z+=2.1/60;cloth.update(1/60);cape.computeWorldMatrix(true);const down=Vector3.Down().rotateByQuaternionToRef(cape.absoluteRotationQuaternion,new Vector3());out.push(cape.rotationQuaternion.x,cape.rotationQuaternion.z);if(i>90)behind=Math.max(behind,-down.z*.24);}engine.dispose();return {behind,out};
 };
 const before=trail(null),dry=trail(()=>1),half=trail(()=>5/6),wet=trail(()=>2/3);assert.deepEqual(dry.out,before.out);assert.ok(wet.behind/dry.behind>.6&&wet.behind/dry.behind<.75,'soaked '+wet.behind/dry.behind);assert.ok(half.behind<dry.behind&&half.behind>wet.behind);
 // it changes while he walks without a jump
 let s=1;const slow=trail(()=>(s=Math.max(2/3,s-.004)));let worst=0;for(let i=2;i<slow.out.length;i++)worst=Math.max(worst,Math.abs(slow.out[i]-slow.out[i-2]));let calm=0;for(let i=2;i<dry.out.length;i++)calm=Math.max(calm,Math.abs(dry.out[i]-dry.out[i-2]));assert.ok(worst<=calm*1.05,worst+' '+calm);
});

// ---- where it is dry
test('the hero\'s cape: soaked, the air lifts it less when he walks and runs; dry, to the last bit as before',()=>{
 const go=(air,pace)=>{const sim=createClothSim({}),put=z=>{for(let c=0;c<CLOTH_COLS;c++){sim.pin[c*3]=(c-(CLOTH_COLS-1)/2)*.083;sim.pin[c*3+1]=1.27;sim.pin[c*3+2]=z;}};sim.setEnvironment({windX:0,windZ:-1,windSpeed:.4,gustiness:.1,flutterBoost:1});put(0);sim.reset(0,0,-1,1);let z=0,lift=0,n=0;for(let i=0;i<300;i++){z+=pace/60;put(z);sim.step(1/60,{backX:0,backY:0,backZ:-1,...air===null?{}:{air}});if(i>150){const o=((CLOTH_ROWS-1)*CLOTH_COLS+(CLOTH_COLS>>1))*3;lift+=Math.atan2(z-sim.pos[o+2],1.27-sim.pos[o+1])*180/Math.PI;n++;}}return {lift:lift/n,all:Float32Array.from(sim.pos)};};
 for(const pace of [1.6,5]){const before=go(null,pace),dry=go(1,pace),half=go(5/6,pace),wet=go(2/3,pace),say=`degrees from hanging at ${pace} m/s: dry ${before.lift.toFixed(1)}, half ${half.lift.toFixed(1)}, soaked ${wet.lift.toFixed(1)}`;console.log(say);assert.deepEqual(dry.all,before.all);assert.ok(wet.lift<before.lift-4&&wet.lift>.5*before.lift&&half.lift<before.lift&&half.lift>wet.lift,say);}
});
test('every place to which the villagers flee is dry by this too, and roofs are where they are drawn',async()=>{
 const town=settlementPlacements('village',villagePlacements()),shelter=createShelter({map:{placements:town}});for(const s of SHELTERS.village)assert.ok(shelter(s.x,s.z)>.8,`${s.id} ${shelter(s.x,s.z).toFixed(2)}`);assert.equal(shelter(3.4,2.2),0,'the plaza');assert.equal(shelter(0,0),1,'under the roof of the well');
 // 160 places among the houses against the drawn triangles overhead
 const spots=[];for(let i=0;i<160;i++)spots.push({x:-15+((i*7.13)%30),z:-12+((i*3.77)%36)});const g=await villageGeometry(town,spots,12);let right=0;const wrong=[];
 for(const p of spots){let over=0;for(let k=0;k<5;k++){const a=k*1.2566,r=k?.22:0;if(g.hit(p.x+Math.sin(a)*r,1.8,p.z+Math.cos(a)*r,0,1,0))over++;}const real=over>=3?1:0,mine=shelter(p.x,p.z)>.5?1:0;if(real===mine)right++;else wrong.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}:${real}`);}
 console.log('# shelter agrees with the models at '+right+' of 160 places');assert.ok(right>=144,right+' of 160, wrong at '+wrong.join(' '));
});
test('new trees shelter by their own crowns, bushes do not; fires are where they burn',()=>{
 const trees=Float32Array.from([0,0,0,.4,4,2,9,0, 20,0,0,.1,1,0,1,3, 40,0,0,.3,3,1,12,4]),shelter=createShelter({map:{placements:[{asset:'tree-01-round-oak',x:60,z:0}]},trees:()=>trees});assert.ok(shelter(1,1)>.95);assert.ok(shelter(3.9,0)<.1);assert.equal(shelter(20,0),0);assert.ok(shelter(40,0)<.2);assert.equal(shelter(60,0),0,'the old tree is not asked when the new ones stand');
 const none=createShelter({map:{placements:[{asset:'tree-01-round-oak',x:60,z:0}]}});assert.ok(none(60,0)>.95);
 const fire=createFires({map:{mapId:'village'},scene:null,named:()=>[{x:0,z:0,r:2}]});assert.equal(fire(0,0,.3),1);assert.equal(fire(0,0,2.4),0);
 // the smith's fire is where his forge lets it glow, and whoever flees from the rain into the smithy dries by it
 const [x,,z]=SMITHY_BENCH.fire.at,glow=worksPoint(SMITHY,x,z),in_=SHELTERS.village.find(s=>s.id==='smithy');assert.ok(Math.hypot(HEARTHS.village[0].x-glow.x,HEARTHS.village[0].z-glow.z)<.01);assert.ok(fire(in_.x,0,in_.z)>.8,'in the smithy '+fire(in_.x,0,in_.z));
});
test('he drips from hem, hands and hair, a wolf from his belly; each place knows how high on him it is',()=>{
 F.forgetAll();F.enter(air({rain:1}));const a=somebody();F.meet(a.body);const f=F.meet(a.body),rows=dripsOf(f,a.skeleton);assert.ok(rows.length>=16&&rows.length%8===0);for(let o=0;o<rows.length;o+=8){assert.ok(rows[o+6]>=0&&rows[o+6]<=1);assert.ok(Math.abs(rows[o+7]/1.64+rows[o+6]-1)<1e-5);}F.forgetAll();
});

// The look on a running map as in v04-look-lifetime.test.js, with this part alone.
function land(){
 const engine=new NullEngine({renderWidth:640,renderHeight:360,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});
 engine.createRawTexture3D=function(data,w,h,d){const t=new InternalTexture(this,10);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture3D=()=>{};
 const camera=new ArcRotateCamera('c',1,1.3,6,new Vector3(0,1.3,0),scene),state={active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:1,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]};scene.metadata={v03Remaster:state};
 const map={mapId:'great-plains',scene,camera,placements:[],terrain:{size:160,subdivisions:80,heightAt:()=>0},lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3()}};return {engine,scene,camera,map,state};
}
const left=o=>o.observers.filter(x=>!x._willBeUnregistered).length,census=s=>({meshes:s.meshes.length,materials:s.materials.length,textures:s.textures.length,nodes:s.transformNodes.length,geometries:s.geometries.length,gone:left(s.onDisposeObservable),before:left(s.onBeforeRenderObservable)});
test('the part on a running map: rain wets, drops fall, the switch hides it at once, and four rounds of maps leave nothing behind',()=>{
 F.forgetAll();const kept=new Map();setupLook({store:{getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v)},search:''});const {engine,scene,camera,map,state}=land(),look=createLook({scene,engine,camera,map,parts:figureParts}),bare=census(scene);
 const who=somebody();let worn=null;camera.position;camera.computeWorldMatrix(true);
 for(let round=0;round<4;round++){
  look.mapChanged();const part=look.parts[0].part,drops=scene.meshes.find(m=>m.name==='look-wet-drops');assert.ok(part&&drops);assert.equal(scene.metadata.wetSwing,F.swingOf);let fell=0;
  for(let i=0;i<240;i++){F.meet(who.body);look.update(1/60);if(drops.isVisible)fell++;}
  assert.ok(F.wetOf(who.skeleton).rain>.1,'round '+round);assert.ok(fell>60,'drops in '+fell+' of 240 pictures');
  change('wet',false);F.meet(who.body);look.update(1/60);assert.ok(!drops.isVisible);assert.equal(F.meet(who.body).shown[0],0);change('wet',true);F.meet(who.body);look.update(1/60);assert.ok(F.meet(who.body).shown[0]>0);
  if(worn)assert.deepEqual(census(scene),worn);worn=census(scene);look.clear();assert.equal(F.figures(),0);assert.deepEqual(census(scene),bare,'round '+round);
 }
 // under the roof of a cave he only dries
 map.mapId='witch-cave';look.mapChanged();const was=F.wetOf(who.skeleton).rain;for(let i=0;i<120;i++){F.meet(who.body);look.update(1/60);}assert.ok(F.wetOf(who.skeleton).rain<=was&&F.wetOf(who.skeleton).dry>0);
 look.dispose();disposeLook();F.forgetAll();engine.dispose();
});

// ---- the paint
test('the shader is made of the same numbers as the arithmetic above, and is one program dry or wet',()=>{
 const {vertex,fragment}=WET_TEXT;assert.ok(vertex.trim().endsWith('}')&&/if\(wetState\.x\+wetState\.z>0\.\)/.test(vertex)&&/^\s*if\(wetState\.x\+wetState\.z>0\.\)/.test(fragment),'dry: not a pixel is touched');
 for(const [k,v] of Object.entries(WHERE)){const text=String(+v.toFixed(5));assert.ok(fragment.includes(text),`${k} ${text}`);}
 // the slow waves and the thin places are worked out for each corner: the same formulas, number by number
 const digits=text=>text.match(/\d*\.\d+/g).map(Number).sort((a,b)=>a-b),inVertex=digits(vertex);for(const f of [lowWave,thinOf])for(const v of digits(String(f)))assert.ok(inVertex.includes(v),f.name+' '+v);
 for(const text of [vertex,fragment])for(const line of text.split('\n')){const c=line.indexOf('//');if(c>=0)assert.ok(!line.slice(c).includes(';'),'the engine cuts at a semicolon in a remark: '+line.trim());assert.ok(!/\bE\b/.test(line));}
 const source=readFileSync(new URL('../src/v03/look/wet-shade.js',import.meta.url),'utf8');assert.ok(!/markAllDefinesAsDirty|_isDirty|prepareDefines/.test(source));
});
test('the noise closes on itself, uses its whole range evenly, and its columns run down',()=>{
 const n=GRAIN,g=grain(),at=(x,y,z,k)=>g[((((z+n)%n)*n+(y+n)%n)*n+(x+n)%n)*4+k];assert.equal(g.length,n*n*n*4);assert.deepEqual(g,grain(),'the same every time');
 for(const k of [0,1,3]){let low=0;for(let i=k;i<g.length;i+=4)if(g[i]<128)low++;assert.ok(Math.abs(low/(n*n*n)-.5)<.02);}
 const step=(k,dx,dy)=>{let s=0;for(let z=0;z<n;z+=3)for(let y=0;y<n;y++)for(let x=0;x<n;x++)s+=Math.abs(at(x+dx,y+dy,z,k)-at(x,y,z,k));return s/(n*n*Math.ceil(n/3));};assert.ok(step(0,1,0)>2.2*step(0,0,1),`columns ${step(0,1,0).toFixed(1)} ${step(0,0,1).toFixed(1)}`);
 const seam=[0,1,3].map(k=>{let s=0,m=0;for(let z=0;z<n;z++)for(let y=0;y<n;y++){s+=Math.abs(at(n,y,z,k)-at(n-1,y,z,k));m+=Math.abs(at(9,y,z,k)-at(8,y,z,k));}return s/m;});for(const v of seam)assert.ok(v<1.8,'a seam '+v);
});
// The painted sheets, main colours (look-lab/G1/palette.mjs): what is skin on whom.
const SHEET={'elena-head-painted-unlit':{skin:[[246,201,187],[247,204,190],[249,203,188],[235,186,173],[214,165,150]],not:[[234,206,202],[226,196,191],[218,185,179],[210,172,166],[198,158,152]]},'elena-body':{skin:[],not:[[239,214,203],[229,200,189],[215,186,174],[150,117,111],[121,91,83]]},'innkeeper-head':{skin:[[214,155,118],[201,145,110]],not:[[112,79,66],[93,62,50],[132,93,76]]},farmer:{skin:[],not:[[219,188,158],[122,99,73]]},
 'herbalist-head':{skin:[[253,215,182],[250,204,168]],not:[[222,179,133],[225,183,140],[188,142,101],[134,98,84]]},herbalist:{skin:[],not:[[235,218,203],[142,117,150]]},'elder-head':{skin:[[249,205,172],[240,192,161],[227,177,147]],not:[[192,179,173],[208,195,189],[172,155,148]]},'chief-head':{skin:[[186,133,103]],not:[[98,77,67],[83,63,54]]},merchant:{skin:[],not:[[216,198,181],[105,79,73]]},
 'chief-son-head':{skin:[[206,156,125],[192,144,115]],not:[[87,67,56],[68,55,48]]},'joachim-head':{skin:[[236,184,153]],not:[[102,68,55],[83,54,44]]},'village-guard':{skin:[[218,156,114],[202,140,100]],not:[[185,166,142],[83,50,31]]},'village-boy':{skin:[[218,168,141]],not:[[94,51,32]]},'village-girl':{skin:[[225,180,149]],not:[[89,72,30]]},'valtan-head':{skin:[[187,132,100]],not:[[110,109,110],[89,87,86]]},'driver-head':{skin:[[221,173,137]],not:[[116,101,77]]},'rika-head':{skin:[[246,204,187],[234,181,161]],not:[[128,102,97],[101,79,74]]},'rika-body':{skin:[[243,206,193]],not:[[229,213,210],[164,124,110]]},
 'tripo_material_f320c64c-098f-4874-9b27-c818ced7cc49':{skin:[[205,182,184]],not:[[111,68,88],[87,63,69]]}};
test('skin is told from hair and cloth on every painted sheet of the cast, by the shader\'s own rule',()=>{
 const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},isSkin=(name,rgb)=>{const [c,v,,red]=skinOf(name),[r,g,b]=rgb.map(x=>Math.sqrt((x/255)**2.2)),rb=r-b;return smooth(-.02,.02,rb/Math.max(r,.02)-c-.2*(1-r))*smooth(v-.055,v+.055,r)*smooth(.34,.46,(r-g)/Math.max(rb,.004))*(1-smooth(red,red+.1,(r-g)/Math.max(rb,.004)));};
 for(const [name,{skin,not}] of Object.entries(SHEET)){for(const c of skin)assert.ok(isSkin(name,c)>.9,`${name} skin ${c}: ${isSkin(name,c).toFixed(2)}`);for(const c of not)assert.ok(isSkin(name,c)<.3,`${name} not skin ${c}: ${isSkin(name,c).toFixed(2)}`);}
 // who wears plates
 assert.deepEqual(['joachim-body','village-guard','tripo_mat_e3ca34a3-5ee1','elena-body','farmer'].map(n=>skinOf(n)[4]),[1,1,1,0,0]);
 assert.equal(skinOf('elena-head-painted-unlit')[2],1);assert.equal(skinOf('elena-body')[2],0);assert.ok(FACE_NAMES.test('elena / face-painted-unlit')&&FACE_NAMES.test('joachim / lids-painted-unlit')&&FACE_NAMES.test('V6_Face_Web_Colour')&&!FACE_NAMES.test('elena-head-painted-unlit')&&!FACE_NAMES.test('Hair_Clean_v2'));
});
// lines of the shader itself, read as arithmetic: what is tested is what is drawn
const line=(text,name,args)=>{const m=new RegExp(`(?:float )?${name}=(.+?);`).exec(text);assert.ok(m,name);return new Function('smoothstep','abs','max',...args,'return '+m[1]).bind(null,(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},Math.abs,Math.max);};
test('an eye keeps its white, its amber and its red; auburn hair is hair, and a chestnut horse has no eye as large as its head',()=>{
 const rule=line(WET_TEXT.fragment,'wetEye',['wetFur','wetHead','wetS','wetTint','wetHue']),eye=([R,G,B],fur=false)=>{const [r,g,b]=[R,G,B].map(x=>Math.sqrt((x/255)**2.2)),rb=r-b;return rule(fur,1,{r,g,b},rb/Math.max(r,.02),(r-g)/Math.max(rb,.004));};
 for(const c of [[250,248,247],[222,172,62],[206,40,48]])assert.ok(eye(c)>.8,`eye ${c}: ${eye(c).toFixed(2)}`);
 for(const c of [[132,70,40],[150,80,46],[176,92,56],[112,60,34],[222,179,133],[246,204,187]])assert.ok(eye(c)<.12,`no eye ${c}: ${eye(c).toFixed(2)}`);
 for(const c of [[176,92,56],[250,248,247],[222,172,62]])assert.equal(eye(c,true),0);
});
test('drops run over face, neck and arms, and nowhere else',()=>{
 const bare=line(WET_TEXT.vertex,'vWetBare',['wetWay','wetOut']);
 // the first match is the zero it begins with: ask for the one that is reckoned
 const own=line(WET_TEXT.vertex.slice(WET_TEXT.vertex.indexOf('vWetBare=max')),'vWetBare',['wetWay','wetOut']);assert.equal(bare(0,0),0);
 for(const [way,out] of [[.06,0],[.12,0],[.155,0],[.30,.08],[.44,.40]])assert.equal(own(way,out),1,`${way} ${out}`);for(const [way,out] of [[.19,0],[.26,0],[.35,.01],[.5,0],[.62,0],[.8,0]])assert.equal(own(way,out),0,`${way} ${out}`);
 assert.match(WET_TEXT.fragment,/float wetNear=[^;]*vWetBare/);
});
test('a cape with shaders of its own is as wet as she who wears it; parts of silver stay as they are; dry, nothing is added to a pixel',()=>{
 const COMMON='precision highp float;uniform vec3 lamp;',cloth=[COMMON+'varying vec3 vP;void main(){gl_Position=vec4(0.);}',COMMON+'varying vec3 vP;varying vec4 vM;void main(){vec3 c=vec3(1.);gl_FragColor=vec4(c,1.);}'],fur=['precision highp float;attribute vec4 mark;uniform mat4 world;varying vec3 vN;varying vec3 vA;void main(){vec3 p=vec3(0.);gl_Position=world*vec4(p,1.);}',COMMON+'varying vec3 vN;varying vec3 vA;const vec3 LINE=vec3(.5);void main(){float t=vA.x;vec3 c=vec3(1.);gl_FragColor=vec4(c,1.);}'];
 const [cv,cf]=WET_CAPE.text('rika-fur-cape',...cloth),[fv,ff]=WET_CAPE.text('rika-cape-fur',...fur);assert.equal(cv,cloth[0]);assert.deepEqual(WET_CAPE.text('rika-cape-hare','a','b'),['a','b']);
 for(const t of [cf,fv])assert.ok(t.indexOf('precision')<t.indexOf('uniform vec4 wet;')&&t.indexOf('float wetHere(')<t.indexOf('void main()'));for(const t of [fv,ff])assert.match(t,/varying float vWet;/);
 // every change carries the factor that is nothing when dry
 assert.match(cf,/1\.\+\.10\*wetC\)\*\(1\.-\.30\*wetC\)/);assert.match(ff,/\.42\*vWet\*.*c\*=1\.-vWet\*/);assert.match(fv,/p\.y-=\.011\*vWet\*/);assert.match(cf,/if\(wet\.x\+wet\.z<=0\.\)return 0\.;/);for(const v of [WHERE.soft,WHERE.start,WHERE.way,WHERE.front,WHERE.late,WHERE.full,WHERE.edge,WHERE.first,WHERE.sink])assert.ok(cf.includes(String(v).replace(/^0/,''))||cf.includes(String(v)),String(v));
 assert.throws(()=>WET_CAPE.text('rika-fur-cape','void main(){}','void main(){discard;}'),/has changed/);assert.throws(()=>WET_CAPE.text('rika-cape-fur','x','y'));
 // the numbers: hers, in the material's own keeping, and the same objects every time
 F.forgetAll();const w=somebody(),set={},m={setVector4(n,v){set[n]=v;},setVector2(n,v){set[n]=v;}};F.enter(air({rain:1}));for(let i=0;i<120;i++)picture([w.body],.1);WET_CAPE.bind(m,w.joints[0]);const first=set.wet;assert.ok(first.x>.3&&first.z===0&&Math.abs(set.wetOn.y-1.64)<.02,JSON.stringify(set));
 for(let i=0;i<60;i++)picture([w.body],.1);WET_CAPE.bind(m,w.joints[0]);assert.equal(set.wet,first);WET_CAPE.bind(m,null);assert.equal(first.x+first.z,0);F.forgetAll();
});
test('the hook in the figures\' paint does nothing until it is set, and the switch has its words in five languages',()=>{
 setFigureOver(null);for(const lang of ['ko','en','ja','vi','zh']){const w=LOOK_WORDS[lang].wet;assert.ok(w?.length===2&&w.every(s=>s.length>1),lang);}
});
