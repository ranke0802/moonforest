// The hall of the one on the throne (chapter 2, c2-table; user 2026-12-30: the paintings go, the models tell it). A place of its own, far over the cave: a floor of black stone, stairs, what is left of a nave (columns,
// arches, torn banners), no roof, and a great cold moon behind the throne, so that he who sits there is only a dark shape before it: taken from the author's own painting, the horns as long as his head is high (user, 18:11),
// a thin light that follows his form, no face, a gleam of the eyes. Elena and Vivian are the game's own.
//
// Everything wears its own colours, no fog and no light of the map (act4b-hall-glsl.js): sky, stone, floor, banners, he and his throne, the cloth over him who lies behind her. The two women keep their paint under the
// moon's light (npc-look.js). What moves is act4b-hall-fx.js. The lens is here too (look): the moon is hung behind him anew for every shot, as a stage hangs it.
// Lifetime: made in prepare(), gone with close(). Draws: sky, stone, floor, cloth, banners, smoke, he (twice: his dark, and the same corners once more for the line round him), his arm, the brass and the glass of the hourglass,
// and what the moment needs (crack, shadow, ball, soft light): eighteen at most, in place of the hundreds of the cave.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Quaternion,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {bannerShape,hallShape,PILLARS,STAIRS,DECK,THRONE} from './act4b-hall-shape.js';
import {lordShape} from './act4b-lord-shape.js';
import {shroudShape} from './act4b-shroud-shape.js';
import {BANNER_FS,BANNER_VS,FLOOR_FS,LORD_FS,PLAIN_VS,SHROUD_FS,SKY_FS,SKY_VS,SMOKE_FS,SMOKE_VS,STONE_FS} from './act4b-hall-glsl.js';
import {createHallFx} from './act4b-hall-fx.js';

const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,a,b)=>ease((t-a)/(b-a)),lerp=(a,b,k)=>a+(b-a)*k;
// Where the moon's light comes from for whoever kneels here: from behind the throne, a little over it.
const MOONWARD=new Vector3(.05,.36,.93).normalize();
// The lens: metres in the hall's own frame, from the first place to the second between `from` and `seconds`. of: measured from somebody's head (e, v) instead. behind: the point of the hall the moon hangs behind,
// size: how large (its radius in radians). first: another shot of this list for so many seconds, then a cut. Eight places: floor, bow and roll are one, vassal and her too.
const T=THRONE,SHOTS=Object.freeze({
 // Her knees on the stone, and up along the pillars to the sky where a roof should be.
 floor:{eye:[[1.32,.40,-1.62],[1.30,.46,-1.60]],aim:[[-.06,.30,.10],[5.4,8.0,8.6]],from:1.2,seconds:5.0,behind:[0,T.y+3,T.z],size:.128},
 wide:{eye:[[-.62,1.46,-9.0],[-.52,1.40,-8.3]],aim:[[-.10,2.22,6],[-.10,2.30,6]],seconds:14,fov:.76,behind:[0,T.y+2.62,T.z],size:.142},
 bow:{eye:[[1.32,.62,-1.95],[1.26,.60,-1.80]],aim:[[-.42,.58,.35],[-.42,.56,.35]],seconds:9,behind:[0,T.y+3,T.z],size:.128},
 vassal:{eye:[[-.50,.90,1.62],[-.52,.88,1.56]],aim:[[-1.10,.80,.12],[-1.10,.80,.12]],seconds:9,fov:.60,behind:[0,T.y+3,T.z],size:.128},
 her:{of:'e',eye:[[-.42,.00,1.52],[-.40,.00,1.44]],aim:[[-.02,-.075,0],[-.02,-.070,0]],seconds:9,fov:.44,behind:[0,T.y+3,T.z],size:.128},
 // He who lies behind her, her ribbon over him, and her back beyond.
 shroud:{eye:[[.72,.60,-3.72],[.66,.58,-3.58]],aim:[[.18,.44,-1.4],[.18,.44,-1.4]],seconds:9,behind:[0,T.y+3.2,T.z],size:.128},
 below:{eye:[[1.9,2.7,5.6],[1.6,2.95,6.3]],aim:[[.05,T.y+1.62,T.z],[.05,T.y+1.68,T.z]],seconds:12,fov:.48,behind:[-.10,T.y+2.10,T.z],size:.172},
 // Over his shoulder, down to where she is.
 above:{eye:[[.75,T.y+4.25,T.z+2.20],[.70,T.y+4.12,T.z+2.02]],aim:[[-1.0,1.90,5.95],[-1.0,1.80,5.95]],seconds:12,fov:.54,behind:[0,T.y+60,T.z+160],size:.05},
 finger:{eye:[[-.86,T.y+1.02,T.z-3.80],[-.78,T.y+1.06,T.z-3.55]],aim:[[.42,T.y+2.06,T.z-.60],[.42,T.y+2.06,T.z-.60]],seconds:8,fov:.46,behind:[.46,T.y+2.20,T.z-.6],size:.232},
 roll:{first:Object.freeze({shot:'finger',until:.80}),eye:[[1.12,.36,-1.36],[1.34,.40,-.66]],aim:[[.20,1.55,7],[.16,.15,.72]],from:.9,seconds:3.6,behind:[0,T.y+2.6,T.z],size:.128},
 // Nearer, and a little from below: she has raised it before her face and laughs in tears.
 smile:{of:'e',eye:[[-.20,-.175,.86],[-.155,-.165,.76]],aim:[[.005,-.072,.04],[.005,-.062,.04]],seconds:9,fov:.46,behind:[0,T.y+3,T.z],size:.128},
 hands:{of:'e',eye:[[-.22,-.20,1.04],[-.18,-.18,.96]],aim:[[0,-.14,.08],[0,-.14,.08]],seconds:10,behind:[0,T.y+3,T.z],size:.128},
});
// Smoke at the foot of the throne: where each card stands (across, along), half its width, its height.
const SMOKE=Object.freeze([[.6,T.z+1.7,4.6,1.55],[-.5,T.z-1.15,3.4,.92],[.9,T.z-1.62,2.9,.62]]);
// Soft noise that repeats: 256 x 256, one number a point.
function grainOf(scene){
 const n=256,data=new Uint8Array(n*n),sum=new Float32Array(n*n);
 const put=(size,much,seed)=>{const g=new Float32Array(size*size);let s=seed;for(let i=0;i<g.length;i++){s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;g[i]=((t^t>>>14)>>>0)/4294967296;}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*size,v=y/n*size,i=u|0,j=v|0,a=ease(u-i),b=ease(v-j),q=(p,r)=>g[(r%size)*size+p%size];sum[y*n+x]+=much*lerp(lerp(q(i,j),q(i+1,j),a),lerp(q(i,j+1),q(i+1,j+1),a),b);}};
 put(4,.42,11);put(8,.27,23);put(16,.16,37);put(32,.09,53);put(64,.06,71);let lo=9,hi=-9;for(const v of sum){lo=Math.min(lo,v);hi=Math.max(hi,v);}for(let i=0;i<sum.length;i++)data[i]=Math.round((sum[i]-lo)/(hi-lo)*255);
 const texture=new RawTexture(data,n,n,Constants.TEXTUREFORMAT_R,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;return texture;
}

// She laughs in tears (act 'smile'): seconds, and the mouth from then on. The smile comes, breaks, comes again. SOBS: when her shoulders shake, for how long.
const LAUGH=Object.freeze([[0,'cry'],[.45,'E'],[1.55,'pain'],[1.80,'E'],[2.75,'cry'],[3.05,'E'],[5.3,'pain'],[5.55,'E'],[8.2,'cry'],[8.5,'E']]),SOBS=Object.freeze([[.40,1.0],[1.70,1.3],[2.95,1.6],[5.45,1.4],[8.4,1.3]]);

export default function make(stage){
 const made=[],own=[],lamps=new Map(),moon=new Vector3(0,.3,.95),home=new Vector3(),eyeAt=new Vector3(0,1,-9),how=new Vector4(.125,0,1,0),line=new Vector4(0,0,1,0),deck=new Vector4(0,0,0,T.y),warm=new Vector4(0,0,0,0),who=new Array(12).fill(0),base=new Vector3(),hold=new Vector3(),wrists={left:new Vector3(),right:new Vector3()};
 let scene=null,root=null,sky=null,stone=null,floor=null,grain=null,fx=null,seat=null,time=0,holds=false,raised=0,laughs=-1,based=null,hung=null;
 const keep=thing=>{made.push(thing);return thing;};
 function paint(name,vertexSource,fragmentSource,more=[],{blend=null}={}){
  const material=keep(new ShaderMaterial('v04-hall-'+name,scene,{vertexSource,fragmentSource},{attributes:['position','normal','color'],uniforms:['world','viewProjection','eye','moon','how','line','deck',...more],samplers:['grain'],needAlphaBlending:blend!==null}));
  material.setTexture('grain',grain);material.setVector3('eye',eyeAt);material.setVector3('moon',moon);material.setVector4('how',how);material.setVector4('line',line);material.setVector4('deck',deck);material.backFaceCulling=false;if(blend!==null){material.alphaMode=blend;material.disableDepthWrite=true;}own.push(material);return material;
 }
 function mesh(name,{positions,normals=null,colors=null,indices},material,{updatable=false}={}){
  const one=keep(new Mesh('v04-hall-'+name,scene)),data=new VertexData();data.positions=positions;data.normals=normals??new Float32Array(positions.length);data.colors=colors??new Float32Array(positions.length/3*4).fill(1);data.indices=indices;data.applyToMesh(one,updatable);
  one.material=material;one.parent=root;one.isPickable=false;one.receiveShadows=false;one.alwaysSelectAsActiveMesh=true;one.metadata={scenery:true,caveNoShadow:true};return one;
 }
 async function prepare(){
  scene=stage.scene;if(!scene)return;
  root=keep(new TransformNode('v04-hall',scene));root.setEnabled(false);grain=keep(grainOf(scene));
  // the sky: a box round the lens
  sky=mesh('sky',{positions:[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices:[0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,3,2,6,3,6,7,0,3,7,0,7,4,1,5,6,1,6,2]},paint('sky',SKY_VS,SKY_FS));
  stone=mesh('stone',hallShape(),paint('stone',PLAIN_VS,STONE_FS,['warm','mid']));const F=46;
  floor=mesh('floor',{positions:[-F,0,-F,F,0,-F,F,0,F,-F,0,F],normals:[0,1,0,0,1,0,0,1,0,0,1,0],indices:[0,1,2,0,2,3]},paint('floor',PLAIN_VS,FLOOR_FS(PILLARS.length),['home','pillar','who','warm','slope']));
  floor.material.setArray4('pillar',PILLARS.flatMap(([x,z,tall,r])=>[x,z,tall,r*1.05]));floor.material.setVector4('slope',new Vector4(STAIRS.from,DECK.y/(DECK.z-STAIRS.from),STAIRS.half[0],(STAIRS.half[0]-STAIRS.half[1])/(DECK.z-STAIRS.from)));
  floor.material.setVector3('home',home);floor.material.setArray4('who',who);for(const one of [floor,stone])one.material.setVector4('warm',warm);
  // he who lies under the shroud
  const cloth=shroudShape();mesh('figures',{positions:cloth.positions,normals:cloth.normals,colors:cloth.colors,indices:cloth.indices},paint('figures',PLAIN_VS,SHROUD_FS));
  // he on the throne, turned to them, as tall as he is: single-pass dark form + Fresnel rim in LORD_FS (no duplicate 35k-tri -rim hull or rounder blowup)
  seat=keep(new TransformNode('v04-hall-seat',scene));seat.parent=root;seat.position.set(0,T.y,T.z);seat.rotation.y=Math.PI;seat.scaling.setAll(T.size);
  const lord=lordShape(),black=paint('lord',PLAIN_VS,LORD_FS,['glimA','glimB']);
  const both=(name,shape,indices=shape.indices)=>{const one=mesh(name,{positions:shape.positions,normals:shape.normals,colors:shape.paint,indices},black);one.parent=seat;return [one];};
  both('lord',lord.still);mesh('banners',bannerShape(),paint('banners',BANNER_VS,BANNER_FS));
  {const P=[],C=[],I=[];SMOKE.forEach((row,i)=>{for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){P.push(u,v,i);C.push(...row);}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});const smoke=mesh('smoke',{positions:P,colors:C,indices:I},paint('smoke',SMOKE_VS,SMOKE_FS,[],{blend:Constants.ALPHA_PREMULTIPLIED}));smoke.alphaIndex=1;}
  fx=createHallFx({mesh,paint,home,seat,lord,both,sound:(name,options)=>stage.sound?.(name,options)});
  await Promise.all(root.getChildMeshes(false).map(one=>one.material.forceCompilationAsync(one).catch(error=>console.warn('[MoonForest 0.4] the hall: '+one.name,error))));
 }
 // Turned a little after the pose stands, and turned back before the next one: what laughing in tears does to her shoulders, her breast and her head.
 const bent=[],before=[new Quaternion(),new Quaternion(),new Quaternion(),new Quaternion()],small=new Quaternion();let mouth=null;
 function straight(){while(bent.length){const [node,q]=bent.pop();node.rotationQuaternion?.copyFrom(q);}}
 function turn(one,name,x,z){const node=one.rig?.find?.('mixamorig:'+name);if(!node?.rotationQuaternion||bent.length>=before.length)return;const q=before[bent.length].copyFrom(node.rotationQuaternion);bent.push([node,q]);Quaternion.RotationYawPitchRollToRef(0,x,z,small);node.rotationQuaternion.multiplyInPlace(small);node.markAsDirty?.();}
 function laugh(one){
  const living=one?.body?.record?.living;if(laughs<0||!one){if(mouth!==null){mouth=null;living?.say?.(null);}return;}
  let next='cry';for(const [from,shape] of LAUGH)if(laughs>=from)next=shape;if(next!==mouth){mouth=next;living?.say?.(next,{blend:.09});}
  let k=0;for(const [from,long] of SOBS)k=Math.max(k,span(laughs,from,from+.18)*(1-span(laughs,from+long*.6,from+long)));const beat=Math.sin(laughs*27)*k,l=one.rig?.left??1;
  living?.shut?.(.12+.5*span(laughs,1.55,1.7)*(1-span(laughs,1.95,2.15))+.5*span(laughs,5.3,5.45)*(1-span(laughs,5.7,5.9)));
  turn(one,'Spine1',.012*beat,0);turn(one,'LeftShoulder',0,.030*beat*l);turn(one,'RightShoulder',0,-.030*beat*l);turn(one,'Head',-.016*beat,.05*span(laughs,.3,1.8));
 }
 const put=(from,row,out)=>out.set(from.x+row[0],from.y+row[1],from.z+row[2]);
 // Behind what the moon hangs, seen from where the shot begins.
 function hang(s){const [x,y,z]=s.behind;moon.set(home.x+x,home.y+y,home.z+z).subtractInPlace(eyeAt).normalize();how.x=s.size;}
 const headOf=role=>{const one=stage.people.get(role);return one?.head&&one.head.lengthSquared()>1?one.head:null;};
 // The two women by the moon's light alone; theirs again when the picture is over.
 function light(){
  for(const role of ['e','v']){
   const one=stage.people.get(role);if(!one||lamps.has(role))continue;let node=one.body?.root??one.rig?.find?.('mixamorig:Hips');if(!node?.getChildMeshes)continue;while(node.parent)node=node.parent;
   // Soften cheek/jaw shade on face/head meshes (-0.44 cool violet fill vs -0.22 garments) so moonlight does not leave a harsh grey band across Elena's cheek.
   const list=[];for(const m of node.getChildMeshes(false))if(m.metadata?.npcLook){list.push(m);m.metadata.forgeToon=true;m.metadata.forgeLightDir=MOONWARD;m.metadata.forgeHearthGlow=/(?:^|[-\/\s])(face|head)/i.test(m.material?.name??m.name)?-.44:-.22;}if(list.length)lamps.set(role,list);
  }
 }
 function dark(){for(const list of lamps.values())for(const m of list)if(m.metadata){delete m.metadata.forgeToon;delete m.metadata.forgeLightDir;delete m.metadata.forgeHearthGlow;}lamps.clear();}
 return {
  prepare,
  open(){const at=stage.spot([0,0,0]);home.set(at.x,at.y,at.z);if(!root)return;root.position.copyFrom(home);root.setEnabled(true);root.computeWorldMatrix(true);how.w=home.y;deck.y=home.y+T.y;stone.material.setFloat('mid',home.x-.4);floor.material.setVector3('home',home);},
  shot(){based=hung=null;},
  look(asked,age,eye,aim){
   let name=asked,t=age,s=SHOTS[name];if(!s)return false;if(s.first){if(age<s.first.until){name=s.first.shot;s=SHOTS[name];t=s.seconds;}else t=age-s.first.until;}const k=span(t,s.from??0,s.seconds);
   // of somebody: his head as it comes to rest in the first moments of the shot, then no longer
   if(s.of){const head=headOf(s.of);if(based!==name||t<.7){if(!head)return false;if(based!==name)base.copyFrom(head);else Vector3.LerpToRef(base,head,.5,base);based=name;}}else base.copyFrom(home);
   put(base,s.eye[0],eye);if(hung!==name){hung=name;eyeAt.copyFrom(eye);hang(s);}
   eye.x+=(s.eye[1][0]-s.eye[0][0])*k;eye.y+=(s.eye[1][1]-s.eye[0][1])*k;eye.z+=(s.eye[1][2]-s.eye[0][2])*k;put(base,s.aim[0],aim);aim.x+=(s.aim[1][0]-s.aim[0][0])*k;aim.y+=(s.aim[1][1]-s.aim[0][1])*k;aim.z+=(s.aim[1][2]-s.aim[0][2])*k;
   stage.lens?.(s.fov);eyeAt.copyFrom(eye);return true;
  },
  act(name){fx?.act(name);if(name==='hold'){holds=true;raised=0;laughs=-1;}else if(name==='draw'||name==='shade'||name==='flick'){holds=false;raised=0;laughs=-1;}else if(name==='smile'){holds=true;laughs=0;}},
  // Her hands round the ball, before her breast (a pose with `reach:'play'`): the wrists a little under it and to its sides.
  reach(one){
   const chest=one.rig?.find?.('mixamorig:Spine2');if(!chest||one.role!=='e')return null;chest.computeWorldMatrix(true);const c=chest.absolutePosition,s=Math.sin(one.yaw),q=Math.cos(one.yaw),l=one.rig.left??1;
   const bowed=one.pose==='bowOrb',up=ease(raised),out=bowed?.255:.235+.012*up,down=bowed?.13:-.015-.052*up;hold.set(c.x+s*out,c.y-down,c.z+q*out);
   for(let i=0;i<2;i++){const k=i?-1:1;wrists[i?'right':'left'].set(hold.x+q*l*k*.054-s*.072,hold.y-.080,hold.z-s*l*k*.054-q*.072);}return wrists;
  },
  // She looks at what she holds, not down at her knees; as she laughs her face comes up.
  sees(one,out){if(one.role!=='e')return false;const s=Math.sin(one.yaw),q=Math.cos(one.yaw);const up=span(laughs,.5,2.4);out.set(one.head.x+s*.42,one.head.y-.06-.10+.19*up,one.head.z+q*.42);return true;},
  update(dt){straight();if(laughs>=0){laughs+=dt;raised=Math.min(1,laughs/1.5);}time+=dt;how.y=time;fx?.carry(holds?hold:null);fx?.update(dt);},
  draw(){
   if(!root)return;light();const e=stage.people.get('e'),v=stage.people.get('v');laugh(e);
   who[0]=e?e.x-home.x:0;who[1]=e?e.z-home.z:0;who[2]=1.05;who[3]=e?.34:0;who[4]=v?v.x-home.x:0;who[5]=v?v.z-home.z:0;who[6]=.95;who[7]=v?.36:0;who[8]=0;who[9]=T.z;who[10]=T.y+2.5;who[11]=1.5;/* and he, in the mirror of the floor */
   fx?.bind(warm);floor.material.setArray4('who',who);floor.material.setVector4('warm',warm);stone.material.setVector4('warm',warm);
   // the rim's width: 5 mm as the lens sees it, at least a good point of the picture
   {const camera=stage.api?.world?.camera??scene.activeCamera,engine=scene.getEngine(),high=engine.getRenderHeight()||720,wide=engine.getRenderWidth()||1280;line.set(.0046/Math.tan((camera?.fov??.65)/2),1.5/high,wide/high,.075);}
   for(let i=0;i<own.length;i++){const m=own[i];m.setVector3('eye',eyeAt);m.setVector3('moon',moon);m.setVector4('how',how);m.setVector4('line',line);m.setVector4('deck',deck);}
  },
  close(){straight();if(mouth!==null){mouth=null;stage.people.get('e')?.body?.record?.living?.say?.(null);}dark();for(let i=made.length-1;i>=0;i--)made[i].dispose();made.length=own.length=0;root=sky=stone=floor=grain=fx=seat=null;},
  inspect:()=>({hall:!!root,meshes:root?.getChildMeshes(false).filter(m=>m.isEnabled()).length??0,...fx?.inspect()}),
 };
}
