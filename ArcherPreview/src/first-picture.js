// What the title's first picture does not show comes after the menu (2026-12-30; ?fast-behind=0: everything before it, as ever).
//
// The plan of a map (village-demand.js) asks for what lies in the view and, measured by a ball around each thing, generously for what lies beside it: whoever turns round in play finds it there. At the start nobody turns round. On the plains the largest
// thing of the whole plan lies wholly behind the lens: the village one looks back at from the road, 5.75 MB of the 16.7 a phone fetched before the menu. It is asked for because its ball of 85 m takes in the lens itself; its nearest wall stands 28 m behind.
// And of the old trees, bushes and logs under the new land nothing is ever drawn (v03/look/sky-old.js). Both are fetched as soon as nobody waits for the line any more, and built when the menu stands (main.js; village-demand.js keepBack, letGo).
// A thing is behind the lens if its footprint lies outside the view, and stays outside it while the eye goes round her by TURN to either side: at the title it turns half a radian a second at the most (boot-attract.js VIEW), so the title has two seconds.
//
// Pure numbers, nothing to release.
export const TURN=1.05,STEP=.21;
const cross=(ax,az,bx,bz)=>ax*bz-az*bx,dot=(ax,az,bx,bz)=>ax*bx+az*bz;
/** The view seen from above: where the eye stands, what it goes round, and how wide it looks to either side (radians). null: it looks down so steeply that nothing is behind it. */
export function viewFromAbove(eye,at,fov,aspect){
 const dx=at.x-eye.x,dz=at.z-eye.z,far=Math.hypot(dx,dz),fall=Math.atan2(eye.y-at.y,far),up=Math.tan(fov/2),level=Math.cos(fall)-up*Math.abs(Math.sin(fall));
 // (the lower corners of the picture look steeper down than its middle, and so further to the side seen from above)
 return far>.01&&level>.05?{x:eye.x,z:eye.z,atX:at.x,atZ:at.z,wide:Math.atan(up*aspect/level)}:null;
}
/** The four corners of a placed thing, a tenth larger than its model and a hand's breadth more. */
export function footprint(placement,config){
 const [width,height,depth]=config.bounds,scale=config.height/height*(placement.scale??1),w=(placement.length??width*scale)*.55+.35,d=(placement.depth??depth*scale)*.55+.35,yaw=(placement.yaw??0)+(config.frontYawOffset??0),c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:placement.x,z:placement.z,ax:c,az:-s,bx:s,bz:c,w,d};   // a: its own right, b: its own front, seen from above
}
/** Whether any of it lies in the view of an eye that has gone round by `turn`. */
export function inView(foot,view,turn=0){
 const c=Math.cos(turn),s=Math.sin(turn),ox=view.x-view.atX,oz=view.z-view.atZ,ex=view.atX+ox*c-oz*s,ez=view.atZ+ox*s+oz*c,yaw=Math.atan2(view.atZ-ez,view.atX-ex);
 const lx=Math.cos(yaw+view.wide),lz=Math.sin(yaw+view.wide),rx=Math.cos(yaw-view.wide),rz=Math.sin(yaw-view.wide),px=foot.x-ex,pz=foot.z-ez;
 // one of the picture's two edges has all of it on its outer side …
 const reach=(nx,nz)=>foot.w*Math.abs(dot(nx,nz,foot.ax,foot.az))+foot.d*Math.abs(dot(nx,nz,foot.bx,foot.bz));
 if(cross(lx,lz,px,pz)>reach(-lz,lx)||-cross(rx,rz,px,pz)>reach(-rz,rx))return false;
 // … or the eye stands beyond one of its four sides and looks away from it, with both edges
 for(const [nx,nz,half] of [[foot.ax,foot.az,foot.w],[-foot.ax,-foot.az,foot.w],[foot.bx,foot.bz,foot.d],[-foot.bx,-foot.bz,foot.d]])if(-dot(px,pz,nx,nz)>half&&dot(lx,lz,nx,nz)>=0&&dot(rx,rz,nx,nz)>=0)return false;
 return true;
}
export function staysBehind(foot,view,turn=TURN){for(let a=-turn;a<=turn+1e-6;a+=STEP)if(inView(foot,view,a))return false;return !inView(foot,view,turn);}
/** An old tree or log of a map that wears the new land. (The old rocks throw the shadows of the new ones: they are in the picture. The wolf of the first road hides behind three copies of the map's bush, story-wagon-cover.js: it is there from the start.) */
export const neverDrawn=(config,id='')=>config.landUnder===true&&config.category!=='rock'&&id!=='bush';
/**
 * plan: the requests of a map's first plan ({id, level}). records(id): the places of an asset, config(id): its entry in the manifest. → {now, later}, each in the order of the plan. An asset is later as a whole or not at all.
 */
export function splitFirstPlan(plan,{records,config,view}){
 const later=new Set();
 for(const {id} of plan){if(later.has(id))continue;const own=config(id);if(neverDrawn(own,id)||view&&records(id).every(record=>staysBehind(footprint(record.placement,own),view)))later.add(id);}
 return {now:plan.filter(row=>!later.has(row.id)),later:plan.filter(row=>later.has(row.id))};
}
