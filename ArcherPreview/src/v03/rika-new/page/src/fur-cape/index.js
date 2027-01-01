// (copied from the comparison page by sync.sh: do not change here)
import {writeVertices} from '../../../../../vertex-write.js';
// The new cape on the page: black cloth over both shoulders with long points, light fur, a hood lying on her back, a silver hare on the moon that closes it and its chain. Its shapes in the few ways she can wear it
// were worked out beforehand (drapes.js); how it follows her on top of that is reckoned here, picture by picture (cloth.js). Nothing is made before it is put on for the first time; taken off it costs nothing.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {createJointLine} from '../../../../../pose-matrices.js';
import {bytes} from '../../../files.js';
import {createBody} from './body.js';
import {createCloth,createSheet} from './cloth.js';
import {createFine} from './fine.js';
import {createFurMesh} from './fur-paint.js';
import {createInk} from './ink.js';
import {createTrim} from './trim.js';
import {createHang} from './hang.js';
import {createArmOver} from '../../../arm-over.js';
import {unpack} from './pack.js';
import {rikaClothOn,rikaClothStats} from '../../../../rika-cloth-fast.js';

const short=n=>n.replace(/^.*mixamorig:/,'');
// ---- paint. Everything is lit over the shoulder of whoever looks, in flat steps, as her skin is painted; colours as they are seen.
const COMMON='precision highp float;uniform vec3 lamp;uniform vec3 ahead;';
// The cloth's outer face is drawn towards the eye, in depth only: a centimetre at the collar, FULL from a hand's breadth below it on. Whatever of her comes nearer than that to the cloth from within does not show, however coarse
// the net is; the lining is not drawn forward. What is truly before it, an arm from where it comes out of the cape on, hand, hilt and sword, is drawn forward by just as much in its own shader (arm-over.js, told by `over` and
// `nape`): so what lies before what stays as it is. nape: the middle of her neck.
const FULL=.09;
const PULL='uniform mat4 world;uniform mat4 viewProjection;uniform vec3 eyeAt;uniform vec3 nape;uniform float pullMost;float pullBy(vec3 p){return mix(.010,pullMost,smoothstep(.09,.20,distance(p,nape)));}vec4 before(vec4 w,vec3 n,float by){vec3 d=normalize(eyeAt-w.xyz);vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*by*clamp(dot(n,d)/.12,0.,1.),1.);p.z=q.z/q.w*p.w;return p;}';
const CLOTH_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 mark;'+PULL+'varying vec3 vN;varying vec3 vP;varying vec4 vM;void main(){vec4 w=world*vec4(position,1.);vN=normal;vP=w.xyz;vM=mark;gl_Position=before(w,normal,pullBy(w.xyz));}';
// mark: how far from the cloth's edge, how far along it (m), how deep in a hollow between two folds, how many times narrower than it was cut (where it is gathered close the lining is in the dark)
const CLOTH_FS='#extension GL_OES_standard_derivatives : enable\n'+COMMON+`uniform vec3 eyeAt;varying vec3 vN;varying vec3 vP;varying vec4 vM;
const vec3 LIGHT=vec3(.155,.176,.228),MAIN=vec3(.095,.110,.148),SHADE=vec3(.052,.062,.088),RIM=vec3(.280,.310,.385),STITCH=vec3(.700,.735,.810),IN1=vec3(.165,.172,.215),IN2=vec3(.112,.118,.154),IN3=vec3(.068,.072,.098);
void main(){vec3 n=normalize(vN),f=cross(dFdx(vP),dFdy(vP)),d=eyeAt-vP;if(dot(f,d)<0.)f=-f;bool outer=dot(f,n)>0.;if(!outer){n=-n;outer=vM.x>.9;}float k=dot(n,lamp),v=-dot(n,ahead);vec3 c;
 if(outer){float s=max(.03,fwidth(k)*.7);c=mix(SHADE,MAIN,smoothstep(.14-s,.14+s,k-vM.z*7.));c=mix(c,LIGHT,smoothstep(.66-s,.66+s,k-vM.z*4.));c=mix(c,RIM,smoothstep(.60,.70,k+.45*(1.-v)-.1)*smoothstep(.30,.18,v));
  float hemOnly=smoothstep(.008,.024,vM.y),px=length(vec2(dFdx(vM.x),dFdy(vM.x))),w=max(.0010,px*.52),st=1.-smoothstep(w*.8,w*1.35+px*.55,abs(vM.x-.0125)),on=fract(vM.y/.0170),e=fwidth(vM.y/.0170);c=mix(c,STITCH,hemOnly*st*.82*(1.-smoothstep(2.0,3.6,vM.w))*(smoothstep(0.,e+.02,on)-smoothstep(.52-e,.52+e,on))*smoothstep(.0085,.0030,px));}
 else{c=mix(IN3,IN2,smoothstep(-.06,.22,k+vM.z*5.));c=mix(c,IN1,smoothstep(.50,.72,k));c=mix(c,mix(SHADE,MAIN,smoothstep(.2,.4,k)),smoothstep(4.2,5.6,vM.w));
  // the outer cloth is turned over the lining all along the edge, a finger's breadth: so one sees that it is thick
  float e=fwidth(vM.x),b=1.-smoothstep(.015-e,.015+e,vM.x);c=mix(c,mix(mix(SHADE,MAIN,smoothstep(.05,.25,k)),LIGHT,.55+.45*smoothstep(.45,.75,k)),b*.92);c=mix(c,IN3,.75*(1.-smoothstep(e,e*2.+.0016,abs(vM.x-.016))));}
 c=mix(c,outer?RIM:IN3,.55*smoothstep(.0040,.0026,vM.x));gl_FragColor=vec4(c,1.);}`;
const SILVER=`const vec3 HI=vec3(1.),LIGHT=vec3(.935,.955,.985),MAIN=vec3(.790,.825,.880),SHADE=vec3(.560,.605,.675),LINE=vec3(.135,.150,.185);`;
const HARE_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute float mark;'+PULL+'uniform mat4 seat;varying vec3 vN;varying float vL;void main(){vec4 w=world*(seat*vec4(position,1.));vN=(seat*vec4(normal,0.)).xyz;vL=mark;vec3 d=normalize(eyeAt-w.xyz);vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*(pullBy(w.xyz)+.007),1.);p.z=q.z/q.w*p.w;gl_Position=p;}';
// Shared by silver crescent clasp (vL 0 / 0.5) and white+soft-pink 3D bunny brooch (vL 1.0 white / 1.5 pink / 2.0 dark eyes)
const HARE_FS=COMMON+SILVER+'varying vec3 vN;varying float vL;void main(){float k=dot(normalize(vN),lamp)/max(length(lamp),1e-4);vec3 c;if(vL>.75){if(vL>1.75){c=vec3(.16,.13,.17);}else if(vL>1.25){vec3 pS=vec3(.84,.58,.66),pM=vec3(.96,.74,.81),pL=vec3(1.,.86,.90);c=mix(pS,pM,smoothstep(-.05,.18,k));c=mix(c,pL,smoothstep(.50,.68,k));}else{vec3 wS=vec3(.83,.84,.88),wM=vec3(.96,.96,.98),wL=vec3(1.,.995,1.);c=mix(wS,wM,smoothstep(-.08,.16,k));c=mix(c,wL,smoothstep(.48,.66,k));}}else{c=mix(SHADE,MAIN,smoothstep(.04,.16,k));c=mix(c,LIGHT,smoothstep(.46,.58,k));c=mix(c,HI,smoothstep(.84,.92,k));c=mix(c,LINE,step(.25,vL));}gl_FragColor=vec4(c,1.);}';
// a strand is a ribbon turned to the eye, never thinner than a pixel; mark: which side of it, how far along
const CHAIN_VS='precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec2 mark;'+PULL+'uniform float pixel;varying vec2 vC;void main(){vec4 w=world*vec4(position,1.);vec3 d=eyeAt-w.xyz;float far=length(d);d/=far;w.xyz+=normalize(cross(normal,d))*max(.00095,far*pixel*.6)*mark.x;vC=mark;vec4 p=viewProjection*w,q=viewProjection*vec4(w.xyz+d*(pullBy(w.xyz)+.005),1.);p.z=q.z/q.w*p.w;gl_Position=p;}';
const CHAIN_FS='#extension GL_OES_standard_derivatives : enable\n'+COMMON+SILVER+'varying vec2 vC;void main(){float q=vC.y/.0042,e=fwidth(q),l=fract(q);vec3 c=mix(MAIN,LIGHT,step(l,.62));c=mix(c,SHADE,step(.72,abs(vC.x))*(1.-smoothstep(.3,.8,e)));c=mix(c,LINE,(1.-smoothstep(.16,.16+e,l))*(1.-smoothstep(.35,.9,e)));gl_FragColor=vec4(mix(c,MAIN,smoothstep(.4,1.,e)*.35),1.);}';

// ground(x,z): how high the ground is there
// dress: her arms and the sword are drawn before the cape (arm-over.js) by this module itself; false: whoever calls does that (the game, before her first picture)
export function createFurCape({scene,rika,shadows=null,sheath=()=>null,sword=()=>null,ground=null,paint=null,dress=false}){
 let on=false,made=null;const root=rika.root,now={ms:0,frames:0,most:0};
 function build(){
  const data=unpack(bytes('fur-cape.bin')),B=createBody(data);
  const cloth=createCloth({ring:B.ring,held:B.held}),sheet=createSheet(cloth),{C,R}=cloth,falls=data.drapes,each=C*(R-2)*3,hang=createHang(data.joints,falls.shapes.map(i=>({shape:falls.data.subarray(i*each,i*each+each),arms:falls.arms.slice(i*24,i*24+24),chest:falls.chest.slice(i*9,i*9+9)})),C,R,cloth.down),drapes=hang,wear=hang,trim=createTrim({sheet,C,shut:B.rest});
  // her joints, by name; the way each has from where it was bound
  const skin=rika.record.encounter.asset.meshes.find(m=>m.skeleton&&m.getTotalVertices()&&!m.metadata?.moonforestOutline),bones=skin.skeleton.bones,own=data.joints.map(n=>{const b=bones.find(x=>short(x.name)===n);if(!b)throw new Error('fur-cape.json is of another model: '+n);return b;}),nodes=own.map(b=>b.getTransformNode?.()??b._linkedTransformNode),nj=nodes.length,chest=data.joints.indexOf('Spine2');
  const bound=[...new Set([...B.bound,chest])],back=bound.map(i=>own[i].getAbsoluteInverseBindMatrix().clone()),W=new Float64Array(nj*12),M=new Float64Array(nj*12),lastW=new Float64Array(nj*12+9).fill(NaN),mat=new Matrix(),line=createJointLine(root,nodes);
  const put=(O,o,m)=>{O[o]=m[0];O[o+1]=m[1];O[o+2]=m[2];O[o+3]=m[4];O[o+4]=m[5];O[o+5]=m[6];O[o+6]=m[8];O[o+7]=m[9];O[o+8]=m[10];O[o+9]=m[12];O[o+10]=m[13];O[o+11]=m[14];};
  let capeAcc=0,stepCount=0,lastMarks=null,marksDirty=true,dirtyReset=false;
  const n=B.count,K=new Float64Array((n+4)*9),SK=new Float64Array(84),H=new Float64Array(C*R*3),aim=new Float64Array(C*3*B.ridge),yoke=new Float64Array(C*3),neck=new Float64Array(3),closure=cloth.pin.subarray((2*C-2)*3,(2*C+2)*3),env={skirt:B.hasSkirt?SK:null,arm:B.arm,ties:drapes.tie,limb:B.limb,sideU:drapes.sideU,sideF:drapes.sideF,home:H,pose:null,shut:1,wx:0,wy:0,wz:0,floor:.012},pommel=new Float64Array(3);
  // more bodies: the sheath from its throat down, the hilt before it or in her hands, and the free pieces of the two straps the sheath hangs from (sheath-straps.js, if she has them)
  const rod=(i,m,x0,y0,z0,x1,y1,z1,ra,rb,slip)=>{const o=(n+i)*9;K[o]=x0*m[0]+y0*m[4]+z0*m[8]+m[12];K[o+1]=x0*m[1]+y0*m[5]+z0*m[9]+m[13];K[o+2]=x0*m[2]+y0*m[6]+z0*m[10]+m[14];K[o+3]=x1*m[0]+y1*m[4]+z1*m[8]+m[12];K[o+4]=x1*m[1]+y1*m[5]+z1*m[9]+m[13];K[o+5]=x1*m[2]+y1*m[6]+z1*m[10]+m[14];K[o+6]=ra;K[o+7]=rb;K[o+8]=slip;},away=i=>{const o=(n+i)*9;K.fill(0,o,o+9);K[o+1]=K[o+4]=-60;K[o+4]-=.1;K[o+6]=K[o+7]=.01;};
  const home=new Vector3(),was=new Vector3(),over=new Float32Array(8),nape=new Float32Array(3),smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};let inHand=false;
  // is the sword in her hand? (its guard, .40 up its own axis, sits at the sheath's mouth, -.029 there, while it is in it)
  const armed=(s,w)=>{if(!w)return inHand=false;if(!s)return inHand=true;const a=s.getWorldMatrix().m,b=w.getWorldMatrix().m,x=a[4]*-.029+a[12]-b[4]*.40-b[12],y=a[5]*-.029+a[13]-b[5]*.40-b[13],z=a[6]*-.029+a[14]-b[6]*.40-b[14],d=x*x+y*y+z*z,far=inHand?.03:.07;return inHand=d>far*far;};
  // where she is and what she does
  function read(dt,freshed=false){
   if(!freshed){line.freshen();for(let i=0;i<nj;i++)put(W,i*12,nodes[i].getWorldMatrix().m);}
   for(let i=0;i<bound.length;i++){const j=bound[i];back[i].multiplyToRef(nodes[j].getWorldMatrix(),mat);put(M,j*12,mat.m);}
   home.copyFrom(root.position);
   B.place(W,rika.scale,K,SK);const s=rika.mode==='clip'?null:sheath(),w=rika.mode==='clip'?null:sword();
   if(s){s.computeWorldMatrix(true);rod(0,s.getWorldMatrix().m,0,.07,-.007,-.004,-.455,-.007,.040,.028,.2);}else away(0);if(w){w.computeWorldMatrix(true);rod(1,w.getWorldMatrix().m,0,.40,0,0,1.09,0,.026,.026,.1);}else away(1);
   const straps=s?rika.straps:null,G=straps?.shape;for(let q=0;q<2;q++){if(!G?.positions||!(G.rings?.[q]>8)){away(2+q);continue;}const m=straps.mesh.getWorldMatrix().m,o=(n+2+q)*9;for(let e=0;e<2;e++){const c=(G.first[q]+(e?8:3)*12)*3,P=G.positions,x=(P[c]+P[c+18])/2,y=(P[c+1]+P[c+19])/2,z=(P[c+2]+P[c+20])/2;for(let k=0;k<3;k++)K[o+e*3+k]=x*m[k]+y*m[4+k]+z*m[8+k]+m[12+k];}K[o+6]=K[o+7]=.017;K[o+8]=.2;}
   B.neck(M,neck);
   const p=env.pose=wear.read(dt,W,M,neck,!!s,rika.scale,armed(s,w));env.shut=p.shut;B.pins(M,cloth.pin,0,0,aim,yoke);drapes.mix(p.share,p,rika.scale,B.held,cloth.pin,H);
   const low=ground?ground(home.x,home.z):0;env.floor=home.y-low>.2?null:low+.012;}
  // for arm-over.js: how far each arm, from where on it, and the sword with its hilt are drawn towards the eye with the cape
  // Keep 48ab445a's c-.12 depth-pull boundary during running/sheathed motion so arms never get sliced by the cape mid-stride;
  // only guard the raised right shoulder yoke (>=0.58) while holding a drawn sword (FIX4 C-09).
  function before(){const p=env.pose,hand=smooth(p.cut[0]-.12,p.cut[0]+.12,2.6);for(let q=0;q<2;q++){const i=q*3,c=p.cut[q];over[i]=c<3.95?FULL:0;over[i+1]=inHand&&q===0&&c<3.95?Math.max(c-.12,.58):c-.12;over[i+2]=.24;}over[6]=inHand?FULL*hand:0;nape[0]=p.at[0];nape[1]=p.at[1];nape[2]=p.at[2];}
  function shown(dt){before();sheet.draw(dt);trim.update(dt,cloth.pin,yoke,closure,M,chest*12,env);fine.fill();fresh=true;}
  // ---- what is drawn
  const node=new TransformNode('rika fur cape',scene),make=(name,vs,fs,attributes,uniforms)=>{const [V,F]=paint?.text(name,vs,fs)??[vs,fs],m=new ShaderMaterial(name,scene,{vertexSource:V,fragmentSource:F},{attributes,uniforms:['world','viewProjection','lamp','ahead','eyeAt','nape','pullMost',...uniforms,...paint?.uniforms??[]]});m.backFaceCulling=false;return m;},mesh=(name,m,P,N,I,moving)=>{const q=new Mesh(name,scene),v=new VertexData();v.positions=P;v.normals=N;v.indices=I;v.applyToMesh(q,moving);q.parent=node;q.material=m;q.isPickable=false;q.alwaysSelectAsActiveMesh=true;q.receiveShadows=false;q.metadata={characterStyleGroup:'player'};return q;},mark=(q,L,size)=>q.setVerticesBuffer(new VertexBuffer(scene.getEngine(),L,'mark',false,false,size));
  const fine=createFine({sheet,hood:trim.hood}),marks=fine.marks;
  const black=mesh('rika-fur-cape',make('rika-fur-cape',CLOTH_VS,CLOTH_FS,['position','normal','mark'],[]),fine.P,fine.N,fine.I,true),deeps=new VertexBuffer(scene.getEngine(),marks,'mark',true,false,4);black.setVerticesBuffer(deeps);
  const inked=rika.record.encounter.asset.meshes.find(q=>q.metadata?.moonforestOutline),coat=createFurMesh({scene,node,fur:trim.fur,trim,head:rika.joint?.('Head'),pull:PULL,paint,joint:nodes[chest]}),fur=coat.mesh;
  const hare=mesh('rika-cape-hare',make('rika-cape-hare',HARE_VS,HARE_FS,['position','normal','mark'],['seat']),trim.brooch.P,trim.brooch.N,trim.brooch.I,false);mark(hare,trim.brooch.A,1);
  const bunny=mesh('rika-cape-bunny',make('rika-cape-bunny',HARE_VS,HARE_FS,['position','normal','mark'],['seat']),trim.bunny.P,trim.bunny.N,trim.bunny.I,false);mark(bunny,trim.bunny.A,1);
  const G=trim.chain,cm=new Float32Array(G.n*2);for(let i=0;i<G.n;i++)cm[i*2]=G.side[i];const chain=mesh('rika-cape-chain',make('rika-cape-chain',CHAIN_VS,CHAIN_FS,['position','normal','mark'],['pixel']),G.P,G.T,G.I,true),links=new VertexBuffer(scene.getEngine(),cm,'mark',true,false,2);chain.setVerticesBuffer(links);chain.setEnabled(false);
  const lines=createInk({scene,node,black,fur,hare,bunny,chain,trim,sheet:fine.sheet,own:inked,pull:PULL,metal:[.007,.005],paint,joint:nodes[chest]}),meshes=[black,fur,hare,bunny,chain,...lines.meshes];shadows?.addShadowCaster(black,false);node.setEnabled(false);
  const over_={over,get nape(){return napeWorld();}};const nw=new Float32Array(3),napeWorld=()=>{nw[0]=nape[0]+node.position.x;nw[1]=nape[1]+node.position.y;nw[2]=nape[2]+node.position.z;return nw;};const lamp=new Vector3(),ahead=new Vector3(),napeAt=new Vector3(),seat=new Matrix(),bunnySeat=new Matrix();let fresh=false;
  // where she is shown for the picture alone (the two side by side) her cape is shown too; the light goes with the eye
  const draw=()=>{const seen=on&&made?.ready;if(seen){root.position.subtractToRef(home,node.position);node.computeWorldMatrix(true);}arms?.from(seen?over_:null);if(!seen)return;const cam=scene.activeCamera,m=cam.getWorldMatrix().m,l=Math.hypot(m[8],m[9],m[10])*(scene.useRightHandedSystem?-1:1),r=Math.hypot(m[0],m[1],m[2]);lamp.set(m[0]/r*-.52+m[4]*.50-m[8]/l*.42,m[1]/r*-.52+m[5]*.50-m[9]/l*.42+.25,m[2]/r*-.52+m[6]*.50-m[10]/l*.42);ahead.set(m[8]/l,m[9]/l,m[10]/l);const eye=cam.globalPosition,at=env.pose?.at,most=FULL;if(at)napeAt.set(at[0]+node.position.x,at[1]+node.position.y,at[2]+node.position.z);
   for(const q of [black,hare,bunny]){const s=q.material;s.setVector3('lamp',lamp);s.setVector3('ahead',ahead);s.setVector3('eyeAt',eye);s.setVector3('nape',napeAt);s.setFloat('pullMost',most);paint?.bind(s,nodes[chest]);}
   const pixel=2*Math.tan(cam.fov/2)/scene.getEngine().getRenderHeight();if(fresh){Matrix.FromArrayToRef(trim.seat,0,seat);Matrix.FromArrayToRef(trim.bunnySeat,0,bunnySeat);}if(fine.show([black,lines.meshes[0]],pixel,Vector3.Distance(eye,napeAt))){fresh=true;marksDirty=true;}coat.look({lamp,ahead,eye,nape:napeAt,pixel,most});lines.look({eye,nape:napeAt,pixel,seat,bunnySeat,most});
   if(!fresh)return;fresh=false;writeVertices(black,VertexBuffer.PositionKind,fine.P);writeVertices(black,VertexBuffer.NormalKind,fine.N);
   if(!rikaClothOn()||marksDirty||!lastMarks){(lastMarks??=new Float32Array(marks.length)).set(marks);marksDirty=false;deeps.update(marks);}
   else{let dirty=false;for(let i=2;i<marks.length;i+=4){if(Math.abs(marks[i]-lastMarks[i])>.003||Math.abs(marks[i+1]-lastMarks[i+1])>.025){dirty=true;break;}}if(dirty){lastMarks.set(marks);deeps.update(marks);}}
   lines.follow();hare.material.setMatrix('seat',seat);bunny.material.setMatrix('seat',bunnySeat);};
  const arms=dress?createArmOver():null;if(arms){arms.late(rika.record.encounter.asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()&&!m.metadata?.moonforestOutline));const w=sword();if(w)arms.hold(w);}
  const whole=Promise.all([...meshes.map(q=>q.material.forceCompilationAsync(q)),arms?.ready()]).catch(e=>console.warn('fur cape',e));
  return {node,whole,ready:false,meshes,over,get nape(){return napeWorld();},draw,get dirty(){return dirtyReset;},needRest(){dirtyReset=true;},gone(){shadows?.removeShadowCaster(black,false);for(const q of meshes){const m=q.material;q.dispose();m.dispose();}node.dispose();},cloth,sheet,trim,wear,K,W,M,body:B,env,
   // hung on her as she stands now, in the shape worked out for it
   reset(){dirtyReset=false;capeAcc=0;stepCount=0;lastW[0]=NaN;marksDirty=true;wear.rest();read(0);read(0);node.position.setAll(0);node.computeWorldMatrix(true);cloth.set(H);cloth.step(1/60,K,n+4,env);trim.rest();shown(0);was.copyFrom(home);},
   step(dt){if(dirtyReset){this.reset();return;}if(!(dt>0))return;if(dt>.4||Vector3.DistanceSquared(root.position,was)>4){this.reset();return;}
    const t0=performance.now();
    // Skip full cloth sim + sheet + trim + fine + 148KB GPU uploads on settled micro-motion idle frames (< 1.8mm joint change, max 75ms cadence).
    let freshed=false;
    if(rikaClothOn()&&stepCount>=2&&lastW[0]===lastW[0]){
     line.freshen();freshed=true;
     let diff=Math.max(Math.abs(root.position.x-lastW[nj*12]),Math.abs(root.position.y-lastW[nj*12+1]),Math.abs(root.position.z-lastW[nj*12+2]));
     for(let i=0;i<nj;i++){const o=i*12,m=nodes[i].getWorldMatrix().m;put(W,o,m);
      for(let k=0;k<9;k++){const d=Math.abs(W[o+k]-lastW[o+k])*.2;if(d>diff)diff=d;}
      for(let k=9;k<12;k++){const d=Math.abs(W[o+k]-lastW[o+k]);if(d>diff)diff=d;}
     }
     const s=rika.mode==='clip'?null:sheath(),w=rika.mode==='clip'?null:sword();
     const sp=s?.getAbsolutePosition?.(),wp=w?.getAbsolutePosition?.();
     const sx=sp?sp.x:0,sy=sp?sp.y:0,sz=sp?sp.z:0,wx=wp?wp.x:0,wy=wp?wp.y:0,wz=wp?wp.z:0;
     const ds=Math.max(Math.abs(sx-lastW[nj*12+3]),Math.abs(sy-lastW[nj*12+4]),Math.abs(sz-lastW[nj*12+5]),Math.abs(wx-lastW[nj*12+6]),Math.abs(wy-lastW[nj*12+7]),Math.abs(wz-lastW[nj*12+8]));
     if(ds>diff)diff=ds;
     const p=env.pose,armsSettled=!p||((p.out[0]<=.001||p.out[0]>=.999)&&(p.out[1]<=.001||p.out[1]>=.999));
     // Only skip when truly frozen (<0.3mm, e.g. hitstop/static preview); live idle breathing (>0.3mm) runs at full frame rate with zero cloth stepping.
     if(diff<.0003&&armsSettled&&cloth.isQuiet()&&trim.isQuiet()&&capeAcc+dt<.05){
      capeAcc+=dt;rikaClothStats.capeSkips++;return;
     }
    }
    const useDt=Math.min(.1,dt+capeAcc);capeAcc=0;stepCount++;rikaClothStats.capeSteps++;
    read(useDt,freshed);node.position.setAll(0);cloth.step(useDt,K,n+4,env);shown(useDt);was.copyFrom(home);
    lastW.set(W,0);lastW[nj*12]=root.position.x;lastW[nj*12+1]=root.position.y;lastW[nj*12+2]=root.position.z;
    const s=rika.mode==='clip'?null:sheath(),w=rika.mode==='clip'?null:sword();
    const sp=s?.getAbsolutePosition?.(),wp=w?.getAbsolutePosition?.();
    lastW[nj*12+3]=sp?sp.x:0;lastW[nj*12+4]=sp?sp.y:0;lastW[nj*12+5]=sp?sp.z:0;lastW[nj*12+6]=wp?wp.x:0;lastW[nj*12+7]=wp?wp.y:0;lastW[nj*12+8]=wp?wp.z:0;
    const ms=performance.now()-t0;now.ms+=ms;now.frames++;if(ms>now.most)now.most=ms;}};
 }
 const show=()=>{if(!made)return;const seen=on&&made.ready;if(seen){made.reset();made.needRest();}made.node.setEnabled(seen);};
 return {
  get on(){return on;},get made(){return made;},get meshes(){return made?.meshes??[];},get dirty(){return !!made?.dirty;},cost:now,
  wear(v){v=!!v;if(v===on)return;on=v;if(v&&!made){made=build();const m=made;m.whole.then(()=>{if(made!==m)return;m.ready=true;show();});}show();},
  update(dt){if(on&&made?.ready)made.step(dt);},rest(){if(on&&made?.ready)made.reset();},needRest(){made?.needRest?.();},
  // she leaves the scene: everything of the cape goes with her
  dispose(){on=false;made?.gone();made=null;},
 };
}
