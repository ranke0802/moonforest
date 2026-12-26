// What flies, gathers and bursts of Elena's light (0.4, chapter 2): one mesh of loose quads that is written anew each
// frame, one material, one draw call while something is lit, none otherwise. party-magic.js says what is where.
// Painted like the boss's rays (boss-skill-vfx.js): a warm core, a body torn by the brush, a deep edge; no round blobs.
import {BoundingInfo,Mesh,Vector3,VertexData} from '@babylonjs/core';
import {CAVE_FOG_GLSL} from '../../cave-fog-cover.js';
import {hitMarkMaterial} from '../hit-marks.js';
import {LIGHT_INK} from './party-circle.js';

export const LIGHT=Object.freeze({shard:0,burst:1,ring:2,glow:3,trail:4,ray:5,mote:6,strike:7,shock:8,orb:9,thread:10,beam:11});
const QUADS=380,PARTS=4;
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
// cue: quad (-1..1; a strip has metres along it in x), kind, tone (0 light, 1 dark). look: age 0..1, strength, seed, extra.
const fragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 uniform float uTime;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 ${CAVE_FOG_GLSL}
 ${LIGHT_INK}
 float star(vec2 p,float k){return pow(abs(p.x),k)+pow(abs(p.y),k);}
 float seg(vec2 p,vec2 a,vec2 b,out float along){vec2 v=b-a;along=clamp(dot(p-a,v)/dot(v,v),0.,1.);return length(p-a-v*along);}
 void main(){
  if(caveFogHidesInk(vPoint)||vLook.y<=.004)discard;
  vec2 p=vCue.xy;float kind=vCue.z,dark=vCue.w,t=vLook.x,seed=vLook.z,extra=vLook.w;
  // One of two readings of the brush for whichever shape this is (asked for once, outside every branch).
  bool strip=(kind>3.5&&kind<5.5)||kind>10.5,ray=kind>4.5&&kind<5.5;float girth=asin(clamp(p.y,-1.,1.))/3.14159265+.5,turn=atan(p.x,p.y)/6.2831853;
  vec2 way=ray?vec2(p.x*.42-uTime*1.9,girth*2.):strip?vec2(p.x*.55-uTime*1.1+seed,p.y*.5+.5):vec2(turn*3.+seed,length(p)*.6+seed);
  vec4 n=texture2D(uAtlas,way),m=texture2D(uAtlas,ray?vec2(p.x*.55-uTime*4.2,girth*1.5+p.x*.32-uTime*2.2):vec2(p.x*.5+seed,p.y*.5-seed));
  vec3 deep=inkDeep(dark),mid=inkMid(dark),core=inkCore(dark),accent=inkAccent(dark),col;float a=0.;
  if(kind<.5){
   // The bolt: the head of a spear cut from light. One side catches it, the other lies in its own colour; two feathers
   // (thorns, after the fall) swept back; a thin halo round the shaft.
   float s=clamp((p.x+.92)/1.86,0.,1.),half_=.30*(s<.64?pow(s/.64,1.7):pow((1.-s)/.36,.78)),d=abs(p.y)/max(.004,half_),in_=step(.001,s)*step(s,.999),al,w=0.;
   float blade=(1.-smoothstep(.86,1.,d))*in_,heart=(1.-smoothstep(.20,.46,d))*in_*smoothstep(.10,.5,s),side=smoothstep(-.04,.04,p.y);
   vec2 q=vec2(p.x,abs(p.y));float f=seg(q,vec2(.30,.05),vec2(-.44,mix(.60,.52,dark)),al);w=mix(.085,.055,dark)*sin(3.14159*pow(al,.62))*(1.-.35*step(.5,fract(al*mix(5.,3.,dark))));float wing=(1.-smoothstep(.6,1.,f/max(.004,w)))*step(.02,al);
   f=seg(q,vec2(.02,.04),vec2(-.70,.34),al);w=.05*sin(3.14159*pow(al,.62));wing=max(wing,(1.-smoothstep(.6,1.,f/max(.004,w)))*step(.02,al)*.8);
   vec2 e=vec2((p.x-.20)/.115,p.y/.66);float halo=(1.-smoothstep(.05,.15,abs(length(e)-.92)))*max(step(0.,e.x),1.-blade)*mix(1.,step(.35,fract(turn*5.+t*3.)),dark);
   float heat=max(heart,max(blade*mix(.52,.78,side),max(wing*.62,halo*.80)));a=max(blade,max(wing*.95,halo*.85));
   col=vfxHueRamp(heat,deep,mix(mid,accent,max(wing,halo)*.75),core)*1.15;col=mix(col,deep*.7,smoothstep(.70,.92,d)*blade*(1.-halo)*.8);
  }else if(kind<1.5){
   // The old burst (told scenes): a star that opens, then breaks into a ring of petals.
   float r=length(p),b=atan(p.y,p.x),open=1.-(1.-t)*(1.-t),petal=.5+.5*cos(b*8.+seed*6.),s=star(p/max(.05,.35+.75*open),.55),c=step(s,.5)*step(t,.42),y=step(s,.86)*step(t,.62);
   float ring=abs(r-mix(.18,.86,open))/mix(.16,.02,open),e=max(y,step(ring,1.)*step(.28,petal+(1.-t)*.6));y=max(y,step(ring,.45)*step(.5,petal+(1.-t)*.5));
   a=max(max(c,y*.92),e*.78);col=mix(mix(mix(vec3(.93,.56,.20),vec3(.29,.12,.55),dark),mix(vec3(1.,.83,.42),vec3(.62,.34,.96),dark),y),core,c);
  }else if(kind<2.5){
   // A ring on the ground with eight leaves turning in it (healing, the change of hands).
   float r=length(p),b=atan(p.y,p.x)+t*2.4*(extra>.5?-1.:1.),grow=1.-pow(1.-min(1.,t*3.),3.),R=.90*grow,e=step(abs(r-R),.034)+step(abs(r-R*.62),.016);
   float leaf=abs(cos(b*4.)),l=abs(r-R*.77)/(.105*leaf+.004),y=step(l,1.)*step(.62,leaf),c=step(l,.42)*step(.74,leaf);e=max(e,y);
   a=max(max(c,y*.92),min(1.,e)*.78);col=mix(mix(mix(vec3(.93,.56,.20),vec3(.29,.12,.55),dark),mix(vec3(1.,.83,.42),vec3(.62,.34,.96),dark),y),core,c);
  }else if(kind<3.5){
   // The old glow (told scenes): arcs closing on a star.
   float r=length(p),b=atan(p.y,p.x)-t*9.,s=star(p/mix(.32,.74,min(1.,t)),.58),c=step(s,.55),y=step(s,.95),q=mix(.95,.5,fract(t*1.6+seed)),e=max(y,step(abs(r-q),.035)*step(.2,cos(b*3.)));
   a=max(max(c,y*.92),e*.78);col=mix(mix(mix(vec3(.93,.56,.20),vec3(.29,.12,.55),dark),mix(vec3(1.,.83,.42),vec3(.62,.34,.96),dark),y),core,c);
  }else if(kind<4.5){
   // What a bolt leaves in the air: a brush stroke that thins to its beginning. extra: 0 at its end .. 1 at the bolt.
   float w=pow(extra,.75),k=1.-abs(p.y)/max(.02,w),in_=step(0.,k),stroke=pow(max(0.,k),.65)*(.40+.75*n.r);stroke*=smoothstep((1.-extra)*.62,(1.-extra)*.62+.30,n.g*.55+n.r*.35+.22);
   float heart=pow(max(0.,k),2.4)*(.35+.65*extra);a=clamp(stroke*1.25,0.,1.)*in_*(1.-t)*smoothstep(0.,.16,extra);col=vfxHueRamp(clamp(heart*.95+stroke*.35,0.,1.),deep,mix(mid,accent,.35),core)*1.12;
  }else if(kind<5.5){
   // The lance: a hot spear inside a sheath of torn light that winds along it. extra: 0 where it lets go .. 1 at its point.
   float open=smoothstep(0.,.20,extra),face=sqrt(max(0.,1.-p.y*p.y)),thin=mix(.22,.38,open)*(1.-.75*t),c=abs(p.y)/thin,cf=sqrt(max(0.,1.-c*c));
   vec4 fast=n;float heat=clamp(pow(cf,1.6)*.96+(n.g-.5)*.62+(m.g-.5)*.30-t*.30,0.,1.),ca=step(c,1.)*smoothstep(.05,.42,cf+(n.g-.5)*.3)*(1.-t*t);
   float torn=smoothstep(.20+t*.55+(1.-open)*.4,.62,m.r*.62+m.g*.46)*(1.05-.35*face)*smoothstep(.10,.42,face)*(1.-t);
   vec3 inner=mix(deep*1.4,mid*1.28,smoothstep(.02,.32,heat));inner=mix(inner,core*1.32,smoothstep(.44,.80,heat));
   vec3 outer=vfxHueRamp(.16+m.r*.42+face*.12,deep,mid,core)*1.2;a=max(ca,torn);col=mix(outer,inner,ca);a*=smoothstep(0.,.10,extra+(n.g-.5)*.06);
  }else if(kind<6.5){
   // Loose light. extra 0: a spark drawn out along its way; 1: a feather; 2: a splinter of the dark, lit along its edge.
   if(extra<.5){float leaf=1.-smoothstep(.30,.95,abs(p.y)*1.5+pow(abs(p.x),1.6));a=leaf*(.7+.4*n.r);col=vfxHueRamp(leaf*.9,deep,mid,core)*1.15;}
   else if(extra<1.5){
    float s=clamp((p.x+1.)*.5,0.,1.),bend=.16*sin(s*3.1),y=p.y-bend+.08,w=.52*pow(sin(3.14159*pow(s,.72)),.8),barb=.62+.38*step(.26,fract(p.x*4.5+abs(y)*3.2+seed*3.)),d=abs(y)/max(.01,w*barb);
    float vane=(1.-smoothstep(.75,1.,d))*step(.04,s),quill=(1.-smoothstep(.02,.055,abs(y)))*step(s,.93);a=max(vane*.92,quill);col=vfxHueRamp(max(.50+.30*step(0.,y)*vane,quill),deep,mix(mid,accent,.6),core)*1.1;col=mix(col,deep,smoothstep(.62,.9,d)*vane*.55*(1.-quill));
   }else{float d=abs(p.y)*(1.5+p.x*.9)+abs(p.x)*.92+.18*sign(p.y)*p.x,shard=1.-smoothstep(.86,.96,d),rim=smoothstep(.50,.80,d)*shard;a=shard;col=mix(deep*.55,mix(accent,core,.25*n.r)*1.15,rim);}
   a*=smoothstep(0.,.10,t)*(1.-smoothstep(.55,1.,t));
  }else if(kind<7.5){
   // Where it strikes: a cross of light thrown open, thinning to lines as it goes, petals torn off round it. extra: heavy.
   float r=length(p),open=1.-pow(1.-t,3.),tilt=(seed-.5)*.7,c=cos(tilt),s_=sin(tilt);vec2 q=vec2(p.x*c-p.y*s_,p.x*s_+p.y*c),o=vec2(q.x*.7071-q.y*.7071,q.x*.7071+q.y*.7071);
   float size=.55+.50*open,k=mix(.46,.27,t),main=star(q*vec2(1.7,1.)/size,k),less=star(o*2.1/size,k),lit=max(1.-smoothstep(.80,1.02,main),(1.-smoothstep(.80,1.02,less))*.8)*(1.-smoothstep(.40,.85,t));
   float hot=max(1.-smoothstep(.58,.84,main),1.-smoothstep(.10,.24,r/size*(1.+t*3.)))*(1.-smoothstep(.40,.85,t));
   // Splinters torn off outwards, no two as long, some missing; the ring between them is a torn stroke.
   float cells=mix(11.,17.,extra),id=floor((turn+.5)*cells+seed),h=fract(sin(id*12.99+seed*78.2)*43758.5),cell=abs(fract((turn+.5)*cells+seed)-.5),R=mix(.12,.62,open),out_=(r-R)/(mix(.10,.40,h)*(1.-.45*t));
   float petal=step(0.,out_)*step(out_,1.)*(1.-smoothstep(.55,1.,cell*r/max(.004,.050*(1.-out_)*(1.-t*.5))))*step(.22,h)*(1.-smoothstep(.45,1.,t));
   float band=(1.-smoothstep(.2,1.,abs(r-R)/mix(.09,.016,open)))*smoothstep(.30+t*.45,.60+t*.45,n.r*.55+n.g*.6)*(1.-smoothstep(.35,.85,t));
   float heat=max(hot,max(lit*.72,max(petal*(.80-.35*out_),band*.60)));a=max(max(hot,lit),max(petal,band*.9));col=vfxHueRamp(heat,deep,mix(mid,accent,petal*.7),core)*1.18;
  }else if(kind<8.5){
   // A ring pushed out round the way of the lance.
   float r=length(p),open=1.-pow(1.-t,2.6),R=mix(.24,.93,open),w=mix(.16,.022,open),d=abs(r-R)/w;a=(1.-smoothstep(.25,1.,d))*smoothstep(t*.75,t*.75+.30,n.r*.6+n.g*.5)*(1.-t);col=vfxHueRamp((1.-d*.6)*(1.-t*.5),deep,mix(mid,accent,.5),core)*1.2;
  }else if(kind>10.5){
   // One ray of a volley: a straight white heart in a hard edge of its own colour, streaked along the way it goes. extra: 0 at its end .. 1 at its head.
   float y=abs(p.y),run=.80+.45*sin(p.x*7.-uTime*60.+seed*9.)*n.r,keep=(.20+.80*smoothstep(0.,.80,extra))*(1.-t),tip_=1.-smoothstep(.93,1.,extra)*y,heart=1.-smoothstep(.18,.36,y+(1.-extra)*.14),body=(1.-smoothstep(.48,.70,y+(n.g-.5)*.16))*run,air=pow(max(0.,1.-y),2.);
   a=clamp(max(heart,max(body*.86,air*.42)),0.,1.)*keep*tip_;col=vfxHueRamp(clamp(max(heart,body*.62+air*.10),0.,1.),deep,mix(mid,accent,.25),core)*(1.05+.35*extra);
  }else if(kind>9.5){
   // A thread of light: a hair of white in a breath of gold (of violet, after the fall), which is only added to what lies behind
   // it. extra: 0 at its end .. 1 at its head.
   float w=.25+.75*pow(extra,.6),y=abs(p.y)/w,flow=.72+.42*sin(p.x*9.-uTime*26.+seed*7.),hair=(1.-smoothstep(.10,.24,y))*flow,air=pow(max(0.,1.-y),2.2);
   float keep=smoothstep(0.,.30,extra);a=clamp(hair*.80+air*.10,0.,1.)*keep;col=(core*1.1*hair*.80+mix(mid,accent,.25)*1.25*air*.55)*keep/max(.02,a);
  }else{
   // Light drawn together at the hand. t: how far; extra: a pulse.
   float r=length(p),size=mix(.34,.78,t)*(1.+.12*extra),k=mix(.62,.50,t),s=star(p/size,k),o=star(vec2(p.x*.7071-p.y*.7071,p.x*.7071+p.y*.7071)*1.5/size,k),hot=max(1.-smoothstep(.50,.72,s),1.-smoothstep(.10,.22,r/size)),lit=max(1.-smoothstep(.80,1.02,s),(1.-smoothstep(.80,1.02,o))*.8);
   float w=turn*6.2831853-uTime*5.5,arc=0.;for(int i=0;i<2;i++){float f=float(i),R=mix(.96,.42,fract(uTime*.85+f*.5+seed)),near=smoothstep(.96,.80,R)*smoothstep(.42,.55,R);arc=max(arc,(1.-smoothstep(.3,1.,abs(r-R-.05*sin(w*1.5+f))/.022))*smoothstep(.1,.8,sin(w*1.5+f*2.1))*near);}
   a=max(max(hot,lit*.95),arc*.85);col=vfxHueRamp(max(hot,max(lit*.60,arc*.66)),deep,mix(mid,accent,arc*.6),core)*1.16;
  }
  a=clamp(a,0.,1.)*vLook.y;if(a<=.012)discard;
  gl_FragColor=vec4(col*a,a);
 }`;

export function createPartyLight({scene,atlas=null}){
 const mesh=new Mesh('v03-party-magic',scene),data=new VertexData(),index=new Uint16Array(QUADS*6),positions=new Float32Array(QUADS*12),cues=new Float32Array(QUADS*16),looks=new Float32Array(QUADS*16);
 for(let q=0;q<QUADS;q++){const a=q*4,o=q*6;index[o]=a;index[o+1]=a+1;index[o+2]=a+2;index[o+3]=a;index[o+4]=a+2;index[o+5]=a+3;}
 data.positions=positions;data.indices=index;data.applyToMesh(mesh,true);
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);mesh.setVerticesData('look',looks,true,4);
 mesh.material=hitMarkMaterial(scene,'v03-party-magic',vertex,fragment,['position','cue','look'],['uTime'],['uAtlas']);
 if(atlas)mesh.material.setTexture('uAtlas',atlas);mesh.material.setFloat('uTime',0);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());mesh.setEnabled(false);
 // Only what was written is sent: the whole, three quarters, half or a quarter of each array.
 const views=[['position',positions,12],['cue',cues,16],['look',looks,16]].map(([name,array,stride])=>({name,parts:Array.from({length:PARTS},(_,i)=>array.subarray(0,Math.ceil(QUADS*(i+1)/PARTS)*stride))}));
 let n=0,clock=0;const eye=new Vector3(0,6,-8);
 const corner=(v,x,y,z,u,w,kind,tone,t,strength,seed,extra)=>{const a=v*3,b=v*4;positions[a]=x;positions[a+1]=y;positions[a+2]=z;cues[b]=u;cues[b+1]=w;cues[b+2]=kind;cues[b+3]=tone;looks[b]=t;looks[b+1]=strength;looks[b+2]=seed;looks[b+3]=extra;};
 return {
  mesh,eye,get quads(){return n;},get room(){return QUADS-n;},get clock(){return clock;},
  begin(dt,view){n=0;clock+=dt;if(view)eye.copyFrom(view);},
  // A quad round a point: half axes r (across, the shape's own +x) and u (up).
  quad(x,y,z,rx,ry,rz,ux,uy,uz,kind,tone,t,strength,seed=0,extra=0){
   if(n>=QUADS||strength<=.004)return;const v=n++*4;
   corner(v,x-rx-ux,y-ry-uy,z-rz-uz,-1,-1,kind,tone,t,strength,seed,extra);corner(v+1,x+rx-ux,y+ry-uy,z+rz-uz,1,-1,kind,tone,t,strength,seed,extra);
   corner(v+2,x+rx+ux,y+ry+uy,z+rz+uz,1,1,kind,tone,t,strength,seed,extra);corner(v+3,x-rx+ux,y-ry+uy,z-rz+uz,-1,1,kind,tone,t,strength,seed,extra);
  },
  // One piece of a strip between two points with half widths a and b; m: metres along it, e: 0..1 from its end to its head.
  piece(ax,ay,az,wax,way,waz,ma,ea,bx,by,bz,wbx,wby,wbz,mb,eb,kind,tone,t,strength,seed=0){
   if(n>=QUADS||strength<=.004)return;const v=n++*4;
   corner(v,ax-wax,ay-way,az-waz,ma,-1,kind,tone,t,strength,seed,ea);corner(v+1,bx-wbx,by-wby,bz-wbz,mb,-1,kind,tone,t,strength,seed,eb);
   corner(v+2,bx+wbx,by+wby,bz+wbz,mb,1,kind,tone,t,strength,seed,eb);corner(v+3,ax+wax,ay+way,az+waz,ma,1,kind,tone,t,strength,seed,ea);
  },
  // Sends the frame; false when there is nothing to draw.
  end(ready){
   if(!n||!ready){if(mesh.isEnabled(false))mesh.setEnabled(false);return false;}
   const part=Math.min(PARTS-1,Math.ceil(n*PARTS/QUADS)-1),engine=scene.getEngine();
   for(let i=0;i<views.length;i++)engine.updateDynamicVertexBuffer(mesh.getVertexBuffer(views[i].name).getBuffer(),views[i].parts[part],0);
   const sub=mesh.subMeshes[0];sub.indexCount=n*6;sub.verticesCount=n*4;mesh.material.setFloat('uTime',clock%600);
   if(!mesh.isEnabled(false))mesh.setEnabled(true);return true;
  },
  hide(){n=0;if(!mesh.isDisposed()&&mesh.isEnabled(false))mesh.setEnabled(false);},
  dispose(){mesh.material?.dispose();mesh.dispose();},
 };
}
