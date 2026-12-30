// Nothing of the map stands between the lens and the people of a talk or a told scene (user 2026-12-30, at the village gate, the open leaf of it over half of the picture and over her
// arm as she said "그래, 이따 보자.": "이런식으로 컷씬 중에 물체에 가리는건 최대한 지양해줘. 진짜 꼭 필요한 경우는 검토받고 진행해"). clear-view.js does the same for people.
// The paths of the map know posts and walls as boxes a person walks round; what a lens meets is the model itself: the leaves of the gate, which are walked through, a roof's edge, a beam, a
// low branch, the top of a cart. So the things are asked by their own triangles, as they are drawn (tree-occlusion.js keeps them), the leaves as they stand at that moment, the trees of the
// new look by their stem and crown (look/sky-veil.js). Asked when a shot is chosen, never per frame.
//
// A thing: {id, minX, minY, minZ, maxX, maxY, maxZ, meets(ax,ay,az, bx,by,bz): whether the way from a to b goes through it, hide(on)?}.
import {GATE_LEAVES} from './village-works.js';

export const THINGS=Object.freeze({
 share:.085,  // of the picture's area that everything nearer to the lens than the one who is seen may take together (measured with four times the lines: never more than a tenth)
 columns:15,rows:9,
 before:.35,  // metres nearer than he is: from here on it stands before him, not beside him
 knee:.40,    // metres over his ground: what is lower is the ground of the picture (a floor, a bed of herbs, a step)
 close:.34,   // the lens is not nearer to a thing than this
 reach:9,     // metres round a talk within which things are asked
 body:.30,    // nobody is set down so near to a thing
});
// Of the one who is seen, metres to his side and below the crown: his face, then his breast (clear-view.js) and his upper arms.
const POINTS=Object.freeze([[0,.15],[-.07,.15],[.07,.15],[0,.06],[0,.235],[-.15,.36],[.15,.36],[0,.44],[-.13,.56],[.13,.56],[-.22,.40],[.22,.40],[-.24,.58],[.24,.58]]),FACE=5;
const RING=Object.freeze(Array.from({length:8},(_,i)=>Object.freeze([Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4)])));
const LEAVES=new Set(GATE_LEAVES.map(leaf=>leaf.id));

// Whether the way from a to b touches the box of a thing at all.
function touches(o,ax,ay,az,bx,by,bz){
 let from=0,to=1;
 for(let i=0;i<3;i++){
  const p=i===0?ax:i===1?ay:az,d=(i===0?bx:i===1?by:bz)-p,low=i===0?o.minX:i===1?o.minY:o.minZ,high=i===0?o.maxX:i===1?o.maxY:o.maxZ;
  if(Math.abs(d)<1e-9){if(p<low||p>high)return false;continue;}
  const u=(low-p)/d,v=(high-p)/d;from=Math.max(from,Math.min(u,v));to=Math.min(to,Math.max(u,v));if(from>to)return false;
 }
 return true;
}
const meets=(o,ax,ay,az,bx,by,bz)=>touches(o,ax,ay,az,bx,by,bz)&&o.meets(ax,ay,az,bx,by,bz);

// What the things do to a picture of `who` ({x,z,foot,crown,head?}, clear-view.js bodyOf). face, breast: the shares of his that are hidden; share: of the picture that lies behind things
// nearer than he is; lens: the eye stands in one or right against it; bad: the things that do it. cost: 0 is a clean picture.
const none=Object.freeze({face:0,breast:0,share:0,lens:false,cost:0,bad:Object.freeze([])});
export function look(things,eye,aim,who,{fov=.65,aspect=16/9,share=THINGS.share,fine=1}={}){
 if(!things?.length)return none;
 const hx=who.head?who.head.x:who.x,hz=who.head?who.head.z:who.z,crown=who.head?who.head.y+.15:who.crown,vx=hx-eye.x,vz=hz-eye.z,flat=Math.hypot(vx,vz)||1e-6,sx=-vz/flat,sz=vx/flat,bad=new Set();
 // Only what lies in the picture up to him, or round the lens.
 const near=[];for(const o of things)if(eye.x>o.minX-flat-1&&eye.x<o.maxX+flat+1&&eye.z>o.minZ-flat-1&&eye.z<o.maxZ+flat+1)near.push(o);if(!near.length)return none;
 let face=0,breast=0,lens=false;
 for(let i=0;i<POINTS.length;i++){
  const [side,down]=POINTS[i],x=hx+sx*side,y=crown-down,z=hz+sz*side,k=1-.12/Math.hypot(x-eye.x,y-eye.y,z-eye.z);let hit=false;
  for(const o of near)if(meets(o,eye.x,eye.y,eye.z,eye.x+(x-eye.x)*k,eye.y+(y-eye.y)*k,eye.z+(z-eye.z)*k)){hit=true;bad.add(o);}
  if(hit)if(i<FACE)face++;else breast++;
 }
 for(const [x,z] of RING)for(const o of near)if(meets(o,eye.x,eye.y,eye.z,eye.x+x*THINGS.close,eye.y,eye.z+z*THINGS.close)){lens=true;bad.add(o);}
 // Sight lines over the picture, each as deep as he stands and no lower than his knees.
 const fx=aim.x-eye.x,fy=aim.y-eye.y,fz=aim.z-eye.z,l=Math.hypot(fx,fy,fz)||1e-6,h=Math.hypot(fx,fz)||1e-6,X=fx/l,Y=fy/l,Z=fz/l,rx=-fz/h,rz=fx/h,ux=-Y*fx/h,uy=h/l,uz=-Y*fz/h,t=Math.tan(fov/2),far=Math.max(.3,(hx-eye.x)*X+((crown-.4)-eye.y)*Y+(hz-eye.z)*Z-THINGS.before),floor=who.foot+THINGS.knee;
 const columns=THINGS.columns*fine,rows=THINGS.rows*fine,counts=new Map();let hits=0;
 for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
  const v=((r+.5)/rows*2-1)*t,u=((c+.5)/columns*2-1)*t*aspect;let dx=(X+rx*u+ux*v)*far,dy=(Y+uy*v)*far,dz=(Z+rz*u+uz*v)*far;
  if(eye.y+dy<floor&&dy<0){const k=Math.max(0,(eye.y-floor)/-dy);if(k<=.02)continue;dx*=k;dy*=k;dz*=k;}
  let hit=false;for(const o of near)if(meets(o,eye.x,eye.y,eye.z,eye.x+dx,eye.y+dy,eye.z+dz)){hit=true;counts.set(o,(counts.get(o)??0)+1);}
  if(hit)hits++;
 }
 const taken=hits/(rows*columns);if(taken>share)for(const [o,n] of counts)if(n/(rows*columns)>share*.35)bad.add(o);
 face/=FACE;breast/=POINTS.length-FACE;
 return {face,breast,share:taken,lens,cost:(face>0?1+face*6:0)+(breast>0?.6+breast*3:0)+(lens?2:0)+(taken>share?.3+(taken-share)*6:0),bad:[...bad]};
}

// Whether somebody could be set down at (x,z): no leaf of the gate and no post in him, at the height of his hips and of his shoulders.
export function stands(things,x,y,z,room=THINGS.body){
 for(const o of things??[]){if(x<o.minX-room||x>o.maxX+room||z<o.minZ-room||z>o.maxZ+room)continue;for(const up of [.9,1.4])for(let i=0;i<4;i++){const [a,b]=RING[i];if(meets(o,x-a*room,y+up,z-b*room,x+a*room,y+up,z+b*room))return false;}}
 return true;
}

/** Whether a thing stands between two who are to talk: a and b {x,z}, y the height of their breasts. */
export function between(things,a,b,y){for(const o of things??[])if(meets(o,a.x,y,a.z,b.x,y,b.z))return true;return false;}

// ---- the things of the map that is up ----
// A tree of the new look by its eight numbers (look/sky-veil.js: foot x, y, z, radius of the stem and of the crown, foot and top of the crown over that of the tree, kind).
export function treeThing(id,n,o=0){
 const x=n[o],y=n[o+1],z=n[o+2],stem=n[o+3]*.95,crown=n[o+4],low=n[o+5],top=n[o+6],kind=Math.min(5,n[o+7]|0),bare=kind===4,wide=Math.max(stem,bare?0:crown*(kind===1?.72:.88)),ry=(top-low)*.5*.92,cy=y+(low+top)*.5;
 return {id,soft:true,minX:x-wide,maxX:x+wide,minY:y-.5,maxY:y+top,minZ:z-wide,maxZ:z+wide,meets(ax,ay,az,bx,by,bz){
  const dx=bx-ax,dy=by-ay,dz=bz-az,ox=ax-x,oz=az-z;
  if(stem>.04){const A=dx*dx+dz*dz,B=ox*dx+oz*dz,C=ox*ox+oz*oz-stem*stem,q=B*B-A*C;if(A<1e-9?C<0:q>0){const s=A<1e-9?0:Math.max(0,(-B-Math.sqrt(q))/A),e=A<1e-9?1:(-B+Math.sqrt(q))/A;if(e>0&&s<1){const up=ay+dy*s-y;if(up>-.6&&up<low+(top-low)*.4)return true;}}}
  if(bare||wide<.05||ry<.05)return false;
  const px=ox/wide,py=(ay-cy)/ry,pz=oz/wide,qx=dx/wide,qy=dy/ry,qz=dz/wide,A=qx*qx+qy*qy+qz*qz,B=px*qx+py*qy+pz*qz,C=px*px+py*py+pz*pz-1;if(C<0)return true;const q=B*B-A*C;if(q<=0)return false;const s=(-B-Math.sqrt(q))/A;return s>0&&s<1;}};
}
const A={x:0,y:0,z:0},B={x:0,y:0,z:0};
const into=(m,x,y,z,out)=>{out.x=x*m[0]+y*m[4]+z*m[8]+m[12];out.y=x*m[1]+y*m[5]+z*m[9]+m[13];out.z=x*m[2]+y*m[6]+z*m[10]+m[14];return out;};
// One placement by its own triangles. parts: [{m: its inverse world matrix, 16 numbers, surface: tree-view-surface.js}].
export const surfaceThing=(id,box,parts,hide=null)=>({id,...box,parts,...(hide?{hide}:{}),meets(ax,ay,az,bx,by,bz){for(const {m,surface} of parts)if(surface.intersects(into(m,ax,ay,az,A),into(m,bx,by,bz,B)))return true;return false;}});
// What is not in the picture for as long as it is asked (`out`, tree-occlusion.js). Asked by its root each time: a model that comes nearer in the middle of a talk gets a new row there.
const hider=(occlusion,root)=>on=>{const tree=occlusion.byRoot.get(root);if(!tree)return;tree.out=on;tree.whole=false;tree.target=tree.coverage=on?0:1;for(const mesh of tree.meshes)if(mesh.instancedBuffers&&'treeCoverage' in mesh.instancedBuffers)mesh.instancedBuffers.treeCoverage=tree.coverage;};
/** Everything within `reach` metres of (x,z) on the map that is up. world: the game's (treeOcclusion, look). */
export function thingsOf(world,x,z,reach=THINGS.reach){
 const out=[],lost=new Set();
 // Broken, taken away, or not of this record's village. (Whether a root is switched on says nothing: what the last picture did not show is off.)
 for(const record of world?.villageRenderRecords??[])if(record.destructionHidden===true||record.authoredSuppressed===true||record.backdropReplaced===true)lost.add(record.root);
 for(const given of [world?.treeOcclusion,world?.authoredPlacements?.treeOcclusion])if(given?.byRoot)for(const [root,tree] of given.byRoot){
  if(tree.look||!tree.parts?.length||lost.has(root)||root.isDisposed?.())continue;const id=(root.name??'').replace(/^village-/,''),leaf=LEAVES.has(id);
  if(!leaf&&(x<tree.minX-reach||x>tree.maxX+reach||z<tree.minZ-reach||z>tree.maxZ+reach))continue;
  if(!leaf){if(!(tree.maxY-tree.minY>THINGS.knee))continue;out.push(surfaceThing(id,tree,tree.parts.map(part=>({m:part.inverse.m,surface:part.levels[0].surface})),hider(given,root)));continue;}
  // The leaves turn (village-gate.js): where they are now.
  const box={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity},parts=tree.meshes.map((mesh,i)=>{
   const now=mesh.getWorldMatrix(),info=mesh.getBoundingInfo?.(),b=info?.boundingBox;if(b){for(const v of b.vectors??[]){const p=into(now.m,v.x,v.y,v.z,A);box.minX=Math.min(box.minX,p.x);box.maxX=Math.max(box.maxX,p.x);box.minY=Math.min(box.minY,p.y);box.maxY=Math.max(box.maxY,p.y);box.minZ=Math.min(box.minZ,p.z);box.maxZ=Math.max(box.maxZ,p.z);}}
   return {m:now.clone().invert().m,surface:tree.parts[i].levels[0].surface};});
  if(!(box.maxX>=box.minX))continue;if(x>box.minX-reach&&x<box.maxX+reach&&z>box.minZ-reach&&z<box.maxZ+reach)out.push(surfaceThing(id,box,parts,hider(given,root)));
 }
 const spots=world?.look?.look?.ctx?.veil?.spots;
 if(spots)for(let o=0;o+7<spots.length;o+=8){const wide=Math.max(spots[o+3],spots[o+4]);if(Math.abs(spots[o]-x)<reach+wide&&Math.abs(spots[o+2]-z)<reach+wide)out.push(treeThing('tree-'+o/8,spots,o));}
 return out;
}
