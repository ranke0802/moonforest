// Cards cut to their picture (0.4, 2026-12-30): the four corners of a bunch of leaves stand close round what is painted (src/v03/look/trees-cut.js) instead of round a whole card, most of which is empty air. The picture stays the same, dot by dot: compared
// with the game's own programs in Mesa at 24 places, four seasons, three moments of the wind (99.3 to 100 % of the dots the same, of the rest nearly all by 1 of 255). Here: what makes it so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {CARDS_CUT,CUT,CUT_GLSL,PAINTED,ROOT,WHOLE,cardMesh} from '../src/v03/look/trees-cut.js';
import {CELLS} from '../src/v03/look/trees-grow.js';
import {leafVertex} from '../src/v03/look/trees-glsl.js';
const corners=c=>[0,1,2,3].map(i=>[c[i*2],c[i*2+1]]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/8;   // of a whole card
const slimOf=name=>name==='twigs'?ROOT:1,wholeOf=name=>{const k=slimOf(name);return [[-k,-1],[k,-1],[1,1],[-1,1]];};
test('the cuts belong to the picture that is there: whoever paints the cells anew runs scripts/look-trees/cut.py',()=>{
 assert.equal(createHash('sha1').update(fs.readFileSync(new URL('../src/v03/look/files/leaves.webp',import.meta.url))).digest('hex').slice(0,12),PAINTED);
});
test('every cell that is ever a card has its cut: four corners counted round, the first and the third on the diagonal along which the light has its fold, one on either side',()=>{
 const bark=name=>name.startsWith('bark')||name==='leaves'||name==='rings';assert.deepEqual(Object.keys(CUT),CELLS.filter(name=>!bark(name)));let all=0;
 for(const name in CUT){const k=slimOf(name),p=corners(CUT[name]),along=([x,y])=>x+k-(1+k)*(y*.5+.5);assert.equal(CUT[name].length,8,name);assert.ok(Math.abs(along(p[0]))<1e-9&&Math.abs(along(p[2]))<1e-9,name+': off the fold');assert.ok(along(p[1])>.05&&along(p[3])<-.05,name);
  for(let i=0;i<4;i++)assert.ok(cross(p[i],p[(i+1)%4],p[(i+2)%4])>0,`${name}: corner ${i} goes inwards`);for(const v of CUT[name])assert.ok(Math.abs(v)<=1.8,name);assert.ok(area(p)<=area(wholeOf(name))+1e-9,`${name}: ${area(p).toFixed(2)}`);all+=area(p);}
 assert.ok(all/18<.80,'on average '+(all/18).toFixed(2)+' of a card');assert.deepEqual(corners(CUT.twigs),wholeOf('twigs'),'a spray of winter was narrow at its root already');
});
test('what is reckoned for a corner is what the whole card has there, and between the corners it runs as over the whole card',()=>{
 // trees-glsl.js leafVertex: share
 const share=([x,y],low,k)=>{const rise=y*.5+.5,b=low?rise:.5*(rise+x+k*(1-rise)),c=low?.5*(1-rise+(x-rise)/k):rise-b;return low?[1-b-c,b,c]:[1-rise,b,c];};
 // a value over two triangles: three corners each, straight between them
 const inside=(T,p)=>{const [a,b,c]=T,d=cross(a,b,c),u=cross(b,c,p)/d,v=cross(c,a,p)/d;return [u,v,1-u-v];},over=(P,f,p)=>{for(const [i,j,q] of [[0,1,2],[0,2,3]]){const w=inside([P[i],P[j],P[q]],p);if(Math.min(...w)>=-1e-9)return w[0]*f[i]+w[1]*f[j]+w[2]*f[q];}return null;};
 let n=0;for(const name in CUT){const k=slimOf(name),W=wholeOf(name),P=corners(CUT[name]),light=[.31,.92,.55,.08],at=P.map((p,i)=>{const s=share(p,i<2,k),other=i<2?1:3;assert.ok(Math.abs(s[0]+s[1]+s[2]-1)<1e-9);for(const q of [0,1])assert.ok(Math.abs(s[0]*W[0][q]+s[1]*W[2][q]+s[2]*W[other][q]-p[q])<2e-9,name+' corner '+i);return s[0]*light[0]+s[1]*light[2]+s[2]*light[other];});
  for(let x=-.95;x<1;x+=.1)for(let y=-.95;y<1;y+=.1){const a=over(W,light,[x,y]),b=over(P,at,[x,y]);if(a===null||b===null)continue;n++;assert.ok(Math.abs(a-b)<1e-6,`${name} at ${x.toFixed(2)} ${y.toFixed(2)}`);}}
 assert.ok(n>4000,String(n));
});
test('the mesh: the same bunches, no more corners and triangles than before; whole cards as ever unless ?fast-cards=1 (the S23 draws no leaf from a cut one, seen 2026-12-31)',()=>{
 const cut=cardMesh(32,true),old=cardMesh(32,false);assert.equal(CARDS_CUT,false);assert.equal(cardMesh(32).p[0],-1);assert.equal(leafVertex(''),leafVertex('',false));assert.deepEqual(cut.i,old.i);assert.equal(cut.p.length,old.p.length);assert.deepEqual(old.p.slice(0,12),[-1,-1,0,1,-1,0,1,1,0,-1,1,0]);assert.deepEqual(old.i.slice(0,6),[0,1,2,0,2,3]);
 for(let k=0;k<32;k++)for(let c=0;c<4;c++)assert.deepEqual(cut.p.slice((k*4+c)*3,(k*4+c)*3+3),[c,0,k]);assert.deepEqual(WHOLE,wholeOf('oak-a').flat());
});
test('the program: a cut card asks the table by the cell it wears just now, a fan of a fir under snow stays whole; the whole card knows nothing of the table',()=>{
 const text=leafVertex('',true),old=leafVertex('',false);for(const word of [CUT_GLSL,'trCorner(int(layer+.5),nth)','fir&&lkSnow.x>0.','vCell=vec3(me*.5+.5,layer+own*.4);'])assert.ok(text.includes(word),word);
 assert.ok(text.indexOf('layer+=worn')<text.indexOf('trCorner(int(layer+.5),nth)'),'a cherry in leaf wears other cells than one in flower');assert.match(CUT_GLSL,new RegExp(`vec4 trCut\\[${CELLS.length*2}\\]`));
 for(const word of ['trCut','vec3 share','vec2 beside'])assert.ok(!old.includes(word),word);assert.ok(old.includes('vec2 me=position.xy;')&&!/position\.y/.test(old+text),'where a corner is, is said by me alone');for(const t of [text,old])assert.ok(!t.includes('undefined')&&!t.includes('${'));
});
