// What lies where (new look of the land, L1, 2026-12-30): one small picture of a map made once from the map's own data -
// roads, clearings, stream, trees, rocks, posts, walls, floors, slopes. The ground, the grass and the pebbles all ask it, so the
// grass ends where the road begins and the shade lies where the trunk stands. No engine here: Node reads the same numbers.
//
// way   RGBA8, WAY_N²    x,z from the middle of the nearest road to here (±4 m, 0 on its middle line: it says how far across one
//                        is AND which way the slope of a rut leans, and it runs smoothly over the middle), metres to the road's
//                        edge (-2.4 inside … 4 outside), how much of a cart road it is (0 at crossings, places, foot paths)
// place RGBA8, PLACE_N²  metres to the nearest foot of anything solid (0 … 3.2, root so that the first hand's breadth is fine),
//                        crown overhead, damp, what may grow (0 floors, water, cliffs … 1)
// hold  Float32 rows of the terrain with its slopes, for the blades' roots (exactly the triangles of the ground mesh)
//
// Lifetime: plain arrays that belong to who asked; the look's ground makes textures of them and drops them with the map.
import {PLAINS_ROUTES,PLAINS_CLEARINGS,PLAINS_STREAM} from '../../great-plains-layout-base.js';
import {FOREST_ROUTES,FOREST_CLEARINGS} from '../../monster-forest-layout.js';
import {VILLAGE_GROUND_ROUTES,sampleGroundCurve} from '../../village-ground-layout.js';
import {onVillageFloor} from '../village-works.js';

export const WAY_N=512,PLACE_N=1024,WAY_REACH=4,EDGE_IN=2.4,EDGE_OUT=4,FOOT_REACH=3.2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

// The maps that lie under the open sky. half: how far the picture reaches (beyond it the last row goes on: meadow).
const FIELDS={
 'great-plains':()=>({half:112,routes:PLAINS_ROUTES.map(r=>({width:r.width,samples:r.samples,cart:r.width>=3.4?1:0})),clearings:PLAINS_CLEARINGS,stream:PLAINS_STREAM,streamHalf:2.1,growth:1}),
 'monster-forest':()=>({half:80,routes:FOREST_ROUTES.map(r=>({width:r.width,samples:r.samples,cart:r.width>=4.1?.7:.25})),clearings:FOREST_CLEARINGS,stream:null,growth:.62}),
 village:()=>({half:80,routes:VILLAGE_GROUND_ROUTES.map((r,i)=>({width:r.width,samples:sampleGroundCurve(r.points,{closed:!!r.closed,step:.8}),cart:i<3?.8:0})),clearings:[{x:0,z:0,r:7.4}],yards:.95,stream:null,floor:onVillageFloor,growth:.92}),
};
export const siteMaps=Object.freeze(Object.keys(FIELDS));

// Feet: how the game's own things stand on the ground, in metres at scale 1, in the axes of their placement (measured on the shipped models, 2026-12-30: look-lab/L1/tools/feet2.mjs draws them). Nothing grows inside. Of the rocks only the heart is here: their outline
// comes from the forms that stand for them (ground-stones-place.js stampSteps).
const ROUND={'v04-cherry':.42,'rock-01-mossy-boulder':1.2,'tree-01-round-oak':.62,'tree-02-slender-pine':.40,'forest-01-sickly-oak':.42,'forest-02-dead-tree':.40,waypost:.12,well:1.05,'forest-04-poison-fungi':.2,bush:.42,'forest-05-thorn-bramble':.34,'cave-13-votive-lantern':.22,'cave-03-great-column':3.4,'clue-bandage':.5};
// [width, depth, how far its middle lies to the right and ahead of the placement's]. Under a cart no grass holds either: it has stood there for weeks.
const BOX={'rock-02-jagged-outcrop':[[3.2,2]],'forest-03-fallen-log':[[4.3,.72]],firewood:[[2.2,1.0]],'crate-barrel-cluster':[[1.6,1.6]],'covered-wagon':[[2.5,3.6,0,-.75],[.3,1.3,0,2]],handcart:[[1.95,1.6,0,-.5]],'market-stall':[[3.7,2.7]],'garden-bed':[[2.04,1.62]],
 'cave-01-eroded-wall':[[7.2,4.8]],'forest-06-witch-cave-mouth':[[3.1,5.1,-2.15,0],[2.8,5.3,2.3,0]]};
const CROWN={'v04-cherry':3.1,'tree-01-round-oak':4.5,'tree-02-slender-pine':2.5,'forest-01-sickly-oak':2.5,'forest-02-dead-tree':1.1,bush:.95};
// A wagon of the story comes and goes (../wagon-model.js STORY_WAGONS): the ground does not remember it. Where it had stood in chapter 1 lay a dark board of earth without grass on every title and in all of chapter 2 (2026-12-30).
const passing=p=>p.asset==='covered-wagon'&&/^v0\d-/.test(p.id??'');
/** the discs [x,z,r] and boxes [x,z,half,half,cos,sin] a placement stands on */
export function feetOf(p,discs,boxes){
 if(p.asset==='grass-tuft'||p.asset==='village-approach'||passing(p))return;const own=BOX[p.asset];if(!own&&p.background&&p.kind==='landmark')return;
 const k=p.scale??1,c=Math.cos(p.yaw??0),s=Math.sin(p.yaw??0),at=(x,z,r)=>discs.push([p.x+(x*c+z*s),p.z+(-x*s+z*c),r]);
 if(p.kind==='fence'){const half=(p.length??3.78*k)*.47;for(const q of [-half,0,half])at(q,0,.09*(p.length?1:k));return;}
 if(p.kind==='tree'){const [ox,oz]=p.colliderOffset??[0,0],t=p.asset==='tree-01-round-oak'?.55:.8;at(ox*t*k,oz*t*k,(ROUND[p.asset]??.45)*k);return;}
 if(ROUND[p.asset]){at(0,0,ROUND[p.asset]*k);return;}
 const parts=own?own.map(([w,d,x=0,z=0])=>({x,z,footprint:[w,d]})):p.colliderParts??[{x:0,z:0,footprint:p.colliderFootprint??p.footprint??(p.length?[p.length,.55]:null)}],tight=own?.5:.485;
 for(const part of parts){if(!part.footprint)continue;const [w,d]=part.footprint,yaw=(p.yaw??0)+(part.yaw??0);boxes.push([p.x+(part.x*c+part.z*s)*k,p.z+(-part.x*s+part.z*c)*k,w*tight*k,d*tight*k,Math.cos(yaw),Math.sin(yaw)]);}
}

// Several strokes near each other make one: thinned to a step of 1.4 m, what bends keeps its points.
function thin(samples){const out=[samples[0]];let last=samples[0];for(let i=1;i<samples.length-1;i++){const p=samples[i];if(Math.hypot(p[0]-last[0],p[1]-last[1])>=1.4){out.push(p);last=p;}}out.push(samples.at(-1));return out;}

/** Build it a piece at a time (every yield is a good place to let a frame through). Returns {id,half,way,place,hold,…}. */
export function* siteRows({id,terrain,placements=[],field=FIELDS[id]?.(),only=''}){
 if(!field)throw new Error('ground: no field for map '+id);
 const {half}=field,n=WAY_N,m=field.fine??PLACE_N,step=2*half/n,cell=2*half/m;
 // --- roads
 const count=n*n,best=new Float32Array(count).fill(1e3),next=new Float32Array(count).fill(1e3),vx=new Float32Array(count),vz=new Float32Array(count),cart=new Float32Array(count),own=new Float32Array(count),ox=new Float32Array(count),oz=new Float32Array(count),stamp=new Int16Array(count);
 let turn=0;
 for(const route of field.routes){
  turn++;const pts=thin(route.samples),reach=route.width/2+EDGE_OUT+.5;let c0=n,c1=-1,r0=n,r1=-1;
  for(let i=1;i<pts.length;i++){if(i%16===0)yield 'road';
   const [ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
   const x0=clamp(Math.floor((Math.min(ax,bx)-reach+half)/step),0,n-1),x1=clamp(Math.ceil((Math.max(ax,bx)+reach+half)/step),0,n-1),z0=clamp(Math.floor((Math.min(az,bz)-reach+half)/step),0,n-1),z1=clamp(Math.ceil((Math.max(az,bz)+reach+half)/step),0,n-1);
   c0=Math.min(c0,x0);c1=Math.max(c1,x1);r0=Math.min(r0,z0);r1=Math.max(r1,z1);
   for(let r=z0;r<=z1;r++){const pz=(r+.5)*step-half;for(let c=x0;c<=x1;c++){
    const px=(c+.5)*step-half,t=clamp(((px-ax)*dx+(pz-az)*dz)/l2,0,1),ex=px-ax-dx*t,ez=pz-az-dz*t,d=ex*ex+ez*ez,k=r*n+c;
    if(stamp[k]!==turn){stamp[k]=turn;own[k]=d;ox[k]=ex;oz[k]=ez;}else if(d<own[k]){own[k]=d;ox[k]=ex;oz[k]=ez;}
   }}
  }
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const k=r*n+c;if(stamp[k]!==turn)continue;const e=Math.sqrt(own[k])-route.width/2;if(e<best[k]){next[k]=best[k];best[k]=e;vx[k]=ox[k];vz[k]=oz[k];cart[k]=route.cart;}else if(e<next[k])next[k]=e;}
  yield 'road';
 }
 // places where many ways meet, each only as far as it can be felt
 const round=new Float32Array(count).fill(9);
 // … and the yard round a house, trodden bare by whoever lives there
 const yards=field.yards?placements.filter(p=>p.kind==='building').map(p=>{const [w,d]=p.footprint??[6,6];return {x:p.x,z:p.z,r:Math.hypot(w,d)*.5*(p.scale??1)+field.yards};}):[];
 for(const q of [...field.clearings,...yards]){const R=q.r+9,c0=clamp(Math.floor((q.x-R+half)/step),0,n-1),c1=clamp(Math.ceil((q.x+R+half)/step),0,n-1),r0=clamp(Math.floor((q.z-R+half)/step),0,n-1),r1=clamp(Math.ceil((q.z+R+half)/step),0,n-1);
  for(let r=r0;r<=r1;r++){const dz=(r+.5)*step-half-q.z;for(let c=c0;c<=c1;c++){const dx=(c+.5)*step-half-q.x,d=Math.sqrt(dx*dx+dz*dz)-q.r,k=r*n+c;if(d<round[k])round[k]=d;}}}
 const way=new Uint8Array(count*4);
 for(let r=0;r<n;r++){for(let c=0;c<n;c++){
  const k=r*n+c,e=best[k]<9?best[k]:9,place=round[k];
  if(e>=9&&place>=9){way[k*4]=255;way[k*4+1]=128;way[k*4+2]=255;continue;}   // open land
  // where two ways or a way and a place meet, the corner between them is trodden too
  const second=next[k]<9?next[k]:9,only=ease(.15,1.5,next[k]-best[k])*ease(-.4,1.7,place),edge=soft(soft(e,second,1.1),place,1.5);
  const l=Math.sqrt(vx[k]*vx[k]+vz[k]*vz[k]),f=l>WAY_REACH?WAY_REACH/l:1,far=best[k]>50;
  way[k*4]=far?255:Math.round((vx[k]*f/WAY_REACH*.5+.5)*255);way[k*4+1]=far?128:Math.round((vz[k]*f/WAY_REACH*.5+.5)*255);
  way[k*4+2]=Math.round(clamp((edge+EDGE_IN)/(EDGE_IN+EDGE_OUT),0,1)*255);way[k*4+3]=Math.round(cart[k]*only*255);
 }if(r%20===19)yield 'way';}
 // Only its roads are wanted (the plains as the village sees them from its gate): the rest is open meadow.
 if(only==='way')return {id,half,way,place:null,hold:null,field};
 // --- what stands there
 const total=m*m,foot=new Float32Array(total).fill(FOOT_REACH),crown=new Float32Array(total),discs=[],boxes=[];
 for(const p of placements)feetOf(p,discs,boxes);
 const span=(a,b)=>[clamp(Math.floor((a+half)/cell),0,m-1),clamp(Math.ceil((b+half)/cell),0,m-1)];
 let work=0;
 for(const [x,z,r] of discs){if(Math.abs(x)>half+4||Math.abs(z)>half+4)continue;const R=r+FOOT_REACH,[c0,c1]=span(x-R,x+R),[r0,r1]=span(z-R,z+R);
  for(let i=r0;i<=r1;i++){const dz=(i+.5)*cell-half-z;for(let c=c0;c<=c1;c++){const dx=(c+.5)*cell-half-x,d=Math.sqrt(dx*dx+dz*dz)-r,k=i*m+c;if(d<foot[k])foot[k]=d<0?0:d;}}
  if((work+=(c1-c0)*(r1-r0))>7e4){work=0;yield 'feet';}}
 for(const [x,z,w,d,c,s] of boxes){if(Math.abs(x)>half+9||Math.abs(z)>half+9)continue;const R=Math.hypot(w,d)+FOOT_REACH,[c0,c1]=span(x-R,x+R),[r0,r1]=span(z-R,z+R);
  for(let i=r0;i<=r1;i++){const dz=(i+.5)*cell-half-z;for(let q=c0;q<=c1;q++){const dx=(q+.5)*cell-half-x,u=Math.abs(dx*c-dz*s)-w,v=Math.abs(dx*s+dz*c)-d,a=u>0?u:0,b=v>0?v:0,e=u<0&&v<0?0:Math.sqrt(a*a+b*b),k=i*m+q;if(e<foot[k])foot[k]=e;}}
  if((work+=(c1-c0)*(r1-r0))>7e4){work=0;yield 'feet';}}
 for(const p of placements){const R=(CROWN[p.asset]??0)*(p.scale??1);if(!R||Math.abs(p.x)>half+6||Math.abs(p.z)>half+6)continue;const [c0,c1]=span(p.x-R*1.15,p.x+R*1.15),[r0,r1]=span(p.z-R*1.15,p.z+R*1.15);
  for(let i=r0;i<=r1;i++){const dz=(i+.5)*cell-half-p.z;for(let c=c0;c<=c1;c++){const dx=(c+.5)*cell-half-p.x,w=1-ease(.35,1.12,Math.sqrt(dx*dx+dz*dz)/R);if(w>0){const k=i*m+c;crown[k]=1-(1-crown[k])*(1-w*.9);}}}
  if((work+=(c1-c0)*(r1-r0))>7e4){work=0;yield 'crowns';}}
 // --- damp and what may grow: by blocks of four, they run slowly
 const q=m/4,block=2*half/q,damp=new Float32Array(q*q),grow=new Float32Array(q*q),hold=terrainHold(terrain),near=field.stream?new Float32Array(q*q).fill(9):null;
 if(near)for(const [sx,sz] of field.stream){const c0=clamp(Math.floor((sx-9+half)/block),0,q-1),c1=clamp(Math.ceil((sx+9+half)/block),0,q-1),r0=clamp(Math.floor((sz-9+half)/block),0,q-1),r1=clamp(Math.ceil((sz+9+half)/block),0,q-1);for(let i=r0;i<=r1;i++)for(let c=c0;c<=c1;c++){const d=Math.hypot((c+.5)*block-half-sx,(i+.5)*block-half-sz),k=i*q+c;if(d<near[k])near[k]=d;}}
 for(let i=0;i<q;i++){const z=(i+.5)*block-half;for(let c=0;c<q;c++){
  const x=(c+.5)*block-half,k=i*q+c,h=terrain.heightAt(x,z),a=terrain.heightAt(x+3,z),b=terrain.heightAt(x-3,z),d=terrain.heightAt(x,z+3),e=terrain.heightAt(x,z-3);
  const hollow=clamp((a+b+d+e)/4-h,-.4,.6),steep=Math.max(Math.abs(terrain.heightAt(x+.7,z)-terrain.heightAt(x-.7,z)),Math.abs(terrain.heightAt(x,z+.7)-terrain.heightAt(x,z-.7)))/1.4;
  let w=clamp(hollow*1.3,0,.45),g=field.growth*(1-ease(.62,1.05,steep));
  if(near){const s=near[k]-field.streamHalf;w=Math.max(w,1-ease(-.2,4.2,s));g*=ease(-.25,.55,s);}
  if(field.floor?.(x,z))g=0;
  damp[k]=w;grow[k]=g;
 }if(i%10===9)yield 'soil';}
 const place=new Uint8Array(total*4);
 for(let i=0;i<m;i++){const v=clamp((i+.5)/4-.5,0,q-1),v0=Math.min(q-2,Math.floor(v)),fv=v-v0;for(let c=0;c<m;c++){
  const u=clamp((c+.5)/4-.5,0,q-1),u0=Math.min(q-2,Math.floor(u)),fu=u-u0,a=v0*q+u0,w0=(1-fu)*(1-fv),w1=fu*(1-fv),w2=(1-fu)*fv,w3=fu*fv,k=i*m+c;
  place[k*4]=Math.round(Math.sqrt(foot[k]/FOOT_REACH)*255);place[k*4+1]=Math.round(crown[k]*255);
  place[k*4+2]=Math.round((damp[a]*w0+damp[a+1]*w1+damp[a+q]*w2+damp[a+q+1]*w3)*255);place[k*4+3]=Math.round((grow[a]*w0+grow[a+1]*w1+grow[a+q]*w2+grow[a+q+1]*w3)*255);
 }if(i%64===63)yield 'place';}
 return {id,half,way,place,fine:m,hold,discs,boxes,field};
}
export function createSite(spec){const rows=siteRows(spec);let r;do r=rows.next();while(!r.done);return r.value;}
// the lower of two distances with a rounded corner of width k
function soft(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}

/** heights and slopes at the corners of the terrain's own triangles: x to the right, rows from z=+half to -half, as TerrainHeightField has them */
export function terrainHold(terrain){
 const n=terrain.subdivisions+1,h=terrain.heights,step=terrain.size/terrain.subdivisions,data=new Float32Array(n*n*4);
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  const k=r*n+c,a=h[r*n+Math.min(n-1,c+1)],b=h[r*n+Math.max(0,c-1)],d=h[Math.max(0,r-1)*n+c],e=h[Math.min(n-1,r+1)*n+c];
  data[k*4]=h[k];data[k*4+1]=-(a-b)/(2*step);data[k*4+2]=-(d-e)/(2*step);data[k*4+3]=0;
 }
 return {n,size:terrain.size,data};
}

// ---- the same questions without a graphics card (which tiles of the meadow are worth drawing, where a pebble may lie, the tests)
export function askSite(site,x,z,out={}){
 const {half,way,place}=site,pick=(data,n,ch)=>{const u=clamp((x+half)/(2*half)*n-.5,0,n-1.001),v=clamp((z+half)/(2*half)*n-.5,0,n-1.001),c=u|0,r=v|0,fu=u-c,fv=v-r,a=(r*n+c)*4+ch;return (data[a]*(1-fu)+data[a+4]*fu)*(1-fv)+(data[a+n*4]*(1-fu)+data[a+n*4+4]*fu)*fv;};
 out.acrossX=(pick(way,WAY_N,0)/255*2-1)*WAY_REACH;out.acrossZ=(pick(way,WAY_N,1)/255*2-1)*WAY_REACH;out.edge=pick(way,WAY_N,2)/255*(EDGE_IN+EDGE_OUT)-EDGE_IN;out.cart=pick(way,WAY_N,3)/255;
 const m=site.fine??PLACE_N,f=pick(place,m,0)/255;out.foot=f*f*FOOT_REACH;out.crown=pick(place,m,1)/255;out.damp=pick(place,m,2)/255;out.grow=pick(place,m,3)/255;
 return out;
}
const at=(data,n,ch,u,v)=>{const c=u|0,r=v|0,a=(r*n+c)*4+ch,f=u-c,g=v-r;return ((data[a]*(1-f)+data[a+4]*f)*(1-g)+(data[a+n*4]*(1-f)+data[a+n*4+4]*f)*g)/255;};
/** 1 where one walks or where nothing grows (a way, a bare floor, stone), 0 in the grass, soft over half a metre. Asked for every drop that falls (ctx.trodden): nothing new is made for it */
export function trodden({half,way,place,fine},x,z){
 if(Math.abs(x)>=half||Math.abs(z)>=half)return 0;const m=fine??PLACE_N,u=(x+half)/(2*half),v=(z+half)/(2*half),edge=at(way,WAY_N,2,clamp(u*WAY_N-.5,0,WAY_N-1.001),clamp(v*WAY_N-.5,0,WAY_N-1.001))*(EDGE_IN+EDGE_OUT)-EDGE_IN;
 return Math.max(1-ease(-.25,.25,edge),place?1-ease(.12,.36,at(place,m,3,clamp(u*m-.5,0,m-1.001),clamp(v*m-.5,0,m-1.001))):0);
}
