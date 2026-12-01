// The placement identity survives geometry streaming, quality switches and editor overrides.
export const destructionMaps=new Set(['village','great-plains','monster-forest','witch-cave']);

// Permanent cavern geometry owns the cave sight, camera and navigation surfaces.
const caveShellAsset=/^cave-(?:0[123467]-|s0[13]-|derived-laboratory-rock$)/;
export function caveRockFace(p,asset=p?.asset,id=p?.id){
 if(!p||id==='v03-fractured-crosscut-wall')return false;
 return !!(p.outerMass||p.rockShoulder||p.outerCanopy||p.foundation||p.spillway||p.laboratoryStructure||p.naturalSupport||
  p.kind==='wall'||p.dressingRole==='shoulder'||p.dressingRole?.startsWith('laboratory-')||
  /^cave-natural-(?:wall|lab-(?:wall|panel))-/.test(id)||caveShellAsset.test(asset)||asset==='forest-06-witch-cave-mouth');
}

export function placementKind(record){
 const p=record?.placement,asset=record?.instance?.assetId??p?.asset??p?.model;
 if(!p?.id||!asset||asset==='village-plains-outskirts-ground'||['terrain','water','sky'].includes(p.kind))return null;
 if(p.kind==='building'||/^house-|^chapel$/.test(asset))return 'house';
 if(p.kind==='tree')return 'tree';
 if(p.kind==='shrub'||p.kind==='garden'||/grass|bush|fungi|bramble/.test(asset))return 'foliage';
 if(p.kind==='fence'||/palisade|plank-gate|barricade/.test(asset))return 'fence';
 if(/cart|wagon/.test(asset))return 'cart';
 if(p.kind==='rock'||p.kind==='wall'||/rock|well|stone|cave-mouth/.test(asset))return record.max&&record.min&&record.max.y-record.min.y<1.15?'stone':'boulder';
 return 'prop';
}
export function placedDescriptor(mapId,record,kind){
 const {min,max,placement:p}=record;
 const x=(min.x+max.x)/2,z=(min.z+max.z)/2;
 // Render bounds already include rotation and non-uniform scale. Never rotate them twice.
 return {mapId,id:p.id,kind,x,z,yaw:0,footprint:[Math.max(.08,max.x-min.x),Math.max(.08,max.z-min.z)],placed:true};
}
export function obstacleOwner(o,ids){
 if(o.instanceId&&ids.has(o.instanceId))return o.instanceId;
 if(ids.has(o.id))return o.id;
 if(o.id?.startsWith('cave-rock-')&&ids.has('witch-cave'))return 'witch-cave';
 const support=o.id?.match(/^(.*)-(?:post|brace)[-0-9]*$/);
 if(support&&ids.has(support[1]))return support[1];
 const i=o.id?.lastIndexOf('-')??-1;
 if(i<0||!/^\d+$/.test(o.id.slice(i+1)))return null;
 const parent=o.id.slice(0,i);
 return ids.has(parent)?parent:null;
}

// Local attack queries also include quest props and non-solid foliage. Records spanning cell
// boundaries are visited once, and no scene scan or allocations are needed per wave segment.
const CELL=12;
const key=(x,z)=>(x+32768)*65536+z+32768;
export function placementIndex(){
 const cells=new Map();let serial=0;
 function bounds(record){return [Math.floor(record.min.x/CELL),Math.floor(record.max.x/CELL),Math.floor(record.min.z/CELL),Math.floor(record.max.z/CELL)];}
 return {
  add(entry){const b=entry.cells=bounds(entry.surface??entry.record);for(let x=b[0];x<=b[1];x++)for(let z=b[2];z<=b[3];z++){const k=key(x,z);let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push(entry);}},
  remove(entry){const b=entry.cells;if(!b)return;for(let x=b[0];x<=b[1];x++)for(let z=b[2];z<=b[3];z++){const k=key(x,z),list=cells.get(k);if(!list)continue;const i=list.indexOf(entry);if(i>=0)list.splice(i,1);if(!list.length)cells.delete(k);}entry.cells=null;},
  query(x0,z0,x1,z1,out){serial++;out.length=0;for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++){
   const list=cells.get(key(x,z));if(!list)continue;
   for(let i=0;i<list.length;i++){const e=list[i],r=e.surface??e.record;if(e.seen===serial||!r||r.min.x>x1||r.max.x<x0||r.min.z>z1||r.max.z<z0)continue;e.seen=serial;out.push(e);}
  }return out;}
 };
}
