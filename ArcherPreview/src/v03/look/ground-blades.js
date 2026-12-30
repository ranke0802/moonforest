// How a meadow grows (new look of the land, L1, 2026-12-30): a square of two by two metres of grass as numbers, drawn many times over in eight turns and thinned by the ground it stands on
// (ground-grass-glsl.js). No engine here. The author on his S23, 2026-12-30: "잔디가 너무 얇음". So: broad blades, two to three and a half centimetres, and so many that they close over the ground.
// They stand evenly over the square, and each belongs to the nearest tussock: it is drawn a little to its middle, leans away from it and is as tall as that tussock grows - short turf in most places, taller tufts
// among it, few long stalks. A blade is seven corners: a pair at the foot, a pair at the knee, a pair at the neck, the tip.
//
// The same meadow stands to the end of what one sees ("저 멀리 잔디가 없다가 달려가면서 실시간으로 잔디가 자라남 … 인지 못하게", the same day). The blades are a tree: the first of the list are the tallest of their place, one for many;
// every later one is part of an earlier one near by (its stem, `of`) until one is close enough to tell the two apart. Then it comes out of it: it lies on it at first and moves over to its own place while both grow slimmer
// (lgBlade). So nothing comes up out of the ground, and nothing appears where nothing was.
export const TILE_SIZE=2,CORNERS=7,ROWS_OF=3;
export const TURF=0,TUFT=1,SEED=2,CLOVER=3;
/** where the knee and the neck of a blade are (0 foot .. 1 tip), and how wide it is at foot, knee and neck */
export const KNEE=.42,NECK=.76,WIDE=Object.freeze([.80,1,.70]);
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
// height, half its width, how far it leans (radians of its bend, more or less), how much the tussock pulls it to its middle
const PLANT=[
 {tall:[.130,.215],half:[.0100,.0140],lean:[.35,1.00]},
 {tall:[.220,.350],half:[.0120,.0175],lean:[.30,1.00]},
 {tall:[.420,.580],half:[.0046,.0060],lean:[.10,.35]},
 {tall:[.055,.090],half:[.0110,.0150],lean:[.40,.95]},
];
// Tussocks on a square, and what share of them is what. The stalks (few, thin, higher than all others) stand after the first `FIRST` of the list: seen from some forty metres on, when they are as broad as a pixel.
const TUSSOCKS=26,OF=[.54,.38,0,.08],STALKS=.016,FIRST=44;
/** how much closer one has to be, as a share of what stands, until a blade has come out of the one it was part of (lgBlade) */
export const PART=1.7;
/** count blades on a tile of 2 x 2 m: {count, data: Float32Array, three rows of count texels}. A blade: x, z, middle of its tussock x, z · lean x, z, height, of (the blade it was part of, -1 none) · half its width, seed, kind, rank.
 *  A generator (every yield is a good place to let a frame through); growTile() runs it in one go. */
export function* tileOfBlades(count=1000,seed=20261230){
 const r=random(seed),span=([a,b])=>a+(b-a)*r(),half=TILE_SIZE/2,wrap=v=>v>half?v-TILE_SIZE:v<-half?v+TILE_SIZE:v;
 const px=new Float64Array(count),pz=new Float64Array(count);let there=0,at=-1;
 // how far the nearest of those that stand is (squared), over the edges of the square too: the next square begins there
 const near=(x,z,n=there)=>{let far=9;at=-1;for(let i=0;i<n;i++){let a=x-px[i],b=z-pz[i];if(a>half)a-=TILE_SIZE;else if(a<-half)a+=TILE_SIZE;if(b>half)b-=TILE_SIZE;else if(b<-half)b+=TILE_SIZE;const d=a*a+b*b;if(d<far){far=d;at=i;}}return far;};
 // places as far from each other as chance allows
 function* spread(n,tries){there=0;for(let i=0;i<n;i++){let bx=0,bz=0,far=-1;for(let k=0;k<tries;k++){const x=(r()*2-1)*half,z=(r()*2-1)*half,d=near(x,z);if(d>far){far=d;bx=x;bz=z;}}px[there]=bx;pz[there++]=bz;if(i%80===79)yield 'places';}return Array.from({length:n},(_,i)=>({x:px[i],z:pz[i]}));}
 const tussocks=yield* spread(TUSSOCKS,10);let u=0;tussocks.forEach((t,i)=>{u=(i*.618034+.37)%1;t.kind=u<OF[0]?TURF:u<OF[0]+OF[1]?TUFT:CLOVER;t.big=.84+.34*r();t.turn=r()*Math.PI*2;});
 const places=yield* spread(count,6);tussocks.forEach((t,i)=>{px[i]=t.x;pz[i]=t.z;});
 const grown=places.map(({x,z},i)=>{
  const far=Math.sqrt(near(x,z,TUSSOCKS)),of=at,t=tussocks[of],kind=i%Math.round(1/STALKS)===7?SEED:t.kind,p=PLANT[kind],dx=wrap(x-t.x),dz=wrap(z-t.z),out=Math.min(1,far/.24),pull=kind===TUFT?.24:.10,a=Math.atan2(dz,dx)+(r()-.5)*1.5;
  const l=span(p.lean)*(.55+.45*out);
  return {kind,tussock:of,x:wrap(x-dx*pull),z:wrap(z-dz*pull),cx:t.x,cz:t.z,lx:Math.cos(a)*l,lz:Math.sin(a)*l,h:span(p.tall)*t.big*(1.14-.34*out),half:span(p.half),seed:r()};
 });
 yield 'blades';const blades=yield* inOrder(grown),data=new Float32Array(count*4*ROWS_OF);
 for(let i=0;i<count;i++){const b=blades[i];data.set([b.x,b.z,b.cx,b.cz],i*4);data.set([b.lx,b.lz,b.h,stemOf(blades,i)],(count+i)*4);data.set([b.half,b.seed,b.kind,(i+.5)/count],(count*2+i)*4);if(i%128===127)yield 'stems';}
 return {count,data};
}
export function growTile(count,seed){const steps=tileOfBlades(count,seed);let r;do r=steps.next();while(!r.done);return r.value;}
// From coarse to fine: next is always the blade that stands farthest from all before it, the tall ones first: any beginning of the list is a whole, thinner meadow as high as the full one.
function* inOrder(grown){
 const rest=grown.filter(b=>b.kind!==SEED),stalks=grown.filter(b=>b.kind===SEED),n=rest.length,half=TILE_SIZE/2,x=Float64Array.from(rest,b=>b.x),z=Float64Array.from(rest,b=>b.z),far=new Float64Array(n).fill(9),high=Float64Array.from(rest,b=>(.35+.65*Math.min(1,b.h/.30))**2),out=[];
 for(let k=0;k<n;k++){
  let best=-1,most=-1;for(let i=0;i<n;i++){const v=far[i]*high[i];if(v>most){most=v;best=i;}}out.push(rest[best]);far[best]=-1e9;
  for(let i=0;i<n;i++){let a=x[i]-x[best],b=z[i]-z[best];if(a>half)a-=TILE_SIZE;else if(a<-half)a+=TILE_SIZE;if(b>half)b-=TILE_SIZE;else if(b<-half)b+=TILE_SIZE;const d=a*a+b*b;if(d<far[i])far[i]=d;}
  if(k%128===127)yield 'order';
 }
 out.splice(FIRST,0,...stalks);return out;
}
// Which earlier blade a blade was part of: one that has long come to its own place when this one begins to leave it; of the same tussock if there is one, close by, about as tall. Never over the edge of the square: the next
// square is turned another way.
function stemOf(blades,i){
 const b=blades[i],last=Math.floor((i+.5)/(PART*1.08)-.5);if(b.kind===SEED||last<0)return -1;let best=-1,least=1e9;
 for(let k=0;k<=last;k++){const o=blades[k];if(o.kind===SEED)continue;const x=o.x-b.x,z=o.z-b.z,v=Math.sqrt(x*x+z*z)+(o.tussock===b.tussock?0:.30)+Math.abs(o.h-b.h)*.5;if(v<least){least=v;best=k;}}
 return best;
}
// The faces of a blade: whole, without its neck, one long triangle from foot to tip.
const FACES=[[0,1,2,1,3,2,2,3,4,3,5,4,4,5,6],[0,1,2,1,3,2,2,3,6],[0,1,6]];
/** The near blades of a tile, all of them: {ids: which blade and which corner of it, for every corner; faces}. grade: 0 near, 1 middle; the short ones (turf, clover) are always one grade simpler. */
export function nearBlades(tile,grade=0){
 const ids=new Float32Array(tile.count*CORNERS*2),faces=[];for(let i=0;i<tile.count;i++){for(let c=0;c<CORNERS;c++){ids[(i*CORNERS+c)*2]=i;ids[(i*CORNERS+c)*2+1]=c;}const kind=tile.data[(tile.count*2+i)*4+2];for(const q of FACES[Math.min(2,grade+(kind===TURF||kind===CLOVER?1:0))])faces.push(i*CORNERS+q);}
 return {ids,faces:Uint16Array.from(faces)};
}
/** the far ones: one triangle a blade, `count` of them in a bunch */
export function farBlades(count){const ids=new Float32Array(count*6),faces=new Uint16Array(count*3);for(let i=0;i<count*3;i++){ids[i*2]=Math.floor(i/3);ids[i*2+1]=[0,1,6][i%3];faces[i]=i;}return {ids,faces};}
/** What share of the meadow is told apart d metres away (more than 1: all, and all in their own place). The same law as in the shader (lgMany): full: metres to which all blades stand, even: from where on they keep their
 *  breadth and only grow fewer. */
export const manyAt=(d,full,even)=>d<even?(full/Math.max(.1,d))**2:(full/even)**2*(even/d)**1.5;
