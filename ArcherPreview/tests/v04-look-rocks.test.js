// The great rocks of the land (src/v03/look/ground-rocks.js, grown by scripts/look/grow_rocks.py): whole forms that look outward, stand in the old rock's box and as high, keep their outline from degree to degree, wear grass on their
// ledges, and are drawn as fine as one is near. Arithmetic only; how they look is judged in the lab page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEGREES,GREAT,halves,readGreat} from '../src/v03/look/ground-rocks.js';
import {GREAT_FORM,growTable} from '../src/v03/look/ground-stones-grow.js';
import {GREAT_HIGH,GREAT_LIST,LEVEL_OF,OLD_ROCKS,STONE_NUMBERS,VEIL_LIST,layStones,pickStones,rockFoot,rockMemory,stampStones,stoneLists} from '../src/v03/look/ground-stones-place.js';
import {FOOT_REACH,askSite,createSite} from '../src/v03/look/ground-site.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import {standsOf} from '../src/v03/look/ground-places.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';
import {FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';

const file=readFileSync(new URL('../src/v03/look/files/ground-rocks.bin',import.meta.url)),bytes=file.buffer.slice(file.byteOffset,file.byteOffset+file.length),great=readGreat(bytes),table=growTable(great),BOX=[13.7,13,10];
const terrain=mapTerrainFactory('great-plains',true)(),site=createSite({id:'great-plains',terrain,placements:plains}),stones=layStones({placements:plains,terrain,site,great:great.length});
const corner=(list,t,k)=>list.subarray(t*24+k*8,t*24+k*8+8),plant=(list,t)=>list[t*24+6]>1.5;

test('three great forms in three degrees: whole, looking outward, in the box and as high as the rock they stand for',()=>{
 assert.equal(great.length,GREAT.length);assert.ok(file.length<700e3);
 for(const [f,form] of great.entries()){
  assert.equal(form.length,DEGREES);const stone=form.map(l=>{let n=0;for(let t=0;t<l.length/24;t++)if(!plant(l,t))n++;return n;});assert.ok(stone[0]>2000&&stone[0]<=3500,GREAT[f]+' '+stone);assert.ok(stone[1]<=stone[0]*.36&&stone[2]<=stone[1]*.36,GREAT[f]+' '+stone);
  form.forEach((list,g)=>{
   let volume=0,out=0,high=-9,low=9,wide=0,deep=0,green=0;const n=list.length/24;
   for(let t=0;t<n;t++){
    const [a,b,c]=[0,1,2].map(k=>corner(list,t,k)),p=[a,b,c].map(q=>[q[0]*BOX[0],q[1]*BOX[1],q[2]*BOX[2]]);for(const q of [a,b,c])for(const v of q)assert.ok(Number.isFinite(v));if(plant(list,t)){green++;continue;}
    const u=p[1].map((v,i)=>v-p[0][i]),w=p[2].map((v,i)=>v-p[0][i]),m=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];volume+=(p[0][0]*m[0]+p[0][1]*m[1]+p[0][2]*m[2])/6;
    const s=[0,1,2].map(k=>(a[3+k]+b[3+k]+c[3+k])/BOX[k]);if(m[0]*s[0]+m[1]*s[1]+m[2]*s[2]>0)out++;for(const q of [a,b,c]){high=Math.max(high,q[1]);low=Math.min(low,q[1]);wide=Math.max(wide,Math.abs(q[0]));deep=Math.max(deep,Math.abs(q[2]));assert.ok(q[6]>=0&&q[6]<=1);}
   }
   assert.ok(volume>250,`${GREAT[f]} at ${g}: ${volume.toFixed(0)} cubic metres`);assert.ok(out>(n-green)*.985,`${GREAT[f]} at ${g}: ${out} of ${n-green} look outward`);assert.ok(high>.93&&high<1.02,`${GREAT[f]} is ${high} high`);assert.ok(low<-.05,'it goes down into the ground');assert.ok(wide<.57&&deep<.66,`${GREAT[f]} ${wide} ${deep}`);assert.ok(green>50,'grass on its ledges: '+green);
  });
 }
 // nothing jumps on the way from one degree to the next: how high the outline is, seen from eight sides
 for(const [f,form] of great.entries())for(let side=0;side<8;side++){
  const c=Math.cos(side*.785),s=Math.sin(side*.785),line=form.map(list=>{const top=new Float32Array(24).fill(-1);for(let t=0;t<list.length/24;t++)if(!plant(list,t))for(let k=0;k<3;k++){const a=corner(list,t,k),b=corner(list,t,(k+1)%3);for(let q=0;q<=8;q++){const w=q/8,x=(a[0]*(1-w)+b[0]*w)*BOX[0]*c+(a[2]*(1-w)+b[2]*w)*BOX[2]*s,y=a[1]*(1-w)+b[1]*w,i=Math.floor((x+7.2)/14.4*24);if(i>=0&&i<24)top[i]=Math.max(top[i],y);}}return top;});
  for(const [g,most] of [[1,.045],[2,.09]]){let sum=0,n=0;for(let i=0;i<24;i++)if(line[0][i]>.05){sum+=Math.abs(line[0][i]-Math.max(0,line[g][i]));n++;}assert.ok(sum/n<most,`${GREAT[f]} from side ${side}, degree ${g}: ${(sum/n).toFixed(3)} of its height`);}
 }
});
test('half numbers are exact enough for a form',()=>{
 const from=new Float32Array([0,-.5,.4999,1.0312,-.1246,2.999,13.7,-13,.00004,.33333]),h=halves(from),back=v=>{const e=v>>10&31,m=v&1023,s=v>>15?-1:1;return e?s*2**(e-15)*(1+m/1024):s*2**-14*(m/1024);};
 for(let i=0;i<from.length;i++)assert.ok(Math.abs(back(h[i])-from[i])<Math.max(2e-6,Math.abs(from[i])*6e-4),`${from[i]} ${back(h[i])}`);
});
test('every rock too high to stand on is a great one, where it was and as high; without the file the land has its beds',()=>{
 const own=plains.filter(p=>OLD_ROCKS[p.asset]&&!p.hidden);let huge=0;const kinds=[0,0,0];
 own.forEach((p,i)=>{const r=stones.rows,o=i*STONE_NUMBERS,size=OLD_ROCKS[p.asset],k=p.scale??1;const old=rockFoot(p,terrain,size);assert.ok(Math.abs(r[o]-p.x)<1e-4&&Math.abs(r[o+2]-p.z)<1e-4&&Math.abs(r[o+1]+r[o+5]-old-size[1]*k)<1e-3,'its top is where it was');assert.ok(Math.abs(r[o+4]-size[0]*k)<1e-3&&Math.abs(r[o+6]-size[2]*k)<1e-3);if(r[o+7]<GREAT_FORM)assert.ok(Math.abs(r[o+1]-old)<1e-4);else{assert.ok(r[o+1]>=old-1e-4&&r[o+5]>size[1]*k*.54);if(p.id.startsWith('rim-cliff'))assert.ok(Math.abs(r[o+1]-terrain.heightAt(p.x,p.z))<.6,p.id+' stands on the land: '+(r[o+1]-terrain.heightAt(p.x,p.z)));}
  if(r[o+7]>=GREAT_FORM){huge++;kinds[r[o+7]-GREAT_FORM]++;assert.ok(size[1]*k>GREAT_HIGH);assert.ok(r[o+8]>=10&&r[o+8]<=11,'the shader knows it by its seed');}else{assert.ok(size[1]*k<=GREAT_HIGH||size[1]*k<=2.6,p.id);assert.ok(r[o+8]<=1);}});
 assert.ok(huge>=60,String(huge));assert.ok(kinds.every(n=>n>=6),'all three of them: '+kinds);
 const plain=layStones({placements:plains,terrain,site});for(let i=0;i<plain.count;i++)assert.ok(plain.rows[i*STONE_NUMBERS+7]<GREAT_FORM&&plain.rows[i*STONE_NUMBERS+8]<=1);assert.equal(growTable().levels.length,3);
 for(const [id,list,most] of [['village',settlementPlacements('village',[...village,...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]),30],['monster-forest',settlementPlacements('monster-forest',FOREST_PLACEMENTS),12]]){const ground=mapTerrainFactory(id,true)(),all=standsOf({mapId:id,placements:list}),one=createSite({id,terrain:ground,placements:all}),rows=layStones({placements:all,terrain:ground,site:one,great:3});let n=0;for(let i=0;i<rows.own;i++)if(rows.rows[i*STONE_NUMBERS+7]>=GREAT_FORM)n++;assert.ok(n>=most,id+' '+n);}
});
test('grass begins where the wall comes out of the turf, on every side of it',()=>{
 const copy={...site,place:site.place.slice()};stampStones(copy,stones,table);let near=0,inside=0;
 for(let i=0;i<stones.own;i++){const o=i*STONE_NUMBERS,r=stones.rows;if(r[o+7]<GREAT_FORM||Math.abs(r[o])>104||Math.abs(r[o+2])>104)continue;const c=Math.cos(r[o+3]),s=Math.sin(r[o+3]),at=(u,v)=>askSite(copy,r[o]+u*c+v*s,r[o+2]-u*s+v*c).foot;assert.ok(at(0,0)<.05,'none in its middle');inside++;for(const [u,v] of [[.62,0],[-.62,0],[0,.66],[0,-.66]])if(at(u*r[o+4],v*r[o+6])>.3)near++;}
 assert.ok(inside>10,String(inside));assert.ok(near>inside*1.6,`${near} of ${inside*4} sides are free (the others stand in each other)`);assert.ok(FOOT_REACH>2);
});
test('as fine as one is near, two at once only for a moment, and one before the eye is a glaze',()=>{
 const out=stoneLists([14,56,300,4,14,44,80,3]),fine=[.26,.040,.50,.25],k=Math.tan(.4),wide=k*360/740,memory=rockMemory(stones),i=[...Array(stones.own).keys()].filter(i=>stones.rows[i*STONE_NUMBERS+7]>=GREAT_FORM&&stones.rows[i*STONE_NUMBERS+4]>13)[0],o=i*STONE_NUMBERS,r=stones.rows,x=r[o],z=r[o+2],lists=d=>{pickStones(stones,table.levels,out,x-d,r[o+1]+4,z,1,0,0,0,0,1,0,1,0,k,wide,fine,memory);const has=[];for(let q=GREAT_LIST;q<8;q++)for(let n=0;n<out.count[q];n++)if(out.stone[q][n*4]===x&&out.stone[q][n*4+2]===z){const l=table.levels[LEVEL_OF[q]],first=out.size[q][n*4+3];assert.ok(first>=l.first&&first<l.first+l.corners*GREAT.length&&(first-l.first)%l.corners===0);has.push([q-GREAT_LIST,out.kind[q][n*4+2]]);}return has;};
 assert.deepEqual(lists(15),[[0,1]]);memory.cut=true;assert.deepEqual(lists(55),[[1,1]],'a cut: at once');assert.deepEqual(lists(110)[0][0],2);memory.cut=true;assert.deepEqual(lists(110),[[2,1]]);
 // running away from it and back, ten pictures a second: it goes over in a third of a second, both degrees in pixels of their own, and stands there whole when one stops anywhere
 const pass=()=>{for(let q=0;q<memory.gone.length;q++)if(memory.gone[q]<1)memory.gone[q]=Math.min(1,memory.gone[q]+.1/.35);};memory.cut=false;let both=0,turns=0,last=2;for(let n=0;n<420;n++){const d=n<210?120-n*.5:15+(n-210)*.5,has=lists(d);pass();assert.ok(has.length===1&&has[0][1]===1||has.length===2&&Math.abs(has[0][1]+has[1][1])<1e-6,JSON.stringify(has));if(has.length===2)both++;const now=memory.at[i];if(now!==last)turns++;last=now;}
 assert.equal(turns,4,'finer twice on the way there, coarser twice on the way back');assert.ok(both>=12&&both<=20,'for a moment: '+both);for(const d of [38,40,42,78,80,82]){for(let n=0;n<8;n++){lists(d);pass();}assert.equal(lists(d).length,1,'no dots at '+d);}
 r[o+10]=.3;assert.deepEqual(lists(15),[[VEIL_LIST,Math.fround(.3)]]);r[o+10]=1;
 // what a view costs: from the meadow towards the rim, all round
 let most=0;for(let q=0;q<60;q++){const a=q*.6,X=Math.cos(q)*60,Z=Math.sin(q*1.7)*60;pickStones(stones,table.levels,out,X,terrain.heightAt(X,Z)+2,Z,Math.sin(a),0,Math.cos(a),-Math.cos(a),0,Math.sin(a),0,1,0,k,wide,fine);let sum=0;for(let l=0;l<3;l++)sum+=out.count[GREAT_LIST+l]*Math.max(...table.levels[3+l].triangles);most=Math.max(most,sum);}assert.ok(most<60000,'triangles of great rocks in a view: '+most);console.log('great rocks in a view, at the most: '+most+' triangles');
});
