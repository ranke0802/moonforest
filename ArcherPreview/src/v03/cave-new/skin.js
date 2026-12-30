// What lies in the skin of the rock beside its shape, a word for every point, for the paint to work with (rock-material.js):
//  light  4 bytes: the light that falls there (its root, red green blue) and how open the place is (dark in the clefts)
//  kind   4 bytes: wet, green (moss and roots), floor (0 wall .. 1 lies flat beside the ground one walks on), zone (ZONES[value])
// No engine here: worked out in the worker or in slices, right after rock.js.
import {columnAt,rockAt} from './rock.js';
import {lightAt} from './light.js';
import {fields,at} from './fields.js';
import {ROOMS,WAYS,BROOK} from './plan.js';
export const ZONES=Object.freeze(['mouth','roots','mana','mine','cell','lake','hall','dawn','wood']);
const ZONE={mouth:0,throat:0,balcony:0,pocket:1,roots:1,crack:1,ledge:1,mana:2,'mana-nook':2,'mana-spring':2,lip:2,mine:3,lab:3,drain:3,cell:4,slit:5,shore:5,back:5,stair:5,hall:6,'hall-west':6,'hall-east':6,dawn:7};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},byte=v=>Math.round(Math.max(0,Math.min(1,v))*255);
const seg=[];for(const r of ROOMS)seg.push({x0:r.x,z0:r.z,x1:r.x,z1:r.z,r:Math.min(r.rx,r.rz)*.9,zone:ZONE[r.id]});for(const w of WAYS)for(let i=1;i<w.line.length;i++){const a=w.line[i-1],b=w.line[i];seg.push({x0:a[0],z0:a[1],x1:b[0],z1:b[1],r:(a[3]+b[3])/2,zone:ZONE[w.id]});}
export function zoneAt(x,z){let best=0,d=1e9;for(const s of seg){const dx=s.x1-s.x0,dz=s.z1-s.z0,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-s.x0)*dx+(z-s.z0)*dz)/l)):0,e=Math.sqrt((x-s.x0-dx*t)**2+(z-s.z0-dz*t)**2)-s.r;if(e<d){d=e;best=s.zone;}}return best;}
/** floor: this is the ground one walks on. wood: {from, to}: the vertices that are roots. */
export function* growSkin({positions,normals,indices,wood=null},{floor=false}={}){
 const n=positions.length/3,light=new Uint8Array(n*4),kind=new Uint8Array(n*4),mid=new Float32Array(n*3),count=new Uint16Array(n),c={},rgb=[0,0,0],g=fields();
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){const a=indices[i+k]*3,b=indices[i+(k+1)%3];mid[b*3]+=positions[a];mid[b*3+1]+=positions[a+1];mid[b*3+2]+=positions[a+2];count[b]++;}
 yield 0;
 for(let i=0;i<n;i++){
  const o=i*3,q=i*4,x=positions[o],y=positions[o+1],z=positions[o+2],nx=normals[o],ny=normals[o+1],nz=normals[o+2];
  // clefts of a stone's size from the skin itself, the great corners from the field
  const m=count[i]||1,cleft=((mid[o]/m-x)*nx+(mid[o+1]/m-y)*ny+(mid[o+2]/m-z)*nz)/.62;
  let open=1;for(const r of [1.2,3]){columnAt(x+nx*r,z+nz*r,c);open-=Math.max(0,r-rockAt(c,y+ny*r,true))/r*.24;}
  open=Math.max(.34,Math.min(1,open-Math.max(-.10,Math.min(.34,cleft*1.05))));
  lightAt(x,y,z,nx,ny,nz,rgb);for(let k=0;k<3;k++)light[q+k]=byte(Math.sqrt(rgb[k]*(.35+.65*open)));light[q+3]=byte(open);
  const h=at(g.height,x,z),d=at(g.floor,x,z),lake=at(g.lake,x,z),low=lake<4?smooth(3.2,.3,y)*smooth(4,.5,lake):0,brook=Math.sqrt((x-BROOK.line[2][0])**2+(z-BROOK.line[2][1])**2)<18?smooth(5,1.5,y-h)*.5:0,zone=zoneAt(x,z);
  kind[q]=byte(Math.max(low,brook,zone===1?.35:0,zone===5?.3:0));
  kind[q+1]=byte(smooth(.25,.8,ny)*(zone<=1?1:zone===2?.75:zone===5?.45:zone===7?.6:.15));
  kind[q+2]=floor?255:byte(smooth(.55,.9,ny)*smooth(1.4,.2,Math.abs(y-h))*smooth(2.4,.4,d));kind[q+3]=zone;
  if(wood&&i>=wood.from&&i<wood.to){kind[q]=70;kind[q+1]=ny>.4?90:0;kind[q+2]=0;kind[q+3]=8;}
  if(i%700===699)yield i/n;
 }
 return {light,kind};
}
