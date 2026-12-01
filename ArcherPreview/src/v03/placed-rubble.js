import {Color3,Mesh,StandardMaterial,VertexBuffer,VertexData} from '@babylonjs/core';

// One painted mesh per wreck, six shards per mesh. Everything from the last eight
// collapses shares a material. Settled rubble does no vertex uploads or collision work.
const limit=8,faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const corners=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-.68,1,-.79],[.84,.73,-.62],[.61,.92,.81],[-.77,.74,.72]];
const palette={house:[[.44,.33,.25],[.53,.47,.39],[.33,.27,.22]],tree:[[.36,.23,.12],[.30,.32,.14],[.54,.41,.23]],foliage:[[.30,.36,.16],[.42,.43,.21]],wood:[[.42,.30,.19],[.56,.42,.28]],stone:[[.42,.40,.36],[.50,.48,.41],[.33,.34,.32]]};
export function placedRubble(world){
 let material=null;const wrecks=new Map(),moving=new Set();
 function show(record,d,direction,instant=false){
  if(!world.scene||wrecks.has(d.id)||instant&&wrecks.size>=limit)return;
  if(wrecks.size>=limit){const [id,old]=wrecks.entries().next().value;moving.delete(old);old.mesh.dispose();wrecks.delete(id);}
  if(!material){material=new StandardMaterial('placement-rubble-paint',world.scene);material.specularColor=Color3.Black();material.backFaceCulling=false;world.caveFog?.attach?.(material);}
  const mesh=new Mesh('fallen-'+d.id,world.scene),pos=[],colors=[],indices=[],shards=[];
  const colorsFor=palette[d.kind]??(['stone','boulder','cave-wall'].includes(d.kind)?palette.stone:palette.wood);
  let seed=17;for(const c of d.id)seed=Math.imul(seed,31)+c.charCodeAt(0)|0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const h=Math.max(.12,Math.min(6,record.max.y-record.min.y));
  const w=Math.min(8,Math.max(.25,d.footprint[0])),depth=Math.min(8,Math.max(.25,d.footprint[1]));
  const terrain=(x,z)=>world.terrain?.heightAt(x,z)??record.min.y;
  const base=terrain(d.x,d.z);mesh.position.set(d.x,base,d.z);
  for(let n=0;n<6;n++){
   const a=(n+random()*.6)*Math.PI/3,cs=Math.cos(a),sn=Math.sin(a);
   const x=cs*w*(.22+.18*random()),z=sn*depth*(.22+.18*random());
   const wood=d.kind==='tree'||d.kind==='fence',sx=Math.min(2,w*(wood?.28:.20))+.035,sz=Math.min(1.5,depth*(wood?.09:.15))+.025,sy=Math.min(.48,Math.max(.06,h*(.08+.03*random())));
   const y=terrain(d.x+x,d.z+z)-base+sy*.82,color=colorsFor[n%colorsFor.length];
   shards.push({dx:x*.45+(direction?.x??0)*.22,dy:h*(.28+.55*random()),dz:z*.45+(direction?.z??0)*.22});
   for(const face of faces){const shade=.80+.2*random();for(const k of face){const [u,v,b]=corners[k];indices.push(indices.length);pos.push(x+cs*u*sx-sn*b*sz,y+v*sy,z+sn*u*sx+cs*b*sz);colors.push(color[0]*shade,color[1]*shade,color[2]*shade,1);}}
  }
  const data=new VertexData(),normals=[];VertexData.ComputeNormals(pos,indices,normals);data.positions=pos;data.indices=indices;data.colors=colors;data.normals=normals;data.applyToMesh(mesh,true);
  mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();
  const state={mesh,record,end:new Float32Array(pos),positions:new Float32Array(pos),shards,time:0};wrecks.set(d.id,state);
  if(!instant){moving.add(state);pose(state,0);}
  mesh.setEnabled(record.cellActive!==false&&record.fogVisible!==false);
 }
 function pose(s,t){
  const back=(1-t)*(1-t),arc=Math.sin(Math.PI*t)*.22;
  for(let i=0;i<s.positions.length;i+=3){const part=s.shards[Math.floor(i/(faces.length*9))];s.positions[i]=s.end[i]-back*part.dx;s.positions[i+1]=s.end[i+1]+back*part.dy+arc;s.positions[i+2]=s.end[i+2]-back*part.dz;}
  s.mesh.updateVerticesData(VertexBuffer.PositionKind,s.positions,t===0||t===1);
 }
 return {show,update(dt){for(const s of moving){s.time=Math.min(1,s.time+dt*1.7);pose(s,s.time);if(s.time===1)moving.delete(s);}
  for(const s of wrecks.values()){const visible=s.record.cellActive!==false&&s.record.fogVisible!==false;if(visible!==s.mesh.isEnabled(false))s.mesh.setEnabled(visible);}
 },dispose(){moving.clear();for(const s of wrecks.values())s.mesh.dispose();wrecks.clear();material?.dispose();}};
}
