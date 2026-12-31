// The first sight of the village. A newcomer came in from the plains as he had looked at the wolf, from above: twenty metres of grass and mud, no gate, no house, while the big letters said Mondheim (main and photo,
// 2026-12-31). So once, as the road of M00 ends, the lens stands low behind her and looks past her at the gate: gate, palisade and roofs are under the name.
// It is set behind the arrival's picture, before what stands in view is fetched and waited for (main.js), and is the player's own from the first frame on, as after any other way into a map: nothing moves by
// itself, nothing is given back, so there is no jerk. How far off it stands stays his, within reason.
import {VILLAGE_GATE} from './village-works.js';

// beta: how low (radians from straight above): the gatehouse is 9.1 m high and has to be in the picture whole. aside: how far the lens goes round her, so that she does not stand before the gate's opening. far: metres from her.
export const FIRST_SIGHT=Object.freeze({map:'village',quest:'M00',step:'road',beta:1.49,aside:.22,far:Object.freeze([15,17])});
/** Whether the way into that map is the one that ends the road of M00. log: quests.js. */
export const seesFirst=(log,map)=>map===FIRST_SIGHT.map&&log?.quest?.()?.id===FIRST_SIGHT.quest&&log.step?.()?.id===FIRST_SIGHT.step;
/** She looks at the gate, and the lens past her. Returns her heading, or null when she stands in the gate already. */
export function firstSight(actor,camera,pan,{forwardYaw=0,gate=VILLAGE_GATE}={}){
 const dx=gate.x-actor.position.x,dz=gate.z-actor.position.z,S=FIRST_SIGHT,limit=(v,low,high)=>Math.max(low??-Infinity,Math.min(high??Infinity,v));if(Math.hypot(dx,dz)<6)return null;
 const yaw=Math.atan2(dx,dz);actor.rotation.y=yaw+forwardYaw;camera.alpha=-Math.PI/2-yaw+S.aside;camera.beta=limit(S.beta,camera.lowerBetaLimit,camera.upperBetaLimit);
 camera.radius=limit(limit(camera.radius,...S.far),camera.lowerRadiusLimit,camera.upperRadiusLimit);
 if(pan)pan.x=pan.y=pan.z=0;for(const key of ['inertialAlphaOffset','inertialBetaOffset','inertialRadiusOffset'])if(key in camera)camera[key]=0;
 return yaw;
}
