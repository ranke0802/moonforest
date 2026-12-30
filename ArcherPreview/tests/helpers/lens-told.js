// What of the map stands between the lens and the people in the told sets of chapter 2: the director's own pictures from the first line to the last, spoken or not (speaker-audit.js toldRows), with the real things
// of the place as the lens meets them (lens-scenery.js), those left out that a set puts away for its scene (`hide`). The lens-audit.js of the told scenes.
import {STAGE_SETS} from '../../src/v03/data/chapter2/stage.js';
import {ASPECTS,toldRows} from './speaker-audit.js';
import {MOST,measure,sceneAt} from './lens-audit.js';

/** Rows {name, share, face, breast, bad, eye, wrong}: one a line. share: of the picture that lies behind things nearer than the one it is of. */
export async function told({aspect='16:9'}={}){
 const out=[];
 for(const row of await toldRows(aspect,{every:true})){
  const p=row.pic,set=p&&STAGE_SETS[p.set];if(!set||set.free||set.ride)continue;const scene=await sceneAt(p.map,[{x:set.at.x,z:set.at.z}],16),away=new Set(scene.all.filter(o=>set.hide?.includes(o.id)));
  // Who lies or kneels on a bed, a stone: that is the ground of the picture, and its quilt may lie over him. How near the lens itself may stand to a wall is no question here: a set's lens is put there by hand.
  // (bed: how high somebody lies in this picture. A head bowed low over its own lap has no breast to ask for under it.)
  const bed=p.bed===null?-Infinity:p.bed-.45,who={...p.who,foot:Math.max(p.who.foot,bed)},r=measure(scene,away,p.eye,p.aim,who,ASPECTS[aspect],p.fov),breast=p.who.lies||p.who.head.y-p.who.foot<.75?0:r.breast;
  out.push({...r,breast,lens:false,name:`${row.scene} ${row.line+1} ${row.who} (${row.camera})`,eye:p.eye,wrong:r.face>0||breast>0||r.share>MOST});
 }
 return out;
}
