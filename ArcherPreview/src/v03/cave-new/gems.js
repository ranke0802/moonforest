// The mana stones as crystals that have grown: every one six-sided with sides of its own width, drawn out from one root, its end cut by six slanting faces that meet beside the middle; the great
// ones stand, the small ones lean away from them and crowd round the foot. The same everywhere: STONES (plan.js) says where the great ones are, BARS (plan.js) where they shut a way, and
// growth on the walls of their hall is found here from the rock itself. No engine here: sums only.
// What a point carries: gem rgb = its colour (linear), a = how far from root to point (0..1); edge = how near the ridges of its own face (x,y,z: 1 at a corner, for thin bright lines), w = seed
import {BARS,ROOMS,STONES} from './plan.js';
import {fields,at} from './fields.js';
import {columnAt,rockAt,noise} from './rock.js';
import {VESSELS} from './things.js';
export const GEM_COLOURS=Object.freeze({mana:Object.freeze([.025,.40,.60]),violet:Object.freeze([.30,.09,.72])});
const chance=seed=>{let s=seed>>>0||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;let t=s^(s>>>15);t=Math.imul(t,0x2c1b3c6d);t^=t>>>12;return (t>>>0)/4294967296;};};
const unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const heap=()=>({P:[],N:[],G:[],E:[],I:[]});
export const done=h=>({positions:Float32Array.from(h.P),normals:Float32Array.from(h.N),gem:Float32Array.from(h.G),edge:Float32Array.from(h.E),indices:Uint32Array.from(h.I)});
/** One crystal: from its root (inside the stone) along `way`. */
export function crystal(h,root,way,length,radius,colour,rnd){
 const d=unit(way),s=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),q=cross(d,s),seed=rnd(),turn=rnd()*6.283,low=[],high=[],n=6;
 for(let i=0;i<n;i++){
  const a=turn+(i+(rnd()-.5)*.46)/n*6.2832,r=radius*(.84+.26*rnd()),c=Math.cos(a),e=Math.sin(a),t=length*(.70+.17*rnd()),k=.90+.06*rnd();
  low.push([root[0]+(s[0]*c+q[0]*e)*r,root[1]+(s[1]*c+q[1]*e)*r,root[2]+(s[2]*c+q[2]*e)*r]);high.push([root[0]+d[0]*t+(s[0]*c+q[0]*e)*r*k,root[1]+d[1]*t+(s[1]*c+q[1]*e)*r*k,root[2]+d[2]*t+(s[2]*c+q[2]*e)*r*k,t/length]);
 }
 const ox=(rnd()-.5)*radius*.7,oy=(rnd()-.5)*radius*.7,tip=[root[0]+d[0]*length+s[0]*ox+q[0]*oy,root[1]+d[1]*length+s[1]*ox+q[1]*oy,root[2]+d[2]*length+s[2]*ox+q[2]*oy];
 const face=(points,ups,marks)=>{
  const [a,b,c]=points,m=unit(cross([c[0]-a[0],c[1]-a[1],c[2]-a[2]],[b[0]-a[0],b[1]-a[1],b[2]-a[2]])),o=h.P.length/3;
  for(let i=0;i<points.length;i++){h.P.push(points[i][0],points[i][1],points[i][2]);h.N.push(m[0],m[1],m[2]);h.G.push(colour[0],colour[1],colour[2],ups[i]);h.E.push(marks[i][0],marks[i][1],marks[i][2],seed);}
  h.I.push(o,o+1,o+2);if(points.length>3)h.I.push(o,o+2,o+3);
 };
 // (marks: along a side face the ridges are its left and right rim; on a cut end all three rims)
 for(let i=0;i<n;i++){const j=(i+1)%n;face([low[i],low[j],high[j],high[i]],[0,0,high[j][3],high[i][3]],[[0,1,1],[1,0,1],[1,0,1],[0,1,1]]);face([high[i],high[j],tip],[high[i][3],high[j][3],1],[[1,0,0],[0,1,0],[0,0,1]]);}
}
/** A growth: one or a few great ones, a ring that leans away, a crowd at the foot. up: which way it grows out of the stone. */
export function growth(h,x,y,z,size,seed,colour,{up=[0,1,0],great=size>2?5:3,ring=size>2?13:7,crowd=size>2?34:15,wide=.36,seat=null}={}){
 const rnd=chance(seed),U=unit(up),A=unit(cross(U,Math.abs(U[1])>.9?[1,0,0]:[0,1,0])),B=cross(U,A);
 const put=(a,r,lean,length,radius)=>{const c=Math.cos(a),s=Math.sin(a),o=[A[0]*c+B[0]*s,A[1]*c+B[1]*s,A[2]*c+B[2]*s],way=[U[0]+o[0]*lean,U[1]+o[1]*lean,U[2]+o[2]*lean],s2=seat?seat(x+o[0]*r,y+o[1]*r,z+o[2]*r,U,radius):0;if(s2===null)return;// no stone behind it: none grows there
  const deep=length*.10-s2;crystal(h,[x+o[0]*r-U[0]*deep,y+o[1]*r-U[1]*deep,z+o[2]*r-U[2]*deep],way,length*1.10,radius,colour,rnd);};
 put(rnd()*6.28,0,.05+.06*rnd(),2.02*size,.245*size);
 for(let i=1;i<great;i++)put(i*2.4+rnd()*.8,(.20+.12*rnd())*size,.14+.20*rnd(),(1.15+.55*rnd())*size,(.13+.07*rnd())*size);
 for(let i=0;i<ring;i++)put(i*2.399+rnd()*.6,wide*(.55+.55*rnd())*size,.45+.65*rnd(),(.42+.58*rnd())*size,(.055+.055*rnd())*size);
 for(let i=0;i<crowd;i++)put(rnd()*6.283,wide*(.7+.95*Math.sqrt(rnd()))*size,.25+1.1*rnd(),(.10+.24*rnd()*rnd()+.05)*size,(.022+.03*rnd())*size);
}
// Who stands on the ground stands on it with each of its crystals, on a slope as well: metres from where one would root to the ground there, less what the slope lays bare under its lower rim.
const standing=ground=>(x,y,z,U,radius)=>{const e=.15,steep=Math.hypot(ground(x+e,z)-ground(x-e,z),ground(x,z+e)-ground(x,z-e))/(2*e);return (ground(x,z)-y)/Math.max(.5,U[1])-radius*Math.min(1.2,steep);};
/** The great stones that stand in the rooms. */
export function stonesGeometry(){
 const h=heap(),g=fields(),foot=(x,z)=>at(g.height,x,z)-.05;STONES.forEach(([x,z,,s,,violet],k)=>growth(h,x,foot(x,z),z,s,4711+k*97,violet?GEM_COLOURS.violet:GEM_COLOURS.mana,{seat:standing(foot)}));
 const c={},field=(x,y,z)=>{columnAt(x,z,c);return rockAt(c,y);},seat=(x,y,z,U)=>{// metres from here to the stone, along the way it grows
  let far=.6;if(field(x+U[0]*far,y+U[1]*far,z+U[2]*far)<=0)return null;while(far>-.7&&field(x+U[0]*far,y+U[1]*far,z+U[2]*far)>0)far-=.1;return far<=-.7?null:far+.03;};
 for(const w of wallGrowths())growth(h,w.x,w.y,w.z,w.size,w.seed,GEM_COLOURS.mana,{up:w.up,great:2,ring:5,crowd:12,wide:.34,seat});
 // the vessels of the laboratory: round glass with something violet in it
 for(const [x,z,r,high] of VESSELS){const y=at(g.height,x,z)+.24,n=14;for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,q=[[x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],[x+Math.cos(b)*r,y+high,z+Math.sin(b)*r],[x+Math.cos(a)*r,y+high,z+Math.sin(a)*r]],o=h.P.length/3;q.forEach((p,k)=>{const c=k===1||k===2?b:a;h.P.push(...p);h.N.push(Math.cos(c),0,Math.sin(c));h.G.push(...GEM_COLOURS.violet,k<2?.22:.86);h.E.push(1,1,1,x*.13%1);});h.I.push(o,o+1,o+2,o,o+2,o+3);}}
 return done(h);
}
let grown=null;
/** Small growths out of the walls of the hall of the mana stones: where the rock stands steep, above a head's height, away from the ways. */
/** What the worker found (ready.js): asked for again on the page by the lens (walls.js), which must not search the walls for it in the middle of a frame. */
export const adoptGrowths=list=>{grown??=list;};
export function wallGrowths(){
 if(grown)return grown;const rnd=chance(90210),list=[],c={},hall=ROOMS.filter(r=>/^mana/.test(r.id)),field=(x,y,z)=>{columnAt(x,z,c);return rockAt(c,y);};
 for(let n=0;n<420&&list.length<46;n++){
  const r=hall[n%7<4?0:n%7<6?1:2],a=rnd()*6.283,y=r.h+1.2+rnd()*rnd()*9;let t=0,x=r.x,z=r.z;const dx=Math.cos(a),dz=Math.sin(a);
  while(t<20&&field(x+dx*.35,y,z+dz*.35)>.05){t+=.35;x+=dx*.35;z+=dz*.35;}if(t<4||t>=20)continue;const f=at(fields().floor,x,z);if(f<.4||at(fields().air,x,z)<-.6)continue;
  {let a=0,b=.35;for(let i=0;i<6;i++){const m=(a+b)/2;field(x+dx*m,y,z+dz*m)>0?a=m:b=m;}x+=dx*a;z+=dz*a;}
  const e=.35,g=[field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)],up=unit(g);if(!Number.isFinite(up[0])||up[1]<-.55)continue;
  const size=.30+.75*rnd()*rnd()+(noise(x*.2,y*.2,z*.2)>.55?.25:0);if(list.some(o=>Math.hypot(o.x-x,o.y-y,o.z-z)<(o.size+size)*.9))continue;
  list.push({x,y,z,size,up:[up[0],up[1]+.25,up[2]],seed:7000+n*31});
 }
 return grown=list;
}
// What a row is made of: where along it (share of its half width), how far before or behind its line, how large (share of its height), how far it leans along the row and out of it.
const CLUSTERS=[[-.80,.12,1,.30,.14],[.66,-.14,.80,-.26,.24],[-.10,.16,.60,.12,.30],[.27,-.12,.46,-.20,-.26],[-.42,-.20,.52,.22,-.30],[.99,.18,.56,-.40,.10],[-1.02,-.22,.50,.42,-.10]];
/** A row across a way (doors.js): grown out of the foot of both walls, one great cluster, one of its size and a half, small ones between them, every one leaning its own way; dense enough that nobody would try.
    Its own place is its middle on the floor. */
export function barGeometry(bar){
 const h=heap(),g=fields(),rnd=chance(1300+Math.round(bar.x*7)),C=Math.cos(bar.yaw),S=Math.sin(bar.yaw),y0=at(g.height,bar.x,bar.z),colour=bar.violet?GEM_COLOURS.violet:GEM_COLOURS.mana,turn=rnd()>.5?1:-1,ground=(x,z)=>at(g.height,bar.x+x,bar.z+z)-y0,seat=standing((x,z)=>ground(x,z)-.06);
 for(const [k,[along,off,share,lean,over]] of CLUSTERS.entries()){const u=turn*along*bar.half,v=off,x=C*u+S*v,z=-S*u+C*v,size=bar.high*share/2.24*(.94+.12*rnd()),a=turn*lean,up=[C*a+S*over,1,-S*a+C*over];
  growth(h,x,ground(x,z)-.06,z,size,8800+k*61+Math.round(Math.abs(bar.x)*13),colour,{up,great:share>.7?5:4,ring:share>.7?12:9,crowd:share>.7?26:16,wide:share>.7?.46:.52,seat});}
 // at their feet, all along: what has only just begun to grow
 for(let i=0;i<46;i++){const u=(i/45*2-1)*bar.half+(rnd()-.5)*.3,v=(rnd()-.5)*.9,x=C*u+S*v,z=-S*u+C*v,e=rnd(),l=.16+.62*e*e;crystal(h,[x,ground(x,z)-.08,z],[(rnd()-.5)*1.3,1,(rnd()-.5)*1.3],l,.030+.050*rnd()+l*.05,colour,rnd);}
 return {x:bar.x,y:y0,z:bar.z,...done(h)};
}
