// The works of Mondheim (0.4, user 2026-12-24: "마을 목책이 너무 허술함 … 입구가 너무 개방적임", "약제사와 대장장이에게 각각
// 치료소랑 대장간이", "발탄에게도 … 제대로된 교육 장소가"): a closed ring of tall log wall with a gatehouse at each road, the bell tower
// inside the north gate, the herbalist's yard, the smithy and the training ground. Pure data: settlement-scenery.js lays it over the
// immutable base layout, village-gate.js moves the doors, the story reads its places here. Models: public/assets/village-works.json
// (scripts/village-works: clean.py, pack.mjs), streamed, instanced and drawn as every other house of the village.
const GATE=Object.freeze({x:-.3,z:55.2}),SOUTH=Object.freeze({x:0,z:-42});
export const VILLAGE_GATE=Object.freeze({...GATE,half:1.85,depth:1.75,hinge:2.36,south:SOUTH});
const box=(x,z,w,d,height)=>({x,z,footprint:[w,d],...(height?{height}:{})});
// What stands in the way of a person, in the building's own axes (+z its front), measured on the models (metres).
const PARTS={
 gatehouse:[box(-3.72,0,3.28,3.42,8),box(3.72,0,3.28,3.42,8)],
 clinic:[box(-2.95,-.45,.55,4.6),box(2.95,-.45,.55,4.6),box(0,-2.62,6.3,.5),box(-2.95,2.45,.65,.65),box(2.95,2.45,.65,.65),box(-2.32,2.3,.6,.6,1),box(1.55,2.52,1.1,.8,.8),box(2.5,.55,.6,3.2),box(.45,-.35,2.45,2.05,.7)],
 smithy:[box(-2.95,-.4,.55,4.4),box(0,-2.25,6.3,.5),box(2.9,1.5,.6,1.2),box(2.5,-.65,1.9,2.5),box(-2.05,1.05,.75,1.1,1),box(-.65,1.65,1.15,1.15,1),box(-1.1,-1.6,.6,.6,.8),box(.3,-1.6,1.4,.8,1),box(1.85,1.75,1.2,1.5),box(1.7,.8,1.2,.95,.9)],
 training:[box(-3.4,1.6,.75,.75),box(3.4,1.6,.75,.75),box(-3.4,-1.6,.75,.75),box(3.4,-1.6,.75,.75),box(.95,-1.6,.6,.6),box(1.1,1.35,2.85,.75,.6),box(-.9,-.95,1.35,.85),box(1.4,-.95,2.5,.85)],
 ward:[box(-2.9,0,.45,2.9),box(2.9,0,.45,2.9),box(0,-1.27,6.2,.5),box(-1.5,-.05,.75,1.85,.7),box(-.22,-.05,.75,1.85,.7),box(.98,-.05,.75,1.85,.7),box(2.23,-.05,.75,1.85,.7)],
 apothecary:[box(0,-.05,2.95,1.15,1)],
 'bell-tower':[box(-1.1,1.25,.85,.85),box(1.1,1.25,.85,.85),box(-1.1,-1.25,.85,.85),box(1.1,-1.25,.85,.85),box(0,2.2,.75,.6)],
 'training-dummy':[box(0,0,.7,.6,1.6)],
 // As wide and deep as the points reach, so that nobody stands with a leg in them, or in the crack between two of them (2026-12-24).
 spikes:[box(0,0,3.6,1.05,1)],
};
// A floor drawn into a model lies so far above its foot; people walk on the ground, so the model stands that much lower.
const FLOOR={clinic:.11,smithy:.155,training:.065,ward:.215,apothecary:.175,flagstones:.095};
const SIZE={gatehouse:[11,3.8],clinic:[7,6.6],smithy:[7,6],training:[7.8,5],ward:[6.7,3.6],apothecary:[3,1.5],'bell-tower':[3.2,3.4],'training-dummy':[1.4,1.1],spikes:[3.4,.9],flagstones:[3.6,2.2],'gate-leaf':[2.4,.8]};
function put(id,asset,x,z,yaw,kind,extra){
 return Object.freeze({id:'v04-'+id,asset,x,z,yaw,kind,scale:1,footprint:SIZE[asset],...(PARTS[asset]?{colliderFootprint:SIZE[asset],colliderParts:PARTS[asset],colliderHeight:kind==='building'?4:3}:{colliderRadius:0}),...(FLOOR[asset]?{yOffset:.045-FLOOR[asset]}:{}),...extra});
}
// A point of a building in the village: [to its left as one looks out of it, ahead], metres.
export function worksPoint(place,x,z,turn=0){const c=Math.cos(place.yaw),s=Math.sin(place.yaw);return {x:place.x+x*c+z*s,z:place.z-x*s+z*c,yaw:Math.atan2(Math.sin(place.yaw+turn),Math.cos(place.yaw+turn))};}
const EAST=Math.PI/2;
export const CLINIC=put('clinic','clinic',-10.9,-6.3,EAST,'building'),WARD=put('ward','ward',-6.1,-11.7,0,'building'),APOTHECARY=put('apothecary','apothecary',-5.55,-3.75,.9,'building');
export const SMITHY=put('smithy','smithy',13.1,6.35,-EAST,'building'),TRAINING=put('training','training',6.7,20,Math.PI,'building'),BELL_TOWER=put('bell-tower','bell-tower',8.6,50.1,Math.PI,'tower');
// The boards of the bell tower, metres over the ground it stands on (stage.js tower, scenery-items.js).
export const TOWER_FLOOR=5.82;

// ----- the ring -----
// The old curve of the village (village-layout.js: x^4/38^4 + z^4/42^4 = 1) with a forecourt drawn out to the north gate, where the
// story has always had its palisade (z 55). Sections of one model along it, each turned to its chord and lapped over the next.
const PITCH=3.86,LENGTH=4.12;
const old=x=>42*(1-(Math.abs(x)/38)**4)**.25,oldX=z=>38*(1-(Math.abs(z)/42)**4)**.25;
function side(sign){
 const n=[[GATE.x+sign*5.25,GATE.z],[GATE.x+sign*9.8,54.3],[GATE.x+sign*14,51.2],[GATE.x+sign*17.8,46.9]],out=n.map(([x,z])=>[x,z]);
 for(const x of [22,26,29.5,32.5])out.push([sign*x,x===22?42.6:old(x)]);
 for(let z=30;z>=-30;z-=5)out.push([sign*oldX(z),z]);
 for(const x of [32.5,29.5,26,22,17.5,13,9])out.push([sign*x,-old(x)]);
 out.push([SOUTH.x+sign*5.25,SOUTH.z]);return out;
}
function smooth(points){
 const out=[],at=i=>points[Math.max(0,Math.min(points.length-1,i))];
 for(let i=0;i<points.length-1;i++)for(let k=0;k<24;k++){const t=k/24,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];out.push([0,1].map(w=>.5*((2*b[w])+(-a[w]+c[w])*t+(2*a[w]-5*b[w]+4*c[w]-d[w])*t*t+(-a[w]+3*b[w]-3*c[w]+d[w])*t*t*t)));}
 out.push(points.at(-1));return out;
}
function sections(points,name){
 const line=smooth(points),far=[0];for(let i=1;i<line.length;i++)far.push(far[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
 const count=Math.round(far.at(-1)/PITCH),step=far.at(-1)/count,joint=[];let k=0;
 for(let i=0;i<=count;i++){const d=Math.min(far.at(-1),i*step);while(k<far.length-2&&far[k+1]<d)k++;const t=(d-far[k])/(far[k+1]-far[k]||1);joint.push([0,1].map(w=>line[k][w]+(line[k+1][w]-line[k][w])*t));}
 return joint.slice(1).map((b,i)=>{
  const a=joint[i],dx=b[0]-a[0],dz=b[1]-a[1],turned=i%3===1;
  // Both faces of a section are finished: every third one is turned about, and the heights differ a little.
  return Object.freeze({id:`v04-palisade-${name}-${i+1}`,asset:'palisade',x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,yaw:Math.atan2(-dz,dx)+(turned?Math.PI:0),kind:'wall',scale:[1,1.035,.975,1.01][i%4],length:LENGTH/3.86*step,footprint:[LENGTH,.7],colliderFootprint:[LENGTH,.62],colliderHeight:3.2});
 });
}
const EASTERN=side(1),WESTERN=side(-1);
export const PALISADE_RING=Object.freeze([...sections(EASTERN,'e'),...sections(WESTERN,'w')]);
const RING_LINE=Object.freeze([...smooth(EASTERN),...smooth(WESTERN)].filter((_,i)=>i%4===0));
export function palisadeDistance(x,z){let best=Infinity;for(const [a,b] of RING_LINE){const d=(a-x)**2+(b-z)**2;if(d<best)best=d;}return Math.sqrt(best);}
// Inside the wall (the gate's line closes it): for the story, the watch and the tests.
export function insidePalisade(x,z){
 if(z>GATE.z||z<SOUTH.z)return false;let inside=false;const p=RING_POLYGON;
 for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])inside=!inside;
 return inside;
}
const RING_POLYGON=Object.freeze([...smooth(EASTERN).filter((_,i)=>i%6===0),...smooth(WESTERN).filter((_,i)=>i%6===0).reverse()]);

// ----- gates -----
const leaf=(id,gate,sign,yaw)=>Object.freeze({id:'v04-'+id,asset:'gate-leaf',x:gate.x+sign*VILLAGE_GATE.hinge,z:gate.z,yaw,kind:'gate',scale:1,footprint:SIZE['gate-leaf'],colliderRadius:0});
// The leaf's own +x runs from its hinge to its free edge: the west one is laid along +x, the east one turned about. They stand open
// (village-gate.js GATE_OPEN), turned inwards.
export const GATE_LEAVES=Object.freeze([leaf('gate-leaf-west',GATE,-1,1.4),leaf('gate-leaf-east',GATE,1,Math.PI-1.4)]);
export const GATE_DOOR_ID='v04-gate-door',GATE_HOUSE_ID='v04-gatehouse-north';
// The closed doors as a body (village-gate.js sets passable; the route grids are built with the gate open, so nobody plans round it).
export const gateDoorObstacles=()=>[{id:GATE_DOOR_ID,x:GATE.x,z:GATE.z,shape:'box',halfWidth:2.35,halfDepth:.3,yaw:0,radius:2.4,height:4,passable:true},
 {id:'v04-south-gate-door',x:SOUTH.x,z:SOUTH.z,shape:'box',halfWidth:2.35,halfDepth:.3,yaw:0,radius:2.4,height:4}];
const GATES=[put('gatehouse-north','gatehouse',GATE.x,GATE.z,0,'building'),...GATE_LEAVES,
 // The road over the pass has been shut for years: barred, and stores piled before it.
 put('gatehouse-south','gatehouse',SOUTH.x,SOUTH.z,Math.PI,'building',{yOffset:-.28}),
 Object.freeze({...leaf('south-leaf-west',SOUTH,-1,0),yOffset:-.28}),Object.freeze({...leaf('south-leaf-east',SOUTH,1,Math.PI),yOffset:-.28})];
// Pointed stakes before the gate; the road between them stays 10 m wide for travellers and for a fight.
const SPIKES=[[6.6,61.4,.2],[10.3,60.2,.42],[-8.9,61.4,-.2],[-12.6,60.2,-.42]].map(([x,z,yaw],i)=>put('spikes-'+(i+1),'spikes',x,z,yaw,'prop'));

// ----- the yards -----
const DUMMIES=[[10.5,11.8,-EAST],[3.95,11.5,EAST],[3.95,15,EAST]].map(([x,z,yaw],i)=>put('dummy-'+(i+1),'training-dummy',x,z,yaw,'prop'));
const STONES=[[-6.3,-6.9,0],[-6.2,-9,Math.PI],[-3.9,-6.2,EAST],[6.7,16.3,0]].map(([x,z,yaw],i)=>put('stones-'+(i+1),'flagstones',x,z,yaw,'ground-detail',{decorative:true}));
const bed=(i,x,z,yaw,scale)=>Object.freeze({id:'v04-herbs-'+i,asset:'garden-bed',x,z,yaw,scale,kind:'garden'});
const fence=(i,x,z,yaw)=>Object.freeze({id:'v04-yard-fence-'+i,asset:'rail-fence',x,z,yaw,scale:1,kind:'fence',length:3.8,colliderFootprint:[3.8,.38]});
const YARDS=[CLINIC,WARD,APOTHECARY,SMITHY,TRAINING,BELL_TOWER,...DUMMIES,...STONES,bed(1,-16,-4.4,EAST,.8),bed(2,-16,-6.5,EAST,.8),bed(3,-16,-8.6,EAST,.8),bed(4,-3.35,-8.35,EAST,.72),
 fence(1,3.05,13,EAST),
 Object.freeze({id:'v04-smithy-wood',asset:'firewood',x:16.75,z:5.2,yaw:EAST,scale:.82,kind:'prop',colliderFootprint:[2.22,1.08],colliderHeight:1.2}),Object.freeze({id:'v04-ward-wood',asset:'firewood',x:-10.2,z:-10.7,yaw:0,scale:.7,kind:'prop',colliderFootprint:[2.22,1.08],colliderHeight:1.2})];
export const VILLAGE_WORKS=Object.freeze([...GATES,...PALISADE_RING,...SPIKES,...YARDS]);

// Paved or boarded ground, half-sizes in the building's own axes: no grass comes up through it (nature-meadow.js).
const FLOORS=[[CLINIC,2.9,2.7],[WARD,3.2,1.8],[APOTHECARY,1.6,.85],[SMITHY,3,2.7],[TRAINING,3.7,2.1],...STONES.map(p=>[p,1.85,1.15]),[GATES[0],2.3,2.1],[GATES[3],2.3,2.1]]
 .map(([p,w,d])=>Object.freeze({x:p.x,z:p.z,c:Math.cos(p.yaw),s:Math.sin(p.yaw),w,d,r:Math.hypot(w,d)}));
export function onVillageFloor(x,z){
 for(let i=0;i<FLOORS.length;i++){const f=FLOORS[i],dx=x-f.x,dz=z-f.z;if(dx>f.r||dx<-f.r||dz>f.r||dz<-f.r)continue;if(Math.abs(dx*f.c-dz*f.s)<f.w&&Math.abs(dx*f.s+dz*f.c)<f.d)return true;}
 return false;
}

// ----- places for people (data for the story, the militia and the trainees to come) -----
const cot=(place,x,z)=>Object.freeze({...worksPoint(place,x,z),up:place===CLINIC?.52:.5});
// Six cots: where a body lies (its middle; yaw: from the head at the wall to the feet), up: the bedding over the ground.
export const restPlaces=Object.freeze([cot(CLINIC,-.35,-.3),cot(CLINIC,1.25,-.3),cot(WARD,-1.5,-.02),cot(WARD,-.22,-.02),cot(WARD,.98,-.02),cot(WARD,2.23,-.02)]);
export const bellPlace=Object.freeze({x:7.9,z:46.9,yaw:0,tower:Object.freeze({x:BELL_TOWER.x,z:BELL_TOWER.z,floor:TOWER_FLOOR})});
// Where the fighters gather before they go out: two files inside the gate, clear of its leaves.
export const musterPlaces=Object.freeze([[-1.6,51],[1,51],[-1.6,49.2],[1,49.2],[-1.6,47.4],[1,47.4],[-3.4,50.2],[2.9,49.8]].map(([x,z])=>Object.freeze({x,z,yaw:0})));
// Before the dummies and at the shelter's bench: children training under Baltan (models to come).
export const traineePlaces=Object.freeze([{x:9.25,z:11.8,yaw:EAST},{x:5.2,z:15,yaw:-EAST},{x:5.2,z:11.5,yaw:-EAST},{...worksPoint(TRAINING,.4,2.1)}].map(Object.freeze));

// ----- what makes room -----
const GONE=new Set(['watchtower-27','market-stall-22','v03-herbalist-garden','v03-herbalist-crates','v03-smith-firewood','v03-smith-crates','v03-smith-cart']);
const ROOMS=[[-17.6,-9.9,-2.6,-2.3],[-9.6,-13.8,-2.6,-9.9],[8.6,2.6,17.6,10.6],[2.6,10.7,11.6,22.7],[7,45,13,53.5]];
const REACH={rock:1.5,tree:1.25,fence:2.1,prop:1.7,garden:1.4,shrub:.9,'ground-detail':.5};
// true: this placement of the older village stays. Houses, the chapel, the well and everything beyond the road's outskirts always do.
export function keepsPlace(p){
 if(p.villagePlainsOutskirts)return true;
 if(GONE.has(p.id)||p.asset.startsWith('wall-')||p.asset.startsWith('wood-'))return false;
 if(p.kind==='building'||p.kind==='landmark'||p.kind==='tower')return true;
 const reach=(REACH[p.kind]??1)*(p.kind==='rock'?Math.max(.35,p.scale??1):1);
 if(palisadeDistance(p.x,p.z)<reach+.35)return false;
 if(Math.abs(p.x-GATE.x)<7.5&&Math.abs(p.z-GATE.z)<4||Math.abs(p.x)<6.5&&p.z<-39.2)return false;
 // The forecourt was forest: two or three trees stay in its corners, off the watch's way.
 if(p.kind==='tree'&&p.z>40&&insidePalisade(p.x,p.z)&&(Math.abs(p.x-GATE.x)<11||p.z>46))return false;
 for(const [x0,z0,x1,z1] of ROOMS)if(p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1)return false;
 return true;
}
