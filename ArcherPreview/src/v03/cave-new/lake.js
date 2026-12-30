// The lake of the new cave as the painted water wants it (look/water-cave.js, look/water-shape.js poolSheet): one sheet over everything that lies lower than the water, with the small picture of
// depth and shore. The old cave had a pool an ellipse; here the ellipses run into one another, and two sheets on one height would be drawn twice.
import {LAKE,STEPS} from './plan.js';
import {fields,at,placeAt} from './fields.js';
const byte=v=>v<=0?0:v>=1?255:(v*255+.5)|0,clamp=(v,a,b)=>v<a?a:v>b?b:v;
export function lakeSheet({feet=[],cell=.25,deepest=1.2,near=.8}={}){
 const g=fields();let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z,rx,rz] of LAKE.shapes){x0=Math.min(x0,x-rx-1.5);x1=Math.max(x1,x+rx+1.5);z0=Math.min(z0,z-rz-1.5);z1=Math.max(z1,z+rz+1.5);}
 const W=Math.ceil((x1-x0)/cell/4)*4,H=Math.ceil((z1-z0)/cell/4)*4,data=new Uint8Array(W*H*4),positions=[],uvs=[],indices=[],points=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=x0+(i+.5)*cell,z=z0+(j+.5)*cell,o=(j*W+i)*4,shore=-at(g.lake,x,z);let meet=shore;for(const s of STEPS){const k=Math.pow(Math.pow(Math.abs(x-s[0])/s[2],4)+Math.pow(Math.abs(z-s[1])/s[3],4),.25);meet=Math.min(meet,(k-1.12)*Math.min(s[2],s[3]));}
  let fx=0,fz=0;for(const f of feet){const dx=x-f.x,dz=z-f.z,d=Math.sqrt(dx*dx+dz*dz);if(d<7&&Math.abs((f.y??0)-LAKE.level)<.4){const q=(1-d/7)/Math.max(.4,d);fx+=dx*q;fz+=dz*q;}}
  data[o]=byte(clamp(.35+shore*.55,0,2.6)*(shore>0?1:0)/deepest);data[o+1]=byte(meet/near);data[o+2]=byte(.5+.5*clamp(fx,-1,1));data[o+3]=byte(.5+.5*clamp(fz,-1,1));
 }
 // squares of two metres, as many as touch the water
 const s=2,map=new Map(),put=(i,j)=>{const key=i*1000+j;if(!map.has(key)){map.set(key,positions.length/3);const x=x0+i*s,z=z0+j*s;positions.push(x,LAKE.level,z);uvs.push((x-x0)/cell/W,(z-z0)/cell/H);}return map.get(key);};
 for(let j=0;j*s<z1-z0;j++)for(let i=0;i*s<x1-x0;i++){let wet=false;for(let v=0;v<=2&&!wet;v++)for(let u=0;u<=2;u++)if(at(g.lake,x0+(i+u/2)*s,z0+(j+v/2)*s)<.9){wet=true;break;}if(!wet)continue;const a=put(i,j),b=put(i+1,j),c=put(i,j+1),d=put(i+1,j+1);indices.push(a,c,b,b,c,d);const x=x0+(i+.5)*s,z=z0+(j+.5)*s;if((i+j)%2===0&&at(g.lake,x,z)<-.3)points.push({x,y:LAKE.level,z});}
 return {width:W,height:H,data,positions,uvs,indices,points,deepest,near};
}
export const overLake=(x,z)=>placeAt(x,z).lake<0;
