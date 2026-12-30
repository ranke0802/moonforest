// The stock of shapes: which kinds are grown and with which seeds (chosen by eye: scripts/look-trees). Several of a kind; turned, made larger or smaller and
// tinted by trees-place.js, so that no two alike stand side by side.
import {BARK_NAMES,grow} from './trees-grow.js';
import {DRESS_AT} from './trees-dress.js';
import {inBlocks} from './trees-blocks.js';
const rows=(kind,...list)=>list.map(([seed,change])=>Object.freeze({kind,seed,change}));
export const STOCK=Object.freeze([
 // the dome · low and very wide · taller · leaning
 ...rows('oak',[3],[7,{room:{rx:5.3,rz:4.7,top:8.3,wide:4.9}}],[11,{height:9.7,room:{rx:4.3,rz:4.2,top:9.8,wide:5.7}}],[5,{lean:.10}]),
 // full egg · slim · broad and low
 ...rows('lime',[2],[4,{room:{rx:3.0,rz:2.9}}],[12,{height:10,room:{rx:4.1,rz:3.9,top:10.1},leader:7.2,first:{to:6.4}}]),
 ...rows('birch',[2],[6,{lean:.09}],[9,{height:9.4,room:{top:9.5,rx:2.6,rz:2.5},leader:8.7}]),
 ...rows('birches',[2],[3]),
 // round · broad · parted low
 ...rows('beech',[5],[1,{room:{rx:4.8,rz:4.5,top:10.6}}],[7,{first:{n:[3,4],from:1.7,to:2.3},leader:2.4}]),
 ...rows('young',[5],[2],[8,{height:4.9,room:{rx:1.0,rz:.95,top:4.95},leader:4.2,first:{to:3.8}}]),
 // spreading · umbrella, very flat · old and crooked · younger, more upright
 ...rows('cherry',[3,{shoots:{roof:1.1}}],[1,{room:{rx:4.7,rz:4.4,top:6.4,wide:4.1}}],[6,{gait:{wave:.22,elbow:.45},lean:.09}],[8,{room:{rx:3.5,rz:3.4,top:7.1},first:{off:[44,26]}}]),
 // hanging to the ground · slim · an old one, bare below · broad
 ...rows('fir',[1],[2,{wide:2.2,tiers:21}],[3,{foot:2.4,r:.31,sink:.40}],[4,{wide:3.15,tiers:18}]),
 ...rows('sick',[3],[5,{lean:.18}],[8]),...rows('dead',[1],[4]),...rows('bush',[1],[2],[3,{wide:1.05,size:.54}],[5,{masses:[2,3],size:.70}]),...rows('fern',[1],[2],[3]),...rows('log',[1],[2]),
]);
export function growStock({kind,seed,change}){
 const s=grow(kind,seed,change);return {kind,name:kind+'-'+seed,dress:DRESS_AT[s.dress],bark:BARK_NAMES.indexOf(s.bark),height:+s.height.toFixed(3),trunk:+s.trunk.toFixed(3),top:+s.top.toFixed(3),reach:+s.reach.toFixed(3),low:+s.low.toFixed(3),
  clumps:s.clumps.map(c=>c.map(v=>+v.toFixed(2))),...inBlocks(s),grown:s};
}
