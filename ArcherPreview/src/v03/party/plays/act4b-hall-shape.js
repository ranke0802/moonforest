// The hall of the one on the throne (chapter 2, c2-table), as corners and faces: the flight of stairs, what is left of the nave beside it (columns, arches), the banners. No engine in here (tests, and the tool that bakes the figure on the
// throne, read it too). Frame: x across, y up from the floor she kneels on, z ahead of her, up the stairs; metres.
// The stairs grow smaller toward their top, as a stage is built: they look half as long again as they are.
export const STAIRS=Object.freeze({count:38,from:3.0,rise:Object.freeze([.172,.134]),run:Object.freeze([.370,.262]),half:Object.freeze([4.3,2.35]),deck:4.6});
const lerp=(a,b,t)=>a+(b-a)*t;
/** Every step: {z: its front edge, y: its tread, run, half}. The last one is the deck the throne stands on. */
export const STEPS=(()=>{const rows=[],{count,from,rise,run,half}=STAIRS;let z=from,y=0;for(let i=0;i<count;i++){const t=i/(count-1);y+=lerp(rise[0],rise[1],t);const deep=lerp(run[0],run[1],t);rows.push(Object.freeze({z,y,run:deep,half:lerp(half[0],half[1],t)}));z+=deep;}return Object.freeze(rows);})();
export const DECK=Object.freeze({y:STEPS.at(-1).y,z:STEPS.at(-1).z,end:STEPS.at(-1).z+STAIRS.deck});
/** The height of the stairs under a point, and of a cloth or a ball that lies over their edges. */
export function stairY(z){if(z<STEPS[0].z)return 0;for(let i=STEPS.length-1;i>=0;i--)if(z>=STEPS[i].z)return STEPS[i].y;return 0;}
export function edgeY(z){if(z<=STEPS[0].z)return Math.max(0,STEPS[0].y-(STEPS[0].z-z)*.9);for(let i=1;i<STEPS.length;i++)if(z<STEPS[i].z){const a=STEPS[i-1],b=STEPS[i];return lerp(a.y,b.y,(z-a.z)/(b.z-a.z));}return DECK.y;}
/** Where the throne stands: its middle, and how much larger than a man he is. */
export const THRONE=Object.freeze({z:DECK.z+1.55,y:DECK.y,size:1.72});
// What is left of a nave: two rows of columns with arches from one to the next, no roof. [across, along, height of the column to its arch, radius, how much of its top is gone 0..1].
export const PILLARS=Object.freeze([[6.35,-3.1,9.3,.66,0],[-6.35,-3.1,9.3,.66,0],[6.35,3.7,9.3,.66,0],[-6.35,3.7,9.3,.66,0],[6.35,10.5,9.3,.66,0],[-6.35,10.5,9.3,.66,0],[7.85,17.3,9.3,.66,0],[-7.85,17.3,9.3,.66,0],
 // the aisles beyond them
 [12.9,3.7,7.2,.60,.5],[-12.9,.4,9.3,.60,0],[12.9,12.0,9.3,.60,0],[-12.9,9.6,6.0,.60,.7],[13.6,23.0,8.2,.60,.5],[-13.6,21.0,9.3,.60,0],
 // behind her, where one looks back from the stairs
 [6.35,-9.9,9.3,.66,0],[-6.35,-9.9,9.3,.66,0],[6.35,-16.7,5.8,.66,.9],[-6.35,-16.7,9.3,.66,0]]);
// Arches: between which two columns, how much of each is left, from the first and from the second (1: whole).
export const ARCHES=Object.freeze([[0,2,1,1],[1,3,.62,.36],[2,4,.40,.58],[3,5,1,1],[14,0,1,1],[15,1,.45,.38],[17,15,.5,.42]]);
// Banners: across, along, their upper edge, half as wide, how long.
export const BANNERS=Object.freeze([[4.72,10.5,9.05,.72,4.3],[-4.72,10.5,9.05,.72,4.7],[4.72,3.7,9.05,.80,3.6],[-4.72,3.7,9.05,.80,3.2]]);
// {positions, normals, colors, indices}. colors: r how far from the nearest lit edge (metres*4, for the thin line of moonlight), g what it is (0 stair face, .25 tread, .5 pillar), b how wide it is there, a 1.
export function hallShape(){
 const P=[],N=[],C=[],I=[],corner=(x,y,z,nx,ny,nz,r,g,b)=>{P.push(x,y,z);N.push(nx,ny,nz);C.push(r,g,b,1);return P.length/3-1;};
 const quad=(a,b,c,d)=>I.push(a,b,c,a,c,d);
 for(let i=0;i<STEPS.length;i++){
  const s=STEPS[i],low=i?STEPS[i-1].y:0,h=s.half,back=i<STEPS.length-1?STEPS[i+1].z:DECK.end,deep=back-s.z,tall=s.y-low;
  // the face of the step, its upper edge the lit one; then what one treads on
  quad(corner(-h,low,s.z,0,0,-1,tall*4,0,h/5),corner(h,low,s.z,0,0,-1,tall*4,0,h/5),corner(h,s.y,s.z,0,0,-1,0,0,h/5),corner(-h,s.y,s.z,0,0,-1,0,0,h/5));
  quad(corner(-h,s.y,s.z,0,1,0,0,.25,h/5),corner(h,s.y,s.z,0,1,0,0,.25,h/5),corner(h,s.y,back,0,1,0,deep*4,.25,h/5),corner(-h,s.y,back,0,1,0,deep*4,.25,h/5));
  // its ends
  for(const q of [1,-1])quad(corner(q*h,0,s.z,q,0,0,s.y*4,0,h/5),corner(q*h,0,back,q,0,0,s.y*4,0,h/5),corner(q*h,s.y,back,q,0,0,0,0,h/5),corner(q*h,s.y,s.z,q,0,0,0,0,h/5));
 }
 quad(corner(-STEPS.at(-1).half,0,DECK.end,0,0,1,4,0,.5),corner(STEPS.at(-1).half,0,DECK.end,0,0,1,4,0,.5),corner(STEPS.at(-1).half,DECK.y,DECK.end,0,0,1,0,0,.5),corner(-STEPS.at(-1).half,DECK.y,DECK.end,0,0,1,0,0,.5));
 // ---- the columns: a square foot, a round one on it, a fluted shaft, a head of leaves under a slab ----
 const face=(a,b,c,d,n,kind,g)=>quad(...[a,b,c,d].map(p=>corner(...p,...n,4,kind,g)));
 const block=(x,z,h0,h1,y0,y1)=>{const p=(sx,sz,h,y)=>[x+sx*h,y,z+sz*h],up=(h0-h1)/Math.max(.001,y1-y0),l=Math.hypot(1,up);for(const [ax,az,bx,bz,nx,nz] of [[-1,-1,1,-1,0,-1],[1,-1,1,1,1,0],[1,1,-1,1,0,1],[-1,1,-1,-1,-1,0]])face(p(ax,az,h0,y0),p(bx,bz,h0,y0),p(bx,bz,h1,y1),p(ax,az,h1,y1),[nx/l,up/l,nz/l],.5,0);};
 const lid=(x,z,h,y,n=1)=>face([x-h,y,z-h],[x+h,y,z-h],[x+h,y,z+h],[x-h,y,z+h],[0,n,0],.5,0);
 const hash=v=>{const q=Math.sin(v*127.1)*43758.5453;return q-Math.floor(q);};
 for(const [x,z,tall,r,broken] of PILLARS){
  const h=r*1.52,near=Math.abs(x)<9;block(x,z,h,h,0,.16);block(x,z,h,h*.94,.16,.22);block(x,z,h*.94,h*.94,.22,1.02);block(x,z,h*.94,h*1.03,1.02,1.12);block(x,z,h*1.03,h*1.03,1.12,1.22);lid(x,z,h*1.03,1.22);
  // rings: [radius, height, flutes, how steep the ring looks up]
  const SIDES=near?24:12,top=tall-1.32,shaft=r*.80,rows=[[r*1.24,1.22,0],[r*1.32,1.34,0],[r*1.20,1.46,0],[r*1.02,1.52,0],[r*1.08,1.60,0],[r*.98,1.68,0],[shaft*1.05,1.84,1],[shaft*1.02,tall*.42,1],...(broken?[[shaft*.95,tall-.3,1]]:[[shaft*.90,top,1],[shaft*.98,top+.05,0],[shaft*1.06,top+.10,0],[shaft*.96,top+.16,0]])];
  let last=null;rows.forEach(([w,y,flute],k)=>{const row=[],end=broken&&k===rows.length-1,[w0,y0]=rows[Math.max(0,k-1)],[w1,y1]=rows[Math.min(rows.length-1,k+1)],ny=(w0-w1)/Math.max(.02,y1-y0);
   for(let a=0;a<=SIDES;a++){const q=a/SIDES*Math.PI*2,c=Math.cos(q),s=Math.sin(q),g=flute?(a%2?.925:1):.965,tilt=flute?(a%2?-.0:.0):0,gone=end?broken*(.50+.42*Math.sin(q+x+z)+.12*Math.sin(q*3+z)+.20*hash(a%SIDES+z)):0,l=Math.hypot(1,ny);row.push(corner(x+c*w*g,y-gone,z+s*w*g,(c+tilt)/l,ny/l,s/l,4,.5,flute?(a%2?.12:0):.02));}
   if(last)for(let a=0;a<SIDES;a++)quad(last[a],last[a+1],row[a+1],row[a]);last=row;});
  if(broken){const c=corner(x,tall-1.0*broken,z,0,1,0,4,.5,0);for(let a=0;a<SIDES;a++)I.push(last[a],last[a+1],c);continue;}
  // its head: a bell with two crowns of leaves that curl outward, volutes at the corners, a slab with hollow sides
  const y0=top+.16,bell=[[shaft*.92,y0],[shaft*.90,y0+.34],[shaft*1.02,y0+.66],[shaft*1.36,y0+.92]];last=null;for(const [w,y] of bell){const row=[];for(let a=0;a<=12;a++){const q=a/12*Math.PI*2,c=Math.cos(q),s=Math.sin(q);row.push(corner(x+c*w,y,z+s*w,c*.9,-.4,s*.9,4,.5,.12));}if(last)for(let a=0;a<12;a++)quad(last[a],last[a+1],row[a+1],row[a]);last=row;}
  const leaf=(q,base,out,y,high,wide)=>{const c=Math.cos(q),s=Math.sin(q),line=[[base,0,1],[base+out*.22,high*.45,1.05],[base+out*.62,high*.86,.80],[base+out,high*.96,.42],[base+out*1.10,high*.80,.06]];let old=null;for(const [d,up,w] of line){const row=[-1,0,1].map(k=>corner(x+c*(d-Math.abs(k)*.03)-s*k*w*wide,y+up,z+s*(d-Math.abs(k)*.03)+c*k*w*wide,c*.8-s*k*.5,.45,s*.8+c*k*.5,4,.5,k?.12:0));if(old)for(let k=0;k<2;k++)quad(old[k],old[k+1],row[k+1],row[k]);old=row;}};
  if(near){for(let i=0;i<8;i++){leaf((i+.5)/8*Math.PI*2,shaft*.92,.20,y0,.44,.17);leaf(i/8*Math.PI*2,shaft*.92,.27,y0+.26,.54,.17);}for(let i=0;i<4;i++)leaf((i+.5)/4*Math.PI*2,shaft*1.02,.46,y0+.40,.60,.12);}
  block(x,z,r*1.10,r*1.34,y0+.92,y0+1.02);block(x,z,r*1.34,r*1.34,y0+1.02,y0+1.16);lid(x,z,r*1.34,y0+1.16);lid(x,z,r*1.10,y0+.92,-1);
 }
 // ---- the arches: a ring of cut stones with a hood over it, the wall between them and a ledge on top; where it fell in, it ends stone by stone ----
 const DEEP=.52,WALL=.40;
 for(const [i,j,left,right] of ARCHES){
  const [x,z0,h]=PILLARS[i],z1=PILLARS[j][1],mid=(z0+z1)/2,half=Math.abs(z1-z0)/2,sign=z1>z0?1:-1,inner=half-.72,n=22;
  const part=(from,to)=>{for(let k=from;k<to;k++){const a0=Math.PI*(k/n),a1=Math.PI*((k+1)/n),pt=(a,r)=>[mid-sign*Math.cos(a)*r,h+Math.sin(a)*r*1.12],[z00,y00]=pt(a0,inner),[z01,y01]=pt(a1,inner),out=.50+.05*(k%2),[z10,y10]=pt(a0,inner+out),[z11,y11]=pt(a1,inner+out);
    for(const s of [1,-1]){face([x+s*DEEP,y00,z00],[x+s*DEEP,y01,z01],[x+s*DEEP,y11,z11],[x+s*DEEP,y10,z10],[s,0,0],.5,(k%2)*.12);}
    const am=(a0+a1)/2,nz=-sign*Math.cos(am),ny=Math.sin(am);face([x-DEEP,y00,z00],[x+DEEP,y00,z00],[x+DEEP,y01,z01],[x-DEEP,y01,z01],[0,-ny,-nz],.5,0);face([x-DEEP,y10,z10],[x+DEEP,y10,z10],[x+DEEP,y11,z11],[x-DEEP,y11,z11],[0,ny,nz],.5,0);
    if(k===from&&from>0)face([x-DEEP,y00,z00],[x+DEEP,y00,z00],[x+DEEP,y10,z10],[x-DEEP,y10,z10],[0,Math.cos(a0),-sign*Math.sin(a0)],.5,0);if(k===to-1&&to<n)face([x-DEEP,y01,z01],[x+DEEP,y01,z01],[x+DEEP,y11,z11],[x-DEEP,y11,z11],[0,-Math.cos(a1),sign*Math.sin(a1)],.5,0);
    // the wall over it, up to the ledge (or to where it broke off)
    const crown=h+(inner+.55)*1.12+.55,whole=left>=1&&right>=1,end=Math.min(from>0?k-from:99,to<n?to-1-k:99),t0=whole?crown:Math.max(y10,y11,crown-.10-.34*hash(k*3.1+i*7)-(end<2?.55*(2-end)*hash(k+i):0)),t1=t0;
    for(const s of [1,-1])face([x+s*WALL,y10,z10],[x+s*WALL,y11,z11],[x+s*WALL,t1,z11],[x+s*WALL,t0,z10],[s,0,0],.5,0);face([x-WALL,t0,z10],[x+WALL,t0,z10],[x+WALL,t1,z11],[x-WALL,t1,z11],[0,1,0],.5,0);
   }};
  if(left>=1&&right>=1){part(0,n);const c=h+(inner+.55)*1.12+.55,a=Math.min(z0,z1)-.2,b=Math.max(z0,z1)+.2;for(const [w,y,y2] of [[WALL+.10,c,c+.16],[WALL+.22,c+.16,c+.34]]){for(const s of [1,-1])face([x+s*w,y,a],[x+s*w,y,b],[x+s*w,y2,b],[x+s*w,y2,a],[s,0,0],.5,0);face([x-w,y2,a],[x+w,y2,a],[x+w,y2,b],[x-w,y2,b],[0,1,0],.5,0);face([x-w,y,a],[x+w,y,a],[x+w,y,b],[x-w,y,b],[0,-1,0],.5,0);face([x-w,y,a],[x+w,y,a],[x+w,y2,a],[x-w,y2,a],[0,0,-1],.5,0);face([x-w,y,b],[x+w,y,b],[x+w,y2,b],[x-w,y2,b],[0,0,1],.5,0);}}
  else{if(left>0)part(0,Math.round(n*left*.5));if(right>0)part(n-Math.round(n*right*.5),n);}
 }
 return {positions:P,normals:N,colors:C,indices:I};
}
/** The banners: {positions, normals, colors, indices}. colors: across -1..1, down 0..1, how long in metres, which. An iron arm holds each. */
export function bannerShape(){
 const P=[],N=[],C=[],I=[],at=(x,y,z,n,c)=>{P.push(x,y,z);N.push(...n);C.push(...c);return P.length/3-1;};
 BANNERS.forEach(([x,z,top,half,long],b)=>{const rows=14,cols=8;let last=null;
  for(let i=0;i<=rows;i++){const v=i/rows,row=[];for(let k=0;k<=cols;k++){const u=k/cols*2-1,tail=v*long+(v>.72?((v-.72)/.28)*(.55-.95*Math.abs(u)):0),f=Math.sin(u*4.4+b*1.7)*(.030+.05*v)+Math.sin(u*9.1+v*2+b)*.016*v;row.push(at(x+u*half*(1-.05*v),top-tail,z+f,[-Math.cos(u*4.4+b*1.7)*(.030+.05*v)*4.4/half,.05,-1],[u,v,long,b]));}if(last)for(let k=0;k<cols;k++)I.push(last[k],last[k+1],row[k+1],last[k],row[k+1],row[k]);last=row;}
  // the arm: from the column to beyond the cloth, a knob at its end
  const s=Math.sign(x),x0=s*5.75,x1=x-s*(half+.16);for(const [y,h] of [[top+.03,.035]]){const v=[[x0,y-h],[x1,y-h],[x1,y+h],[x0,y+h]];I.push(...[0,1,2,0,2,3].map(k=>P.length/3+k));for(const [px,py] of v)at(px,py,z-.05,[0,.4,-1],[9,0,long,b]);}
  {const v=[[x1-.07,top+.03],[x1,top-.06],[x1+.07,top+.03],[x1,top+.20]];I.push(...[0,1,2,0,2,3].map(k=>P.length/3+k));for(const [px,py] of v)at(px,py,z-.06,[0,.4,-1],[9,0,long,b]);}
 });
 for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}
 return {positions:P,normals:N,colors:C,indices:I};
}
