// The finishing of the picture without a pass over the whole picture (0.4, 2026-12-30; the author: "품질 유지하면서 100배 빠르게").
// Until then the land was drawn into a picture of its own with four samples a pixel, that was put away, fetched again and resolved, and a last pass (sky-final.js) read it five times a pixel for tone and crispness: 2.9 ms of the
// S23's 10.4, 5.3 of the iPhone's 14.4. A phone's chip works in small tiles of its own memory; what never leaves the tile costs next to nothing. So now everything is drawn straight onto the canvas with the canvas's own smoothing (the
// browser resolves it inside the tile), and what the last pass did to a colour every program does itself, as its last step: the table of the hour (sky-grade.js), a little crispness, half a step of noise against bands in the sky.
//
// It is put in where the text of a program goes to the driver (gl.shaderSource), so no material knows of it and none can be forgotten. What it shall do stands in one small block of uniforms for all programs (point 23, table on unit 31):
// nothing is sent per draw. There are eight such blocks, and which one holds follows from how the thing is laid into the picture (the blending that is set):
//   0 untouched   everything that is not the main picture: shadow maps, mirrors, the character window, passes over the picture
//   1 solid       the colour of the hour, crispness, noise: the very same as the last pass
//   2 laid over by its opacity   3 the same, already multiplied with it   4 light added by its opacity   5 light added   6 light in screen mode   7 a shade that multiplies
// CLEAR THINGS (2 to 7) are the one place where tone at the end of a program is not tone at the end of the picture: tone(thing over ground) is not tone(thing) over tone(ground). The ground is not known here, but how dark, middling and
// bright it usually is at this hour is (grounds, sky-final.js). So a clear thing is worked out as it would come out over a dark and over a bright ground, and is given the colour and the opacity that come nearest to both (a dark veil only
// an opacity); added light as it would come out over a middling one, two fifths of it untouched; and what is brighter than its opacity can cover is taken as both.
// What is left, in points of 255 (the largest of the three colours, mean over four grounds each by day, in the evening and at night, drawn with the blending of a real driver, 2026-12-30): petals 0 to 2, outlines and water 1, mist, marks and
// rain 1 to 2.5, splashes 2 to 3, snow flakes 1 to 5, soft shades 3 to 5; faint light 1 to 9; lamps 6 by day, 15 in the evening, 3 at night; bright sparks 21 to 25 by day (at most 39, in the blue of a yellow core), 5 at night.
// Only while the main scene is drawing (open(), close()), only into the target it began with. Lifetime: with the engine. On with ?fast-last=1; without it the last pass is there as before.
const POINT=23,UNIT=31,STEP=256,SIZE=112,KINDS=8,KNOWN=Symbol('wears the finishing');
const TAIL=out=>`
precision highp float;precision highp sampler3D;
layout(std140) uniform LookDone{vec4 lookHow;vec4 lookDark;vec4 lookMid;vec4 lookBright;vec4 lookDarkDone;vec4 lookMidDone;vec4 lookBrightDone;};uniform sampler3D lookTable;
vec3 lookHour(vec3 ldC){ldC=clamp(ldC,0.,1.);return mix(ldC,texture(lookTable,ldC*.9375+.03125).rgb,lookHow.y);}
vec3 lookLit(vec3 ldG,vec3 ldS){vec3 ldQ=(1.-ldG)/max(ldS,vec3(1e-4));float ldR=min(1.,min(ldQ.r,min(ldQ.g,ldQ.b)));return ldR<=0.?ldS:mix((lookHour(ldG+ldS*ldR)-lookHour(ldG))/ldR,ldS,.4*lookHow.y);}
void main(){
 lookMain();
 if(lookHow.x>.5){
  vec4 ldO=${out};float ldN=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*lookHow.w;
  if(lookHow.x<1.5){
   vec3 ldC=clamp(ldO.rgb,0.,1.);
   if(lookHow.z>0.){vec2 ldP=mod(floor(gl_FragCoord.xy),2.),ldS=(ldP*2.-1.)*vec2(dFdx(ldP.x),dFdy(ldP.y));ldC=clamp(ldC+clamp((dFdx(ldC)*ldS.x+dFdy(ldC)*ldS.y)*lookHow.z,-.06,.06),0.,1.);}
   ldO.rgb=lookHour(ldC)+ldN;
  }else if(lookHow.x<3.5){
   float ldA=clamp(ldO.a,0.,1.),ldK=1.-ldA;vec3 ldS=lookHow.x<2.5?clamp(ldO.rgb,0.,1.)*ldA:max(ldO.rgb,0.),ldE=max(ldS-ldA,0.);ldS-=ldE;float ldM=max(ldE.r,max(ldE.g,ldE.b));
   if(ldA>.002||ldM>.002){
    vec3 ldG=ldS+ldK*lookMid.rgb,ldD=lookHour(ldS+ldK*lookDark.rgb),ldB=lookHour(ldS+ldK*lookBright.rgb),ldW=lookBrightDone.rgb-lookDarkDone.rgb,ldT=ldD+ldB,ldU=lookDarkDone.rgb+lookBrightDone.rgb;
    ldK=clamp(dot(ldB-ldD,ldW)/max(dot(ldW,ldW),1e-4),0.,1.);ldS=(ldT-ldK*ldU)*.5;
    if(min(ldS.r,min(ldS.g,ldS.b))<0.){ldK=clamp(dot(ldT,ldU)/dot(ldU,ldU),0.,1.);ldS=max((ldT-ldK*ldU)*.5,0.);}
    if(ldM>.002)ldS+=max(lookLit(ldG,ldE),0.);
    ldA=1.-ldK;ldO=lookHow.x<2.5?vec4(ldS/max(ldA,.002)+ldN,ldA):vec4(ldS+ldN*ldA,ldA);
   }
  }else if(lookHow.x<4.5)ldO.rgb=max(lookLit(lookMid.rgb,clamp(ldO.rgb,0.,1.)*ldO.a),0.)/max(ldO.a,.002);
  else if(lookHow.x<5.5)ldO.rgb=max(lookLit(lookMid.rgb,max(ldO.rgb,0.)),0.);
  else if(lookHow.x<6.5)ldO.rgb=clamp((lookHour(lookMid.rgb+ldO.rgb*(1.-lookMid.rgb))-lookMidDone.rgb)/max(1.-lookMidDone.rgb,.02),0.,1.);
  else ldO.rgb=clamp(lookHour(lookMid.rgb*ldO.rgb)/max(lookMidDone.rgb,.02),0.,1.);
  ${out}=ldO;
 }
}
`;
// The text of a program with the finishing at its end; anything else (vertex programs, passes over a picture, depth alone, several targets) comes back as it is, and so does one that says `#define LOOK_AS_IT_IS`.
export function finished(text){
 if(typeof text!=='string'||!text.includes('#version 300 es')||text.includes('LookDone')||text.includes('LOOK_AS_IT_IS'))return text;
 const out=/layout\s*\(\s*location\s*=\s*0\s*\)\s*out\s+(?:highp\s+|mediump\s+|lowp\s+)?vec4\s+(\w+)\s*;/.exec(text)?.[1];
 if(!out||/\bsampler2D\s+textureSampler\b|\bglFragData\b|location\s*=\s*1\s*\)\s*out|\bbiasAndScaleSM\b|\bdepthValuesSM\b/.test(text))return text;
 let found=false;const dressed=text.replace(/\bvoid\s+main\s*\(\s*(?:void)?\s*\)/g,()=>{found=true;return 'void lookMain()';});
 return found?dressed+TAIL(out):text;
}
export const GROUNDS=Object.freeze(['dark','mid','bright','darkDone','midDone','brightDone']);   // in the order of the block
const engines=new WeakMap();
export const doneFor=engine=>engines.get(engine)??null;
// Default ON since 2027-01-01 (eliminates full-screen 4x MSAA offscreen FBO + resolve + 5-tap post-process pass while keeping pixel-matched colour grading, crispness, dither & outlines). Opt out: ?fast-last=0 or ?fast=0 (or ?fast-samples=1 without ?fast-last=1).
export const straightWanted=(search=globalThis.location?.search??'')=>{try{const said=new URLSearchParams(search);if(said.get('fast')==='0'||said.get('fast-last')==='0')return false;if(said.get('fast-samples')==='1'&&said.get('fast-last')!=='1')return false;return true;}catch{return true;}};
export function installDone(engine){
 const gl=engine?._gl;if(engines.has(engine))return engines.get(engine);
 if(!gl||engine.isWebGPU||!(engine.webGLVersion>1)||typeof gl.bindBufferRange!=='function'||!(gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)>UNIT)||!(gl.getParameter(gl.MAX_UNIFORM_BUFFER_BINDINGS)>POINT))return null;
 const own={};for(const name of ['shaderSource','useProgram','enable','disable','blendFunc','blendFuncSeparate','bindFramebuffer'])own[name]=gl[name];
 const {BLEND,ONE,ZERO,DST_COLOR,SRC_ALPHA,ONE_MINUS_SRC_ALPHA,ONE_MINUS_SRC_COLOR,UNIFORM_BUFFER,READ_FRAMEBUFFER,INVALID_INDEX}=gl;
 const numbers=new Float32Array(KINDS*STEP/4),stats={dressed:0,plain:0,binds:0};
 let buffer=null,dirty=true,table=null,drawing=false,mine=null,target=null,blend=false,from=ONE,onto=ZERO,bound=-1;
 const make=()=>{buffer=gl.createBuffer();gl.bindBuffer(UNIFORM_BUFFER,buffer);gl.bufferData(UNIFORM_BUFFER,numbers,gl.DYNAMIC_DRAW);gl.bindBuffer(UNIFORM_BUFFER,null);dirty=false;bound=-1;use(0);};
 const use=kind=>{if(kind===bound)return;bound=kind;stats.binds++;gl.bindBufferRange(UNIFORM_BUFFER,POINT,buffer,kind*STEP,SIZE);};
 const kind=()=>target!==mine?0:!blend?1:onto===ONE?from===SRC_ALPHA?4:5:onto===ONE_MINUS_SRC_COLOR?6:onto===ONE_MINUS_SRC_ALPHA?from===ONE?3:2:from===DST_COLOR||from===ZERO?7:2;
 const settle=()=>{if(drawing)use(kind());};
 // the first time a program is used: which block is its own, and where the table lies
 const learn=program=>{const at=gl.getUniformBlockIndex(program,'LookDone');program[KNOWN]=at!==INVALID_INDEX;if(!program[KNOWN]){stats.plain++;return;}stats.dressed++;gl.uniformBlockBinding(program,at,POINT);const place=gl.getUniformLocation(program,'lookTable');if(place)gl.uniform1i(place,UNIT);};
 gl.shaderSource=function(shader,text){own.shaderSource.call(gl,shader,finished(text));};
 gl.useProgram=function(program){own.useProgram.call(gl,program);if(program&&program[KNOWN]===undefined)learn(program);};
 gl.enable=function(what){own.enable.call(gl,what);if(what===BLEND&&!blend){blend=true;settle();}};
 gl.disable=function(what){own.disable.call(gl,what);if(what===BLEND&&blend){blend=false;settle();}};
 gl.blendFunc=function(a,b){own.blendFunc.call(gl,a,b);from=a;onto=b;settle();};
 gl.blendFuncSeparate=function(a,b,c,d){own.blendFuncSeparate.call(gl,a,b,c,d);from=a;onto=b;settle();};
 gl.bindFramebuffer=function(which,framebuffer){own.bindFramebuffer.call(gl,which,framebuffer);if(which!==READ_FRAMEBUFFER){target=framebuffer??null;settle();}};
 const again=engine.onContextRestoredObservable?.add(()=>{blend=false;from=ONE;onto=ZERO;target=null;make();});make();
 const put=(at,value)=>{value=Math.fround(value);if(numbers[at]!==value){numbers[at]=value;dirty=true;}};
 const api={
  stats,
  /** grade: how much of the table, 0..1; crisp: how much crispness, 0 none; grounds: {dark,mid,bright} and the same after the table {darkDone,midDone,brightDone}, three numbers each. */
  set({grade=0,crisp=0,noise=1,grounds=null}={}){
   for(let kind=1;kind<KINDS;kind++){const at=kind*STEP/4;put(at,kind);put(at+1,grade);put(at+2,crisp);put(at+3,noise/255);if(grounds)for(let k=0;k<GROUNDS.length;k++){const own=grounds[GROUNDS[k]];for(let i=0;i<3;i++)put(at+4+k*4+i,own[i]);}}
  },
  /** The table (a Babylon texture of three dimensions). */
  set table(texture){table=texture;},
  // The main picture begins, into whatever is bound now. Whoever draws a part of it into a target of his own (kept-land.js) calls this again after he has bound it, and once more after he has bound the canvas.
  open(){
   if(dirty){dirty=false;gl.bindBuffer(UNIFORM_BUFFER,buffer);gl.bufferSubData(UNIFORM_BUFFER,0,numbers);gl.bindBuffer(UNIFORM_BUFFER,null);}
   const lies=table?.getInternalTexture?.()?._hardwareTexture?.underlyingResource??null;if(!lies)return;
   gl.activeTexture(gl.TEXTURE0+UNIT);gl.bindTexture(gl.TEXTURE_3D,lies);gl.activeTexture(gl.TEXTURE0+Math.max(0,engine._currentTextureChannel));
   mine=target;drawing=true;bound=-1;settle();
  },
  close(){if(!drawing)return;drawing=false;use(0);},
  get drawing(){return drawing;},
  inspect:()=>({...stats,drawing,bound,table:!!table}),
  dispose(){engine.onContextRestoredObservable?.remove(again);for(const name in own)delete gl[name];gl.deleteBuffer(buffer);engines.delete(engine);},
 };
 engines.set(engine,api);return api;
}
