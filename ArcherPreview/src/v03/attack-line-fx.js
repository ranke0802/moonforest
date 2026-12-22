// The mark that says which way a blow comes (0.4, attack-lines.js): a crescent on the foe, on the side the limb is
// drawn back to, sweeping shut as the blow nears. A straight blow shows a closing ring in front of the chest.
// A sword already held to meet it turns the mark from amber to pale blue, so the answer is seen before it lands.
//
// Cost: one mesh of SLOTS quads, one draw call while a blow is coming, off otherwise; its 4*SLOTS vertices are
// rewritten only while live. No allocation per frame. Scene-scoped with the attack cues (boot.js): prepared behind
// the loading cover, reset() on map leave, dispose() with the scene.
import {BoundingInfo,Mesh,Vector3,VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {hitMarkMaterial} from './hit-marks.js';
import {LINE_VECTOR} from './attack-lines.js';

export const LINE_MARK=Object.freeze({slots:3,size:.92,forward:.42,side:.34,up:.26,appear:.14,after:.12});
const CORNER=[[-1,-1],[1,-1],[1,1],[-1,1]];
const vertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 cue;
 attribute vec4 look;
 uniform mat4 viewProjection;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 void main(){vCue=cue;vLook=look;vPoint=position;gl_Position=viewProjection*vec4(position,1.);}`;
const fragment=`
 precision highp float;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 ${CAVE_FOG_GLSL}
 void main(){
  if(caveFogHidesInk(vPoint)||vLook.y<=.004)discard;
  // vCue.xy: quad (-1..1), vCue.zw: the line's direction (0,0 straight). vLook: progress, strength, met, shape.
  vec2 p=vCue.xy;float r=length(p),t=clamp(vLook.x,0.,1.),met=vLook.z;
  float ink=0.,core=0.;
  if(vLook.w<.5){
   // Crescent: the arc of the swing, brightest at its leading end.
   vec2 d=normalize(vCue.zw+vec2(1e-5)),n=vec2(-d.y,d.x);
   float a=atan(dot(p,n),dot(p,d)),span=mix(.55,1.35,t),arc=1.-smoothstep(span*.82,span,abs(a));
   float body=1.-smoothstep(.0,mix(.20,.13,t)*(1.-.75*abs(a)/span),abs(r-.68));
   ink=arc*body;core=arc*(1.-smoothstep(0.,.055,abs(r-.68)));
   // The point of an arrow in the middle of the arc: where the blow goes.
   vec2 q=vec2(dot(p,d),abs(dot(p,n)));
   float tip=1.-smoothstep(0.,.06,max(q.y-(.52-q.x)*-.55-.001,abs(q.x-.40)-.13));
   ink=max(ink,tip*.8*step(.27,q.x)*step(q.x,.53)*step(q.y,(q.x-.24)*.8));
  }else{
   float radius=mix(.92,.30,t);
   ink=1.-smoothstep(0.,.10,abs(r-radius));core=1.-smoothstep(0.,.035,abs(r-radius));
   ink=max(ink,(1.-smoothstep(.05,.11,r))*.7);
  }
  vec3 amber=mix(vec3(.95,.42,.10),vec3(1.,.86,.42),t),steel=vec3(.55,.86,1.);
  vec3 tone=mix(amber,steel,met);
  float alpha=clamp(ink*.86,0.,1.)*vLook.y;
  gl_FragColor=vec4(tone*alpha+vec3(1.,.97,.88)*core*vLook.y*(.35+.45*t),alpha);
 }`;

export function createAttackLineMarks({scene,camera=()=>scene.activeCamera,met=()=>false}){
 const N=LINE_MARK.slots,mesh=new Mesh('v03-attack-lines',scene),data=new VertexData();
 data.positions=new Float32Array(N*12);data.indices=new Uint16Array(N*6);
 for(let s=0;s<N;s++)data.indices.set([s*4,s*4+1,s*4+2,s*4,s*4+2,s*4+3],s*6);
 data.applyToMesh(mesh,true);
 const positions=new Float32Array(N*12),cues=new Float32Array(N*16),looks=new Float32Array(N*16);
 for(let s=0;s<N;s++)for(let k=0;k<4;k++){cues[(s*4+k)*4]=CORNER[k][0];cues[(s*4+k)*4+1]=CORNER[k][1];}
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);mesh.setVerticesData('look',looks,true,4);
 mesh.material=hitMarkMaterial(scene,'v03-attack-lines',vertex,fragment,['position','cue','look'],[],[]);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;mesh.renderingGroupId=0;
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));mesh.setEnabled(false);
 let ready=false,disposed=false,live=0;
 prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false}).then(()=>{ready=!disposed;}).catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] attack line preparation',error);});
 // One slot per foe that is winding up; a mark fades in and lingers a moment after the blow.
 const slots=Array.from({length:N},()=>({foe:null,serial:-1,age:0,gone:0}));
 const toEye=new Vector3(),right=new Vector3(),up=new Vector3(),centre=new Vector3();
 function hide(s){for(let k=0;k<4;k++)looks[(s*4+k)*4+1]=0;}
 return {
  scene,get ready(){return ready;},get live(){return live;},
  update(dt,encounters,player,threat){
   if(disposed)return;live=0;
   const eye=camera()?.globalPosition;
   if(encounters&&player)for(const foe of encounters){
    const line=foe?.attackLine,s=foe?.tellState;
    if(!foe?.active||!s?.windup||!line?.line)continue;
    let slot=slots.find(row=>row.foe===foe);
    if(!slot){slot=slots.find(row=>!row.foe);if(!slot)continue;slot.foe=foe;slot.serial=-1;}
    if(slot.serial!==line.serial){slot.serial=line.serial;slot.age=0;}
    slot.gone=0;
   }
   for(let i=0;i<N;i++){
    const slot=slots[i],foe=slot.foe;if(!foe)continue;
    const line=foe.attackLine,s=foe.tellState,coming=foe.active&&foe.brain?.hp>0&&!(foe.brain.stagger>0)&&s?.windup&&line?.line;
    slot.age+=dt;if(!coming){slot.gone+=dt;if(slot.gone>=LINE_MARK.after||!foe.active){slot.foe=null;hide(i);continue;}}
    if(!line?.line||!eye||!player){hide(i);continue;}
    const p=foe.actor.position,body=foe.attackBodyHeight??1.5,v=LINE_VECTOR[line.line],dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz)||1;
    // Right of the warrior who faces the foe, as in attack-lines.js.
    const rx=dz/d,rz=-dx/d,scale=Math.min(1.55,body)*LINE_MARK.size*.5;
    centre.set(p.x+dx/d*LINE_MARK.forward+rx*v[0]*LINE_MARK.side*body,p.y+body*.62+v[1]*LINE_MARK.up*body,p.z+dz/d*LINE_MARK.forward+rz*v[0]*LINE_MARK.side*body);
    toEye.set(eye.x-centre.x,eye.y-centre.y,eye.z-centre.z);const len=toEye.length()||1;toEye.scaleInPlace(1/len);
    right.set(toEye.z,0,-toEye.x);const flat=right.length()||1;right.scaleInPlace(1/flat);Vector3.CrossToRef(right,toEye,up);if(up.y<0)up.scaleInPlace(-1);
    // The line is told in the warrior's left and right: seen from the front, the picture is mirrored with it.
    const facing=right.x*rx+right.z*rz>=0?1:-1;
    const progress=coming?1-s.remaining/Math.max(line.full,s.remaining,.05):1,strength=Math.min(1,slot.age/LINE_MARK.appear)*(1-slot.gone/LINE_MARK.after)*(foe===threat?.foe?1:.62);
    const answered=foe===threat?.foe&&met(line.line)?1:0,straight=line.line==='center'?1:0;
    for(let k=0;k<4;k++){
     const q=i*4+k,x=CORNER[k][0]*scale,y=CORNER[k][1]*scale;
     positions[q*3]=centre.x+right.x*x+up.x*y;positions[q*3+1]=centre.y+right.y*x+up.y*y;positions[q*3+2]=centre.z+right.z*x+up.z*y;
     cues[q*4+2]=v[0]*facing;cues[q*4+3]=v[1];
     looks[q*4]=progress;looks[q*4+1]=strength;looks[q*4+2]=answered;looks[q*4+3]=straight;
    }
    live++;
   }
   if(!live){if(mesh.isEnabled(false))mesh.setEnabled(false);return;}
   mesh.updateVerticesData('position',positions,false,false);mesh.updateVerticesData('cue',cues,false,false);mesh.updateVerticesData('look',looks,false,false);
   if(ready&&!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  reset(){for(let i=0;i<N;i++){slots[i].foe=null;hide(i);}live=0;if(!mesh.isDisposed())mesh.setEnabled(false);},
  dispose(){if(disposed)return;disposed=true;this.reset();mesh.material?.dispose();mesh.dispose();},
  inspect:()=>({live,ready,enabled:!mesh.isDisposed()&&mesh.isEnabled(false),slots:slots.map(row=>row.foe?.attackLine?.line??null)}),
 };
}
