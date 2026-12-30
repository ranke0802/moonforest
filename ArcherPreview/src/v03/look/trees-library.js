// What was grown beforehand (scripts/look-trees/bake.mjs) and painted (scripts/look-trees/paint.py), as the page reads it.
//   look/files/trees.bin    deflated: 'MFT3', a JSON text (which shape begins where), then half floats: all cards, all wood
//   look/files/leaves.webp  the painted cells: every cell twice side by side, first tone/leaf/thickness as red/green/blue, then the outline as grey
// Pure arithmetic but for the picture (needs a canvas). Lifetime: readLibrary() gives plain arrays; trees-draw.js puts them on the graphics chip and lets go of them.
import {CARD,PATCH,PATCH_POINTS} from './trees-grow.js';
import {pieceNow,turn} from './turns.js';
export const CELL_SIZE=256,CELLS_ACROSS=4,TEXTURE_WIDTH=1024,CARDS_A_ROW=256,PATCHES_A_ROW=17;
const F32=new Float32Array(1),I32=new Int32Array(F32.buffer);
export function toHalf(value){
 F32[0]=value;const x=I32[0],sign=(x>>16)&0x8000;let m=(x>>12)&0x07ff;const e=(x>>23)&0xff;
 if(e<103)return sign;if(e>142)return sign|0x7c00;if(e<113){m|=0x0800;return sign|((m>>(114-e))+((m>>(113-e))&1));}
 return (sign|((e-112)<<10)|(m>>1))+(m&1);
}
export function fromHalf(h){const s=h&0x8000?-1:1,e=(h>>10)&31,m=h&1023;return e===0?s*m*5.9604644775390625e-8:e===31?s*Infinity:s*Math.pow(2,e-25)*(1024+m);}
// Steps no eye tells apart, so that the file stays small: metres in 3 mm (wood) and 8 mm (leaves), ways in a hundredth, shade in a thirtieth.
const STEP_WOOD=[320,320,320,40,96,96,128,128,128,128,32,256],STEP_CARD=[128,128,128,128,64,64,64,64,64,64,48,64,64,64,64,32];
/** shapes: [{name,kind,dress,bark,...,cards:Float32Array,wood:[all of it, its first part: stem and limbs, the first of that: stem and thick limbs]}] -> the bytes before they are deflated (bake.mjs does that): 'MFT3', length of a JSON text, the text,
 *  then the half floats of all cards and all wood, one number of every bunch or point after the other, each as its difference from the one before, low bytes first. */
export function packLibrary(shapes){
 let c=0,w=0;const rows=[];
 for(const s of shapes){const {cards,twigs,wood,...rest}=s,from=wood.map(list=>[w/PATCH,list.length/PATCH]);w+=wood[0].length;rows.push({...rest,c0:c/CARD,cn:cards.length/CARD,wood:from});c+=cards.length;}
 // what they wear in winter stands behind all leaves (w0: number of its first bunch, wn: how many)
 shapes.forEach((s,i)=>{const n=s.twigs?.length??0;if(n){rows[i].w0=c/CARD;rows[i].wn=n/CARD;c+=n;}});
 const text=new TextEncoder().encode(JSON.stringify({cards:c/CARD,patches:w/PATCH,shapes:rows})),out=new Uint8Array(8+text.length+(c+w)*2);
 out.set([77,70,84,51]);new DataView(out.buffer).setUint32(4,text.length,true);out.set(text,8);let at=8+text.length;
 const lay=(lists,each,steps)=>{for(let k=0;k<each;k++)for(const shift of [0,8]){let last=0;for(const list of lists)for(let i=k;i<list.length;i+=each){
  // the cell number and the bunch's own chance share one number: the cell must stay whole
  const v=toHalf(Math.round(list[i]*steps[k])/steps[k]),d=(v-last)&0xffff;last=v;out[at++]=(d>>shift)&255;}}};
 lay([...shapes.map(s=>s.cards),...shapes.map(s=>s.twigs??[])],CARD,STEP_CARD);lay(shapes.map(s=>s.wood[0]),PATCH/PATCH_POINTS,STEP_WOOD);return out;
}
/** Work in slices: `await pace()` between two steps gives the frame back once four milliseconds are gone (behind a loading picture more, turns.js). Everything the trees prepare goes through one of these, so no frame waits for them. */
export function createPace(most=0,now=()=>performance.now()){let from=now(),rests=0,worst=0,busy=0;const pace=async()=>{const spent=now()-from;if(spent<(most||pieceNow()))return;busy+=spent;worst=Math.max(worst,spent);rests++;await turn();from=now();};
 // after a wait for something else (the net, a picture being unpacked elsewhere): that time was nobody's work
 pace.fresh=()=>{from=now();};pace.inspect=()=>({rests,worst:+worst.toFixed(1),busy:+busy.toFixed(1)});return pace;}
const inflate=async bytes=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
export async function readLibrary(packed,pace=async()=>{}){
 const bytes=await inflate(packed);pace.fresh?.();if(bytes[0]!==77||bytes[1]!==70||bytes[2]!==84||bytes[3]!==51)throw new Error('look: trees.bin is not what it should be');
 const long=new DataView(bytes.buffer,bytes.byteOffset,8).getUint32(4,true),info=JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+long))),half=new Uint16Array(info.cards*CARD+info.patches*PATCH);let at=8+long;
 const lift=async(from,n,each)=>{for(let k=0;k<each;k++){const low=at,high=at+n;at+=n*2;let last=0;for(let i=0;i<n;i++){last=(last+(bytes[low+i]|bytes[high+i]<<8))&0xffff;half[from+i*each+k]=last;}await pace();}};
 await lift(0,info.cards,CARD);await lift(info.cards*CARD,info.patches*PATCH_POINTS,PATCH/PATCH_POINTS);
 return {shapes:info.shapes,cards:half.subarray(0,info.cards*CARD),wood:half.subarray(info.cards*CARD),cardCount:info.cards,patchCount:info.patches};
}
/** One painted cell out of the picture's own pixels (RGBA rows, two halves a cell), upright, the outline as its fourth number. from: the row of cells the pixels begin with. */
export function unpackCell(pixels,width,layer,out,from=0){
 const n=CELL_SIZE,X=(layer%CELLS_ACROSS)*n*2,Y=(Math.floor(layer/CELLS_ACROSS)-from)*n;
 for(let y=0;y<n;y++){let a=((Y+y)*width+X)*4,edge=a+n*4,to=(layer*n+(n-1-y))*n*4;for(let x=0;x<n;x++,a+=4,edge+=4,to+=4){out[to]=pixels[a];out[to+1]=pixels[a+1];out[to+2]=pixels[a+2];out[to+3]=pixels[edge];}}
}
export function unpackCells(pixels,width,height){const layers=height/CELL_SIZE*CELLS_ACROSS,data=new Uint8Array(layers*CELL_SIZE*CELL_SIZE*4);for(let l=0;l<layers;l++)unpackCell(pixels,width,l,data);return {data,layers};}
export async function loadBytes(ctx,name){
 const own=globalThis.__lookBytes?.(name);if(own)return own;
 const answer=await fetch(ctx.asset(name));if(!answer.ok)throw new Error('look: '+name+' '+answer.status);return new Uint8Array(await answer.arrayBuffer());
}
/** A picture, unpacked beside this thread (drawn from an image element, the browser unpacks it a second time, right here: a third of a second for each of the two, measured 2026-12-30). Where a page may not fetch, the element does it. */
export async function loadPicture(ctx,name){
 if(typeof createImageBitmap==='function')try{const own=globalThis.__lookBytes?.(name),blob=own?new Blob([own]):await (await fetch(ctx.asset(name))).blob();return await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}catch{/* forbidden here */}
 const image=new Image();image.decoding='async';image.src=ctx.asset(name);await image.decode();return image;
}
export async function loadCells(ctx,name='leaves.webp',pace=async()=>{}){
 const image=await loadPicture(ctx,name);pace.fresh?.();
 // a row of cells at a time: the canvas is never larger than that
 const n=CELL_SIZE,width=image.naturalWidth||image.width,rows=(image.naturalHeight||image.height)/n,layers=rows*CELLS_ACROSS,data=new Uint8Array(layers*n*n*4),canvas=document.createElement('canvas');canvas.width=width;canvas.height=n;const c=canvas.getContext('2d',{willReadFrequently:true});
 for(let r=0;r<rows;r++){c.drawImage(image,0,-r*n);const px=c.getImageData(0,0,width,n).data;await pace();for(let k=0;k<CELLS_ACROSS;k++){unpackCell(px,width,r*CELLS_ACROSS+k,data,r);await pace();}}
 canvas.width=canvas.height=0;image.close?.();return {data,layers};
}
