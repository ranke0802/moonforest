// A long skirt on a horse (user 2026-12-23: "치마는 천이야 … 천이 조금 말려올라가며 허벅지라인이 살짝 보이고 치마는 엉덩이 라인을 타고 자연스럽게
// 흘러내려야해", "치마가 요아힘이나 말을 관통하지 않게"). Eight stiff strips (skirt-legs.js) can hang and stride, but not lie over two thighs and a
// round rump. So the cloth was really let fall there once, over her seated legs, the saddle, the horse in all its paces and whoever sits before
// her (scripts/cast-rig/ride-skirt/), and where every corner came to rest is kept in ride-skirt.bin, for the saddle and for the seat behind it.
//
// Here the corners go there and back as she gets on and off. They are the model's own vertex buffers, written in place, so its ink hull, its
// shadow and its lighter copies (cast-lighter.js), which draw from the same buffers, go along. Written only while the weight changes: a ride costs nothing.
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {createSkirtFall} from './skirt-fall.js';

const WORD=0x32435243,SEATS=['saddle','behind'],STEP=1/128;
// File: word, corners of the mesh, corners of the skirt, size of one step of the places (metres), how many of the last indices close the
// skirt from within (a floor at the hem, a disc at the thighs: left out on the horse, where they would span it); then the skirt's own numbers in the mesh (u16),
// and per seat three i16 per corner (from where it hangs) and three i8 (its normal there).
export function readRideCloth(buffer){
 const head=new DataView(buffer);if(buffer.byteLength<20||head.getUint32(0,true)!==WORD)throw new Error('ride cloth: not one');
 const total=head.getUint32(4,true),count=head.getUint32(8,true),unit=head.getFloat32(12,true),floor=head.getUint32(16,true),pad=n=>(n+3)&~3;let at=20;
 const index=new Uint16Array(buffer,at,count),seats={};at+=pad(count*2);
 for(const name of SEATS){const move=new Int16Array(buffer,at,count*3);at+=pad(count*6);const normal=new Int8Array(buffer,at,count*3);at+=pad(count*3);seats[name]={move,normal};}
 return {total,count,unit,floor,index,seats};
}
// mesh: the one the skirt is part of. Null when it is another mesh than the file was made for.
// legs: her rods as she stands (skirt-fall.js).
export function createRideCloth(mesh,data,legs=[]){
 const places=mesh?.getVertexBuffer?.('position'),normals=mesh?.getVertexBuffer?.('normal'),engine=mesh?.getEngine?.();
 if(!places||!normals||mesh.getTotalVertices()!==data.total||places.byteStride!==12||places.byteOffset||normals.byteOffset)return null;
 const FLOAT=5126,BYTE=5120;if(places.type!==FLOAT||normals.type!==BYTE&&normals.type!==FLOAT)return null;
 const {index,count,unit}=data,wide=normals.type===BYTE?normals.byteStride:normals.byteStride/4,full=normals.type===BYTE?127:1;
 const hang=mesh.getVerticesData('position'),turned=mesh.getVerticesData('normal'),P=Float32Array.from(hang),N=normals.type===BYTE?new Int8Array(data.total*wide):new Float32Array(data.total*wide);
 for(let i=0;i<data.total;i++)for(let k=0;k<3;k++)N[i*wide+k]=normals.type===BYTE?Math.round(turned[i*3+k]*127):turned[i*3+k];
 let seat=null,weight=0,open=false;
 // The model and its ink hull, which draws the same list.
 const lists=[mesh,...mesh.getChildMeshes?.(true)??[]].filter(m=>m.geometry&&m.geometry===mesh.geometry&&m.subMeshes?.length===1).map(m=>m.subMeshes[0]);
 // A list that is not the whole mesh needs bounds of its own (SubMesh.getBoundingInfo), and the ink hull, drawn with the see-through things, is
 // sorted by them. Babylon makes them when the hull next moves; she may stand still when the skirt starts to fall, and the frame broke off
 // ("reading 'boundingSphere'", the deployed game on a real GPU, 2026-12-26). So they are made here.
 function bounded(list){if(list.getBoundingInfo())return;const whole=list.getMesh().getBoundingInfo();list.setBoundingInfo(new BoundingInfo(whole.minimum,whole.maximum,list.getMesh().getWorldMatrix()));}
 function opened(on){if(on===open)return;open=on;for(const list of lists){list.indexCount+=on?-data.floor:data.floor;bounded(list);}}
 function write(){
  opened(weight>0);
  const {move,normal}=data.seats[seat],w=weight,u=1-w;
  for(let n=0;n<count;n++){
   const i=index[n],a=n*3,p=i*3,q=i*wide;P[p]=hang[p]+move[a]*unit*w;P[p+1]=hang[p+1]+move[a+1]*unit*w;P[p+2]=hang[p+2]+move[a+2]*unit*w;
   const x=turned[p]*u+normal[a]/127*w,y=turned[p+1]*u+normal[a+1]/127*w,z=turned[p+2]*u+normal[a+2]/127*w,l=full/(Math.hypot(x,y,z)||1);N[q]=x*l;N[q+1]=y*l;N[q+2]=z*l;
  }
  engine.updateDynamicVertexBuffer(places.getBuffer(),P);engine.updateDynamicVertexBuffer(normals.getBuffer(),N);
 }
 // On the way between the two it falls (skirt-fall.js); made with the body, not at the horse's side.
 const fall=createSkirtFall(mesh,data,{hang,turned,legs});let falling=false;
 return {
  fall,get falling(){return falling;},
  // The net has moved: her corners over it. w: how far the seat has it.
  drop(name,w){seat=name;weight=Math.max(w,1e-4);falling=true;opened(true);fall.write(P,N,wide,full,w);engine.updateDynamicVertexBuffer(places.getBuffer(),P);engine.updateDynamicVertexBuffer(normals.getBuffer(),N);},
  // Without what closes the skirt from within, though it hangs (on a bench: skirt-legs.js perch).
  bare(on){if(!(weight>0)&&!falling)opened(on===true);},
  get seat(){return weight>0?seat:null;},get weight(){return weight;},places:P,
  // name: 'saddle' | 'behind' | null; to: 0 as it hangs .. 1 as it lies there.
  set(name,to=1){
   to=name?Math.max(0,Math.min(1,to)):0;if(falling){falling=false;fall.stop();if(to>0){seat=name;weight=to;write();return;}}if(!(to>0)){if(!(weight>0))return;weight=0;write();seat=null;return;}
   if(name===seat&&(to===weight||to<1&&Math.abs(to-weight)<STEP))return;seat=name;weight=to;write();
  },
 };
}
let file=null;
// The file, fetched once for the page; null when it does not come (she then rides in the skirt as it hangs).
export function loadRideCloth(url=new URL('./models/ride-skirt.bin',import.meta.url)){
 return file??=fetch(url).then(r=>{if(!r.ok)throw new Error('ride cloth '+r.status);return r.arrayBuffer();}).then(readRideCloth).catch(error=>{file=null;console.warn('[MoonForest 0.4]',error);return null;});
}
