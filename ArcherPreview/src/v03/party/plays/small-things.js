// A small solid thing in a told picture (plays/*.js): a needle between two fingers, a pipe in a fist. Tubes with a radius at each ring and a colour a ring, painted corner by corner and dressed as every
// prop of the story is (prop-models.js dressProp: the game's bands of light), so that it stands in the same light as the hand that holds it. One mesh, one draw; dispose() with the play.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {dressProp} from '../../prop-models.js';
/** rows: [[metres along +z, radius, '#colour'], …]; sides: corners round it. */
export function dressThing(scene,name,rows,{sides=8,brightness=1}={}){
 const positions=[],normals=[],colors=[],uvs=[],indices=[];
 for(const [z,r,hex] of rows){const c=Color3.FromHexString(hex).toLinearSpace();for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2;positions.push(Math.cos(a)*r,Math.sin(a)*r,z);normals.push(Math.cos(a),Math.sin(a),0);colors.push(c.r,c.g,c.b,1);uvs.push(0,0);}}
 for(let k=0;k<rows.length-1;k++)for(let i=0;i<sides;i++){const a=k*sides+i,b=k*sides+(i+1)%sides,c=a+sides,d=b+sides;indices.push(a,c,b,b,c,d);}
 const mesh=new Mesh(name,scene),paint=new PBRMaterial(name+'-paint',scene),data=new VertexData();Object.assign(data,{positions,normals,colors,uvs,indices});data.applyToMesh(mesh);
 paint.albedoColor=Color3.White();paint.metallic=0;paint.roughness=1;paint.backFaceCulling=false;mesh.material=paint;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.rotationQuaternion=new Quaternion();mesh.setEnabled(false);
 const materials=new Set([paint]),asset={mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(material){if(material)materials.add(material);}};let gone=false;
 const ready=dressProp(scene,asset,{outline:null,pixels:0,brightness}).catch(()=>{}),way=new Vector3();
 return {mesh,ready,
  /** Its foot at (x, y, z), along `to` (a direction). */
  lay(x,y,z,to){if(gone)return;mesh.position.copyFromFloats(x,y,z);way.copyFrom(to);if(way.lengthSquared()<1e-10)return;way.normalize();Quaternion.FromUnitVectorsToRef(Z,way,mesh.rotationQuaternion);if(!mesh.isEnabled(false))mesh.setEnabled(true);},
  show(on){if(!gone&&mesh.isEnabled(false)!==on)mesh.setEnabled(on);},
  dispose(){if(gone)return;gone=true;mesh.dispose(false,false);for(const material of materials)material.dispose(false,false);},
 };
}
const Z=new Vector3(0,0,1);
