// What is left of a crown in winter (used only when baking: trees-grow.js). A broad-leaved tree stands bare: its limbs are the same, but its finest shoots, hundreds of them and none thicker than a pencil, are no wood of their own;
// each is a painted spray (cell 'twigs') that grows out of the limb it stands on, so that nothing hangs in the air: at every end one that goes on where the wood stops, along the thin wood one after the other, by turns to either side.
// They are a second list beside the leaves (trees-library.js w0, wn); trees-draw.js draws the one or the other. Unlike a bunch of leaves such a card has its place at its ROOT, and its eleventh number says how broad it is.
// An oak and a beech keep some dry leaves on their lower twigs until spring: small bunches in the same list, in the tones of the litter (trees-palette.js). A cherry wears this list in autumn already, with its last leaves (howBare in trees-draw.js).
import {TAU,add,clamp,cross,dot,len,mix,smooth,unit} from './trees-math.js';
const {cos,sin,min,max,PI,sqrt}=Math,RAD=PI/180;
/** thick: from this radius on wood bears shoots (m), stem: on the stem itself from so many times that; every: metres from one to the next; half: half the length of one, near the stem and near the end; ends: that of the one at the end; rim: how often another stands beside that one, to either side; angle: how far they stand off (degrees); lift: how much they turn up; hang: how much they
 *  hang; broad: how wide a spray is for its length; dry: how many bunches of dry leaves. */
export function bareTwigs(shape,o,chains,crown,cells,{top,reach,drawn}){
 const R=shape.r,out=shape.twigs??=[],room=o.room,put=(p,d,h,broad,cell,own={})=>{
  // no spray reaches out of the picture the tree is drawn in from afar (trees-far.js), nor hangs lower than its leaves did
  for(let k=0;k<6;k++){const e=add(p,d,h*2);if(e[1]<top-.03&&sqrt(e[0]*e[0]+e[2]*e[2])<reach-.05&&e[1]>o.low)break;h*=.82;}if(h<.12)return;
  // its plane: a shoot spreads its twigs to both sides, more level than upright, no two alike
  const side=unit(cross(Math.abs(d[1])>.93?[1,0,0]:[0,1,0],d)),up=cross(d,side),a=(R()-.5)*2.2,look=[0,1,2].map(i=>up[i]*cos(a)+side[i]*sin(a)),of=crown.look(add(p,d,h)),deep=crown.depth?.(p)??.5;
  out.push({p,half:h,grow:d,cell,num:R(),sky:unit(add(of,d,.5)),vis:clamp(.62+.38*smooth(.1,.8,deep)),look:look[1]<0?look.map(v=>-v):look,turn:broad,big:of,high:clamp((p[1]-room.low)/(room.top-room.low)),...own});
 };
 for(const c of chains){
  // (nor on a limb there was no room for: trees-grow.js trim)
  if(c.stub||c.bare||c.length<.12||c.level&&!drawn.has(c.piece))continue;let from=0;const thick=c.level?o.thick:o.thick*(o.stem??1);while(from<c.length&&c.at(from).r>thick)from+=.04;if(!c.level)from=max(from,1.2);
  // at its end: one that goes on, two shorter ones beside it, so that the rim of the crown is a fringe and no row of feathers
  const e=c.at(c.length);if(e.r<=o.thick){const on=unit(add(add(e.t,[0,1,0],o.lift*.45),[0,-1,0],o.hang*.7)),a=R()*TAU;put(add(e.p,e.t,-.015),on,o.ends*shape.between(.82,1.12),o.broad*shape.between(.85,1.1),cells.twigs);
   for(let k=0;k<2;k++){if(R()>o.rim)continue;const b=a+k*PI+shape.normal()*.5,q=c.at(c.length-shape.between(.05,.22)),side=[0,1,2].map(i=>q.n[i]*cos(b)+q.b[i]*sin(b)),w=shape.between(.42,.72);put(q.p,unit(add(on.map(v=>v*cos(w)),side,sin(w))),o.ends*shape.between(.52,.84),o.broad*shape.between(.85,1.1),cells.twigs);}}
  let turn=R()*TAU,s=from+o.every*R();
  while(s<c.length-.10){
   const q=c.at(s),k=(s-from)/max(.3,c.length-from);turn+=PI+shape.normal()*.55;let side=[0,1,2].map(i=>q.n[i]*cos(turn)+q.b[i]*sin(turn));
   // one that would grow straight down turns aside
   if(side[1]<-.35&&!o.hang)side=unit([side[0],-.35+(side[1]+.35)*.3,side[2]]);
   const a=shape.between(...o.angle)*RAD,d=unit(add(add(add(q.t.map(v=>v*cos(a)),side,sin(a)),[0,1,0],o.lift),[0,-1,0],o.hang));
   put(add(q.p,side,q.r*.6),d,mix(o.half[0],o.half[1],k)*shape.between(.75,1.22),o.broad*shape.between(.82,1.12),cells.twigs);
   s+=o.every*shape.between(.65,1.35)*mix(1.15,.85,k);
  }
 }
 // dry leaves: inside and below, where the last ones hold on longest
 if(o.dry){const low=out.filter(c=>c.high<.62);for(let i=0;i<o.dry&&low.length;i++){const c=low.splice(Math.floor(R()*low.length),1)[0],n=1+Math.floor(R()*3);
  // (two or three small sprays on one twig, each hanging a little)
  for(let j=0;j<n;j++){const p=add(c.p,c.grow,c.half*(.45+(j+R())/n*1.15)),h=o.leaf*shape.between(.7,1.25),a=R()*TAU,d=unit(add([c.grow[0]+cos(a)*.7,c.grow[1]+.1,c.grow[2]+sin(a)*.7],[0,-1,0],shape.between(.4,1.0)));
   out.push({p:add(p,d,h*.7),half:h,grow:d,cell:cells.dry,num:R(),sky:c.sky,vis:c.vis,look:c.look,turn:.24,big:c.big,high:c.high,dry:true});}}}
 return out;
}
/** The bare shoots of a bush: they rise from one foot and fan out. */
export function bareBush(shape,{shoots,half,wide},cells,{top,reach}){
 const R=shape.r,out=shape.twigs??=[],n=shoots[0]+Math.floor(R()*(shoots[1]-shoots[0]+1)),turn=R()*TAU;
 for(let i=0;i<n;i++){
  const far=sqrt((i+.5)/n),a=turn+i*2.399963,r=wide*.30*far*shape.between(.7,1.2),e=mix(1.48,.80,far)+shape.normal()*.15,d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],p=[cos(a)*r,-.03,sin(a)*r];let h=mix(half[1],half[0],far)*shape.between(.8,1.15);
  for(let k=0;k<8;k++){const q=add(p,d,h*2);if(q[1]<top-.02&&len(q[0],0,q[2])<reach-.03)break;h*=.88;}
  const side=[-sin(a),0,cos(a)],b=shape.normal()*.8,up=cross(d,side),look=[0,1,2].map(k=>up[k]*cos(b)+side[k]*sin(b));
  out.push({p,half:h,grow:d,cell:cells.twigs,num:R(),sky:unit([d[0],d[1]*.6,d[2]]),vis:.85,look:look[1]<0?look.map(v=>-v):look,turn:shape.between(.75,1.05),big:unit([d[0],.4,d[2]]),high:.5});
 }
 return out;
}
