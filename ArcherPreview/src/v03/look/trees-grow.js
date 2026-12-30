// How the trees of the land grow (0.4, 2026-12-30): every trunk, bough and bunch of leaves is made here from a seed and a few numbers,
// nothing is downloaded and nothing taken from anywhere. Pure arithmetic: no scene, no engine; it runs in Node as well.
//
// A shape is two lists of numbers that the vertex shader reads (trees-draw.js):
//   cards  one bunch of leaves each, sixteen numbers: place 3, half size | the way it grows 2, where it lies on the crown as a whole 2 |
//          the way its cushion looks there 2 (how light falls on it), how much open sky it sees, how far it turns to the eye (below zero: it keeps the way it grows, as a bough of a fir; below minus one: it hangs from its bough like a curtain and never turns over) | the way it looks 2,
//          painted cell + a number of its own, height in the crown 0..1. (A way is two numbers: octahedron.) All of them are drawn at any distance, until the tree is a picture of itself (trees-far.js).
//   wood   patches of 4 by 5 points, twelve numbers a point: place 3, shade | normal 2 (octahedron), bark u, v | the bark of the wood it grows from u, v, how much of its own it wears (0..1), thickness there
//          in two weights: near, with every twig, and farther off, the same limbs with fewer sides (the third list is empty)
// Lengths are metres of a tree of its own native height; a place in a map scales it.
import {TAU,add,between,bezier,clamp,cross,dot,fromOctahedron,len,mix,octahedron,seeded,smooth,unit} from './trees-math.js';
import {Chain,collarOf,rootsOf,skinLimb,skinStem,skinTwig,BARK_HIGH,BARK_WIDE} from './trees-wood.js';
import {chainsOf,envelopeOf,growBones,lobesOf} from './trees-bones.js';
import {broken,firstOf,growShoots,limbsOf,weigh} from './trees-shoots.js';
import {bareBush,bareTwigs} from './trees-winter.js';
export {fromOctahedron,octahedron,seeded};
const {sin,cos,sqrt,abs,min,max,PI,floor,exp,pow}=Math;
export const CARD=16,POINT=12,ACROSS=3,ALONG=4,PATCH_POINTS=(ACROSS+1)*(ALONG+1),PATCH=PATCH_POINTS*POINT;
// The painted cells (scripts/look-trees/paint.py writes them in this order).
export const CELLS=Object.freeze(['oak-a','oak-b','lime-a','lime-b','birch-a','birch-b','beech-a','beech-b','bloom-a','bloom-b','fir-a','fir-b','bush-a','bush-b','fern-a','fern-b','leaves','rings','bark-oak','bark-lime','bark-birch','bark-fir','bark-cherry','bark-dead','bark-beech','bark-old','fir-c','twigs']);
export const CELL=Object.freeze(Object.fromEntries(CELLS.map((name,i)=>[name,i])));
// The barks in the order of their colours (trees-dress.js); their cells follow one another in the same order. bark-old is what the feet of old cherries and birches wear.
export const BARK_NAMES=Object.freeze(['bark-oak','bark-lime','bark-birch','bark-fir','bark-cherry','bark-dead','bark-beech']);
export const BARK_CELL=Object.freeze(BARK_NAMES.map(name=>CELL[name]));
const FORM=Object.freeze({ACROSS,ALONG,PATCH,POINT,octahedron});

/** One shape in the making. */
class Shape{
 constructor(seed){this.r=seeded(seed);this.form=FORM;this.cards=[];this.wood=[[]];this.clumps=[];this.top=0;this.reach=0;}
 between(a,b){return a+(b-a)*this.r();}
 normal(){return (this.r()+this.r()+this.r()+this.r()-2)*1.0;}
 // A surface given by a function (s 0..1 across, t 0..1 along) -> {p,shade}; its normal is measured.
 patch(at,{u0=0,u1=1,v0=0,v1=1,s0=0,s1=1,t0=0,t1=1,core=false,flip=false,tag={order:50},thick=.1}={}){
  const out=new Float32Array(PATCH),e=1e-3;
  for(let j=0,o=0;j<=ALONG;j++)for(let i=0;i<=ACROSS;i++,o+=POINT){
   const a=i/ACROSS,b=j/ALONG,s=s0+(s1-s0)*a,t=t0+(t1-t0)*b,c=at(s,t),p=c.p;
   let n=c.n;if(!n){const x0=at(s-e,t).p,x1=at(s+e,t).p,y0=at(s,max(0,t-e)).p,y1=at(s,min(1,t+e)).p;n=unit(cross(add(x1,x0,-1),add(y1,y0,-1)));if(flip)n=[-n[0],-n[1],-n[2]];}
   const h=octahedron(n);out[o]=p[0];out[o+1]=p[1];out[o+2]=p[2];out[o+3]=core?-max(.004,c.shade):max(.004,c.shade);out[o+4]=h[0];out[o+5]=h[1];out[o+6]=out[o+8]=mix(u0,u1,a);out[o+7]=out[o+9]=mix(v0,v1,b);out[o+10]=1;out[o+11]=c.r??thick;
  }
  out.tag=core?{heart:true,order:20}:tag;
  this.wood[0].push(out);
 }
 // A round bough along a curve. curve(t) -> place, radius(t); sides in threes; pieces along.
 bough(curve,radius,{sides=2,pieces=1,shade=()=>1,bark=1,round=null,from=0,to=1}={}){
  // A frame carried along the curve without twist.
  const steps=pieces*ALONG,P=[],T=[],N=[],B=[];let length=0;
  for(let k=0;k<=steps;k++){const t=from+(to-from)*k/steps,p=curve(t),q=curve(min(1,t+.01)),z=curve(max(0,t-.01));P.push(p);T.push(unit(add(q,z,-1)));}
  let n=abs(T[0][1])<.95?unit(cross([0,1,0],T[0])):[1,0,0];
  for(let k=0;k<=steps;k++){n=unit(add(n,T[k],-dot(n,T[k])));N.push(n);B.push(cross(T[k],n));}
  const V=[0];for(let k=1;k<=steps;k++){length+=len(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1],P[k][2]-P[k-1][2]);V.push(length);}
  const at=(s,t)=>{const f=clamp(t)*steps,k=min(steps-1,floor(f)),g=f-k,w=from+(to-from)*clamp(t),a=s*TAU,r=radius(w)*(round?round(a,w):1),c=cos(a),d=sin(a),p=[0,0,0];
   for(let q=0;q<3;q++)p[q]=mix(P[k][q],P[k+1][q],g)+r*(c*mix(N[k][q],N[k+1][q],g)+d*mix(B[k][q],B[k+1][q],g));return {p,shade:shade(w,p)};};
  for(let j=0;j<pieces;j++)for(let i=0;i<sides;i++)this.patch(at,{s0:i/sides,s1:(i+1)/sides,t0:j/pieces,t1:(j+1)/pieces,u0:i/sides*bark,u1:(i+1)/sides*bark,v0:V[j*ALONG]/BARK_HIGH,v1:V[(j+1)*ALONG]/BARK_HIGH,flip:true});
 }
 // rank: 0 what the tree is made of, 1 and 2 what is left out first when it is farther off.
 card(p,half,grow,cell,sky,vis,look,turn,big=sky,high=.5,rank=0){this.cards.push({p,half,grow,cell,num:this.r(),sky,vis,look,turn,big,high,rank});}
}

// Which way the open sky lies from a place on a crown, and how much of it is seen: rays against the other clumps.
const RAYS=Array.from({length:30},(_,i)=>{const y=1-2*(i+.5)/30,r=sqrt(1-y*y),a=i*2.399963;return [cos(a)*r,y,sin(a)*r];});
function openSky(p,n,clumps,own,thick=.9){
 let sx=0,sy=0,sz=0,seen=0,all=0;
 for(const w of RAYS){
  const f=w[0]*n[0]+w[1]*n[1]+w[2]*n[2],weight=.35+.65*max(0,w[1]);if(w[1]<-.35)continue;all+=weight;if(f<-.25)continue;
  let light=1;
  for(let i=0;i<clumps.length;i++){if(i===own)continue;const c=clumps[i],x=(c.p[0]-p[0])/c.rx,y=(c.p[1]-p[1])/c.ry,z=(c.p[2]-p[2])/c.rz,wx=w[0]/c.rx,wy=w[1]/c.ry,wz=w[2]/c.rz,l=len(wx,wy,wz),b=(x*wx+y*wy+z*wz)/l;if(b<=0)continue;const d=x*x+y*y+z*z-b*b;if(d<thick)light*=mix(.12,1,smooth(thick*.55,thick,d));if(light<.05)break;}
  const v=light*weight*smooth(-.25,.35,f);seen+=v;sx+=w[0]*v;sy+=w[1]*v;sz+=w[2]*v;
 }
 return {way:unit([sx+n[0]*.8,sy+n[1]*.8,sz+n[2]*.8]),seen:clamp(seen/all*1.25)};
}

// What there is room for: first the stem and the thick limbs, then the thinner ones, then the twigs, in each of the three by what a piece is worth and after the piece it grows from: nothing hangs in the air, and no piece is cut in two.
// So the farther off a tree is, the fewer patches from the front of one and the same list are drawn (trees-draw.js).
function trim(list,most){
 // (a limb that has become thin goes on as a part of its own: it is left out before the thick part it grows from, never the other way round)
 const pieces=new Map(),key=t=>(t.stem?-1:t.piece??-1)*16+(t.part??0);for(const p of list){const k=key(p.tag),part=(p.tag.part??0)*.01;if(!pieces.has(k))pieces.set(k,{order:p.tag.stem?-1+part:p.tag.order+part,rank:p.tag.stem?p.tag.rank??0:p.tag.piece===undefined?0:p.tag.rank??2,list:[]});pieces.get(k).list.push(p);}
 const all=[...pieces.values()].sort((a,b)=>a.order-b.order),parts=[[],[],[]];let n=0;for(let k=0;k<3;k++)for(const q of all)if(q.rank===k&&(q.order<0||n+q.list.length<=most)){parts[k].push(...q.list);n+=q.list.length;}
 return parts;
}
/** Points along the wood that is drawn, a hand's breadth or two apart. patches: lists of PATCH numbers, one after the other or each by itself. */
export function woodPoints(patches){
 const out=[];for(const p of patches)for(let j=0;j<ALONG;j++)for(const i of [0,2]){const a=(j*(ACROSS+1)+i)*POINT,b=a+(ACROSS+1)*POINT;if(p[a+1]<-.5)continue;for(let t=0;t<1;t+=.25)out.push([mix(p[a],p[b],t),mix(p[a+1],p[b+1],t),mix(p[a+2],p[b+2],t)]);}
 return out;
}
/** Which bunches of leaves hang on nothing: neither on wood that is drawn nor, one from the other, on a bunch that does (the author, 2026-12-30: "나무이파리 밑 부분이 왜저래. 공중에 떠있음"; 412 of 13,547 did). A spray (it keeps the way it grows) is held by its foot,
 *  a round bunch by its middle. bunches: {p, half, grow, spray}; loose: metres it may be farther (what is read from the file is rounded). */
export function adrift(bunches,wood,loose=0){
 const far=(a,b)=>len(a[0]-b[0],a[1]-b[1],a[2]-b[2]),foot=bunches.map(c=>c.spray?add(c.p,c.grow,-c.half*.9):c.p),held=bunches.map((c,i)=>{const most=(c.spray?.16:c.half*.92)+loose;return wood.some(w=>abs(w[0]-foot[i][0])<most&&far(w,foot[i])<most);});
 for(let more=true;more;){more=false;bunches.forEach((c,i)=>{if(held[i])return;for(let j=0;j<bunches.length;j++)if(held[j]&&far(foot[i],bunches[j].p)<(c.spray?bunches[j].half*.80:(c.half+bunches[j].half)*.62)+loose){held[i]=more=true;return;}});}
 return held.map(v=>!v);
}
function finish(shape,{height,trunk,crown=null,winter=null,holds=false}){
 const parts=trim(shape.wood[0],shape.most??580),none=new Float32Array(PATCH);for(let i=0;i<none.length;i+=POINT){none[i+1]=-1;none[i+3]=1;none[i+10]=1;}for(const list of parts)while(list.length%6)list.push(none);const patches=parts.flat();if(holds){const gone=adrift(shape.cards.map(c=>({p:c.p,half:c.half,grow:c.grow,spray:abs(c.turn)<.3})),woodPoints(patches));shape.cards=shape.cards.filter((_,i)=>!gone[i]);}
 const cut=[0,1,2].map(k=>parts.slice(0,3-k).reduce((n,l)=>n+l.length,0));
 const ordered=shape.cards,cards=new Float32Array(ordered.length*CARD);let top=0,reach=0,low=1e9;
 const row=(list,c,i)=>list.set([c.p[0],c.p[1],c.p[2],c.half,...octahedron(c.grow),...octahedron(c.big),...octahedron(c.sky),c.vis,c.turn,...octahedron(c.look),c.cell+min(.98,c.num),c.high],i*CARD);
 ordered.forEach((c,i)=>{row(cards,c,i);
  top=max(top,c.p[1]+c.half);low=min(low,c.p[1]-c.half);reach=max(reach,sqrt(c.p[0]**2+c.p[2]**2)+c.half);});
 // one list: all of it near by, farther off without the twigs, at last only stem and thick limbs
 const all=new Float32Array(patches.length*PATCH);patches.forEach((p,i)=>all.set(p,i*PATCH));for(let i=0;i<all.length;i+=POINT){if(top<all[i+1])top=all[i+1];if(!ordered.length)reach=max(reach,sqrt(all[i]**2+all[i+2]**2));}
 const wood=cut.map(n=>all.subarray(0,n*PATCH));
 // what it wears in winter instead of its leaves (trees-winter.js)
 const bare=winter?winter({top,reach,low,drawn:new Set(patches.map(p=>p.tag?.piece))})??[]:[],twigs=new Float32Array(bare.length*CARD);bare.forEach((c,i)=>row(twigs,c,i));
 return {cards,twigs,count:ordered.length,wood,patches:wood.map(l=>l.length/PATCH),height,trunk,top,reach,low:ordered.length?low:top,clumps:shape.clumps.map(c=>[c.p[0],c.p[1],c.p[2],c.rx,c.ry]),crown,bones:shape.bones,seen:shape.seen,chains:shape.chains,pieces:patches.map(p=>p.tag?.piece??-1),firsts:patches.map(p=>p.tag?.first===true)};
}

// How much light a piece of wood sees: the open sky between the cushions, darker in a crotch and close to the ground. One sum for stem, limbs and roots, so that no tone breaks where they meet.
function lightOn(shape,bodies){
 const all=shape.clumps;return (p,n)=>{const sky=all.length?openSky(add(p,n,.05),n,all,-1,1.0).seen:1,near=bodies?bodies(add(p,n,.15))/.15:1;return clamp(mix(.34,1,smooth(.06,.62,sky))*mix(.62,1,smooth(.15,.95,near))*mix(.52,1,smooth(-.05,.50,p[1]+n[1]*.06)));};
}
/** The wood of one stem gets its skin (trees-wood.js) in two weights. chains: its pieces (trees-bones.js), the stem first. */
function timber(shape,o,chains){
 shape.limb=o.r>.36?.046:.030;shape.bole=o.r>.36?.085:.060;   // from these thicknesses on a piece belongs to what is drawn in the middle distance, and a good way off
 const trunk=chains[0],roots=rootsOf(shape,{count:o.roots,strength:o.flare}),_=chains.forEach((c,i)=>{c.piece=(shape.chains?.length??0)+i;}),thick=chains.filter((c,i)=>i&&c.R[0]>=(o.r>.36?.040:.026)&&c.length>.5),big=[trunk,...thick],shadeAt=lightOn(shape,p=>fieldOf(big,p)),worth=new Map();
 // what comes first when there is not room for all: what is long and thick and carries much, and nothing before the piece it grows from
 for(const c of chains)worth.set(c,c===trunk?1e9:min(worth.get(chains[c.parent])*.999,pow(c.flow,.5)*c.length*(c.R[0]+.012)));const place=new Map([...chains].sort((a,b)=>worth.get(b)-worth.get(a)).map((c,i)=>[c,i]));
 const around=c=>[...new Set([trunk,chains[c.parent],c,...thick.filter(q=>q.parent===c.parent&&abs(q.from-c.from)<1.2)])].filter(q=>q!==trunk||c.parent===0||chains[c.parent].parent===0).filter(q=>q===c||big.includes(q)).sort((a,b)=>a.level-b.level);
 skinStem(shape,trunk,{r:o.r,ridge:o.ridge,burl:o.burl??0,roots,shadeAt});
 for(const c of thick)if(big.includes(chains[c.parent]))collarOf(c,chains[c.parent]);
 for(const c of chains){if(c===trunk)continue;const order=place.get(c),collar=thick.includes(c)&&big.includes(chains[c.parent]);
  if(collar)skinLimb(shape,c,chains,{bodies:around(c),shadeAt,sides:c.knots?c.R[0]>(c.stub?.030:.072)?4:2:c.R[0]>(o.r>.36?.165:.13)?4:c.R[0]>(o.r>.36?.085:.07)?3:2,order});else if(c.length>.14&&(c.knots||chains[c.parent].at(c.from).r<c.R[0]*7+.02))skinTwig(shape,c,{shadeAt,order,rows:c.knots?clamp(Math.ceil((c.knots.length+1)/2),1,5):c.length>2.2?3:c.length>1.0?2:1});}
 // from where on each piece is to be seen (for measuring: scripts/look-trees/widths.mjs)
 for(const c of chains)if(c!==trunk&&c.free===undefined){const lord=chains[c.parent];let s=0;while(s<c.length&&lord.dist(c.at(s).p)<c.at(s).r*1.05)s+=.02;c.free=min(s,c.length);}
 shape.chains=(shape.chains??[]).concat(chains.map(c=>{c.lord=c.parent===null?null:chains[c.parent];return c;}));return chains;
}
const fieldOf=(list,p)=>{let d=1e9;for(const c of list){const v=c.dist(p);if(v<d)d=v;}return d;};

// Bunches of leaves over the outside of every cushion, loose sprays that break the outline, and a dark round heart in each mass so that one does not look through.
function foliage(shape,{cells,spray,per,half,heart=.66,under=.80,turn=.70,droop=0,mid,loose=.24,crown=null}){
 const all=shape.clumps,reach=max(...all.map(c=>sqrt((c.p[0]-mid[0])**2+(c.p[2]-mid[2])**2)+c.rx*.6)),low=min(...all.map(c=>c.p[1]-c.ry)),high=max(...all.map(c=>c.p[1]+c.ry));
 const inside=(p,own,deep)=>{for(let k=0;k<all.length;k++)if(k!==own){const o=all[k],x=(p[0]-o.p[0])/o.rx,z=(p[2]-o.p[2])/o.rz,h=(p[1]-o.p[1])/o.ry;if(x*x+z*z+h*h<deep)return true;}return false;};
 const about=(face,w)=>{const s1=unit(cross(abs(face[1])>.9?[1,0,0]:[0,1,0],face)),s2=cross(face,s1);return [s1[0]*cos(w)+s2[0]*sin(w),s1[1]*cos(w)+s2[1]*sin(w),s1[2]*cos(w)+s2[2]*sin(w)];};
 all.forEach((c,own)=>{
  const n=c.dense===0?0:max(5,Math.round(per*c.rx*c.rx*(c.dense??1))),turnBy=shape.r()*TAU,home=c.of??c;
  for(let i=0;i<n;i++){
   const y=1-2*(i+.5)/n;if(y<-.5&&shape.r()>under)continue;
   const a=i*2.399963+turnBy+shape.normal()*.2,q=sqrt(max(0,1-y*y)),n0=unit([cos(a)*q,y,sin(a)*q]),out=mix(.80,1.0,shape.r());
   const p=[c.p[0]+n0[0]*c.rx*out*.86,c.p[1]+n0[1]*c.ry*out*.86-droop*q*c.ry*.3,c.p[2]+n0[2]*c.rz*out*.86];if(inside(p,own,.62))continue;
   // The light lies on a lobe as on one round thing, half its own and half that of the whole crown.
   const face=unit([n0[0]/c.rx,n0[1]/c.ry,n0[2]/c.rz]),of=crown?crown.look(p):unit([(p[0]-home.p[0])/home.rx,(p[1]-home.p[1])/home.ry,(p[2]-home.p[2])/home.rz]),sky=openSky(p,face,all,own),way=unit(add(add(face.map(v=>v*.52),of,.42),sky.way,.26)),
    big=unit([(p[0]-mid[0])/reach,(p[1]-mid[1])/((high-low)*.5),(p[2]-mid[2])/reach]),up=clamp((p[1]-low)/(high-low)),grow=unit(add(about(face,shape.r()*TAU),[0,-1,0],droop));
   shape.card(p,half*(.62+.70*shape.r()**1.35)*(c.leaf??1),grow,cells[floor(shape.r()*cells.length)],way,sky.seen,face,turn,big,up);shape.cards[shape.cards.length-1].stem=c.stem??home.stem??0;
   // a twig with its leaves that stands out of the round
   if(spray!==undefined&&y>-.75&&shape.r()<loose&&!inside(add(p,face,c.rx*.3),own,1.0)){
    const w=unit(add(add(face,about(face,shape.r()*TAU),.55),[0,1,0],shape.between(-.25,.35)-droop)),h=half*shape.between(.50,.78),at=add(p,w,h*.55);
    shape.card(at,h,w,spray,way,min(1,sky.seen*1.15),unit(cross(w,about(w,shape.r()*TAU))),.24,big,up);shape.cards[shape.cards.length-1].stem=c.stem??home.stem??0;
   }
  }
  // the dark inside of a crown: only where several lobes lie round it, and well within them
  if(heart>0&&!c.of&&(c.dense!==0||c.lobes>2)){const m=c.dense===0?add(c.p,crown.look(c.p),-c.rx*.34):c.p,hx=c.rx*heart,hy=c.ry*heart,hz=c.rz*heart;
   const at=(s,t)=>{const a=s*TAU,e=(t-.5)*PI*.98,q=cos(e),n=[cos(a)*q,sin(e),sin(a)*q],p=[m[0]+n[0]*hx,m[1]+n[1]*hy,m[2]+n[2]*hz];return {p,n,shade:c.shade??.3};};
   c.shade=openSky(c.p,[0,1,0],all,own).seen*.55;
   const U=max(2,Math.round(TAU*hx/1.35)),V=PI*hy/1.35;for(let i=0;i<2;i++)shape.patch(at,{s0:i/2,s1:(i+1)/2,u0:i/2*U,u1:(i+1)/2*U,v0:0,v1:V,core:true});}
 });
}

// A straight stem without limbs, thinner towards its top.
const stemOf=(line,top,r)=>{const P=[],R=[];for(let k=0;k<=24;k++){const y=mix(-.40,top,k/24);P.push(line(y));R.push(r*mix(1.05,.10,pow(clamp(y/top),.9)));}const c=new Chain(P,R,{level:0});c.fork=2.4;return c;};
const bendLine=(shape,{lean=.03,wave=.08,top})=>{const a=shape.r()*TAU,b=shape.r()*TAU;return y=>{const t=y/top,w=wave*sin(t*PI*1.15)*sin(t*1.7+.4);return [cos(a)*lean*y+cos(b)*w,y,sin(a)*lean*y+sin(b)*w];};};

const RAD=PI/180;
/** Broad-leaved trees. room: the envelope of the crown (metres; the stem's foot is at 0); first: the limbs a kind starts with: how many, from which height to which, at what angle from the plumb line (degrees, below and above), how long they go on their own;
 *  leader: how high the stem goes on; gait: how its wood moves; lobe: size of one lobe of leaves; per, half: bunches a square metre, half the size of one. */
const KINDS_OF_BROAD={
 // A field oak: a short heavy stem, limbs that go out nearly level with elbows in them, one wide dome.
 oak:{height:9,r:.56,flare:.95,roots:6,room:{low:3.5,wide:5.0,top:9.1,rx:4.7,rz:4.4,under:.7,full:2.05,fullLow:2.4,lobes:.055},first:{n:[6,8],from:2.15,to:3.7,off:[76,42],long:.9},leader:4.0,gait:{keep:.80,wave:.10,elbow:.50,every:1.0,lift:.07},grow:{density:8.5,kill:[.94,.51]},lobe:.58,mass:1.5,flat:.84,cells:['oak-a'],spray:'oak-b',per:20,half:.60,heart:0,fill:[20,1.12,-.42,.42],open:{thick:.032,share:.50,most:.30},wave:.26,lean:.045,ridge:.06,taper:.74,bare:{rim:.58,thick:.030,every:1.04,half:[.52,.40],ends:.58,angle:[24,54],lift:.18,hang:0,broad:.92,dry:15,leaf:.135},bark:'bark-oak',
  limbs:{n:[7,9],from:[2.05,2.45],gap:[.15,.70],off:[80,38],lords:2,small:.45,bend:[7,16]},shoots:{shoot:[.34,.80],side:[42,70],turn:[14,38],elbow:[42,64],bent:.30,even:.12,free:.90,keep:.90,pull:.85,rise:.14,sag:.06,right:.18,density:6.5,kill:[.84,.56],sight:2.4,orders:5,twigs:132},leafy:.024,knuckle:.06,stubs:3,dead:2},
 // A lime by the road: a tall full egg on a straight stem.
 lime:{height:11,r:.44,flare:.62,roots:4,room:{low:3.4,wide:5.6,top:11.1,rx:3.6,rz:3.5,under:.5,full:1.75,fullLow:2.2,lobes:.09},first:{n:[13,16],from:2.7,to:7.6,off:[64,34],long:.55},leader:8.4,gait:{keep:.72,wave:.08,elbow:.20,every:1.3,lift:.10},grow:{density:9,kill:[.88,.52]},lobe:.62,mass:1.4,flat:.84,cells:['lime-a'],spray:'lime-b',per:20,half:.57,heart:0,fill:[18,.98,-.42,.34],open:{thick:.030,share:.52,most:.30},wave:.20,lean:.025,ridge:.03,taper:.86,bare:{rim:.42,thick:.028,every:1.12,half:[.56,.42],ends:.62,angle:[20,46],lift:.20,hang:0,broad:.82},bark:'bark-lime',
  limbs:{n:[12,15],from:[2.65,2.95],gap:[.15,.75],off:[66,30],lords:2,small:.50,bend:[2,6]},shoots:{shoot:[.35,.90],side:[32,56],turn:[8,24],elbow:[26,42],bent:.12,even:.10,free:.86,keep:1.2,pull:.75,rise:-.04,sag:-.16,right:.40,density:7,kill:[.74,.52],sight:2.4,orders:5,bow:.05},leafy:.022,knuckle:.03,stubs:1,dead:1},
 // A birch: a thin white stem up to the top, light and high, the ends of its twigs hanging.
 birch:{height:10.5,r:.25,flare:.45,roots:4,room:{low:3.6,wide:5.4,top:10.6,rx:2.35,rz:2.25,under:.2,full:1.55,fullLow:2.2,lobes:.13},first:{n:[15,18],from:3.0,to:9.3,off:[50,30],long:.45},leader:9.8,gait:{keep:.70,wave:.10,elbow:.14,every:.9,lift:.05,hang:.42},grow:{density:21,kill:[.58,.35]},lobe:.41,mass:.95,flat:1.05,cells:['birch-a','birch-b'],spray:'birch-b',per:44,half:.36,heart:0,fill:[30,.56,-.20,.06],droop:.95,loose:.46,wave:.34,lean:.05,ridge:.015,taper:.90,limbs:{n:[13,16],from:[2.75,3.25],gap:[.20,.66],off:[54,24],lords:0,small:.30,bend:[1,4]},shoots:{shoot:[.32,.74],side:[26,48],turn:[6,18],elbow:[20,34],bent:.08,even:.06,free:.88,keep:1.7,pull:.50,rise:.16,sag:-.10,right:.70,density:15,kill:[.52,.36],sight:1.7,orders:4,bow:.05,hang:.86,weep:.75,roof:1.4,buds:4,small:[5,12],twigs:96},leafy:.010,tip:.0042,knuckle:.01,stubs:0,dead:1,bare:{rim:.12,thick:.020,stem:2.6,every:.76,half:[.70,.57],ends:.64,angle:[30,70],lift:0,hang:1.10,broad:.62},bark:'bark-birch'},
 // Three birches from one foot: where the map has a thick stem.
 birches:{height:10,r:.21,girth:.56,stems:3,apart:.30,spread:.105,flare:.40,roots:3,room:{low:3.8,wide:5.6,top:10.1,rx:1.75,rz:1.7,under:.2,full:1.6,fullLow:2.2,lobes:.12},first:{n:[9,11],from:3.4,to:8.8,off:[46,28],long:.40},leader:9.2,gait:{keep:.70,wave:.10,elbow:.14,every:.9,lift:.05,hang:.42},grow:{density:18,kill:[.62,.41]},lobe:.43,mass:.95,flat:1.05,cells:['birch-a','birch-b'],spray:'birch-b',per:38,half:.37,heart:0,fill:[18,.55,-.20,.06],droop:.95,loose:.46,wave:.30,lean:.02,ridge:.015,taper:.90,limbs:{n:[8,10],from:[3.1,3.7],gap:[.26,.78],off:[50,24],lords:0,small:.30,bend:[1,4]},shoots:{shoot:[.30,.70],side:[26,48],turn:[6,18],elbow:[20,34],bent:.08,even:.06,free:.88,keep:1.7,pull:.50,rise:.16,sag:-.10,right:.70,density:17,kill:[.50,.36],sight:1.6,orders:4,bow:.05,hang:.86,weep:.75,roof:1.4,buds:3,small:[4,9],twigs:50},leafy:.010,tip:.0042,knuckle:.01,stubs:0,dead:0,bare:{rim:.10,thick:.020,stem:3.0,every:.84,half:[.68,.55],ends:.62,angle:[30,70],lift:0,hang:1.10,broad:.62},bark:'bark-birch'},
 // A beech at the edge of a wood: a smooth grey stem that parts into many steep straight limbs, a full round crown.
 beech:{height:11,r:.42,flare:.70,roots:6,room:{low:3.6,wide:6.3,top:11.1,rx:4.3,rz:4.1,under:.6,full:2.1,fullLow:2.3,lobes:.08},first:{n:[4,5],from:1.95,to:2.75,off:[40,16],long:2.3},leader:2.85,gait:{keep:1.05,wave:.05,elbow:.10,every:1.6,lift:.05},grow:{density:9,kill:[.88,.54],sight:3.2},lobe:.60,mass:1.5,flat:.80,cells:['beech-a'],spray:'beech-b',per:20,half:.58,heart:0,fill:[18,1.05,-.42,.42],open:{thick:.030,share:.48,most:.28},wave:.16,lean:.03,ridge:.012,taper:.84,bare:{rim:.75,thick:.028,every:.98,half:[.58,.44],ends:.64,angle:[18,44],lift:.12,hang:0,broad:.78,dry:22,leaf:.13},bark:'bark-beech',
  limbs:{n:[5,7],from:[2.0,2.5],gap:[.15,.75],off:[42,18],lords:3,small:.35,bend:[6,13]},shoots:{shoot:[.45,1.10],side:[26,46],turn:[8,20],elbow:[22,36],bent:.10,even:.20,free:.86,keep:1.5,pull:.70,rise:.12,sag:-.02,right:.10,most:30,density:6.5,kill:[.86,.60],sight:2.8,orders:5,bow:.05,twigs:124},leafy:.022,knuckle:.02,stubs:1,dead:1},
 // A young tree.
 young:{height:4.4,r:.150,flare:.6,roots:4,room:{low:1.35,wide:2.4,top:4.45,rx:1.25,rz:1.2,under:.1,full:1.8,fullLow:2.2,lobes:.12},first:{n:[7,9],from:1.15,to:3.4,off:[54,28],long:.26},leader:3.7,gait:{keep:.72,wave:.09,elbow:.14,every:.7,lift:.08},grow:{density:46,kill:[.42,.30],step:.13,sight:1.3},lobe:.34,mass:.70,flat:.90,cells:['lime-a'],spray:'lime-b',per:48,half:.33,heart:0,fill:[7,.44,-.40,.25],loose:.30,open:{thick:.014,share:.40,most:.22},spur:.16,wave:.14,lean:.06,ridge:0,taper:.86,bare:{rim:.10,thick:.012,every:.90,half:[.32,.24],ends:.36,angle:[20,46],lift:.22,hang:0,broad:.76},bark:'bark-lime',
  limbs:{n:[8,11],from:[1.05,1.35],gap:[.08,.42],off:[58,30],lords:0,small:.6,bend:[2,6]},shoots:{shoot:[.18,.44],side:[32,56],turn:[8,26],elbow:[24,40],bent:.12,even:.08,free:.84,keep:1.3,pull:.60,rise:.14,sag:-.10,right:.45,density:46,kill:[.36,.26],sight:1.1,orders:4,bow:.04,small:[5,12],twigs:80},leafy:.011,tip:.0045,knuckle:.02},
};export const BROAD=KINDS_OF_BROAD;
Object.assign(KINDS_OF_BROAD,{
 // A cherry in bloom: a short stem that parts low into a few long limbs; they run out and slightly up in shallow waves; a flat umbrella, wider than high, its rim a little lower than its middle.
 cherry:{height:7,r:.27,flare:.60,roots:4,room:{low:2.75,wide:4.3,top:6.9,rx:4.2,rz:4.0,under:.75,full:2.0,fullLow:2.4,lobes:.12},first:{n:[4,5],from:1.10,to:1.75,off:[52,34],long:1.3},leader:1.95,gait:{keep:.86,wave:.15,elbow:.30,every:.95,lift:.03,hang:.10},grow:{density:11,kill:[.80,.44]},lobe:.52,mass:1.25,flat:.76,cells:['bloom-a'],spray:'bloom-b',per:22,half:.42,heart:0,along:[.015,.44,.27],loose:.24,open:{thick:.020,share:.62,most:.42},wave:.20,lean:.05,ridge:.03,taper:.88,bare:{rim:.70,thick:.026,every:.56,half:[.46,.36],ends:.56,angle:[24,56],lift:.26,hang:0,broad:.88,dry:16,leaf:.15},bark:'bark-cherry',
  limbs:{n:[5,6],from:[1.32,1.60],gap:[.12,.62],off:[56,30],lords:2,small:.45,bend:[8,18]},shoots:{shoot:[.30,.90],side:[36,62],turn:[12,34],elbow:[34,58],bent:.20,even:.16,free:.88,keep:1.0,pull:.80,rise:.16,sag:.10,right:.10,density:8,kill:[.72,.52],sight:2.2,orders:5},leafy:.020,knuckle:.06,stubs:2,dead:1},
 // The oaks of the bad wood: crooked, thin of leaf, every limb to be seen.
 sick:{height:6,r:.40,flare:.90,roots:5,room:{low:2.35,wide:3.6,top:6.1,rx:3.0,rz:2.7,under:.5,full:2.0,fullLow:2.4,lobes:.24},first:{n:[4,6],from:1.35,to:2.7,off:[78,40],long:.7},leader:2.9,gait:{keep:.70,wave:.18,elbow:.62,every:.7,lift:.05},grow:{density:9,kill:[.90,.62]},lobe:.52,mass:1.1,flat:.66,cells:['oak-a','oak-b'],spray:'oak-b',per:20,half:.43,heart:0,fill:[4,.62,-.30,.45],loose:.34,open:{thick:.022,share:.66,most:.35},wave:.42,lean:.12,ridge:.10,burl:.35,taper:.70,bare:{rim:.48,thick:.024,every:1.18,half:[.42,.32],ends:.44,angle:[30,66],lift:.14,hang:0,broad:.92},bark:'bark-dead',
  limbs:{n:[5,7],from:[1.30,1.70],gap:[.12,.55],off:[82,36],lords:1,small:.40,bend:[10,26]},shoots:{shoot:[.24,.62],side:[44,74],turn:[16,42],elbow:[46,70],bent:.38,even:.10,free:.80,keep:.80,pull:.75,rise:.14,sag:.10,right:.12,density:7,kill:[.62,.48],sight:1.9,orders:5,twigs:104},leafy:.022,knuckle:.09,stubs:3,dead:3},
});
/** What closes a crown: large bunches in its inside, in one dark tone, that never show an edge. fill: [how many, half the size of one, how much light they see (below zero: none), from which share of the crown's height]. */
function fill(shape,o,room){
 const [n,half,light,from]=o.fill,cells=o.cells.map(c=>CELL[c]),spots=[],near=[];
 for(let tries=0;spots.length<n*14&&tries<n*200;tries++){const a=shape.r()*TAU,y=mix(mix(room.low,room.top,from),mix(room.low,room.top,.90),shape.r()),q=pow(shape.r(),.5)*.70,r=q*room.rim(y,a),p=[room.mid[0]+cos(a)*r,y,room.mid[1]+sin(a)*r];if(room.depth(p)<.72&&y+half*.75<room.top)spots.push(p);}
 for(let k=0;k<n&&spots.length;k++){let best=0,m=-1;for(let i=0;i<spots.length;i++){let d=1e9;for(const q of near)d=min(d,len(q[0]-spots[i][0],(q[1]-spots[i][1])*1.15,q[2]-spots[i][2]));if(!near.length)d=shape.r();if(d>m){m=d;best=i;}}const p=spots.splice(best,1)[0],look=room.look(p),a=shape.r()*TAU;near.push(p);shape.card(p,half*shape.between(.86,1.14),unit([cos(a)*.5,shape.r()<.5?1:-1,sin(a)*.5]),cells[0],look,light,look,.5,look,clamp((p[1]-room.low)/(room.top-room.low)));}
}
/** Blossom sits not only at the ends: it wraps the thinner wood all along. along: [thickness of wood from which on (m), every how many metres, half the size of a bunch]. */
function wrap(shape,o,chains,crown){
 const [thick,every,half]=o.along,cells=o.cells.map(c=>CELL[c]);
 for(const c of chains.slice(1))for(let s=every*(.3+shape.r()*.7);s<c.length-.1;s+=every*(.7+.6*shape.r())){const q=c.at(s);if(q.r>thick||q.r<.0042)continue;const a=shape.r()*TAU,side=unit(add(add(q.n.map(v=>v*cos(a)),q.b,sin(a)),[0,1,0],.25)),p=add(q.p,side,half*.22),look=crown.look(p),sky=openSky(p,side,shape.clumps,-1);shape.card(p,half*shape.between(.75,1.2),q.t,cells[0],unit(add(add(side.map(v=>v*.45),look,.5),sky.way,.3)),sky.seen,side,.62,look,clamp((p[1]-o.room.low)/(o.room.top-o.room.low)));}
}
/** A limb is seen below the crown and in a few wide gaps, as one line that runs from leaves into leaves. A short piece of it between two bunches, or its bare end, reads as a stub: such a window gets one more bunch.
 *  Looked for from twelve sides, from a man's eye. most: how many bunches there are for it. */
function shut(shape,o,chains,crown,most){
 const STEP=.15,VIEWS=12,far=o.height*1.2,cells=o.cells.map(c=>CELL[c]),runs=[],spots=[];
 for(const c of chains.slice(1)){if(c.R[0]<.020)continue;const run=[];for(let s=c.R[0]*2+.1;s<c.length;s+=STEP){const q=c.at(s);if(q.r<.009)break;run.push(spots.length);spots.push(q.p);}if(run.length)runs.push(run);}
 const n=spots.length;if(!n)return;const aims=[],bare=new Uint8Array(n*VIEWS).fill(1);
 for(let i=0;i<n;i++)for(let v=0;v<VIEWS;v++){const a=v/VIEWS*TAU,p=spots[i];aims.push(unit([cos(a)*far-p[0],1.7-p[1],sin(a)*far-p[2]]));}
 const hide=(b,r)=>{for(let i=0;i<n;i++){const p=spots[i],x=b[0]-p[0],y=b[1]-p[1],z=b[2]-p[2],q=x*x+y*y+z*z;for(let v=0;v<VIEWS;v++){const o=i*VIEWS+v;if(!bare[o])continue;const d=aims[o],l=x*d[0]+y*d[1]+z*d[2];if(l>0&&q-l*l<r*r)bare[o]=0;}}};
 for(const c of shape.cards)hide(c.p,c.half*.74);
 const weight=new Float64Array(n),sides=Array.from({length:n},()=>[0,0,0]);
 for(let round=0;round<most;round++){
  weight.fill(0);for(const s of sides)s[0]=s[1]=s[2]=0;let all=0;
  for(const run of runs)for(let v=0;v<VIEWS;v++)for(let a=0;a<run.length;){if(!bare[run[a]*VIEWS+v]){a++;continue;}let b=a;while(b+1<run.length&&bare[run[b+1]*VIEWS+v])b++;if((b-a+1)*STEP<1.25&&a>0)for(let k=a;k<=b;k++){const i=run[k],d=aims[i*VIEWS+v];weight[i]++;all++;for(let q=0;q<3;q++)sides[i][q]+=d[q];}a=b+1;}
  if(all<VIEWS*2)break;
  // where one bunch hides the most
  let best=-1,most1=2.5;for(let i=0;i<n;i++){if(weight[i]<1.5)continue;let sum=0;for(let j=0;j<n;j++){const d=(spots[j][0]-spots[i][0])**2+(spots[j][1]-spots[i][1])**2+(spots[j][2]-spots[i][2])**2;if(d<.2)sum+=weight[j]*(1-d/.3);}if(sum>most1){most1=sum;best=i;}}
  if(best<0)break;
  const look=crown.look(spots[best]),out=unit(add(unit(sides[best]),look,.7)),half=o.half*shape.between(.84,1.04),p=add(spots[best],out,half*.42),sky=openSky(p,out,shape.clumps,-1),a=shape.r()*TAU;
  shape.card(p,half,unit([cos(a)*.7,shape.r()-.6,sin(a)*.7]),cells[floor(shape.r()*cells.length)],unit(add(add(look.map(v=>v*.62),out,.34),sky.way,.26)),sky.seen,out,.74,look,clamp((p[1]-o.room.low)/(o.room.top-o.room.low)));hide(p,half*.74);
 }
}
/** Leaves and blossom sit on thin wood, above it and at its ends; whoever stands under a tree sees its limbs go up through the crown, thinner from node to node, till they are twigs. So the bunches that would stand before
 *  them are not there: looked for from under the tree and from a few steps off, all round. thick: from this radius on a limb is to be seen; share: how much of it at the least; most: what share of all bunches may go for it;
 *  near: how close to a limb (in halves of a bunch) none sits at all. */
function openUp(shape,chains,{thick,share,most=.4,close=.5,eye=1.6,far=[2.6,6.5]}){
 const spots=[],wood=[];for(const c of chains)for(let s=c.level?c.R[0]:1.2;s<c.length;s+=.18){const q=c.at(s);if(q.r<thick)break;spots.push(q.p);wood.push(q.r);}if(!spots.length)return;
 let cards=shape.cards;
 // none on the limb itself
 cards=cards.filter(c=>{if(c.core)return true;for(let i=0;i<spots.length;i++){const p=spots[i],d=len(c.p[0]-p[0],c.p[1]-p[1],c.p[2]-p[2]);if(d<wood[i]+c.half*close)return false;}return true;});
 const VIEWS=16,eyes=[];for(let v=0;v<VIEWS;v++){const a=v/VIEWS*TAU,d=far[v%2];eyes.push([cos(a)*d,eye,sin(a)*d]);}
 const pairs=[],by=cards.map(()=>[]);
 for(let i=0;i<spots.length;i++)for(let v=0;v<VIEWS;v++){const p=spots[i],e=eyes[v],w=[p[0]-e[0],p[1]-e[1],p[2]-e[2]],l=len(...w),d=w.map(x=>x/l),own=[];
  for(let k=0;k<cards.length;k++){const c=cards[k],x=c.p[0]-e[0],y=c.p[1]-e[1],z=c.p[2]-e[2],t=x*d[0]+y*d[1]+z*d[2];if(t<.4||t>l)continue;const q=x*x+y*y+z*z-t*t,r=c.half*.62;if(q<r*r)own.push(k);}
  const n=pairs.length;pairs.push({own,left:own.length,weight:wood[i]});for(const k of own)by[k].push(n);}
 const all=pairs.reduce((s,q)=>s+q.weight,0);let seen=pairs.reduce((s,q)=>s+(q.left?0:q.weight),0);const gone=new Uint8Array(cards.length);
 for(let n=0,limit=cards.length*most;n<limit&&seen<all*share;n++){let best=-1,v=0;for(let k=0;k<cards.length;k++){if(gone[k])continue;let s=0;for(const j of by[k]){const q=pairs[j];if(q.left)s+=q.weight/(q.left*q.left);}if(s>v){v=s;best=k;}}if(best<0)break;gone[best]=1;for(const j of by[best]){const q=pairs[j];if(--q.left===0)seen+=q.weight;}}
 shape.cards=cards.filter((_,k)=>!gone[k]);shape.seen=seen/all;
}
/** The first limbs of a stem: round it by turns of the golden angle, the lower ones flatter. */
const firstLimbs=(shape,f)=>{const n=f.n[0]+floor(shape.r()*(f.n[1]-f.n[0]+1)),a=shape.r()*TAU,even=n<7;return Array.from({length:n},(_,i)=>{const t=n>1?i/(n-1):0;return {at:mix(f.from,f.to,t)+shape.normal()*.06,off:clamp(mix(f.off[0],f.off[1],t)+shape.normal()*5,8,84)*RAD,turn:a+(even?i/n*TAU*(n>4?2:1)+(n>4&&i*2>=n?PI/n:0):i*2.399963)+shape.normal()*.22,long:f.long*shape.between(.8,1.25)};});};
export function growBroad(spec,seed,change={}){
 const o={...spec,...change,room:{...spec.room,...change.room},first:{...spec.first,...change.first},gait:{...spec.gait,...change.gait},...(spec.shoots?{shoots:{...spec.shoots,...change.shoots}}:{}),grow:{...spec.grow,...change.grow}},shape=new Shape(seed),stems=o.stems??1,turn=shape.r()*TAU,grown=[],rooms=[];let middle=[0,0,0];
 // One stem, or a few from one foot that lean away from each other. First the skeleton, then the leaves on its twigs, at last its skin (the light on it depends on the leaves).
 for(let k=0;k<stems;k++){
  const own=bendLine(shape,{lean:o.lean*shape.between(.3,1.7),wave:o.wave,top:o.leader}),a=turn+k/stems*TAU,out=stems>1?o.apart*shape.between(.85,1.2):0,off=stems>1?o.spread*shape.between(.7,1.3):0,line=y=>{const p=own(y);return [p[0]+cos(a)*(out+off*y),p[1],p[2]+sin(a)*(out+off*y)];},head=line(o.leader),low=k?shape.between(.86,1):1;
  if(o.shoots){
   const room=envelopeOf(shape,{...o.room,mid:[head[0],head[2]]}),bones=weigh(growShoots(shape,{line,envelope:room,first:firstOf(shape,o.limbs),stem:o.r*(o.taper??.80),...o.shoots}),{r:o.r*(o.taper??.80),tip:o.tip});
   // leaves sit where the wood is thin
   const ends=[];for(const i of bones.lives)if(i>=bones.stem&&!bones.bare[i]&&(bones.R[i]<o.leafy||!bones.next[i].length))ends.push(i);
   const lobes=lobesOf(shape,{P:bones.P,ends,way:bones.way},room,{lobe:o.lobe,mass:o.mass,flat:o.flat});for(const c of lobes)c.crown=room;shape.clumps.push(...lobes);grown.push(bones);rooms.push(room);middle=add(middle,room.middle,1/stems);continue;
  }
  const room=envelopeOf(shape,{...o.room,top:o.room.top*low,mid:[head[0],head[2]]}),bones=growBones(shape,{line,envelope:room,first:firstLimbs(shape,o.first).map(f=>({...f,at:f.at*low})),leader:o.leader*low,...o.gait,...o.grow}),lobes=lobesOf(shape,bones,room,{lobe:o.lobe,mass:o.mass,flat:o.flat});
  for(const c of lobes)c.crown=room;shape.clumps.push(...lobes);grown.push(bones);rooms.push(room);middle=add(middle,room.middle,1/stems);
 }
 const whole={look:p=>{let best=null,least=1e9;for(const c of shape.clumps){const d=(c.p[0]-p[0])**2+(c.p[1]-p[1])**2+(c.p[2]-p[2])**2;if(d<least){least=d;best=c;}}return best.crown.look(p);}};
 const cells=o.cells.map(c=>CELL[c]);foliage(shape,{cells,spray:CELL[o.spray],per:o.per,half:o.half,mid:middle,droop:o.droop??0,heart:o.heart??.60,loose:o.loose??.24,crown:whole});
 if(o.fill&&!o.shoots)for(const room of rooms)fill(shape,o,room);
 const wood=grown.map(bones=>o.shoots?limbsOf(bones,{r:o.r,taper:o.taper??.80,knuckle:o.knuckle,stubs:o.stubs,dead:o.dead}):chainsOf(bones,{r:o.r,taper:o.taper??.80,spur:o.spur}));shape.bones=grown;
 if(o.along)for(const chains of wood)wrap(shape,o,chains,whole);
 if(o.open)for(const chains of wood)openUp(shape,chains,o.open);
 if(o.fill&&o.shoots)for(const room of rooms)fill(shape,o,room);
 // no bunch hangs deeper than the crown's own foot: the whole crown would be raised for it over a road (trees-place.js), and the stem drawn out
 if(o.shoots)shape.cards=shape.cards.filter(c=>c.p[1]-c.half*.75>=o.room.low-.28);
 if(o.shut)for(const chains of wood)shut(shape,o,chains,whole,o.shut);
 for(const chains of wood)timber(shape,o,chains);
 const winter=o.bare&&(size=>{for(const chains of wood)bareTwigs(shape,{...o.bare,room:o.room,low:min(o.room.low-.25,size.low)},chains,whole,{twigs:CELL.twigs,dry:CELL[o.spray]},size);return shape.twigs;});
 return finish(shape,{holds:true,winter,height:o.height,trunk:o.girth??o.r,crown:{mid:middle,rx:o.room.rx,ry:(o.room.top-o.room.low)*.5}});
}
/** Firs (after a free-standing Norway spruce): one straight stem to the very tip and round it tiers of boughs, close together above, an arm's length apart below. A bough leaves the stem level or sinking and lifts its end; seen from
 *  above it is a fan, and that is what the light falls on; under it hang its twigs in short dark fringes that close the gap to the next tier. So a fir is light and dark by turns, tier upon tier, with a ragged outline of lifted tips,
 *  and one sees neither its stem nor through it. */
export const FIR=Object.freeze({height:12,r:.27,foot:1.62,wide:2.75,tiers:20,boughs:[6,7],sink:.30,bark:'bark-fir'});
export function growFir(seed,change={}){
 const o={...FIR,...change},shape=new Shape(seed),R=shape.r,line=bendLine(shape,{lean:.006*shape.between(0,2),wave:.07,top:o.height}),lack=R()*TAU,full=shape.between(.94,1.06);
 // how far the boughs reach at a height: widest a little over the lowest, then an even cone; a side with less light has shorter ones
 const reach=t=>o.wide*full*(t<.08?mix(.84,1,t/.08):.05+.95*pow(1-(t-.08)/.94,.96)),top=o.height-.45,way=(a,e)=>[cos(a)*cos(e),sin(e),sin(a)*cos(e)],over=(d,a)=>{const u=unit(cross(cross([-sin(a),0,cos(a)],d),d));return u[1]<0?u.map(v=>-v):u;},limbs=[];
 let turn=R()*TAU;for(let q=0;q<o.tiers;q++){
  const t=1-pow(1-(q+.30)/o.tiers,1.26),n=q>o.tiers-3?4:q>o.tiers-6?5:o.boughs[0]+floor(R()*(o.boughs[1]-o.boughs[0]+1)),gap=(o.height-o.foot)*(pow(1-(q+.30)/o.tiers,1.26)-pow(max(0,1-(q+1.30)/o.tiers),1.26));turn+=PI/n+shape.normal()*.10;
  for(let k=0;k<n;k++){
   const a=turn+k/n*TAU+shape.normal()*.11,y=mix(o.foot,top,t)+shape.normal()*.07*gap,c=line(y),L=max(.22,reach(t)*(1-.14*max(0,cos(a-lack)))*shape.between(.86,1.12)*(R()<.07?.70:1)),up=smooth(.50,1,t);
   // its line: level or sinking at the stem, then lifting; high up it rises from the start
   const e0=mix(-o.sink*mix(1,.6,t),.62,up)+shape.normal()*.05,lift=mix(.58,.36,t)*shape.between(.8,1.2),angle=s=>e0+lift*pow(s,1.7)*1.7,bent=s=>{const m=8;let p=[c[0],y,c[2]];for(let i=0;i<m;i++)p=add(p,way(a,angle((i+.5)/m*s)),L*s/m);return p;},big=unit([cos(a),.25,sin(a)]),side=[-sin(a),0,cos(a)],free=mix(.66,1,pow(t,.6));
   // the fan: what one sees of the bough from outside and above, light towards its end
   {const from=bent(.06),to=bent(.94),d=unit(add(to,from,-1)),h=len(...add(to,from,-1))*.565;shape.card(from.map((v,i)=>mix(v,to[i],.53)),h,d,CELL['fir-b'],unit([cos(a)*.52,.86,sin(a)*.52]),free,over(d,a),-.30,big,clamp(t+.05));}
   // its end, which lifts, a little apart from the rest
   if(L>.45){const e=angle(.95)+.10,d=way(a+shape.normal()*.12,e),h=.085+.085*L;shape.card(add(bent(.86),d,h*.80),h,d,CELL['fir-b'],unit([cos(a)*.50,.88,sin(a)*.50]),1,over(d,a),-.40,big,clamp(t+.08));}
   // the fringes: twigs that hang from it along its whole length, down to the next tier, in the shade of the fan; short towards the end, so that the lifted tip stands free
   const m=L>1.0?2:L>.42?1:0;for(let j=0;j<m;j++){const s=m>1?(j?.30:.63):.46,h=clamp(.155*L+.06,.12,.47)*(j?1.05:.92)*shape.between(.9,1.1),sg=(k+j)%2?1:-1,d=unit([cos(a)*.10+side[0]*sg*.10,-1,sin(a)*.10+side[2]*sg*.10]),p=add(add(bent(s),side,sg*L*.045),d,h*.70);
    shape.card(p,h,d,CELL['fir-c'],unit([cos(a)*.90,.16,sin(a)*.90]),free*mix(.30,.54,s),[side[0]*sg,0,side[2]*sg],-1.52,big,clamp(t-.12));}
   if(L>.9&&t<.72)limbs.push({L,bent,r:.011+.0095*L});
   // close to the stem, all round it: short twigs in the dark, so that it is not seen between the tiers
   if(k%2===0&&t<.93){const r=.07+.045*L+o.r*(1-t)*.6,h=gap*.92+.09,q2=a+PI/n;shape.card([c[0]+cos(q2)*r,y-gap*.10,c[2]+sin(q2)*r],h,unit([cos(q2)*.12,-1,sin(q2)*.12]),CELL['fir-c'],unit([cos(q2),.05,sin(q2)]),.14,[cos(q2),0,sin(q2)],-1.55,big,clamp(t-.2));}
  }
 }
 // the top: one straight shoot with a few short ones round it
 {const c=line(o.height-.30);shape.card([c[0],o.height-.22,c[2]],.26,[0,1,0],CELL['fir-b'],unit([cos(lack),.6,sin(lack)]),1,[cos(lack+.8),0,sin(lack+.8)],-.8,[0,1,0],1);shape.card([c[0],o.height-.38,c[2]],.24,[0,1,0],CELL['fir-b'],unit([-cos(lack),.6,-sin(lack)]),.95,[cos(lack+2.3),0,sin(lack+2.3)],-.8,[0,1,0],1);}
 for(let q=0;q<6;q++){const t=(q+.5)/6,y=mix(o.foot,o.height-.5,t),c=line(y);shape.clumps.push({p:[c[0],y-reach(t)*.16,c[2]],rx:reach(t)*.92,ry:(o.height-o.foot)/6*.62+reach(t)*.12,rz:reach(t)*.92});}
 // the stem: thick and seen below its first boughs, slim and in the dark above them
 const chain=stemOf(line,o.height*.96,o.r),lit=(p,n)=>clamp(mix(1,.20,smooth(o.foot-.5,o.foot+.7,p[1]))*mix(.72,1,.5+.5*n[1])*mix(.52,1,smooth(-.05,.50,p[1])));for(let k=0;k<=chain.n;k++)chain.R[k]*=mix(1,.52,smooth(o.foot+.2,o.foot+2.4,chain.P[k][1]));chain.box();
 skinStem(shape,chain,{r:o.r,ridge:.03,roots:rootsOf(shape,{count:4,strength:.85}),shadeAt:lit});
 // (from some way off nobody sees the stem within its boughs: that part goes with the twigs)
 for(const p of shape.wood[0])if(p.tag.stem&&p[1]>o.foot+.75)p.tag={...p.tag,part:1,rank:2};
 limbs.sort((x,y)=>y.L-x.L).slice(0,46).forEach((b,i)=>{const P=[],T=[];for(let k=0;k<=8;k++){P.push(b.bent(k/8*.94));T.push(mix(b.r,.004,pow(k/8,.8)));}const c=new Chain(P,T,{level:1,parent:0});c.piece=i+1;skinTwig(shape,c,{shadeAt:()=>.36,order:i+1,rows:1});});
 // Below the crown there are only what light has left there: a few dead twigs, thin, grey and drooping, without a needle.
 const dead=8+floor(R()*4);for(let i=0;i<dead;i++){const y=mix(1.02,o.foot+.25,(i+R()*.8)/dead),c=line(y),P=[[c[0],y,c[2]]],n=2+floor(R()*2),r=shape.between(.010,.017),T=[r],knots=[];let a=i*2.4+shape.normal()*.5,e=shape.between(-.35,.10);
  for(let k=0;k<n;k++){const l=shape.between(.18,.44)*(k?1:1.3)+(k?0:o.r*.75),q=P[P.length-1];P.push([q[0]+cos(a)*cos(e)*l,max(.93,q[1]+sin(e)*l),q[2]+sin(a)*cos(e)*l]);T.push(k===n-1?.003:r*pow(.7,k+1));a+=shape.normal()*.55;e-=shape.between(.05,.35);if(k<n-1)knots.push(P.length-1);}
  const t=new Chain(P,T,{level:1,parent:0,from:y+.40});t.piece=100+i;t.knots=knots.map(k=>({s:t.S[k],after:t.S[k]+.03,step:.3,turn:.4}));t.bare=true;skinTwig(shape,t,{shadeAt:()=>.66,order:50+i,rows:2});}
 return finish(shape,{height:o.height,trunk:o.r,crown:{mid:[0,o.height*.45,0],rx:o.wide,ry:o.height*.5}});
}
/** Bushes: cushions on the ground, shoots that stand up out of them. */
export const BUSH=Object.freeze({height:1.3,wide:.92,masses:[3,5],size:.60,per:88,half:.215,cells:['bush-a'],spray:'bush-b',bark:'bark-dead'});
export function growBush(seed,change={}){
 const o={...BUSH,...change},shape=new Shape(seed),R=shape.r,n=o.masses[0]+floor(R()*(o.masses[1]-o.masses[0]+1)),turn=R()*TAU,out=[];
 for(let i=0;i<n;i++){const s=o.size*(i?shape.between(.62,.95):1.12),a=turn+i/max(1,n-1)*TAU+shape.normal()*.3,w=i?o.wide*shape.between(.42,.66):0,y=s*(i?.52:.62);out.push({p:[cos(a)*w,y,sin(a)*w],rx:s,ry:s*(i?.80:.92),rz:s*shape.between(.9,1.1)});}
 for(const c of [...out]){const m=2+floor(R()*2);for(let j=0;j<m;j++){const a=R()*TAU,e=shape.between(.1,1.1),s=c.rx*shape.between(.42,.60);out.push({p:[c.p[0]+cos(a)*cos(e)*c.rx*.66,c.p[1]+sin(e)*c.ry*.72,c.p[2]+sin(a)*cos(e)*c.rz*.66],rx:s,ry:s*.9,rz:s,of:c,dense:1.1,leaf:.92});}}
 shape.clumps=out;const mid=[0,o.height*.28,0];
 foliage(shape,{cells:o.cells.map(c=>CELL[c]),spray:CELL[o.spray],per:o.per,half:o.half,mid,heart:.66,under:.05,loose:o.loose??.30});
 // what would grow into the ground is left out
 shape.cards=shape.cards.filter(c=>c.p[1]>.05);
 for(let q=0;q<4;q++){const c=out[floor(R()*n)],a=R()*TAU,to=[c.p[0]*1.15,c.p[1]+c.ry*.5,c.p[2]*1.15];shape.bough(bezier([cos(a)*.06,-.08,sin(a)*.06],[to[0]*.3,to[1]*.4,to[2]*.3],[to[0]*.8,to[1]*.8,to[2]*.8],to),t=>mix(.022,.007,t),{sides:1,pieces:1,shade:()=>.5,bark:1});}
 return finish(shape,{winter:size=>bareBush(shape,{shoots:[17,22],half:[.38,.58],wide:o.wide},{twigs:CELL.twigs},size),height:o.height,trunk:.02,crown:{mid,rx:o.wide,ry:o.height*.5}});
}
/** A fern: fronds that rise from one foot and bow over. */
export function growFern(seed,change={}){
 const o={height:.62,fronds:[10,14],long:.74,...change},shape=new Shape(seed),R=shape.r,n=o.fronds[0]+floor(R()*(o.fronds[1]-o.fronds[0]+1));
 for(let i=0;i<n;i++){
  const a=(i+shape.normal()*.3)/n*TAU*1.62,L=o.long*shape.between(.70,1.10),e0=shape.between(.75,1.15),e1=e0-shape.between(.95,1.35),out=[cos(a),0,sin(a)],cell=CELL[R()<.5?'fern-a':'fern-b'],d0=[out[0]*cos(e0),sin(e0),out[2]*cos(e0)],d1=[out[0]*cos(e1),sin(e1),out[2]*cos(e1)];
  // the frond is painted bowed in itself, one bunch is enough: it stands on the chord from its foot to its tip
  const mid=[out[0]*.02+d0[0]*L*.34+d1[0]*L*.16,.01+d0[1]*L*.34+d1[1]*L*.16,out[2]*.02+d0[2]*L*.34+d1[2]*L*.16],dir=unit([d0[0]*.60+d1[0]*.40,d0[1]*.60+d1[1]*.40,d0[2]*.60+d1[2]*.40]),across=[-out[2],0,out[0]],up=unit(cross(across,dir));
  shape.card(mid,L*.50,dir,cell,unit([out[0]*.5,.9,out[2]*.5]),shape.between(.75,1),up[1]<0?up.map(v=>-v):up,-.30,unit([out[0],.8,out[2]]),.8);
 }
 return finish(shape,{height:o.height,trunk:0});
}
/** A tree without leaves: a leaning stem, a few limbs full of elbows, broken long ago. */
const DEAD=Object.freeze({height:6,r:.34,flare:1.0,roots:6,lean:.10,wave:.40,ridge:.10,burl:.30,taper:.70,knuckle:.10,stubs:4,dead:1,most:300,
 room:{low:2.0,wide:3.6,top:6.1,rx:2.4,rz:2.1,under:.3,lobes:.22},limbs:{n:[4,6],from:[1.55,2.0],gap:[.16,.70],off:[78,36],lords:1,small:.35,bend:[10,24]},
 shoots:{shoot:[.26,.66],side:[42,72],turn:[14,40],elbow:[44,68],bent:.40,even:.08,free:.66,keep:.85,pull:.60,rise:.16,sag:.08,right:.14,density:6,kill:[.80,.62],sight:1.9,orders:4,twigs:44,buds:3}});
export function growDead(seed,change={}){
 const o={...DEAD,...change},shape=new Shape(seed),line=bendLine(shape,{lean:o.lean*shape.between(.4,1.5),wave:o.wave,top:3.9}),head=line(3.4),room=envelopeOf(shape,{...o.room,mid:[head[0],head[2]]}),
  bones=broken(weigh(growShoots(shape,{line,envelope:room,first:firstOf(shape,o.limbs),stem:o.r*o.taper,...o.shoots}),{r:o.r*o.taper,tip:.010}),shape,[.013,.030]);
 timber(shape,o,limbsOf(bones,{r:o.r,taper:o.taper,knuckle:o.knuckle,stubs:o.stubs,dead:o.dead}));return finish(shape,{height:o.height,trunk:o.r});
}
/** A trunk that fell long ago: it lies along x and has sunk into the ground by a third, thick where its roots were, a little bent, both ends broken and hollow; a few stumps of limbs stand off it. u beyond 50 means the cut of the wood (rings).
 *  It goes on under the ground as round as above, so that it does not hover where the ground falls away. */
export function growLog(seed,change={}){
 const o={long:4.5,r:.37,...change},shape=new Shape(seed),R=shape.r,p1=R()*TAU,p2=R()*TAU,half=o.long/2,bend=shape.between(.05,.12)*(R()<.5?-1:1),rise=shape.between(-.02,.05);
 const P=[],T=[];for(let k=0;k<=12;k++){const t=k/12,x=t*2-1;P.push([x*half,o.r*.34+rise*x+.02*sin(t*7+p1),bend*(1-x*x*1.4)+.02*sin(t*5+p2)]);T.push(o.r*(mix(1.10,.80,t)+.16*exp(-t*9)+.025*sin(t*11+p1)));}
 const log=new Chain(P,T,{level:0});log.piece=0;log.blend=.04;
 const round=(a,s)=>1+.045*sin(a*3+p1+s*1.1)+.03*sin(a*7+p2-s*1.7),ragged=(a,e)=>.045+.04*sin(a*4+p2+e)+.032*sin(a*9+p1*e),body=(a,s)=>{const c=log.at(s);return add(c.p,[0,1,2].map(q=>c.n[q]*cos(a)+c.b[q]*sin(a)),c.r*round(a,s));};
 // the light: open above, dark where it lies on the ground
 const dim=p=>mix(.34,1,smooth(-.10,o.r*1.1,p[1])),L=log.length,at=(s,t)=>{const a=s*TAU,e=t<.5?-1:1,k=smooth(0,.09,min(t,1-t)),p=body(a,L*t);p[0]-=e*(1-k)*ragged(a,e);return {p,shade:dim(p),r:.3};};
 const V=L/BARK_HIGH;for(let j=0;j<5;j++)for(let i=0;i<4;i++)shape.patch(at,{s0:i/4,s1:(i+1)/4,t0:j/5,t1:(j+1)/5,u0:i,u1:i+1,v0:j/5*V,v1:(j+1)/5*V});
 for(const t of [0,1]){const e=t?1:-1,face=(s,k)=>{const a=s*TAU*e,q=1-k,c=log.at(L*t),p=between(at((a/TAU%1+1)%1,t).p,add(c.p,[-e*.16*k,0,0]),k);return {p,shade:mix(.9,.34,k)*dim(p),n:unit([e,.15*sin(a)*q,.15*cos(a)*q]),r:.3};};
  for(let i=0;i<2;i++){shape.patch(face,{s0:i/2,s1:(i+1)/2});const f=shape.wood[0][shape.wood[0].length-1];for(let q=0,o2=0;q<PATCH_POINTS;q++,o2+=POINT){const a=(i+(q%(ACROSS+1))/ACROSS)/2*TAU*e,k=floor(q/(ACROSS+1))/ALONG;f[o2+6]=f[o2+8]=100+.5+cos(a)*(1-k)*.49;f[o2+7]=f[o2+9]=.5+sin(a)*(1-k)*.49;}}}
 // stumps of its limbs, one of them with a dead branch still on it
 const n=2+floor(R()*2);log.fine=1;log.round=1;for(let k=0;k<n;k++){
  const s=mix(.8,L-.7,(k+shape.between(.2,.8))/n),q=log.at(s),up=shape.between(-.9,.9),out=unit([.55*(R()<.5?-1:1),cos(up),sin(up)]),r=q.r*shape.between(.20,.34),l=q.r+r*shape.between(1.5,3.2)+(k?0:.35),P2=[q.p,add(q.p,out,l-.03),add(q.p,out,l-.007),add(q.p,out,l)],c=new Chain(P2,[r,r*.86,r*.62,r*.10],{level:1,parent:0});
  c.piece=k+1;c.from=s;c.knots=[{s:c.S[1],after:c.S[2],step:.3,turn:.5}];collarOf(c,log);skinLimb(shape,c,[log,c],{bodies:[log,c],shadeAt:p=>dim(p),sides:2,order:k+1});
 }
 return finish(shape,{height:1.15,trunk:o.r});
}
const MAKERS={fir:growFir,bush:growBush,fern:growFern,dead:growDead,log:growLog},WEAR={bramble:'bush',birches:'birch'},BARK_OF={fir:'bark-fir',bush:'bark-dead',fern:'bark-dead',dead:'bark-dead',log:'bark-dead'};
export function grow(kind,seed,change={}){
 const make=MAKERS[kind],shape=make?make(seed,change):growBroad(BROAD[kind],seed,change);shape.dress=change.dress??WEAR[kind]??(kind==='dead'||kind==='log'?'sick':kind);shape.bark=change.bark??BARK_OF[kind]??BROAD[kind].bark;return shape;
}
