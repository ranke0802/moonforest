// Which rock lies where (new look of the land, L1, 2026-12-30): the map's own rocks keep place, turn, size and - as far as one can stand on them or strike them - surface; about their feet, along the
// roads and down the slopes lie small stones nobody bumps into. Plain numbers, no engine: the tests read the same rows as the graphics card.
import {askSite} from './ground-site.js';
import {BEDS,BOULDERS,OLD_BOULDERS,OLD_CRAGS,SLABS} from './ground-stones-grow.js';

// What the game's two rock models measure at scale 1, metres (public/assets/*.json: bounds and height).
export const OLD_ROCKS=Object.freeze({'rock-01-mossy-boulder':Object.freeze([3.4253,2.2,3.6095]),'rock-02-jagged-outcrop':Object.freeze([4.7495,4.5,3.4561])});
/** numbers of one stone: x, y, z, turn · width, height, depth, form · seed, kin (0 warm and dry .. 1 cool and wet), share of it that is seen, how far away it is drawn at all */
export const STONE_NUMBERS=12;
const hash=(a,b,s=0)=>{let h=Math.imul(Math.round(a*32),374761393)^Math.imul(Math.round(b*32),668265263)^Math.imul(s+1,1103515245);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;h=Math.imul(h,2246822519);return ((h^(h>>>13))>>>0)/4294967296;};
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

// How village-transform.js sets a rock into the land: down to the lowest edge under it, but never by more than a part of its height.
export function rockFoot(p,terrain,[w,h,d]){
 if(p.footY!==undefined)return p.footY;   // set down by hand (ground-places.js)
 const k=p.scale??1;let y=terrain.heightAt(p.x,p.z);
 if(p.elevation!==undefined)y=p.elevation;else if(p.topElevation!==undefined)y=p.topElevation-h*k;
 else{const r=Math.max(.32,Math.min(1.8,Math.max(w,d)*k*.35)),low=Math.min(y,terrain.heightAt(p.x+r,p.z),terrain.heightAt(p.x-r,p.z),terrain.heightAt(p.x,p.z+r),terrain.heightAt(p.x,p.z-r));y=Math.max(y-Math.min(h*k*.22,.75),low);return y-.045+(p.yOffset??0);}
 return y-.025+(p.yOffset??0);
}
/** All stones of a map: {rows, count, own, ids} (own: how many of them, the first ones, stand for the map's own rocks, ids: which). A generator, every yield is a good place to let a frame through; layStones() runs it in one go. */
export function* stoneSteps({placements=[],terrain,site,kin=0}){
 const rows=[],ids=[],put=(...n)=>{for(const v of n)rows.push(v);},q={},half=site.half,big=[];
 for(const p of placements){
  const size=OLD_ROCKS[p.asset];if(!size||p.hidden)continue;const k=p.scale??1,h=size[1]*k,dome=p.asset==='rock-01-mossy-boulder',r=hash(p.x,p.z),r2=hash(p.x,p.z,1),far=p.background||p.decorative||Math.abs(p.x)>half||Math.abs(p.z)>half;
  // Low enough to stand on: the old rock's own surface. Too high for that, or too small to matter: a form that looks like more.
  const form=dome?(far||h>2.6?(r<.4?BOULDERS[4]:BEDS[Math.floor(r2*BEDS.length)]):OLD_BOULDERS[Math.floor(r*OLD_BOULDERS.length)]):h<.8?(r<.6?BOULDERS[Math.floor(r2*BOULDERS.length)]:BEDS[Math.floor(r2*BEDS.length)]):far||h>1.95?BEDS[Math.floor(r2*BEDS.length)]:OLD_CRAGS[r<.5?0:1];
  askSite(site,p.x,p.z,q);const y=rockFoot(p,terrain,size),wet=clamp(kin+q.damp*.55+q.crown*.25+(hash(p.x,p.z,2)-.5)*.5);
  ids.push(p.id);if(ids.length%24===0)yield 'rocks';put(p.x,y,p.z,p.yaw??0,size[0]*k*(p.length?p.length/(size[0]*k):1),h,size[2]*k,form,r,wet,1,260);big.push([p.x,p.z,Math.max(size[0],size[2])*k*.5,h,wet]);
 }
 const own=rows.length/STONE_NUMBERS;
 const small=(x,z,s,wet,flat=1)=>{
  if(Math.abs(x)>half-2||Math.abs(z)>half-2)return;askSite(site,x,z,q);if(q.grow<.35||q.damp>.5||q.foot<s*.35||q.edge<-.9&&s>.12)return;
  const r=hash(x,z,3),r2=hash(x,z,4),form=r<.55?BOULDERS[Math.floor(r2*BOULDERS.length)]:r<.8?SLABS[0]:BEDS[Math.floor(r2*BEDS.length)],high=s*(.42+.40*hash(x,z,5))*flat;
  put(x,terrain.heightAt(x,z)-high*.30,z,r*40,s*(.85+.3*r2),high*1.3,s*(.75+.35*hash(x,z,6)),form,r2,wet,1,14+s*62);
 };
 small.calls=0;
 // what has come off a rock lies at its foot: the bigger pieces close by, and more on the lower side
 for(const [x,z,r,h,wet] of big){const n=Math.min(7,Math.round(1.6+r*1.7)),down=Math.atan2(terrain.heightAt(x,z-1)-terrain.heightAt(x,z+1),terrain.heightAt(x-1,z)-terrain.heightAt(x+1,z)),tilt=Math.hypot(terrain.heightAt(x+1,z)-terrain.heightAt(x-1,z),terrain.heightAt(x,z+1)-terrain.heightAt(x,z-1));
  for(let i=0;i<n;i++){const u=hash(x,z,10+i),v=hash(x,z,30+i),a=tilt>.12&&u<.6?down+(v-.5)*2:v*6.283,far=r*(.92+.75*hash(x,z,50+i)*(tilt>.12?1.6:1));small(x+Math.cos(a)*far,z+Math.sin(a)*far,Math.min(.55,(.10+.30*u*u)*(.7+.35*Math.min(2,h))),wet);}if(small.calls++%24===0)yield 'scree';}
 // stones that wheels and hands have pushed to the border of a road, by twos and threes, and what the rain has laid bare on slopes. One look at every three metres of the map.
 for(let gz=-half+3;gz<half-3;gz+=3){if(((gz+half)/3|0)%4===0)yield 'border';for(let gx=-half+3;gx<half-3;gx+=3){
  const x=gx+hash(gx,gz,70)*3,z=gz+hash(gx,gz,71)*3;askSite(site,x,z,q);const steep=Math.hypot(terrain.heightAt(x+.7,z)-terrain.heightAt(x-.7,z),terrain.heightAt(x,z+.7)-terrain.heightAt(x,z-.7))/1.4,luck=hash(gx,gz,72),edge=q.edge,border=edge>-.35&&edge<.8;
  if(luck>(border?.42:steep>.30?.34:steep>.16?.12:.012))continue;const n=1+Math.floor(hash(gx,gz,73)*3),wet=clamp(kin+(hash(gx,gz,74)-.5)*.6),most=border?.17:.26;
  for(let i=0;i<n;i++)small(x+(hash(gx,gz,75+i)-.5)*.9*i,z+(hash(gx,gz,80+i)-.5)*.9*i,(.06+most*hash(gx,gz,85+i)**2)*(i?.7:1),wet,border?.8:1);
 }}
 return {rows:new Float32Array(rows),count:rows.length/STONE_NUMBERS,own,ids};
}
export function layStones(spec){const steps=stoneSteps(spec);let r;do r=steps.next();while(!r.done);return r.value;}
// How far a form reaches where it meets the ground, in 24 directions, as a share of its size: its corners and edges up to a third of its height (level 1 of ground-stones-grow.js stoneTable).
const AROUND=24;
// Wider than this many metres it is a cliff at the rim of the map, which nobody comes near: there the plain box of ground-site.js will do.
export const CLIFF=9;
function outlines({data,levels}){
 const {first,corners,triangles}=levels[1],out=triangles.map(()=>({reach:new Float32Array(AROUND),least:9,most:0}));
 triangles.forEach((count,f)=>{
  const {reach}=out[f];for(let t=0;t<count;t++)for(let e=0;e<3;e++){const a=(first+f*corners+t*3+e)*8,b=(first+f*corners+t*3+(e+1)%3)*8;for(let k=0;k<6;k++){const w=k/6,y=data[a+1]*(1-w)+data[b+1]*w;if(y<-.15||y>.34)continue;const x=data[a]*(1-w)+data[b]*w,z=data[a+2]*(1-w)+data[b+2]*w,q=Math.round(Math.atan2(z,x)/6.28319*AROUND+AROUND)%AROUND,r=Math.hypot(x,z);if(r>reach[q])reach[q]=r;}}
  for(let q=0;q<AROUND;q++)if(!reach[q])reach[q]=Math.max(reach[(q+1)%AROUND],reach[(q+AROUND-1)%AROUND],.3);for(const r of reach){out[f].least=Math.min(out[f].least,r);out[f].most=Math.max(out[f].most,r);}
 });return out;
}
/** What the stones are to the ground, into the site map before it goes to the graphics card. The map's own rocks (forms given) press on it with their very outline, so that the grass begins where the rock ends; the small ones a
 *  hand farther off than they are, so that their shade is a small one. */
export function* stampSteps(site,stones,forms=null){
 const {place,half}=site,n=Math.sqrt(place.length/4),cell=2*half/n,R=1.1,put=(k,d)=>{const v=Math.sqrt(d<3.2?d/3.2:1)*255+.5|0;if(v<place[k])place[k]=v;};
 if(forms){
  const rims=outlines(forms);yield 'outlines';let work=0;
  for(let i=0;i<stones.own;i++){
   const o=i*STONE_NUMBERS,q=stones.rows;if(Math.max(q[o+4],q[o+6])>CLIFF)continue;const x=q[o],z=q[o+2],c=Math.cos(q[o+3]),s=Math.sin(q[o+3]),w=q[o+4],d=q[o+6],{reach,least,most}=rims[q[o+7]],span=most*Math.max(w,d)+R;if(Math.abs(x)>half+span||Math.abs(z)>half+span)continue;
   const c0=Math.max(0,Math.floor((x-span+half)/cell)),c1=Math.min(n-1,Math.ceil((x+span+half)/cell)),r0=Math.max(0,Math.floor((z-span+half)/cell)),r1=Math.min(n-1,Math.ceil((z+span+half)/cell)),in2=least*least,out2=(most+R/Math.min(w,d))**2;
   for(let b=r0;b<=r1;b++){const dz=(b+.5)*cell-half-z;for(let a=c0;a<=c1;a++){
    const dx=(a+.5)*cell-half-x,u=dx*c-dz*s,v=dx*s+dz*c,p=u/w,t=v/d,r2=p*p+t*t;if(r2>out2)continue;if(r2<in2){place[(b*n+a)*4]=0;continue;}
    const r=Math.sqrt(r2),at=(Math.atan2(t,p)/6.28319+1)*AROUND,i0=Math.floor(at),f=at-i0,edge=reach[i0%AROUND]*(1-f)+reach[(i0+1)%AROUND]*f;put((b*n+a)*4,r>edge?(r-edge)/r*Math.sqrt(u*u+v*v):0);}}
   if((work+=(c1-c0)*(r1-r0))>4e4){work=0;yield 'rocks';}
  }
 }
 for(let i=stones.own;i<stones.count;i++){
  if(i%64===0)yield 'feet';const o=i*STONE_NUMBERS,x=stones.rows[o],z=stones.rows[o+2],r=Math.max(0,Math.min(stones.rows[o+4],stones.rows[o+6])*.44),c0=Math.max(0,Math.floor((x-R+half)/cell)),c1=Math.min(n-1,Math.ceil((x+R+half)/cell)),r0=Math.max(0,Math.floor((z-R+half)/cell)),r1=Math.min(n-1,Math.ceil((z+R+half)/cell));
  for(let b=r0;b<=r1;b++){const dz=(b+.5)*cell-half-z;for(let a=c0;a<=c1;a++){const dx=(a+.5)*cell-half-x,d=Math.sqrt(dx*dx+dz*dz)-r;put((b*n+a)*4,d>0?.15+d:.15);}}
 }
}
export function stampStones(site,stones,forms=null){for(const step of stampSteps(site,stones,forms))void step;}

/** Which stones are in the picture, and how fine: into out[level] (rows of numbers of their own: x,y,z,turn · size, first corner · seed, kin, share, reach). eye, f ahead, R right, U up; k: tangent of half the lens, wide: k
 *  times the picture's shape. fine: how high a stone has to be in the picture (share of its height) for level 0 and level 1.
 *  Nothing jumps: over the last BLEND of the way both levels are drawn, each in the pixels the other leaves out (share > 0: so many of them, share < 0: the others). One that gives way to the eye (rows[10] < 1) goes into the
 *  last list, the veil, which is drawn as one even glaze. Nothing new is made: the counts stand in out.count. */
export const BLEND=.16,VEIL_LIST=3;
export function pickStones(stones,levels,out,ex,ey,ez,fx,fy,fz,rx,ry,rz,ux,uy,uz,k,wide,fine){
 const {rows,count}=stones,sideRoom=Math.sqrt(1+wide*wide),topRoom=Math.sqrt(1+k*k),n=out.count;n.fill(0);
 for(let i=0;i<count;i++){
  const o=i*STONE_NUMBERS,h=rows[o+5],seen=rows[o+10];if(seen<=0)continue;const dx=rows[o]-ex,dy=rows[o+1]+h*.4-ey,dz=rows[o+2]-ez,r=.62*Math.max(rows[o+4],h,rows[o+6]),d2=dx*dx+dy*dy+dz*dz,far=rows[o+11]+r;if(d2>far*far)continue;
  const ahead=dx*fx+dy*fy+dz*fz;if(ahead<-r||Math.abs(dx*rx+dy*ry+dz*rz)>ahead*wide+r*sideRoom||Math.abs(dx*ux+dy*uy+dz*uz)>ahead*k+r*topRoom)continue;
  const high=r/(k*Math.max(.3,Math.sqrt(d2)));if(high<.0022)continue;
  if(seen<.996&&n[VEIL_LIST]<out.room[VEIL_LIST]){put(out,VEIL_LIST,rows,o,levels[0],seen);continue;}
  let level=high>fine[0]?0:high>fine[1]?1:2;while(level<2&&n[level]>=out.room[level])level++;if(n[level]>=out.room[level])continue;
  // on the way to the next coarser level
  const next=level<2?high/fine[level]-1:1;
  if(next<BLEND&&n[level+1]<out.room[level+1]){const share=Math.max(.001,next/BLEND);put(out,level,rows,o,levels[level],share);put(out,level+1,rows,o,levels[level+1],-share);}else put(out,level,rows,o,levels[level],1);
 }
}
function put(out,list,rows,o,level,share){
 const at=out.count[list]++*4,a=out.stone[list],b=out.size[list],c=out.kind[list];
 a[at]=rows[o];a[at+1]=rows[o+1];a[at+2]=rows[o+2];a[at+3]=rows[o+3];b[at]=rows[o+4];b[at+1]=rows[o+5];b[at+2]=rows[o+6];b[at+3]=level.first+rows[o+7]*level.corners;c[at]=rows[o+8];c[at+1]=rows[o+9];c[at+2]=share;c[at+3]=rows[o+11];
}
export const stoneLists=room=>({room,count:room.map(()=>0),stone:room.map(n=>new Float32Array(n*4)),size:room.map(n=>new Float32Array(n*4)),kind:room.map(n=>new Float32Array(n*4))});
