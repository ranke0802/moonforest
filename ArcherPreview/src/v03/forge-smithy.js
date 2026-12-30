// The smith's own smithy round the bench (2026-12-28, user: "대장간 모델 만들었으니 대장간에서 작업하게 해주고"). Until then a painted
// picture hung behind the anvil. Now the bench stands where the anvil of the village's smithy stands (village-works.js SMITHY) and that
// building is drawn round it, with its own material: the hour, the rain and the roof's shadow lie on it as they do outside.
// A copy without its anvil, stump and leaning hammer (the bench's own stand there) and without its bellows, its coals glowing, the smith by his fire.
//
// Lifetime: made and disposed by one bench (forge-bench.js). It owns the copied vertices (about 15,000, 0.5 MB) and one glow; the
// building's material and picture, and the smith's shapes, skeleton and paint, are the village's and only borrowed.
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {SMITHY,worksPoint} from './village-works.js';

// In the building's own axes (+z its open front, +x the fire's side), metres.
export const SMITHY_BENCH=Object.freeze({
 anvil:Object.freeze([-.62,1.62]),floor:.155,
 // What the bench's own things stand in for.
 clear:Object.freeze({x:Object.freeze([-1.42,.36]),z:Object.freeze([.9,2.5]),low:.2,high:1.3}),
 // The bellows on their trestle at her left elbow: from her own eyes they filled a third of a wide picture (2026-12-29).
 bellows:Object.freeze({x:Object.freeze([-2.62,-1.42]),z:Object.freeze([.1,2.2]),low:.2,high:2}),
 // Beyond the anvil's left end: her hammer and her hand are on the right of the picture and do not cover his face.
 smith:Object.freeze({at:Object.freeze([-1.85,-1.6]),turn:.36}),
 fire:Object.freeze({at:Object.freeze([1.62,.93,-.55]),halo:.62,floor:Object.freeze([1.05,.02,.35]),pool:1.5}),
});
export const SMITHY_ID=SMITHY.id;
// Where her eyes are while she works, from the anvil: a step behind it, over its face (metres).
const EYE=Object.freeze({back:.73,high:1.46});
const v=new Vector3(),part=new Matrix();

function shell(scene,source,world){
 const data=new VertexData(),P=source.getVerticesData('position'),I=source.getIndices();if(!P?.length||!I?.length)return null;
 // Which corners stand in the anvil's place or are the bellows', measured on the building as it stands.
 const rooms=[SMITHY_BENCH.clear,SMITHY_BENCH.bellows],c=Math.cos(SMITHY.yaw),s=Math.sin(SMITHY.yaw),n=P.length/3,inside=new Uint8Array(n),base=world.getTranslation().y;
 for(let i=0;i<n;i++){
  Vector3.TransformCoordinatesFromFloatsToRef(P[i*3],P[i*3+1],P[i*3+2],world,v);const dx=v.x-SMITHY.x,dz=v.z-SMITHY.z,x=dx*c-dz*s,z=dx*s+dz*c,y=v.y-base;
  for(const b of rooms)if(x>b.x[0]&&x<b.x[1]&&z>b.z[0]&&z<b.z[1]&&y<b.high)inside[i]=y>b.low?3:1;
 }
 const kept=[];for(let i=0;i<I.length;i+=3){const a=inside[I[i]],e=inside[I[i+1]],f=inside[I[i+2]];if(a&&e&&f&&(a|e|f)&2)continue;kept.push(I[i],I[i+1],I[i+2]);}
 const dropped=(I.length-kept.length)/3;
 // A board that is painted on its outer side alone is not there from within: under the eaves behind the smith's head one looked through a green hole
 // (seen in the film's shot, 2026-12-31). Whatever turns its back on her eyes gets a second face, turned round, with the same paint.
 const N=source.getVerticesData('normal'),second=[];
 if(N){
  const y=base+SMITHY_BENCH.floor+EYE.high,at=worksPoint(SMITHY,SMITHY_BENCH.anvil[0],SMITHY_BENCH.anvil[1]+EYE.back),from=Vector3.TransformCoordinates(new Vector3(at.x,y,at.z),Matrix.Invert(world)),twin=new Map();
  const turned=i=>{let k=twin.get(i);if(k===undefined){k=n+second.length;twin.set(i,k);second.push(i);}return k;};
  for(let i=0,end=kept.length;i<end;i+=3){
   const a=kept[i]*3,b=kept[i+1]*3,d=kept[i+2]*3,away=(N[a]+N[b]+N[d])*(from.x-(P[a]+P[b]+P[d])/3)+(N[a+1]+N[b+1]+N[d+1])*(from.y-(P[a+1]+P[b+1]+P[d+1])/3)+(N[a+2]+N[b+2]+N[d+2])*(from.z-(P[a+2]+P[b+2]+P[d+2])/3);
   if(away<0)kept.push(turned(kept[i]),turned(kept[i+2]),turned(kept[i+1]));
  }
 }
 for(const kind of ['position','normal','uv','color']){
  const values=kind==='position'?P:source.getVerticesData(kind);if(!values)continue;
  const wide=values.length/n,all=new Float32Array(values.length+second.length*wide),sign=kind==='normal'?-1:1;all.set(values);
  for(let k=0;k<second.length;k++)for(let c=0;c<wide;c++)all[(n+k)*wide+c]=sign*values[second[k]*wide+c];
  data.set(all,kind);
 }
 data.indices=kept;
 const mesh=new Mesh('v03-forge-smithy',scene);data.applyToMesh(mesh);mesh.material=source.material;mesh.sideOrientation=source.sideOrientation;mesh.metadata={...source.metadata};
 mesh.freezeWorldMatrix(world);mesh.dropped=dropped;mesh.turned=second.length;return mesh;
}
// A fan of light: white in the middle, nothing at its rim (additive).
function fan(data,centre,across,up,rim=20){
 const from=data.positions.length/3;data.positions.push(centre.x,centre.y,centre.z);data.colors.push(1,1,1,1);
 for(let i=0;i<rim;i++){const a=i/rim*Math.PI*2,c=Math.cos(a),s=Math.sin(a);data.positions.push(centre.x+across.x*c+up.x*s,centre.y+across.y*c+up.y*s,centre.z+across.z*c+up.z*s);data.colors.push(0,0,0,1);data.indices.push(from,from+1+i,from+1+(i+1)%rim);}
}

// place: {mesh: the drawn smithy (an instance or its source), smith: the smith's visual or null}. keep: the bench's own registration.
export function createForgeSmithy(scene,place,keep){
 const drawn=place?.mesh;if(!drawn||drawn.isDisposed?.())return null;
 const source=drawn.sourceMesh??drawn;if(!source.geometry||!source.material)return null;
 const world=drawn.computeWorldMatrix(true).clone(),building=shell(scene,source,world);if(!building)return null;
 const receive=source.receiveShadows;keep(building);building.receiveShadows=receive;
 const ground=world.getTranslation().y+SMITHY_BENCH.floor,yaw=SMITHY.yaw,spot=(x,y,z)=>{const p=worksPoint(SMITHY,x,z);return new Vector3(p.x,ground+y,p.z);};
 // The coals: their paint takes the hour's dark with the walls, a fire does not.
 const material=new StandardMaterial('v03-forge-fire',scene);material.disableLighting=true;material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();
 material.emissiveColor=new Color3(1,.42,.12);material.alphaMode=1;material.alpha=.999;material.disableDepthWrite=true;material.backFaceCulling=false;material.fogEnabled=false;
 const fire=keep(new Mesh('v03-forge-fire',scene)),rows={positions:[],colors:[],indices:[]},f=SMITHY_BENCH.fire;
 {const side=spot(1,0,0).subtractInPlace(spot(0,0,0)),ahead=spot(0,0,1).subtractInPlace(spot(0,0,0)),up=Vector3.Up();
  // The mouth looks at the anvil: its halo stands square to that way, the pool lies on the flagstones before it.
  const out=side.scale(-.75).addInPlace(ahead.scale(.66)).normalize(),across=Vector3.Cross(up,out).normalize();
  fan(rows,spot(...f.at).addInPlace(out.scale(.12)),across.scale(f.halo),up.scale(f.halo*.62));fan(rows,spot(...f.floor),side.scale(f.pool),ahead.scale(f.pool*.8));
  const data=new VertexData();data.positions=rows.positions;data.indices=rows.indices;data.colors=rows.colors;data.applyToMesh(fire);fire.material=material;fire.hasVertexAlpha=false;}
 // The smith: his own body once more, by the fire. The world stands still behind the bench, so his own clock is run from here.
 const stand=new TransformNode('v03-forge-smith',scene),copies=[],visual=place.smith??null;let actor=null,rig=null,clock=NaN,gone=false;const back=new Matrix();
 {const s=SMITHY_BENCH.smith,p=spot(s.at[0],-.03,s.at[1]);stand.position.copyFrom(p);stand.rotationQuaternion=Quaternion.RotationYawPitchRoll(yaw+s.turn,0,0);}
 const settled=Promise.resolve(visual?.ensureModel?.()).then(root=>{
  if(gone||!root||root.isDisposed?.())return;actor=root;stand.scaling.copyFrom(root.scaling);stand.computeWorldMatrix(true);
  for(const mesh of root.getChildMeshes()){
   if(!mesh.geometry||!mesh.material||!mesh.getTotalVertices())continue;
   const copy=new Mesh('v03-forge-smith:'+mesh.name,scene);mesh.geometry.applyToMesh(copy);copy.material=mesh.material;copy.skeleton=mesh.skeleton;copy.numBoneInfluencers=mesh.numBoneInfluencers;
   copy.sideOrientation=mesh.sideOrientation;copy.metadata=mesh.metadata;if(mesh.morphTargetManager)copy.morphTargetManager=mesh.morphTargetManager;if(mesh.skeleton)rig=mesh.skeleton;
   keep(copy);copy.receiveShadows=false;copies.push([mesh,copy,new Matrix()]);
  }
  follow();
 }).catch(error=>{console.warn('[Forge bench] the smith is not there',error);});
 // A frozen mesh keeps the very matrix it is given: one each, or his eyelids lie where his feet are.
 function follow(){
  if(!actor||actor.isDisposed?.())return;
  actor.computeWorldMatrix(true).invertToRef(back);const to=stand.getWorldMatrix();
  for(let i=0;i<copies.length;i++){const [mesh,copy,at]=copies[i];mesh.computeWorldMatrix(true).multiplyToRef(back,part);part.multiplyToRef(to,at);copy.freezeWorldMatrix(at);copy.isVisible=mesh.isVisible&&mesh.isEnabled(false);}
  rig?.prepare(true);
 }
 const outside=new Color4(.40,.47,.37,1);
 return {
  settled,building,
  // What shows through a gap in the boards: the village's green, as dark as the hour.
  outside,
  // Where the bench's own frame stands: its origin on the anvil's face (height: metres over the floor), +z towards the eye.
frame(height){return Matrix.Compose(Vector3.One(),Quaternion.RotationYawPitchRoll(yaw,0,0),spot(SMITHY_BENCH.anvil[0],height,SMITHY_BENCH.anvil[1]));},
  // time: ms. flash: the strike's own light, 0 to 1.
  update(time,flash=0,still=false){
   const flicker=still?0:.10*Math.sin(time/290)+.06*Math.sin(time/173)+.05*Math.sin(time/71);
   const hour=scene.metadata?.v03Remaster,night=Math.max(0,Math.min(1,hour?.skyNight??0)),tint=hour?.active?hour.sunTint:null;
   if(tint)outside.set(.38*tint[0],.46*tint[1],.38*tint[2],1);
   fire.visibility=Math.max(0,Math.min(1,(.20+.20*night)*(1+flicker)+.18*flash));
   const dt=Number.isFinite(clock)?Math.min(.1,Math.max(0,(time-clock)/1000)):0;clock=time;
   if(actor&&dt>0){try{visual.live?.(dt);}catch{/* he stands still */}follow();}
  },
  dispose(){gone=true;for(const [,copy] of copies){copy.skeleton=null;copy.morphTargetManager=null;}copies.length=0;actor=null;rig=null;material.dispose();stand.dispose();},
 };
}
