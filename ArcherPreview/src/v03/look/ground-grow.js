// What can grow where, reckoned on the processor with the words of the shaders themselves (2026-12-30): lgBlade in ground-grass-glsl.js (`grow`), lgFlower in ground-flower-glsl.js (`dense`). Half of all blades and four of five flowers that
// were sent to the graphics chip stood where the road, a crown or thin soil lets none grow; it worked them out and threw them away. Whoever chooses what is sent (ground-pick.js, ground-bloom.js) asks here first.
//
// The answer is never too low: every number that is read is taken a little better for the plant than it is (NEAR, CLOSE), more than a chip's own rounding makes of it. So nothing is left out that would have stood. If a line of those two shaders
// that says where something grows is changed, the same line has to be changed here (tests/v04-look-tufts.test.js holds the two against each other).
import {EDGE_IN,EDGE_OUT,FOOT_REACH,PLACE_N,WAY_N,WAY_REACH} from './ground-site.js';
import {NOISE_SIZE} from './ground-art.js';
import {CLOVER,SEED,TILE_SIZE,TURF} from './ground-blades.js';
import {PATCH} from './ground-flowers.js';

const {min,max,sqrt,floor,imul}=Math;
const S=(a,b,v)=>{const t=(v-a)/(b-a),k=t<0?0:t>1?1:t;return k*k*(3-2*k);},mix=(a,b,t)=>a+(b-a)*t;
// a place in the noise, a place in the map of roads and feet
const NEAR=.003,CLOSE=.004;
// Whom it is asked for (x, z, luck, reach), where in a picture (u, v), and what was read there: in lists of numbers that lie ready. As words of a call every one of them would be made anew in the memory, some thousand times a second while one runs.
const W=new Float64Array(4),UV=new Float64Array(2),Q=new Float64Array(12);
function read(data,n,wrap,o){
 const x=UV[0]*n-.5,y=UV[1]*n-.5,c=floor(x),r=floor(y),fx=x-c,fy=y-r,last=n-1,c0=wrap?c&last:c<0?0:c>last?last:c,c1=wrap?c+1&last:c+1<0?0:c+1>last?last:c+1,r0=(wrap?r&last:r<0?0:r>last?last:r)*n,r1=(wrap?r+1&last:r+1<0?0:r+1>last?last:r+1)*n;
 const a=(r0+c0)*4,b=(r0+c1)*4,d=(r1+c0)*4,e=(r1+c1)*4,p=(1-fx)*(1-fy)/255,q=fx*(1-fy)/255,s=(1-fx)*fy/255,t=fx*fy/255;for(let k=0;k<4;k++)Q[o+k]=data[a+k]*p+data[b+k]*q+data[d+k]*s+data[e+k]*t;
}
/** The same number the shader has for a tussock (lgLuck): in whole numbers, on whatever chip. x,z: middle of its square, cx,cz: its place on it. */
export function luckOf(x,z,cx,cz){
 let h=imul(floor(x)+4096,374761393)^imul(floor(z)+4096,668265263)^imul(floor(cx*512)+1024,1103515245)^imul(floor(cz*512)+1024,-1640531535);h=imul(h^(h>>>13),1274126177);h^=h>>>16;return (h&65535)/65536;
}
/** site: ground-site.js; noise: the picture of slow noise, NOISE_SIZE a side; from: the middle of its map in the world */
export function createGrowth({site,noise,from=[0,0]}){
 const {half,way,place}=site,fine=site.fine??PLACE_N,R=new Float64Array(7);
 // The numbers of a place, taken well for the plant. R: 0 how bare at least, 1 how far to the border at most (metres), 2 crown at least, 3 damp at most, 4 the soil at most, 5 how worn at least, 6 how far the next foot, as it is read
 function ask(){
  const x=W[0],z=W[1];UV[0]=(x-from[0]+half)*.5/half;UV[1]=(z-from[1]+half)*.5/half;read(way,WAY_N,false,0);const across=Q[0]*2-1,over=Q[1]*2-1,edge=Q[2],cart=Q[3];read(place,fine,false,0);const foot=Q[0],crown=max(0,Q[1]-CLOSE),damp=min(1,Q[2]+CLOSE),soil=Q[3]+CLOSE;
  // three sizes of noise: at 0, 4 and 8
  UV[0]=x*.0187+.31;UV[1]=z*.0187+.12;read(noise,NOISE_SIZE,true,0);UV[0]=(.8*x+.6*z)*.0855;UV[1]=(.8*z-.6*x)*.0855;read(noise,NOISE_SIZE,true,4);UV[0]=(.6*x-.8*z)*.343+.5;UV[1]=(.6*z+.8*x)*.343+.5;read(noise,NOISE_SIZE,true,8);
  const e=(edge+.0006)*(EDGE_IN+EDGE_OUT)-EDGE_IN+(Q[4]-.5)*1.5+(Q[9]-.5)*.62+NEAR*2,q=sqrt(across*across+over*over)*WAY_REACH+(Q[1]-.5)*.30+(Q[4]-.5)*.16;
  let bare=S(.40,-.42,e);bare-=cart*S(.50,.20,q-.01)*S(.40,.62,Q[0]+(Q[5]-.5)*.22+NEAR)*1.05+.004;bare=max(bare,S(.94,1.16,Q[4]*.72+Q[1]*.52-NEAR)*.13*(1-damp));
  R[0]=max(0,min(1,max(bare,S(.55,.18,soil)*(1-min(1,crown+2*CLOSE)*.6)-.004)));R[1]=e;R[2]=crown;R[3]=damp;R[4]=soil;R[5]=S(2.7,.1,e);R[6]=foot;
 }
 /** For one tussock at x,z (world) with this luck: how much of it can stand (0..1, of its blades by their rank), into out[at]; how many times as high as it was grown it may become, into out[at+1]; the same for a stalk in it, into out[at+2]. */
 const tussock=(x,z,luck,reach,clover,out,at)=>{W[0]=x;W[1]=z;W[2]=luck;W[3]=reach;grows(clover,out,at);};
 function grows(clover,out,at){
  ask();const luck=W[2],reach=W[3],foot=R[6],f=foot*foot*FOOT_REACH,step=.56+.62*(Q[10]+NEAR)+.55*S(.62,.74,luck)*S(-1.25,-.35,R[1])+(luck>=.985?.6:0)+.002,soil=S(.12,.5,R[4]);
  const g=(1-S(step-.16,step+.10,R[0]))*mix(.74,1,S(.28,.50,Q[8]*.55+Q[4]*.45+NEAR))*(1-.50*R[2])*soil;out[at]=g;
  out[at+1]=mix(.82,1.24,S(.40,.66,Q[8]*.50+Q[5]*.26+(1-Q[0])*.24+NEAR))*(1+.22*R[3])*(1-.20*R[2])*(f-reach>.75?1.02:1.41)*(clover?2.3:1);
  out[at+2]=g*(1-S(.05,.5,R[5]))*S(.47,.62,Q[1]+NEAR);
 }
 /** Can a flower of this sort stand here? How thick at most (`dense` without the season's share). */
 const flower=(x,z,sort)=>{W[0]=x;W[1]=z;return blooms(sort);};
 function blooms(sort){
  ask();const foot=R[6],f=foot*foot*FOOT_REACH+CLOSE*4,bare=R[0],worn=R[5],crown=R[2],damp=R[3];UV[0]=W[0]*.0317+sort*.271+.13;UV[1]=W[1]*.0317+sort*.613+.41;read(noise,NOISE_SIZE,true,0);
  const likes=sort===0?1-crown*1.3-worn*.7:sort===1?.75+damp*.9-worn*.6:sort===2?1-crown*.4-worn*.8:.55+S(.1,.6,min(1,worn+.03))*.6-crown*.5;
  return S(PATCH,PATCH+.07,Q[1]+NEAR)*max(0,min(1,likes+.01))*(1-S(.12,.45,bare))*S(.05,.2,f)*S(.2,.5,R[4]);
 }
 return {tussock,flower};
}

/** Blades that go to the chip together. */
export const FOUR=4;
/** The square of blades (ground-blades.js) by its tussocks. places: x, z of the middle of each (there it is decided how much of it grows), and whether it is clover. parts: the blades of a tussock that stand together (one that lies on the edge of
 *  the square goes on at the other side): {own: which tussock, x,z,reach: a circle round their feet, high: the highest, short: turf or clover, first: its first four, count}; the stalks of all of them as one more at the end (own: -1).
 *  order: which blade stands at each place of the fours (-1 none); upTo[part*(count+1)+n]: how many of the first n blades of the square are in that part. */
export function tussocksOf({count,data}){
 const by=new Map(),places=[],parts=[],stalks=[],half=TILE_SIZE/2;
 for(let i=0;i<count;i++){
  const x=data[i*4],z=data[i*4+1],cx=data[i*4+2],cz=data[i*4+3],kind=data[(count*2+i)*4+2],key=cx+' '+cz;if(!by.has(key)){by.set(key,places.length);places.push({x:cx,z:cz,clover:false});}const own=by.get(key);
  if(kind===SEED){stalks.push(i);continue;}if(kind===CLOVER)places[own].clover=true;
  const side=own+' '+(x-cx>half?1:x-cx<-half?2:0)+' '+(z-cz>half?1:z-cz<-half?2:0);let part=by.get(side);if(!part){part={own,short:kind===TURF||kind===CLOVER,blades:[]};by.set(side,part);parts.push(part);}part.blades.push(i);
 }
 parts.push({own:-1,short:false,blades:stalks});const order=[],upTo=new Uint16Array(parts.length*(count+1));
 parts.forEach((t,k)=>{
  // (a blade that is not told apart yet stands where the one stands that it is part of, and is as high: lgBlade)
  let x0=9,x1=-9,z0=9,z1=-9,high=0;const at=i=>{const x=data[i*4],z=data[i*4+1];x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);high=max(high,data[(count+i)*4+2]);};
  for(const i of t.blades){at(i);const of=data[(count+i)*4+3];if(of>=0)at(of);}t.x=(x0+x1)/2;t.z=(z0+z1)/2;t.high=high;t.reach=0;for(const i of t.blades){const of=data[(count+i)*4+3];for(const q of of>=0?[i,of]:[i])t.reach=max(t.reach,sqrt((data[q*4]-t.x)**2+(data[q*4+1]-t.z)**2));}
  t.first=order.length/FOUR;t.count=t.blades.length;for(const i of t.blades)order.push(i);while(order.length%FOUR)order.push(-1);let n=0;for(let i=0;i<=count;i++){upTo[k*(count+1)+i]=n;if(t.blades[n]===i)n++;}delete t.blades;
 });
 return {places,parts,order:Int16Array.from(order),upTo};
}
