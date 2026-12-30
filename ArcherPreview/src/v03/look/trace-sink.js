// Whoever walks on open snow stands in it, not on it (0.4, 2026-12-30). The ground's own surface is the top of the snow, so everybody would walk on a crust. He is let down by about four fifths of what lies there, and only for the picture:
// just before a camera draws, the nodes that carry his body are lowered, and right after the picture they are where they were. Blows, paths, warnings on the ground, the camera, trails and cloth are worked out between the pictures and never see it;
// his shadow, his ink line, his weapon and the cape on his bones are drawn within the picture and go with him. The node of the figure itself is not touched: what hangs on that one lies on the ground (rings, dust).
// It comes and goes within a step or two: at the edge of the snow, on planks and stairs, in the air. In the saddle he goes with his horse. Who sits or lies is not pressed through what he sits on.
// A picture that is left out has moved nobody; one that broke off in the middle is put right before anything else happens (settle()).
// Lifetime: two observers of the scene, for one visit of a map.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
/** the share of the snow's depth a foot goes through, and how fast he goes down into it (metres a second at most) */
export const SINKS=.8,PACE=.24;
// The nodes that carry a body: right under the figure's own node (or that node itself, where there is none above the model).
// What hangs on the figure's own node but belongs to his body (reins from the bit to the hand) goes with it.
const HIS=/rein|saddle|bridle|harness/i;
function carriersOf(mesh,skeleton){
 const top=n=>{while(n.parent?.parent)n=n.parent;return n;},found=new Set([top(mesh)]);
 for(const bone of skeleton.bones??[]){const node=bone.getTransformNode?.();if(node)found.add(top(node));}
 for(const own of new Set([...found].map(n=>n.parent)))for(const child of own?.getChildren?.()??[])if(HIS.test(child.name))found.add(child);
 return [...found].filter(n=>n.position);
}
const hangsOn=(node,carriers)=>{for(let n=node;n;n=n.parent)if(carriers.includes(n))return true;return false;};
/** depthAt(x,z): metres of snow that lie there. */
export function createSink({scene,depthAt}){
 const lowered=[],up=new Matrix(),way=new Vector3(),down=new Vector3();let count=0,bodies=null,gone=false;
 // Puts everybody back. What somebody else has done to the node meanwhile stays.
 function settle(){
  if(!count)return;for(let i=0;i<count;i++){const r=lowered[i],p=r.node.position;p.x=p.x===r.tx?r.x:p.x-r.dx;p.y=p.y===r.ty?r.y:p.y-r.dy;p.z=p.z===r.tz?r.z:p.z-r.dz;r.node=null;}count=0;
  // Matrices of this picture are not to be taken for those of the next moment.
  scene.incrementRenderId?.();
 }
 function lower(){
  if(count||!bodies||gone)return;
  for(let k=0;k<bodies.length;k++){
   const b=bodies[k];b.drawn=0;if(!(b.sink>.001)||b.mesh.isDisposed())continue;b.carriers??=carriersOf(b.mesh,b.bones);b.drawn=b.sink;if(b.mount?.carriers&&hangsOn(b.mesh,b.mount.carriers))continue;   // (who hangs on the horse's own body went down with it)
   for(const node of b.carriers){
    // straight down in the world, whatever way the node above it is turned
    if(node.parent){node.parent.getWorldMatrix().invertToRef(up);down.copyFromFloats(0,-b.sink,0);Vector3.TransformNormalToRef(down,up,way);}else way.copyFromFloats(0,-b.sink,0);
    const r=lowered[count]??={},p=node.position;count++;r.node=node;r.x=p.x;r.y=p.y;r.z=p.z;r.dx=way.x;r.dy=way.y;r.dz=way.z;p.x+=way.x;p.y+=way.y;p.z+=way.z;r.tx=p.x;r.ty=p.y;r.tz=p.z;
   }
  }
 }
 const before=scene.onBeforeCameraRenderObservable.add(lower,-1,true),after=scene.onAfterRenderObservable.add(settle,-1,true);
 return {
  settle,get lowered(){return count;},
  /** How deep everybody stands by now. list: the bodies near the hero (trace-steps.js: ground = on the earth itself, hx, hz where he stands, upright 0..1). */
  update(dt,list){
   settle();bodies=list;const most=PACE*dt;
   for(let i=0;i<list.length;i++){
    const b=list[i];let goal=0;if(b.mount){goal=b.mount.sink||0;}else if(b.ground&&!b.harnessed)goal=SINKS*Math.max(0,depthAt(b.hx,b.hz))*smooth(.52,.74,b.upright)*(b.four?Math.min(1,b.tall/.9):Math.min(1,b.tall/1.3));
    const now=b.sink||0,step=(goal-now)*(1-Math.exp(-dt*6));b.sink=b.mount?goal:now+(step>most?most:step<-most?-most:step);if(b.sink<.0005&&goal===0)b.sink=0;
   }
  },
  dispose(){settle();gone=true;bodies=null;scene.onBeforeCameraRenderObservable.remove(before);scene.onAfterRenderObservable.remove(after);},
 };
}
