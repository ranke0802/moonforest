// Wet in rain and water, and dry again (0.4, 2026-12-30; the author: "물에 들어가거나 비에 젖으면 자연스럽게 젖도록 하고 싶음", "일정 시간 지나면 마르고").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WET,WHERE,dropAt,dryingPace,isWet,leap,openSky,settle,snowAt,step,wetAt,wetState} from '../src/v03/look/wet.js';
import {BODY,mouthOf,readBody,readBodyNow} from '../src/v03/look/wet-body.js';
import * as F from '../src/v03/look/wet-figures.js';
import {HEARTHS,createFires,createShelter} from '../src/v03/look/wet-shelter.js';
import {SMITHY_BENCH} from '../src/v03/forge-smithy.js';
import {SMITHY,worksPoint} from '../src/v03/village-works.js';
import {createDrops,dripsOf} from '../src/v03/look/wet-drops.js';
import {CLOSE,FACE_NAMES,GRAIN,LATER,TILE,WET_TEXT,fall,grain,skinOf} from '../src/v03/look/wet-shade.js';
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
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {Bone} from '@babylonjs/core/Bones/bone.js';
import {createClothTrail} from '../src/v03/cloth-trail.js';
import {CLOTH_COLS,CLOTH_ROWS,createClothSim} from '../src/v03/cape-cloth-sim.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {createLook} from '../src/v03/look/index.js';
import {change,disposeLook,setupLook} from '../src/v03/look/options.js';
import figureParts from '../src/v03/look/figures-index.js';

const DT=1/60,sky=o=>({...openSky(),...o}),run=(s,o,seconds)=>{const q=sky(o);for(let t=0;t<seconds-1e-9;t+=DT)step(s,q,DT);return s;},until=(s,o,done,most=900)=>{const q=sky(o);let t=0;while(!done(s)&&t<most){step(s,q,DT);t+=DT;}return t;},soaked=()=>Object.assign(wetState(),{rain:1.1,fresh:1});
// Places on somebody as wet-body.js reads them: open above, an upright side on the ridge and in the depth of a fold, a hem, what lies under cape and belt.
const CROWN={way:.03,e:1,tuck:.1,h:1.6},SHOULDER={way:.17,e:.95,tuck:.1,h:1.36,fold:.35},SIDE={way:.55,e:.5,tuck:.2,h:.74},RIDGE={...SIDE,fold:.1},DEPTH={...SIDE,e:.36,fold:.9},HEM={way:.78,e:.42,tuck:.35,hem:.9,h:.36},UNDER={way:.36,e:.05,tuck:.9,h:1.05},BOOT={way:.93,e:.4,h:.12};
// A piece of cloth of a hand and a half, a place every three millimetres, asked in the two noises just as the paint asks them.
const NOISE=grain(),FALLS=fall(),ask=(D,x,y,z)=>{const n=GRAIN,X=x*n-.5,Y=y*n-.5,Z=z*n-.5,a=Math.floor(X),b=Math.floor(Y),c=Math.floor(Z),u=X-a,v=Y-b,w=Z-c,o=[0,0,0,0];for(let i=0;i<8;i++){const g=(i&1?u:1-u)*(i&2?v:1-v)*(i&4?w:1-w),at=((((c+(i>>2))%n+n)%n*n+((b+(i>>1&1))%n+n)%n)*n+((a+(i&1))%n+n)%n)*4;for(let k=0;k<4;k++)o[k]+=g*D[at+k]/255;}return o;};
const PIECE=80,piece=(z0=.13,x0=-.12,y0=.5)=>{const list=[];for(let j=0;j<PIECE;j++)for(let i=0;i<PIECE;i++){const x=(x0+i*.003)*TILE,y=(y0+j*.003)*TILE,z=z0*TILE,k=CLOSE/TILE,N=ask(NOISE,x,y,z),D=ask(FALLS,(.8*y+.6*z)*k,(-.8*x+.36*y-.48*z)*k,(-.6*x-.48*y+.64*z)*k);list.push({column:N[0],thread:N[1],patch:N[3],b1:D[0]*3-LATER*D[1]*D[1],o1:D[1],b2:D[2]*3-LATER*D[3]*D[3],o2:D[3]});}return list;};
const CLOTH=[piece(),piece(-.21,.02,.31)].flat(),over=(s,p)=>CLOTH.map(n=>wetAt(s,{...p,...n})),mean=(s,p)=>{const v=over(s,p);return v.reduce((a,b)=>a+b,0)/v.length;},share=(v,limit=.4)=>v.filter(x=>x>limit).length/v.length;
// islands of what is (or is not) wet in the first piece: how large each is, in places
const islands=(v,is)=>{const seen=new Uint8Array(PIECE*PIECE),out=[];for(let i=0;i<seen.length;i++){if(seen[i]||!is(v[i]))continue;let n=0;const todo=[i];seen[i]=1;while(todo.length){const k=todo.pop(),x=k%PIECE,y=k/PIECE|0;n++;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b,o=Y*PIECE+X;if(X<0||Y<0||X>=PIECE||Y>=PIECE||seen[o]||!is(v[o]))continue;seen[o]=1;todo.push(o);}}out.push(n);}return out;};

test('rain on linen: single drops of half a centimetre to a good one first, sharp and dark, each grows wider, softer and paler; an even damp from above; at ten seconds the upper third is nearly even, below there are still single spots (the author, 13:45; main, 14:26)',()=>{
 const s=run(wetState(),{rain:1},.8),first=over(s,SHOULDER),spots=islands(first,v=>v>.3),wide=spots.map(n=>2*Math.sqrt(n/Math.PI)*3).sort((a,b)=>a-b);assert.ok(share(first,.3)>.01&&share(first,.3)<.22,'wet after .8 s '+share(first,.3));assert.ok(spots.length>=14,'spots '+spots.length);assert.ok(wide[wide.length*.85|0]<=13&&wide.at(-1)<26,'millimetres '+wide.map(w=>w.toFixed(0)));
 // one drop: its middle and its rim, young and old
 const edge=age=>{let o=0;while(dropAt(age,o)>.5*dropAt(age,0)&&o<1.2)o+=.005;return o;},soft=age=>{let a=0,b=0;while(dropAt(age,a)>.8*dropAt(age,0)&&a<1.2)a+=.005;while(dropAt(age,b)>.2*dropAt(age,0)&&b<1.4)b+=.005;return b-a;};
 assert.ok(edge(3)/edge(.2)>1.35&&edge(3)/edge(.2)<3,'grows '+edge(3)/edge(.2));assert.ok(soft(4)>2*soft(.4),'rim '+soft(.4)+' '+soft(4));assert.ok(dropAt(.5,0)>.9&&dropAt(5,0)<.65&&dropAt(5,0)>.4&&dropAt(.5,.3)<dropAt(.5,0));assert.equal(dropAt(-.1,0),0);
 assert.ok(Math.abs(dropAt(4,.6,1)-dropAt(4,.6,0))>.1&&Math.abs(dropAt(.5,.3,1)-dropAt(.5,.3,0))<1e-9,'drawn out along the threads as it ages');
 const rows=[1,3,6,10,16,25.5].map(t=>{const q=run(wetState(),{rain:1},t);return [SHOULDER,SIDE,HEM,UNDER].map(p=>mean(q,p));});for(let k=0;k<4;k++)for(let i=1;i<6;i++)assert.ok(rows[i][k]>=rows[i-1][k]-1e-6,'more with every second');
 console.log('# rain, shoulder/side/hem/under the cape at 1, 3, 6, 10, 16, 25 s: '+rows.map(r=>r.map(v=>v.toFixed(2)).join('/')).join('  '));
 const spread=(q,p)=>{const v=over(q,p),m=v.reduce((a,b)=>a+b,0)/v.length;return Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length);},ten=run(wetState(),{rain:1},10);assert.ok(rows[3][0]>.75&&spread(ten,SHOULDER)<.05,'shoulders at ten '+rows[3][0]+' '+spread(ten,SHOULDER));assert.ok(rows[3][1]<.6&&spread(ten,{...SIDE,way:.66,h:.55})>.1,'below still spots '+spread(ten,{...SIDE,way:.66,h:.55}));
 // two or three tones side by side
 const tones=over(run(wetState(),{rain:1},7),{...SIDE,way:.66,h:.55});assert.ok(share(tones,.55)>.02&&tones.filter(v=>v>.25&&v<.5).length/tones.length>.12&&tones.filter(v=>v<.15).length/tones.length>.12);
 assert.ok(rows[3][3]<.15&&rows[4][3]<.5,'under the cape');assert.ok(rows[5].slice(0,3).every(v=>v>.9),'soaked');
 // a light rain keeps the single drops longer, a downpour passes that stage in three or four seconds
 const even=o=>until(wetState(),o,q=>wetAt(q,{...SHOULDER,b1:9,o1:1,b2:9,o2:1})>.6,200),full=even({rain:1}),light=even({rain:.35}),heavy=even({rain:2.4});assert.ok(light>2.4*full&&heavy<4&&heavy>1.5,`even after ${light.toFixed(1)}, ${full.toFixed(1)}, ${heavy.toFixed(1)} s`);const gone=until(wetState(),{rain:1},q=>q.rain>=1);assert.ok(gone>=20&&gone<=30);
});
test('no bright islands with hard edges (main, 12:53): what is late grows damp before the wet closes over it',()=>{
 const steep=v=>{let most=0;for(let i=0;i<PIECE*(PIECE-1);i++)if(i%PIECE<PIECE-1)most=Math.max(most,Math.abs(v[i]-v[i+1]),Math.abs(v[i]-v[i+PIECE]));return most;},say=[];
 for(const [p,from] of [[SHOULDER,8],[SIDE,16],[HEM,20]])for(let t=from;t<=26;t+=2){const v=over(run(wetState(),{rain:1},t),p).slice(0,PIECE*PIECE),lo=Math.min(...v),hi=Math.max(...v),edge=steep(v);say.push(`${t}s ${lo.toFixed(2)}..${hi.toFixed(2)} ${edge.toFixed(2)}`);assert.ok(edge<.24,`${t} s: over three millimetres ${edge.toFixed(2)}`);assert.ok(lo>.45*hi,`${t} s: ${lo.toFixed(2)} beside ${hi.toFixed(2)}`);}
 console.log('# least..most, steepest over 3 mm: '+say.join(', '));
});
test('it creeps down in tongues; the depth of a fold and what lies under cape and belt take it last; wool takes and gives it half as fast; leather in blotches',()=>{
 const s=run(wetState(),{rain:1},12),front=column=>{let way=.1;while(way<1&&wetAt(s,{...UNDER,tuck:.2,e:.02,way,column})>.3)way+=.005;return way;};const [dry,wet]=[front(.05),front(.95)];assert.ok(wet-dry>.10&&wet-dry<.34,`tongues of ${((wet-dry)*1.64).toFixed(2)} m`);
 for(const t of [6,10,14]){const q=run(wetState(),{rain:1},t);assert.ok(mean(q,RIDGE)>mean(q,DEPTH));assert.ok(mean(q,SIDE)>mean(q,UNDER)+(t>8?.2:.08),`${t} s ${mean(q,SIDE)} ${mean(q,UNDER)}`);}
 const half=p=>until(wetState(),{rain:1},q=>mean(q,p)>.5,60),linen=half(SHOULDER),wool=half({...SHOULDER,wool:1});assert.ok(wool/linen>1.3&&wool/linen<2.2,`half wet after ${linen.toFixed(1)} s, wool ${wool.toFixed(1)}`);
 const hide=over(run(wetState(),{rain:1},7),{...SIDE,way:.66,hide:1}).slice(0,PIECE*PIECE),blots=islands(hide,v=>v>.4);assert.ok(blots.length<14&&Math.max(...blots)>90,'blotches '+blots);assert.equal(wetAt(run(wetState(),{rain:1},3),{...SIDE,hide:1,b1:0,o1:0,patch:.9}),0,'no single drops on leather');
});
test('a roof or a thick crown keeps it off: nobody gets wet under it, and he who was wet begins to dry',()=>{
 assert.ok(!isWet(run(wetState(),{rain:1,cover:1},120)));assert.ok(run(wetState(),{rain:1,cover:.97},60).rain<.1,'under a crown');
 const s=run(soaked(),{rain:1,cover:1},40);assert.ok(s.dry>.04&&s.dry<.3,'under the roof '+s.dry);
});
test('water: wet at once up to where it stands, creeps up to 3 to 8 cm above, higher in the folds, darkest below; the head stays dry; who rolls in it is wet higher up',()=>{
 const s=run(wetState(),{deep:.33},.25);assert.ok(s.line>.33&&s.line<.35,'at once '+s.line);run(s,{deep:.33},8);assert.ok(mean(s,BOOT)>.99);assert.equal(mean(s,CROWN),0);
 const edge=(fold,column)=>{let h=.2;while(wetAt(s,{way:.8,h,fold,column})>.25)h+=.001;return h-.33;},all=[0,.5,1].flatMap(f=>[.1,.5,.9].map(c=>edge(f,c)));assert.ok(Math.min(...all)>-.012&&Math.max(...all)<.095,all.map(v=>v.toFixed(3)).join(' '));assert.ok(edge(1,.5)-edge(0,.5)>.03&&edge(.5,.5)>.03&&edge(.5,.5)<.06);
 assert.ok(wetAt(s,{way:.8,h:.30})>.95&&wetAt(s,{way:.78,h:.36})<.75,'paler upwards');
 run(s,{deep:.33,spray:1},.4);assert.ok(mean(s,SHOULDER)>.5,'rolled: shoulders '+mean(s,SHOULDER));assert.ok(s.line>.5);
});
const LINEN=[CROWN,SHOULDER,RIDGE,SIDE,DEPTH,HEM,UNDER,BOOT],dryAfter=o=>until(soaked(),o,s=>LINEN.every(p=>[0,.5,1].every(t=>wetAt(s,{...p,patch:t,thread:t,column:t})<.015)));
test('drying as laundry does: linen in the sun a minute and a half to two, half as long again in the shade, twice at night, a third by a fire; upper, outer, single cloth first, hems, belt and folds last',()=>{
 const sun=dryAfter({sun:1}),shade=dryAfter({}),night=dryAfter({night:1}),fire=dryAfter({fire:1}),run_=dryAfter({sun:1,speed:4});console.log(`# dry after: sun ${sun.toFixed(0)} s, shade ${shade.toFixed(0)}, night ${night.toFixed(0)}, by a fire ${fire.toFixed(0)}`);
 assert.ok(sun>=90&&sun<=125,'sun '+sun);assert.ok(shade/sun>1.35&&shade/sun<1.6);assert.ok(night/sun>1.8&&night/sun<2.25);assert.ok(fire/sun>.28&&fire/sun<.48,'fire '+fire/sun);assert.ok(run_<sun);
 const s=run(soaked(),{sun:1},48),[shoulder,ridge,depth,hem,under]=[SHOULDER,RIDGE,DEPTH,HEM,UNDER].map(p=>mean(s,p));assert.ok(shoulder<ridge&&ridge<depth&&depth<hem+.05&&hem>ridge+.2&&under>shoulder+.2,'after 48 s '+[shoulder,ridge,depth,hem,under].map(v=>v.toFixed(2)));
 // what is wet shrinks and grows paler
 let was=2,most=2;for(const t of [30,20,20]){run(s,{sun:1},t-10);const v=over(s,HEM),a=share(v,.12),m=Math.max(...v);assert.ok(a<=was&&m<=most+1e-6);was=a;most=m;}
 // wool twice as long
 const wool=until(soaked(),{sun:1},q=>wetAt(q,{...SIDE,wool:1})<.02),linen=until(soaked(),{sun:1},q=>wetAt(q,SIDE)<.02);assert.ok(wool/linen>1.5&&wool/linen<2.2,'wool '+wool/linen);
 // legs that have waded
 const l=run(wetState(),{deep:.33},8),legs=until(l,{sun:1},q=>!isWet(q));assert.ok(legs>=60&&legs<=130,'legs '+legs);
 // at the very end nothing is left that would vanish at once
 for(const o of [soaked(),Object.assign(wetState(),{line:.4})]){let last=0;const q=sky({});while(isWet(o)){last=Math.max(...[...LINEN,{...HEM,wool:1,hem:1,tuck:1,fold:1}].flatMap(p=>[0,.5,1].map(t=>wetAt(o,{...p,column:t,patch:t,thread:t}))));step(o,q,DT);}assert.ok(last<.02,'left at the end '+last);}
});
test('it never jumps, whatever comes after what: rain, roof, stream, roll, fire, rain again over somebody half dry',()=>{
 const s=wetState(),story=[[{rain:1},9],[{rain:1,cover:1},20],[{rain:.4},12],[{deep:.3},4],[{deep:.3,spray:1},.5],[{deep:.1},3],[{},30],[{rain:1},6],[{fire:1},25],[{rain:1},3],[{},420]],places=LINEN.flatMap(p=>[.2,.5,.8].map(t=>({...p,column:t,patch:1-t,thread:t,b1:t*2,o1:t*.6,b2:1.5-t,o2:.3}))),before=places.map(()=>0);let worst=0;   // what stands under water is wet at once: that is not a jump, one does not see it
 for(const [o,seconds] of story){const q=sky(o);for(let t=0;t<seconds;t+=DT){step(s,q,DT);places.forEach((p,i)=>{const v=wetAt(s,p);if(!(o.deep>0&&p.h<o.deep+(o.spray?.4:.1)))worst=Math.max(worst,Math.abs(v-before[i]));before[i]=v;});for(const v of Object.values(s))assert.ok(v>=0&&v<=2.0001&&Number.isFinite(v));}}
 assert.ok(!isWet(s));assert.ok(worst<.35,'the largest step from one picture to the next '+worst);
 const calm=wetState();let most=0;const q=sky({rain:1});let was=places.map(()=>0);for(let t=0;t<26;t+=DT){step(calm,q,DT);places.forEach((p,i)=>{const v=wetAt(calm,p);most=Math.max(most,Math.abs(v-was[i]));was[i]=v;});}assert.ok(most<.25,'a drop appears within an eighth of a second: '+most);
});
test('out of sight for a while is the same as looked at; met for the first time in the rain he is wet already',()=>{
 const a=run(soaked(),{},50),b=leap(soaked(),sky({}),50);assert.ok(Math.abs(a.dry-b.dry)<.03,`${a.dry} ${b.dry}`);
 assert.equal(settle(wetState(),sky({rain:1})).rain,2);assert.ok(!isWet(settle(soaked(),sky({rain:1,cover:1}))));assert.ok(!isWet(settle(soaked(),sky({}))));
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
 here={rain:1};picture([hero.body,villager.body,out.body]);assert.equal(F.wetOf(out.skeleton).rain,2,'somebody first met in the rain');
 // a saved game: everybody as if he had stood here
 here={rain:0};F.begin();assert.ok(!isWet(F.wetOf(hero.skeleton))&&!isWet(F.wetOf(out.skeleton)));F.forgetAll();
});
test('drawn behind the picture of a journey, before the weather there is known, he is not taken for dry',()=>{
 F.forgetAll();const villager=somebody(),hero=somebody();F.enter(air({rain:1}));picture([hero.body]);picture([hero.body]);const was=[...F.meet(hero.body).shown];F.enter(null);for(let i=0;i<5;i++)picture([villager.body,hero.body]);assert.equal(F.figures(),0);assert.deepEqual([...F.meet(hero.body).shown].slice(0,4),was.slice(0,4),'she looks as she did');
 F.enter(air({rain:1}));picture([villager.body,hero.body]);assert.equal(F.wetOf(villager.skeleton).rain,2);F.forgetAll();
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
 // clothes hang heavier: soaked they keep six tenths of their swing
 assert.equal(F.swingOf(dry.skeleton),1);assert.ok(F.swingOf(wader.skeleton)>=1-WET.heavy-1e-6&&F.swingOf(wader.skeleton)<.8);assert.equal(F.swingOf({}),1);F.forgetAll();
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
 // in winter the broad crowns are bare and let nearly all through, firs hold what they held
 const bare=createShelter({map:{placements:[]},trees:()=>trees,winter:()=>1}),oaks=[{asset:'tree-01-round-oak',x:60,z:0},{asset:'tree-02-slender-pine',x:80,z:0}],old=createShelter({map:{placements:oaks},winter:()=>1});assert.ok(shelter(0,0)>.9&&bare(0,0)>.1&&bare(0,0)<.2,'bare '+bare(0,0));assert.ok(old(60,0)<.2&&old(80,0)>.9,'old '+old(60,0)+' '+old(80,0));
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
 const {vertex,fragment,names}=WET_TEXT;assert.ok(vertex.trim().endsWith('}')&&/if\(wetState\.x\+wetState\.y\+wetState\.z>0\.\)/.test(vertex)&&/^\s*if\(wetState\.x\+wetState\.y\+wetState\.z>0\.\)/.test(fragment),'dry: not a pixel is touched');
 for(const [k,v] of Object.entries(WHERE)){if(k==='curve')continue;const text=String(+(k==='reach'?3*v:k==='small'?1-v:v).toFixed(5));assert.ok((fragment+names).includes(text),`${k} ${text}`);}
 // a figure whose net has not been read has no such buffer, and WebGL gives 0,0,0,1 for it: then his facing decides
 assert.match(vertex,/wetMask\.w>\.995/);
 for(const text of [vertex,fragment,names])for(const line of text.split('\n')){const c=line.indexOf('//');if(c>=0)assert.ok(!line.slice(c).includes(';'),'the engine cuts at a semicolon in a remark: '+line.trim());assert.ok(!/\bE\b/.test(line));}
 const source=readFileSync(new URL('../src/v03/look/wet-shade.js',import.meta.url),'utf8');assert.ok(!/markAllDefinesAsDirty|_isDirty|prepareDefines/.test(source));
});
test('snow settles on who stands in it within a minute, less on who walks, hardly on who runs; a short turn throws it off; under a roof it is gone in twenty seconds and has left him damp',()=>{
 const s=run(wetState(),{snow:1},20);assert.ok(s.snow>.3&&s.snow<.45,'20 s '+s.snow);run(s,{snow:1},35);assert.ok(s.snow>.95&&s.snow<=1,'55 s '+s.snow);assert.ok(s.rain<=WET.least+1e-6,'hardly damp in the cold '+s.rain);
 const half=run(wetState(),{snow:.5},50);assert.ok(half.snow>.33&&half.snow<.5,'a light fall '+half.snow);
 const walks=run({...s},{snow:1,speed:1.4},60),runs=run({...s},{snow:1,speed:3.6},4);assert.ok(walks.snow>.7&&walks.snow<.85,'walks '+walks.snow);assert.ok(runs.snow<.3&&runs.snow>.1,'runs '+runs.snow);
 const turned={...s};step(turned,sky({snow:1,shake:1}),DT);assert.ok(turned.snow<.45,'turned '+turned.snow);
 const roof={...s},t=until(roof,{cover:1,snow:1},q=>q.snow===0);assert.ok(t>14&&t<24,'gone after '+t);assert.ok(roof.rain>.5&&roof.rain<=WET.most+1e-6,'damp '+roof.rain);assert.ok(mean(roof,SHOULDER)>.5&&mean(roof,SHOULDER)>mean(roof,HEM),'on the shoulders most');
 const fire={...s};assert.ok(until(fire,{fire:1},q=>q.snow===0)<14);const rain={...s};run(rain,{rain:1},20);assert.ok(rain.snow===0&&rain.rain>.8);
 // it stays a while in the open when no more falls; then he dries as from rain
 const open={...s};run(open,{},60);assert.ok(open.snow>.5&&open.snow<.9,'after a minute '+open.snow);assert.ok(until(open,{sun:1},q=>q.snow===0&&!isWet(q),2000)<900,'dry again');
 for(const o of [{snow:1},{cover:1},{snow:1,speed:3.6}]){let q={...s},was=q.snow;for(let i=0;i<600;i++){step(q,sky(o),DT);assert.ok(Math.abs(q.snow-was)<.01&&q.snow>=0&&q.snow<=1&&Number.isFinite(q.rain),'jumps');was=q.snow;}}
 assert.equal(settle(wetState(),sky({snow:1,cover:1})).snow,0);assert.ok(settle(wetState(),sky({snow:1})).snow>.4);const away=leap(wetState(),sky({snow:1}),300),there=run(wetState(),{snow:1},300);assert.ok(Math.abs(away.snow-there.snow)<.1);
});
test('snow lies on what is open above and faces up: single flakes first, then heaps with gaps; nothing under a cape, on a wall, on what hangs down',()=>{
 const white=(snow,p)=>{const v=CLOTH.map(n=>snowAt({snow},{...p,...n}));return [v.filter(x=>x>.5).length/v.length,v];},top={e:1,up:1},[thin]=white(.15,top),[some]=white(.4,top),[most]=white(.7,top),[all]=white(1,top);
 console.log('# white on the crown at .15 .4 .7 1: '+[thin,some,most,all].map(v=>v.toFixed(2)).join(' '));assert.ok(thin>.02&&thin<.22,'flakes '+thin);assert.ok(some>thin&&some<.7,'some '+some);assert.ok(most>some);assert.ok(all>.82);
 const flakes=islands(white(.12,top)[1],v=>v>.5).map(n=>2*Math.sqrt(n/Math.PI)*3).sort((a,b)=>a-b);assert.ok(flakes.length>=5&&flakes[flakes.length*.8|0]<12,'millimetres '+flakes.map(v=>v.toFixed(0)));
 assert.ok(white(1,{e:.95,up:.75})[0]>white(1,{e:.95,up:.4})[0]);assert.equal(white(1,{e:.05,up:1})[0],0);assert.equal(white(1,{e:1,up:0})[0],0);assert.equal(white(1,{e:1,up:-.8})[0],0);assert.equal(white(0,top)[0],0);assert.ok(white(1,{e:.4,up:.2})[0]<.12,'an upright side');
});
test('the picture of the drops: two layers, each drop with its own time and its middle; most have come within the first dozen seconds on an open place, small ones three times as many',()=>{
 const f=fall(),n=GRAIN;assert.deepEqual(f,fall());const mids=[0,0];for(let i=0;i<f.length;i+=4)for(let k=0;k<2;k++)if(f[i+k*2+1]<60)mids[k]++;assert.ok(mids[0]>100&&mids[1]>100);
 for(const k of [0,2]){const when=[];for(let i=0;i<f.length;i+=4)if(f[i+k+1]<200)when.push(f[i+k]/85);when.sort((a,b)=>a-b);assert.ok(when[when.length*.5|0]>.4&&when[when.length*.5|0]<1.3,'half of them by '+when[when.length*.5|0]);assert.ok(when[when.length*.1|0]<.4&&when.at(-1)<=3);}
 // it closes on itself
 let seam=0,mid=0;for(let z=0;z<n;z++)for(let y=0;y<n;y++){const o=(z*n+y)*n;seam+=Math.abs(f[(o+n-1)*4+3]-f[o*4+3]);mid+=Math.abs(f[(o+9)*4+3]-f[(o+8)*4+3]);}assert.ok(seam/mid<1.4,'a seam '+seam/mid);
});
// A figure of paper: a pleated skirt open below, a cape over its upper half, a sleeve.
function paper(){
 const net=(rows,cols,at,arm=0)=>{const p=[],i=[];for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++)p.push(...at(r/rows,c/cols));for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const a=r*(cols+1)+c,b=a+1,d=a+cols+1,e=d+1;i.push(a,b,d,b,e,d);}
  const n=new Float32Array(p.length);for(let t=0;t<i.length;t+=3){const [a,b,c]=[i[t]*3,i[t+1]*3,i[t+2]*3],x=[0,1,2].map(k=>p[b+k]-p[a+k]),y=[0,1,2].map(k=>p[c+k]-p[a+k]),q=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];for(const o of [a,b,c])for(let k=0;k<3;k++)n[o+k]+=q[k];}for(let k=0;k<n.length;k+=3){const l=Math.hypot(n[k],n[k+1],n[k+2])||1;n[k]/=l;n[k+1]/=l;n[k+2]/=l;}
  return {p:Float32Array.from(p),n,i:Uint32Array.from(i),arm:new Uint8Array(p.length/3).fill(arm)};};
 const T=Math.PI*2,skirt=net(60,160,(v,u)=>{const r=.12+.22*v+.012*v*Math.cos(u*T*16);return [Math.cos(u*T)*r,1.1-.8*v,Math.sin(u*T)*r];}),cape=net(24,60,(v,u)=>{const r=.03+.30*Math.min(1,v*1.4);return [Math.cos(u*T)*r,1.40-.40*v*v-.06*v,Math.sin(u*T)*r];}),sleeve=net(20,24,(v,u)=>[.22+.45*v,1.34+Math.cos(u*T)*.05,Math.sin(u*T)*.05],1);
 return {parts:[skirt,cape,sleeve],unit:1,floor:0,tall:1.64};
}
test('what his own net tells: rain comes to what lies open, folds and hems are found, cape and brim keep off; water runs down to the lowest places and lets go there',()=>{
 const o=paper(),b=readBodyNow(o),at=(k,want)=>{const {p,n}=o.parts[k],m=b.mask[k],out=[0,0,0,0];let c=0;for(let v=0;v<p.length/3;v++)if(want(p[v*3],p[v*3+1],p[v*3+2],n[v*3+1])){for(let j=0;j<4;j++)out[j]+=m[v*4+j]/255;c++;}assert.ok(c>8,'corners '+c);return out.map(v=>v/c);};
 const top=at(1,(x,y)=>y>1.33),wall=at(0,(x,y)=>y>.4&&y<.6),under=at(0,(x,y)=>y>.98),hem=at(0,(x,y)=>y<.31),middle=at(0,(x,y)=>y>.45&&y<.55);
 assert.ok(top[0]>.8&&wall[0]>.2&&wall[0]<.7&&under[0]<.12,'rain '+[top,wall,under].map(v=>v[0].toFixed(2)));assert.ok(hem[2]>.8&&middle[2]<.1,'hem '+hem[2]+' '+middle[2]);assert.ok(under[3]>wall[3]+.2,'tucked away '+under[3]+' '+wall[3]);
 // ridges and depths of the sixteen pleats
 const {p}=o.parts[0],m=b.mask[0];let ridge=0,a=0,deep=0,c=0;for(let v=0;v<p.length/3;v++){const y=p[v*3+1];if(y>.36&&y<.6){const k=Math.cos(Math.atan2(p[v*3+2],p[v*3])*16);if(k>.8){ridge+=m[v*4+1];a++;}else if(k<-.8){deep+=m[v*4+1];c++;}}}assert.ok(deep/c>ridge/a+70,`folds ${(ridge/a).toFixed(0)} ${(deep/c).toFixed(0)}`);
 assert.ok(b.runs.length>=4&&b.runs.every(r=>r.length>=BODY.long&&r.high>r.low),b.runs.length+' runs');assert.ok(b.ends.some(e=>e.part===0&&e.height<.33)&&b.ends.some(e=>e.part===1&&e.height<.97));for(const e of b.ends)assert.ok(e.corner<o.parts[e.part].p.length/3&&e.water>0);
 // in small pieces it is the same as at one go, and there are enough places to stop
 const g=readBody(paper());let n=0,r;do{r=g.next();n++;}while(!r.done);assert.deepEqual(r.value.mask,b.mask);assert.ok(n>30,'pieces '+n);
});
// The paper figure on a skeleton of three joints in a scene.
function standing(scene,like=null){
 const o=paper(),skeleton=new Skeleton('s','s',scene),root=new TransformNode('root',scene),names=['mixamorig:Hips','mixamorig:Head','mixamorig:LeftArm'],nodes=names.map(n=>{const t=new TransformNode(n,scene);t.parent=root;return t;});names.forEach((n,i)=>new Bone(n,skeleton,null,Matrix.Identity()).linkTransformNode(nodes[i]));
 const meshes=o.parts.map((q,k)=>{if(like){const m=like.meshes[k].clone('c'+k,root,true);m.skeleton=skeleton;return m;}const m=new Mesh('part'+k,scene),d=new VertexData(),n=q.p.length/3;d.positions=q.p;d.normals=q.n;d.indices=q.i;d.matricesIndices=new Float32Array(n*4).map((_,i)=>i%4?0:k===2?2:0);d.matricesWeights=new Float32Array(n*4).map((_,i)=>i%4?0:1);d.applyToMesh(m);m.skeleton=skeleton;m.parent=root;return m;});
 skeleton.prepare();for(const m of meshes)m.computeWorldMatrix(true);return {meshes,skeleton,root,nodes,parts:o.parts};
}
test('a figure\'s net is read once for all who share it, beside the picture in a worker, or in small pieces without one; until then he gets wet by facing alone',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),orders=[];let ended=0;F.forgetAll();
 F.readBeside(()=>({onmessage:null,postMessage(m){orders.push(m);setTimeout(()=>this.onmessage?.({data:{id:m.id,read:readBodyNow(m.order)}}),5);},terminate(){ended++;}}));F.enter(air({rain:1}));
 const a=standing(scene),wait=async(done,most=400)=>{for(let i=0;i<most&&!done();i++){picture(a.meshes);await new Promise(r=>setTimeout(r,1));}};picture(a.meshes);const f=F.meet(a.meshes[0]);assert.equal(f.body,null);assert.ok(F.readingOn());
 await wait(()=>f.body);assert.ok(f.body&&f.body.runs.length>=4&&f.body.ends.length%16===0,'read');assert.equal(orders.length,1);assert.equal(ended,1,'the worker is let go when nobody waits');assert.ok(!F.readingOn());
 for(const m of a.meshes)for(const kind of ['wetMask','wetRun']){const b=m.geometry.getVertexBuffer(kind);assert.ok(b&&b.getSize()===4&&b.normalized,kind);}
 // the answer is that of the net itself, and an end is carried by the joints of its corner
 const e=f.body.ends;for(let o=0;o<e.length;o+=16){assert.ok(Math.abs(e[o+8]+e[o+9]+e[o+10]+e[o+11]-1)<1e-6);assert.ok(e[o+12]<e[o+3]);}
 // somebody else in the same clothes: known at once
 const b=standing(scene,a);picture([...a.meshes,...b.meshes]);assert.equal(F.meet(b.meshes[0]).body,f.body);assert.equal(orders.length,1);
 // no worker: between the pictures, a little each time
 F.readBeside(null);const c=standing(scene);let pictures=0,longest=0;picture(c.meshes);const g=F.meet(c.meshes[0]);while(!g.body&&pictures<4000){const t=performance.now();picture(c.meshes);longest=Math.max(longest,performance.now()-t);pictures++;}assert.ok(g.body,'read in '+pictures+' pictures');assert.deepEqual(g.body.runs,f.body.runs);assert.ok(pictures>3);
 // at once, behind a curtain
 const d=standing(scene);picture(d.meshes);F.readAll();assert.ok(F.meet(d.meshes[0]).body);console.log(`# a net of paper read in ${pictures} pictures without a worker, the longest ${longest.toFixed(1)} ms here`);
 // a worker that cannot start: it is read here all the same
 F.readBeside(()=>{const w={postMessage(){setTimeout(()=>w.onerror?.({}),1);},terminate(){}};return w;});const h=standing(scene),say=console.warn;console.warn=()=>{};picture(h.meshes);const k=F.meet(h.meshes[0]);for(let i=0;i<4000&&!k.body;i++){picture(h.meshes);if(i%5===0)await new Promise(r=>setTimeout(r,1));}console.warn=say;assert.ok(k.body);
 F.readBeside(null);F.forgetAll();engine.dispose();
});
test('runs go down one at a time and a few together, a drop lets go where one ends; more fall when he turns short; never more than twelve of his in the air',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);F.forgetAll();F.readBeside(null);let rain=1;F.enter(air({more:{rain:()=>rain}}));const a=standing(scene),ends=[];picture(a.meshes);F.readAll();const f=F.meet(a.meshes[0]);assert.ok(f.body);F.whenRunEnds((who,end)=>{assert.equal(who,f);ends.push(end);});
 Object.assign(f.state,{rain:1.2,fresh:1});let most=0,any=0;for(let i=0;i<60*40;i++){picture(a.meshes);const on=[...f.heads].slice(0,13).filter(h=>h>=0).length;most=Math.max(most,on);any+=on;}assert.ok(most<=7&&any/2400>1,`at most ${most}, ${(any/2400).toFixed(1)} on average`);assert.ok(ends.length>=4&&ends.every(e=>e>=0&&e<f.body.ends.length/16),'ends '+ends);
 // the rain is over: fewer and fewer, after half a minute none begins
 rain=0;for(let i=0;i<60*45;i++)picture(a.meshes);assert.ok([...f.heads].slice(0,13).every(h=>h<0),'still running '+[...f.heads].slice(0,13));
 F.whenRunEnds(null);F.forgetAll();engine.dispose();
});
test('drops of the soaked one are in the air most of the time, a few at once, never more than twelve; they fall free before they land, and none hangs or rises',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1.3,3,new Vector3(0,1,0),scene);camera.computeWorldMatrix(true);F.forgetAll();F.readBeside(null);
 const light={glsl:'',names:[],samplers:[],wear(){}},drops=createDrops({scene,light,map:{},ground:()=>1});F.enter(air({more:{rain:()=>1}}));const a=standing(scene);picture(a.meshes);F.readAll();const f=F.meet(a.meshes[0]);assert.ok(f.body);
 for(let o=0,e=f.body.ends;o<e.length;o+=16){assert.ok(e[o+12]>=0&&e[o+12]<e[o+3],'lands below where it lets go');assert.ok(e[o+14]%1<=Math.max(...BODY.push)+1e-6&&e[o+14]<5);}
 Object.assign(f.state,{rain:1.2,fresh:1,dry:0});let sum=0,most=0;for(let i=0;i<900;i++){picture(a.meshes);drops.update(1/60,1);sum+=drops.flying;most=Math.max(most,drops.flying);}assert.ok(sum/900>=1.5&&sum/900<=8,`${(sum/900).toFixed(1)} on average`);assert.ok(most<=12,'most '+most);
 drops.dispose();F.whenRunEnds(null);F.forgetAll();engine.dispose();
});
test('snow on a figure goes to the paint in the number that tells how dry he is, and only with its own switch',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);F.forgetAll();F.readBeside(null);let white=1,share=1;F.enter(air({more:{snow:()=>1,white:()=>white,share:()=>share}}));const a=standing(scene);picture(a.meshes);const f=F.meet(a.meshes[0]);f.state.snow=0;f.state.rain=0;f.state.dry=0;for(let i=0;i<60*20;i++)picture(a.meshes);
 const read=()=>[Math.floor(f.shown[1]*.25)*.004,f.shown[1]-4*Math.floor(f.shown[1]*.25)];assert.ok(Math.abs(read()[0]-f.state.snow)<.003&&Math.abs(read()[1]-f.state.dry)<1e-4,read()+' '+f.state.snow+' '+f.state.dry);assert.ok(f.state.snow>.3);
 share=0;picture(a.meshes);assert.ok(f.shown[1]>=4,'the switch for wet leaves the snow');white=0;picture(a.meshes);assert.deepEqual([...f.shown].slice(0,4),[0,0,0,0]);share=1;f.state.rain=.4;f.state.dry=.2;picture(a.meshes);assert.ok(f.shown[1]<1&&f.shown[0]>.3);
 F.forgetAll();engine.dispose();
});
test('the mouth is found two fingers below the tip of the nose, not at the hair over the forehead; on an animal it is the tip of the muzzle',()=>{
 const p=[],head=[];for(let i=0;i<=60;i++){const y=1.36+i*.004,z=y<1.385?.09:y<1.40?.10:y<1.412?.115:y<1.43?.095:.14;for(const x of [-.02,0,.02]){p.push(x,y,z-Math.abs(x)*.4);head.push(1);}}p.push(0,1.41,.4);head.push(0);
 const m=mouthOf({parts:[{p,head}],unit:1,floor:0,tall:1.6});assert.equal(m.part,0);assert.ok(Math.abs(p[m.corner*3])<1e-9&&p[m.corner*3+1]>1.36&&p[m.corner*3+1]<1.402,'height '+p[m.corner*3+1]);
 const w=mouthOf({parts:[{p,head}],unit:1,floor:0,tall:1.6,fur:true});assert.equal(p[w.corner*3+2],.14);assert.equal(mouthOf({parts:[{p,head:null}],unit:1,floor:0,tall:1.6}),null);
});
test('breath in the cold: one small cloud with every breath, sooner after a run; none in summer, in a talk, right before the eye, or from somebody who lies',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',Math.PI/2,1.3,4,new Vector3(0,1.3,0),scene);camera.computeWorldMatrix(true);F.forgetAll();F.readBeside(null);let cold=1,talk=null;
 const light={glsl:'',names:[],samplers:[],wear(){}},drops=createDrops({scene,light,map:{},cold:()=>cold,talks:()=>talk});F.enter(air({more:{}}));const a=standing(scene);picture(a.meshes);F.readAll();const f=F.meet(a.meshes[0]);assert.equal(f.body.mouth,null,'he of paper has no head');assert.equal((()=>{for(let i=0;i<600;i++){picture(a.meshes);drops.update(DT,1,1);}return drops.breaths;})(),0);
 f.body.mouth=Float32Array.of(0,1.42,.12,0, 1,0,0,0, 1,0,0,0);
 const count=seconds=>{let n=0,had=drops.breaths;for(let i=0;i<seconds*60;i++){picture(a.meshes);drops.update(DT,1,1);const now=drops.breaths;if(now>had)n+=now-had;had=now;}return n;};
 const rest=count(40);assert.ok(rest>=9&&rest<=13,'in 40 s '+rest);f.effort=1;f.speed=0;const after=count(12);assert.ok(after>=5&&after<=8,'just after a run '+after);
 count(30);talk={x:.3,z:1};assert.equal(count(12),0,'in a talk');talk=null;cold=0;count(3);assert.equal(count(12),0,'summer');cold=1;camera.radius=1.2;camera.computeWorldMatrix(true);camera.getViewMatrix(true);assert.equal(count(12),0,'right before the eye');
 drops.dispose();F.whenRunEnds(null);F.forgetAll();engine.dispose();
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
 'chief-son-head':{skin:[[206,156,125],[192,144,115]],not:[[87,67,56],[68,55,48]]},'joachim-head':{skin:[[236,184,153]],not:[[102,68,55],[83,54,44]]},'village-guard':{skin:[[218,156,114],[202,140,100]],not:[[185,166,142],[83,50,31]]},'village-boy':{skin:[[218,168,141]],not:[[94,51,32]]},'village-girl':{skin:[[225,180,149]],not:[[89,72,30]]},'valtan-head':{skin:[[187,132,100]],not:[[110,109,110],[89,87,86]]},'driver-head':{skin:[[221,173,137]],not:[[116,101,77]]},'rika-head':{skin:[[246,204,187],[234,181,161],[248,207,197],[253,221,211],[249,218,209]],not:[[128,102,97],[101,79,74],[139,111,103]]},'rika-body':{skin:[[243,206,193],[248,220,212],[249,221,217],[253,224,217]],not:[[229,213,210],[164,124,110],[224,209,206],[232,217,213],[221,205,201],[218,201,198]]},
 'tripo_material_f320c64c-098f-4874-9b27-c818ced7cc49':{skin:[[205,182,184]],not:[[111,68,88],[87,63,69]]}};
test('skin is told from hair and cloth on every painted sheet of the cast, by the shader\'s own rule',()=>{
 const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},isSkin=(name,rgb)=>{const [c,v,,red]=skinOf(name),[r,g,b]=rgb.map(x=>Math.sqrt((x/255)**2.2)),rb=r-b;return smooth(-.02,.02,rb/Math.max(r,.02)-c-.2*(1-r))*smooth(v-.055,v+.055,r)*smooth(.34,.46,(r-g)/Math.max(rb,.004))*(1-smooth(red,red+.1,(r-g)/Math.max(rb,.004)));};
 for(const [name,{skin,not}] of Object.entries(SHEET)){for(const c of skin)assert.ok(isSkin(name,c)>.9,`${name} skin ${c}: ${isSkin(name,c).toFixed(2)}`);for(const c of not)assert.ok(isSkin(name,c)<.3,`${name} not skin ${c}: ${isSkin(name,c).toFixed(2)}`);}
 // who wears plates
 assert.deepEqual(['joachim-body','village-guard','tripo_mat_e3ca34a3-5ee1','elena-body','farmer'].map(n=>skinOf(n)[4]),[1,1,1,0,0]);
 // bare legs under a short skirt: hers alone
 for(const [n,from] of [['rika-body-painted-unlit',46],['elena-body-painted-unlit',80]]){const v=skinOf(n)[5];assert.equal(Math.floor(v),from);assert.ok(v%1>.04&&v%1<.07);}assert.deepEqual(['elena-head','joachim-body','village-girl','farmer'].map(n=>skinOf(n)[5]),[0,0,0,0]);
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
 const m=/vWetWay=vec4\(wetWay,wetP\.y,(max\(.+?\)\)),wetRun/.exec(WET_TEXT.vertex);assert.ok(m);const own=line('bare='+m[1]+';','bare',['wetWay','wetOut']);
 for(const [way,out] of [[.06,0],[.12,0],[.155,0],[.30,.08],[.44,.40]])assert.equal(own(way,out),1,`${way} ${out}`);for(const [way,out] of [[.19,0],[.26,0],[.35,.01],[.5,0],[.62,0],[.8,0]])assert.equal(own(way,out),0,`${way} ${out}`);
 assert.match(WET_TEXT.fragment,/float wetNear=[^;]*vWetWay\.z/);
});
test('a cape with shaders of its own is as wet as she who wears it; parts of silver stay as they are; dry, nothing is added to a pixel',()=>{
 const COMMON='precision highp float;uniform vec3 lamp;',cloth=[COMMON+'varying vec3 vP;void main(){gl_Position=vec4(0.);}',COMMON+'varying vec3 vP;varying vec4 vM;void main(){vec3 c=vec3(1.);gl_FragColor=vec4(c,1.);}'],fur=['precision highp float;attribute vec4 mark;uniform mat4 world;varying vec3 vN;varying vec3 vA;void main(){vec3 p=vec3(0.);vec4 w=world*vec4(p,1.);gl_Position=w;}',COMMON+'varying vec3 vN;varying vec3 vA;const vec3 LINE=vec3(.5);void main(){float t=vA.x,q=vA.y,lot=vA.z;vec3 col=vec3(1.);gl_FragColor=vec4(col,1.);}'];/* (as they stand in rika-new/page/src/fur-cape/: v04-rika-new-cloak.test.js asks the real ones) */
 const [cv,cf]=WET_CAPE.text('rika-fur-cape',...cloth),[fv,ff]=WET_CAPE.text('rika-cape-fur',...fur);assert.equal(cv,cloth[0]);assert.deepEqual(WET_CAPE.text('rika-cape-hare','a','b'),['a','b']);
 for(const t of [cf,fv])assert.ok(t.indexOf('precision')<t.indexOf('uniform vec4 wet;')&&t.indexOf('float wetHere(')<t.indexOf('void main()'));for(const t of [fv,ff])assert.match(t,/varying float vWet;/);
 // every change carries the factor that is nothing when dry
 assert.match(cf,/1\.\+\.10\*wetC\)\*\(1\.-\.30\*wetC\)/);assert.match(ff,/\.42\*vWet\*.*col\*=1\.-vWet\*/);assert.match(fv,/p\.y-=\.011\*vWet\*/);assert.match(cf,/if\(wet\.x\+wet\.z<=0\.\)return 0\.;/);for(const v of [WHERE.creep,WHERE.from,WHERE.ahead,WHERE.behind,WHERE.through,WHERE.first,WHERE.below,WHERE.edge,WHERE.fade])assert.ok(cf.includes(String(v).replace(/^0/,''))||cf.includes(String(v)),String(v));
 assert.throws(()=>WET_CAPE.text('rika-fur-cape','void main(){}','void main(){discard;}'),/has changed/);assert.throws(()=>WET_CAPE.text('rika-cape-fur','x','y'));
 // the numbers: hers, in the material's own keeping, and the same objects every time
 F.forgetAll();const w=somebody(),set={},m={setVector4(n,v){set[n]=v;},setVector2(n,v){set[n]=v;}};F.enter(air({rain:1}));for(let i=0;i<120;i++)picture([w.body],.1);WET_CAPE.bind(m,w.joints[0]);const first=set.wet;assert.ok(first.x>.3&&first.z===0&&Math.abs(set.wetOn.y-1.64)<.02,JSON.stringify(set));
 for(let i=0;i<60;i++)picture([w.body],.1);WET_CAPE.bind(m,w.joints[0]);assert.equal(set.wet,first);WET_CAPE.bind(m,null);assert.equal(first.x+first.z,0);F.forgetAll();
});
test('the hook in the figures\' paint does nothing until it is set, and the switch has its words in five languages',()=>{
 setFigureOver(null);for(const lang of ['ko','en','ja','vi','zh']){const w=LOOK_WORDS[lang].wet;assert.ok(w?.length===2&&w.every(s=>s.length>1),lang);}
});
