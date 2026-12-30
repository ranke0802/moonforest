// How they come to the stream (stage-stream.js `stream`, E25): before anybody is seen the lens goes down along the water, low over it as it runs, between the stones, and comes round to the plant that is
// in flower on the far bank. The clouds open meanwhile (act2.js c2-stream: weather, slow) and the first light falls there before it (chapter2.js SUNBREAK). Nothing is made here: a way for the eye, and one
// for what it looks at.
import {STREAM} from '../../data/chapter2/stream.js';
const [plant]=STREAM.herbs;
// [seconds, eye x, z, metres over the water, what it looks at x, z, metres over the water]. The water of that stretch lies at LEVEL (look/water-ground.js STREAM_LEVEL).
const LEVEL=-.275,WAY=Object.freeze([
 [0,82.3,1.4,.74,80.5,12.5,.15],[2.3,80.9,7.4,.60,79.2,16.2,.25],[4.3,79.2,12.7,.66,80.3,17.8,.48],[6.0,79.62,14.72,.84,plant.x-.04,plant.z+.06,.62],
].map(Object.freeze)),CREEP=.035;
const smooth=t=>t*t*(3-2*t);
// The eye goes through the places of WAY without a corner: a curve through each of them, eased in at the first and out at the last.
function along(t,i,k){
 const p=j=>WAY[Math.max(0,Math.min(WAY.length-1,j))][k],a=p(i),b=p(i+1),t0=WAY[Math.max(0,i-1)][0],t1=WAY[i][0],t2=WAY[i+1][0],t3=WAY[Math.min(WAY.length-1,i+2)][0],h=t2-t1,u=(t-t1)/h;
 const ma=i===0?0:(b-p(i-1))/(t2-t0)*h,mb=i+2>=WAY.length?0:(p(i+2)-a)/(t3-t1)*h,u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*a+(u3-2*u2+u)*ma+(3*u2-2*u3)*b+(u3-u2)*mb;
}
export default function make(){
 return {
  look(name,age,eye,aim){
   if(name!=='along')return false;const end=WAY.at(-1)[0],t=Math.min(age,end-1e-6);let i=0;while(i<WAY.length-2&&t>=WAY[i+1][0])i++;
   eye.set(along(t,i,1),LEVEL+along(t,i,3),along(t,i,2));aim.set(along(t,i,4),LEVEL+along(t,i,6),along(t,i,5));
   // There it goes on a hand's breadth nearer, however long one looks.
   if(age>end){const k=CREEP*Math.min(6,age-end)*smooth(Math.min(1,age-end));eye.x+=(aim.x-eye.x)*k;eye.y+=(aim.y-eye.y)*k;eye.z+=(aim.z-eye.z)*k;}
   return true;
  },
  close(){},
 };
}
