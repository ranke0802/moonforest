import {GroundMesh} from '@babylonjs/core/Meshes/groundMesh.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {restoreLaboratoryFloorNormals} from './cave-laboratory-terrain.js';
import {simplifierReady,simplifyEnabled,simplifyOwnMesh} from './mesh-simplify.js';
import {cutGround} from './ground-squares.js';

export function createTerrainGround(scene,terrain,{borderExtension=0,borderHeight=null}={}){
  const sub=terrain.subdivisions|0,side=sub+1,count=side*side,size=terrain.size,half=terrain.half,heights=terrain.heights;
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3),uvs=new Float32Array(count*2);
  const indices=count>65535?new Uint32Array(sub*sub*6):new Uint16Array(sub*sub*6);
  const rim=half-.001;
  // Single-pass TypedArray build: avoids CreateGround's ~94K Vector3 + JS Array allocations and double VBO upload.
  for(let row=0,vi=0,pi=0,ui=0;row<=sub;row++){
    const zBase=((sub-row)*size)/sub-half,vBase=1-row/sub;
    for(let col=0;col<=sub;col++,vi++,pi+=3,ui+=2){
      let x=(col*size)/sub-half,y=heights[vi],z=zBase;
      if(borderExtension){
        if(Math.abs(x)>=rim)x+=Math.sign(x)*borderExtension;
        if(Math.abs(z)>=rim)z+=Math.sign(z)*borderExtension;
        if(borderHeight&&(Math.abs(x)>half||Math.abs(z)>half))y=borderHeight(x,z,y);
        uvs[ui]=(x+half)/size;
        uvs[ui+1]=(z+half)/size;
      }else{
        uvs[ui]=col/sub;
        uvs[ui+1]=vBase;
      }
      positions[pi]=x;positions[pi+1]=y;positions[pi+2]=z;
    }
  }
  // Row-major indices + inline unit face-normal accumulation (matches VertexData.ComputeNormals exactly).
  for(let row=0,ii=0;row<sub;row++){
    const rowOff=row*side,nextOff=rowOff+side;
    for(let col=0;col<sub;col++,ii+=6){
      const a=rowOff+col,b=a+1,c=nextOff+col,d=c+1;
      indices[ii]=d;indices[ii+1]=b;indices[ii+2]=a;
      indices[ii+3]=c;indices[ii+4]=d;indices[ii+5]=a;
      const a3=a*3,b3=b*3,c3=c*3,d3=d*3;
      const ax=positions[a3],ay=positions[a3+1],az=positions[a3+2];
      const bx=positions[b3],by=positions[b3+1],bz=positions[b3+2];
      const cx=positions[c3],cy=positions[c3+1],cz=positions[c3+2];
      const dx=positions[d3],dy=positions[d3+1],dz=positions[d3+2];
      // Face 1: (d, b, a) -> p1p2 = d - b, p3p2 = a - b
      let e1x=dx-bx,e1y=dy-by,e1z=dz-bz,e2x=ax-bx,e2y=ay-by,e2z=az-bz;
      let nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
      let len=Math.sqrt(nx*nx+ny*ny+nz*nz);
      if(len>0){const inv=1/len;nx*=inv;ny*=inv;nz*=inv;}
      normals[d3]+=nx;normals[d3+1]+=ny;normals[d3+2]+=nz;
      normals[b3]+=nx;normals[b3+1]+=ny;normals[b3+2]+=nz;
      normals[a3]+=nx;normals[a3+1]+=ny;normals[a3+2]+=nz;
      // Face 2: (c, d, a) -> p1p2 = c - d, p3p2 = a - d
      e1x=cx-dx;e1y=cy-dy;e1z=cz-dz;e2x=ax-dx;e2y=ay-dy;e2z=az-dz;
      nx=e1y*e2z-e1z*e2y;ny=e1z*e2x-e1x*e2z;nz=e1x*e2y-e1y*e2x;
      len=Math.sqrt(nx*nx+ny*ny+nz*nz);
      if(len>0){const inv=1/len;nx*=inv;ny*=inv;nz*=inv;}
      normals[c3]+=nx;normals[c3+1]+=ny;normals[c3+2]+=nz;
      normals[d3]+=nx;normals[d3+1]+=ny;normals[d3+2]+=nz;
      normals[a3]+=nx;normals[a3+1]+=ny;normals[a3+2]+=nz;
    }
  }
  for(let i=0,n=count*3;i<n;i+=3){
    const nx=normals[i],ny=normals[i+1],nz=normals[i+2];
    const len=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(len>0){const inv=1/len;normals[i]=nx*inv;normals[i+1]=ny*inv;normals[i+2]=nz*inv;}
  }
  restoreLaboratoryFloorNormals(normals,terrain);
  const mesh=new GroundMesh('forest-floor',scene);
  mesh._setReady(false);
  mesh._subdivisionsX=sub;mesh._subdivisionsY=sub;
  mesh._width=size;mesh._height=size;
  mesh._maxX=half;mesh._maxZ=half;mesh._minX=-half;mesh._minZ=-half;
  const vertexData=new VertexData();
  vertexData.positions=positions;vertexData.normals=normals;vertexData.uvs=uvs;vertexData.indices=indices;
  vertexData.applyToMesh(mesh,false);
  mesh._setReady(true);
  cutGround(mesh);
  // 0.3: drop triangles that stay within 4 cm of the surface (plains 93K). Heights,
  // normals and UVs at the kept vertices are unchanged; gameplay reads the height field.
  if(simplifyEnabled())void simplifierReady().then(ok=>{if(ok&&!mesh.isDisposed())simplifyOwnMesh(mesh,{ratio:.12,error:.04,absolute:true});});
  return mesh;
}

// A 64-segment flat ribbon follows the ground. Updating only visible/moving
// warnings is cheaper than the previous 64×64 torus, with no raycasts.
export function createTerrainRing(scene,terrain){
  const mesh=new Mesh('boss-attack-warning',scene),segments=64,positions=new Float32Array((segments+1)*6),indices=[],normals=new Float32Array(positions.length);
  for(let i=0;i<=segments;i++){normals[i*6+1]=normals[i*6+4]=1;if(i<segments){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}}
  mesh.setVerticesData(VertexBuffer.PositionKind,positions,true);mesh.setVerticesData(VertexBuffer.NormalKind,normals,false);mesh.setIndices(indices);mesh.isPickable=false;
  let lastX=Infinity,lastZ=Infinity,lastRadius;
  return {mesh,update(center,radius){
    if(!mesh.isVisible||(Math.hypot(center.x-lastX,center.z-lastZ)<.025&&radius===lastRadius))return;
    lastX=center.x;lastZ=center.z;lastRadius=radius;mesh.position.set(center.x,0,center.z);
    for(let i=0;i<=segments;i++)for(let side=0;side<2;side++){
      const angle=i*Math.PI*2/segments,r=radius+(side?1:-1)*.0175,x=Math.sin(angle)*r,z=Math.cos(angle)*r,index=i*6+side*3;
      positions[index]=x;positions[index+1]=(terrain?.heightAt(center.x+x,center.z+z)??center.y)+.025;positions[index+2]=z;
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind,positions,true);
  }};
}
