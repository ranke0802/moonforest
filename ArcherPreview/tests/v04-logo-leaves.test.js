// The logo and the game behind it (moonforest-0.4.html, 2026-12-30). On a warm visit on the author's PC the game was ready at 5.6 s and the menu came at 7.0: the logo was fading, and that was always seen to its end. Now it leaves as soon as the game
// is ready, whatever it is doing, but is read for 1.2 s; and its time is the clock's, not a count of steps that take longer while the script is busy.
// It begins to go when the land stands, a third of a second before the load is through (load:land): the menu follows the logo at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';

const page=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8'),script=/<script id="moonforest-v03-splash">([\s\S]*?)<\/script>/.exec(page)[1],layer=/<div id="v03-splash"[\s\S]*?<\/div>/.exec(page)[0];
/** land: when the land stands (main.js load:land). ready: when the load is through. busy: how long the script holds up every step. tap: when somebody taps. Returns when the logo was put up, when it was gone, and whether it left early. */
async function logo({land=Infinity,ready=Infinity,busy=0,tap=Infinity}={}){
 const {window,document}=parseHTML('<!doctype html><html><body>'+layer+'</body></html>'),marks=[],timers=[],listeners=new Map();let now=0;document.fonts={load:async()=>[]};
 window.__moonforestLoadMark=name=>marks.push([name,now]);window.__moonforestLoadMarks=marks;const store=new Map([['moonforest:lang:v1','ko']]);
 Function('window','document','localStorage','sessionStorage','performance','setTimeout','addEventListener','location','navigator','MutationObserver',script)(window,document,{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},{getItem:()=>null},{now:()=>now},(f,ms)=>{timers.push([now+ms+busy,f]);return timers.length;},(type,f)=>listeners.set(type,f),{search:'',href:'https://x.test/'},{languages:['ko']},undefined);
 let over=null;window.__moonforestSplash.done.then(()=>{over??=now;});const breath=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};await breath();
 for(let step=0;step<4000&&over===null;step++){timers.sort((a,b)=>a[0]-b[0]);const [at,f]=timers.shift()??[];if(!f)break;for(const [name,when] of [['load:land',land],['load:complete',ready]])if(when<=at&&!marks.some(m=>m[0]===name)){now=Math.max(now,when);marks.push([name,when]);}if(tap<=at&&listeners.has('keydown')){const press=listeners.get('keydown');listeners.delete('keydown');press();}now=Math.max(now,at);f();await breath();}
 const at=name=>marks.find(m=>m[0]===name)?.[1]??null;return {up:at('logo:start'),over,skipped:at('logo:skipped')!==null};
}

test('the game is ready: the logo leaves within a third of a second, also when it is fading already',async()=>{
 const reading=await logo({ready:2600});assert.ok(reading.over-2600<=430,'while it is read: '+(reading.over-2600));
 for(const ready of [3100,3500,4100]){const fading=await logo({ready});assert.ok(fading.over-ready<=430,`fading at ${ready}: ${fading.over-ready}`);}
});
test('the land stands and only its last pictures are to come: the logo goes meanwhile, and the two end together',async()=>{
 for(const land of [2600,3100,3500]){const both=await logo({land,ready:land+300});assert.ok(both.over-(land+300)<=60,`land at ${land}: ${both.over-land-300} after the load`);}
 const early=await logo({land:300,ready:500});assert.ok(early.over-early.up>=1200,'and it is read all the same');
});
test('it is read for 1.2 s however soon the game is ready, and goes when somebody taps',async()=>{
 const quick=await logo({ready:200});assert.ok(quick.over-quick.up>=1200&&quick.over-quick.up<=1700,String(quick.over-quick.up));const tapped=await logo({tap:900});assert.ok(tapped.skipped&&tapped.over<1500,String(tapped.over));
});
test('a busy script does not make it stand longer; without a word from the game it ends by itself',async()=>{
 const calm=await logo(),busy=await logo({busy:100});assert.ok(calm.over-calm.up>=3950&&calm.over-calm.up<=4150,String(calm.over-calm.up));assert.ok(busy.over-busy.up<=4400,String(busy.over-busy.up));
});
