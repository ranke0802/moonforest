// Rika's back (2026-12-29, user: "리카 등 부분 모델이 이상함"): steel where the hole under her cape was closed with black cloth.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BACKPLATE,backplateZ,buildBackplate,underPlate} from '../src/v03/warrior-backplate.js';

const plate=buildBackplate(),steel=(BACKPLATE.columns+1)*(BACKPLATE.rows+1);
test('the plate reaches from the trim over the belt to under the cowl, from armpit to armpit',()=>{
 let low=9,high=-9,wide=0;for(const [x,y] of plate.rows.slice(0,steel)){low=Math.min(low,y);high=Math.max(high,y);wide=Math.max(wide,Math.abs(x));}
 assert.ok(low<1.17&&high>=1.4&&wide>.138&&wide<.15,JSON.stringify({low,high,wide}));
 // The torn rim (bind metres, read off the body): the plate begins below it.
 for(const [x,y] of [[0,1.173],[.036,1.184],[.07,1.202],[.104,1.204]])assert.ok(plate.rows.slice(0,steel).some(p=>Math.abs(Math.abs(p[0])-x)<.008&&p[1]<y-.002),x+' '+y);
});
test('it is one even sheet: no step between two neighbouring corners, every line lies outside it',()=>{
 for(let r=0;r<BACKPLATE.rows;r++)for(let c=0;c<BACKPLATE.columns;c++){const a=plate.rows[r*(BACKPLATE.columns+1)+c];for(const b of [plate.rows[r*(BACKPLATE.columns+1)+c+1],plate.rows[(r+1)*(BACKPLATE.columns+1)+c]])assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.024);}
 for(const [x,y,z] of plate.rows.slice(steel))assert.ok(z<backplateZ(x,y)-.0008);
 for(const i of plate.index)assert.ok(i<plate.rows.length);
});
test('the cape hangs behind it (its first row lies 52 to 66 mm behind her middle)',()=>{
 for(let f=-1;f<=1;f+=.1){const x=f*.12,bell=1-(x/.184)**2;assert.ok(backplateZ(x,1.342+bell*.008)>-.052-bell*.014+.004,'x '+x);}
});
test('it goes with the trim below and the chest above, never with an arm',()=>{
 for(const row of plate.weights){assert.deepEqual(row.map(w=>w[0]),['Spine','Spine1','Spine2']);assert.ok(Math.abs(row.reduce((n,w)=>n+w[1],0)-1)<1e-9);}
 assert.ok(underPlate(0,1.3,-.02)&&!underPlate(.15,1.3,-.02)&&!underPlate(0,1.3,.12)&&!underPlate(0,1.1,0));
});
