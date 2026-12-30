// Light, colour and the governor of the new look (src/v03/look/sky-*.js): what they promise in numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GRADE_SIZE,fillGrade,gradeColour,gradeFor} from '../src/v03/look/sky-grade.js';
import {forgetSamples} from '../src/v03/look/sky-final.js';
import {canvasPicture,givePicture} from '../src/v03/look/sky-canvas.js';
import {LADDER,createGovernor} from '../src/v03/look/sky-governor.js';
import {TILE,tilePixels} from '../src/v03/look/sky-tile.js';
import {LOOK_LIGHT_GLSL,LOOK_SAMPLERS,LOOK_UNIFORMS,bare} from '../src/v03/look/sky-glsl.js';
import {LOOK_TITLE,LOOK_WORDS} from '../src/v03/look/look-words.js';
import {LOOK_IDS} from '../src/v03/look/options.js';
import {LANGUAGES} from '../src/v03/i18n.js';

const at=(g,r,gr,b)=>gradeColour(g,r/255,gr/255,b/255,[0,0,0]).map(v=>v*255),far=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
test('the colour table: skin hardly moves by day, the yellow of the greens gives way, black and white stay',()=>{
 for(const hour of [9,12,15])for(const mapId of ['great-plains','village','monster-forest']){
  const g=gradeFor({hour,mapId,season:'summer'});
  for(const skin of [[242,206,190],[226,180,160],[250,224,212],[205,160,140]])assert.ok(far(at(g,...skin),skin)<7,`${mapId} ${hour} ${skin} -> ${at(g,...skin).map(Math.round)}`);
  const leaf=[129,138,70],now=at(g,...leaf);assert.ok(now[2]-now[1]>leaf[2]-leaf[1]+3,'greens are less yellow: '+now.map(Math.round));
  assert.ok(far(at(g,0,0,0),[0,0,0])<6);assert.ok(far(at(g,255,255,255),[255,255,255])<4);
 }
});
test('brighter stays brighter in every table, and hours run into each other without a jump',()=>{
 for(let h=0;h<24;h+=.5)for(const season of ['spring','summer','autumn','winter']){const g=gradeFor({hour:h,season});let was=-1;for(let v=0;v<=255;v+=5){const c=at(g,v,v,v),l=.2126*c[0]+.7152*c[1]+.0722*c[2];assert.ok(l>=was-.01,`${h} ${v}`);was=l;}}
 for(let h=0;h<24;h+=.1){const a=gradeFor({hour:h}),b=gradeFor({hour:h+.1});assert.ok(far(at(a,120,130,80),at(b,120,130,80))<2.5,String(h));}
 const n=GRADE_SIZE,whole=fillGrade(gradeFor({}),new Uint8Array(n*n*n*4)),parts=new Uint8Array(n*n*n*4);for(let i=0;i<n;i+=4)fillGrade(gradeFor({}),parts,i,i+4);assert.deepEqual(parts,whole);
});
test('the governor takes the dearest first, never turns anything off, and gives back slowly',()=>{
 const pace={},options={setPace:(id,v)=>{pace[id]=v;}},g=createGovernor({options});
 for(let i=0;i<300;i++)g.sample(16.7,{spent:9});assert.equal(g.step,0);
 for(let i=0;i<60;i++)g.sample(19.5,{spent:9});assert.ok(g.step>=1);assert.equal(pace.ao,1);
 for(let i=0;i<3000;i++)g.sample(28,{spent:9});assert.equal(g.step,LADDER.length);assert.ok(Object.values(pace).every(v=>v<=3));
 let first=g.step;for(let i=0;i<700;i++)g.sample(16.7,{spent:8});assert.ok(g.step<first&&g.step>=first-2);
 // one hitch, a pause and a rest at 30 frames say nothing
 const quiet=createGovernor({options});quiet.sample(900);quiet.sample(16.7,{active:false});for(let i=0;i<200;i++)quiet.sample(33.4,{target:33.3,spent:9});assert.equal(quiet.step,0);
 quiet.dispose();assert.ok(Object.values(pace).every(v=>v===0));
});
test('a phone that saves power or is hot starts leaner and never goes fuller than that',()=>{
 const pace={},g=createGovernor({options:{setPace:(id,v)=>{pace[id]=v;}}});g.floor=6;assert.equal(g.step,6);assert.equal(pace.mirror,2);for(let i=0;i<4000;i++)g.sample(16.6,{spent:6});assert.equal(g.step,6);
 g.floor=0;for(let i=0;i<4000;i++)g.sample(16.6,{spent:6});assert.ok(g.step<6);
});
test('a step that has to be taken again is waited for longer',()=>{
 const g=createGovernor({options:{setPace(){}}}),late=()=>{for(let i=0;i<45;i++)g.sample(19.6,{spent:8});},calmUntilLower=()=>{const from=g.step;let ms=0;while(g.step>=from&&ms<4e5){g.sample(16.6,{spent:8});ms+=16.6;}return ms;};
 late();const one=calmUntilLower();late();const two=calmUntilLower();assert.ok(two>one*1.6,`${one} ${two}`);
});
test('the leaf pattern lets through just the share it is asked for',()=>{
 const p=tilePixels();assert.equal(p.length,TILE*TILE*4);for(const share of [.1,.3,.5,.8]){let n=0;for(let i=1;i<p.length;i+=4)if(p[i]/255>1-share)n++;assert.ok(Math.abs(n/(TILE*TILE)-share)<.012,`${share} ${n/(TILE*TILE)}`);}
});
test('the text of the shaders names what it uses, and holds no remarks (Babylon cuts them at semicolons)',()=>{
 for(const name of [...LOOK_UNIFORMS,...LOOK_SAMPLERS])assert.match(LOOK_LIGHT_GLSL,new RegExp('uniform (highp vec4|sampler2D) '+name+';'));assert.ok(!LOOK_LIGHT_GLSL.includes('//'));assert.equal(bare('a;// b; c\nd'),'a;\nd');
});
test('twelve switches have a name and a line in every language of the game',()=>{
 for(const {id} of LANGUAGES){assert.equal(LOOK_TITLE[id].length,4);assert.deepEqual(Object.keys(LOOK_WORDS[id]).sort(),[...LOOK_IDS].sort());for(const key of LOOK_IDS)for(const word of LOOK_WORDS[id][key])assert.ok(word.length>0&&word.length<90);}
});
test('the samples and the depth of the picture are given up at the right moment, and only of that picture',()=>{
 const log=[],gl={FRAMEBUFFER:'fb',READ_FRAMEBUFFER:'read',COLOR_ATTACHMENT0:'c0',DEPTH_ATTACHMENT:'d',DEPTH_STENCIL_ATTACHMENT:'ds',invalidateFramebuffer:(target,list)=>log.push('forget '+target+' '+list.join())};
 class Engine{constructor(){this._gl=gl;this._currentFramebuffer=null;}resolveFramebuffer(t){log.push('resolve '+t.name);}}
 const engine=new Engine(),mine={name:'mine',_MSAAFramebuffer:'many',_framebuffer:'one',_generateDepthBuffer:true,_generateStencilBuffer:true},other={name:'other',_MSAAFramebuffer:'x',_generateDepthBuffer:true},end=forgetSamples(engine,()=>mine);
 engine._currentFramebuffer='many';engine.resolveFramebuffer(mine);assert.deepEqual(log.splice(0),['forget fb ds','resolve mine','forget read c0']);
 engine._currentFramebuffer='x';engine.resolveFramebuffer(other);assert.deepEqual(log.splice(0),['resolve other']);
 // one sample a pixel: nothing to resolve, the depth is still given up; another picture bound: nothing is touched before the resolve
 mine._MSAAFramebuffer=null;mine._generateStencilBuffer=false;engine._currentFramebuffer='one';engine.resolveFramebuffer(mine);assert.deepEqual(log.splice(0),['forget fb d','resolve mine']);
 engine._currentFramebuffer='else';engine.resolveFramebuffer(mine);assert.deepEqual(log.splice(0),['resolve mine']);
 end();assert.equal(Object.hasOwn(engine,'resolveFramebuffer'),false);engine.resolveFramebuffer(mine);assert.deepEqual(log,['resolve mine']);
 assert.equal(typeof forgetSamples({_gl:{}},()=>null),'function');
});
test('what is drawn straight into the canvas passes through the picture with the samples, and only then',()=>{
 const log=[],gl={READ_FRAMEBUFFER:'read',DRAW_FRAMEBUFFER:'draw',FRAMEBUFFER:'fb',COLOR_BUFFER_BIT:'colour',NEAREST:'near',bindFramebuffer:(t,f)=>log.push('bind '+t+' '+f),blitFramebuffer:(...a)=>log.push('copy '+a.slice(4,8).join())};
 const engine={_gl:gl,getRenderWidth:()=>800,getRenderHeight:()=>400,restoreDefaultFramebuffer:()=>log.push('canvas'),bindFramebuffer:t=>log.push('into '+t.name),unBindFramebuffer:t=>log.push('out of '+t.name)};
 canvasPicture(engine)(true);assert.deepEqual(log.splice(0),['canvas'],'without the look: as it was');
 const picture={name:'picture',_framebuffer:'one',width:800,height:400},back=givePicture(engine,()=>picture);
 canvasPicture(engine)(true);assert.deepEqual(log.splice(0),['into picture','out of picture','bind read one','bind draw null','copy 0,0,800,400','bind fb null']);
 canvasPicture(engine)(false);assert.deepEqual(log.splice(0),['into picture','out of picture'],'not ready yet: the canvas stays as it is');
 picture.width=640;canvasPicture(engine)(true);assert.deepEqual(log.splice(0),['canvas'],'the window has just changed its size');picture.width=800;back();canvasPicture(engine)(true);assert.deepEqual(log,['canvas']);
});
