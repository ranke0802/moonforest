// Whether the game has taken a tree away is asked of the trees near her in every picture and of the far ones by turns (look/trees-view.js): the same trees are there as when all are asked.
import test from 'node:test';import assert from 'node:assert/strict';
const load=async search=>{globalThis.location={search};const m=await import('../src/v03/look/trees-view.js?'+encodeURIComponent(search||'usual'));delete globalThis.location;return m.createTreeView;};
const few=await load(''),all=await load('?fast-treeask=0');
let seed=7;const chance=()=>(seed=(seed*16807)%2147483647)/2147483647;
function field(n=700){
 const map={elenaDomainActive:false},records=[],make=()=>[];let asks=0;
 for(let i=0;i<n;i++){let hidden=false;const record={get destructionHidden(){asks++;return hidden;},set destructionHidden(v){hidden=v;},authoredSuppressed:false};records.push({id:'t'+i,record});}
 const at=records.map(()=>[chance()*240-120,chance()*240-120]),rows=()=>at.map(([x,z],place)=>({place,x,z,veil:1,none:false}));
 return {map,records,at,rows,take(){const v=asks;asks=0;return v;}};
}
test('near ones go in the same picture, far ones within twelve, those that go together go together',()=>{
 const f=field(),a=f.rows(),b=f.rows(),view=few({map:f.map}),old=all({map:f.map});view.set(a,f.records);old.set(b,f.records);
 const her={x:0,z:0},differs=()=>a.reduce((n,row,i)=>n+(row.none!==b[i].none),0);let late=0,worst=0;
 for(let p=0;p<6000;p++){
  // she gallops about: up to 14 m/s at 45 pictures a second
  her.x+=Math.cos(p*.011)*.31;her.z+=Math.sin(p*.017)*.31;
  const near=a.filter(r=>(r.x-her.x)**2+(r.z-her.z)**2<400);
  if(p%37===5&&near.length){const row=near[Math.floor(chance()*near.length)],r=f.records[row.place].record;r.destructionHidden=!r.destructionHidden;}
  if(p%401===50)for(const i of [3,99,240,555,698])f.records[i].record.authoredSuppressed=!f.records[i].record.authoredSuppressed;
  if(p%1501===700)f.map.elenaDomainActive=true;if(p%1501===760)f.map.elenaDomainActive=false;
  const one=view.update(1/45,her),two=old.update(1/45,her),d=differs();
  for(const row of a)if((row.x-her.x)**2+(row.z-her.z)**2<400)assert.equal(row.none,b[row.place].none,'near: '+row.place+' in picture '+p);
  if(d){late++;assert.ok(d<=5);}else late=0;worst=Math.max(worst,late);
  if(f.map.elenaDomainActive)assert.ok(a.every(r=>r.none),'the whole land goes at once');
  if(one!==two)assert.ok(d||late===0);
 }
 assert.ok(worst<=11,'a far one is late by at most eleven pictures: '+worst);
 for(let p=0;p<12;p++){view.update(1/45,her);old.update(1/45,her);}assert.equal(differs(),0);
});
test('a far group goes in one picture',()=>{
 const f=field(),a=f.rows(),view=few({map:f.map});view.set(a,f.records);const her={x:-119,z:-119};view.update(.02,her);
 const group=a.filter(r=>r.x>20&&r.z>20).slice(0,9);assert.ok(group.length===9);for(const r of group)f.records[r.place].record.authoredSuppressed=true;
 let seen=0;for(let p=0;p<12&&!seen;p++){const changed=view.update(.02,her),gone=group.filter(r=>r.none).length;assert.ok(gone===0||gone===9,'never a part of them: '+gone);assert.equal(changed,gone===9);seen=gone;}assert.equal(seen,9);
});
test('far fewer questions a picture; all at once when nobody says where she is, and with the switch off',()=>{
 const f=field(),view=few({map:f.map}),old=all({map:f.map});view.set(f.rows(),f.records);old.set(f.rows(),f.records);const her={x:0,z:0};view.update(.02,her);f.take();
 for(let p=0;p<120;p++){her.x+=.1;view.update(.02,her);}const some=f.take()/120;for(let p=0;p<120;p++)old.update(.02,her);const every=f.take()/120;
 assert.equal(every,700);assert.ok(some<130,'asked a picture: '+some);view.update(.02);assert.equal(f.take(),700);
});
test('after the map has changed the list near her is a new one',()=>{
 const f=field(40),g=field(60),view=few({map:f.map}),her={x:0,z:0};view.set(f.rows(),f.records);view.update(.02,her);const rows=g.rows();view.set(rows,g.records);
 const row=rows.reduce((m,r)=>r.x*r.x+r.z*r.z<m.x*m.x+m.z*m.z?r:m);g.records[row.place].record.destructionHidden=true;assert.equal(view.update(.02,her),true);assert.equal(row.none,true);view.dispose();assert.equal(view.update(.02,her),false);
});
