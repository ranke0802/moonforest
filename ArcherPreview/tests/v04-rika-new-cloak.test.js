// What the new Rika wears over her shoulders (src/v03/rika-new/cloak.js, wardrobe.js): nothing, the purple cape, or the black one with fur. The choice, what the game lays on the black one's own paint, and that neither
// leaves anything behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLOAKS,CLOAK_KEY,airText,chooseCloak,cloakChoice,createCloak,forgetCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
const inWindow=(window,work)=>{const before=globalThis.window;globalThis.window=window;forgetCloak();try{return work();}finally{globalThis.window=before;forgetCloak();}};
const pause=ms=>new Promise(done=>setTimeout(done,ms)),hung=async p=>{for(let i=0;i<200&&!p.played.rika.cloak.ready;i++)await pause(10);assert.ok(p.played.rika.cloak.ready,'the cape '+cloakChoice()+' is made');};
const steps=(st,p,seconds)=>{for(let i=0;i<seconds*60;i++)newRikaStep(st,[p]);};

test('the choice: the black cape with fur until somebody takes another, kept from game to game',()=>{
 const localStorage=store(),page=search=>({localStorage,location:{search}});
 inWindow(page(''),()=>{assert.equal(cloakChoice(),'fur');assert.equal(chooseCloak('no such cape'),false);assert.equal(chooseCloak('purple'),true);assert.equal(cloakChoice(),'purple');assert.equal(localStorage.getItem(CLOAK_KEY),'purple');});
 inWindow(page(''),()=>assert.equal(cloakChoice(),'purple','the next game'));inWindow(page('?cloak=none'),()=>assert.equal(cloakChoice(),'none','the address goes first'));
 localStorage.setItem(CLOAK_KEY,'something else');inWindow(page(''),()=>assert.equal(cloakChoice(),'fur'));
 inWindow({get localStorage(){throw new Error('blocked');},location:{search:''}},()=>{assert.equal(cloakChoice(),'fur');assert.equal(chooseCloak('none'),true);assert.equal(cloakChoice(),'none','for this game');});
});

test('three buttons in her window, in five languages; what is taken is marked and the picture drawn again',async()=>{
 const {parseHTML}=await import('linkedom'),{document,window}=parseHTML('<html><body><section></section></body></html>'),{mountWardrobe}=await import('../src/v03/rika-new/wardrobe.js'),host=document.querySelector('section');
 await inWindow({localStorage:store(),location:{search:''}},async()=>{
  let drawn=0;const row=mountWardrobe({host,changed:()=>drawn++,hung:async()=>{}}),pressed=()=>row.buttons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.cloak);
  assert.deepEqual(row.buttons.map(b=>b.dataset.cloak),[...CLOAKS]);assert.deepEqual(pressed(),['fur']);assert.equal(document.getElementById(row.element.getAttribute('aria-labelledby'))?.tagName,'SMALL');
  row.buttons[1].dispatchEvent(new window.Event('click'));assert.deepEqual(pressed(),['purple']);assert.equal(cloakChoice(),'purple');await pause(1);assert.equal(drawn,2,'at once, and when it hangs');});
 for(const lang of ['ko','en','ja','vi','zh']){const {default:{ui:words}}=await import(`../src/v03/locales/${lang}.js`);for(const key of ['char.cloak',...CLOAKS.map(id=>'char.cloak.'+id)])assert.ok(words[key]?.length>1||lang==='zh'&&words[key]?.length,lang+' '+key);assert.equal(new Set(CLOAKS.map(id=>words['char.cloak.'+id])).size,3,lang);}
});

test('hour, weather and mist go over all paints of the black cape and over their lines, once',()=>{
 // (a new paint has to be handed over too: page/src/fur-cape/, `paint`)
 for(const [file,want] of [['index',['CLOTH_FS','HARE_FS','CHAIN_FS']],['fur-paint',['FS']],['ink',['CLOTH_FS','EDGE_FS','ONE_FS']]]){const source=readFileSync(new URL('../src/v03/rika-new/page/src/fur-cape/'+file+'.js',import.meta.url),'utf8');assert.deepEqual([...source.matchAll(/const (\w*FS)=/g)].map(m=>m[1]),want,file);assert.equal(source.match(/new ShaderMaterial\(/g).length,1,file);assert.equal(source.match(/paint\?\.text\(/g).length,1,file);assert.equal(source.match(/paint\?\.bind\(/g).length,1,file);}
 for(const line of ['void main(){vec3 c=vec3(1.);gl_FragColor=vec4(c,1.);}','void main(){gl_FragColor=vec4(mix(c,LINE,step(.5,vL)),1.);}']){const out=airText(line);assert.equal(out.match(/gl_FragColor=/g).length,1);assert.match(out,/gl_FragColor=vec4\(airy\(.+\),1\.\);\}$/);assert.ok(out.indexOf('vec3 airy')<out.indexOf('void main'));}
 assert.throws(()=>airText('void main(){gl_FragColor=c;}'),/another shader/);
});

test('either cape lies on her and hangs, is changed in the middle of a run, and goes without a trace',async t=>{
 forgetCloak();const st=newRikaStage(),{scene}=st;t.after(()=>{forgetCloak();st.release();});const p=await newRikaPlayer(st),kinds=['meshes','transformNodes','materials','textures','geometries'],watched=['onBeforeRenderObservable','onAfterRenderObservable','onDisposeObservable'];
 const count=async()=>{await pause(20);newRikaStep(st,[p]);await pause(20);return Object.fromEntries([...kinds.map(k=>[k,scene[k].length]),...watched.map(k=>[k,scene[k].observers.length])]);};let first=null;
 for(let round=0;round<4;round++){
  for(const id of ['purple','fur']){
   chooseCloak(id);if(!p.played)await p.wear();await hung(p);const {rika}=p.played,{cloak}=rika;assert.equal(cloak.worn,id);steps(st,p,.5);p.move.y=1;steps(st,p,1);p.move.y=0;steps(st,p,.6);
   // (the corners that are drawn: from afar the black cape is drawn with fewer, and those between are left where they were: page/src/fur-cape/fine.js)
   const sheet=cloak.meshes[0],P=sheet.getVerticesData('position'),at=rika.root.position,part=sheet.subMeshes[0],corners=new Set(sheet.getIndices().slice(part.indexStart,part.indexStart+part.indexCount));assert.ok(corners.size>300,id);let low=9,far=0;for(const corner of corners){const i=corner*3;assert.ok(Number.isFinite(P[i]+P[i+1]+P[i+2]),id+': a corner is nowhere');low=Math.min(low,P[i+1]-at.y);far=Math.max(far,Math.hypot(P[i]-at.x,P[i+2]-at.z));}
   assert.ok(low>.02&&low<1,`${id}: its hem is ${low.toFixed(2)} m over the ground`);assert.ok(far<1.6,`${id}: a corner is ${far.toFixed(2)} m away from her`);
   assert.ok(rika.meshes.includes(sheet),'it is one of what is drawn of her');assert.equal(sheet.metadata.hangsOn,rika.joint('Spine2'),'and rain finds her by it');
   if(id==='fur')for(const m of cloak.meshes)assert.ok(/airy\(/.test(m.material.shaderPath?.fragmentSource??m.material._shaderPath?.fragmentSource),m.name+' has the light of the hour');
   if(id==='fur')for(const [name,word] of [['rika-fur-cape','wetC'],['rika-cape-fur','vWet']])assert.ok(cloak.meshes.find(m=>m.name===name).material.shaderPath.fragmentSource.includes(word),name+' gets wet');
   // chapter 2 lets her straps go (party.js ownSheath): a shape without a mesh. When the title shows her again her cape is laid anew before they are there (2026-12-30: the game stopped at that)
   if(id==='fur'){const had=rika.straps;rika.straps={mesh:null,shape:{positions:new Float32Array(9000),rings:[24,24],first:[0,700]},update(){},rest(){},show(){},dispose(){}};cloak.rest();steps(st,p,.05);rika.straps=had;cloak.rest();}
  }
  chooseCloak('none');steps(st,p,.1);assert.equal(p.played.rika.cloak.meshes.length,0);p.takeOff();const now=await count();if(first)assert.deepEqual(now,first,'round '+(round+1));first??=now;
 }
 p.dispose();
});
// On a first visit its script came after her (31 December 2026: nine meshes and twenty-one programs less when the menu stood): she was on the title without it, and then with it.
test('who opens a cover on her can wait for what she wears: made and ready to be drawn; at once where she wears none, and where it cannot be had',async t=>{
 forgetCloak();const st=newRikaStage();t.after(()=>{forgetCloak();st.release();});chooseCloak('fur');const p=await newRikaPlayer(st);await p.wear();const {cloak}=p.played.rika;
 await cloak.hung;assert.ok(cloak.ready);assert.ok(cloak.meshes.length>=8,cloak.meshes.length+' meshes');steps(st,p,.05);assert.ok(cloak.meshes[0].isEnabled(),'and in the very next picture it is there');
 chooseCloak('purple');await cloak.hung;assert.equal(cloak.worn,'purple');assert.ok(cloak.ready,'the other one, taken in her window');chooseCloak('none');await cloak.hung;assert.equal(cloak.meshes.length,0);p.dispose();
 const warn=console.warn,said=[];console.warn=(...a)=>said.push(a.join(' '));try{chooseCloak('fur');const none=createCloak({scene:st.scene,rika:{}});await none.hung;assert.equal(none.ready,false);assert.equal(said.length,1,said.join());none.dispose();}finally{console.warn=warn;}
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/const finish=\(\)=>Promise\.all\(\[world\.newRika\?\.rika\?\.cloak\?\.hung,/,'the load does, and whoever puts her on later');
});
