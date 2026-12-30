// The hall of the one on the throne (chapter 2, c2-table), as corners and faces: the flight of stairs, the broken pillars beside it. No engine in here (tests, and the tool that bakes the figure on the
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
// Pillars: [across, along, how high, radius, how it is broken off 0..1]; both sides, none like the other.
export const PILLARS=Object.freeze([[6.3,-2.6,15,.80,0],[-6.5,-1.4,15,.80,0],[6.0,4.2,12.8,.74,.7],[-6.1,5.6,15.5,.74,0],[5.6,11.0,15.2,.68,.15],[-5.7,12.2,8.6,.68,.9],[5.3,18.0,9.4,.62,.8],[-5.3,18.8,14.6,.62,.25],[9.6,8.0,13.5,.7,.5],[-10.2,9.5,11,.7,.6],[10.4,16.5,12.6,.66,.2],[-9.6,17.5,14.4,.66,.4],
 // behind her, where one looks back from the stairs
 [6.4,-11.2,13.5,.80,.35],[-6.6,-10.0,16,.80,0],[6.1,-19.5,15.5,.80,0],[-6.3,-18.6,7.5,.80,.8],[11.2,-15,12,.7,.5],[-11.6,-14,14.5,.7,.2]]);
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
 // Pillars: eight-sided, a foot and, where they are whole, a head; a broken one ends in a slant.
 const SIDES=10;
 for(const [x,z,tall,r,broken] of PILLARS){
  const rows=broken?[[1.42,0],[1.42,.34],[1.16,.52],[1.0,.80],[.97,tall*.55],[.93,tall]]:[[1.42,0],[1.42,.34],[1.16,.52],[1.0,.80],[.97,tall*.55],[.93,tall-1.0],[1.02,tall-.85],[1.38,tall-.35],[1.38,tall]];
  let last=null;rows.forEach(([w,y],k)=>{const row=[],top=broken&&k===rows.length-1;for(let a=0;a<=SIDES;a++){const q=a/SIDES*Math.PI*2,c=Math.cos(q),s=Math.sin(q),slant=top?-broken*(1.5+1.5*Math.sin(q+x)+.7*Math.sin(q*3+z)):0;row.push(corner(x+c*r*w,Math.max(.8,y+slant),z+s*r*w,c,0,s,4,.5,(a%2)*.12));}if(last)for(let a=0;a<SIDES;a++)quad(last[a],last[a+1],row[a+1],row[a]);last=row;});
 }
 return {positions:P,normals:N,colors:C,indices:I};
}
