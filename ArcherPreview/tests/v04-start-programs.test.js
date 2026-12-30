// The shader programs of a first start (scripts/start-programs, 2026-12-30): the whole game is started in Node as a visitor with a phone starts it, once to write down which programs it asks for, and once more with that list. Before this test the
// list was thrown away by the very start it was made for, and nobody could see it: the game only came later. It fails, too, when the game asks the stand-in page (page.mjs) for something it does not have: then the build would publish no list.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {readPrograms} from '../src/program-lists.js';
import {DEVICES,indexSource} from '../scripts/start-programs/run.mjs';

const at=path=>fileURLToPath(new URL('../'+path,import.meta.url)),read=path=>readFileSync(at(path),'utf8');
// index and packs are made by the build; the new Rika's files are in git, but not in every working copy (MORE_PUBLIC: where else they are)
const whole=existsSync(at('public/assets/resource-index.json'))&&existsSync(at('public/assets/content'))&&(existsSync(at('public/assets/rika-r1'))||!!process.env.MORE_PUBLIC)?{timeout:300000}:{skip:'index, packs or models are not in this checkout'};
const run=(args,env)=>new Promise((done,no)=>{const child=spawn(process.execPath,['--max-old-space-size=900',at('scripts/start-programs/run.mjs'),...args],{cwd:at('.'),env:{...process.env,...env}});let out='';for(const from of [child.stdout,child.stderr])from.on('data',text=>{out+=text;});child.on('error',no);child.on('exit',code=>code===0?done(out):no(new Error('ended with '+code+'\n'+out.slice(-3000))));});

test('the lists have the names the game and the page look for, and the build that is published asks for them',()=>{
 const text=indexSource(DEVICES.map(device=>[`start@${device}`,`start-${device}.bin`]));for(const device of ['touch','desktop']){assert.ok(DEVICES.includes(device));assert.ok(text.includes(`"start@${device}":new URL('./programs/start-${device}.bin',import.meta.url).href`));}
 assert.match(read('src/main.js'),/SHIPPED_PROGRAMS\[place\+\(touchDevice\?'@touch':'@desktop'\)\]/);assert.equal(/start@/.test(read('src/generated/shipped-programs.js')),false,'a list in the sources would be an old one tomorrow');
 for(const flow of ['pages.yml','try.yml'])assert.equal(read('../.github/workflows/'+flow).split("MOONFOREST_START_PROGRAMS: '1'").length,2,flow+': once, in the build that is published');
});

test('a start with its own list is handed nearly all of its programs ready, and builds none twice',whole,async t=>{
 const home=mkdtempSync(join(tmpdir(),'start-programs-'));
 try{
  writeFileSync(join(home,'shipped-programs.js'),indexSource([['start@touch','start-touch.bin']]));const env={DEVICE:'touch',START_PROGRAMS:join(home,'shipped-programs.js')},first=await run(['--record','touch','--out',home],env);t.diagnostic(first.trim().split('\n').at(-1));
  const book=readPrograms(JSON.parse(gunzipSync(readFileSync(join(home,'programs/start-touch.bin'))))),pairs=Array.from({length:book.length},(_,i)=>book.pair(i)),is=word=>pairs.filter(([,f])=>f.includes('#define '+word));
  const later=pairs.filter((_,i)=>book.later(i)).length;assert.ok(book.length>=120,book.length+' programs');assert.equal(new Set(pairs.map(pair=>pair.join('\0'))).size,book.length);assert.equal(is('MOONFOREST_LOOK_GROUND').length,1,'the ground the start waits for');assert.equal(is('MOONFOREST_LOOK_PRINTS').length,0,'and not the one that nobody waits for');
  // (on 2026-12-30 only 73 of 166 were ever drawn with before the menu)
  assert.ok(later>=40&&later<book.length*.7,later+' of '+book.length+' for later');assert.ok(is('MOONFOREST_LOOK_GROUND').every(pair=>!book.later(pairs.indexOf(pair))),'the ground is seen');
  const second=await run(['--trial','touch','--out',home],env);t.diagnostic(second.trim().split('\n').at(-1));const trial=JSON.parse(/^trial (.*)$/m.exec(second)[1]),wanted=trial.beforeMenu-trial.later;   // (what is asked for after the menu stands is nobody's list)
  assert.equal(trial.ahead,book.length-later,'what is seen is handed over, all of it');assert.ok(trial.hits>=.93*wanted,`${trial.hits} of ${wanted}\n${second}`);assert.ok(trial.dropped<=.07*trial.ahead,trial.dropped+' built for nothing');assert.equal(trial.twice,0);
  // (notYet: not asked for at all before the menu. The start with a list does not wait for them, so its menu comes before some of them are thought of: how many depends on the machine)
  assert.ok(trial.later+trial.notYet>=.9*later,`${trial.later} of ${later} asked for by who can do without waiting, ${trial.notYet} not before the menu`);assert.ok(trial.atOnce<=4,trial.atOnce+' that the menu needed all the same');
 }finally{rmSync(home,{recursive:true,force:true});}
});
