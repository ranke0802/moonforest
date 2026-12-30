// Which shader programs a first start needs, in the order in which the game asks for them: written down from the sources before a build, for the page to build them ahead (src/program-lists.js; src/generated/shipped-programs.js).
//   node scripts/start-programs/run.mjs            the lists (a phone, a computer; each once as a newcomer finds the title and once as whoever has told chapter 1 finds it: with Joachim and Elena) into src/generated/programs/ and their names into shipped-programs.js
//   … --look DIR   as well what was written down, readable, into DIR (to compare with a real browser)
//   … --out DIR    into DIR instead of src/generated
// On a visit with nothing in any store the graphics chip has nothing to do while the files come, and then is asked for some hundred and twenty programs one after the other, 40 to 60 ms each on a phone. With the list it builds them meanwhile.
// The start runs in Node with a page that draws nothing (page.mjs): the texts are the ones a browser gives its driver, for they come from the same code and the same answers about the chip. A text that differs on another device costs that device
// nothing but the list: a program is only taken when both texts are the same letter for letter, and the list is let go of when the game asks for others (STALE).
// Up to a minute and a half and 0.6 GB for each list. The game starts on the files as they are published, so index and packs have to be there (npm run prepare:downloads, or the build itself). A list that could not be written leaves the old way: the build goes on without it.
// tests/v04-start-programs.test.js writes one down: it says so when the game asks this page for something it does not have.
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {totalmem} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const here=import.meta.dirname,root=resolve(here,'../..'),HOME=resolve(root,'src/generated'),LIMIT=240000,TAIL=150;
export const DEVICES=['touch','desktop'];
// Whoever has told chapter 1 finds Joachim and Elena on the title and Rika not even dressed (v03/rika-new/later.js): another start, another list. Its place is called start:two, its end is the moment in which the two stand there (boot.js twoStand).
export const TWO='-two',STARTS=[...DEVICES,...DEVICES.map(device=>device+TWO)];
export const placeOf=name=>name.endsWith(TWO)?`start:two@${name.slice(0,-TWO.length)}`:`start@${name}`;
// Asked for some seconds after the land is shown, and no start waits for it (look/ground-part.js PRINTS_AFTER): the ground with footprints, 7.7 s of building on the author's PC. On a phone it would stand before others.
const LATER=/#define MOONFOREST_LOOK_PRINTS\b/;

/** The game from its address to the menu and TAIL pictures on, in the stand-in page. Tells what the queue was asked for before the menu stood, in order: rows [vertex text, fragment text, fingerprint, 0, later]. later: nobody has seen it, that is, nothing was
 *  drawn with it from the moment the load was through, and whoever asked for it says that he can do without waiting (src/program-queue.js withoutWaiting). list: start with this list of programs, as a visitor of the finished game does. */
async function start(list=null,two=false){
 const {programHash}=await import('../../src/program-lists.js'),rows=[],every=new Set(),asked=new Set(),strict=new Set(),seen=new Set(),linked=[],told=name=>(globalThis.__moonforestLoadMarks??[]).some(mark=>mark[0]===name);let queue=null,through=false,menu=false;
 // From its first moment on every question to the queue is written down. (Until 2026-12-30, 20:30 the listener came some turns later and missed the first six, the ground's program among them.)
 globalThis.__onQueue=made=>{
  queue=made;let own=null;const ask=(v,f)=>{const key=own?.(v,f)??programHash(v,f);every.add(key);if(menu)return key;if(!(made.free>0))strict.add(key);if(!asked.has(key)){asked.add(key);rows.push([v,f,key,0,0]);}return key;};
  Object.defineProperty(made,'onAsk',{configurable:true,enumerable:true,get:()=>ask,set:value=>{own=value;}});
  // (as if there were a list already: who can do without waiting says so only then)
  if(!list)Object.defineProperty(made,'light',{configurable:true,enumerable:true,get:()=>true,set(){}});
 };
 globalThis.__onGL=proto=>{
  const link=proto.linkProgram,use=proto.useProgram;let now=null;proto.linkProgram=function(p){p.own=programHash(...(p.shaders??[]).map(shader=>shader.source??''));linked.push(p.own);return link?.call(this,p);};proto.useProgram=function(p){now=p;return use?.call(this,p);};
  for(const draw of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']){const own=proto[draw];proto[draw]=function(...a){if(now&&!seen.has(now.own)&&(through||=told('load:complete')))seen.add(now.own);return own.apply(this,a);};}
 };
 process.env.HREF??='http://127.0.0.1/moonforest-0.4.html?noshell';const {realNow}=await import('./page.mjs'),clock=globalThis.__clk;localStorage['moonforest:lang:v1']='ko';
 if(two){const {createSaveSession}=await import('../../src/v03/save-slots.js'),{tellEarlierChapters}=await import('../../src/v03/chapter-trial.js'),save=createSaveSession({local:localStorage,session:sessionStorage,edition:'moonforest-0.4'});save.restartIn(1);save.commit({chapter:2,character:'warrior-plains'});tellEarlierChapters(save.journey,2);}
 const last=two?'title:two':'menu:shown';
 if(list)globalThis.__moonforestStartPrograms={name:list.name,list:Promise.resolve(list.data)};
 const wait=ms=>new Promise(done=>setTimeout(done,ms)),began=realNow(),marks=()=>globalThis.__moonforestLoadMarks??[];let failed=null;process.on('unhandledRejection',error=>{console.warn('[start programs]',String(error?.stack??error).slice(0,300));});
 // packed textures are 4 x 4 dots, models are unpacked right here
 const {_KTXTextureLoader}=await import('@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader.js');_KTXTextureLoader.prototype.loadData=function(data,texture,callback){texture._invertVScale=false;callback(4,4,false,true,()=>{},false);};
 const {MeshoptDecoder}=await import('meshoptimizer');await MeshoptDecoder.ready;const {MeshoptCompression}=await import('@babylonjs/core/Meshes/Compression/meshoptCompression.js');
 const decode={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};for(const name of ['Default','_Default'])Object.defineProperty(MeshoptCompression,name,{get:()=>decode,set(){},configurable:true});
 import('../../src/main.js').catch(error=>{failed=error;});let left=Infinity;
 while(realNow()-began<LIMIT&&left>0){if(failed)throw failed;clock.pump();await wait(4);if(left<Infinity)left--;else if(told(last)){menu=true;left=TAIL;}}
 if(left===Infinity)throw new Error((two?'the two did not stand there':'the menu did not come')+' within '+LIMIT/1000+' s, last mark '+marks().at(-1)?.[0]);
 for(const row of rows)row[4]=seen.has(row[2])||strict.has(row[2])?0:1;
 return {rows,past:[...new Set(linked)].filter(key=>!every.has(key)),queue,linked,marks:marks(),seconds:Math.round((realNow()-began)/1000)};
}
async function record(device,look,home=HOME){
 const {packPrograms}=await import('../../src/program-lists.js'),{rows:all,past,marks,seconds}=await start(null,device.endsWith(TWO)),kept=all.filter(([,f])=>!LATER.test(f)),rows=[...kept.filter(row=>!row[4]),...kept.filter(row=>row[4])];
 if(rows.length<40)throw new Error('only '+rows.length+' programs');
 const packing=packPrograms(rows);let step;do step=packing.next();while(!step.done);const bytes=gzipSync(JSON.stringify(step.value),{level:9}),folder=resolve(home,'programs');
 mkdirSync(folder,{recursive:true});writeFileSync(resolve(folder,`start-${device}.bin`),bytes);
 if(look){mkdirSync(look,{recursive:true});writeFileSync(resolve(look,`start-${device}.json`),JSON.stringify({device,marks:marks.map(mark=>mark.slice(0,2)),rows:rows.map(([v,f,key,,later])=>[key,v.length,f.length,later]),past}));}
 console.log(`${device}: ${rows.length} programs, ${rows.filter(row=>row[4]).length} of them for later, ${bytes.length} bytes, ${seconds} s${past.length?`; ${past.length} built past the queue`:''}`);
}
/** A start with the list there: how many of the programs it asked for it was handed ready, and what was built for nothing. home: where the list and its shipped-programs.js are (START_PROGRAMS names the latter). */
async function trial(device,home=HOME){
 const {gunzipSync}=await import('node:zlib'),{readPrograms}=await import('../../src/program-lists.js'),name=`start-${device}.bin`,data=JSON.parse(gunzipSync(readFileSync(resolve(home,'programs',name)))),{rows,queue,linked,seconds}=await start({name,data},device.endsWith(TWO)),{asked,ahead,hits,dropped,waitedFor,later,laterBuilt,atOnce}=queue.stats,known=new Set(data.keys),before=new Set(rows.map(row=>row[2])),book=readPrograms(data);
 for(const [v,f,key] of rows)if(!known.has(key)&&!LATER.test(f))console.log('not on the list:',key,v.length,f.length,/#define SHADER_NAME fragment:(.*)/.exec(f)?.[1]??'');
 console.log('trial '+JSON.stringify({device,known:data.keys.length,asked,beforeMenu:rows.length,ahead,hits,dropped,waitedFor,later,notYet:data.keys.filter((key,i)=>book.later(i)&&!before.has(key)).length,laterBuilt,atOnce,links:linked.length,twice:linked.length-new Set(linked).size,seconds}));
}
export const indexSource=places=>`// Written by scripts/start-programs/run.mjs before a build (or by scripts/ship-program-lists.mjs from a record): which shader programs a place needs, for a first visit (src/program-lists.js). place -> file. In the sources it is empty: then a first
// visit builds its programs as they are asked for. An old list costs nothing but itself: texts that differ are not used.
export const SHIPPED_PROGRAMS=Object.freeze({
${places.map(([place,file])=>` ${JSON.stringify(place)}:new URL('./programs/${file}',import.meta.url).href,\n`).join('')}});
`;
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),value=name=>{const at=args.indexOf(name);return at<0?null:args[at+1];},look=value('--look')&&resolve(value('--look')),home=resolve(value('--out')??HOME);
 // (one at a time, for a look: DEVICE=desktop node … --record desktop --out DIR, then DEVICE=desktop START_PROGRAMS=DIR/shipped-programs.js node … --trial desktop --out DIR)
 if(value('--record')){await record(value('--record'),look,home);process.exit(0);}
 if(value('--trial')){await trial(value('--trial'),home);process.exit(0);}
 rmSync(resolve(home,'programs'),{recursive:true,force:true});
 const run=device=>new Promise(done=>{const child=spawn(process.execPath,['--max-old-space-size=900',fileURLToPath(import.meta.url),'--record',device,'--out',home,...(look?['--look',look]:[])],{cwd:root,env:{...process.env,DEVICE:device.replace(TWO,'')},stdio:'inherit',timeout:LIMIT+60000});child.on('error',()=>done(false));child.on('exit',code=>done(code===0));});
 // side by side where there is room for them (a build machine), else one after the other
 const through=[];if(totalmem()>12e9)through.push(...await Promise.all(STARTS.map(run)));else for(const device of STARTS)through.push(await run(device));
 const made=STARTS.filter((device,i)=>{const there=through[i]&&existsSync(resolve(home,'programs',`start-${device}.bin`));if(!there)console.log(`::warning::no list of start programs for ${device}: its first visits build them as they are asked for`);return there;});
 writeFileSync(resolve(home,'shipped-programs.js'),indexSource(made.map(device=>[placeOf(device),`start-${device}.bin`])));
}
