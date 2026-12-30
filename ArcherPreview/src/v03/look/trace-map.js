// The footprints of everybody near the hero, kept as numbers (0.4, 2026-12-30; the author: "Can one leave footprints when walking? On earth, on ground wet with rain, and so on").
// No picture is drawn. Two things lie in one small texture of whole numbers (128 x 144, 295 KB):
//   the steps   the last thousand of them: where, which way, whose sole, how deep, how wet, and when
//   the map     32 x 32 metres round the hero in cells of a hand's breadth: which steps lie in that cell, the newest three
// A shader that wants to know what was trodden at a place asks the map once. Nothing there: that was all. Otherwise it works the sole out by formula (trace-glsl.js), as sharp as one looks at it.
// The map goes round (cell & 255): it moves with her by itself. A step that is overwritten is taken out of its cells first, so nothing old ever comes back.
// Cost: a step writes a few dozen numbers and hands two small pieces to the graphics chip. A frame without a step costs nothing.
// Lifetime: one texture for one visit of a map.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';

/** cells in a metre, cells across, steps that are kept, steps a cell knows, metres round the hero in which steps are seen */
export const PER_METRE=8,ACROSS=256,SLOTS=1024,ROOM=3,REACH=15.5;
export const SOLE=Object.freeze({boot:0,shoe:1,paw:2,hoof:3,wheel:4});
const WIDE=ACROSS/2,TALL=WIDE+SLOTS*2/WIDE,MASK=ACROSS-1,HALF=.5/PER_METRE*1.4143;
/** how broad each sole is, as a share of its length, and how far round it something can be touched (its rim, the wall of a hole in snow, the grass beside it) */
const GIRTH=[.38,.38,1,1,.2],RIM=.075;
const byte=v=>v<=0?0:v>=1?255:Math.round(v*255),short=v=>Math.round(Math.max(-1,Math.min(1,v))*32767)&65535;

export function createTraceMap({scene=null}={}){
 const words=new Uint32Array(WIDE*TALL*4),floats=new Float32Array(words.buffer),piece=new Uint32Array(WIDE*WIDE*4),bounds=new Float64Array(SLOTS*6),engine=scene?.getEngine?.()??null;
 let texture=null,next=1,made=0,sent=0,word=0,round=1;   // word: goes up with every step that comes, goes or is moved
 if(scene){texture=new RawTexture(words,WIDE,TALL,Constants.TEXTUREFORMAT_RGBA_INTEGER,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_INTEGER);texture.name='look-traces';texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;}
 const inner=()=>texture?._texture;
 const cell=(cx,cz)=>(((cz&MASK)>>1)*WIDE+((cx&MASK)>>1))*4+(cx&1)+2*(cz&1);
 // Goes through the cells a sole touches: the box it stands in, turned as the foot is. add: puts the step into them, otherwise takes it out.
 function cells(slot,add){
  const b=slot*6,x=bounds[b],z=bounds[b+1],fx=bounds[b+2],fz=bounds[b+3],a=bounds[b+4],w=bounds[b+5],ex=Math.abs(fx)*a+Math.abs(fz)*w,ez=Math.abs(fz)*a+Math.abs(fx)*w;
  const x0=Math.floor((x-ex)*PER_METRE),x1=Math.floor((x+ex)*PER_METRE),z0=Math.floor((z-ez)*PER_METRE),z1=Math.floor((z+ez)*PER_METRE);
  for(let cz=z0;cz<=z1;cz++)for(let cx=x0;cx<=x1;cx++){
   const px=(cx+.5)/PER_METRE-x,pz=(cz+.5)/PER_METRE-z;if(Math.abs(px*fx+pz*fz)>a+HALF||Math.abs(px*fz-pz*fx)>w+HALF)continue;
   const i=cell(cx,cz),v=words[i];
   if(add){if((v&1023)!==slot&&((v>>>10)&1023)!==slot&&((v>>>20)&1023)!==slot)words[i]=((v<<10)|slot)&0x3fffffff;}
   else{const p=v&1023,q=(v>>>10)&1023,r=(v>>>20)&1023;if(p===slot)words[i]=q|(r<<10);else if(q===slot)words[i]=p|(r<<10);else if(r===slot)words[i]=p|(q<<10);}
  }
  send(x0>>1,x1>>1,z0>>1,z1>>1);
  word++;
 }
 // The piece of the map from..to (in twos of cells), cut where it goes over the edge.
 function send(x0,x1,z0,z1){
  if(!inner())return;
  for(let z=z0;z<=z1;){const row=z&(WIDE-1),deep=Math.min(z1-z+1,WIDE-row);
   for(let x=x0;x<=x1;){const col=x&(WIDE-1),wide=Math.min(x1-x+1,WIDE-col);let o=0;
    for(let r=0;r<deep;r++)for(let from=((row+r)*WIDE+col)*4,k=0;k<wide*4;k++)piece[o++]=words[from+k];
    engine.updateTextureData(inner(),piece,col,row,wide,deep);sent++;x+=wide;}
   z+=deep;}
 }
 const spot=slot=>(WIDE*WIDE+slot*2)*4;
 function hand(slot){if(!inner())return;const o=spot(slot);for(let i=0;i<8;i++)piece[i]=words[o+i];const at=slot*2;engine.updateTextureData(inner(),piece,at&(WIDE-1),WIDE+(at>>7),2,1);sent++;}
 function place(slot,x,z,fx,fz){
  const o=spot(slot),b=slot*6;floats[o]=x;floats[o+1]=z;words[o+2]=(short(fx)|(short(fz)<<16))>>>0;bounds[b]=x;bounds[b+1]=z;bounds[b+2]=fx;bounds[b+3]=fz;
 }
 return {
  texture,words,get word(){return word;},
  /** six numbers a step (none if the fifth is 0): the middle of its sole, which way it points, how far it reaches ahead and to the side: what lies in its cells and nowhere else is of it (for whoever draws only where somebody has trodden: ground-trodden.js) */
  bounds,get made(){return made;},get sent(){return sent;},
  /** A new step. x,z: the middle of the sole, fx,fz: which way it points (one long), kind: SOLE, long: metres, inner: 1 if the other foot stands to the side of (fz,-fx), -1 if to the other,
   *  deep: how hard it came down 0..1.6, run: 0..1, soft: how wet the ground was there 0..1, shoe: how wet the sole is 0..1, snow: metres of snow it stands in. earth, frost, now: the clocks (trace-part.js). Gives back its number. */
  put(x,z,fx,fz,kind,long,inner_,deep,run,soft,shoe,snow,earth,frost,now){
   const slot=next;next=next>=SLOTS-1?1:next+1;if(bounds[slot*6+4]>0)cells(slot,false);
   const o=spot(slot),b=slot*6;place(slot,x,z,fx,fz);bounds[b+4]=long*.5+RIM;bounds[b+5]=long*.5*GIRTH[kind]+RIM;
   words[o+3]=(byte(long/.64)|(kind<<8)|((inner_>0?1:0)<<12)|(byte(snow/.20)<<16)|(byte(run)<<24))>>>0;
   floats[o+4]=earth;floats[o+5]=frost;floats[o+6]=now;words[o+7]=(byte(deep/1.6)|(byte(soft)<<8)|(byte(shoe)<<16))>>>0;
   cells(slot,true);hand(slot);made++;return slot;
  },
  /** The same step a few centimetres on: the foot has come to rest. */
  move(slot,x,z,fx,fz){if(!(bounds[slot*6+4]>0))return;cells(slot,false);place(slot,x,z,fx,fz);cells(slot,true);hand(slot);},
  /** Takes one step away. */
  drop(slot){if(!(bounds[slot*6+4]>0))return;cells(slot,false);bounds[slot*6+4]=0;},
  /** Takes away whatever nobody can see any more, a few steps at each call: gone by its own clock (1 after it was made; what was trodden in snow goes with the snow: white=false), and dry, and the grass has got up (seconds). */
  tidy(earth,frost,now,white,seconds=32,many=8){
   for(let i=0;i<many;i++){round=round>=SLOTS-1?1:round+1;if(!(bounds[round*6+4]>0))continue;const o=spot(round),snow=((words[o+3]>>>16)&255)>5;if(now-floats[o+6]>=seconds&&(snow?!white||frost-floats[o+5]>=1:earth-floats[o+4]>=1))this.drop(round);}
  },
  /** which steps lie at a place, the newest first (for the tests) */
  at(x,z){const v=words[cell(Math.floor(x*PER_METRE),Math.floor(z*PER_METRE))];return [v&1023,(v>>>10)&1023,(v>>>20)&1023].filter(Boolean);},
  where:slot=>[bounds[slot*6],bounds[slot*6+1]],
  /** after the clocks were set back */
  back(earth,frost,now){for(let k=1;k<SLOTS;k++){const o=spot(k);floats[o+4]-=earth;floats[o+5]-=frost;floats[o+6]-=now;}if(texture)texture.update(words);},
  clear(){words.fill(0);bounds.fill(0);word++;next=1;if(texture)texture.update(words);},
  dispose(){texture?.dispose();texture=null;},
 };
}
