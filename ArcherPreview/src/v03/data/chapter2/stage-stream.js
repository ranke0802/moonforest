// The two told pictures at the stream (E25): how they come to it, and the shower under the oak on its near bank (stage.js says what a set is; stream.js where all of it stands).
// The sun is in the west all afternoon: behind them as they look over the water. So the far bank lies in full light before them, and from over there the water glitters before the two.
import {STREAM} from './stream.js';
const deg=v=>v*Math.PI/180,{seat,horse}=STREAM;
// A place of the map in the frame of a set: [to its right, ahead, up].
const seen=(at,yaw)=>(x,z,up)=>{const dx=x-at.x,dz=z-at.z,s=Math.sin(yaw),c=Math.cos(yaw);return Object.freeze([c*dx-s*dz,s*dx+c*dz,up]);};
const BANK=Object.freeze({x:73.2,z:13.4}),OVER=deg(70),at=seen(BANK,OVER);
const [hr,ha]=at(horse.x,horse.z,0);
export const STREAM_SETS=Object.freeze({
 // On the near bank, off the horse, before the first of the plants. play: the lens that goes down along the water before anybody is seen, and the horse that drinks.
 stream:Object.freeze({at:BANK,yaw:OVER,out:OVER,side:-1,clear:7,play:'stream-along',tether:true,horse:[hr,ha,(horse.yaw-OVER)*180/Math.PI],people:{e:[-.40,.36,0],j:[.42,-.36,-6]},look:{e:'out',j:'out'},cams:{
  // Her face, the water before her; the two and the horse from over the flowers; him, his eyes on her shoes; and from behind them over the water to the great stone and what is in flower there: so the play goes on.
  e:{eye:[-.78,2.20,1.50],aim:[-.40,.36,1.36],drift:.03},over:{eye:at(83.0,16.2,.76),aim:at(72.4,16.0,.92),drift:.02},j:{eye:[.10,1.62,1.58],aim:[.42,-.36,1.50],drift:.03},
  go:{eye:[-2.2,-4.6,1.95],aim:[.85,9.5,.42],drift:.03}}}),
 // Under the oak, its trunk at their backs, the stream before them.
 tree:Object.freeze({at:seat,yaw:seat.yaw,out:seat.yaw,side:-1,tether:true,people:{e:[.36,0,-28],j:[-.36,0,24]},look:{e:'j',j:'e'},horse:[-3.05,.35,48],cams:{
  wide:{eye:[-1.75,4.7,1.30],aim:[.05,-.2,1.18],drift:.03},e:{eye:[-.02,1.10,1.02],aim:[.35,.02,.76],drift:.03},j:{eye:[.06,1.12,1.08],aim:[-.33,.02,.80],drift:.03},
  // From the far bank over the stream in the rain: the two small under the crown, the horse beside them.
  rain:{eye:[-.45,11.6,1.30],aim:[-.95,.1,1.05],fov:.42,drift:.03},
  // Both faces, from before them; and from beside the trunk, over their shoulders, the stream as the sun comes out.
  both:{eye:[.16,2.05,1.05],aim:[0,0,.74],drift:.03},light:{eye:[1.5,-1.0,1.26],aim:[-1.0,3.2,1.02],drift:.02}}}),
});
