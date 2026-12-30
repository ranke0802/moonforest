// The parts poses are made of (party-poses.js and the poses of single scenes, party/poses/*.js): directions of bones as [up, front, left] in the body's own frame.
export const m=name=>'mixamorig:'+name;
export const limb=(side,kind,first,second)=>kind==='arm'?[[m(side+'Arm'),m(side+'ForeArm'),first],[m(side+'ForeArm'),m(side+'Hand'),second]]:[[m(side+'UpLeg'),m(side+'Leg'),first],[m(side+'Leg'),m(side+'Foot'),second]];
export const mirror=v=>[v[0],v[1],-v[2]];
export const arms=(upper,lower)=>[...limb('Left','arm',upper,lower),...limb('Right','arm',mirror(upper),mirror(lower))];
export const legs=(thigh,shin)=>[...limb('Left','leg',thigh,shin),...limb('Right','leg',mirror(thigh),mirror(shin))];
// Sitting on the ground: the thighs rise by `up` for every metre ahead, the shins go down again to where the heels touch
// (thigh and shin are as long as each other, .42 m on a body of 1.7; the hips' joint is .1 above the ground, the ankle .085).
export function sitLegs(up,out){const l=Math.hypot(up,1),knee=.105+.42*up/l,down=Math.max(-.2,Math.min(.98,(knee-.085)/.42)),ahead=Math.sqrt(1-down*down);return [[up,1,out],[-down,ahead,out*.1]];}
export const seated=(up,out)=>{const [thigh,shin]=sitLegs(up,out);return legs(thigh,shin);};
export const foot=(side,v)=>[m(side+'Foot'),m(side+'ToeBase'),v];
export const feet=v=>[foot('Left',v),foot('Right',mirror(v))];
export const back=(low,mid,high,neck)=>[[m('Spine'),m('Spine1'),low],[m('Spine1'),m('Spine2'),mid],[m('Spine2'),m('Neck'),high],[m('Neck'),m('Head'),neck]];
/** Rows of chains, frozen: L(back(…),legs(…),…). */
export const L=(...rows)=>Object.freeze(rows.flat());
// Something small between thumb and forefinger, the other fingers lightly closed (user 2026-12-26: "천 묶을때 손가락 관통함"): GRASP closes them until the two tips are 3 mm apart, measured on
// her hands, and nothing of the hand is in the hand. PINCH: where that is from the wrist, metres along the fingers, to the thumb's side and out of the palm. grasp(points, thumbs): a pose's
// points, thumbs, grip and tie ([up, front, left] from wrist to pinch in the body's frame: stage-director.js ribbonOf).
export const GRASP=Object.freeze([.9,.6,.5]),PINCH=Object.freeze([.0772,.0135,.0237]);
export function grasp(points,thumbs){
 const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},tie={};
 for(const [side,sign] of [['left',1],['right',-1]]){const f=unit(points[side]),d=f[0]*thumbs[side][0]+f[1]*thumbs[side][1]+f[2]*thumbs[side][2],t=unit(thumbs[side].map((x,k)=>x-f[k]*d)),p=[f[1]*t[2]-f[2]*t[1],f[2]*t[0]-f[0]*t[2],f[0]*t[1]-f[1]*t[0]];tie[side]=Object.freeze([0,1,2].map(k=>f[k]*PINCH[0]+t[k]*PINCH[1]+p[k]*PINCH[2]*sign));}
 return {points:Object.freeze({left:Object.freeze(points.left),right:Object.freeze(points.right)}),thumbs:Object.freeze({left:Object.freeze(thumbs.left),right:Object.freeze(thumbs.right)}),grip:GRASP,tie:Object.freeze(tie)};
}
