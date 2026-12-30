// Which rock lies where (new look of the land, L1, 2026-12-30): the map's own rocks keep place, turn, size and - as far as one can stand on them or strike them - surface; about their feet, along the
// roads and down the slopes lie small stones nobody bumps into. Plain numbers, no engine: the tests read the same rows as the graphics card.
import {askSite} from './ground-site.js';
import {BEDS,BOULDERS,GREAT_FORM,OLD_BOULDERS,OLD_CRAGS,SLABS} from './ground-stones-grow.js';
import {villageToPlains} from '../../village-plains-boundary.js';
import {vistaGroundHeight} from '../village-plains-vista.js';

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
/** Higher than this many metres (nobody gets up there) a rock is one of the great ones, if their file has come (great: how many forms it has): one mass that no stack of slabs can be. A wall most often, for they stand in rows at the rim. Its seed
 *  begins at 10, that is how the shader knows it. */
export const GREAT_HIGH=2.6;
/** All stones of a map: {rows, count, own, ids} (own: how many of them, the first ones, stand for the map's own rocks, ids: which). A generator, every yield is a good place to let a frame through; layStones() runs it in one go. */
export function* stoneSteps({placements=[],terrain,site,kin=0,great=0}){
 const rows=[],ids=[],put=(...n)=>{for(const v of n)rows.push(v);},q={},half=site.half,big=[],vista={heightAt:vistaGroundHeight};
 for(const p of placements){
  const size=OLD_ROCKS[p.asset];if(!size||p.hidden)continue;// (a rock of the plains seen from the village's gate is the one that lies there on the plains: its form goes by its place there, not by the village's metres)
  const beyond=p.villagePlainsOutskirts===true,home=beyond?villageToPlains(p):p,ground=beyond?vista:terrain,k=p.scale??1,h=size[1]*k,dome=p.asset==='rock-01-mossy-boulder',r=hash(home.x,home.z),r2=hash(home.x,home.z,1),far=beyond?Math.abs(home.x)>112||Math.abs(home.z)>112:p.background||p.decorative||Math.abs(p.x)>half||Math.abs(p.z)>half;
  // Low enough to stand on: the old rock's own surface. Too high for that, or too small to matter: a form that looks like more.
  const form=dome?(far||h>2.6?(r<.4?BOULDERS[4]:BEDS[Math.floor(r2*BEDS.length)]):OLD_BOULDERS[Math.floor(r*OLD_BOULDERS.length)]):h<.8?(r<.6?BOULDERS[Math.floor(r2*BOULDERS.length)]:BEDS[Math.floor(r2*BEDS.length)]):far||h>1.95?BEDS[Math.floor(r2*BEDS.length)]:OLD_CRAGS[r<.5?0:1];
  const huge=great>0&&h>GREAT_HIGH&&!OLD_BOULDERS.includes(form)&&!OLD_CRAGS.includes(form)?GREAT_FORM+(r2<.44?1:r2<.74?0:2)%great:0;
  askSite(site,p.x,p.z,q);const y=rockFoot(p,terrain,size),wet=clamp(kin+q.damp*.55+q.crown*.25+(hash(home.x,home.z,2)-.5)*.5);
  ids.push(p.id);if(ids.length%24===0)yield 'rocks';let foot=y;const w=size[0]*k*(p.length?p.length/(size[0]*k):1),d=size[2]*k;
  // the old great rocks are sunk by most of a metre; ours has turf and blocks at its foot, so it stands on the land, on its lowest side, and its top is where theirs was
  if(huge){const c=Math.cos(p.yaw??0)*.4,s=Math.sin(p.yaw??0)*.4,at=(u,v)=>ground.heightAt(p.x+u*c+v*s,p.z-u*s+v*c);foot=Math.max(y,Math.min(y+h*.45,at(0,0)-.04,at(w,0)-.04,at(-w,0)-.04,at(0,d)-.04,at(0,-d)-.04));}
  put(p.x,foot,p.z,p.yaw??0,w,y+h-foot,d,huge||form,huge?10+r:r,wet,1,260);if(!beyond)big.push([p.x,p.z,Math.max(size[0],size[2])*k*.5,h,wet]);
 }
 const own=rows.length/STONE_NUMBERS;
 const small=(x,z,s,wet,flat=1)=>{
  if(Math.abs(x)>half-2||Math.abs(z)>half-2)return;askSite(site,x,z,q);if(q.grow<.35||q.damp>.5||q.foot<s*.35||q.edge<-.9&&s>.12)return;
  const r=hash(x,z,3),r2=hash(x,z,4),form=r<.55?BOULDERS[Math.floor(r2*BOULDERS.length)]:r<.8?SLABS[0]:BEDS[Math.floor(r2*BEDS.length)],high=s*(.42+.40*hash(x,z,5))*flat;
  put(x,terrain.heightAt(x,z)-high*.30,z,r*40,s*(.85+.3*r2),high*1.3,s*(.75+.35*hash(x,z,6)),form,r2,wet,1,14+s*62);
 };
 small.calls=0;
 // what has come off a rock lies at its foot: the bigger pieces close by, and more on the lower side
 for(const [x,z,r,h,wet] of big){const n=Math.min(h>GREAT_HIGH?14:7,Math.round(1.6+r*1.7)),down=Math.atan2(terrain.heightAt(x,z-1)-terrain.heightAt(x,z+1),terrain.heightAt(x-1,z)-terrain.heightAt(x+1,z)),tilt=Math.hypot(terrain.heightAt(x+1,z)-terrain.heightAt(x-1,z),terrain.heightAt(x,z+1)-terrain.heightAt(x,z-1));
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
/** The box of every form at every degree, by the corner at which it begins: how far its corners reach, in shares of the stone's size. */
export function formBoxes({data,levels}){
 const boxes=new Map();for(const {first,corners,triangles} of levels)for(let form=0;form<triangles.length;form++){
  const from=first+form*corners,low={x:Infinity,y:Infinity,z:Infinity},high={x:-Infinity,y:-Infinity,z:-Infinity};
  for(let i=from*8;i<(from+corners)*8;i+=8){const x=data[i],y=data[i+1],z=data[i+2];if(x<low.x)low.x=x;if(y<low.y)low.y=y;if(z<low.z)low.z=z;if(x>high.x)high.x=x;if(y>high.y)high.y=y;if(z>high.z)high.z=z;}boxes.set(from,{minimum:low,maximum:high});
 }
 return boxes;
}
/** Does stone i of a list (its place and turn, its size and form as put() writes them) lie beside a strip of the picture (kept-crop.js Wedge) altogether, as ground-stones-glsl.js will set it down? */
const stood=new Float64Array(16);stood[15]=1;
export function stoneBeside(boxes,place,size,i,wedge){
 const o=i*4,c=Math.cos(place[o+3]),s=Math.sin(place[o+3]),w=size[o],h=size[o+1],d=size[o+2],box=boxes.get(size[o+3]);if(box===undefined)return false;
 stood[0]=c*w;stood[2]=-s*w;stood[5]=h;stood[8]=s*d;stood[10]=c*d;stood[12]=place[o];stood[13]=place[o+1];stood[14]=place[o+2];return wedge.beside(box,stood);
}
export function outlines({data,levels}){
 const out=[];for(const [at,from,to] of [[1,-.15,.34],[4,.035,.12]]){   // (of a great one: where its wall comes out of the turf at its foot)
  if(!levels[at])continue;const {first,corners,triangles}=levels[at];
  triangles.forEach((count,f)=>{
   const row={reach:new Float32Array(AROUND),least:9,most:0},{reach}=row;out.push(row);for(let t=0;t<count;t++){if(at===4&&data[(first+f*corners+t*3)*8+3]>1.5)continue;for(let e=0;e<3;e++){const a=(first+f*corners+t*3+e)*8,b=(first+f*corners+t*3+(e+1)%3)*8,rise=Math.abs(data[b+1]-data[a+1]),n=at===4?Math.max(6,Math.ceil(rise/.03)):6;for(let k=0;k<n;k++){const w=k/n,y=data[a+1]*(1-w)+data[b+1]*w;if(y<from||y>to)continue;const x=data[a]*(1-w)+data[b]*w,z=data[a+2]*(1-w)+data[b+2]*w,q=Math.round(Math.atan2(z,x)/6.28319*AROUND+AROUND)%AROUND,r=Math.hypot(x,z);if(r>reach[q])reach[q]=r;}}}
   for(let q=0;q<AROUND;q++)if(!reach[q])reach[q]=Math.max(reach[(q+1)%AROUND],reach[(q+AROUND-1)%AROUND],.3);for(const r of reach){row.least=Math.min(row.least,r);row.most=Math.max(row.most,r);}
  });}
 return out;
}
/** What the stones are to the ground, into the site map before it goes to the graphics card. The map's own rocks (forms given) press on it with their very outline, so that the grass begins where the rock ends; the small ones a
 *  hand farther off than they are, so that their shade is a small one. */
export function* stampSteps(site,stones,forms=null){
 const {place,half}=site,n=Math.sqrt(place.length/4),cell=2*half/n,R=1.1,put=(k,d)=>{const v=Math.sqrt(d<3.2?d/3.2:1)*255+.5|0;if(v<place[k])place[k]=v;};
 if(forms){
  const rims=forms.rims??outlines(forms);yield 'outlines';let work=0;
  for(let i=0;i<stones.own;i++){
   const o=i*STONE_NUMBERS,q=stones.rows,x=q[o],z=q[o+2],c=Math.cos(q[o+3]),s=Math.sin(q[o+3]),w=q[o+4],d=q[o+6],{reach,least,most}=rims[q[o+7]],span=most*Math.max(w,d)+R;if(Math.abs(x)>half+span||Math.abs(z)>half+span)continue;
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
 *  times the picture's shape. fine: how high a stone has to be in the picture (share of its height) for level 0 and level 1, then the same two for the great rocks.
 *  Nothing jumps: over the last BLEND of the way both levels are drawn, each in the pixels the other leaves out (share > 0: so many of them, share < 0: the others). One that gives way to the eye (rows[10] < 1) goes into the
 *  last list, the veil, which is drawn as one even glaze. Nothing new is made: the counts stand in out.count. */
export const BLEND=.16,VEIL_LIST=3,GREAT_LIST=4;
/** list 0 .. 2 the stones by fineness, 3 one before the eye, 4 .. 6 and 7 the same of the great rocks: which level of the table each list draws */
export const LEVEL_OF=Object.freeze([0,1,2,0,3,4,5,3]);
/** What is known of the great rocks from one picture to the next (createStones asks for it, pickStones writes it): the degree each is drawn in, the one it comes from and how far it has gone over (1: all the way), the last picture it was in. */
export const rockMemory=stones=>({at:new Int8Array(stones.own).fill(-1),from:new Int8Array(stones.own),gone:new Float32Array(stones.own).fill(1),seen:new Int32Array(stones.own).fill(-9),now:0,cut:false});
export function pickStones(stones,levels,out,ex,ey,ez,fx,fy,fz,rx,ry,rz,ux,uy,uz,k,wide,fine,memory=null){
 const {rows,count}=stones,sideRoom=Math.sqrt(1+wide*wide),topRoom=Math.sqrt(1+k*k),n=out.count,room=out.room;n.fill(0);if(memory)memory.now++;
 for(let i=0;i<count;i++){
  const o=i*STONE_NUMBERS,h=rows[o+5],seen=rows[o+10];if(seen<=0)continue;const dx=rows[o]-ex,dy=rows[o+1]+h*.4-ey,dz=rows[o+2]-ez,r=.62*Math.max(rows[o+4],h,rows[o+6]),d2=dx*dx+dy*dy+dz*dz,far=rows[o+11]+r;if(d2>far*far)continue;
  const ahead=dx*fx+dy*fy+dz*fz;if(ahead<-r||Math.abs(dx*rx+dy*ry+dz*rz)>ahead*wide+r*sideRoom||Math.abs(dx*ux+dy*uy+dz*uz)>ahead*k+r*topRoom)continue;
  const high=r/(k*Math.max(.3,Math.sqrt(d2)));if(high<.0022)continue;const from=rows[o+7]>=GREAT_FORM?GREAT_LIST:0;
  if(seen<.996&&n[from+VEIL_LIST]<room[from+VEIL_LIST]){put(out,from+VEIL_LIST,rows,o,levels,seen);continue;}
  const f0=fine[from?2:0],f1=fine[from?3:1];let level=high>f0?0:high>f1?1:2;
  // a great rock fills too much of the picture to stand there in dots for as long as one stays at that distance: it goes over in a moment (.35 s, ground-stones.js) and is done, and at once when it was not in the picture or the picture is a new one
  if(from&&memory){
   const m=memory,was=m.at[i];if(was>=0&&level!==was&&Math.abs(high/(level>was?(was?f1:f0):(level?f1:f0))-1)<.07)level=was;while(level<2&&n[from+level]>=room[from+level])level++;
   if(was<0||m.cut||m.seen[i]<m.now-1){m.at[i]=level;m.gone[i]=1;}else if(level!==was&&m.gone[i]>=1){m.from[i]=was;m.at[i]=level;m.gone[i]=0;}
   m.seen[i]=m.now;const gone=m.gone[i],to=from+m.at[i],old=from+m.from[i];if(gone>=1){if(n[to]<room[to])put(out,to,rows,o,levels,1);}else{if(n[old]<room[old])put(out,old,rows,o,levels,-Math.max(.001,gone));if(n[to]<room[to])put(out,to,rows,o,levels,Math.max(.001,gone));}continue;
  }
  while(level<2&&n[from+level]>=room[from+level])level++;if(n[from+level]>=room[from+level])continue;
  // on the way to the next coarser level
  const next=level<2?high/(level?f1:f0)-1:1;
  if(next<BLEND&&n[from+level+1]<room[from+level+1]){const share=Math.max(.001,next/BLEND);put(out,from+level,rows,o,levels,share);put(out,from+level+1,rows,o,levels,-share);}else put(out,from+level,rows,o,levels,1);
 }
}
function put(out,list,rows,o,levels,share){
 const at=out.count[list]++*4,a=out.stone[list],b=out.size[list],c=out.kind[list],level=levels[LEVEL_OF[list]],form=rows[o+7]-(list<GREAT_LIST?0:GREAT_FORM);
 a[at]=rows[o];a[at+1]=rows[o+1];a[at+2]=rows[o+2];a[at+3]=rows[o+3];b[at]=rows[o+4];b[at+1]=rows[o+5];b[at+2]=rows[o+6];b[at+3]=level.first+form*level.corners;c[at]=rows[o+8];c[at+1]=rows[o+9];c[at+2]=share;c[at+3]=rows[o+11];
}
export const stoneLists=room=>({room,count:room.map(()=>0),stone:room.map(n=>new Float32Array(n*4)),size:room.map(n=>new Float32Array(n*4)),kind:room.map(n=>new Float32Array(n*4))});
