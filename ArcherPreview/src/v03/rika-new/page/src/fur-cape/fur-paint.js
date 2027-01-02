// (copied from the comparison page by sync.sh: do not change here)
// How the fur of the new cape (fur.js) is painted. The ring is followed on a smooth way through its frames; what is laid on cloth that rises there (an arm lifts it) rises with it: the 4th number of a frame's first line.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
export const FUR_PLACE=`attribute vec4 mark;attribute vec4 soft;uniform vec4 ring[100];uniform vec4 sway[25];
vec4 at4(int a,int k){return ring[int(clamp(float(a),0.,24.))*4+k];}
vec4 line4(int a,float f,int k){vec4 p0=at4(a-1,k),p1=at4(a,k),p2=at4(a+1,k),p3=at4(a+2,k);return p1+.5*f*(p2-p0+f*(2.*p0-5.*p1+4.*p2-p3+f*(3.*(p1-p2)+p3-p0)));}
void furPlace(vec3 q,vec3 m,out vec3 p,out vec3 n,out vec3 r){int a=int(min(23.,floor(mark.x)));float f=mark.x-float(a);vec4 o=line4(a,f,0);vec3 t=normalize(line4(a,f,1).xyz),b=normalize(line4(a,f,2).xyz),u=normalize(line4(a,f,3).xyz);p=o.xyz+t*q.x+b*q.y+u*(q.z+o.w*clamp(q.y/.055,0.,1.25))+mix(sway[a].xyz,sway[a+1].xyz,f)*soft.z;n=t*m.x+b*m.y+u*m.z;r=b*soft.x+u*soft.y;}`;
const VS=pull=>'precision highp float;'+pull+'\nuniform vec4 head;\nattribute vec3 position;attribute vec3 normal;'+FUR_PLACE+'\nvarying vec3 vN;varying vec3 vR;varying vec3 vP;varying vec3 vA;void main(){vec3 p,n,r;furPlace(position,normal,p,n,r);vN=n;vR=r;vA=mark.yzw;vec4 w=world*vec4(p,1.);vP=w.xyz;vec3 d=normalize(eyeAt-vP);float clearFace=smoothstep(head.w*1.05,head.w*1.75,distance(vP,head.xyz));float fp=min(pullBy(vP),pullMost)*clearFace;vec4 c=viewProjection*w,q=viewProjection*vec4(vP+d*fp,1.);c.z=q.z/q.w*c.w;gl_Position=c;}';
const FS=`#extension GL_OES_standard_derivatives : enable
precision highp float;uniform vec3 lamp;uniform vec3 ahead;uniform vec3 eyeAt;uniform float pixel;uniform vec4 head;varying vec3 vN;varying vec3 vR;varying vec3 vP;varying vec3 vA;
const vec3 SHEEN=vec3(.992,.992,1.000),LIGHT=vec3(.945,.949,.972),MAIN=vec3(.855,.867,.906),SHADE=vec3(.710,.730,.792),DEEP=vec3(.545,.572,.645),LINE=vec3(.445,.472,.545);
void main(){float px=distance(eyeAt,vP)*pixel,near=1.-smoothstep(.0009,.0019,px),mid=1.-smoothstep(.0018,.0045,px);vec3 r=normalize(vR),n=normalize(mix(r,normalize(vN),.30*mid));float t=vA.x,q=vA.y,lot=floor(vA.z*255.+.5)/255.;/* (what is alike all over a lock is made exactly alike) */
 if(lot<-.5){float z=q+.35*sin(q*1.7);q=fract(z)*2.-1.;lot=fract(sin(floor(z)*12.9898)*437.585);lot=floor(lot*255.)/255.;t=.30+.30*lot-.22*abs(q);}
 // hairs along the lock: they give the tones their pointed edges
 float s=q*2.4+lot*9.+sin(t*4.+lot*17.)*.30,c=floor(s),h=fract(sin(c*17.31+floor(lot*255.+.5)*3.77)*437.585),k0=dot(n,lamp);
 float k=k0+(t-.55)*.20*mid+(lot-.5)*.17*mid-q*q*.06*mid+(h-.5)*.12*near;
 // her head stands between it and the light
 vec3 e=vP-head.xyz,l=normalize(lamp);float b=dot(e,l),d=length(e-l*b),dark=.34*(1.-smoothstep(head.w*.80,head.w*1.10,d))*step(b,0.);k-=dark;
 float w=.035+.055*(1.-mid);vec3 col=mix(DEEP,SHADE,smoothstep(-.44-w,-.44+w,k));col=mix(col,MAIN,smoothstep(.02-w,.02+w,k));col=mix(col,LIGHT,smoothstep(.37-w,.37+w,k));
 // a sheen across the locks, high on the side of the light, torn by the single hairs
 col=mix(col,SHEEN,smoothstep(.70,.76,k0+(h-.5)*.20*mid+(lot-.5)*.12*mid-dark-abs(t-.52)*.42*mid)*(.45+.55*mid));
 // roots lie a little darker under the lock above
 col=mix(col,mix(SHADE,MAIN,smoothstep(-.2,.3,k)),(1.-smoothstep(.16,.46+.10*h*near,t))*(.20+.40*mid));
 // a hair or two on some of them, and the edge of few: soft, a little darker than the tone they lie on
 float j=abs(q-(fract(lot*31.7)-.5)*.9-.08*sin(t*5.+lot*20.)),dj=fwidth(q);if(vA.z>-.5){col=mix(col,mix(col*.80,LINE,.35),near*.60*step(.55,fract(lot*17.3))*(1.-smoothstep(dj*.25,dj*1.1,j-.02*smoothstep(1.,.4,t)))*smoothstep(.22,.44,t)*smoothstep(.95,.70,t));
 float g=1.-abs(q);col=mix(col,LINE,(1.-smoothstep(.0010,.0024,px))*.62*step(.72,fract(lot*7.3+(q>0.?.5:0.)))*(1.-smoothstep(dj*.3,dj*1.2,g))*smoothstep(.36,.60,t));}
 gl_FragColor=vec4(col,1.);}`;
// head: her head's joint; pull: index.js' text PULL with pullBy(): how far the cloth is drawn towards the eye there. The fur lies on it, so it is drawn a little nearer still
export function createFurMesh({scene,node,fur,trim,head=null,pull,paint=null,joint=null}){
 const [V,F]=paint?.text('rika-cape-fur',VS(pull),FS)??[VS(pull),FS],m=new ShaderMaterial('rika-cape-fur',scene,{vertexSource:V,fragmentSource:F},{attributes:['position','normal','mark','soft'],uniforms:['world','viewProjection','lamp','ahead','eyeAt','pixel','nape','pullMost','head','ring','sway',...paint?.uniforms??[]]});m.backFaceCulling=false;
 const q=new Mesh('rika-cape-fur',scene),E=scene.getEngine(),give=(L,kind,size)=>q.setVerticesBuffer(new VertexBuffer(E,L,kind,false,false,size));give(fur.P,'position',3);give(fur.N,'normal',3);give(fur.A,'mark',4);give(fur.B,'soft',4);q.setIndices(fur.I);
 q.parent=node;q.material=m;q.isPickable=false;q.alwaysSelectAsActiveMesh=true;q.receiveShadows=false;q.metadata={characterStyleGroup:'player'};
 const H=new Vector4();return {mesh:q,head:H,look({lamp,ahead,eye,nape,pixel,most=.008}){paint?.bind(m,joint);m.setVector3('lamp',lamp);m.setVector3('ahead',ahead);m.setVector3('eyeAt',eye);m.setFloat('pixel',pixel);m.setVector3('nape',nape);m.setFloat('pullMost',most);const p=head?.getAbsolutePosition();if(p)H.copyFromFloats(p.x,p.y+.085,p.z,.112);else H.copyFromFloats(0,-9,0,.1);m.setVector4('head',H);m.setArray4('ring',trim.ring);m.setArray4('sway',trim.sway);}};}
