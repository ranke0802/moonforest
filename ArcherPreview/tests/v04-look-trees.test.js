// The new trees of the land (src/v03/look/trees-*.js): the baked file is what the grower grows today, shapes are whole and light, they stand where the map's own trees stand with the same girth,
// no twins side by side, their leaves stay above the walkers' heads and the lens, and they give way to the eye by the game's own rules. Arithmetic only; how it looks is judged in the lab page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CARD,CELLS,PATCH,PATCH_POINTS,POINT,adrift,fromOctahedron,grow,woodPoints} from '../src/v03/look/trees-grow.js';
import {faults,openEnds,sections} from '../scripts/look-trees/widths.mjs';
import {STOCK,growStock} from '../src/v03/look/trees-stock.js';
import {fromHalf,readLibrary,toHalf,unpackCells} from '../src/v03/look/trees-library.js';
import {OLD,forestGap,kindOf,makeRoom,plainsGap,plant,spotsOf,streamGap,undergrowth} from '../src/v03/look/trees-place.js';
import {FAR_PIXELS,sharesAt} from '../src/v03/look/trees-draw.js';
import {PAGE,SIDES,TALL,farLayout,sideOf} from '../src/v03/look/trees-far.js';
import {BARKS,LEAF_BLOCK,WOOD_BLOCK,leafVertex} from '../src/v03/look/trees-glsl.js';
import {BARK_TONES,MORNING,dressForHour,unshow} from '../src/v03/look/trees-dress.js';
import {PALETTE} from '../src/v03/look/trees-palette.js';
import {createTreeView} from '../src/v03/look/trees-view.js';
import {createVeil} from '../src/v03/look/sky-veil.js';
import {TreeOcclusion} from '../src/tree-occlusion.js';
import {CHERRY,cherryPlaces} from '../src/v03/cherry-layout.js';
import {greatPlainsHeight} from '../src/great-plains-terrain.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';
import {FOREST_PLACEMENTS,forestRoadDistance} from '../src/monster-forest-layout.js';
import {monsterForestHeight} from '../src/monster-forest-terrain.js';

const file=new URL('../src/v03/look/files/trees.bin',import.meta.url),library=await readLibrary(fs.readFileSync(file));
const maps=[['great-plains',plains,greatPlainsHeight],['village',village,()=>0],['monster-forest',FOREST_PLACEMENTS,monsterForestHeight]].map(([id,list,heightAt])=>{
 const map={mapId:id,terrain:{heightAt},placements:list,villageRenderRecords:list.map(placement=>({placement}))},places=list.filter(p=>OLD[p.asset]).map(p=>({...p,collider:p.colliderRadius,y:heightAt(p.x,p.z)}));
 if(id==='great-plains')for(const p of cherryPlaces(list))places.push({...p,asset:'cherry',collider:CHERRY.trunk*p.scale,y:heightAt(p.x,p.z)});const own=places.length;makeRoom(places,map.villageRenderRecords);places.push(...undergrowth(places,map,{x:.575,y:.811,z:-.107}));return {id,map,places,own,rows:plant(places,library,id)};});

test('half floats and ways come back',()=>{
 for(const v of [0,1,-1,.5,.0625,3.14,-7.25,1e-3,12.34])assert.ok(Math.abs(fromHalf(toHalf(v))-v)<=Math.abs(v)*.001+1e-6,String(v));
 for(let i=0;i<600;i++){const o=(i*17%library.cardCount)*CARD;for(const k of [4,6,8,12]){const n=fromOctahedron(fromHalf(library.cards[o+k]),fromHalf(library.cards[o+k+1]));assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);}}
});
test('the baked file is what grows today',()=>{
 assert.equal(library.shapes.length,STOCK.length,'run node scripts/look-trees/bake.mjs');
 for(const i of STOCK.map((s,i)=>i).filter(i=>i===STOCK.length-1||i%6===0)){
  const s=growStock(STOCK[i]),row=library.shapes[i];assert.equal(row.name,s.name);assert.equal(row.cn,s.cards.length/CARD,s.name+': run node scripts/look-trees/bake.mjs');
  s.wood.forEach((list,k)=>assert.equal(row.wood[k][1],list.length/PATCH));
  for(let q=0;q<Math.min(s.cards.length,CARD*40);q++){const v=fromHalf(library.cards[row.c0*CARD+q]);assert.ok(Math.abs(v-s.cards[q])<.017,s.name+' '+q);if(q%CARD===14)assert.equal(Math.floor(v),Math.floor(s.cards[q]),'the painted cell of a bunch');}
 }
});
test('every shape is whole, light, and drawn in full blocks',()=>{
 const kinds=new Map();
 for(const s of library.shapes){
  kinds.set(s.kind,(kinds.get(s.kind)??0)+1);assert.ok(s.cn*2+s.wood[0][1]*24<15600,s.name+' is too heavy near by');assert.ok(s.cn*2+s.wood[1][1]*12<8600,s.name+' is too heavy in the middle distance');
  // one skin for every distance: what is drawn farther off are the first patches of what is drawn near by, stem and limbs
  assert.equal(s.wood[1][0],s.wood[0][0]);assert.ok(s.wood[1][1]<=s.wood[0][1]);
  for(const [from,n] of s.wood){assert.equal(n%WOOD_BLOCK,0);assert.ok(from+n<=library.patchCount);}
  for(let i=0;i<s.cn;i++){const o=(s.c0+i)*CARD,cell=Math.floor(fromHalf(library.cards[o+14]));assert.ok(cell>=0&&cell<CELLS.length);assert.ok(!CELLS[cell].startsWith('bark'));for(let k=0;k<CARD;k++)assert.ok(Number.isFinite(fromHalf(library.cards[o+k])));}
  // boughs and trunks go into the ground, never hover over it
  if(s.trunk>.05&&s.kind!=='log'){let low=9;for(let i=s.wood[0][0]*PATCH;i<(s.wood[0][0]+s.wood[0][1])*PATCH;i+=POINT){const y=fromHalf(library.wood[i+1]);if(y>-.99)low=Math.min(low,y);}assert.ok(low<-.2,s.name+' stands on the ground instead of in it');}
 }
 for(const kind of ['oak','lime','birch','beech','young','cherry','fir'])assert.ok(kinds.get(kind)>=3,kind);assert.ok(PATCH===PATCH_POINTS*POINT);
});
test('a limb only ever gets thinner from where it leaves the stem to its tip, is thinner than what carries it, and begins inside its skin',()=>{
 for(const [kind,at] of [['cherry',1],['oak',0],['beech',2],['lime',2],['sick',1],['dead',0]]){const s=STOCK.filter(s=>s.kind===kind)[at],g=grow(s.kind,s.seed,s.change),wrong=faults(g);assert.deepEqual(wrong.map(f=>f.piece+' at '+f.at.toFixed(2)+' m: '+f.what),[],s.kind+'-'+s.seed);assert.deepEqual(openEnds(g),[],s.kind+'-'+s.seed+': a limb whose open end would be seen at its carrier');
  const limbs=g.chains.filter(c=>c.level===1&&c.length>1.5&&sections(g,c).length>3);assert.ok(limbs.length>=(kind==='beech'?2:3),kind);
  // and it leaves the stem with a collar, never with a waist
  for(const c of limbs){const q=sections(g,c),u=c.at(c.free).t,v=c.lord.at(c.from).t;if(u[0]*v[0]+u[1]*v[1]+u[2]*v[2]>.80)continue;   // (a steep one has its collar in the crotch, where it is not yet free)
   assert.ok(q[0].width>=q[Math.min(q.length-1,4)].width*1.06,kind+' '+c.piece+': no collar');}}
});
// The author, 2026-12-30, 12:31: limbs grow out of the stem naturally and get thinner section by section, where they bend or fork.
test('limbs are chains of shoots: uneven in length, as good as equally thick within, thinner behind every node, thin at their ends; no two leave the stem at one height or face each other',()=>{
 for(const [kind,at] of [['cherry',0],['oak',3],['beech',1],['lime',1],['young',0],['sick',2]]){
  const s=STOCK.filter(s=>s.kind===kind)[at],g=grow(s.kind,s.seed,s.change),name=s.kind+'-'+s.seed,long=[],steps=[];let lost=0,atNodes=0,all=0,near=0;
  for(const c of g.chains){
   if(!c.stub)assert.ok(c.R[c.R.length-1]*2<=.02,name+': a free end of '+(c.R[c.R.length-1]*200).toFixed(1)+' cm');
   const nodes=c.knots.filter(k=>!k.soft);nodes.forEach((k,i)=>{if(c.at(k.s).r<Math.min(.02,g.trunk*.06)||!nodes[i+1])return;long.push(nodes[i+1].s-k.s);steps.push(k.step);});
   // where a limb gets thinner: on the nodes and just behind them, hardly between them (from where it has left its carrier to where it is a twig)
   for(let q=(c.level?c.free+.25:nodes[0]?.s??9);q<c.length-.3;q+=.02){const r=c.at(q).r;if(r<.012)break;const d=Math.max(0,r-c.at(q+.02).r)/r;lost+=d;all++;if(nodes.some(k=>q>k.s-.05&&q<k.s+r*1.4+.05)){near++;atNodes+=d;}}
  }
  assert.ok(atNodes/lost>.62&&atNodes/lost>1.35*near/all,name+': '+(atNodes/lost*100).toFixed(0)+' % of the thickness goes at the nodes, which are '+(near/all*100).toFixed(0)+' % of the length');
  const mean=long.reduce((a,b)=>a+b,0)/long.length,spread=Math.sqrt(long.reduce((a,b)=>a+(b-mean)**2,0)/long.length)/mean;assert.ok(long.length>30&&spread>.2,name+': shoots all of a length: '+spread.toFixed(2));assert.ok(steps.every(v=>v>0)&&steps.reduce((a,b)=>a+b,0)/steps.length>.06,name+': no step at the nodes');
  const first=g.bones[0].first;for(let i=1;i<first.length;i++){assert.ok(first[i].y-first[i-1].y>=.07,name+': two limbs at one height');const d=Math.abs(((first[i].turn-first[i-1].turn)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI);assert.ok(d>.6,name+': two limbs one over the other');}
  const gaps=first.slice(1).map((f,i)=>f.y-first[i].y);assert.ok(Math.max(...gaps)>Math.min(...gaps)*1.5,name+': limbs in even steps');
 }
});
test('a bush beside a house draws in as a whole, its dark heart too',()=>{
 let close=0;for(const {id,rows} of maps)for(const r of rows)if(r.kind==='bush'||r.kind==='fern'){assert.equal(r.girth,r.wide,id);if(r.wide<.6)close++;}assert.ok(close>0,'none stands beside a house: nothing was tested');
});
test('blossom and leaves sit on thin wood and leave the limbs to be seen; firs carry no needles without a bough, whatever their crown is raised by',()=>{
 for(const [kind,at,open] of [['cherry',2,.5],['oak',1,.35]]){const s=STOCK.filter(s=>s.kind===kind)[at],g=grow(s.kind,s.seed,s.change),thick=[];for(const c of g.chains)for(let q=.8;q<c.length;q+=.1){const w=c.at(q);if(w.r>.036)thick.push(w);}
  let on=0;for(let i=0;i<g.count;i++){const o=i*CARD,p=g.cards;for(const w of thick)if(Math.hypot(p[o]-w.p[0],p[o+1]-w.p[1],p[o+2]-w.p[2])<w.r+p[o+3]*.3){on++;break;}}
  assert.ok(on<=(kind==='oak'?22:0),kind+': '+on+' bunches on thick limbs');assert.ok(g.seen>=open,kind+': of its limbs only '+g.seen?.toFixed(2)+' is to be seen');}
 for(const s of STOCK.filter(s=>s.kind==='fir')){const g=grow(s.kind,s.seed,s.change);let low=9;for(let i=0;i<g.count;i++)low=Math.min(low,g.cards[i*CARD+1]);assert.ok(low>.9,'fir-'+s.seed+': needles at '+low.toFixed(2)+' m, below the knee of its stem');}
 const text=leafVertex('');assert.ok(text.includes('p.y+=wintry?trLift(a.y,1.4):world1.y;'),'a bunch is raised by the whole of what its crown is raised by; a spray of twigs goes with the wood it stands on');
});
test('no bunch of leaves hangs in the air: each holds on to wood that is drawn, or to a bunch that does',()=>{
 for(const s of library.shapes){
  if(['fir','bush','fern'].includes(s.kind)||!s.cn)continue;const patches=[],[w0,n]=s.wood[0];for(let q=w0;q<w0+n;q++)patches.push(Array.from(library.wood.subarray(q*PATCH,(q+1)*PATCH),fromHalf));
  const bunches=[];for(let k=s.c0;k<s.c0+s.cn;k++){const at=i=>fromHalf(library.cards[k*CARD+i]);bunches.push({p:[at(0),at(1),at(2)],half:at(3),grow:fromOctahedron(at(4),at(5)),spray:Math.abs(at(11))<.3});}
  const gone=adrift(bunches,woodPoints(patches),.03).filter(v=>v).length;assert.equal(gone,0,s.name+': '+gone+' of '+s.cn+' hang on nothing');}
 // (and the question itself is not blind)
 const wood=[[0,0,0]],one={half:.4,grow:[0,1,0],spray:false};assert.deepEqual(adrift([{...one,p:[.3,0,0]},{...one,p:[.7,0,0]},{...one,p:[2,0,0]},{...one,p:[.3,.5,0],spray:true},{...one,p:[.3,1.4,0],spray:true}],wood),[false,false,true,false,true]);
});
test('winter: broad-leaved trees and bushes have a list of bare twigs that is no heavier than their leaves, every one of them grows out of wood that is drawn; firs keep their needles',()=>{
 const bare=new Set(['oak','lime','birch','birches','beech','young','cherry','sick','bush']),twigs=CELLS.indexOf('twigs');assert.ok(twigs>=0);
 for(const s of library.shapes){
  assert.equal(s.wn>0,bare.has(s.kind),s.name);if(!s.wn)continue;if(s.kind!=='bush')assert.ok(s.wn<=s.cn,s.name+': '+s.wn+' sprays, '+s.cn+' bunches of leaves');
  const wood=[],[w0,n]=s.wood[0];for(let i=w0*PATCH;i<(w0+n)*PATCH;i+=POINT)wood.push([fromHalf(library.wood[i]),fromHalf(library.wood[i+1]),fromHalf(library.wood[i+2]),fromHalf(library.wood[i+11])]);
  let dry=0;for(let k=s.w0;k<s.w0+s.wn;k++){const o=k*CARD,at=i=>fromHalf(library.cards[o+i]),p=[at(0),at(1),at(2)],h=at(3),up=fromOctahedron(at(4),at(5)),tip=p.map((v,i)=>v+up[i]*h*2),cell=Math.floor(at(14));
   if(cell!==twigs){dry++;assert.ok(s.kind==='oak'||s.kind==='beech'||s.kind==='cherry',s.name+': dry leaves');continue;}
   assert.ok(tip[1]<=s.top+.03&&Math.hypot(tip[0],tip[2])<=s.reach+.05,s.name+': a spray reaches out of its picture');assert.ok(at(11)>.2&&at(11)<=1.2,'how broad it is');
   if(s.kind==='bush'){assert.ok(p[1]<.05&&Math.hypot(p[0],p[2])<.6);continue;}
   // (points of the skin stand up to half a metre apart along a straight shoot)
   let d=1e9;for(const w of wood)d=Math.min(d,(w[0]-p[0])**2+(w[1]-p[1])**2+(w[2]-p[2])**2);assert.ok(Math.sqrt(d)<.62,s.name+': a spray begins '+Math.sqrt(d).toFixed(2)+' m from the nearest wood');}
  if(s.kind==='oak'||s.kind==='beech'||s.kind==='cherry')assert.ok(dry>10&&dry<70,s.name+': '+dry+' sprays of dry leaves');}
});
test('winter: the far pictures have a page of their own in the same layout, and it is fetched only when the season asks for it',async()=>{
 const {width,height}=farLayout(library.shapes),b=fs.readFileSync(new URL('../src/v03/look/files/far-winter.webp',import.meta.url));assert.equal(b.toString('latin1',12,16),'VP8 ');assert.equal(b.readUInt16LE(26)&16383,width);assert.equal(b.readUInt16LE(28)&16383,height*2.5,'run far.mjs with WINTER=1');
 const {TreeStock}=await import('../src/v03/look/trees-draw.js'),asked=[],turned=[],page={shade:{update:v=>turned.push(v)},way:{update:v=>turned.push(v)}},stock=Object.assign(Object.create(TreeStock.prototype),{page,bare:0,asked:0,disposed:false,ask:async bare=>{asked.push(bare);return {shade:'s'+bare,way:'w'+bare};}});
 stock.turn(0);assert.deepEqual(asked,[]);stock.turn(2);stock.turn(2);await 0;await 0;await 0;assert.deepEqual(asked,[2]);assert.deepEqual(turned,['s2','w2']);assert.equal(stock.bare,2);
 // turned back before the pages came: the late one is not put on
 stock.turn(0);stock.turn(2);for(let i=0;i<6;i++)await 0;assert.equal(stock.bare,2);
 // autumn: the cherries' pictures are laid into the page with leaves, and nobody else's
 const {farCopy}=await import('../src/v03/look/trees-far.js'),layout=farLayout(library.shapes),make=v=>({shade:new Uint8Array(layout.width*layout.height*2).fill(v),way:new Uint8Array(layout.width*layout.height/2).fill(v)}),leaf=make(1),bare=make(2);
 library.shapes.forEach((s,i)=>{if(s.kind==='cherry')farCopy(layout,i,bare,leaf);});let mine=0;library.shapes.forEach((s,i)=>{const L=layout.list[i];if(!L)return;for(const [x,y] of L.at){const want=s.kind==='cherry'?2:1;for(const [a,b] of [[0,0],[L.wide-1,0],[0,L.tall-1],[L.wide-1,L.tall-1],[L.wide>>1,L.tall>>1]]){assert.equal(leaf.shade[((y+b)*layout.width+x+a)*2+1],want,s.name);assert.equal(leaf.way[(((y+b)>>1)*(layout.width/2)+((x+a)>>1))*2],want,s.name);}if(want===2)mine+=L.wide*L.tall*2;}});
 assert.equal(leaf.shade.reduce((n,v)=>n+(v===2?1:0),0),mine,'not a texel more');
});
test('from one weight to the next nothing is ever half there',()=>{
 const out=[0,0,0,0];for(let l=0;l<=2.0001;l+=.01){sharesAt(Math.min(2,l),out);const [near,mid,leaves,card]=out;assert.ok(Math.max(near,mid,card)>=1-1e-9,'wood at '+l.toFixed(2));assert.ok(Math.max(leaves,card)>=1-1e-9,'leaves at '+l.toFixed(2));for(const v of out)assert.ok(v>=0&&v<=1);}
 assert.deepEqual([0,1,2].map(l=>[...sharesAt(l,[0,0,0,0])]),[[1,0,1,0],[0,1,1,0],[0,0,0,1]]);
});
test('the far pictures: eight sides of every tree, none over another, the file belongs to the shapes',()=>{
 const {list,width,height}=farLayout(library.shapes),taken=new Uint8Array(width*height/4);assert.equal(width,PAGE);
 library.shapes.forEach((s,i)=>{const L=list[i];if(!TALL[s.kind]){assert.equal(L,null);return;}assert.equal(L.at.length,SIDES);assert.ok(L.half>=s.reach&&L.half<s.reach*1.2,s.name);
  for(const [x,y] of L.at){assert.ok(x>=0&&y>=0&&x+L.wide<=width&&y+L.tall<=height&&x%2===0&&y%2===0);for(let j=y/2;j<(y+L.tall)/2;j++)for(let k=x/2;k<(x+L.wide)/2;k++){assert.equal(taken[j*width/2+k],0,s.name);taken[j*width/2+k]=1;}}});
 const b=fs.readFileSync(new URL('../src/v03/look/files/far.webp',import.meta.url));assert.equal(b.toString('latin1',12,16),'VP8 ');assert.equal(b.readUInt16LE(26)&16383,width);assert.equal(b.readUInt16LE(28)&16383,height*2.5,'run far.mjs and far.py after bake.mjs');
 for(let k=0;k<SIDES;k++){const a=k/SIDES*2*Math.PI+.7;assert.ok(Math.abs(sideOf(Math.sin(a)*9,Math.cos(a)*9,.7)-k)<1e-6||k===0);}
});
for(const {id,places,own,rows} of maps){
 test(id+': every tree of the map has its new crown on the same foot with the same girth and height',()=>{
  assert.equal(rows.length,places.length);
  for(const t of rows){const p=places[t.place],s=library.shapes[t.shape];assert.equal(t.x,p.x);assert.equal(t.z,p.z);assert.equal(t.y,p.y);assert.equal(s.kind,kindOf(p,id));
   if(OLD[p.asset].trunk>0&&s.trunk>0){const now=s.trunk*t.size*t.girth,was=OLD[p.asset].trunk*(p.scale??1);assert.ok(now>was*.62&&now<was*1.45,p.id+' trunk '+now.toFixed(2)+' was '+was.toFixed(2));}
   if(s.kind!=='log'){const h=s.height*t.size,was=OLD[p.asset].height*(p.scale??1);assert.ok(Math.abs(h/was-1)<.12,p.id);}}
 });
 test(id+': leaves hang above the lens where one walks',()=>{
  // the eye stands 1.5 to 2.5 m high behind her; low trees and what is meant to be low are asked to give way instead (trees-view.js)
  let asked=0;for(const t of rows){const p=places[t.place],s=library.shapes[t.shape];if(!s.cn||p.soft||['bush','fern','log','young'].includes(t.kind))continue;if((OLD[p.asset].height*(p.scale??1))<5.4)continue;asked++;const foot=s.low*t.size+t.lift;assert.ok(foot>=(t.kind==='fir'?1.0:3.1)-.01,p.id+' '+s.name+' hangs down to '+foot.toFixed(2)+' m');}
  assert.ok(asked>100,String(asked));
 });
 test(id+': no stem is thicker than what stops a walker there, no crown reaches into a house, a wall or over a well',()=>{
  for(const r of rows){const p=places[r.place],s=library.shapes[r.shape];if(p.soft||['log','bush','fern'].includes(r.kind))continue;
   if(p.collider>.1)assert.ok(s.trunk*r.size*r.girth<=p.collider+.005,p.id+' '+r.kind);assert.ok(s.reach*r.size*r.wide<=p.room+.1,p.id+' '+r.kind+' reaches '+(s.reach*r.size*r.wide).toFixed(1)+' m, there are '+p.room.toFixed(1));}
 });
 test(id+': no twins side by side, and the same wood at every visit',()=>{
  let twins=0,pairs=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.kind!==b.kind||a.kind==='fern'||a.kind==='bush')continue;if(Math.hypot(a.x-b.x,a.z-b.z)<9){pairs++;const turn=Math.abs(Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)));if(a.shape===b.shape&&turn<.7)twins++;}}
  assert.ok(twins<=pairs*.03+1,twins+' of '+pairs+' show the same side');assert.deepEqual(plant(places,library,id).map(t=>[t.shape,t.yaw]),rows.map(t=>[t.shape,t.yaw]));
 });
 test(id+': what grows between the trees keeps off roads and water',async()=>{
  const {plainsRoadGap}=await import('../src/v03/cherry-layout.js'),{plainsStreamDistance}=await import('../src/great-plains-layout-base.js'),{villageRoadDistance}=await import('../src/village-layout-base.js');
  const soft=places.slice(own);assert.ok(soft.length>60&&soft.length<(id==='monster-forest'?760:420),String(soft.length));for(const p of soft){assert.ok(p.soft);if(id==='monster-forest')assert.ok(forestRoadDistance(p.x,p.z)>.6);else if(id==='great-plains'){assert.ok(plainsRoadGap(p.x,p.z)>.8);assert.ok(plainsStreamDistance(p.x,p.z)>3);}else assert.ok(villageRoadDistance(p.x,p.z)>1.5);}
 });
 test(id+': the list for the ground and its shade',()=>{const spots=spotsOf(rows,places,library);assert.equal(spots.length,rows.length*8);for(let i=0;i<spots.length;i+=8){assert.ok(spots[i+6]>spots[i+5]-1e-3&&spots[i+4]>0,rows[i/8].kind);assert.ok(spots[i+7]>=0&&spots[i+7]<=4);}});
}
test('the quick answers about roads and stream are the map\'s own',async()=>{
 const {plainsRoadGap}=await import('../src/v03/cherry-layout.js'),{plainsStreamDistance}=await import('../src/great-plains-layout-base.js');
 for(let i=0;i<160;i++){const x=(i*37)%240-120,z=(i*53)%240-120;assert.ok(Math.abs(plainsGap(x,z)-plainsRoadGap(x,z))<1e-9);assert.ok(Math.abs(streamGap(x,z)-plainsStreamDistance(x,z))<1e-9);}
 for(let i=0;i<600;i++){const x=(i*37%1600)/10-80,z=(i*91%1600)/10-80;assert.ok(Math.abs(forestGap(x,z)-forestRoadDistance(x,z))<1e-9);}
});
test('the tones of the hour: the palette in the morning, darker and cooler at night, blossom only in bloom',()=>{
 const tones=new Float32Array(12*5*3),barks=new Float32Array((BARKS+1)*BARK_TONES*3),colour=([r,g,b])=>({r,g,b});dressForHour(tones,barks,'summer',colour(MORNING.sun),colour(MORNING.sky));
 const want=parseInt(PALETTE.oak.summer[3].slice(1,3),16)/255;assert.ok(Math.abs(tones[9]-unshow(want))<2e-3);
 const night=new Float32Array(180);dressForHour(night,barks,'summer',colour([.03,.05,.12]),colour([.03,.05,.13]));assert.ok(night[9]<tones[9]*.2&&night[11]/night[9]>tones[11]/tones[9]);
 const bloom=new Float32Array(180);dressForHour(bloom,barks,'summer',colour(MORNING.sun),colour(MORNING.sky),true);assert.ok(bloom[6*15+9]>tones[6*15+9]*1.2);assert.equal(bloom[9],tones[9]);
});
test('a tree before her becomes a veil as a whole and comes back; the game\'s own rule rests meanwhile and wakes again',()=>{
 const shape=library.shapes.find(s=>s.kind==='oak'),row={place:0,shape:library.shapes.indexOf(shape),kind:'oak',dress:0,x:0,y:0,z:0,yaw:.4,size:1,wide:1,girth:1,lift:.5},beside={...row,place:1,x:0,z:14},places=[{id:'a',record:{root:{}}},{id:'b',record:{root:{}}}],rows=[row,beside];
 const roots=places.map(p=>p.record.root),woken=[],o={byRoot:new Map(),trees:[],treeBounds:new Float64Array(8),refreshRoots(list){for(const r of list){woken.push(r);const t={index:roots.indexOf(r)};this.byRoot.set(r,t);this.trees[t.index]=t;}}};roots.forEach((r,index)=>{const t={index,parts:[1],crown:{},near:true};o.byRoot.set(r,t);o.trees[index]=t;});
 const veil=createVeil(),view=createTreeView({map:{treeOcclusion:o},veil:()=>veil});view.set(rows,places,rows);veil.trees(spotsOf(rows,places,library),2);view.update(.016);
 assert.ok(o.trees.every(t=>t.parts.length===0&&t.crown===null&&!t.near)&&o.treeBounds.every(v=>v===1e12),'what the old trees would do is not asked');
 const look=(eye,her,seconds=1)=>{for(let t=0;t<seconds;t+=.05){veil.update(.05,eye,her,1.65);view.update(.05);}return [row.veil,beside.veil];},v=(x,y,z)=>({x,y,z});
 assert.deepEqual(look(v(-9,4.6,0),v(6,0,0)),[.25,1],'the crown stands between the eye and her, the tree beside does not');assert.deepEqual(look(v(-9,2,7),v(6,0,7)),[1,1]);
 // (in small steps: after a jump of the lens, a cut of a told scene, it is at once as it has to be: v04-look-veil.test.js)
 for(let k=0;k<=12;k++)veil.update(1e-6,v(-9,2+2.6*k/12,7-7*k/12),v(6,0,7-7*k/12),1.65);
 const quick=look(v(-9,4.6,0),v(6,0,0),.2)[0];assert.ok(quick>.25&&quick<.6,'within a quarter of a second, not at once: '+quick);look(v(-9,2,7),v(6,0,7));
 // whoever asks by name
 assert.ok(view.fade('b',.1));view.update(.5);view.update(.5);assert.ok(Math.abs(beside.veil-.1)<1e-9);assert.equal(row.veil,1);view.fade('b',1);view.update(1);assert.equal(beside.veil,1);assert.equal(view.fade('nobody',.5),false);
 view.rest(false);assert.equal(woken.length,2);view.rest(true);view.update(.6);assert.ok(o.trees.every(t=>t.look));look(v(-9,4.6,0),v(6,0,0));view.dispose();assert.equal(woken.length,4);assert.equal(row.veil,1);
});
test('the painted cells are unpacked upright, colour and outline together',()=>{
 const W=2048,H=256,px=new Uint8ClampedArray(W*H*4).fill(255);px[(0*W+0)*4]=11;px[(0*W+256)*4]=77;px[(255*W+512)*4]=22;const {data,layers}=unpackCells(px,W,H);
 assert.equal(layers,4);assert.equal(data[255*256*4],11);assert.equal(data[255*256*4+3],77);assert.equal(data[256*256*4],22);
});
test('a felled tree follows the game\'s own hinge, leaves a stump, and stands again when the game takes it back',async()=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{TransformNode}=await import('@babylonjs/core/Meshes/transformNode.js'),{Mesh}=await import('@babylonjs/core/Meshes/mesh.js'),{Quaternion,Vector3}=await import('@babylonjs/core/Maths/math.vector.js'),{createFalls,hinge,CUT}=await import('../src/v03/look/trees-fall.js');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const root=new TransformNode('fallen-oak-1',scene),node=new TransformNode('fallen-oak-1-1',scene),mesh=new Mesh('fallen-oak-1-1-paint',scene);root.position.set(10,2,-4);root.rotation.y=.7;root.scaling.setAll(.6);node.parent=root;node.position.set(0,.9,0);node.rotationQuaternion=Quaternion.Identity();mesh.parent=node;
 const still=hinge(node);for(let i=0;i<16;i++)assert.ok(Math.abs(still.m[i]-(i%5===0?1:0))<1e-6);
 Quaternion.RotationAxisToRef(Vector3.Right(),1.49,node.rotationQuaternion);const m=hinge(node),foot=new Vector3(10,2+.9*.6,-4),top=foot.add(new Vector3(0,6,0));
 assert.ok(Vector3.TransformCoordinates(foot,m).subtract(foot).length()<1e-6,'the hinge stays');const lies=Vector3.TransformCoordinates(top,m).subtract(foot);assert.ok(Math.abs(lies.length()-6)<1e-6);assert.ok(lies.y<.6&&Math.abs(Math.atan2(lies.x,lies.z)-.7)<1e-6,'it lies the way the game lays it');
 const row={place:0,veil:1,cut:0,phase:1.5},records=[{id:'oak-1',record:{destructionHidden:true}}],falls=createFalls({scene});
 assert.ok(falls.update(.2,[row],records));assert.equal(falls.ghosts.length,1);assert.equal(row.cut,CUT);assert.equal(mesh.isVisible,false);assert.ok(Math.floor(falls.ghosts[0].phase/100)===1&&falls.ghosts[0].cut<0);
 records[0].record.destructionHidden=false;assert.ok(falls.update(.2,[row],records));assert.equal(falls.ghosts.length,0);assert.equal(row.cut,0);assert.equal(mesh.isVisible,true);falls.dispose();scene.dispose();engine.dispose();
});

test('the field in an engine: felled trees by plain numbers, the season turns bunch by bunch, everything is given back',async()=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{FreeCamera}=await import('@babylonjs/core/Cameras/freeCamera.js'),{Vector3,Vector4}=await import('@babylonjs/core/Maths/math.vector.js'),{Color3}=await import('@babylonjs/core/Maths/math.color.js'),{ENDS,LIMBS,TWIGS,TreeField,TURN}=await import('../src/v03/look/trees-draw.js');
 const engine=new NullEngine();engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,2,8),scene);camera.setTarget(new Vector3(0,2,0));
 const now=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.onBeforeCameraRenderObservable.observers.length],before=now(),light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0)},glsl:'',names:[],samplers:[],wear:m=>m};
 for(let round=0;round<3;round++){
  let season='spring';const cells={data:new Uint8Array(256*256*4),layers:1},layout=farLayout(library.shapes),far={shade:new Uint8Array(layout.width*layout.height*2),way:new Uint8Array(layout.width*layout.height/2),width:layout.width,height:layout.height},field=new TreeField({scene,light,library,cells,far:round===2?null:far,season:()=>season,bloom:()=>season==='spring'});field.setTrees(maps[0].rows.slice(0,40));field.shown=true;field.blocks=false;   // (every tree whole, also half out of the picture: v04-look-tree-blocks.test.js)
  
  const numbers=new Float32Array(64).fill(.5);field.fell(numbers);assert.equal(field.materials.length,round===2?7:8);for(const m of field.materials)assert.equal(m._vectors4Arrays.trFell,numbers,'plain numbers, not matrices');
  field.update(()=>({x:0,y:0,z:0}),.016);const spring=field.tones.slice();assert.equal(field.seasonal.y,0);assert.equal(field.seasonal.z,1);season='autumn';field.update(null,.016);
  const apart=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0),first=apart(field.tones,spring);assert.ok(first<.02,'no jump: '+first);let last=first;for(let t=0;t<TURN*.5;t+=.05)field.update(null,.05);const half=apart(field.tones,spring);assert.ok(half>last);assert.ok(field.seasonal.z>.4&&field.seasonal.z<.6&&field.seasonal.x===0&&field.seasonal.y===-2);
  for(let t=0;t<TURN;t+=.05)field.update(null,.05);assert.equal(field.seasonal.z,1);assert.ok(apart(field.tones,field.aim)<1e-4);
  const seen=()=>scene.setTransformMatrix(camera.getViewMatrix(true),camera.getProjectionMatrix(true));seen();field.choose(camera);
  // one oak walked away from: always all of its bunches at their own size, or its picture, never something in between that is not whole
  {const oak=maps[0].rows.find(r=>r.kind==='oak'),s=library.shapes[oak.shape],blocks=Math.ceil(s.cn/LEAF_BLOCK);let cards=0,whole=0;field.setTrees([{...oak,x:0,y:0,z:0,lift:0}]);
   for(let d=6;d<150;d+=.2){camera.position.set(0,2,d);seen();field.update(null,.05);field.dirty=true;field.choose(camera);const {leaf,card}=field,share=leaf.n?leaf.data[10]:0,far=card?.n?card.data[7]:0;assert.ok(leaf.n===0||leaf.n===blocks);assert.ok(Math.max(share,far)>.999,'at '+d.toFixed(1)+' m: '+share+' and '+far);if(share===1&&!far)whole++;if(far===1&&!share)cards++;if(leaf.n)assert.equal(leaf.data[3],Math.fround(oak.size));}
   assert.ok(whole>20,String(whole));assert.equal(cards>100,round!==2);
   // where thinner wood is left out, what is left runs out into a point at the radius at which it ends; the rest of the number is bark and dress as before
   {const code=rows=>{const out=[];for(let i=0;i<rows.n;i++)out.push(rows.data[i*16+11]);return out;},plain=oak.bark+16*oak.dress,at=d=>{camera.position.set(0,2,d);seen();field.update(null,1);field.dirty=true;field.choose(camera);field.update(null,1);field.dirty=true;field.choose(camera);};
    at(8);assert.ok(field.fine.n>0&&code(field.fine).every(v=>v===plain));at(16);assert.ok(field.wood.n>0&&code(field.wood).every(v=>v===plain),'all of it is there');
    // (with far pictures this small engine shows the picture there already)
    if(round===2){at(TWIGS+1);assert.deepEqual([...new Set(code(field.slim))].sort((a,b)=>a-b),[plain,plain+256*(15+16)],'the limbs without their twigs end at '+ENDS[1]);
     at(LIMBS+4);assert.deepEqual([...new Set(code(field.slim))],[plain+256*(15+16*3)],'the thick ones alone, at '+ENDS[3]);}}
   // a veil: out of the common lists, four draws of its own, the same rows for depth and colour
   camera.position.set(0,2,8);seen();const t=field.trees[0];t.veil=.25;field.touch();field.choose(camera);assert.equal(field.leaf.n,0);assert.equal(field.wood.n+field.fine.n+field.close.n,0);assert.deepEqual(field.veil.map(r=>r.n>0),[true,true,true,true]);assert.equal(field.veil[2].data[10],.25);assert.equal(field.sent.veiled,1);t.veil=1;field.touch();field.choose(camera);assert.equal(field.leaf.n,blocks);assert.equal(field.veil[0].n,0);
   // winter comes: both lists while it turns, then the bare twigs alone, no more triangles than with leaves; and back
   const list=()=>{field.dirty=true;field.choose(camera);const {data,n}=field.leaf,first=new Set();for(let i=0;i<n;i++)first.add(data[i*16+11]);return [...first].sort((a,b)=>a-b);},summer=(list(),field.sent.triangles);season='winter';field.update(null,.016);
   assert.deepEqual(list(),[t.dress,t.dress+16],'while the season turns both are drawn');assert.equal(Math.floor(field.seasonal.w/4),2);assert.equal(field.seasonal.w%4,1,'it was autumn before');for(let q=0;q<TURN+.1;q+=.05)field.update(null,.05);
   assert.deepEqual(list(),[t.dress+16]);assert.ok(field.sent.triangles<=summer+LEAF_BLOCK*2,'bare '+field.sent.triangles+', with leaves '+summer);assert.equal(field.leaf.data[8]+field.leaf.data[(field.leaf.n-1)*16+8]>0,true);
   let there=0;for(let i=0;i<field.leaf.n;i++)there+=Math.min(LEAF_BLOCK,field.leaf.data[i*16+8]);assert.equal(there,s.wn,'every spray once');
   season='spring';field.update(null,.016);assert.deepEqual(list(),[t.dress,t.dress+16]);for(let q=0;q<TURN+.1;q+=.05)field.update(null,.05);assert.deepEqual(list(),[t.dress]);
   // autumn: the cherries alone stand bare, the oak beside them keeps its leaves (chapter 2, act 3)
   const cherry=maps[0].rows.find(r=>r.kind==='cherry');field.setTrees([{...oak,x:3,y:0,z:0,lift:0},{...cherry,x:-3,y:0,z:0,lift:0}]);assert.deepEqual(list(),[oak.dress,cherry.dress].sort((a,b)=>a-b));
   season='autumn';for(let q=0;q<TURN+.1;q+=.05)field.update(null,.05);assert.deepEqual(list(),[oak.dress,cherry.dress+16].sort((a,b)=>a-b));season='winter';for(let q=0;q<TURN+.1;q+=.05)field.update(null,.05);assert.deepEqual(list(),[oak.dress+16,cherry.dress+16].sort((a,b)=>a-b));
   season='spring';for(let q=0;q<TURN+.1;q+=.05)field.update(null,.05);field.setTrees([t]);}
  field.dispose();field.dispose();await new Promise(done=>setTimeout(done,5));assert.deepEqual(now(),before,'round '+round);
 }
 scene.dispose();engine.dispose();
});

test('put on a running map, switched to and fro, taken off: the old trees come back and nothing is left behind',async()=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{FreeCamera}=await import('@babylonjs/core/Cameras/freeCamera.js'),{Mesh}=await import('@babylonjs/core/Meshes/mesh.js'),{Vector3,Vector4}=await import('@babylonjs/core/Maths/math.vector.js'),{Color3}=await import('@babylonjs/core/Maths/math.color.js'),{createTrees,createAir}=await import('../src/v03/look/trees-part.js'),{dropStock,stockBytes}=await import('../src/v03/look/trees-keep.js'),options=await import('../src/v03/look/options.js');
 const engine=new NullEngine(),raw=engine.createRawTexture;engine.createRawTexture=(...a)=>{const t=raw.apply(engine,a);t.isReady=true;return t;};engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(-79,2,-22),scene);camera.setTarget(new Vector3(-79,2,-30));scene.activeCamera=camera;
 const had=[globalThis.__lookBytes,globalThis.Image,globalThis.document];let fetched=0;globalThis.__lookBytes=name=>{fetched++;return name==='trees.bin'?fs.readFileSync(file):null;};const page=farLayout(library.shapes);globalThis.Image=class{naturalWidth=2048;get naturalHeight(){return /far/.test(this.src)?page.height*2.5:1536;}async decode(){}};globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},clearRect(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})})};
 const own=maps[0].map.placements.filter(p=>OLD[p.asset]).slice(0,60),records=own.map((placement,i)=>({placement,root:{position:{y:0}},meshes:i%7===6?[]:[new Mesh('old-'+i,scene)]})),petals=new Mesh('v04-cherry-petals',scene),map={mapId:'great-plains',terrain:{heightAt:greatPlainsHeight},placements:maps[0].map.placements,villageRenderRecords:records,authoredPlacementRecords:[],placementRevision:0};
 const light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0),toward:new Vector3(.575,.811,-.107),night:0},weather:{rain:0,snow:0,wet:0,cloud:0,fog:0},glsl:'',names:[],samplers:[],wear:m=>m},shade=[];
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.onBeforeCameraRenderObservable.observers.length],before=count(),kept=()=>[before[0],before[1],before[2]+5,before[3]],seen=()=>records.filter(r=>r.meshes[0]?.isVisible).length,drawn=records.filter(r=>r.meshes.length).length;
 try{for(let round=0;round<3;round++){
  const ctx={scene,engine,camera,map,touch:round===1,options,light,sun:light.sun,weather:light.weather,season:'spring',asset:n=>n,focus:()=>({x:-79,y:0,z:-29}),shade:{trees:(list,n)=>shade.push(n)}},trees=createTrees(ctx),air=createAir(ctx);assert.equal(seen(),drawn,'until it is ready the land stays as it was');
  await Promise.race([trees.ready,new Promise((_,no)=>setTimeout(()=>no(new Error('not ready after 20 s')),20000).unref())]);assert.ok(trees.state.ready);assert.equal(seen(),0);assert.ok(shade.at(-1)>=own.length);const step=()=>{trees.update(.05);air.update(.05);};for(let i=0;i<12;i++)step();assert.equal(petals.layerMask,0);assert.equal(air.mesh.isEnabled(false),true);
  // a model that comes in later is hidden in the frame in which it comes
  const late=records[6];late.meshes.push(new Mesh('late',scene));step();assert.equal(late.meshes[0].isVisible,false);late.meshes.pop().dispose();
  const made=count();for(const on of [false,true,false,true]){trees.show(on);air.show(on);step();assert.equal(seen(),on?0:drawn);assert.equal(petals.layerMask===0,on);assert.equal(trees.field.shown,on);assert.equal(air.mesh.isEnabled(false),on);assert.deepEqual(count(),made,'nothing is made anew');}
  ctx.season='autumn';trees.season('autumn');air.season('autumn');step();assert.ok(trees.field.turned<1);
  air.dispose();trees.dispose();trees.dispose();await new Promise(done=>setTimeout(done,5));assert.equal(seen(),drawn);assert.notEqual(petals.layerMask,0);assert.equal(shade.at(-1),0);assert.deepEqual(count(),kept(),'round '+round+': only the five textures of the stock wait for the next map');assert.equal(ctx.lookTrees,null);assert.equal(fetched,1,'fetched and unpacked once');
 }
 assert.ok(stockBytes()>1e6);dropStock();dropStock();assert.deepEqual(count(),before);assert.equal(stockBytes(),0);
 }finally{[globalThis.__lookBytes,globalThis.Image,globalThis.document]=had;}
 scene.dispose();engine.dispose();
});

test('trees the author has placed by hand: they come after the map, get their crown where they stand, and the one they replace is left away',async()=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{FreeCamera}=await import('@babylonjs/core/Cameras/freeCamera.js'),{Mesh}=await import('@babylonjs/core/Meshes/mesh.js'),{TransformNode}=await import('@babylonjs/core/Meshes/transformNode.js'),{Quaternion,Vector3,Vector4,Matrix}=await import('@babylonjs/core/Maths/math.vector.js'),{Color3}=await import('@babylonjs/core/Maths/math.color.js'),{createTrees}=await import('../src/v03/look/trees-part.js'),{dropStock}=await import('../src/v03/look/trees-keep.js'),{lean}=await import('../src/v03/look/trees-fall.js'),options=await import('../src/v03/look/options.js');
 const engine=new NullEngine(),raw=engine.createRawTexture;engine.createRawTexture=(...a)=>{const t=raw.apply(engine,a);t.isReady=true;return t;};engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,2,8),scene);scene.activeCamera=camera;
 const had=[globalThis.__lookBytes,globalThis.Image,globalThis.document];globalThis.__lookBytes=name=>name==='trees.bin'?fs.readFileSync(file):null;const page=farLayout(library.shapes);globalThis.Image=class{naturalWidth=2048;get naturalHeight(){return /far/.test(this.src)?page.height*2.5:1536;}async decode(){}};globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},clearRect(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})})};
 const node=(name,x,z)=>{const root=new TransformNode(name,scene),facing=new TransformNode(name+'-asset',scene);root.position.set(x,0,z);facing.parent=root;return {root,facing};};
 const own=['a','b'].map((id,i)=>({placement:{id,asset:'tree-01-round-oak',kind:'tree',x:i*20,z:0,scale:1},...node(id,i*20,0),meshes:[new Mesh('old-'+id,scene)]})),map={mapId:'village',terrain:{heightAt:()=>0},placements:[],villageRenderRecords:own,authoredPlacementRecords:[],placementRevision:0};
 const light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0),toward:new Vector3(.575,.811,-.107),night:0},weather:{},glsl:'',names:[],samplers:[],wear:m=>m},ctx={scene,engine,camera,map,options,light,sun:light.sun,weather:light.weather,season:'summer',asset:n=>n,focus:()=>({x:1,y:0,z:1})};
 try{
  const trees=createTrees(ctx);await trees.ready;const oaks=()=>trees.rows.filter(r=>trees.places[r.place].asset==='tree-01-round-oak');   // (of whatever kind stands for it)assert.equal(oaks().length,2);assert.equal(trees.rows.filter(r=>r.kind==='cherry').length,19,'the blossoms beyond the north gate');
  // the author has moved a and set one of his own; a loses its place in the map's list
  const hand=node('authored-a',-14,6);hand.root.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),.8);const record={...hand,instance:{assetId:'tree-01-round-oak',transform:{scale:1.2,aspect:[1.3,1,1.1]}},placement:{id:'a',scale:1.2},meshes:[new Mesh('by-hand',scene)]};
  map.authoredPlacementRecords=[record];own[0].authoredSuppressed=true;map.placementRevision=1;for(let i=0;i<40&&oaks().length<3;i++){trees.update(.3);await new Promise(done=>setTimeout(done,2));}trees.update(.6);
  const mine=oaks().find(r=>r.x===-14);assert.ok(mine,'it stands where he put it');assert.equal(record.meshes[0].isVisible,false);assert.equal(oaks().find(r=>r.x===0).none,true);assert.equal(mine.none,false);assert.ok(Math.abs(mine.size*library.shapes[mine.shape].height/(9*1.2)-1)<.09);
  // something else changes in that list: no tree is planted anew
  const rows=trees.rows;map.placementRevision=2;trees.update(.6);await new Promise(done=>setTimeout(done,20));assert.equal(trees.rows,rows);
  // struck: it leans with the game's own old tree and stands still again
  own[1].facing.rotation.x=.03;ctx.focus=()=>({x:19,y:0,z:1});for(let i=0;i<3;i++)trees.update(.2);const b=oaks().find(r=>r.x===20);assert.equal(Math.floor(b.phase/100),1);own[1].facing.rotation.x=0;trees.update(.05);assert.equal(Math.floor(b.phase/100),0);
  const m=lean(own[1].root,.03,0,{x:20,y:0,z:0},new Matrix()),foot=Vector3.TransformCoordinates(new Vector3(20,0,0),m),top=Vector3.TransformCoordinates(new Vector3(20,8,0),m);assert.ok(foot.subtract(new Vector3(20,0,0)).length()<1e-6);assert.ok(Math.abs(Math.hypot(top.x-20,top.z)-8*Math.sin(.03))<1e-5);
  trees.dispose();dropStock();
 }finally{[globalThis.__lookBytes,globalThis.Image,globalThis.document]=had;}
 scene.dispose();engine.dispose();
});
