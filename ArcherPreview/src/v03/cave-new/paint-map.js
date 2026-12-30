// The light of the new cave for everything that is not its own stone - the models that stand in it, the water - as the small picture from above the old cave had (cave-painted-light-runtime.js
// reads it: red green blue linear light at a man's knee, alpha the height of the floor). Out of the same list of lights as the rock (light.js), so a crate stands in the same light as the wall behind it.
import {fields,at} from './fields.js';
import {lightAt} from './light.js';
const WIDTH=128,HEIGHT=128,RECT=Object.freeze([-72,-72,144,144]),LOW=-8,HIGH=24;
let made=null;
export function* growPaintedMap(){
 if(made)return made;const g=fields(),data=new Uint8Array(WIDTH*HEIGHT*4),rgb=[0,0,0],byte=v=>Math.round(Math.max(0,Math.min(1,v))*255);
 for(let j=0;j<HEIGHT;j++){for(let i=0;i<WIDTH;i++){
  const x=RECT[0]+(i+.5)*RECT[2]/WIDTH,z=RECT[1]+(j+.5)*RECT[3]/HEIGHT,k=(j*WIDTH+i)*4,air=at(g.air,x,z),floor=at(g.floor,x,z)<1?at(g.height,x,z):at(g.low,x,z);
  if(air<2.2)lightAt(x,floor+.8,z,0,0,0,rgb,1);else{rgb[0]=.03;rgb[1]=.042;rgb[2]=.08;}
  for(let c=0;c<3;c++)data[k+c]=byte(rgb[c]*1.15);data[k+3]=byte((floor-LOW)/(HIGH-LOW));
 }if(j%8===7)yield j;}
 return made??=Object.freeze({data,width:WIDTH,height:HEIGHT,rect:RECT,emitters:Object.freeze([]),stats:Object.freeze({newCave:true}),floorMin:LOW,floorMax:HIGH});
}
export function adoptPaintedMap(map){made??=map;}
export function paintedMap(){if(!made){const run=growPaintedMap();let r=run.next();while(!r.done)r=run.next();}return made;}
