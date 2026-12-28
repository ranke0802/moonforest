// The thin band round the button that swings (0.4, user 2026-12-28: "ui는 a안으로 가자"): which way the sword is held, and
// which way to hold it against the blow that comes. It replaced a ring of 258 px on an S23 that lay over the guard, the
// jump, the potion and the dodge.
//
// Everything is measured in radii of the button's own disc, so the band follows the button through the HUD editor, the
// window's scale and a turned phone. The lit pieces are the wide ones; where another button stands closer than that, the
// piece on that side is only as wide as the room there is. Pure: no scene, no DOM. Worked out when the band is laid
// (a new window, a moved button), never per frame.
export const RING_BOX=200;                         // viewBox of the ring, its middle at 100,100
// t0..t1: the quiet band; on: the guard held now; far: the guard to take; hub: the straight blow, met in the middle;
// mark: the foe out of the picture; head: the arrow head inside the rim (base, tip, half width); gap: between two pieces.
export const BANDS=Object.freeze({
 touch:Object.freeze({unit:40.82,t0:1.0625,t1:1.125,on:1.3,far:1.571,hub:1.23,mark:Object.freeze([1.48,1.59,.15]),head:Object.freeze([.73,.89,.125]),gap:.107,line:.95,knob:0}),
 // With the mouse the button is small and far from the eye: the band is wider for its size.
 pc:Object.freeze({unit:27.02,t0:1.19,t1:1.34,on:1.7,far:2.04,hub:1.57,mark:Object.freeze([2.02,2.3,.34]),head:Object.freeze([.47,.81,.235]),gap:.21,line:1.7,knob:.64}),
});
// How much of a button's own box its painted disc takes (hud-v1-art, .jump-face and the sword's guard are drawn to the edge).
export const SPRITE_DISC=.784;
export const BAND_GUARDS=Object.freeze({vom_tag:0,ochs_right:45,zwerch_right:90,pflug_right:135,alber:180,pflug_left:225,zwerch_left:270,ochs_left:315});
const RAD=Math.PI/180,C=RING_BOX/2;
const at=(r,deg)=>`${(C+Math.sin(deg*RAD)*r).toFixed(2)} ${(C-Math.cos(deg*RAD)*r).toFixed(2)}`;
// One piece of the band; gap in units, the same width at every radius.
export function bandPiece(inner,outer,middle,half,gap){
 const o=Math.asin(gap/2/outer)/RAD,i=Math.asin(gap/2/inner)/RAD,a=middle-half,b=middle+half,O=outer.toFixed(2),I=inner.toFixed(2);
 return `M ${at(outer,a+o)} A ${O} ${O} 0 0 1 ${at(outer,b-o)} L ${at(inner,b-i)} A ${I} ${I} 0 0 0 ${at(inner,a+i)} Z`;
}
const circle=r=>`M ${C} ${(C-r).toFixed(2)} a ${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 -.01 0 Z`;
export const bandHoop=(inner,outer)=>circle(outer)+' '+circle(inner);

// How far a ray from the middle of the button goes in direction `deg` before it meets something. things: {x,y,r} for a round
// button, {l,t,rt,b} for a box, both from the middle of the button.
export function roomAlong(deg,things,margin=0){
 const ux=Math.sin(deg*RAD),uy=-Math.cos(deg*RAD);let room=Infinity;
 for(const q of things){
  if(q.r>0){const along=q.x*ux+q.y*uy,off=q.x*uy-q.y*ux,R=q.r+margin,h=R*R-off*off;if(h>0&&along>0)room=Math.min(room,Math.max(0,along-Math.sqrt(h)));continue;}
  const l=q.l-margin,r=q.rt+margin,t=q.t-margin,b=q.b+margin;let near=0,far=Infinity;
  for(const [d,lo,hi] of [[ux,l,r],[uy,t,b]]){if(Math.abs(d)<1e-6){if(lo>0||hi<0)far=-1;continue;}const p=lo/d,n=hi/d;near=Math.max(near,Math.min(p,n));far=Math.min(far,Math.max(p,n));}
  if(far>near)room=Math.min(room,near);
 }
 return room;
}
// The whole band for one button. disc: its radius in px; things: what stands round it, in px (roomAlong); margin: px kept
// free. shield: the four wide pieces of sword and shield.
export function layBand(kind,disc,things=[],margin=3,shield=false){
 const g=BANDS[kind],u=g.unit,edge=margin+g.line*disc/u,room=(from,to)=>{let r=Infinity;for(let a=from;a<=to+.01;a+=2.5)r=Math.min(r,roomAlong(a,things,edge));return r/disc;};
 // Never thinner than the quiet band itself: a button laid on top of the other one is the player's own choice.
 const fit=(want,space)=>Math.max(g.t1,Math.min(want,space)),half=shield?45:22.5,all=room(0,357.5),hub=fit(g.hub,all),pieces={};
 for(const id in BAND_GUARDS){
  const a=BAND_GUARDS[id];if(shield&&a%90)continue;
  const space=room(a-half,a+half),far=fit(g.far,space),piece=(i,o)=>bandPiece(i*u,o*u,a,half,g.gap*u);
  pieces[id]={quiet:piece(g.t0,g.t1),held:piece(g.t0,fit(g.on,space)),take:piece(g.t0,far),
   // Round the straight blow's own hoop: what is held now stays to be seen outside it. Where there is no room for both the
   // hoop covers it, and the arrow head alone tells the side.
   beside:far-hub>=.11?piece(hub+.05,far):piece(g.t0,fit(g.on,space)),reach:far};
 }
 const tip=Math.max(g.t1+.05,Math.min(g.mark[1],all)),base=tip-(g.mark[1]-g.mark[0]),w=g.mark[2]*u;
 return {pieces,hub,quiet:bandHoop(g.t0*u,g.t1*u),straight:bandHoop(g.t0*u,hub*u),mark:`M ${C} ${(C-tip*u).toFixed(2)} L ${(C+w).toFixed(2)} ${(C-base*u).toFixed(2)} L ${(C-w).toFixed(2)} ${(C-base*u).toFixed(2)} Z`,tip};
}
// Where the mouse can take hold of it: the round place the ring always had (its whole box), but not the button in its
// middle nor the key letter on its right, which are the button's own.
export const BAND_HOLD=(()=>{const inner=BANDS.pc.unit*1.02,a=120,b=420;return `M ${at(C,a)} A ${C} ${C} 0 1 1 ${at(C,b)} L ${at(inner,b)} A ${inner.toFixed(2)} ${inner.toFixed(2)} 0 1 0 ${at(inner,a)} Z`;})();
// The arrow head inside the rim: out to the side to take, or from the side held now back to the middle. '' when there is
// nowhere to go. from and to: GUARDS entries (meisterhau-data.js).
export function bandHead(from,to,kind='touch'){
 if(!from||!to||from===to)return '';
 const g=BANDS[kind],[base,tip,wide]=g.head,x=to.isHub?from.x:to.x,y=to.isHub?from.y:to.y,a=Math.atan2(x,y)/RAD,r0=(to.isHub?tip:base)*g.unit,r1=(to.isHub?base:tip)*g.unit,s=Math.atan2(wide*g.unit,r0)/RAD,R=Math.hypot(r0,wide*g.unit);
 return `M ${at(r1,a)} L ${at(R,a+s)} L ${at(R,a-s)} Z`;
}
