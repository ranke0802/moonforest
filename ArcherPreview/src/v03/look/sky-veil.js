// Which trees give way to the eye, and how far (the author after his walk, 2026-12-30: "나무에 가까이가거나 조금만 가려도 나무가 밑동만 남기고 사라지는데 이런 방식말고 나무가 전체적으로 투명하게 변하는 방식으로 해줘").
// Until now a crown vanished down to a stub as soon as it covered a twelfth of the picture. Here a tree gives way only when it really stands before her (or before whom she talks to), or when the lens is in its crown;
// then the whole of it, stem and leaves alike, becomes a quarter as dense within a quarter of a second, and whole again in .4 s. Its shade on the ground stays. How it is drawn is the matter of the trees (trees-draw.js).
// A tree is eight numbers here, as for the shade (sky-shade.js): x, y, z of its foot, radius of the stem, radius of the crown, foot of the crown, its top (both over the foot of the tree), kind (0 broad, 1 fir, 2 cherry, 3 bush, 4 dead,
// 5 a rock: no stem, its half width, 0, its height).
// Lifetime: one visit of one map; three lists of numbers. Nothing is made in a frame.
export const VEIL=Object.freeze({
 least:.25,          // how dense a tree is that has given way
 inside:.10,         // and one whose crown the lens is in: its leaves are right before the glass, as large as plates
 away:.25,back:.40,  // seconds for it
 enter:.25,leave:.11,// share of her that is covered: it goes from the first on, comes back at the second (her boots alone may be hidden)
 hold:.15,           // and stays gone so long after that, so that nothing flickers at the border
 fight:1.8,            // the same for a foe she fights: he runs to and fro at the rim of a crown
 far:9,              // metres from her within which a foe is asked about (trees-foe.js)
});
const {sqrt,min,max,abs}=Math;
// Six points of a body: metres to the side, share of the height, how much each counts. Head and chest count most: a stem before her skirt hides nothing one looks at.
const POINTS=Object.freeze([[0,.93,.26],[0,.68,.26],[-.24,.72,.12],[.24,.72,.12],[0,.42,.14],[0,.14,.10]].map(Object.freeze));
/** How the crown fills its box: leaves do not reach to the corners of it. A fir is narrow above, wide below. */
const FULL=Object.freeze([[.90,.94],[.72,.96],[.90,.90],[.92,.94],[0,0],[.88,.94]].map(Object.freeze));
const STEP=4;   // metres she may go before those near her are picked anew
const LEAP=3;   // metres the lens goes from one frame to the next only when the picture is cut
export function createVeil({least=VEIL.least}={}){
 let trees=null,count=0,share=new Float32Array(0),want=new Uint8Array(0),rest=new Float32Array(0),list=new Int16Array(0),n=0,changed=0;
 // Of a whole wood only those are asked that stand within the reach of the lens, picked anew when she has gone a few steps.
 let about=new Int16Array(0),close=0,pickX=NaN,pickZ=NaN,pickFar=0,lastX=NaN,lastY=NaN,lastZ=NaN;
 function pick(x,z,far){
  pickX=x;pickZ=z;pickFar=far;close=0;for(let i=0;i<count;i++){const o=i*8,dx=trees[o]-x,dz=trees[o+2]-z,r=far+STEP+max(trees[o+4],trees[o+3])+.7;if(share[i]<1||dx*dx+dz*dz<r*r)about[close++]=i;}
 }
 // Whether something of tree o lies between the eye e and the point p. inside: the eye is in the crown.
 let inside=false;
 function between(o,ex,ey,ez,px,py,pz){
  const t=trees,x=t[o],y=t[o+1],z=t[o+2],stem=t[o+3],kind=min(5,t[o+7]|0),dx=px-ex,dy=py-ey,dz=pz-ez,ox=ex-x,oz=ez-z,foot=t[o+5],top=t[o+6];
  if(stem>.04){
   const r=stem*.92,A=dx*dx+dz*dz,B=ox*dx+oz*dz,q=B*B-A*(ox*ox+oz*oz-r*r);
   if(q>0&&A>1e-6){const s=(-B-sqrt(q))/A;if(s>.01&&s<.97){const h=ey+dy*s-y;if(h>-.6&&h<foot+(top-foot)*.35)return true;}}
  }
  const [w,k]=FULL[kind];if(w===0)return false;
  const rx=t[o+4]*w,ry=(top-foot)*.5*k;if(rx<.05||ry<.05)return false;
  const cy=y+(foot+top)*.5-(kind===1?ry*.12:0),ax=ox/rx,ay=(ey-cy)/ry,az=oz/rx,bx=dx/rx,by=dy/ry,bz=dz/rx,A=bx*bx+by*by+bz*bz,B=ax*bx+ay*by+az*bz,C=ax*ax+ay*ay+az*az-1;
  if(C<0){inside=true;return true;}
  const q=B*B-A*C;if(q<=0)return false;const s=sqrt(q),near=(-B-s)/A,far=(-B+s)/A;
  // leaves right above or behind her head are not before her; a mere graze of the rim hides nothing
  return near>0&&near<.93&&(min(far,1)-near)*sqrt(dx*dx+dy*dy+dz*dz)>.35;
 }
 // 0..1: how much of a body at x,y,z this tree covers.
 function covers(o,ex,ey,ez,x,y,z,tall){
  const vx=x-ex,vz=z-ez,l=sqrt(vx*vx+vz*vz)||1,sx=-vz/l,sz=vx/l;let sum=0;
  for(let i=0;i<POINTS.length;i++){const p=POINTS[i];if(between(o,ex,ey,ez,x+sx*p[0],y+tall*p[1],z+sz*p[0]))sum+=p[2];}
  return sum;
 }
 const near=(o,ex,ez,x,z,reach)=>{
  // from the stem to the line of sight, seen from above
  const vx=x-ex,vz=z-ez,wx=trees[o]-ex,wz=trees[o+2]-ez,l=vx*vx+vz*vz,s=l>0?max(0,min(1,(wx*vx+wz*vz)/l)):0,dx=wx-vx*s,dz=wz-vz*s;return dx*dx+dz*dz<reach*reach;
 };
 return {
  get share(){return share;},get list(){return list;},get count(){return n;},/* the trees themselves, eight numbers each, or null: what a lens of a talk keeps clear of (lens-things.js) */get spots(){return trees;},
  // goes up whenever any share has moved: whoever keeps lists of his own looks here first
  get changed(){return changed;},
  trees(spots,c=spots?spots.length/8:0){
   trees=c>0?spots:null;count=trees?c:0;if(share.length<count){share=new Float32Array(count);want=new Uint8Array(count);rest=new Float32Array(count);list=new Int16Array(count);about=new Int16Array(count);}pickX=lastX=NaN;close=0;
   share.fill(1);want.fill(0);rest.fill(0);n=0;changed++;
  },
  /** eye: the lens; at: her feet {x,y,z}; tall: her height; other: the feet of whom she talks to, or null; foe: feet and height of whom she fights ({x,y,z,tall}), or null. */
  update(dt,eye,at,tall=1.7,other=null,foe=null){
   if(!trees||!eye||!at)return;const ex=eye.x,ey=eye.y,ez=eye.z;let m=0,moved=false;
   // after a cut of a told scene or an arrival nobody has seen the tree whole: it is as it has to be at once
   const leap=!(abs(ex-lastX)+abs(ey-lastY)+abs(ez-lastZ)<LEAP);lastX=ex;lastY=ey;lastZ=ez;
   // how far from her anything can stand that is asked about: the lens, or whom she talks to
   let far=(ex-at.x)*(ex-at.x)+(ez-at.z)*(ez-at.z);if(other)far=max(far,(other.x-at.x)*(other.x-at.x)+(other.z-at.z)*(other.z-at.z));far=sqrt(far);if(foe)far=max(far,VEIL.far);
   if(!(abs(at.x-pickX)+abs(at.z-pickZ)<STEP)||far>pickFar)pick(at.x,at.z,far+2);
   for(let q=0;q<close;q++){const i=about[q];
    const o=i*8,reach=max(trees[o+4],trees[o+3])+.7;let covered=0;inside=false;if(leap)rest[i]=0;
    if(near(o,ex,ez,at.x,at.z,reach))covered=covers(o,ex,ey,ez,at.x,at.y,at.z,tall);
    if(other&&covered<VEIL.enter&&near(o,ex,ez,other.x,other.z,reach))covered=max(covered,covers(o,ex,ey,ez,other.x,other.y??at.y,other.z,tall));
    let stay=VEIL.hold;if(foe&&!inside&&covered<VEIL.enter&&near(o,ex,ez,foe.x,foe.z,reach)){const c=covers(o,ex,ey,ez,foe.x,foe.y,foe.z,foe.tall);if(c>covered){covered=c;stay=VEIL.fight;}}
    if(inside){want[i]=2;rest[i]=VEIL.hold;}else if(covered>=VEIL.enter){if(want[i]!==2||(rest[i]-=dt)<=0){want[i]=1;rest[i]=max(stay,min(rest[i],VEIL.fight));}}else if(want[i]&&covered<=VEIL.leave&&(rest[i]-=dt)<=0)want[i]=0;
    const to=want[i]===2?min(least,VEIL.inside):want[i]?least:1,was=share[i];
    if(was!==to){const step=leap?1:(1-least)*dt/(to<was?VEIL.away:VEIL.back);share[i]=abs(to-was)<=step?to:was+(to<was?-step:step);moved=true;}
    if(share[i]<1)list[m++]=i;
   }
   if(moved||m!==n)changed++;n=m;
  },
  /** At once whole again: a new scene, a jump of the camera to another place. */
  reset(){share.fill(1);want.fill(0);rest.fill(0);n=0;changed++;},
 };
}
