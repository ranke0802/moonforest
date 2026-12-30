// The boy with the fever, on his cot in the ward (E22, user 2026-12-28: first the sick, and only then the kettle). One of Baltan's two pupils, a person of the village like any
// other (data/chapter2.js NPCS sick-boy); what is here is only how he lies: laid down over his standing clip (party-poses.js), his breath short and quick, and quiet once her light
// has been there; the quilt over his legs; and her light, which goes into him. All of it goes with his model.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {dressProp} from '../prop-models.js';
import {prepareModelShaders} from '../../boss-shader-warmup.js';
import {createBossPreparation} from '../../boss-preparation.js';
import {createActorPose,layBody,POSES} from './party-poses.js';

export const SICK_BOY='sick-boy';
// up: the bedding over the ground (village-works.js restPlaces); fast, calm: breaths a second; deep: metres his breast comes up, ill and well: his breast alone (party-poses.js chest), the rest of him
// lies still; shiver: metres he trembles across the bed.
export const BED=Object.freeze({up:.5,fast:.80,calm:.28,deep:Object.freeze([.0075,.0065]),eases:1.6,shiver:.0010});
// The quilt over his legs. The bed's own blanket is part of the building and lies flat: his boots and a piece of his shins stood out of it (seen by main, 2026-12-28).
// across, along: metres to his left and toward his feet from where he is set down; up: millimetres over the ground, at every crossing: over the bed, over his legs in both poses and at every breath
// of his with three centimetres to spare, drawn smooth between them (measured on his body: tests/v04-first-patient.test.js).
export const QUILT=Object.freeze({
 across:Object.freeze([-.335,-.305,-.24,-.18,-.12,-.06,0,.06,.12,.18,.24,.30,.36,.42,.465,.49]),along:Object.freeze([.28,.34,.40,.46,.52,.58,.64,.70,.76,.82,.88,.94,1,1.06,1.12]),
 up:Object.freeze([
  452,548,568,623,650,680,680,680,650,624,591,571,563,563,548,452,
  452,548,561,644,666,682,683,683,663,641,604,584,575,563,548,452,
  452,548,561,669,688,699,697,697,685,666,622,612,612,609,548,452,
  452,548,561,669,688,699,699,699,688,667,630,618,615,609,548,452,
  452,548,588,667,688,699,699,699,688,667,635,629,615,606,548,452,
  452,548,590,627,648,656,658,656,651,640,632,629,615,604,548,452,
  452,548,595,623,641,641,640,640,638,632,632,627,612,601,548,452,
  452,548,595,617,626,627,624,623,622,620,621,621,610,599,548,452,
  452,548,594,624,634,634,627,627,625,622,616,616,607,599,548,452,
  452,548,590,672,672,668,647,651,651,647,620,610,605,596,548,452,
  452,548,589,689,689,687,662,685,687,687,629,606,605,596,548,452,
  452,548,588,680,680,665,652,685,687,687,624,599,594,594,548,452,
  452,548,588,617,623,620,616,625,627,623,603,594,594,594,548,452,
  452,548,571,595,599,599,594,595,596,597,595,593,585,572,548,452,
  452,548,561,589,599,599,590,590,590,595,595,588,571,561,548,452,
 ]),wool:'#4c4e68',hem:'#8a8ba4',
});
export function createQuilt(scene){
 const W=QUILT.across.length,D=QUILT.along.length,positions=[],colors=[],uvs=[],indices=[],normals=[],wool=Color3.FromHexString(QUILT.wool).toLinearSpace(),hem=Color3.FromHexString(QUILT.hem).toLinearSpace();
 // One row more before the first: the hem, turned under. The dyed border is two rows wide, with corners of its own, or it would run into the wool.
 const row=(i,drop,dye)=>{for(let j=0;j<W;j++){positions.push(QUILT.across[j],QUILT.up[i*W+j]/1000-drop,QUILT.along[i]+(drop?.012:0));uvs.push(0,0);const lap=.94+.06*Math.sin(j*2.1+i*1.3);colors.push(dye.r*lap,dye.g*lap,dye.b*lap,1);}},join=a=>{for(let j=1;j<W;j++){const u=a*W+j,v=u+W;indices.push(u-1,v-1,u,u,v-1,v);}};
 let rows=0;const next=(i,drop,dye,joined)=>{row(i,drop,dye);if(joined)join(rows-1);rows++;};
 next(0,.035,hem,false);next(0,0,hem,true);next(1,0,hem,true);for(let i=1;i<D;i++)next(i,0,wool,i>1);
 VertexData.ComputeNormals(positions,indices,normals);for(let i=1;i<normals.length;i+=3)if(normals[i]<0){normals[i-1]*=-1;normals[i]*=-1;normals[i+1]*=-1;}
 const mesh=new Mesh('v04-sickbed-quilt',scene),paint=new PBRMaterial('v04-sickbed-quilt-paint',scene),data=new VertexData();Object.assign(data,{positions,indices,normals,colors,uvs});data.applyToMesh(mesh);
 paint.albedoColor=Color3.White();paint.metallic=0;paint.roughness=1;paint.backFaceCulling=false;mesh.material=paint;mesh.hasVertexAlpha=false;mesh.isPickable=false;
 const materials=new Set([paint]),asset={mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(material){if(material)materials.add(material);}};
 void dressProp(scene,asset,{outline:null,pixels:0,brightness:1}).catch(()=>{});
 return {mesh,/* He is set down there: {x, z}, his ground, his turn. */lay(x,y,z,yaw){mesh.position.set(x,y,z);mesh.rotation.y=yaw;},/* How high it is over the ground there, in metres; NaN beside it. */
  over(across,along){const X=QUILT.across,Z=QUILT.along;if(!(across>=X[0]&&across<=X[W-1]&&along>=Z[0]&&along<=Z[D-1]))return NaN;let j=0,i=0;while(j<W-2&&X[j+1]<across)j++;while(i<D-2&&Z[i+1]<along)i++;const u=(across-X[j])/(X[j+1]-X[j]),v=(along-Z[i])/(Z[i+1]-Z[i]),h=(a,b)=>QUILT.up[a*W+b]/1000;return u+v<=1?h(i,j)+(h(i,j+1)-h(i,j))*u+(h(i+1,j)-h(i,j))*v:h(i+1,j+1)+(h(i+1,j)-h(i+1,j+1))*(1-u)+(h(i,j+1)-h(i+1,j+1))*(1-v);},
  dispose(){mesh.dispose();for(const material of materials)material.dispose();}};
}
// Her light on him (main, 2026-12-28, of the circle and the column that a heal has in play: "화면 표시처럼 보인다"): a soft gold round her hands, that sinks in and runs down his body, and a few
// motes. No sign, no ring. One mesh of loose squares, one draw call, only while it lasts. seconds: in all.
export const TENDING=Object.freeze({seconds:2.6,motes:10,gold:Object.freeze([1,.76,.38]),pale:Object.freeze([1,.90,.62])});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
export function createTending(scene){
 const N=3+TENDING.motes,positions=new Float32Array(N*12),colors=new Float32Array(N*16),uvs=new Float32Array(N*8),indices=[];for(let q=0;q<N;q++){uvs.set([0,0,1,0,1,1,0,1],q*8);indices.push(q*4,q*4+1,q*4+2,q*4,q*4+2,q*4+3);for(let i=0;i<4;i++)colors[q*16+i*4+3]=1;}
 const S=32,dots=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const d=Math.hypot(x-(S-1)/2,y-(S-1)/2)/(S/2-.5),v=d>=1?0:Math.round(255*(1-d*d)**2*(1-d*.35));dots.set([v,v,v,255],(y*S+x)*4);}
 const texture=RawTexture.CreateRGBATexture(dots,S,S,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE),paint=new StandardMaterial('v04-tending',scene),mesh=new Mesh('v04-tending',scene),data=new VertexData();Object.assign(data,{positions,colors,uvs,indices});data.applyToMesh(mesh,true);
 paint.disableLighting=true;paint.emissiveColor=Color3.White();paint.specularColor=Color3.Black();paint.diffuseTexture=texture;paint.alpha=.999;paint.alphaMode=Constants.ALPHA_ADD;paint.disableDepthWrite=true;/* it lies on hands and cloth: cut by them it had edges */paint.depthFunction=Constants.ALWAYS;paint.backFaceCulling=false;paint.fogEnabled=false;
 mesh.material=paint;mesh.isPickable=false;mesh.hasVertexAlpha=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={scenery:true};mesh.setEnabled(false);let time=-1;const at=new Vector3(),along=new Vector3();
 void prepareModelShaders({meshes:[mesh]},{preparation:createBossPreparation({label:'tending',scene,isCurrent:()=>!scene.isDisposed&&!mesh.isDisposed()})}).catch(()=>{});
 // A square round a point: u, v the halves of its sides.
 const square=(q,x,y,z,ux,uy,uz,vx,vy,vz,tint,k)=>{for(let i=0;i<4;i++){const a=i===0||i===3?-1:1,b=i<2?-1:1,n=q*12+i*3,c=q*16+i*4;positions[n]=x+ux*a+vx*b;positions[n+1]=y+uy*a+vy*b;positions[n+2]=z+uz*a+vz*b;colors[c]=tint[0]*k;colors[c+1]=tint[1]*k;colors[c+2]=tint[2]*k;}};
 return {mesh,get active(){return time>=0;},
  // {x, y, z}: his breast under her hands; yaw: toward his feet.
  begin(point,yaw){time=0;at.set(point.x,point.y+.17,point.z);along.set(Math.sin(yaw),0,Math.cos(yaw));mesh.setEnabled(true);this.update(0);},
  update(dt){
   if(time<0)return;time+=dt;if(time>=TENDING.seconds){time=-1;mesh.setEnabled(false);return;}
   const view=scene.activeCamera?.getViewMatrix?.().m;if(!view)return;const rx=view[0],ry=view[4],rz=view[8],ux=view[1],uy=view[5],uz=view[9],k=ease(time/.55)*(1-ease((time-1.35)/1.1)),near=.15+.09*ease(time/.9),{gold,pale,motes}=TENDING;
   square(0,at.x,at.y,at.z,rx*near,ry*near,rz*near,ux*near,uy*near,uz*near,pale,.60*k);const wide=near*2.6;square(1,at.x,at.y,at.z,rx*wide,ry*wide,rz*wide,ux*wide,uy*wide,uz*wide,gold,.34*k);
   // Into him: along his body, from the breast on, lying on it.
   const run=ease((time-.45)/1.3),long=.20+.42*run,broad=.17+.05*run,in_=ease((time-.35)/.5)*(1-ease((time-1.65)/.9)),shift=.16*run;
   square(2,at.x+along.x*shift,at.y+.03,at.z+along.z*shift,along.x*long,0,along.z*long,along.z*broad,0,-along.x*broad,gold,.55*in_);
   for(let i=0;i<motes;i++){const t=(time-.25-i*.10)/1.25,on=t>0&&t<1,a=i*2.4,r=.05+.045*(i%3),s=on?.007+.0035*(i%3):0,glint=on?Math.sin(t*Math.PI)*.95:0,x=at.x+Math.cos(a+t*1.3)*r*(1+t),z=at.z+Math.sin(a+t*1.3)*r*(1+t),y=at.y+.02+t*(.20+.03*(i%4));square(3+i,x,y,z,rx*s,ry*s,rz*s,ux*s,uy*s,uz*s,pale,glint);}
   mesh.updateVerticesData(VertexBuffer.PositionKind,positions,false,false);mesh.updateVerticesData(VertexBuffer.ColorKind,colors,false,false);
  },
  dispose(){mesh.dispose();paint.dispose();texture.dispose();}};
}
export function createSickbed({member=()=>null}={}){
 let visual=null,rig=null,of=null,well=0,to=0,time=0,quilt=null,light=null;const one={x:0,y:0,z:0,yaw:0,height:1.2,raise:0},head=new Vector3(),at={x:0,y:0,z:0};
 const bare=()=>{quilt?.dispose();light?.dispose();quilt=light=null;};
 const layer=(root,asset,dt)=>{
  if(of!==root){of=root;rig=createActorPose(root,{nodes:asset?.transformNodes??[],height:1.2});rig.set(to>.5?POSES.abedWake:POSES.abed,{cut:true});bare();const scene=root.getScene();quilt=createQuilt(scene);light=createTending(scene);}
  time+=dt;well+=(to-well)*(1-Math.exp(-dt*BED.eases));rig.set(to>.5?POSES.abedWake:POSES.abed);
  const rate=BED.fast+(BED.calm-BED.fast)*well;one.beat=(one.beat??0)+dt*rate*Math.PI*2;
  one.x=root.position.x;one.z=root.position.z;one.y=root.position.y+BED.up;one.yaw=2*Math.atan2(root.rotationQuaternion?.y??0,root.rotationQuaternion?.w??1);one.height=visual?.height??1.2;
  quilt.lay(one.x,root.position.y,one.z,one.yaw);light.update(dt);
  // Until she has been there he shivers, now and then; and the breath, a little faster in than out.
  const cold=BED.shiver*(1-well)*Math.sin(time*44)*Math.max(0,Math.sin(time*.9)-.35);one.raise=0;one.x+=Math.cos(one.yaw)*cold;one.z-=Math.sin(one.yaw)*cold;
  layBody(one,root);rig.apply(dt,{facing:one.yaw});rig.chest((BED.deep[0]+(BED.deep[1]-BED.deep[0])*well)*(.5+.5*Math.sin(one.beat+.35*Math.sin(one.beat))));const node=rig.head;if(node){node.computeWorldMatrix(true);head.copyFrom(node.absolutePosition);}
  visual?.lids?.(to>.5?0:1);return true;
 };
 return {
  /** Whoever lies there; null while his model is on the way. */get visual(){return visual;},
  // Every frame of the chapter: he is laid down as soon as he is there, and forgotten with his model.
  update(){const next=member(SICK_BOY)?.visual??null;if(next===visual)return;visual=next;of=null;rig=null;bare();head.setAll(0);visual?.roam?.(null);visual?.layer?.(layer);},
  // 'abed' | 'abedWake'
  pose(name){to=name==='abedWake'?1:0;if(!to)well=0;},
  get awake(){return to>.5;},
  /** The quilt and the light, while he lies there. */get quilt(){return quilt;},get light(){return light;},
  // Her light goes into him, from under her hands. False: he is not there.
  tend(){if(!light||!this.breast(at))return false;light.begin(at,one.yaw);return true;},
  // His breast and his face, for the light, her hands and the lens. False: he is not there yet.
  breast(out){const at=rig?.find('mixamorig:Spine2');if(!at||!visual)return false;at.computeWorldMatrix(true);out.x=at.absolutePosition.x;out.y=at.absolutePosition.y;out.z=at.absolutePosition.z;return true;},
  face(out){if(!rig||!head.lengthSquared())return false;out.x=head.x;out.y=head.y;out.z=head.z;return true;},
  leave(){bare();visual?.layer?.(null);visual=null;of=rig=null;to=well=0;},
 };
}
