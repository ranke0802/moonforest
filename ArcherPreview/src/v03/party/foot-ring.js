// A soft ring of light under somebody's feet, seen through whatever stands before it (0.4, chapter 2, E33): as the Witch of Sorrow Elena
// is a great body, and Rika, small and dark on a dark floor, was hidden behind it or lost in a fifth of the pictures (played 2026-12-25).
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {prepareModelShaders} from '../../boss-shader-warmup.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';

const BANDS=Object.freeze([[.46,0],[.62,.85],[.74,.85],[1.02,0]]),SEGMENTS=40,ALWAYS=519;
// The name keeps it in the witch's domain (elena-domain.js: v03-party-).
export function createFootRing(scene,{name='v03-party-foot-ring',color=[.84,.70,1]}={}){
 if(typeof scene?.getUniqueId!=='function')return null;
 const mesh=new Mesh(name,scene),data=new VertexData(),positions=[],colors=[],normals=[],indices=[],row=SEGMENTS+1;
 BANDS.forEach(([r,a],k)=>{for(let i=0;i<=SEGMENTS;i++){const t=i/SEGMENTS*Math.PI*2;positions.push(Math.cos(t)*r,0,Math.sin(t)*r);normals.push(0,1,0);colors.push(...color,a);if(k&&i){const b=k*row+i;indices.push(b-row-1,b-row,b,b-row-1,b,b-1);}}});
 data.positions=positions;data.normals=normals;data.colors=colors;data.indices=indices;data.applyToMesh(mesh);
 const material=new StandardMaterial(name,scene);material.disableLighting=true;material.emissiveColor=Color3.White();material.backFaceCulling=false;material.disableDepthWrite=true;material.depthFunction=ALWAYS;material.alpha=.5;material.fogEnabled=false;
 mesh.material=material;mesh.hasVertexAlpha=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.metadata={caveNoShadow:true};mesh.setEnabled(false);let shown=false;
 return {
  // Its shader is built while the one who wears it is loaded, not when the bout begins.
  prepare:()=>Promise.resolve(prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:true})).catch(()=>{}),
  mesh,get shown(){return shown;},
  step(on,at,y=0,time=0){
   if(on!==shown){shown=!!on;mesh.setEnabled(shown);}if(!shown)return;
   mesh.position.set(at.x,y+.05,at.z);material.alpha=.44+.1*Math.sin(time*2.4);
  },
  dispose(){mesh.dispose();material.dispose();},
 };
}
