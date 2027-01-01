// Which blades of the meadow are sent to the chip (new look of the land, 2026-12-30). Before, whole squares near by and whole blocks of four and of sixteen squares farther off were sent, as many blades of each as its nearest corner asked for: on
// the cherry road 92,000 triangles, of which 26,000 were seen. The others were too far off for their rank, stood where nothing grows or beside the picture, and the chip had worked out every one of them.
//
// Now they are sent by fours. Near by (as far as single squares went before) four blades of one tussock: whether it grows there (ground-grow.js), how far off it is and whether it is in the picture is asked for every tussock of its own, and of what
// stands the first are taken, as many as its own distance asks for. Farther off the same blade on four squares that lie together, as many of them one after the other as their distance asks. Every four is one whole number in a list that the vertex
// program reads (LIST_GLSL): which square, which four. The blades themselves, their shape and their fineness are what they were: the same picture.
//
// Nothing here knows of an engine but for the list itself (ground-list.js): Node reckons the same.
import {TILE_SIZE} from './ground-blades.js';
import {FOUR,createGrowth,luckOf,tussocksOf} from './ground-grow.js';
import {ROW,makeLists} from './ground-list.js';

const {min,max,sqrt,abs,floor,ceil}=Math;
/** the bit that says how a four is meant */
export const BY_TUSSOCK=1<<26;
/** the words of the vertex program that read it. lgFour(slot, first): which blade, and on which square. -1: nothing */
export const LIST_GLSL=`
// slot: which blade of the piece; first: where in the list the piece begins. Four blades stand under one number: the square's column and row, and which four of its tussocks (lgTile, fourth row); or one blade, which, of this square and its three neighbours
int lgFour(int slot,int first,out ivec2 square){
 int e=first+slot/${FOUR};uint w=texelFetch(lgList,ivec2(e&${ROW-1},e/${ROW}),0).x;square=ivec2(0);if(w==4294967295u)return -1;
 square=ivec2(int(w&255u),int((w>>8)&255u));int k=int((w>>16)&1023u),q=slot%${FOUR};if((w&${BY_TUSSOCK}u)!=0u)return int(floor(texelFetch(lgTile,ivec2(k*${FOUR}+q,3),0).x+.5));
 square+=ivec2(q%2,q/2);return k;
}`;
/** which of the eight turns a square has; the shader asks the same (lgTurnOf) */
export const turnOf=(c,r)=>{let h=Math.imul(c,374761393)^Math.imul(r,668265263);h=Math.imul(h^(h>>>13),1274126177);return (h>>>16)&7;};
/** blocks of sixteen squares by their distance from the eye's own: near ones are sent first, so that they hide what is behind them */
export function blocksAround(end){const wide=TILE_SIZE*4,reach=ceil(end/wide)+1,near=[];for(let a=-reach;a<=reach;a++)for(let b=-reach;b<=reach;b++)if(Math.hypot(a,b)*wide<end+wide*1.5)near.push([a,b]);near.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q));const order=new Int16Array(near.length*2);near.forEach(([a,b],i)=>{order[i*2]=a;order[i*2+1]=b;});return order;}

// What the lens sees, in one list of numbers (nothing new is made while one plays): a,b,c,d of its four sides (metres, inside positive), from 16 on those of the two borders between strips. mask: in which strips the thing lies that was asked last.
const P=new Float64Array(24),SLOTS=640,AT_ONCE=48,ALL=7;let mask=ALL,cuts=0,padMove=.46,padAng=.0465;
export function sides(m,cut){
 for(let i=0;i<4;i++){const k=i>>1,s=i&1?-1:1,a=m[3]+s*m[k],b=m[7]+s*m[4+k],c=m[11]+s*m[8+k],l=1/(sqrt(a*a+b*b+c*c)||1);P[i*4]=a*l;P[i*4+1]=b*l;P[i*4+2]=c*l;P[i*4+3]=(m[15]+s*m[12+k])*l;}
 for(let i=1;i<cut;i++){const w=2*i/cut-1,o=12+i*4,a=m[0]-w*m[3],b=m[4]-w*m[7],c=m[8]-w*m[11],l=1/(sqrt(a*a+b*b+c*c)||1);P[o]=a*l;P[o+1]=b*l;P[o+2]=c*l;P[o+3]=(m[12]-w*m[15])*l;}
 cuts=cut;mask=ALL;
}
// Is a box in the picture? BOX: its middle x, y, z, half as wide, half as high, how far off along the ground, and how the ground leans on which it stands (metres a metre along x and z). What the lens may do until it is asked again counts as well:
// .44 m, two degrees, a little of its width (ground-grass.js lay(); a run is 6.6 m a second: in one picture of four).
// 0: no, 1: in part, 2: all of it. (Asked a thousand times in a picture: handed over as words of a call the eight numbers would be made anew in the memory every time.)
export const BOX=new Float64Array(8);
export function box(x,y,z,wide,high,off,leanX=0,leanZ=0){BOX[0]=x;BOX[1]=y;BOX[2]=z;BOX[3]=wide;BOX[4]=high;BOX[5]=off;BOX[6]=leanX;BOX[7]=leanZ;}
export function seen(){
 const x=BOX[0],y=BOX[1],z=BOX[2],wide=BOX[3],high=BOX[4],leanX=BOX[6],leanZ=BOX[7],more=padMove+BOX[5]*padAng;let all=2;for(let i=0;i<16;i+=4){const b=P[i+1],r=(abs(P[i]+b*leanX)+abs(P[i+2]+b*leanZ))*wide+abs(b)*high+more,d=P[i]*x+b*y+P[i+2]*z+P[i+3];if(d<-r)return 0;if(d<r)all=1;}
 if(cuts){
  const r=(abs(P[16]+P[17]*leanX)+abs(P[18]+P[17]*leanZ))*wide+abs(P[17])*high+more,a=P[16]*x+P[17]*y+P[18]*z+P[19];
  if(cuts===2)mask=(a<r?1:0)|(a>-r?2:0);else{const q=(abs(P[20]+P[21]*leanX)+abs(P[22]+P[21]*leanZ))*wide+abs(P[21])*high+more,b=P[20]*x+P[21]*y+P[22]*z+P[23];mask=((a<r?1:0)|(a>-r&&b<q?2:0)|(b>-q?4:0))||ALL;}
 }return all;
}
/** in which strips the thing lies that was asked last */
export const inStrips=()=>mask;
function put(list,word){if(list.n<list.room){list.side[list.n]=mask;list.numbers[list.at+list.n++]=word;}}
// how many blades of a square are told apart at this distance along the ground (manyAt() in ground-blades.js; the program reckons 1.4 m of height besides)
let full=1,even=1,evens=1;const told=h=>{const d=sqrt(h*h+1.96);return d<even?full*full/(d*d):evens/(d*sqrt(d));};
// from there to the nearest place of four squares, along the ground
const nearest=(dx,dz)=>{const a=max(0,abs(dx)-TILE_SIZE),b=max(0,abs(dz)-TILE_SIZE);return sqrt(a*a+b*b);};
// the first `ranks` blades, each on this square and its three neighbours
function putRanks(list,ground,ranks){
 let n=list.n;const {numbers,side,at}=list,to=min(list.room,n+ranks);if(cuts)side.fill(mask,n,to);for(let word=ground,i=at+n,last=at+to;i<last;i++,word+=65536)numbers[i]=word;list.n=to;
}

/** table: tileSteps(); tile: the blades; site, noise, from: as createGrowth() has them (noise null: nothing is known of what grows, all of it is sent); rooms: rows of the three lists. */
export function createPicker({table,tile,site,noise,from=[0,0],rooms}){
 const {count}=tile,half=site.half,{places,parts,order,upTo}=tile.tussocks??=tussocksOf(tile),growth=noise?createGrowth({site,noise,from}):null,many=places.length,wide=parts.length,own_=makeLists(rooms,[8,16,32]),{lists}=own_;   // (tall, middle, one: how many fours make a piece)
 // the places and the circles of the tussocks in the eight turns
 const turned=new Float32Array(8*(many+wide)*2);for(let q=0;q<8;q++)[...places,...parts].forEach((t,k)=>{let x=t.x*((q&1)*2-1),z=t.z*((q&2)-1);if(q>=4)[x,z]=[z,x];turned[(q*(many+wide)+k)*2]=x;turned[(q*(many+wide)+k)*2+1]=z;});
 // What grows on a square and how high is worked out when one comes near it for the first time, and kept for the SLOTS squares asked last: for every tussock three numbers (ground-grow.js), and for the stalks one.
 // of every part: how far it reaches, how high it may become where nothing more is known, how high it was grown; whose, whether it is short, its first four
 const size=new Float32Array(wide*3),own=new Int32Array(wide*3);parts.forEach((t,k)=>{size.set([t.reach,t.high*(t.own>=0&&places[t.own].clover?4.95:2.2),t.high],k*3);own.set([t.own<0?many*3:t.own*3,t.short?1:0,t.first],k*3);});
 const slotOf=new Int16Array(table.n*table.n).fill(-1),owner=new Int32Array(SLOTS).fill(-1),kept=new Float32Array(SLOTS*(many*3+1)),each=many*3+1;let next=0,asked=0,left=0,waits=false;
 // (AT_ONCE new ones at a time: until its turn comes a square is sent as if everything grew there)
 function grown(c,r){
  const id=r*table.n+c;let slot=slotOf[id];if(slot>=0)return slot*each;if(left--<=0){waits=true;return -1;}slot=next;next=(next+1)%SLOTS;if(owner[slot]>=0)slotOf[owner[slot]]=-1;owner[slot]=id;slotOf[id]=slot;asked++;
  const at=slot*each,x=(c+.5)*TILE_SIZE-half+from[0],z=(r+.5)*TILE_SIZE-half+from[1],q=turnOf(c,r)*(many+wide);let stalk=0;
  for(let k=0;k<many;k++){const p=places[k];growth.tussock(x+turned[(q+k)*2],z+turned[(q+k)*2+1],luckOf(x,z,p.x,p.z),.45,p.clover,kept,at+k*3);if(kept[at+k*3+2]>stalk)stalk=kept[at+k*3+2];}kept[at+many*3]=stalk;return at;
 }
 const picker={...own_,order,parts,places,/** some squares still wait to be asked what grows on them: come again with the next picture */
  get waits(){return waits;},get asked(){return asked;},
  /** m: the picture's sixteen numbers (world to clip, Babylon's order); eye; law: {count, full, even, end, knees, near}; cold: how much winter has taken (0..1); cut: strips; grows: whether what grows may be asked (the surface's noise is drawn in full). */
  pick(m,eye,law,{cold=0,cut=0,grows=true,wholeSquares=false,pad=false}={}){
   padMove=pad?1.08:.46;padAng=pad?.098:.0465;
   const dPad=pad?.96:.44,gPad=pad?.48:.22,endExtra=pad?.96:0;
   for(const l of lists)l.n=0;sides(m,cut);left=AT_ONCE;waits=false;full=law.full;even=law.even;evens=(full/even)**2*even*sqrt(even);
   const [tall,middle,one]=lists,[L0,L1,L2]=table.levels,n=table.n,use=growth!==null&&grows&&!wholeSquares,ex=eye.x,ey=eye.z,x0=from[0]-half,z0=from[1]-half,{end,knees,near,around}=law,stands=law.count,less=1-.36*cold,bx=floor((ex-x0)/(TILE_SIZE*4)),bz=floor((ey-z0)/(TILE_SIZE*4)),near2=full*full,end2L2=(end+5.7+endExtra)*(end+5.7+endExtra),end2L1=(end+2.83+endExtra)*(end+2.83+endExtra);
   for(let i=0;i<around.length;i+=2){
    const cb=bx+around[i],rb=bz+around[i+1];if(cb<0||rb<0||cb>=L2.n||rb>=L2.n)continue;const block=rb*L2.n+cb;if(L2.grow[block]<16)continue;
    const mx=(cb+.5)*TILE_SIZE*4+x0-ex,mz=(rb+.5)*TILE_SIZE*4+z0-ey,far2_=mx*mx+mz*mz;if(far2_>end2L2)continue;const far=sqrt(far2_);box(mx+ex,L2.high[block]+.35,mz+ey,4.6,L2.rise[block]+.5,far);const inside=seen();if(inside===0)continue;
    for(let f=0;f<4;f++){
     const c4=cb*2+(f&1),r4=rb*2+(f>>1),four=r4*L1.n+c4;if(L1.grow[four]<16)continue;const hx=(c4+.5)*TILE_SIZE*2+x0-ex,hz=(r4+.5)*TILE_SIZE*2+z0-ey,h2_=hx*hx+hz*hz;if(h2_>end2L1)continue;const h=sqrt(h2_);
     // Four squares together where none of them is near.
     if(h-2.83>=near){
      if(inside===1||cuts!==0){box(hx+ex,L1.high[four]+.35,hz+ey,2.6,L1.rise[four]+.5,h);if(seen()===0)continue;}
      let all=min(stands,ceil(count*less*min(1,told(max(0,nearest(hx,hz)-dPad)))-.49));
      if(wholeSquares){const w=h-2.83<law.blocks[1]?2:4,q=w===2?h-2.83:far-5.66;all=min(stands,64/(w*w)*ceil(min(count,ceil(count*min(1,told(max(0,q)))))*w*w/64));}
      putRanks(one,c4*2|r4*2<<8,all);continue;
     }
     for(let p=0;p<4;p++){
      const c=c4*2+(p&1),r=r4*2+(p>>1),id=r*n+c;if(L0.grow[id]<16)continue;const x=(c+.5)*TILE_SIZE+x0,z=(r+.5)*TILE_SIZE+z0,dx=x-ex,dz=z-ey,d=sqrt(dx*dx+dz*dz),away=max(0,d-1.415),y=L0.high[id],odd=L0.off[id],leanX=L0.lean[id*2],leanZ=L0.lean[id*2+1];
      let whole=2;if(inside!==2||cuts!==0){box(x,y+.3,z,1.5,odd+.42,d,leanX,leanZ);whole=seen();if(whole===0)continue;}
      // (half of the way the lens may still go is taken off: until 30 December the list stood for half as long, and how late a blade changes its shape stays what it was)
      const grade=away-gPad>=knees[1]?2:away-gPad>=knees[0]?1:0,q=(turnOf(c,r)*(many+wide)+many)*2,at=use?grown(c,r):-1,ground=(c|r<<8|BY_TUSSOCK)>>>0,high_=grade===2?one:grade===1?middle:tall,low_=grade===0?middle:one,all_=wholeSquares&&grade===2?min(1,told(away)):1;
      for(let k=0,j=0;k<wide;k++,j+=3){
       const ox=turned[q+k*2]+dx,oz=turned[q+k*2+1]+dz,reach=size[j],off=sqrt(ox*ox+oz*oz),h=off-reach-dPad,far2=h>0?h*h+1.96:1.96;let much=wholeSquares?all_:far2<=near2?1:near2/far2,high=size[j+1];
       if(at>=0){much*=kept[at+own[j]]*less;if(k<wide-1)high=size[j+2]*kept[at+own[j]+1];}
       const have=upTo[k*(count+1)+min(stands,much*count+.51|0)];if(have===0)continue;
       if(whole===1&&!wholeSquares){BOX[0]=ox+ex;BOX[1]=y+(ox-dx)*leanX+(oz-dz)*leanZ+high*.5;BOX[2]=oz+ey;BOX[3]=reach+high*.85;BOX[4]=high*.5+odd;BOX[5]=off;BOX[6]=leanX;BOX[7]=leanZ;if(seen()===0)continue;}
       const list=own[j+1]===1?low_:high_;for(let g=0,to=have+FOUR-1>>2,word=ground+(own[j+2]<<16);g<to;g++,word+=65536)put(list,word);
      }
     }
    }
   }
   for(const l of lists)l.close(cut);
  }};
 return picker;
}
