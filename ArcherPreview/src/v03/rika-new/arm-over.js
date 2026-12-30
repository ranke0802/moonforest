// What comes out from under the black cape lies before it. The cape's outer face is drawn some centimetres nearer to the eye than it is, in depth alone (page/src/fur-cape/index.js PULL), so that nothing of her that is
// under it can show through; an arm that has come out in front of it, the hilt and the sword in her hand get the very same here, in the vertex programs of her body, of the sword and of both their lines. So the order of
// arm and cloth stays as it truly is, and place, light and shadow of everything are what they were.
//  const over=createArmOver();  over.wear(meshes): her skins, before their programs are built (body.js dress); over.hold(mesh): a thing in her hand (the sword), all of it; await over.ready(): its new programs are built.
//  over.from(made): once a picture, when the cape stands: made.over [right arm: metres nearer, from where on the arm, over how much of it that grows; left arm: the same; sword and hilt: metres; free], made.nape: the middle
//  of her neck in the world. null (no cape, another one): nothing is nearer than it is.
//  over.sheathed(sheath): once a picture, when sword and sheath hang where they are drawn: the sheath's node (mouth at 0, the way to the point -y) or null. Of a blade that is in it nothing is drawn below its mouth.
// The slim sheath is thinner than the blade of the game's sword (20 mm against 27 at the mouth), and a trophy may have any blade: so it is not laid into it but ends at the mouth. In the vertex programs of the sword
// and of its line whatever lies deeper is lifted to a finger's breadth below the mouth's edge and narrowed to the slit; a little above it the blade has its own width again. The hilt stays as it is. No fragment is
// thrown away for it, and drawn or put away the blade comes out of the mouth and goes into it by itself, however long, wide or bent it is.
// Along an arm a corner has a number (armAt): 0 at the shoulder joint, 1 at the elbow, 2 at the wrist, 3 at the knuckles, 3.6 at the finger tips; the left arm 10 more; -1: no arm.
// Lifetime: the numbers are the body's; the programs belong to her materials and go with them. The sword keeps its own (with nothing to do) when she goes: it is the game's.
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {isRuntimeOutline,outlineMaterial} from '../../character-outlines.js';

const short=name=>name.replace(/^.*mixamorig:/,'');
// Near her neck the cloth itself is hardly drawn forward (a centimetre at the collar, all of it from a hand's breadth on), and above her shoulders there is no cape: a hand or a blade beside her head keeps its true depth.
const NEARER=`uniform vec4 armRight;uniform vec4 armLeft;uniform vec4 armEye;uniform vec4 armNape;
float armNearer(vec3 p,float by,float w){w*=1.-smoothstep(.04,.16,p.y-armNape.y);if(by<=0.||w<=0.)return 0.;by=mix(.010,by,smoothstep(.09,.20,distance(p,armNape.xyz)))*w;return armEye.w*by/max(.05,distance(p,armEye.xyz)-by);}
`;
const ARM=NEARER+`attribute float armAt;
float armPull(vec3 p){bool left=armAt>5.;vec4 a=left?armLeft:armRight;float at=left?armAt-10.:armAt;return at<-.95?0.:armNearer(p,a.x,smoothstep(a.y,a.y+max(a.z,.001),at));}
`,THING=NEARER+`uniform vec4 thingMouth;uniform vec4 thingSlit;
float armPull(vec3 p){return armNearer(p,armNape.w,1.);}
vec3 thingIn(vec3 p){if(p.y>=thingSlit.w)return p;float h=max(0.,p.y-thingMouth.y);vec2 l=thingSlit.xy+h*thingSlit.z;return vec3(thingMouth.x+clamp(p.x-thingMouth.x,-l.x,l.x),max(p.y,thingMouth.y-.03),thingMouth.z+clamp(p.z-thingMouth.z,-l.y,l.y));}
`;
const NAMES=Object.freeze(['armRight','armLeft','armEye','armNape','thingMouth','thingSlit']);
// The sheath's slit, half as wide and half as thick as it is inside (metres on her); how fast the blade gets its own width again above it; where a blade begins in the sword's own measure (equipment.js: the guard is over .50).
export const SLIT=Object.freeze({wide:.0145,thick:.0062,opens:.32,root:.5,dip:.03,tilt:.9,aside:.05});
const OUT=-1e3,nowhere=()=>Float32Array.of(0,OUT,0,0,0,0,0,OUT);
const NONE=Object.freeze({over:new Float32Array(8),nape:new Float32Array([0,-1e3,0]),slit:nowhere()});
/** The same as the program's thingIn: where a corner of the sword is drawn (its own measure), for tests and tools. */
export function thingIn(slit,x,y,z){
 if(y>=slit[7])return [x,y,z];const h=Math.max(0,y-slit[1]),a=slit[4]+h*slit[6],b=slit[5]+h*slit[6],at=(v,l)=>Math.max(-l,Math.min(l,v));return [slit[0]+at(x-slit[0],a),Math.max(y,slit[1]-SLIT.dip),slit[2]+at(z-slit[2],b)];
}
// The four numbers of a draw: whose arm how much nearer, where the eye is, and what a metre nearer is in this picture's depth (clip z = A w + B; B). An even picture (no perspective) has nothing of it.
const row=new Float32Array(24);
function numbersOf(hers,scene){
 const {over:o,nape:n,slit}=hers,p=scene.getProjectionMatrix().m,eye=scene.activeCamera?.globalPosition,on=eye&&p[15]===0&&(o[0]>0||o[3]>0||o[6]>0);
 row[0]=o[0];row[1]=o[1];row[2]=o[2];row[4]=o[3];row[5]=o[4];row[6]=o[5];row[8]=eye?.x??0;row[9]=eye?.y??0;row[10]=eye?.z??0;row[11]=on?p[14]:0;row[12]=n[0];row[13]=n[1];row[14]=n[2];row[15]=o[6];row.set(slit,16);return row;
}
// Whose sword a mesh is. The numbers go with the mesh that is held, not with its paint: whatever else wears that paint (the smith's bench and the view through her eyes draw a copy of the worn sword, a double has one of its own) is drawn whole,
// or by its own sheath. Until 2026-12-31 a sword that was worn put away lay on the anvil as a hilt with a stub of steel, and the hammer fell on nothing (main and the filmer).
const owner=new WeakMap(),heldBy=mesh=>owner.get(mesh)??NONE;
/** The slit a mesh is drawn with (thingIn), for tests and tools: of a sword nobody holds, none. */
export const slitOf=mesh=>heldBy(mesh).slit;
class ArmOver extends MaterialPluginBase{
 constructor(material,hers,thing){super(material,'MoonforestArmOver',345,{MOONFOREST_ARM_OVER:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this.hers=hers;this.thing=thing;this._enable(true);}
 getClassName(){return 'MoonforestArmOver';}
 getAttributes(attributes){if(!this.thing)attributes.push('armAt');}
 getUniforms(){return {ubo:NAMES.map(name=>({name,size:4,type:'vec4'})),vertex:''};}
 hardBindForSubMesh(buffer,scene,engine,subMesh){const r=numbersOf(this.thing?heldBy(subMesh?.getMesh?.()):this.hers,scene);for(let i=0;i<NAMES.length;i++)buffer.updateFloat4(NAMES[i],r[i*4],r[i*4+1],r[i*4+2],r[i*4+3]);}
 getCustomCode(type){return type==='vertex'?{CUSTOM_VERTEX_DEFINITIONS:textOf(this).replace(/^uniform[^\n]*\n/gm,''),...things.has(this._material)?{CUSTOM_VERTEX_UPDATE_POSITION:'positionUpdated=thingIn(positionUpdated);'}:{},CUSTOM_VERTEX_MAIN_END:'gl_Position.z+=armPull(worldPos.xyz);'}:null;}
}
// (the code is asked for while the base class is still being made: a thing is known by its material then)
const things=new WeakSet(),textOf=plugin=>things.has(plugin._material)?THING:ARM;
// The same for a line round them (character-outlines.js, one material for all figures: this is a variant of it). The place is that of the body, before the line is made wider.
const inkOf=(key,text,attributes,first='',whose=mesh=>mesh.metadata.armOver??NONE)=>Object.freeze({key,attributes,uniforms:NAMES,head:text,first,main:'gl_Position.z+=armPull(caveInkPosition);',bind(effect,mesh,scene){const r=numbersOf(whose(mesh),scene);for(let i=0;i<NAMES.length;i++)effect.setFloat4(NAMES[i],r[i*4],r[i*4+1],r[i*4+2],r[i*4+3]);}});
const ARM_INK=inkOf('arm',ARM,['armAt']),THING_INK=inkOf('thing',THING,[],'positionUpdated=thingIn(positionUpdated);',heldBy);

/** Where each corner of her skin is along an arm, from how she was bound (the cape's own measure, /home/claude/cape4/arm-places.js). at(i): where joint i is bound. null: no arm in this mesh. */
export function armPlaces(P,J,W,names,at,out=new Float32Array(P.length/3)){
 const id=n=>names.findIndex(x=>short(x)===n),lines=['Right','Left'].map(s=>['Arm','ForeArm','Hand','HandMiddle1','HandMiddle4'].map(n=>{let i=id(s+n);if(i<0&&n==='HandMiddle4')i=id(s+'HandMiddle3');return i<0?null:at(i);}));
 const side=names.map(n=>{const s=short(n);return /^Right(Arm|ForeArm|Hand)|(armR|sleeveR|puffR|deltR|elbowR|wristR|foreR|bracerR)\d?$/.test(s)?1:/^Left(Arm|ForeArm|Hand)|(armL|sleeveL|puffL|deltL|elbowL|wristL|foreL|bracerL)\d?$/.test(s)?2:0;});let any=false;
 for(let i=0,n=P.length/3;i<n;i++){let r=0,l=0;for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const s=side[J[i*4+k]];if(s===1)r+=w;else if(s===2)l+=w;}if(r+l<.35){out[i]=-1;continue;}const s=l>r?1:0,L=lines[s],x=P[i*3],y=P[i*3+1],z=P[i*3+2];let best=1e9,a=0;any=true;
  for(let q=0;q<4;q++){const A=L[q],B=L[q+1];if(!A||!B)continue;const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],dd=dx*dx+dy*dy+dz*dz+1e-12;let t=((x-A[0])*dx+(y-A[1])*dy+(z-A[2])*dz)/dd;const u=t<0?0:t>1?1:t,e=(x-A[0]-dx*u)**2+(y-A[1]-dy*u)**2+(z-A[2]-dz*u)**2;if(e<best){best=e;a=q===3?3+u*.6:q+u;if(q===0&&t<0)a=Math.max(-.9,t);}}
  out[i]=s*10+a;}
 return any?out:null;
}
const plugins=new WeakMap();
const painted=mesh=>mesh.material?.getClassName?.()==='PBRMaterial'&&mesh.getScene().getEngine().webGLVersion>=2;

export function createArmOver(){
 const hers={over:new Float32Array(8),nape:new Float32Array([0,-1e3,0]),slit:nowhere()},held=[],waits=[],S=new Matrix(),M=new Matrix();
 return {
  hers,
  wear(meshes){
   for(const mesh of meshes){
    const sk=mesh.skeleton;if(!sk||isRuntimeOutline(mesh)||mesh.metadata?.armOver||!mesh.isVerticesDataPresent(VertexBuffer.MatricesIndicesKind))continue;
    const bones=sk.bones,where=new Map(),at=i=>{if(!where.has(i)){const t=bones[i].getAbsoluteInverseBindMatrix().clone().invert().m;where.set(i,[t[12],t[13],t[14]]);}return where.get(i);};
    const W=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind),places=armPlaces(mesh.getVerticesData(VertexBuffer.PositionKind),mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),W,bones.map(b=>b.name),at);if(!places)continue;
    mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),places,'armAt',false,false,1));mesh.metadata={...mesh.metadata,armOver:hers,inkMore:ARM_INK};if(painted(mesh)&&!plugins.has(mesh.material))plugins.set(mesh.material,new ArmOver(mesh.material,hers,false));
   }
  },
  // what else wears her paint and is no arm (the skirt's lining, its lid, the skirt laid on her thighs in a roll): said so, for a program that asks each corner. Without it they counted as a shoulder.
  none(meshes){for(const mesh of meshes)if(mesh&&!mesh.isVerticesDataPresent('armAt'))mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),new Float32Array(mesh.getTotalVertices()).fill(-1),'armAt',false,false,1));},
  // her lines are made after that (character-outlines.js), as that variant: they have to know whose they are
  lines(meshes){for(const mesh of meshes)if(isRuntimeOutline(mesh)&&mesh.parent?.metadata?.armOver===hers)mesh.metadata.armOver=hers;},
  hold(mesh){
   if(!mesh||held.some(h=>h.mesh===mesh))return;held.push({mesh});owner.set(mesh,hers);if(painted(mesh)){let plugin=plugins.get(mesh.material);if(!plugin){things.add(mesh.material);plugins.set(mesh.material,plugin=new ArmOver(mesh.material,hers,true));waits.push(mesh);}plugin.hers=hers;}
   for(const line of mesh.getChildMeshes(true))if(isRuntimeOutline(line)&&line.material){const m=/^moonforest-character-outline(?:-(.+)-exterior)?$/.exec(line.material.name);if(!m)continue;line.metadata.armOver=hers;owner.set(line,hers);line.material=outlineMaterial(line.getScene(),m[1]??false,THING_INK);waits.push(line);}
  },
  ready:()=>Promise.all(waits.splice(0).filter(mesh=>!mesh.isDisposed()&&mesh.material).map(mesh=>mesh.material.forceCompilationAsync(mesh).catch(()=>{}))),
  from(made){const o=hers.over;if(!made?.over||!made.nape){if(o[0]||o[3]||o[6])o.fill(0);return;}o.set(made.over);hers.nape.set(made.nape);},
  sheathed(sheath){
   const slit=hers.slit,sword=held[0]?.mesh;slit.set(NONE.slit);if(!sheath||!sword||sword.isDisposed()||sheath.isDisposed?.())return false;
   // the sheath as it stands to the sword: its mouth, and which way it goes
   const W=sword.computeWorldMatrix(true);W.invertToRef(S);sheath.computeWorldMatrix(true).multiplyToRef(S,M);const m=M.m,w=W.m,own=Math.hypot(w[4],w[5],w[6]),long=Math.hypot(m[4],m[5],m[6]);if(!(own>1e-6&&long>1e-6))return false;
   const aside=SLIT.aside/own,tip=sword.geometry?.extend?.minimum.y??-1;if(m[5]/long<SLIT.tilt||Math.abs(m[12])>aside||Math.abs(m[14])>aside||m[13]<tip)return false;
   slit[0]=m[12];slit[1]=Math.min(m[13],SLIT.root);slit[2]=m[14];slit[4]=SLIT.wide/own;slit[5]=SLIT.thick/own;slit[6]=SLIT.opens;slit[7]=SLIT.root;return true;
  },
  // another's sword from here on, or nobody's
  letGo(){hers.over.fill(0);hers.slit.set(NONE.slit);},
 };
}
