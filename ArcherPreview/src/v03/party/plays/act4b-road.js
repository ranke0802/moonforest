// The hill road, in the winter after and in the spring that came of it (chapter 2, c2-road; stage-act4b.js hillRoad; user 2026-12-30: the paintings go, the models tell it). She walks up it alone. One line of
// steps lies in the snow, on her half of the road; the other half nobody has touched. She stops and looks at the empty place beside her, says his word aloud, and the lens goes back and up along her steps until she is
// small. There, before the reader's eyes, the winter goes (act 'spring'): the light runs, the snow sinks into the ground, the bare trees come out, and she walks on.
//
// The snow, the bare trees, the blossom and the petals are the land's own (v03/look, cue `season`), and so are the steps she leaves (look/trace-part.js); laid here are only those she left before the picture began.
// Made here: her breath as she speaks, one draw, 12 triangles, only while it is in the air.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,a,b)=>ease((t-a)/(b-a)),lerp=(a,b,k)=>a+(b-a)*k;
// The middle of the road in the set's frame, [ahead, right]: it bends a little. HERS: how far from it she goes; HIS: where nobody goes.
const ROAD=Object.freeze([[-28,-1.88],[-25.7,-1.58],[-21,-1.01],[-16.3,-.55],[-11.6,-.23],[-6.9,-.04],[0,.05],[4.7,-.08],[9.6,-.39],[14.4,-.92]]);
export const HERS=-.92,HIS=.86;
export function middle(ahead){let i=1;while(i<ROAD.length-1&&ROAD[i][0]<ahead)i++;const [a,p]=ROAD[i-1],[b,q]=ROAD[i];return p+(q-p)*Math.max(0,Math.min(1,(ahead-a)/(b-a)));}
// She: metres a second, metres a second of her walking clip at its own pace, how far at most before she stops by herself; how far she still goes when the picture changes, how much she turns to the empty side as she stands.
export const GAIT=Object.freeze({pace:.82,clip:1.316,most:4.6,rest:.85,turn:.42});
// The word, as he said it: seconds, the mouth. Twice; then the lens leaves her.
export const WORD=Object.freeze({mouths:Object.freeze([[.70,'O'],[.92,null],[1.02,'E'],[1.34,null],[2.35,'O'],[2.60,null],[2.72,'E'],[3.10,null]]),puffs:Object.freeze([.72,1.04,2.37,2.74]),leaves:3.75});
// Her steps before the picture: from here on.
const TRAIL=-27,CARDS=8,LIVES=1.7;
const VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 puffs[${CARDS}];uniform float mists[${CARDS}];varying vec3 vQ;
void main(){int i=int(position.z+.5);vec4 a=puffs[i];vec3 to=normalize(eye-a.xyz),side=normalize(cross(vec3(0.,1.,0.),to)+vec3(1e-5)),up=cross(to,side);vQ=vec3(position.xy,mists[i]);gl_Position=viewProjection*vec4(a.xyz+(side*position.x+up*position.y*.82)*a.w,1.);}`;
const FS=`precision highp float;varying vec3 vQ;void main(){float d=dot(vQ.xy,vQ.xy),k=max(0.,1.-d);k=k*k*(3.-2.*k)*vQ.z;if(k<.004)discard;gl_FragColor=vec4(vec3(.86,.89,.97)*k,k);}`;
// How the winter goes, in seconds: the snow and the crowns have their own pace (look/sky-light.js lay, look/trees-draw.js TURN); hours: the sun goes on from the one to the other, a morning in both; walks: she goes on.
export const THAW=Object.freeze({hours:Object.freeze([8.7,10.7]),lasts:3.4,steps:1.5,walks:3.0});

export default function make(stage,set){
 const at=[],mouth=new Vector3(),feet=new Vector3(),spot=new Float32Array(CARDS*4),mist=new Float32Array(CARDS),birth=new Float32Array(CARDS).fill(-9),from=new Float32Array(CARDS*3),goes=new Float32Array(CARDS*3);
 let breath=null,air=null,trail=null,traces=null,speed=0,wants=0,gone=0,extra=0,time=0,said=0,puffed=0,shaped=null,turned=0,based=null,start=0,moving=false,winter=true,spring=-1,leaves=WORD.leaves,shown=-1;
 const her=()=>stage.people.get('e')??null;
 // The set's frame: [right, ahead, up over the ground there] → the world.
 const S=Math.sin(set.yaw),C=Math.cos(set.yaw),world=(right,ahead,up,out)=>{const x=set.at.x+C*right+S*ahead,z=set.at.z-S*right+C*ahead;return out.set(x,stage.height(x,z)+up,z);};
 const along=one=>(one.x-set.at.x)*S+(one.z-set.at.z)*C;
 function lay(){
  // where her later steps are seen is the ground before the lens, not the hero's
  traces=stage.api.world?.look?.look?.parts?.find?.(p=>p.name==='traces')?.part??null;if(!traces?.lay)return;const e=her(),end=e?along(e):start,rows=[];
  for(let a=TRAIL;a<end-.05;a+=1.5)rows.push(world(middle(a)+HERS+.05*Math.sin(a*1.3),a,0,feet).asArray());rows.push([e?.x??0,0,e?.z??0]);trail=traces.lay(rows.map(p=>[p[0],p[2]]),{stride:.60});
 }
 function breathes(e){
  const f=e.head,s=Math.sin(e.yaw),c=Math.cos(e.yaw);mouth.set(f.x+e.eyes.x*0+s*.10,f.y-.06-.045,f.z+c*.10);
  for(let k=0;k<2;k++){const i=puffed%CARDS;puffed++;birth[i]=time+k*.05;from.set([mouth.x,mouth.y,mouth.z],i*3);goes.set([s*(.34+.10*k)+c*(k?.05:-.04),-.035+.05*k,c*(.34+.10*k)-s*(k?.05:-.04)],i*3);}
 }
 return {
  prepare(){
   const scene=stage.scene;if(!scene?.getEngine)return;const P=[],I=[];for(let i=0;i<CARDS;i++){for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])P.push(x,y,i);I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
   air=new ShaderMaterial('v04-road-breath',scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position'],uniforms:['viewProjection','eye','puffs','mists'],needAlphaBlending:true});air.alphaMode=Constants.ALPHA_PREMULTIPLIED;air.disableDepthWrite=true;air.backFaceCulling=false;
   breath=new Mesh('v04-road-breath',scene);const data=new VertexData();data.positions=P;data.indices=I;data.applyToMesh(breath);breath.material=air;breath.isPickable=false;breath.alwaysSelectAsActiveMesh=true;breath.metadata={scenery:true};breath.setEnabled(false);
   air.setArray4('puffs',spot);air.setFloats('mists',mist);air.setVector3('eye',mouth);return air.forceCompilationAsync(breath).catch(()=>{});
  },
  open(){
   const e=her();time=0;if(!e)return;start=along(e);gone=0;
  },
  shot(name){
   based=null;const e=her();if(!e)return;
   if(name==='walk'){wants=GAIT.pace;speed=GAIT.pace;extra=GAIT.most;gone=0;}
   else if(name==='beside'){extra=gone+GAIT.rest;if(!(speed>.3))extra=0;}
   else if(name==='front'){wants=speed=GAIT.pace;extra=GAIT.most*3;gone=0;}
   else{extra=0;wants=0;}
   if(name==='say'){said=0;}
  },
  // 'spring': the winter goes, in the open. Whoever reads fast takes the lens away from her face with it.
  act(what){
   if(what!=='spring'||spring>=0)return;spring=0;shown=-1;if(stage.cam==='say')leaves=Math.min(leaves,Math.max(.4,stage.age));stage.season('bloom',[0,0]);
  },
  update(dt){
   time+=dt;const e=her(),name=stage.cam;if(!e)return;if(winter&&!trail&&traces===null)lay();
   if(spring>=0){
    // a dozen times a second: the shadows cost
    const was=spring;spring+=dt;const n=Math.floor(Math.min(THAW.lasts,spring)*12);if(n!==shown){shown=n;const k=ease(Math.min(1,spring/THAW.lasts));stage.api.world?.v03Remaster?.setHour?.(lerp(THAW.hours[0],THAW.hours[1],k));}
    if(was<THAW.steps&&spring>=THAW.steps){trail?.clear();trail=null;winter=false;}
    if(was<THAW.walks&&spring>=THAW.walks&&name==='say'){gone=0;extra=GAIT.most*2;wants=GAIT.pace*.92;}
   }
   // the last step and a half are slower, then she stands
   if(gone>=extra-.40)wants=0;speed+=(wants-speed)*(1-Math.exp(-dt*(wants>speed?3.2:3.4)));if(wants===0&&speed<.12)speed=0;
   if(speed>0){const step=speed*dt;gone+=step;const a=along(e)+step;world(middle(a)+HERS,a,0,feet);e.x=feet.x;e.y=feet.y;e.z=feet.z;}
   const walks=speed>.30;if(walks!==moving||e.pose!==(walks?'walk':'stand')){moving=walks;stage.cue({e:{pose:walks?'walk':'stand'}});}if(walks)e.body?.play?.('Casual_Walk',{rate:speed/GAIT.clip});
   // toward the empty place, as she comes to a stop
   const want=winter&&!walks&&(name==='beside'||name==='his')?GAIT.turn:winter&&name==='say'?GAIT.turn*.55:0;turned+=(want-turned)*(1-Math.exp(-dt*2.4));e.yaw=set.yaw+turned;
   if(winter)traces?.frame?.(...((name==='far'||name==='say'&&stage.age>leaves)?(()=>{world(HERS,-8,0,feet);return [feet.x,feet.z];})():[e.x-S*2,e.z-C*2]));
   if(!winter&&!shaped)return;
   // the word: her lips and the breath with it
   if(name==='say'){
    const t=stage.age,living=e.body?.record?.living;let shape=null;for(const [a,v] of WORD.mouths)if(t>=a&&spring<0)shape=v;if(shape!==shaped){shaped=shape;living?.say?.(shape,{blend:.06});}
    while(said<WORD.puffs.length&&t>=WORD.puffs[said]&&spring<0){said++;breathes(e);}
   }
  },
  /** The place beside her, where he would be: his eyes; in `say` she looks before her. */
  sees(one,out){
   if(one.role!=='e')return false;const a=along(one),name=stage.cam,t=stage.age;
   if(name==='say'){const up=span(t,.35,.8)*(1-span(t,1.5,2.0))+span(t,2.05,2.35)*(1-span(t,3.15,3.6));world(lerp(HIS*.35,HIS*.55,up),a+2.2,lerp(.95,1.36,up),out);return true;}
   if(name==='beside'){const k=span(t,1.25,2.2);if(k<=0){world(middle(a)+HERS*.7,a+5,1.05,out);return true;}world(lerp(HERS*.4,HIS,k),a+lerp(2.4,.30,k),lerp(1.2,1.60,k),out);return true;}
   if(name==='his'){world(HIS-.16,a+.22,1.52,out);return true;}
   if(name==='front'){const k=span(t,1.6,2.6)*(1-span(t,4.6,5.6));world(lerp(HERS*.6,HIS,k),a+lerp(6,1.0,k),lerp(1.15,1.55,k),out);return true;}
   world(middle(a+6)+HERS*.8,a+6,1.0,out);return true;
  },
  look(asked,age,eye,aim){
   const e=her();if(!e)return false;let name=asked,t=age;if(name==='say'&&age>=leaves){name='far';t=age-leaves;}
   // measured from where she is at the cut; what goes with her goes on from there
   if(based!==name){based=name;at.length=0;at.push(along(e));}const a=at[0],now=along(e);
   if(name==='walk'){const k=span(t,0,9),b=lerp(a,now,.86);world(.42,b-lerp(5.6,6.6,k),0,eye);eye.y=e.y+lerp(2.30,2.75,k);world(-.12,b+2.2,0,aim);aim.y=e.y+.86;stage.lens?.(.62);return true;}
   if(name==='beside'){const g=winter?GAIT.rest:0,k=span(t,0,7);world(lerp(1.30,1.12,k),a+g+lerp(2.75,2.40,k),0,eye);eye.y=e.y+1.36;world(-.10,a+g-.9,0,aim);aim.y=e.y+1.12;stage.lens?.(.56);return true;}
   if(name==='his'){const k=span(t,0,8);world(HIS+lerp(.02,-.14,k),now+.34,0,eye);eye.y=e.y+1.60;aim.set(e.head.x,e.head.y-.13,e.head.z);stage.lens?.(.46);return true;}
   if(name==='say'){const k=span(t,0,4),y=set.yaw+.62,r=lerp(1.12,1.02,k);eye.set(e.head.x+Math.sin(y)*r,e.head.y-.09,e.head.z+Math.cos(y)*r);aim.set(e.head.x+Math.sin(y-.9)*.03,e.head.y-.115,e.head.z+Math.cos(y-.9)*.03);stage.lens?.(.44);return true;}
   if(name==='front'){const k=span(t,0,8);world(lerp(.62,.50,k),now+lerp(3.0,2.7,k),0,eye);eye.y=e.y+1.34;world(-.16,now-1.2,0,aim);aim.y=e.y+1.10;stage.lens?.(.58);return true;}
   if(name==='far'){
    // from close behind her, back and up along her steps
    const k=span(t,.1,5.2),l=k*.55+.45*k*k;world(lerp(.10,-.30,l),lerp(a-2.7,FAR[1],l),0,eye);eye.y=stage.height(set.at.x,set.at.z)+lerp(1.72,FAR[2],l);world(lerp(-.55,-.20,l),lerp(a+2.5,1.0,l),0,aim);aim.y=e.y+lerp(1.15,1.50,l);stage.lens?.(lerp(.58,.62,l));return true;
   }
   return false;
  },
  draw(){
   if(!breath)return;let any=false;const eyeNow=stage.scene.activeCamera?.globalPosition;
   for(let i=0;i<CARDS;i++){
    const t=time-birth[i],k=t/LIVES;if(t<0||k>=1){mist[i]=0;continue;}any=true;const run=(1-Math.exp(-2.6*t))/2.6;
    spot[i*4]=from[i*3]+goes[i*3]*run;spot[i*4+1]=from[i*3+1]+goes[i*3+1]*run+.040*t*t;spot[i*4+2]=from[i*3+2]+goes[i*3+2]*run;spot[i*4+3]=.014+.095*Math.sqrt(t);mist[i]=.44*Math.min(1,k/.10)*(1-ease((k-.2)/.8));
   }
   if(breath.isEnabled(false)!==any)breath.setEnabled(any);if(any){air.setArray4('puffs',spot);air.setFloats('mists',mist);if(eyeNow)air.setVector3('eye',eyeNow);}
  },
  close(){
   if(shaped!==null){shaped=null;her()?.body?.record?.living?.say?.(null);}trail?.clear();trail=null;traces?.frame?.();traces=null;breath?.dispose();air?.dispose();breath=air=null;
  },
  inspect:()=>({speed,gone,spring,winter,steps:trail?.count??0,breaths:breath?.isEnabled(false)??false}),
 };
}
// Where the lens ends: [right, ahead, up].
export const FAR=Object.freeze([-.30,-15.2,3.75]);
