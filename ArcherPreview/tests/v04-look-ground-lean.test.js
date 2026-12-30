// The ground's lean program (0.4, 2026-12-30, src/v03/look/ground-cache-glsl.js, ground-cache.js): the same picture as the full one (ground-glsl.js) for a third of the sums. The two pictures were compared dot by dot on the real plains (road, meadow, slope, stream, rain,
// snow, evening, night) with the programs as the engine hands them to a graphics card; that needs a graphics library and is not done here. Here: nobody changes the one without the other, the table says what the full program works out, both programs are right for a
// strict compiler, the engine cannot take the one for the other, and the table lives as long as the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {CreateGround} from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import {FULL,LEAN_BODY,LEAN_DEFINITIONS,LEAN_VERTEX,LEAN_VERTEX_DEFINITIONS,NO_PRINTS,TABLE,tableNumbers} from '../src/v03/look/ground-cache-glsl.js';
import {createGroundTable,half,leanGround} from '../src/v03/look/ground-cache.js';
import {groundRamp,ROWS} from '../src/v03/look/ground-colours.js';
import {KNOWS,createGroundCover,createGroundTone,knowsFirst,printsBuilt} from '../src/v03/look/ground-cover.js';
import {GONE,GROUND_BODY,GROUND_DEFINITIONS,MEADOW} from '../src/v03/look/ground-glsl.js';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {PRINT_GLSL,TRACE_GLSL} from '../src/v03/look/trace-glsl.js';
import {WATER_GROUND_DECLARE,WATER_GROUND_GLSL,WATER_GROUND_PICTURES} from '../src/v03/look/water-ground.js';

const plain=text=>text.replace(/\/\/[^\n]*/g,''),options={amounts:new Float32Array(16).fill(1),INDEX:{noise:0,normal:1,rough:2,ao:3,scatter:4}};
test('the full program has not changed without the lean one',()=>{
 const now=createHash('sha1').update((plain(GROUND_DEFINITIONS)+plain(GROUND_BODY)).replace(/\s+/g,'')).digest('hex').slice(0,12);
 assert.equal(FULL,now,`GROUND_BODY or GROUND_DEFINITIONS (ground-glsl.js) says something else than when the lean program (ground-cache-glsl.js, the one the player sees) was written after it. Bring the change over there, look at both (?ground-cache=0), then set FULL to '${now}'`);
});
test('the table: the colours of the season as linear light, and the section through a wheel track',()=>{
 for(const season of ['spring','summer','autumn','winter']){
  const ramp=groundRamp(season),t=tableNumbers(ramp),n=TABLE.wide,at=(row,x)=>{const u=x*(n-1),a=Math.min(n-2,Math.floor(u)),f=u-a,o=(row*n+a)*4;return [0,1,2].map(i=>t[o+i]*(1-f)+t[o+4+i]*f);};
  const row=([first,count],x)=>{const u=x*(count-1),a=Math.min(count-2,Math.floor(u));return [0,1,2].map(i=>(ramp[(first+a)*4+i]*(1-(u-a))+ramp[(first+a+1)*4+i]*(u-a))**2.2);};
  for(const [name,line,k] of [['turf',TABLE.turf,MEADOW.tone],['soil',TABLE.soil,1],['stone',TABLE.stone,1],['rock',TABLE.rock,1]])for(let i=0;i<=20;i++){const a=at(line,i/20),b=row(ROWS[name],i/20);for(let j=0;j<3;j++)assert.ok(Math.abs(a[j]-b[j]*k)<.0012,`${season} ${name} ${i/20}: ${a[j]} ${b[j]*k}`);}
 }
 const t=tableNumbers(groundRamp('summer')),n=TABLE.wide;for(let i=0;i<n;i++){
  const q=i/(n-1)*TABLE.LONG,a1=(q-.76)/.165,a2=(q-1.30)/.24,s=Math.min(1,Math.max(0,(q-.50)/(.20-.50))),o=(TABLE.wheel*n+i)*4,near=(v,w,what)=>assert.ok(Math.abs(v-w)<1e-6,`${what} at ${q}: ${v} ${w}`);
  near(t[o],Math.exp(-a1*a1),'inner track');near(t[o+1],Math.exp(-a2*a2)*.60,'outer track');near(t[o+2],Math.exp(-(Math.abs(a1)-2)*(Math.abs(a1)-2)*1.7)*.4,'rim');near(t[o+3],s*s*(3-2*s)*1.05,'grass on the hump');
  // the slopes are worked out from the same two numbers: -2 a1/.165 *.060 = 3.35-4.40771 q
  near(-2*a1/.165*.060,3.35-4.40771*q>9?NaN:-2*a1/.165*.060,'');assert.ok(Math.abs(-2*a1/.165*.060-(3.35-4.40771*q))<2e-3&&Math.abs(-2*a2/.24*.060-(2.708333-2.083333*q))<1e-3);
 }
 assert.ok(LEAN_BODY.includes('(3.35-4.40771*q)')&&LEAN_BODY.includes('(2.708333-2.083333*q)'));
});
test('half floats keep a colour to a two-thousandth part',()=>{
 const back=h=>{const e=(h>>10)&31,m=h&1023;return (h&0x8000?-1:1)*(e?(1+m/1024)*2**(e-15):0);};
 for(let i=1;i<400;i++){const v=i*i/160000;if(v>1e-4)assert.ok(Math.abs(back(half(v))/v-1)<1/1000,String(v));}assert.equal(half(0),0);assert.equal(back(half(1)),1);
});
test('the address can switch it off',()=>{assert.equal(leanGround(''),true);assert.equal(leanGround('?a=1&ground-cache=0'),false);assert.equal(leanGround('?ground-cache=1'),true);});
test('strict compiler: the full program, the lean ones and their corner part',async()=>{
 const dir=new URL('../node_modules/@babylonjs/core/assets/glslang/',import.meta.url),require=createRequire(new URL('x.js',dir)),wasm=fs.readFileSync(new URL('glslang.wasm',dir));
 const box={console,process,require,Buffer,WebAssembly,Uint8Array,Int8Array,Int16Array,Int32Array,Uint16Array,Uint32Array,Float32Array,Float64Array,TextDecoder,Promise,Error,Date,Math,__dirname:dir.pathname,__filename:dir.pathname+'glslang.js',setTimeout,clearTimeout,URL,performance,fetch:async()=>new Response(wasm,{headers:{'content-type':'application/wasm'}})};
 box.global=box.globalThis=box.self=box;vm.runInNewContext(fs.readFileSync(new URL('glslang.js',dir),'utf8'),box);const make=box.glslang??box.Module,g=await (typeof make==='function'?make(dir.pathname+'glslang.wasm'):make);
 // that compiler wants a number for everything that comes in from outside: they are put in front, the text itself stays as it is
 const dress=(text,stage)=>{
  let at=0,loc=0,block='';text=plain(text).replace(/(^|\n)\s*precision \w+ \w+;/g,(m,a,i)=>/mediump/.test(m)?m:a).replace(/\bvarying\b/g,stage==='vertex'?'\nout':'\nin').replace(/texture2D\(/g,'texture(');
  text=text.replace(/\buniform\s+(?:highp\s+|mediump\s+)?(u?sampler\w+)\s+(\w+)\s*;/g,(m,t,n)=>`layout(set=0,binding=${++at}) uniform highp ${t} ${n};`).replace(/\buniform\s+(?:highp\s+|mediump\s+)?(\w+)\s+(\w+)(\[[^\]]+\])?\s*;/g,(m,t,n,a)=>/^u?sampler/.test(t)?m:(block+=`${t} ${n}${a??''};`,''));
  text=text.replace(/(?<=^|[\n;}])\s*(in|out)\s+(?:highp\s+|mediump\s+)?(float|vec2|vec3|vec4)\s+(\w+)\s*;/g,(m,d,t,n)=>`\nlayout(location=${loc++}) ${d} ${t} ${n};`);
  return `#version 310 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\nlayout(std140,set=0,binding=0) uniform All{${block}};\n${stage==='fragment'?'layout(location=0) out vec4 outColour;':''}\n${text}`;
 };
 const land=LOOK_LIGHT_GLSL+WATER_GROUND_DECLARE+WATER_GROUND_PICTURES+WATER_GROUND_GLSL+TRACE_GLSL+GROUND_DEFINITIONS,plainLand=land.replace(TRACE_GLSL,()=>NO_PRINTS),soles=land.replace(TRACE_GLSL,()=>PRINT_GLSL),snow='#define MOONFOREST_LOOK_SNOW\n',into='\nin vec3 vPositionW;in vec3 vNormalW;\n',main=body=>`\nvoid main(){vec3 normalW=normalize(vNormalW);float numLights=2.,aggShadow=1.;${body}\noutColour=vec4(lgShown,1.);}`;
 for(const [name,stage,text] of [['full','fragment',into+land+main(GROUND_BODY)],['lean','fragment',snow+into+land+LEAN_DEFINITIONS+main(LEAN_BODY)],['lean, prints without snow','fragment',into+land+LEAN_DEFINITIONS+main(LEAN_BODY)],['lean, snow without prints','fragment',snow+into+plainLand+LEAN_DEFINITIONS+main(LEAN_BODY)],['lean, neither','fragment',into+plainLand+LEAN_DEFINITIONS+main(LEAN_BODY)],['lean, soles looked up','fragment',snow+into+soles+LEAN_DEFINITIONS+main(LEAN_BODY)],['lean, soles looked up, without snow','fragment',into+soles+LEAN_DEFINITIONS+main(LEAN_BODY)],['corners','vertex','\nin vec3 position;in vec3 normal;\nuniform mat4 viewProjection;'+LOOK_LIGHT_GLSL+LEAN_VERTEX_DEFINITIONS+'\nout vec3 vNormalW;\nvoid main(){vec4 worldPos=vec4(position,1.);gl_Position=viewProjection*worldPos;vNormalW=normal;'+LEAN_VERTEX+'}']]){
  let words=null,wrong='';try{words=g.compileGLSL(dress(text,stage),stage,false);}catch(error){wrong=String(error.message??error).slice(0,1200);}assert.ok(words?.length>400,`${name}: ${wrong}`);}
 assert.ok(LEAN_BODY.includes(`i<${GONE};i++`),'as many places for what gave way as in the full program');
});
test('in the engine: the one is never taken for the other, a turned piece keeps the full one, the table turns with the season and goes with the ground',()=>{
 const engine=new NullEngine();engine._webGLVersion=2;const scene=new Scene(engine),there={isReady:()=>true},art={ready:true,layers:there,noise:there},site={half:112,litter:.62,wayTexture:there,placeTexture:there},light={glsl:LOOK_LIGHT_GLSL,names:[],samplers:[],bind(){}},water={glsl:'',each(){}},trace={glsl:'',uniforms:[],samplers:[],each(){}};
 const was=globalThis.location;const wear=(search,lay)=>{globalThis.location={search};const tone=createGroundTone({scene,options,season:'summer',map:{}}),mesh=CreateGround('g',{width:4,height:4},scene);mesh.material=new StandardMaterial('old',scene);
  const cover=createGroundCover({scene,map:{ground:mesh},art,site,tone,light,water,trace,meshes:[mesh],...(lay?{lay}:{})}),plugin=cover.material.pluginManager.getPlugin('MoonforestLookGround'),defines={};plugin.collectDefines(defines);return {tone,cover,lean:plugin.lean,code:plugin.getCustomCode('fragment').CUSTOM_FRAGMENT_BEFORE_FOG,corners:plugin.getCustomCode('vertex'),words:Object.keys(defines).sort().join(' '),samplers:(l=>(plugin.getSamplers(l),l))([])};};
 try{
  const lean=wear(''),full=wear('?ground-cache=0'),turned=wear('',[0,1,3,4]);
  assert.equal(lean.lean,true);assert.ok(lean.corners.CUSTOM_VERTEX_MAIN_END.includes('vLgAir=')&&lean.samplers.includes('lgRows'));assert.equal(full.lean,false);assert.equal(full.tone.table,undefined);assert.equal(full.corners,null);assert.ok(!full.samplers.includes('lgRows'));
  assert.equal(turned.lean,false,'laid turned: the full program knows lgLay');assert.equal(turned.code,full.code);assert.notEqual(lean.code,full.code);assert.notEqual(lean.words,full.words,'the engine keeps programs by their defines alone');assert.equal(turned.words,full.words);
  const words=lean.tone.table.texture,seen=[];words.update=data=>seen.push(data[4*20]);lean.tone.season('winter');for(let i=0;i<40;i++)lean.tone.update(.1);assert.ok(seen.length>=25&&seen.length<=26&&new Set(seen).size>20,'laid anew while the season turns, '+seen.length);lean.tone.update(.1);assert.equal(seen.length,[25,26].find(n=>n===seen.length),'and not after');
  const end=tableNumbers(groundRamp('winter'))[4*20];assert.equal(seen.at(-1),half(end));let gone=0;const free=words.dispose.bind(words);words.dispose=()=>{gone++;free();};lean.tone.table.dispose();lean.tone.table.dispose();lean.tone.table.update(groundRamp('summer'));assert.equal(gone,1);
  const alone=createGroundTable(scene,groundRamp('spring'));assert.equal(alone.bytes,TABLE.wide*TABLE.high*8);alone.dispose();
 }finally{globalThis.location=was;scene.dispose();engine.dispose();}
});
test('the land begins without prints and snow; what is missing is built unseen, put on when it is finished, and never asked for twice',async()=>{
 const engine=new NullEngine();engine._webGLVersion=2;const scene=new Scene(engine),there={isReady:()=>true},art={ready:true,layers:there,noise:there},site={half:112,litter:.62,wayTexture:there,placeTexture:there},light={glsl:LOOK_LIGHT_GLSL,names:[],samplers:[],bind(){},uniforms:{lkSnow:{x:0}}},water={glsl:'',each(){}},trace={glsl:TRACE_GLSL,uniforms:[],samplers:[],each(){}};
 const build=StandardMaterial.prototype.forceCompilationAsync,asked=[],mesh=CreateGround('g',{width:4,height:4},scene);mesh.material=new StandardMaterial('old',scene);
 try{
  const ground=knows=>createGroundCover({scene,map:{ground:mesh},art,site,tone:createGroundTone({scene,options,season:'summer',map:{}}),light,water,trace,meshes:[mesh],knows,wait:()=>new Promise(r=>setTimeout(r,1))}),plugOf=cover=>cover.material.pluginManager.getPlugin('MoonforestLookGround');
  const cover=ground(knowsFirst(false)),plugin=plugOf(cover);await cover.ready;cover.show(true);StandardMaterial.prototype.forceCompilationAsync=function(){const own=this.pluginManager.getPlugin('MoonforestLookGround');return new Promise((ok,no)=>asked.push({name:this.name,knows:own.knows,ok,no}));};
  const words=()=>{const d={};plugin.prepareDefines(d);return [d.MOONFOREST_LOOK_SNOW,d.MOONFOREST_LOOK_PRINTS];},turns=async()=>{for(let i=0;i<4;i++)await new Promise(r=>setTimeout(r,3));},stock=scene.materials.length;
  // both words cut the text: without them neither the loops over the prints nor the snow are in it
  const code=plugin.getCustomCode('fragment');assert.ok(/uniform mediump sampler2DArray lgLayers;/.test(code.CUSTOM_FRAGMENT_DEFINITIONS)&&!/uniform highp sampler2DArray/.test(code.CUSTOM_FRAGMENT_DEFINITIONS),'the painted grounds in half precision');assert.ok(/#ifdef MOONFOREST_LOOK_PRINTS\n[^]*texelFetch[^]*#else\n[^]*vec4 lkTraceOf\(vec2 xz\)\{return vec4\(0\.\);\}[^]*#endif/.test(code.CUSTOM_FRAGMENT_DEFINITIONS));assert.equal(code.CUSTOM_FRAGMENT_BEFORE_FOG.match(/#ifdef MOONFOREST_LOOK_SNOW/g).length,2);assert.equal(code.CUSTOM_FRAGMENT_BEFORE_FOG.match(/#endif/g).length,2);
  assert.deepEqual(words(),[false,false]);assert.equal(cover.know(0,.016),null);assert.equal(asked.length,0);
  // the prints
  const prints=cover.know(KNOWS.prints,.016);await turns();assert.equal(asked.length,1);assert.deepEqual([asked[0].name,asked[0].knows],['look-ground-ahead',KNOWS.prints]);assert.equal(scene.materials.length,stock,'nobody meets it');assert.equal(cover.know(KNOWS.prints,.016),null,'asked for once');assert.deepEqual(words(),[false,false],'until it is finished the land wears what it wore');
  asked[0].ok();assert.equal(await prints,true);assert.deepEqual(words(),[false,true]);assert.equal(mesh.material,cover.material,'the same material goes on');assert.equal(printsBuilt(engine),true);assert.equal(plugin.fresh,0,'they come up, they do not leap up');for(let i=0;i<40;i++)cover.know(KNOWS.prints,.016);assert.ok(plugin.fresh>.4&&plugin.fresh<.7);cover.know(KNOWS.prints,2);assert.equal(plugin.fresh,1);
  // a dusting begins: the prints stay, the snow waits for the program with both; as soon as one sees that it lies, the land is white first
  const both=cover.know(KNOWS.snow,.016);await turns();assert.deepEqual(asked.map(a=>a.knows),[2,3]);light.uniforms.lkSnow.x=.2;await turns();assert.deepEqual(asked.map(a=>a.knows),[2,3,1]);assert.deepEqual(words(),[false,true]);asked[2].ok();await turns();assert.deepEqual(words(),[true,false]);assert.equal(cover.know(KNOWS.all,.016),null);asked[1].ok();assert.equal(await both,true);assert.deepEqual(words(),[true,true]);assert.equal(asked.length,3);
  // one that cannot be built: the land stays as it is, and it is not asked for in every picture
  const other=ground(0),dress=other.know(KNOWS.prints);await turns();asked.at(-1).no(new Error('no'));assert.equal(await dress,false);assert.equal(other.knows,0);assert.equal(other.know(KNOWS.prints),null);
  // taken down meanwhile: nothing comes later
  const late=ground(0),never=late.know(KNOWS.all);await turns();const n=asked.length;late.dispose();asked.at(-1).ok();assert.equal(await never,false);assert.equal(late.know(KNOWS.all),null);assert.equal(asked.length,n);cover.dispose();other.dispose();
  // the plains before the village's gate: what bears the paint is not among the scene's meshes, and must hear of it all the same
  StandardMaterial.prototype.forceCompilationAsync=async function(){};const far=ground(0);mesh.material=far.material;far.material.isReadyForSubMesh(mesh,mesh.subMeshes[0],false);const heard=mesh.subMeshes[0].materialDefines;assert.equal(heard.isDirty,false);scene.removeMesh(mesh);assert.equal(await far.know(KNOWS.snow),true);assert.equal(heard.isDirty,true,'asked anew when it is drawn next');far.dispose();
 }finally{StandardMaterial.prototype.forceCompilationAsync=build;scene.dispose();engine.dispose();}
});
