// The rocks and stones of a map in the new look (L1, 2026-12-30): twelve forms in three grades of detail lie as numbers in one small picture, one mesh of nothing but corner numbers draws any of them.
// Three draws for all stones of a map and three for its great rocks, two more while one of them stands before the eye. The game's own rocks stay where they are - they are what stops a walker, what one stands on, what a blade strikes, what throws the shadow near by - they are only not
// drawn (layerMask 0, as cherry-trees.js and first-person-view.js do it: the shadow map still has them).
// Lifetime: eight meshes, two materials (one text), one picture (1.4 MB) for one visit of one map; dispose() frees them and shows the old rocks again.
import {Buffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {bare} from './sky-glsl.js';
import {SITE_GLSL,STAND_GLSL} from './ground-glsl.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {RAMP_COUNT} from './ground-colours.js';
import {rampFor} from './ground-cover.js';
import {STONE_FRAGMENT_GLSL,STONE_VERTEX_GLSL} from './ground-stones-glsl.js';
import {GREAT_LIST,LEVEL_OF,OLD_ROCKS,STONE_NUMBERS,VEIL_LIST,formBoxes,pickStones,rockMemory,stoneBeside,stoneLists} from './ground-stones-place.js';
import {halves} from './ground-rocks.js';
import {cropOn,rowsByStrip} from './kept-crop.js';
import {groundLayOn,groundLayStats} from './ground-lay-fast.js';

// how many of each list at the most, and how high in the picture a rock is when it is drawn finer: a great one of thirteen metres from forty metres on in a thousand triangles, from eighty on in three hundred
const ROOM=Object.freeze({touch:Object.freeze([14,56,300,4,14,44,80,3]),desk:Object.freeze([24,90,420,6,24,64,80,4])}),FINE=Object.freeze({touch:Object.freeze([.26,.040,.50,.25]),desk:Object.freeze([.16,.028,.36,.18])});
const vertexSource=light=>`precision highp float;precision highp int;precision highp sampler2D;
in float aId;in vec4 aStone;in vec4 aSize;in vec4 aKind;
uniform mat4 viewProjection;uniform vec4 lgFrom;uniform vec4 lgHoldAt;uniform sampler2D lgHold;uniform sampler2D lgForms;
out vec3 vStoneP;out vec3 vStoneN;out vec4 vStoneK;out vec4 vStoneL;out vec2 vStoneM;
${light.glsl}${bare(STAND_GLSL)}${bare(STONE_VERTEX_GLSL)}
void main(void){lgStone(aId,aStone,aSize,aKind);}`;
const fragmentSource=light=>`precision highp float;precision highp sampler2DArray;
in vec3 vStoneP;in vec3 vStoneN;in vec4 vStoneK;in vec4 vStoneL;in vec2 vStoneM;
uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgWorm;uniform float lgVeil;uniform vec4 lgRamp[${RAMP_COUNT}];uniform sampler2DArray lgLayers;uniform sampler2D lgNoise;
${light.glsl}${SNOW_GLSL}${bare(SITE_GLSL)}${bare(STONE_FRAGMENT_GLSL)}
void main(void){
 // from one level of detail to the next, and small ones at the end of their reach: each pixel to one of them, never both. What gives way to the eye is a glaze (lgVeil 1)
 float z=vStoneK.z;if(lgVeil<.5&&z<.996){vec2 q=mod(floor(gl_FragCoord.xy),4.);float d=(mod(q.x*2.+q.y*5.+floor(q.x*.5)*3.+floor(q.y*.5)*7.,16.)+.5)/16.;if(z>=0.?z<d:d<-z)discard;}
 gl_FragColor=vec4(lgStoneShade(vStoneP,normalize(vStoneN),vStoneK,vStoneL,vStoneM),mix(1.,z,lgVeil));
}`;
export function createStones({scene,engine,camera,map,touch,light,art,site,tone,stones,table,rockVeil=null}){
 const room=touch?ROOM.touch:ROOM.desk,fine=touch?FINE.touch:FINE.desk,out=stoneLists(room),memory=rockMemory(stones),{levels}=table;
 const forms=RawTexture.CreateRGBATexture(table.half??halves(table.data),table.width,table.height,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);forms.name='look-ground-forms';forms.wrapU=forms.wrapV=Texture.CLAMP_ADDRESSMODE;
 const on=new Vector4(1,1,1,1),worm=new Vector4(0,0,0,0),paints=[];
 const dress=(name,glaze)=>{
  const material=new ShaderMaterial(name,scene,{vertexSource:vertexSource(light),fragmentSource:fragmentSource(light)},{attributes:['aId','aStone','aSize','aKind'],uniforms:['viewProjection','lgSite','lgFrom','lgOn','lgHoldAt','lgWorm','lgVeil','lgRamp',...light.names],samplers:['lgLayers','lgNoise','lgHold','lgForms',...light.samplers],needAlphaBlending:glaze});
  light.wear(material);material.setVector4('lgSite',new Vector4(site.half,.5/site.half,0,0));material.setVector4('lgFrom',new Vector4(0,0,0,0));material.setVector4('lgHoldAt',site.holdAt);material.setVector4('lgOn',on);material.setVector4('lgWorm',worm);material.setFloat('lgVeil',glaze?1:0);paints.push(rampFor(material,tone));
  material.setTexture('lgLayers',art.layers);material.setTexture('lgNoise',art.noise);material.setTexture('lgHold',site.holdTexture);material.setTexture('lgForms',forms);
  // first its depth alone, then its colour once over it: one even glaze
  if(glaze){material.needDepthPrePass=true;material.forceDepthWrite=true;}return material;
 };
 const material=dress('look-stones',false),veilMaterial=dress('look-stones-veil',true);
 const most=Math.max(...levels.map(l=>l.corners)),ids=new Float32Array(most),line=new Uint16Array(most);for(let i=0;i<most;i++)ids[i]=line[i]=i;const idBuffer=new Buffer(engine,ids,false,1);
 // a strip of the kept land (kept-land.js) gets only the stones that reach into it; what gives way to the eye is clear, and never in one
 const boxes=!cropOn()?null:table.boxes??(table.data?formBoxes(table):null);
 const parts=LEVEL_OF.slice(0,levels.length>3?8:GREAT_LIST).map((of,i)=>{
  const level=levels[of],glaze=i%GREAT_LIST===VEIL_LIST,name=i<GREAT_LIST?'look-stones-':'look-rocks-',mesh=new Mesh(name+(glaze?'veil':i%GREAT_LIST),scene),still=new Float32Array(room[i]*16);for(let k=0;k<room[i];k++)still[k*16]=still[k*16+5]=still[k*16+10]=still[k*16+15]=1;
  mesh.setVerticesBuffer(idBuffer.createVertexBuffer('aId',0,1,1));mesh.setIndices(line.subarray(0,level.corners),level.corners);mesh.material=glaze?veilMaterial:material;mesh.sideOrientation=scene.useRightHandedSystem?Material.CounterClockWiseSideOrientation:Material.ClockWiseSideOrientation;   // wound like a glTF model: counter-clockwise from outside
  mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();
  mesh.thinInstanceSetBuffer('matrix',still,16,true);mesh.thinInstanceSetBuffer('aStone',out.stone[i],4,false);mesh.thinInstanceSetBuffer('aSize',out.size[i],4,false);mesh.thinInstanceSetBuffer('aKind',out.kind[i],4,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);
  if(boxes&&!glaze)rowsByStrip(mesh,['aStone','aSize','aKind'],(k,wedge)=>stoneBeside(boxes,out.stone[i],out.size[i],k,wedge));return mesh;
 });
 // --- the map's own rocks: not drawn, but asked whether they are still there. Which of the new ones gives way to the eye, and how far, is decided for the whole look in sky-veil.js (ctx.rockVeil): only one that really hides her.
 const veiled=new Map(),rocks=[],old=[],TALL=.8;let known=-1,mine=null,wait=0,changed=true,told=-1,coming=false;
 const gone=r=>r.destructionHidden===true||r.authoredSuppressed===true||r.fogVisible===false||r.backdropReplaced===true;
 const hiding=[];for(let i=0;i<stones.own;i++)if(stones.rows[i*STONE_NUMBERS+5]>TALL)hiding.push(i);
 const spots=new Float32Array(hiding.length*8),shareOf=new Int32Array(stones.own).fill(-1);hiding.forEach((i,k)=>{const o=i*STONE_NUMBERS,q=stones.rows;spots.set([q[o],q[o+1],q[o+2],0,(q[o+4]+q[o+6])/4,0,q[o+5],5],k*8);shareOf[i]=k;});
 function survey(){
  // (those the author has set down by hand are in a list of their own, and stand for the map's of the same name)
  // An old rock is hidden whether a stone of ours stands for it or not: the map's own row stays in its list beside the one that stands for it.
  const records=map.villageRenderRecords??[],by=new Map();mine=map.authoredPlacementRecords??null;known=records.length;rocks.length=0;old.length=0;for(const r of records)if(r.placement&&OLD_ROCKS[r.placement.asset]){old.push(r);by.set(r.placement.id,r);}for(const r of mine??[])if(r.placement&&(OLD_ROCKS[r.instance?.assetId]||OLD_ROCKS[r.placement.asset])){old.push(r);by.set(r.placement.id,r);}
  for(let i=0;i<stones.ids.length;i++)rocks.push({record:by.get(stones.ids[i])??null,at:i*STONE_NUMBERS+10,share:shareOf[i]});
 }
 function veil(){for(let k=0;k<old.length;k++){const {meshes}=old[k];for(let i=0;i<meshes.length;i++){const mesh=meshes[i];if(mesh.layerMask===0)continue;if(!veiled.has(mesh))veiled.set(mesh,mesh.layerMask);mesh.layerMask=0;}}}
 const unveil=()=>{for(const [mesh,mask] of veiled)if(!mesh.isDisposed?.())mesh.layerMask=mask;veiled.clear();};
 let ready=false,disposed=false,worn=false,last=[NaN,0,0,0,0,0,0],wasLay=null;
 const prevCount=new Int32Array(parts.length).fill(-1),prevBuf=new Array(parts.length).fill(null);
 const prevStone=parts.map((_,i)=>new Float32Array(room[i]*4)),prevSize=parts.map((_,i)=>new Float32Array(room[i]*4)),prevKind=parts.map((_,i)=>new Float32Array(room[i]*4));
 const sameArr=(a,b,n)=>{for(let k=0;k<n;k++)if(a[k]!==b[k])return false;return true;};
 const waiting=(async()=>{for(const mesh of parts){mesh.thinInstanceCount=1;await mesh.material.forceCompilationAsync(mesh,{useInstances:true}).catch(()=>{});mesh.thinInstanceCount=0;}ready=!disposed;})();
 function lay(){
  const layFast=groundLayOn();
  if(wasLay!==layFast){wasLay=layFast;changed=true;prevCount.fill(-1);}
  const eye=camera.globalPosition,m=camera.getViewMatrix().m,k=Math.tan(camera.fov/2),fx=-m[2],fy=-m[6],fz=-m[10];
  const maxMove=layFast?.85:.30,minDot=layFast?.99619:.9998;
  if(!changed&&Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<maxMove&&fx*last[3]+fy*last[4]+fz*last[5]>minDot&&Math.abs(k-last[6])<.004){if(layFast)groundLayStats.stoneSkips++;return;}
  if(layFast)groundLayStats.stoneRuns++;
  memory.cut=!(Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<4);last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;last[3]=fx;last[4]=fy;last[5]=fz;last[6]=k;changed=false;
  const pad=layFast?1.18:1.03;
  pickStones(stones,levels,out,eye.x,eye.y,eye.z,fx,fy,fz,m[0],m[4],m[8],m[1],m[5],m[9],k*pad,k*pad*engine.getAspectRatio(camera),fine,memory);
  for(let i=0;i<parts.length;i++){
   const n=out.count[i],mesh=parts[i];mesh.thinInstanceCount=n;mesh.setEnabled(n>0);
   if(n){
    const len=n*4,buf=mesh.getVertexBuffer('aStone')?.getBuffer?.()?.underlyingResource??null;
    if(layFast&&buf&&buf===prevBuf[i]&&prevCount[i]===n&&sameArr(out.stone[i],prevStone[i],len)&&sameArr(out.size[i],prevSize[i],len)&&sameArr(out.kind[i],prevKind[i],len)){
     groundLayStats.stoneBufSkips++;
     continue;
    }
    prevCount[i]=n;prevBuf[i]=buf;prevStone[i].set(out.stone[i].subarray(0,len));prevSize[i].set(out.size[i].subarray(0,len));prevKind[i].set(out.kind[i].subarray(0,len));
    mesh.thinInstanceBufferUpdated('aStone');mesh.thinInstanceBufferUpdated('aSize');mesh.thinInstanceBufferUpdated('aKind');
   }else{
    prevCount[i]=0;
   }
  }
 }
 return {
  waiting,parts,material,stones,levels,get ready(){return ready;},
  // none fades in, none gives way (ground-part.js calm)
  get calm(){return !coming&&told===(rockVeil?.changed??0);},
  /** the old rocks go only when the new ones can be drawn, and come back when these are taken off */
  show(on){if(on){worn=true;rockVeil?.trees(spots,hiding.length);survey();veil();changed=true;}else{worn=false;unveil();this.rest();}},
  rest(){for(const mesh of parts)mesh.setEnabled(false);changed=true;},
  update(dt){
   if(disposed||!ready||!worn)return;for(let i=0;i<paints.length;i++)paints[i]();if((wait-=dt)<=0){wait=.5;if((map.villageRenderRecords?.length??0)!==known||(map.authoredPlacementRecords??null)!==mine)survey();veil();told=-1;}
   if(told!==(rockVeil?.changed??0)){told=rockVeil?.changed??0;const share=rockVeil?.share;for(let i=0;i<rocks.length;i++){const r=rocks[i],seen=r.record&&gone(r.record)?0:share&&r.share>=0?share[r.share]:1;if(stones.rows[r.at]!==seen){stones.rows[r.at]=seen;changed=true;}}}
   const over=memory.gone;coming=false;for(let i=0;i<over.length;i++)if(over[i]<1){over[i]=Math.min(1,over[i]+dt/.35);changed=coming=true;}
   on.copyFromFloats(tone.on[0],tone.on[1],tone.on[2],tone.on[3]);worm.copyFromFloats(tone.worm[0],tone.worm[1],tone.worm[2],tone.worm[3]);
  },
  /** which rocks are in the picture: asked when the frame is drawn (ground-part.js) */
  lay(){if(!disposed&&ready&&worn)lay();},
  cost(){let draws=0,triangles=0;for(let i=0;i<parts.length;i++)if(out.count[i]){const level=levels[LEVEL_OF[i]];draws+=i%GREAT_LIST===VEIL_LIST?2:1;let t=0;for(let k=0;k<out.count[i];k++)t+=level.triangles[Math.round((out.size[i][k*4+3]-level.first)/level.corners)];triangles+=t;}return {draws,triangles,stones:[...out.count],bytes:table.width*table.height*8};},
  dispose(){if(disposed)return;disposed=true;ready=false;unveil();rockVeil?.trees(null);rocks.length=old.length=0;for(const mesh of parts)mesh.dispose();idBuffer.dispose();material.dispose(false,false);veilMaterial.dispose(false,false);forms.dispose();},
 };
}
