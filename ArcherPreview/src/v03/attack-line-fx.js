// The mark that says which way a blow comes (0.4, attack-lines.js), painted anew 2026-12-23 (user: "애들 장난감 같지 않음?" of the
// closing ring with a dot, which together with the star on the head made a gun sight). Cuts of ink on the foe, from the side the
// limb is drawn back to through its middle: one for a weapon, three claws for a beast. Embers run through them the way the blow
// will go and reach the point as it lands. A straight blow: a beast's fangs close from above and below, a weapon's is one narrow cut.
// A sword already held to meet it turns the embers to pale steel, so the answer is seen before it lands.
//
// Cost: one mesh of SLOTS quads, one draw call while a blow is coming, off otherwise; its 4*SLOTS vertices are
// rewritten only while live. No allocation per frame. Scene-scoped with the attack cues (boot.js): prepared behind
// the loading cover, reset() on map leave, dispose() with the scene.
import {BoundingInfo,Mesh,Vector3,VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {hitMarkMaterial} from './hit-marks.js';
import {LINE_VECTOR} from './attack-lines.js';
import {unseen} from './attack-tells.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

export const LINE_MARK=Object.freeze({slots:3,size:1.04,forward:.42,jaws:.30,side:.15,up:.12,appear:.14,after:.12});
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
 uniform sampler2D uAtlas;
 varying vec4 vCue; // xy: the card (-1..1), zw: the side of the blow (0,0 straight)
 varying vec4 vLook; // progress, strength, met, 0 weapon · 1 claws · 2 straight weapon · 3 fangs
 varying vec3 vPoint;
 ${CAVE_FOG_GLSL}
 void main(){
  if(caveFogHidesInk(vPoint)||vLook.y<=.004)discard;
  vec2 p=vCue.xy;float t=clamp(vLook.x,0.,1.),met=vLook.z,kind=vLook.w;
  // x: along the stroke, -1 where the blow starts, 1 its point. side: 0 in the middle of it, 1 at its edge.
  float x=0.,side=9.,seed=0.;
  if(kind<1.5){
   // Cuts that go the way of the blow: from the side it comes from, through the middle. One long one, or three claws.
   vec2 d=normalize(vCue.zw+vec2(1e-5)),n=vec2(-d.y,d.x)*(d.x*d.y<0.?1.:-1.);float l=dot(p,d),w=dot(p,n);
   if(kind<.5){x=(.22-l)/.74;side=abs(w-.15*(1.-x*x)+.06)/max(.004,.088*pow(max(0.,(1.+x)*.5),.80)*pow(max(0.,1.-x),.45)*1.32);}
   else{float row=clamp(floor(w/.21+.5),-1.,1.),own=row*.5+.5;seed=own*.37;x=(.20-.13*row-l)/(.66-.10*abs(row-.3));side=abs(w-.21*row-.07*(1.-x*x)+.03)/max(.004,.060*pow(max(0.,(1.+x)*.5),.75)*pow(max(0.,1.-x),.45)*1.35);}
  }else if(kind<2.5){
   // One narrow cut, almost upright: the embers run from both its ends to the middle.
   vec2 q=vec2(p.x+.17*p.y,p.y)/.86;x=1.-2.*abs(q.y);seed=step(0.,q.y)*.4;side=abs(q.x+.05*q.y*q.y)/max(.004,.088*pow(max(0.,1.-abs(q.y)),.72));
  }else{
   // Fangs: three from above, two from below, broad at the root and bent, they close as it bites.
   float s=p.y>0.?1.:-1.,upper=step(0.,p.y),cell=upper>.5?clamp(floor(p.x/.25+.5),-1.,1.):clamp(floor(p.x/.25),-1.,0.)+.5,mid=cell*.25;
   float gap=mix(.17,-.09,t*t),long0=(upper>.5?.24+.12*abs(cell):.28),h=(abs(p.y)-gap)/long0;seed=cell*.29+s*.1;
   x=1.-2.*h;float bend=cell*.12*h*h-cell*.04;side=h<0.||h>1.?9.:abs(p.x-mid-bend)/max(.004,.072*pow(h,.80)*pow(max(0.,1.-h),.28)*1.45);
  }
  if(side>1.6||abs(x)>1.)discard;
  float grown=kind>2.5?1.2:mix(.05,1.15,smoothstep(0.,.80,t));
  vec4 hair=texture2D(uAtlas,vec2(x*.34+seed+.13,side*.20*sign(p.y+p.x)+.62)),fine=texture2D(uAtlas,p*.9+seed);
  // The stroke grows the way the blow will go: half of it at once, its point with the embers. Its tail is dry.
  float dry=smoothstep(-.25,-1.,x)*.62,ragged=side+(fine.g-.5)*.42,ink=(1.-smoothstep(.90,1.02,ragged))*smoothstep(dry-.10,dry+.10,hair.r*.8+.22)*(1.-smoothstep(grown-.10,grown,x+(fine.g-.5)*.20));
  if(ink<.02)discard;
  // Embers: they have come this far.
  float front=t*2.12-1.02,behind=front-x,lit=smoothstep(-.03,.05,behind+(fine.r-.5)*.16),heat=lit*(.40+.60*exp(-max(0.,behind)*2.0));heat=max(heat,smoothstep(.84,.97,t))*(1.-.42*smoothstep(.10,.60,side));
  float core=1.-smoothstep(.34,.62,ragged+(1.-heat)*.20);
  vec3 low=mix(vec3(.36,.030,.012),vec3(.16,.22,.30),met),mid=mix(vec3(.95,.24,.045),vec3(.55,.70,.86),met),hot=mix(vec3(1.,.78,.38),vec3(.97,.99,1.),met);
  vec3 ember=mix(mix(low,mid,smoothstep(.12,.52,heat)),hot,smoothstep(.70,1.,heat));
  float glow=core*smoothstep(.04,.30,heat+.10*met),alpha=ink*min(1.,vLook.y*1.25)*.96;
  // A hem of dull red on the ink, or nothing of an unlit stroke would be seen at night.
  vec3 body=mix(vec3(.045,.028,.028),low*1.25,smoothstep(.72,.95,ragged)*.75);
  gl_FragColor=vec4(mix(body,ember,glow)*alpha,alpha);
 }`;

// Claws and fangs, or a weapon.
const BEASTS=new Set(['bear','wolf','boar','fox','ghoul-warrior','zombie']),beastly=foe=>!!foe.v02ContactParts||!!foe.regularWolfId||BEASTS.has(foe.kind);

export function createAttackLineMarks({scene,camera=()=>scene.activeCamera,met=()=>false}){
 const N=LINE_MARK.slots,mesh=new Mesh('v03-attack-lines',scene),data=new VertexData();
 data.positions=new Float32Array(N*12);data.indices=new Uint16Array(N*6);
 for(let s=0;s<N;s++)data.indices.set([s*4,s*4+1,s*4+2,s*4,s*4+2,s*4+3],s*6);
 data.applyToMesh(mesh,true);
 const positions=new Float32Array(N*12),cues=new Float32Array(N*16),looks=new Float32Array(N*16);
 for(let s=0;s<N;s++)for(let k=0;k<4;k++){cues[(s*4+k)*4]=CORNER[k][0];cues[(s*4+k)*4+1]=CORNER[k][1];}
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);mesh.setVerticesData('look',looks,true,4);
 const atlas=acquireVfxAtlas(scene);
 mesh.material=hitMarkMaterial(scene,'v03-attack-lines',vertex,fragment,['position','cue','look'],[],['uAtlas']);if(atlas)mesh.material.setTexture('uAtlas',atlas);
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
    if(!foe?.active||!s?.windup||!line?.line||unseen(foe))continue;
    let slot=slots.find(row=>row.foe===foe);
    if(!slot){slot=slots.find(row=>!row.foe);if(!slot)continue;slot.foe=foe;slot.serial=-1;}
    if(slot.serial!==line.serial){slot.serial=line.serial;slot.age=0;}
    slot.gone=0;
   }
   for(let i=0;i<N;i++){
    const slot=slots[i],foe=slot.foe;if(!foe)continue;
    const line=foe.attackLine,s=foe.tellState,coming=foe.active&&foe.brain?.hp>0&&!(foe.brain.stagger>0)&&s?.windup&&line?.line&&!unseen(foe);
    slot.age+=dt;if(!coming){slot.gone+=dt;if(slot.gone>=LINE_MARK.after||!foe.active){slot.foe=null;hide(i);continue;}}
    if(!line?.line||!eye||!player){hide(i);continue;}
    const jaws=foe.nodes?.head??null,p=foe.actor.position,body=foe.attackBodyHeight??1.5,v=LINE_VECTOR[line.line],dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz)||1;
    // Right of the warrior who faces the foe, as in attack-lines.js.
    const rx=dz/d,rz=-dx/d,scale=Math.min(1.55,body)*LINE_MARK.size*.5;
    centre.set(p.x+dx/d*LINE_MARK.forward+rx*v[0]*LINE_MARK.side*body,p.y+body*.62+v[1]*LINE_MARK.up*body,p.z+dz/d*LINE_MARK.forward+rz*v[0]*LINE_MARK.side*body);
    // On four legs it strikes with its head, which is a good way before its middle: the mark is at the jaws.
    if(jaws){const h=jaws.getAbsolutePosition(),out=LINE_MARK.jaws,wide=LINE_MARK.side;centre.set(h.x+dx/d*out+rx*v[0]*wide,h.y-.05+v[1]*LINE_MARK.up,h.z+dz/d*out+rz*v[0]*wide);}
    toEye.set(eye.x-centre.x,eye.y-centre.y,eye.z-centre.z);const len=toEye.length()||1;toEye.scaleInPlace(1/len);
    right.set(toEye.z,0,-toEye.x);const flat=right.length()||1;right.scaleInPlace(1/flat);Vector3.CrossToRef(right,toEye,up);if(up.y<0)up.scaleInPlace(-1);
    // The line is told in the warrior's left and right: seen from the front, the picture is mirrored with it.
    const facing=right.x*rx+right.z*rz>=0?1:-1;
    const progress=coming?1-s.remaining/Math.max(line.full,s.remaining,.05):1,strength=Math.min(1,slot.age/LINE_MARK.appear)*(1-slot.gone/LINE_MARK.after)*(foe===threat?.foe?1:.62);
    const answered=foe===threat?.foe&&met(line.line)?1:0,look=(line.line==='center'?2:0)+(beastly(foe)?1:0);
    for(let k=0;k<4;k++){
     const q=i*4+k,x=CORNER[k][0]*scale,y=CORNER[k][1]*scale;
     positions[q*3]=centre.x+right.x*x+up.x*y;positions[q*3+1]=centre.y+right.y*x+up.y*y;positions[q*3+2]=centre.z+right.z*x+up.z*y;
     cues[q*4+2]=v[0]*facing;cues[q*4+3]=v[1];
     looks[q*4]=progress;looks[q*4+1]=strength;looks[q*4+2]=answered;looks[q*4+3]=look;
    }
    live++;
   }
   if(!live){if(mesh.isEnabled(false))mesh.setEnabled(false);return;}
   mesh.updateVerticesData('position',positions,false,false);mesh.updateVerticesData('cue',cues,false,false);mesh.updateVerticesData('look',looks,false,false);
   if(ready&&!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  reset(){for(let i=0;i<N;i++){slots[i].foe=null;hide(i);}live=0;if(!mesh.isDisposed())mesh.setEnabled(false);},
  dispose(){if(disposed)return;disposed=true;this.reset();mesh.material?.dispose();mesh.dispose();releaseVfxAtlas(scene);},
  inspect:()=>({live,ready,enabled:!mesh.isDisposed()&&mesh.isEnabled(false),slots:slots.map(row=>row.foe?.attackLine?.line??null)}),
 };
}
