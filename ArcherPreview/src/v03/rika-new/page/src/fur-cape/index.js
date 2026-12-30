// (copied from the comparison page by sync.sh: do not change here)
// The new cape on the page: black cloth over both shoulders with long points, light fur, a hood lying on her back, a silver hare on the moon that closes it and its chain. Its shapes in the few ways she can wear it
// were worked out beforehand (drapes.js); how it follows her on top of that is reckoned here, picture by picture (cloth.js). Nothing is made before it is put on for the first time; taken off it costs nothing.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {createJointLine} from '../../../../../pose-matrices.js';
import {text} from '../../../files.js';
import {createBody} from './body.js';
import {createCloth,createSheet} from './cloth.js';
import {createDrapes} from './drapes.js';
import {createFine} from './fine.js';
import {createFurMesh} from './fur-paint.js';
import {createInk} from './ink.js';
import {createTrim} from './trim.js';
import {createWear} from './wear.js';

const short=n=>n.replace(/^.*mixamorig:/,'');
// ---- paint. Everything is lit over the shoulder of whoever looks, in flat steps, as her skin is painted; colours as they are seen.
const COMMON='precision highp float;uniform vec3 lamp;uniform vec3 ahead;';
// The cloth's outer face is drawn towards the eye, in depth only: a centimetre at the collar, pullMost from a hand's breadth below it on (PULL_BY: with the left half shut, thrown open, and how much more while it passes the arm).
// Whatever of her comes nearer than that to the cloth from within does not show;
// an arm before the open cape has the lining behind it, and that is not drawn forward. nape: the middle of her neck.
const PULL_BY=[.060,.020,.28],pullOf=o=>PULL_BY[0]+(PULL_BY[1]-PULL_BY[0])*o+PULL_BY[2]*o*(1-o);
const PULL='uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eyeAt;uniform vec3 nape;uniform float pullMost;float pullBy(vec3 p){return mix(.010,pullMost,smoothstep(.10,.26,distance(p,nape)));}vec4 before(vec4 w,vec3 n,float by){vec3 d=normalize(eyeAt-w.xyz);vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*by*clamp(dot(n,d)/.12,0.,1.),1.);p.z=q.z/q.w*p.w;return p;}';
const CLOTH_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 mark;'+PULL+'varying vec3 vN;varying vec3 vP;varying vec4 vM;void main(){vec4 w=world*vec4(position,1.);vN=normal;vP=w.xyz;vM=mark;gl_Position=before(w,normal,pullBy(w.xyz));}';
// mark: how far from the cloth's edge, how far along it (m), how deep in a hollow between two folds, how many times narrower than it was cut (where it is gathered close the lining is in the dark)
const CLOTH_FS='#extension GL_OES_standard_derivatives : enable\n'+COMMON+`uniform vec3 eyeAt;varying vec3 vN;varying vec3 vP;varying vec4 vM;
const vec3 LIGHT=vec3(.169,.184,.227),MAIN=vec3(.110,.118,.149),SHADE=vec3(.063,.071,.090),RIM=vec3(.290,.318,.384),STITCH=vec3(.561,.584,.651),IN1=vec3(.416,.290,.333),IN2=vec3(.306,.204,.243),IN3=vec3(.200,.133,.165);
void main(){vec3 n=normalize(vN),f=cross(dFdx(vP),dFdy(vP)),d=eyeAt-vP;if(dot(f,d)<0.)f=-f;bool outer=dot(f,n)>0.;if(!outer){n=-n;outer=vM.x>.9;}float k=dot(n,lamp),v=-dot(n,ahead);vec3 c;
 if(outer){float s=max(.03,fwidth(k)*.7);c=mix(SHADE,MAIN,smoothstep(.14-s,.14+s,k-vM.z*7.));c=mix(c,LIGHT,smoothstep(.66-s,.66+s,k-vM.z*4.));c=mix(c,RIM,smoothstep(.60,.70,k+.45*(1.-v)-.1)*smoothstep(.30,.18,v));
  float px=length(vec2(dFdx(vM.x),dFdy(vM.x))),w=max(.0011,px*.55),st=1.-smoothstep(w*.8,w*1.3+px*.5,abs(vM.x-.0125)),on=fract(vM.y/.0165),e=fwidth(vM.y/.0165);c=mix(c,STITCH,st*.85*(smoothstep(0.,e+.02,on)-smoothstep(.60-e,.60+e,on))*smoothstep(.0068,.0030,px));}
 else{c=mix(IN3,IN2,smoothstep(.07,.13,k+vM.z*5.));c=mix(c,IN1,smoothstep(.59,.65,k));c=mix(c,mix(SHADE,MAIN,smoothstep(.2,.4,k)),smoothstep(4.2,5.6,vM.w));}
 c=mix(c,outer?RIM:IN3,.55*smoothstep(.0040,.0026,vM.x));gl_FragColor=vec4(c,1.);}`;
const SILVER=`const vec3 HI=vec3(1.),LIGHT=vec3(.875,.894,.925),MAIN=vec3(.663,.694,.749),SHADE=vec3(.392,.424,.486),LINE=vec3(.137,.149,.180);`;
const HARE_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute float mark;'+PULL+'uniform mat4 seat;varying vec3 vN;varying float vL;void main(){vec4 w=world*(seat*vec4(position,1.));vN=(seat*vec4(normal,0.)).xyz;vL=mark;vec3 d=normalize(eyeAt-w.xyz);vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*(pullBy(w.xyz)+.006),1.);p.z=q.z/q.w*p.w;gl_Position=p;}';
const HARE_FS=COMMON+SILVER+'varying vec3 vN;varying float vL;void main(){float k=dot(normalize(vN),lamp)/length(lamp);vec3 c=mix(SHADE,MAIN,smoothstep(.10,.16,k));c=mix(c,LIGHT,smoothstep(.52,.58,k));c=mix(c,HI,smoothstep(.88,.92,k));gl_FragColor=vec4(mix(c,LINE,step(.5,vL)),1.);}';
// a strand is a ribbon turned to the eye, never thinner than a pixel; mark: which side of it, how far along
const CHAIN_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec2 mark;'+PULL+'uniform float pixel;varying vec2 vC;void main(){vec4 w=world*vec4(position,1.);vec3 d=eyeAt-w.xyz;float far=length(d);d/=far;w.xyz+=normalize(cross(normal,d))*max(.00095,far*pixel*.6)*mark.x;vC=mark;vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*(pullBy(w.xyz)+.005),1.);p.z=q.z/q.w*p.w;gl_Position=p;}';
const CHAIN_FS='#extension GL_OES_standard_derivatives : enable\n'+COMMON+SILVER+'varying vec2 vC;void main(){float q=vC.y/.0042,e=fwidth(q),l=fract(q);vec3 c=mix(MAIN,LIGHT,step(l,.62));c=mix(c,SHADE,step(.72,abs(vC.x))*(1.-smoothstep(.3,.8,e)));c=mix(c,LINE,(1.-smoothstep(.16,.16+e,l))*(1.-smoothstep(.35,.9,e)));gl_FragColor=vec4(mix(c,MAIN,smoothstep(.4,1.,e)*.35),1.);}';

// ground(x,z): how high the ground is there
export function createFurCape({scene,rika,shadows=null,sheath=()=>null,sword=()=>null,ground=null,paint=null}){
 let on=false,made=null;const root=rika.root,now={ms:0,frames:0,most:0};
 function build(){
  const data=JSON.parse(text('fur-cape.json')),B=createBody(data),raw=atob(data.drapes.data),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const cloth=createCloth({ring:B.ring,held:B.held}),sheet=createSheet(cloth),{C,R}=cloth,drapes=createDrapes({shapes:data.drapes.shapes,data:new Int16Array(bytes.buffer)},C,R),trim=createTrim({sheet,C,shut:drapes.S.shut}),wear=createWear(data.joints,cloth.ang);
  // her joints, by name; the way each has from where it was bound
  const skin=rika.record.encounter.asset.meshes.find(m=>m.skeleton&&m.getTotalVertices()&&!m.metadata?.moonforestOutline),bones=skin.skeleton.bones,own=data.joints.map(n=>{const b=bones.find(x=>short(x.name)===n);if(!b)throw new Error('fur-cape.json is of another model: '+n);return b;}),nodes=own.map(b=>b.getTransformNode?.()??b._linkedTransformNode),nj=nodes.length,chest=data.joints.indexOf('Spine2');
  const bound=[...new Set([...B.bound,chest])],back=bound.map(i=>own[i].getAbsoluteInverseBindMatrix().clone()),W=new Float64Array(nj*12),M=new Float64Array(nj*12),mat=new Matrix(),line=createJointLine(root,nodes);
  const put=(O,o,m)=>{O[o]=m[0];O[o+1]=m[1];O[o+2]=m[2];O[o+3]=m[4];O[o+4]=m[5];O[o+5]=m[6];O[o+6]=m[8];O[o+7]=m[9];O[o+8]=m[10];O[o+9]=m[12];O[o+10]=m[13];O[o+11]=m[14];};
  const n=B.count,K=new Float64Array((n+4)*9),SK=new Float64Array(84),H=new Float64Array(C*R*3),aim=new Float64Array(C*3*B.ridge),yoke=new Float64Array(C*3),neck=new Float64Array(3),closure=cloth.pin.subarray((2*C-2)*3,(2*C+2)*3),env={skirt:B.hasSkirt?SK:null,arm:B.arm,home:H,pose:null,shut:1,wx:0,wy:0,wz:0,floor:.012},pommel=new Float64Array(3);
  // more bodies: the sheath from its throat down, the hilt before it or in her hands, and the free pieces of the two straps the sheath hangs from (sheath-straps.js, if she has them)
  const rod=(i,m,x0,y0,z0,x1,y1,z1,ra,rb,slip)=>{const o=(n+i)*9;K[o]=x0*m[0]+y0*m[4]+z0*m[8]+m[12];K[o+1]=x0*m[1]+y0*m[5]+z0*m[9]+m[13];K[o+2]=x0*m[2]+y0*m[6]+z0*m[10]+m[14];K[o+3]=x1*m[0]+y1*m[4]+z1*m[8]+m[12];K[o+4]=x1*m[1]+y1*m[5]+z1*m[9]+m[13];K[o+5]=x1*m[2]+y1*m[6]+z1*m[10]+m[14];K[o+6]=ra;K[o+7]=rb;K[o+8]=slip;},away=i=>{const o=(n+i)*9;K.fill(0,o,o+9);K[o+1]=K[o+4]=-60;K[o+4]-=.1;K[o+6]=K[o+7]=.01;};
  const home=new Vector3(),was=new Vector3();
  // where she is and what she does
  function read(dt){
   line.freshen();for(let i=0;i<nj;i++)put(W,i*12,nodes[i].getWorldMatrix().m);bound.forEach((j,i)=>{back[i].multiplyToRef(nodes[j].getWorldMatrix(),mat);put(M,j*12,mat.m);});home.copyFrom(root.position);
   B.place(W,rika.scale,K,SK);const s=rika.mode==='clip'?null:sheath(),w=rika.mode==='clip'?null:sword(),N=rika.mode==='clip'?null:rika.now;
   if(s){s.computeWorldMatrix(true);rod(0,s.getWorldMatrix().m,0,.07,-.007,-.004,-.455,-.007,.050,.036,.2);}else away(0);if(w){w.computeWorldMatrix(true);rod(1,w.getWorldMatrix().m,0,.40,0,0,1.09,0,.026,.026,.1);}else away(1);
   const straps=s?rika.straps:null,G=straps?.shape;for(let q=0;q<2;q++){if(!G?.positions||!(G.rings?.[q]>8)){away(2+q);continue;}const m=straps.mesh.getWorldMatrix().m,o=(n+2+q)*9;for(let e=0;e<2;e++){const c=(G.first[q]+(e?8:3)*12)*3,P=G.positions,x=(P[c]+P[c+18])/2,y=(P[c+1]+P[c+19])/2,z=(P[c+2]+P[c+20])/2;for(let k=0;k<3;k++)K[o+e*3+k]=x*m[k]+y*m[4+k]+z*m[8+k]+m[12+k];}K[o+6]=K[o+7]=.017;K[o+8]=.2;}
   const busy=!!N&&(!!N.guard||!!N.drawing||N.attackT!=null||N.strikeT!=null||!!N.airborne||N.speed>2||N.rollT!=null&&N.rollT>=0&&N.rollT<1);
   B.neck(M,neck);
   const p=env.pose=wear.read(dt,W,M,neck,busy,!!N?.inSheath);env.shut=p.shut;B.pins(M,cloth.pin,p.open[0],p.open[1],aim,yoke);drapes.mix(p.open[0],p.open[1],p.hilt,M,chest*12,p,rika.scale,H);
   const low=ground?ground(home.x,home.z):0;env.floor=home.y-low>.2?null:low+.012;}
  function shown(dt){sheet.draw(dt);trim.update(dt,cloth.pin,yoke,closure,M,chest*12,env);fine.fill();fresh=true;}
  // ---- what is drawn
  const node=new TransformNode('rika fur cape',scene),make=(name,vs,fs,attributes,uniforms)=>{const [V,F]=paint?.text(name,vs,fs)??[vs,fs],m=new ShaderMaterial(name,scene,{vertexSource:V,fragmentSource:F},{attributes,uniforms:['world','viewProjection','lamp','ahead','eyeAt','nape','pullMost',...uniforms,...paint?.uniforms??[]]});m.backFaceCulling=false;return m;},mesh=(name,m,P,N,I,moving)=>{const q=new Mesh(name,scene),v=new VertexData();v.positions=P;v.normals=N;v.indices=I;v.applyToMesh(q,moving);q.parent=node;q.material=m;q.isPickable=false;q.alwaysSelectAsActiveMesh=true;q.receiveShadows=false;q.metadata={characterStyleGroup:'player'};return q;},mark=(q,L,size)=>q.setVerticesBuffer(new VertexBuffer(scene.getEngine(),L,'mark',false,false,size));
  const fine=createFine({sheet,hood:trim.hood}),marks=fine.marks;
  const black=mesh('rika-fur-cape',make('rika-fur-cape',CLOTH_VS,CLOTH_FS,['position','normal','mark'],[]),fine.P,fine.N,fine.I,true),deeps=new VertexBuffer(scene.getEngine(),marks,'mark',true,false,4);black.setVerticesBuffer(deeps);
  const inked=rika.record.encounter.asset.meshes.find(q=>q.metadata?.moonforestOutline),coat=createFurMesh({scene,node,fur:trim.fur,trim,head:rika.joint?.('Head'),pull:PULL,paint,joint:nodes[chest]}),fur=coat.mesh;
  const hare=mesh('rika-cape-hare',make('rika-cape-hare',HARE_VS,HARE_FS,['position','normal','mark'],['seat']),trim.brooch.P,trim.brooch.N,trim.brooch.I,false);mark(hare,trim.brooch.A,1);
  const G=trim.chain,cm=new Float32Array(G.n*2);for(let i=0;i<G.n;i++)cm[i*2]=G.side[i];const chain=mesh('rika-cape-chain',make('rika-cape-chain',CHAIN_VS,CHAIN_FS,['position','normal','mark'],['pixel']),G.P,G.T,G.I,true),links=new VertexBuffer(scene.getEngine(),cm,'mark',true,false,2);chain.setVerticesBuffer(links);
  const lines=createInk({scene,node,black,fur,hare,chain,trim,sheet:fine.sheet,own:inked,pull:PULL,metal:[.006,.005],paint,joint:nodes[chest]}),meshes=[black,fur,hare,chain,...lines.meshes];shadows?.addShadowCaster(black,false);node.setEnabled(false);
  const lamp=new Vector3(),ahead=new Vector3(),nape=new Vector3(),seat=new Matrix();let fresh=false;
  // where she is shown for the picture alone (the two side by side) her cape is shown too; the light goes with the eye
  const draw=()=>{if(!on||!made?.ready)return;root.position.subtractToRef(home,node.position);const cam=scene.activeCamera,m=cam.getWorldMatrix().m,l=Math.hypot(m[8],m[9],m[10])*(scene.useRightHandedSystem?-1:1),r=Math.hypot(m[0],m[1],m[2]);lamp.set(m[0]/r*-.52+m[4]*.50-m[8]/l*.42,m[1]/r*-.52+m[5]*.50-m[9]/l*.42+.25,m[2]/r*-.52+m[6]*.50-m[10]/l*.42);ahead.set(m[8]/l,m[9]/l,m[10]/l);const eye=cam.globalPosition,at=env.pose?.at,most=pullOf(env.pose?.open[1]??0);if(at)nape.set(at[0]+node.position.x,at[1]+node.position.y,at[2]+node.position.z);
   for(const q of [black,hare,chain]){const s=q.material;s.setVector3('lamp',lamp);s.setVector3('ahead',ahead);s.setVector3('eyeAt',eye);s.setVector3('nape',nape);s.setFloat('pullMost',most);paint?.bind(s,nodes[chest]);}
   const pixel=2*Math.tan(cam.fov/2)/scene.getEngine().getRenderHeight();chain.material.setFloat('pixel',pixel);if(fresh)Matrix.FromArrayToRef(trim.seat,0,seat);if(fine.show([black,lines.meshes[0]],pixel,Vector3.Distance(eye,nape)))fresh=true;coat.look({lamp,ahead,eye,nape,pixel,most});lines.look({eye,nape,pixel,seat,most});
   if(!fresh)return;fresh=false;black.updateVerticesData(VertexBuffer.PositionKind,fine.P);black.updateVerticesData(VertexBuffer.NormalKind,fine.N);deeps.update(marks);chain.updateVerticesData(VertexBuffer.PositionKind,G.P);chain.updateVerticesData(VertexBuffer.NormalKind,G.T);for(let i=0;i<G.n;i++)cm[i*2+1]=G.L[i];links.update(cm);lines.follow();hare.material.setMatrix('seat',seat);};
  const whole=Promise.all(meshes.map(q=>q.material.forceCompilationAsync(q))).catch(e=>console.warn('fur cape',e));
  return {node,whole,ready:false,meshes,draw,gone(){shadows?.removeShadowCaster(black,false);for(const q of meshes){const m=q.material;q.dispose();m.dispose();}node.dispose();},cloth,sheet,trim,wear,K,W,M,body:B,env,
   // hung on her as she stands now, in the shape worked out for it
   reset(){wear.rest();read(0);read(0);cloth.set(H);cloth.step(1/60,K,n+4,env);trim.rest();shown(0);was.copyFrom(home);},
   step(dt){if(!(dt>0))return;if(dt>.4||Vector3.DistanceSquared(root.position,was)>4){this.reset();return;}const t0=performance.now();read(dt);cloth.step(dt,K,n+4,env);shown(dt);was.copyFrom(home);
    const ms=performance.now()-t0;now.ms+=ms;now.frames++;if(ms>now.most)now.most=ms;}};
 }
 const show=()=>{if(!made)return;const seen=on&&made.ready;if(seen)made.reset();made.node.setEnabled(seen);};
 return {
  get on(){return on;},get made(){return made;},get meshes(){return made?.meshes??[];},cost:now,
  wear(v){v=!!v;if(v===on)return;on=v;if(v&&!made){made=build();const m=made;m.whole.then(()=>{if(made!==m)return;m.ready=true;show();});}show();},
  update(dt){if(on&&made?.ready)made.step(dt);},rest(){if(on&&made?.ready)made.reset();},
  // she leaves the scene: everything of the cape goes with her
  dispose(){on=false;made?.gone();made=null;},
 };
}
