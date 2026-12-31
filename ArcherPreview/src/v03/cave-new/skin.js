// What lies in the skin of the rock beside its shape, a word for every point, for the paint to work with (rock-material.js):
//  light  4 bytes: the light that falls there (its root, red green blue) and how open the place is (dark in the clefts)
//  kind   4 bytes: wet, green (moss and roots), floor (0 wall .. 1 lies flat beside the ground one walks on), gravel (along the walls, by the water)
//  tint   4 bytes: the stone's own colour, linear, times TINT_SCALE: the zones' colours (paint.js TONES) run into one another over some metres, so no line is seen where one ends; old leaves (by the mouth)
//  (what gives way to the lens, dripstones and hanging roots, carries its length in the last two bytes of `kind` and its sort in the last of `way`: give-way.js)
//  way    4 bytes: where most of the light comes from (0..255 for -1..1, the shorter the more it comes from everywhere); flow: 255 stone that ran and has no joints (dripstone, columns), 128 made by people (its tint is half as bright as it should be), 50 a step of the stair (no water stands on it)
// No engine here: worked out in the worker or in slices, right after rock.js.
import {columnAt,rockAt} from './rock.js';
import {lightAt} from './light.js';
import {fields,at,brookAt} from './fields.js';
import {ROOMS,WAYS,BROOK,BOULDERS,BROKEN,PILLARS,PLATES,before} from './plan.js';
import {TONES,TINT_SCALE} from './paint.js';
import {markGiving} from './give-way.js';
import {TABLE} from './things.js';
export const ZONES=Object.freeze(['mouth','roots','mana','mine','cell','lake','hall','dawn','wood']);
const ZONE={mouth:0,throat:0,balcony:0,pocket:1,roots:1,crack:1,ledge:1,mana:2,'mana-nook':2,'mana-spring':2,lip:2,mine:3,lab:3,drain:3,cell:4,slit:5,shore:5,back:5,stair:5,hall:6,'hall-west':6,'hall-east':6,dawn:7};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},byte=v=>Math.round(Math.max(0,Math.min(1,v))*255);
const seg=[];for(const r of ROOMS)seg.push({x0:r.x,z0:r.z,x1:r.x,z1:r.z,r:Math.min(r.rx,r.rz)*.9,zone:ZONE[r.id]});for(const w of WAYS)for(let i=1;i<w.line.length;i++){const a=w.line[i-1],b=w.line[i];seg.push({x0:a[0],z0:a[1],x1:b[0],z1:b[1],r:(a[3]+b[3])/2,zone:ZONE[w.id]});}
// How much moss a zone has, and how wet it is by itself.
const MOSS=Object.freeze([.80,1,.62,.10,.06,.42,.12,.50,.3]),WET=Object.freeze([.34,.62,.56,.30,.10,.52,.20,.16,.27]),near=new Float64Array(9);
// Where something stands on the floor: middle, how wide, how dark it is at its foot.
const FEET=[...BOULDERS.map(b=>[b.x,b.z,(b.wide+b.deep)*.52,.62]),...Object.values(BROKEN).flatMap(f=>f.drum?[[f.drum[0],f.drum[1],(f.drum[3]+f.drum[4])*.55,.60]]:[]),...PILLARS.map(p=>[p.x,p.z,p.r*1.10,.50]),...PLATES.map(([x,z])=>[x,z,.74,.55]),[TABLE.x,TABLE.z,.62,.52]];
const DEN=before(BOULDERS[1],.9);
/** The zones round a place: the nearest, and what of each its stone has (they run into one another). */
export function zonesAt(x,z,out={}){
 near.fill(1e9);let best=0,d=1e9;for(const s of seg){const dx=s.x1-s.x0,dz=s.z1-s.z0,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-s.x0)*dx+(z-s.z0)*dz)/l)):0,e=Math.sqrt((x-s.x0-dx*t)**2+(z-s.z0-dz*t)**2)-s.r;if(e<near[s.zone])near[s.zone]=e;if(e<d){d=e;best=s.zone;}}
 let r=0,g=0,b=0,m=0,q=0,w=0;const at=Math.max(d,-1.5);for(let i=0;i<9;i++){const e=(Math.max(near[i],-1.5)-at)/1.7;if(e>7)continue;const k=Math.exp(-e),c=TONES.stone[i];r+=c[0]*k;g+=c[1]*k;b+=c[2]*k;m+=MOSS[i]*k;q+=WET[i]*k;w+=k;}
 out.zone=best;out.r=r/w;out.g=g/w;out.b=b/w;out.moss=m/w;out.wet=q/w;return out;
}
export const zoneAt=(x,z)=>zonesAt(x,z).zone;
// Smooth 2D zone lookup (5 floats per cell on a 0.8 m grid): identical smooth transition across zones without 225,000 per-vertex segment scans.
const ZMIN=-60,ZSTEP=.8,ZN=166;
let zoneGrid=null;
function sampleZone(x,z,out){
 if(!zoneGrid){
  zoneGrid=new Float32Array(ZN*ZN*5);const tmp={};
  for(let j=0;j<ZN;j++)for(let i=0;i<ZN;i++){zonesAt(ZMIN+i*ZSTEP,ZMIN+j*ZSTEP,tmp);const k=(j*ZN+i)*5;zoneGrid[k]=tmp.r;zoneGrid[k+1]=tmp.g;zoneGrid[k+2]=tmp.b;zoneGrid[k+3]=tmp.moss;zoneGrid[k+4]=tmp.wet;}
 }
 let u=(x-ZMIN)/ZSTEP,v=(z-ZMIN)/ZSTEP;if(u<0||v<0||u>=ZN-1||v>=ZN-1)return zonesAt(x,z,out);
 const i=u|0,j=v|0,a=u-i,b=v-j,a1=1-a,b1=1-b,k00=(j*ZN+i)*5,k10=k00+5,k01=k00+ZN*5,k11=k01+5;
 const w00=a1*b1,w10=a*b1,w01=a1*b,w11=a*b,g=zoneGrid;
 out.r=g[k00]*w00+g[k10]*w10+g[k01]*w01+g[k11]*w11;
 out.g=g[k00+1]*w00+g[k10+1]*w10+g[k01+1]*w01+g[k11+1]*w11;
 out.b=g[k00+2]*w00+g[k10+2]*w10+g[k01+2]*w01+g[k11+2]*w11;
 out.moss=g[k00+3]*w00+g[k10+3]*w10+g[k01+3]*w01+g[k11+3]*w11;
 out.wet=g[k00+4]*w00+g[k10+4]*w10+g[k01+4]*w01+g[k11+4]*w11;
 return out;
}
/** floor: this is the ground one walks on. wood: {from, to}: the vertices that are roots. */
export function* growSkin({positions,normals,indices,wood=null,shade=null,own=0,columns=null,stones=null,blocks=null,things=null,ferns=null,steps=null,gives=null},{floor=false}={}){
 const n=positions.length/3,light=new Uint8Array(n*4),kind=new Uint8Array(n*4),tint=new Uint8Array(n*4),way=new Uint8Array(n*4),Z={},mid=new Float32Array(n*3),count=new Uint16Array(n),c={},rgb=[0,0,0,0,0,0],g=fields();
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){const a=indices[i+k]*3,b=indices[i+(k+1)%3];mid[b*3]+=positions[a];mid[b*3+1]+=positions[a+1];mid[b*3+2]+=positions[a+2];count[b]++;}
 yield 0;
 for(let i=0;i<n;i++){
  const o=i*3,q=i*4,x=positions[o],y=positions[o+1],z=positions[o+2],nx=normals[o],ny=normals[o+1],nz=normals[o+2];
  // clefts of a stone's size from the skin itself, the great corners from the field
  const m=count[i]||1,cleft=((mid[o]/m-x)*nx+(mid[o+1]/m-y)*ny+(mid[o+2]/m-z)*nz)/.62;
  const h=at(g.height,x,z),d=at(g.floor,x,z),lies=floor?1:smooth(.55,.9,ny)*smooth(1.4,.2,Math.abs(y-h))*smooth(2.4,.4,d);
  let open=1;for(const r of [1.2,3]){columnAt(x+nx*r,z+nz*r,c);open-=Math.max(0,r-rockAt(c,y+ny*r,true,true))/r*.24;}
  // (the rim of the rock beside the floor is as open as the floor: else the line where the two meshes meet is seen)
  open=Math.max(.34,Math.min(1,shade?open*shade[i]:open-Math.max(-.10,Math.min(.34,cleft*1.05))*(floor?1:1-lies)));
  // (whatever stands on the ground keeps the light from the ground at its foot - only there: its own top looks up as well)
  if(ny>.6&&y<h+.18)for(let k=0;k<FEET.length;k++){const f=FEET[k],dx=x-f[0],dz=z-f[1];if(dx>3||dx<-3||dz>3||dz<-3)continue;const e=Math.sqrt(dx*dx+dz*dz)/f[2];if(e<1.8)open*=1-f[3]*smooth(1.8,.95,e);}
  const block=blocks!==null&&i>=blocks.from&&i<blocks.to;lightAt(x,y,z,nx,ny,nz,rgb,block?.56:.34/* (the flanks of a block between two lit walls: what they throw back) */);for(let k=0;k<3;k++)light[q+k]=byte(Math.sqrt(rgb[k]*(.35+.65*open)));light[q+3]=byte(open);for(let k=0;k<3;k++)way[q+k]=byte(.5+.5*rgb[3+k]);way[q+3]=own&&i>=own&&i<(columns?.to??Infinity)?255:steps!==null&&i>=steps?50:0;
  const lake=at(g.lake,x,z),low=lake<4?smooth(3.2,.3,y)*smooth(4,.5,lake):0,brook=Math.sqrt((x-BROOK.line[2][0])**2+(z-BROOK.line[2][1])**2)<18?smooth(5,1.5,y-h)*.5:0;sampleZone(x,z,Z);
  // (dry where somebody sleeps: the bear before his stone)
  const dry=smooth(2.6,1.7,Math.hypot(x-DEN[0],z-DEN[1]));
  // (down the right side of the moonlight stair a little water runs)
  const down=z<4.4&&z>-16&&x>31&&x<38?smooth(1.35,.45,Math.abs(x-34.5-.30*Math.sin(z*.8))):0,flat=smooth(.55,.85,ny),gravel=flat*Math.max(smooth(-2.3,-.1,d)*.86,lake<3.2?smooth(3.2,.2,lake)*.8:0,brook?smooth(3.4,1.1,brookAt(x,z)?.d??9)*.8:0),leaves=flat*Math.max(smooth(18,5,Math.hypot(x-40.6,z-49.6)),smooth(9,2.5,Math.hypot(x-57,z+26.4))*.7);
  kind[q]=byte(Math.max(low,brook,Z.wet,down)*(1-.96*dry));kind[q+1]=byte(smooth(.15,.75,ny)*Z.moss);kind[q+2]=byte(lies);kind[q+3]=byte(down?0:gravel);
  tint[q]=byte(Z.r*TINT_SCALE);tint[q+1]=byte(Z.g*TINT_SCALE);tint[q+2]=byte(Z.b*TINT_SCALE);tint[q+3]=byte(down?0:leaves);
  if(wood&&i>=wood.from&&i<wood.to){kind[q]=70;kind[q+1]=ny>.4?90:0;kind[q+2]=0;kind[q+3]=0;tint[q+3]=0;way[q+3]=0;for(let k=0;k<3;k++)tint[q+k]=byte(TONES.stone[8][k]*TINT_SCALE);}
  // what people made has its own colour and no beds in it
  // (loose stones and the blocks of the two breaches: no gravel and no leaves are painted on them)
  if(block||stones&&i>=stones.from&&i<stones.to){kind[q+2]=0;kind[q+3]=0;tint[q+3]=0;kind[q+1]*=.42;/* (moss is almost black in the light of the crystals: a carpet of it on a block looks like a shadow) */}
  const own3=things&&i>=things.from&&i<things.to?things:ferns&&i>=ferns.from?ferns:null;
  if(own3){const o3=(i-own3.from)*3;for(let k=0;k<3;k++)tint[q+k]=byte(own3.tint[o3+k]*TINT_SCALE*.5);tint[q+3]=0;kind[q]=kind[q+1]=kind[q+2]=kind[q+3]=0;way[q+3]=128;}
  if(i%700===699)yield i/n;
 }
 markGiving(gives,kind,way);return {light,kind,tint,way};
}
