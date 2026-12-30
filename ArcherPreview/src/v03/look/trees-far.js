// The far tree: under some 160 pixels of height a tree is drawn as one picture of itself, seen from the nearest of eight sides. The pictures are taken beforehand from the very same bunches and limbs
// (scripts/look-trees/far.mjs) and hold no colour, only light and shade, outline, and which way each place looks; season, hour and weather are laid on when it is drawn (trees-glsl.js farFragment).
// Where each picture lies on the page is worked out here from the list of shapes, by the baker and by the game alike.
// Lifetime: loadFar() gives plain arrays; trees-draw.js puts them on the graphics chip.
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {loadPicture} from './trees-library.js';
export const SIDES=8,PAGE=2048,UNDER=.10;
// Empty texels between two pictures: in the smaller copies of the page neighbours run into each other.
const APART=2;
// Texels from the foot to the top of its picture (steps of eight); kinds that are not here stay what they are at every distance.
export const TALL=Object.freeze({oak:96,lime:96,birch:96,birches:96,beech:96,cherry:88,fir:112,sick:80,dead:72,young:64,bush:32});
/** For every shape: {tall, half (m across from the stem, at size 1), wide (texels), at:[x,y]×8}, or null. And how high the page is. */
export function farLayout(shapes,page=PAGE){
 const list=[];let x=0,y=0,row=0;
 // tall ones first, so that the rows fill up
 const order=shapes.map((s,i)=>i).filter(i=>TALL[shapes[i].kind]).sort((a,b)=>TALL[shapes[b].kind]-TALL[shapes[a].kind]||a-b);
 for(const i of order){
  const s=shapes[i],tall=TALL[s.kind],px=tall/(s.top+UNDER),wide=2*Math.ceil(s.reach*px+1.5),at=[];
  for(let k=0;k<SIDES;k++){if(x+wide>page){x=0;y+=row;row=0;}at.push([x,y]);x+=wide+APART;row=Math.max(row,tall+APART);}
  list[i]={tall,wide,half:wide*.5/px,at};
 }
 for(let i=0;i<shapes.length;i++)list[i]??=null;
 return {list,width:page,height:Math.ceil((y+row)/8)*8};
}
/** Which side of a tree turned by yaw one sees from (dx,dz) away from it: 0..8, not yet a whole number. */
export const sideOf=(dx,dz,yaw)=>{const a=(Math.atan2(dx,dz)-yaw)/(2*Math.PI);return (a-Math.floor(a))*SIDES;};
/** look/files/far.webp (and far-winter.webp, laid out alike: what stands bare in winter is taken with its twigs, and its second number is how much of a place is covered): three grey pages one under the other: light and shade, outline, and (half as wide and high, side by side) the two numbers of the way each place looks. */
export async function loadFar(ctx,layout,name='far.webp',pace=async()=>{}){
 const image=await loadPicture(ctx,name);pace.fresh?.();
 const W=layout.width,H=layout.height,strip=64;if((image.naturalWidth||image.width)!==W||(image.naturalHeight||image.height)!==H*2.5)throw new Error('look: '+name+' does not belong to these trees');
 const shade=new Uint8Array(W*H*2),way=new Uint8Array(W*H/2),canvas=document.createElement('canvas');canvas.width=W;canvas.height=strip;const c=canvas.getContext('2d',{willReadFrequently:true});
 for(let y=0;y<H*2.5;y+=strip){
  const n=Math.min(strip,H*2.5-y);c.clearRect(0,0,W,strip);c.drawImage(image,0,-y);const px=c.getImageData(0,0,W,n).data;
  for(let j=0;j<n;j++){const r=y+j,from=j*W*4;
   if(r<H*2){let to=(r<H?r:r-H)*W*2+(r<H?0:1);for(let i=0;i<W;i++,to+=2)shade[to]=px[from+i*4];}
   else{let to=(r-H*2)*W;for(let i=0;i<W/2;i++,to+=2){way[to]=px[from+i*4];way[to+1]=px[from+(i+W/2)*4];}}}
  await pace();
 }
 canvas.width=canvas.height=0;image.close?.();return {shade,way,width:W,height:H};
}
export function farTextures(scene,far){
 const make=(data,w,h,name)=>{const t=new RawTexture(data,w,h,Constants.TEXTUREFORMAT_RG,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE);t.name=name;t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;return t;};
 return {shade:make(far.shade,far.width,far.height,'look-trees-far'),way:make(far.way,far.width/2,far.height/2,'look-trees-far-way'),bytes:Math.round((far.shade.byteLength+far.way.byteLength)*4/3)};
}
/** One tree's eight pictures from one page into another (both of the same layout). */
export function farCopy(layout,i,from,to){
 const L=layout.list[i],W=layout.width;if(!L)return;
 for(const [x,y] of L.at){for(let j=0;j<L.tall;j++){const o=((y+j)*W+x)*2;to.shade.set(from.shade.subarray(o,o+L.wide*2),o);}
  for(let j=0;j<L.tall/2;j++){const o=((y/2+j)*(W/2)+x/2)*2;to.way.set(from.way.subarray(o,o+L.wide),o);}}
}
/** The other page into the same textures: nothing more is needed on the chip for winter. */
export function farTurn(page,far){page.shade.update(far.shade);page.way.update(far.way);}
