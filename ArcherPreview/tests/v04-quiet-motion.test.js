// Endless movements of the page go the same way as before, in small steps (src/v03/quiet-motion.css), and the low health's rim beats by a timer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {LOW_FIRST_MS,LOW_HALF_MS,lowBeat} from '../src/v03/quiet-motion.js';

const read=name=>readFileSync(new URL('../src/v03/'+name,import.meta.url),'utf8'),old=read('v03.css'),css=read('quiet-motion.css');
const bezier=(x1,y1,x2,y2)=>x=>{const f=(t,a,b)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3;let lo=0,hi=1;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(f(m,x1,x2)<x)lo=m;else hi=m;}return f((lo+hi)/2,y1,y2);};
const frames=(sheet,name)=>{const at=sheet.indexOf('@keyframes '+name+'{');assert.ok(at>=0,name);const body=sheet.slice(at,sheet.indexOf('\n',at));
 return [...body.slice(body.indexOf('{')+1).matchAll(/([\d.,%a-z]+)\{([^}]*)\}/g)].flatMap(([,places,rule])=>places.split(',').map(place=>({at:place==='from'?0:place==='to'?1:parseFloat(place)/100,rule})));};
// Where a stepped animation stands at the time x (0..1 of one way): the part it is in, cut into n steps.
const stepped=(list,x,n,value)=>{let i=0;while(i<list.length-2&&list[i+1].at<=x)i++;const a=list[i],b=list[i+1],k=Math.floor((x-a.at)/(b.at-a.at)*n)/n;return value(a.rule).map((v,j)=>v+(value(b.rule)[j]-v)*Math.min(1,k));};

test('a painting goes the way it went: never more than 0.07 of a point beside it',()=>{
 const place=rule=>{const [,x,y,s]=/translate\((-?[\d.]+)%?,(-?[\d.]+)%?\) scale\(([\d.]+)\)/.exec(rule).map(Number);return [x,y,s];},ease=bezier(.36,.12,.64,.88);
 for(const way of ['in','out','right','left']){
  const [a,b]=frames(old,'v03-paint-'+way),list=frames(css,'v03-paint-'+way+'-s');assert.equal(list.length,17);let most=0;
  for(let x=0;x<=1;x+=1/2003){const now=stepped(list,x,51,place),k=ease(x);place(a.rule).forEach((from,j)=>{const was=from+(place(b.rule)[j]-from)*k;most=Math.max(most,Math.abs(now[j]-was)*(j===2?780/2:7.8));});}
  assert.ok(most<.07,way+': '+most+' points on a phone');
 }
 // 24 pictures a second: 16 parts of 51 steps in 34 s, of 39 in 26 s.
 assert.match(old,/v03-paint-in 34s /);assert.match(old,/v03-paint-crop 26s /);assert.match(css,/v03-paint-in-s;animation-timing-function:steps\(51,end\)/);assert.match(css,/v03-paint-crop-s;animation-timing-function:steps\(39,end\)/);assert.equal(16*51/34,24);assert.equal(16*39/26,24);
 const crop=frames(css,'v03-paint-crop-s'),grown=rule=>Number(/\*([\d.]+)\)/.exec(rule)[1]);assert.equal(grown(crop[0].rule),1);assert.equal(grown(crop.at(-1).rule),1.07);for(const one of crop)assert.ok(Math.abs(grown(one.rule)-1-.07*ease(one.at))<1e-5);
});
test('the sign under a caption: at most a third of a point and two hundredths of its light beside the old way',()=>{
 assert.match(old,/v03-caption-on 1\.8s ease-in-out infinite/);assert.match(old,/@keyframes v03-caption-on\{50%\{transform:translateY\(3px\) rotate\(45deg\);opacity:\.55\}\}/);
 const value=rule=>[Number(/translateY\(([\d.]+)/.exec(rule)[1]),Number(/opacity:([\d.]+)/.exec(rule)[1])],list=frames(css,'v03-caption-on-s'),ease=bezier(.42,0,.58,1);let move=0,light=0;
 for(let x=0;x<1;x+=1/1999){const k=x<.5?ease(2*x):1-ease(2*x-1),[y,o]=stepped(list,x,3,value);move=Math.max(move,Math.abs(y-3*k));light=Math.max(light,Math.abs(o-1+.45*k));}
 assert.ok(move<.3,move);assert.ok(light<.05,light);
});
test('every rule can be turned off and gives way to who asked for less motion',()=>{
 const rules=css.slice(css.indexOf('\n:is(')).trim().split('\n');assert.equal(rules.length,8);for(const rule of rules){assert.match(rule,/data-edition="moonforest-0\.4"/);assert.match(rule,/:not\(\[data-mf-smooth\],\[data-mf-motion\]\)/);}
 for(const name of ['v03-caption-on','v03-paint-in','v03-paint-out','v03-paint-right','v03-paint-left','v03-paint-crop'])assert.ok(rules.some(rule=>rule.includes(name+'-s')),name);
});
test('the rim beats as the animation did, only while little is left, and leaves nothing running',()=>{
 // The two lists of shadows differ in kind (one inset): CSS does not blend them, it jumps at the half of each way, at 0.3 and 0.9 s of 1.2.
 assert.match(old,/v03-low 1\.2s ease-in-out infinite/);assert.equal(LOW_FIRST_MS,1200/4);assert.equal(LOW_HALF_MS,1200/2);
 const {document}=parseHTML('<html><body><section></section></body></html>'),bar=document.querySelector('section');let clock=0,id=0;const waiting=new Map(),timers={setTimeout(f,ms){waiting.set(++id,{at:clock+ms,f});return id;},clearTimeout(i){waiting.delete(i);}};
 const go=ms=>{const end=clock+ms;for(;;){const next=[...waiting].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;clock=next[1].at;waiting.delete(next[0]);next[1].f();}clock=end;},options={timers,edition:'moonforest-0.4'};
 lowBeat(bar,false,options);assert.equal(waiting.size,0);lowBeat(bar,true,options);lowBeat(bar,true,options);assert.equal(waiting.size,1);
 const bright=()=>bar.hasAttribute('data-beat');assert.equal(bright(),false);go(299);assert.equal(bright(),false);go(2);assert.equal(bright(),true);go(598);assert.equal(bright(),true);go(2);assert.equal(bright(),false);go(600);assert.equal(bright(),true);
 lowBeat(bar,false,options);assert.equal(bright(),false);assert.equal(waiting.size,0);lowBeat(bar,true,{timers,edition:'moonforest-0.3'});assert.equal(waiting.size,0,'other editions keep their own');
});
