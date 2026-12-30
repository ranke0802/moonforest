// The texts of the passes over the finished picture (sky-final.js, sky-straight.js): RAYS draws the sun's rays out of the bright sky into a very small picture; FINAL is the whole last pass; SMEAR is what is left of it when every program
// finishes its own colour (sky-done.js): motion blur and rays; BEAMS lays the rays over the picture.
import {bare} from './sky-glsl.js';
import {GRADE_SIZE} from './sky-grade.js';

export const RAYS=bare(`precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;
uniform vec4 sunAt;      // xy: where the light stands in the picture (may lie outside), z: strength, w: width/height
uniform float reads;uniform vec2 bright;   // from which light on a place counts as sky
void main(){
 if(sunAt.z<=.001){gl_FragColor=vec4(0.);return;}
 vec2 to=sunAt.xy-vUV;float far=length(to*vec2(sunAt.w,1.));vec2 stride=to*min(1.,.62/max(far,.001))/reads;
 float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),sum=0.,all=0.,w=1.;
 for(int i=0;i<14;i++){if(float(i)>=reads)break;vec2 p=vUV+stride*(float(i)+j);vec2 o=abs(p-.5);if(max(o.x,o.y)>.5)p=clamp(p,.002,.998);vec3 c=texture2D(textureSampler,p).rgb;float l=dot(c,vec3(.25,.45,.30));sum+=smoothstep(bright.x,bright.y,l)*w;all+=w;w*=1.-1./reads;}
 float s=sum/all;s*=smoothstep(1.5,.15,far);gl_FragColor=vec4(s*sunAt.z,0.,0.,1.);
}`);
const BLUR=` if(share.z>0.){
  vec2 q=vUV*2.-1.,view=q*vec2(pixel.w,1.)*pixel.z;float down=turn.w+view.y*going.w,off=down<-.004?min(turn.z/-down,20.):20.;
  vec2 way=turn.xy+(-going.xy+view*going.z)/off/(2.*pixel.z*vec2(pixel.w,1.));
  float edge=smoothstep(.10,.85,dot(q*vec2(.92,.80),q*vec2(.92,.80))),mine=smoothstep(.75,1.35,length((vUV-hero.xy)*hero.zw));way*=share.z*mix(.18,1.,edge)*mine;
  float l=length(way);way*=min(1.,.034/max(l,1e-5));
  if(l>.0012){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 sum=c;float all=1.;
   for(int i=0;i<8;i++){if(float(i)>=rays.w)break;vec2 p=vUV+way*((float(i)+.5+j*.7)/rays.w-.5);float w=smoothstep(.85,1.25,length((p-hero.xy)*hero.zw));sum+=texture2D(scene,p).rgb*w;all+=w;}c=sum/all;}
 }
`;
export const FINAL=bare(`precision highp float;
#ifdef WEBGL2
precision highp sampler3D;
#endif
varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D scene;uniform sampler3D table;
uniform vec4 share;      // x: grade, y: rays, z: blur, w: sharpening
uniform vec4 pixel;      // xy: one pixel, z: tan of half the height of view, w: width/height
uniform vec4 turn;       // xy: how far the picture moves by turning, z: height of the eye over the land, w: sine of its pitch
uniform vec4 going;      // the camera's way while the shutter is open, m: right, up, ahead; w: cosine of its pitch
uniform vec4 hero;       // xy: her middle in the picture, zw: 1/half width, 1/half height
uniform vec4 rays;       // colour of the shafts, w: how many reads the blur has
void main(){
 vec3 c=texture2D(scene,vUV).rgb;
 if(share.w>0.){vec3 a=texture2D(scene,vUV+vec2(pixel.x,0.)).rgb,b=texture2D(scene,vUV-vec2(pixel.x,0.)).rgb,d=texture2D(scene,vUV+vec2(0.,pixel.y)).rgb,e=texture2D(scene,vUV-vec2(0.,pixel.y)).rgb;
  c=clamp(c+(c*4.-a-b-d-e)*share.w,min(c,min(min(a,b),min(d,e))),max(c,max(max(a,b),max(d,e))));}
${BLUR} if(share.y>0.){float s=texture2D(textureSampler,vUV).r;c+=rays.rgb*s*(1.-c);}
 if(share.x>0.)c=mix(c,texture(table,c*${((GRADE_SIZE-1)/GRADE_SIZE).toFixed(6)}+${(.5/GRADE_SIZE).toFixed(6)}).rgb,share.x);
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
 gl_FragColor=vec4(c,1.);
}`);
const HANDS=`varying vec2 vUV;uniform sampler2D textureSampler;
uniform vec4 share;      // y: rays, z: blur
uniform vec4 pixel;uniform vec4 turn;uniform vec4 going;uniform vec4 hero;uniform vec4 rays;   // as in FINAL
`;
// The picture smeared by its movement, and the rays over it. The picture is finished: tone, colour, crispness are in it.
export const SMEAR=bare(`precision highp float;
${HANDS}uniform sampler2D scene;uniform vec4 slip;   // xy: how far the sun has moved in the picture since the rays were drawn
void main(){
 vec3 c=texture2D(scene,vUV).rgb;
${BLUR} if(share.y>0.){float s=texture2D(textureSampler,clamp(vUV-slip.xy,.004,.996)).r;vec3 r=min(rays.rgb*s*share.y,1.);c+=r*(1.-c);}
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
 gl_FragColor=vec4(c,1.);
}`);
// The rays alone, laid over what is there: light + picture * (1 - light) (the engine's screen mode).
export const BEAMS=bare(`precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec4 share;uniform vec4 rays;uniform vec4 slip;
void main(){vec3 r=min(rays.rgb*texture2D(textureSampler,clamp(vUV-slip.xy,.004,.996)).r*share.y,1.);
 gl_FragColor=vec4(max(r+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.*step(.002,r.r),0.),0.);}`);
export const QUAD=`precision highp float;attribute vec2 position;varying vec2 vUV;void main(){vUV=position*.5+.5;gl_Position=vec4(position,0.,1.);}`;
