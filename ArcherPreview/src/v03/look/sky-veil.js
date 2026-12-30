// Which trees give way to the eye, and how far (the author after his walk, 2026-12-30: "나무에 가까이가거나 조금만 가려도 나무가 밑동만 남기고 사라지는데 이런 방식말고 나무가 전체적으로 투명하게 변하는 방식으로 해줘").
// Until now a crown vanished down to a stub as soon as it covered a twelfth of the picture. Here a tree gives way only when it really stands before her (or before whom she talks to), or when the lens is in its crown;
// then the whole of it, stem and leaves alike, becomes a quarter as dense within a quarter of a second, and whole again in .4 s. Its shade on the ground stays. How it is drawn is the matter of the trees (trees-draw.js).
// And whatever stands nearer to the lens than she does and takes much of the picture gives way as well, though it hides nothing of her (the author after the tutorial's fight, 2026-12-30, 17:52, the road's cherries before the glass on
// both sides of her: "캐릭터를 가리지 않더라도 물체가 시아를 가리면 안보이게 해줘"). Then nothing is left of it but its shade: how much of the picture it takes is counted along two hundred lines of sight. What stands behind her, or beside her
// as far from the lens as she, stays, and so does the wood in the distance. (The old look had this law since 2026-12-24: crown-share.js.)
// A tree is eight numbers here, as for the shade (sky-shade.js): x, y, z of its foot, radius of the stem, radius of the crown, foot of the crown, its top (both over the foot of the tree), kind (0 broad, 1 fir, 2 cherry, 3 bush, 4 dead,
// 5 a rock: no stem, its half width, 0, its height).
// Lifetime: one visit of one map; three lists of numbers. Nothing is made in a frame.
export const VEIL=Object.freeze({
 least:.25,          // how dense a tree is that has given way
 inside:0,           // and one whose crown the lens is in, or that takes much of the picture before her: it is not drawn at all
 away:.25,back:.40,  // seconds for it
 enter:.25,leave:.11,// share of her that is covered: it goes from the first on, comes back at the second (her boots alone may be hidden)
 hold:.15,           // and stays gone so long after that, so that nothing flickers at the border
 fight:1.8,            // the same for a foe she fights: he runs to and fro at the rim of a crown
 far:9,              // metres from her within which a foe is asked about (trees-foe.js)
 front:.88,behind:.96,// its middle is nearer than so much of the way to her: it stands before her; from the second on it does so no longer
 much:.070,little:.040, // share of the picture: it goes from the first on and comes back at the second
 all:.15,fewer:.10,  // and all that stand before her together: from the first on (until the second) each of them goes that takes more than
 each:.030,some:.018,
 edge:.5,            // metres round a crown within which the lens is as good as in it; and so many seconds before it gets there, at the pace it has: a crown that is gone only when the lens is in it has already been all over the picture
 ahead:.25,
 stays:.30,          // seconds it stays gone after that
});
const {sqrt,min,max,abs}=Math;
// Six points of a body: metres to the side, share of the height, how much each counts. Head and chest count most: a stem before her skirt hides nothing one looks at.
const POINTS=Object.freeze([[0,.93,.26],[0,.68,.26],[-.24,.72,.12],[.24,.72,.12],[0,.42,.14],[0,.14,.10]].map(Object.freeze));
/** How the crown fills its box: leaves do not reach to the corners of it. A fir is narrow above, wide below. */
const FULL=Object.freeze([[.90,.94],[.72,.96],[.90,.90],[.92,.94],[0,0],[.88,.94]].map(Object.freeze));
const STEP=4;   // metres she may go before those near her are picked anew
export const LEAP=3;   // metres the lens goes from one frame to the next only when the picture is cut
const COLS=20,ROWS=10;   // the lines of sight through the picture
const PACE=8;            // metres a second: faster no lens goes with her
export function createVeil({least=VEIL.least}={}){
 let calm=0,trees=null,count=0,share=new Float32Array(0),want=new Uint8Array(0),rest=new Float32Array(0),full=new Uint8Array(0),stay=new Float32Array(0),took=new Float32Array(0),list=new Int16Array(0),n=0,changed=0;
 // Of a whole wood only those are asked that stand within the reach of the lens, picked anew when she has gone a few steps.
 let about=new Int16Array(0),close=0,pickX=NaN,pickZ=NaN,pickFar=0,lastX=NaN,lastY=NaN,lastZ=NaN;
 function pick(x,z,far){
  pickX=x;pickZ=z;pickFar=far;close=0;took.fill(0);for(let i=0;i<count;i++){const o=i*8,dx=trees[o]-x,dz=trees[o+2]-z,r=far+STEP+max(trees[o+4],trees[o+3])+.7;if(share[i]<1||dx*dx+dz*dz<r*r)about[close++]=i;}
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
 // --- the lens (crown-share.js readLens): where it stands, its three directions, half the picture's width and height a metre before it
 let Lx=0,Ly=0,Lz=0,Rx=0,Ry=0,Rz=0,Ux=0,Uy=0,Uz=0,Fx=0,Fy=0,Fz=0,wide=0,high=0,crowd=false,pace=0,edge=0,turn=0;
 function read({m,side,tan,aspect}){
  Rx=m[0];Ry=m[4];Rz=m[8];Ux=m[1];Uy=m[5];Uz=m[9];Fx=m[2]*side;Fy=m[6]*side;Fz=m[10]*side;high=tan;wide=tan*aspect;
  Lx=-(m[12]*m[0]+m[13]*m[1]+m[14]*m[2]);Ly=-(m[12]*m[4]+m[13]*m[5]+m[14]*m[6]);Lz=-(m[12]*m[8]+m[13]*m[9]+m[14]*m[10]);
 }
 // The lines a..b of n that lie between two slopes of the picture.
 const first=(v,n)=>max(0,min(n,Math.ceil((v+1)*.5*n-.5))),last=(v,n)=>max(-1,min(n-1,Math.floor((v+1)*.5*n-.5)));
 /** What share of the picture tree o takes (0..1), if it stands nearer than `deep` metres before the lens. Where the lens is in its crown, or as good as in it, `inside` is set. */
 function takes(o,deep){
  const t=trees,kind=min(5,t[o+7]|0),y=t[o+1],foot=t[o+5],top=t[o+6],rx=t[o+4]*FULL[kind][0],ry=(top-foot)*.5*FULL[kind][1],stem=t[o+3]*.92;let hits=0;
  if(rx>.05&&ry>.05){
   const cx=t[o]-Lx,cy=y+(foot+top)*.5-(kind===1?ry*.12:0)-Ly,cz=t[o+2]-Lz,Z=cx*Fx+cy*Fy+cz*Fz,E=rx*rx,H=ry*ry,zz=E*(Fx*Fx+Fz*Fz)+H*Fy*Fy;
   if(Z<deep){
    {const a=cx/(rx+edge),b=cy/(ry+edge),c=cz/(rx+edge);if(a*a+b*b+c*c<1){inside=true;return 1;}}
    const ax=-cx/rx,ay=-cy/ry,az=-cz/rx,C=ax*ax+ay*ay+az*az-1;
    // (all of it behind the lens: no line meets it)
    if(Z>0||Z*Z<zz){
    // which lines can meet it at all: where the planes through the eye touch it
    let i0=0,i1=COLS-1,j0=0,j1=ROWS-1;
    if(Z>0&&Z*Z>zz*1.02){
     const X=cx*Rx+cy*Ry+cz*Rz,Y=cx*Ux+cy*Uy+cz*Uz,K=Z*Z-zz;let b=X*Z-(E*(Rx*Fx+Rz*Fz)+H*Ry*Fy),q=sqrt(max(0,b*b-K*(X*X-E*(Rx*Rx+Rz*Rz)-H*Ry*Ry)));i0=first((b-q)/K/wide,COLS);i1=last((b+q)/K/wide,COLS);
     b=Y*Z-(E*(Ux*Fx+Uz*Fz)+H*Uy*Fy);q=sqrt(max(0,b*b-K*(Y*Y-E*(Ux*Ux+Uz*Uz)-H*Uy*Uy)));j0=first((b-q)/K/high,ROWS);j1=last((b+q)/K/high,ROWS);
    }
    const gx=Rx*wide/rx,gy=Ry*wide/ry,gz=Rz*wide/rx,GG=gx*gx+gy*gy+gz*gz,oG=ax*gx+ay*gy+az*gz;
    for(let j=j0;j<=j1;j++){const v=((2*j+1)/ROWS-1)*high,dx=(Fx+Ux*v)/rx,dy=(Fy+Uy*v)/ry,dz=(Fz+Uz*v)/rx,A=dx*dx+dy*dy+dz*dz,G=2*(dx*gx+dy*gy+dz*gz),B=ax*dx+ay*dy+az*dz;
     for(let i=i0;i<=i1;i++){const u=(2*i+1)/COLS-1,b=B+oG*u;if(b<0&&b*b>(A+G*u+GG*u*u)*C)hits++;}}
   }}
  }
  // the stem below the crown: near by it is as broad as a door
  if(stem>.04){
   const ox=Lx-t[o],oz=Lz-t[o+2],far=ox*ox+oz*oz-stem*stem,up=rx>.05?foot+(top-foot)*.12:top;if(far<=0){inside=true;return 1;}
   if(far<deep*deep*1.3&&stem>.03*wide*sqrt(far))for(let j=0;j<ROWS;j++){const v=((2*j+1)/ROWS-1)*high,vx=Fx+Ux*v,vy=Fy+Uy*v,vz=Fz+Uz*v;
    for(let i=0;i<COLS;i++){const u=((2*i+1)/COLS-1)*wide,dx=vx+Rx*u,dz=vz+Rz*u,B=ox*dx+oz*dz;if(B>=0)continue;const A=dx*dx+dz*dz,q=B*B-A*far;if(q<=0)continue;const s=(-B-sqrt(q))/A;if(s>deep)continue;const h=Ly+(vy+Ry*u)*s-y;if(h>-.4&&h<up)hits++;}}
  }
  return hits/(COLS*ROWS);
 }
 const near=(o,ex,ez,x,z,reach)=>{
  // from the stem to the line of sight, seen from above
  const vx=x-ex,vz=z-ez,wx=trees[o]-ex,wz=trees[o+2]-ez,l=vx*vx+vz*vz,s=l>0?max(0,min(1,(wx*vx+wz*vz)/l)):0,dx=wx-vx*s,dz=wz-vz*s;return dx*dx+dz*dz<reach*reach;
 };
 return {
  get share(){return share;},get list(){return list;},get count(){return n;},/* the trees themselves, eight numbers each, or null: what a lens of a talk keeps clear of (lens-things.js) */get spots(){return trees;},
  // goes up whenever any share has moved: whoever keeps lists of his own looks here first
  get changed(){return changed;},
  // Every tree near her has been asked about since anything moved, none is on its way and no waiting time runs: with lens, she and the others where they were it would say the same again (index.js then does not ask).
  get rests(){return !trees||calm>3;},
  trees(spots,c=spots?spots.length/8:0){
   trees=c>0?spots:null;count=trees?c:0;if(share.length<count){share=new Float32Array(count);want=new Uint8Array(count);rest=new Float32Array(count);full=new Uint8Array(count);stay=new Float32Array(count);took=new Float32Array(count);list=new Int16Array(count);about=new Int16Array(count);}pickX=lastX=NaN;close=0;
   share.fill(1);want.fill(0);rest.fill(0);full.fill(0);crowd=false;n=0;changed++;calm=0;
  },
  /** eye: the lens; at: her feet {x,y,z}; tall: her height; other: the feet of whom she talks to, or null; foe: feet and height of whom she fights ({x,y,z,tall}), or null; lens: what the picture shows (crown-share.js readLens), with
   *  `deep`: how far before it that is which it looks at. Without it only she is asked about. */
  update(dt,eye,at,tall=1.7,other=null,foe=null,lens=null){
   if(!trees||!eye||!at)return;const ex=eye.x,ey=eye.y,ez=eye.z;let m=0,moved=false,waits=pace>.02;
   // after a cut of a told scene or an arrival nobody has seen the tree whole: it is as it has to be at once
   const leap=!(abs(ex-lastX)+abs(ey-lastY)+abs(ez-lastZ)<LEAP);
   if(leap)pace=0;else if(dt>.002)pace+=(min(PACE,sqrt((ex-lastX)*(ex-lastX)+(ey-lastY)*(ey-lastY)+(ez-lastZ)*(ez-lastZ))/dt)-pace)*min(1,dt*8);edge=VEIL.edge+pace*VEIL.ahead;lastX=ex;lastY=ey;lastZ=ez;
   // how far from her anything can stand that is asked about: the lens, or whom she talks to
   let far=(ex-at.x)*(ex-at.x)+(ez-at.z)*(ez-at.z);if(other)far=max(far,(other.x-at.x)*(other.x-at.x)+(other.z-at.z)*(other.z-at.z));far=sqrt(far);if(foe)far=max(far,VEIL.far);
   if(!(abs(at.x-pickX)+abs(at.z-pickZ)<STEP)||far>pickFar)pick(at.x,at.z,far+2);
   // how much of the picture each of those takes that stand before her, and all of them together
   let sum=0,deep=0;if(lens){read(lens);deep=lens.deep>0?lens.deep:(at.x-Lx)*Fx+(at.y+tall*.7-Ly)*Fy+(at.z-Lz)*Fz;}
   if(deep>0){
    // (every second one of them in every picture; after a cut all. 2: the lens is in it: it goes in any case, and is not counted with the others)
    turn^=1;for(let q=0;q<close;q++){const i=about[q],o=i*8;inside=false;if(leap)full[i]=0;else if((i&1)!==turn){if(took[i]<=1)sum+=took[i];continue;}
     // (a rock she stands on is the ground under her)
     const under=trees[o+7]===5&&at.y>trees[o+1]+.3&&(at.x-trees[o])*(at.x-trees[o])+(at.z-trees[o+2])*(at.z-trees[o+2])<(trees[o+4]+.8)*(trees[o+4]+.8);
     const t=under?0:takes(o,deep*(full[i]?VEIL.behind:VEIL.front));if(inside)took[i]=2;else sum+=took[i]=t;}
    inside=false;
    crowd=sum>(crowd&&!leap?VEIL.fewer:VEIL.all);const go=crowd?VEIL.each:VEIL.much,back=crowd?VEIL.some:VEIL.little;
    for(let q=0;q<close;q++){const i=about[q],t=took[i];if(t>=go||full[i]&&t>back){full[i]=1;stay[i]=VEIL.stays;}else if(full[i]){waits=true;if((stay[i]-=dt)<=0)full[i]=0;}}
   }
   for(let q=0;q<close;q++){const i=about[q],o=i*8,reach=max(trees[o+4],trees[o+3])+.7;let covered=0;inside=false;if(leap)rest[i]=0;
    if(near(o,ex,ez,at.x,at.z,reach))covered=covers(o,ex,ey,ez,at.x,at.y,at.z,tall);
    if(other&&covered<VEIL.enter&&near(o,ex,ez,other.x,other.z,reach))covered=max(covered,covers(o,ex,ey,ez,other.x,other.y??at.y,other.z,tall));
    let stay=VEIL.hold;if(foe&&!inside&&covered<VEIL.enter&&near(o,ex,ez,foe.x,foe.z,reach)){const c=covers(o,ex,ey,ez,foe.x,foe.y,foe.z,foe.tall);if(c>covered){covered=c;stay=VEIL.fight;}}
    if(inside){want[i]=2;rest[i]=VEIL.hold;}else if(covered>=VEIL.enter){if(want[i]===2)waits=true;if(want[i]!==2||(rest[i]-=dt)<=0){want[i]=1;rest[i]=max(stay,min(rest[i],VEIL.fight));}}else if(want[i]&&covered<=VEIL.leave){waits=true;if((rest[i]-=dt)<=0)want[i]=0;}
    const to=full[i]||want[i]===2?min(least,VEIL.inside):want[i]?least:1,was=share[i];
    if(was!==to){const step=leap?1:to<was?(1-to)*dt/VEIL.away:dt/VEIL.back;share[i]=abs(to-was)<=step?to:was+(to<was?-step:step);moved=true;}
    if(share[i]<1)list[m++]=i;
   }
   if(moved||m!==n)changed++;n=m;calm=moved||waits?0:calm+1;
  },
  /** At once whole again: a new scene, a jump of the camera to another place. */
  reset(){share.fill(1);want.fill(0);rest.fill(0);full.fill(0);crowd=false;n=0;changed++;calm=0;},
 };
}
