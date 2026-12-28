// What answers her before the turn (elena-omen.js; user 2026-12-28 of the first version, light in thin waving lines over a large circle of runes:
// "마력 받는 부분이 너무 ai 슬롭같음").
//
// She held out her hand and nobody took it; now something takes it. What the suppressor holds down runs out from under it over the floor as
// shadow, in arms (the shadow with too many of them, which the turn begins with, elena-turn-mass.js), farther with every beat of her heart; the violet
// it carries runs inside them, toward her. They close on the hem of her robe, the dark gathers under her, and the veins of the robe light up.
// No circle, no line in the air: nobody casts this.
//
// One strip on the uneven floor from the suppressor to a little behind her: one mesh, one draw, only while it plays.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {readyShaderEffect} from '../cave-fog-binding.js';

export const SPILL=Object.freeze({arms:6,half:3.4,back:.9,past:2.8,step:.4,stop:.95,hand:1.75});
const VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 vAt;
void main(){vAt=uv;gl_Position=viewProjection*vec4(position,1.);}`;
const FS=`precision highp float;
varying vec2 vAt;        // metres: from the suppressor toward her, and to the side
uniform vec4 spillRun;   // x: how far the first hand has come (metres), y: her distance, z: seconds, w: her heart 0..1
uniform vec4 spillPool;  // x: the dark under her (metres), y: all of it 0..1
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(1e-4,dot(ba,ba)),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
// The way of arm k: apart in the middle, together where they begin and where she is.
float way(float s,float k,float len){
 float u=clamp(s/len,0.,1.),lane=(k-${((SPILL.arms-1)/2).toFixed(1)})*.62;
 return lane*(.30+.95*sin(3.1416*pow(u,.8))+.10*u)+(noise(vec2(s*.24+k*7.3,k*3.1))-.5)*1.7*smoothstep(0.,1.6,s)*smoothstep(len,len-2.2,s);
}
void main(){
 float len=spillRun.y,t=spillRun.z,beat=spillRun.w;vec2 p=vAt;float grain=noise(p*3.1+t*.15),fine=noise(p*9.);
 float d=9.,lit=0.;
 for(int i=0;i<${SPILL.arms};i++){
  float k=float(i),late=fract(k*.618+.13)*2.3,stop=len-${SPILL.stop.toFixed(2)}-.40*fract(k*.38),head=min(spillRun.x-late,stop);if(head<.05)continue;
  float c=way(p.x,k,len),slope=(way(p.x+.12,k,len)-way(p.x-.12,k,len))/.24,away=(p.y-c)/sqrt(1.+slope*slope);
  // The arm: thick where it comes out, thin at the wrist; it swells as the beat goes through it.
  float left=head-p.x,wide=(.125+.11*smoothstep(0.,4.5,left)+.05*smoothstep(1.6,0.,p.x))*(1.+.22*(grain-.5)*2.+.16*beat*sin(left*2.2-t*5.));
  float arm=max(abs(away)-wide,max(-left,-p.x-.7));d=min(d,arm);
  // What it carries: light in the middle of the arm, in long drops that run to her.
  float drop=fract((p.x-t*3.4)*.22+k*.37),vein=abs(away+(noise(vec2(p.x*.9+k*5.,k))-.5)*wide*1.2),wet=max(fwidth(away),.004),core=(1.-smoothstep(.012,.030+wet*1.2,vein))+.42*exp(-vein*vein/(wide*wide*.22));
  lit=max(lit,core*step(0.,left)*step(arm,0.)*(.10+.80*smoothstep(.0,.55,drop)*smoothstep(1.,.72,drop))*(.50+.6*beat));
  // The hand at its end: palm, four fingers, a thumb. They spread as it reaches and close as the beat pulls it on.
  float w=way(head,k,len),turn=(w-way(head-.3,k,len))/.3;vec2 f=normalize(vec2(1.,turn)),n=vec2(-f.y,f.x),q=vec2(dot(p-vec2(head,w),f),dot(p-vec2(head,w),n))/${SPILL.hand.toFixed(2)};
  if(abs(q.x)<1.1&&abs(q.y)<.8){
   float grip=.30+.55*beat+.10*sin(t*2.1+k*1.9),side=mod(k,2.)<.5?1.:-1.;q.y*=side;
   float h=length((q-vec2(.10,0.))*vec2(.86,1.))-.135;h=min(h,seg(q,vec2(-.22,0.),vec2(.02,0.),.080,.10));
   for(int j=0;j<4;j++){
    float g=float(j)-1.5,reach=.30-.045*abs(g-.3);vec2 k0=vec2(.18-.02*abs(g),g*.078),k1=k0+vec2(reach*.62,g*(.085-.03*grip)),k2=k1+vec2(reach*(.72-.22*grip),g*(.055-.075*grip)+.02);
    h=min(h,min(seg(q,k0,k1,.050,.042),seg(q,k1,k2,.042,.008)));
   }
   h=min(h,min(seg(q,vec2(.0,-.09),vec2(.13,-.25),.056,.045),seg(q,vec2(.13,-.25),vec2(.29,-.27+.05*grip),.045,.009)));
   d=min(d,h*${SPILL.hand.toFixed(2)});
  }
 }
 // Where it comes out from under the stone, and where it gathers under her.
 float r0=length(p*vec2(1.,.8))+(grain-.5)*.5,r1=length(p-vec2(len,0.))+(grain-.5)*.55+(fine-.5)*.12;
 float well=r0-1.15*smoothstep(0.,1.4,spillRun.x),pool=r1-spillPool.x;d=min(d,min(well,pool));
 lit=max(lit,smoothstep(.15,-.9,well)*.75*(.6+.4*beat)*(.6+.6*fine));
 // What has come to her goes round in the dark in thin threads.
 vec2 g=p-vec2(len,0.);float turnto=.9*r1-t*.5;g=mat2(cos(turnto),-sin(turnto),sin(turnto),cos(turnto))*g;
 float thread=abs(noise(g*2.1+3.)-.5+(noise(g*4.7)-.5)*.35),near=max(fwidth(thread),.004);lit=max(lit,smoothstep(.0,-.4,pool)*((1.-smoothstep(.006,.016+near,thread))*.62+.20*exp(-thread*thread*160.))*(.35+.75*beat));
 float px=max(fwidth(d),.002),body=1.-smoothstep(-px,px,d+(fine-.5)*.018),halo=exp(-max(d,0.)*5.5)*(1.-body);
 float rim=body*smoothstep(-.055,-.012,d)*(1.-smoothstep(-.012,0.,d))*(.55+.6*beat);
 vec3 dark=mix(vec3(.012,.006,.028),vec3(.055,.022,.115),smoothstep(0.,-.2,d)*grain),violet=vec3(.47,.20,.98),pale=vec3(.90,.80,1.);
 vec3 c=dark*body+violet*(rim*.85+halo*(.10+.16*beat))+mix(violet,pale,smoothstep(.62,1.2,lit))*lit*body*1.15;
 float a=body*.95+halo*.22;c*=spillPool.y;a*=spillPool.y;
 if(a+c.b<.006)discard;gl_FragColor=vec4(c,a);
}`;
export function createOmenSpill(scene){
 const run=new Float32Array(4),pool=new Float32Array(4);
 const material=new ShaderMaterial('v04-elena-omen-spill',scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position','uv'],uniforms:['viewProjection','spillRun','spillPool'],needAlphaBlending:true});
 // Premultiplied, as the turn's floor is: shadow covers, light is added.
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=7;material.zOffset=-2;
 material.onBindObservable.add(()=>{const effect=readyShaderEffect(material._activeEffect??material.getEffect());if(!effect)return;effect.setFloat4('spillRun',run[0],run[1],run[2],run[3]);effect.setFloat4('spillPool',pool[0],pool[1],pool[2],pool[3]);});
 const ROWS=48,COLS=Math.round(SPILL.half*2/SPILL.step),count=(ROWS+1)*(COLS+1),positions=new Float32Array(count*3),uvs=new Float32Array(count*2),indices=[];
 for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){const a=j*(COLS+1)+i,b=a+1,c=a+COLS+1,d=c+1;indices.push(a,b,d,a,d,c);}
 const mesh=new Mesh('v04-elena-omen-spill',scene),data=new VertexData();data.positions=positions;data.uvs=uvs;data.indices=indices;data.applyToMesh(mesh,true);
 mesh.material=material;mesh.isPickable=false;mesh.applyFog=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={caveNoShadow:true};mesh.setEnabled(false);
 let shown=false,disposed=false;
 return {
  mesh,run,pool,get shown(){return shown;},
  // On the floor from the suppressor to her (once per showing).
  lay(from,at,heightAt){
   const dx=at.x-from.x,dz=at.z-from.z,len=Math.hypot(dx,dz)||1,fx=dx/len,fz=dz/len;run[1]=len;
   for(let j=0,v=0;j<=ROWS;j++)for(let i=0;i<=COLS;i++,v++){
    const s=-SPILL.back+(len+SPILL.back+SPILL.past)*j/ROWS,w=-SPILL.half+SPILL.half*2*i/COLS,x=from.x+fx*s-fz*w,z=from.z+fz*s+fx*w,h=heightAt(x,z),y=at.y??0;
    positions[v*3]=x;positions[v*3+1]=(Number.isFinite(h)&&Math.abs(h-y)<.5?h:y)+.03;positions[v*3+2]=z;uvs[v*2]=s;uvs[v*2+1]=w;
   }
   mesh.updateVerticesData('position',positions,false,false);mesh.updateVerticesData('uv',uvs,false,false);
  },
  // come: 0..1 of the way; gathered: 0..1 the dark under her; heart: 0..1; light: 0..1 all of it.
  set(come,gathered,heart,time,light=1){run[0]=come*(run[1]+2.4);run[2]=time;run[3]=heart;pool[0]=gathered*1.75;pool[1]=light;const on=!disposed&&come>0&&light>.002;if(on!==shown){shown=on;mesh.setEnabled(on);}},
  hide(){if(shown){shown=false;mesh.setEnabled(false);}},
  prepare(){return material.forceCompilationAsync(mesh).catch(()=>{});},
  dispose(){if(disposed)return;disposed=true;shown=false;mesh.dispose(false,false);material.dispose(false,false);},
 };
}
