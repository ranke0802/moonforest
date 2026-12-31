// The land of the last picture carried on while the lens moves (0.4, 2026-12-30). A trial, off: ?reuse=2.
//
// In a run nearly every dot of the land has been in the picture before, a little beside its place: counted on the cherry road, 0.6 % of the dots are new from one picture to the next when she runs forward, 2.4 % when she runs sideways, 1.7 % when the
// lens turns by a degree. So on the way, too, only one strip of the land is drawn anew in every picture (kept-land.js). In the others every dot is asked where in the strip's own picture that stood which stands there now (its own depth tells how far it
// has gone), and takes that dot's colour. What was not to be seen then (beside a trunk, at a border), what lies in somebody's shadow or round his feet (he moves, the land does not), and the sky are left open and drawn as ever, only there: the
// land's own shapes with the stencil before them. So no dot is guessed: each is either the kept one at its new place or the true one.
//
// What can be seen: a carried dot lies between four dots of the kept picture and is mixed of them, a little softer: five looks into the picture, not one, and as much sharper as it is lost by that. Wind, leaf shade and prints of the carried part are
// one or two pictures old. Lifetime: with kept-land.js, which owns the kept pictures; here are one program, the rules of the stencil and one list of whom to leave out.
import {EffectWrapper} from '@babylonjs/core/Materials/effectRenderer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';

/** most: how many are left out with their shadows; mark: the bit of the stencil that says a dot is known; far: from this depth on it is sky; lost, old: a strip is of no use when things have gone farther than this share of the picture's width since it was drawn, or it is older than so many seconds; near: metres round somebody's feet that are drawn anew; tall: how high he reaches; keen: how much of what is lost by looking between the dots is given back (.5: the usual cubic, 19 % less crisp than the true picture; .9: 8 %); looks: how many places are asked for something that has come before a dot; side: metres: what stands nearer than that can have come over the strip's border unseen. */
export const WALK=Object.freeze({most:8,mark:0x80,near:.75,tall:2.1,keen:1.15,lost:.2,old:.12,looks:8,side:4});
const VERTEX='precision highp float;attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
// landTile: where in the picture the strip begins, how wide it is, one through that. go(): where a place of the kept picture (points, depth 0..1) stands now. find(): from a guess to the place in the kept picture that stands at p now: how far the guess misses is how much farther to look; three times is enough for land.
// Two guesses. What stands at p itself moved as p's own dot did. And something nearer can have come before it (a post, a trunk: in a run to the side it goes four times as far as the meadow behind it): whatever stands at p now stood, when the strip was
// drawn, somewhere on one line, the nearer the farther along it (landHome, from landNear.x, the nearest there can be, to the sky). Asked from the near end on: the first dot of it that has moved to p is the second guess. The nearer of those that hold wins.
// At a border of the strip that line leaves it, and what stood beyond it is not known: a dot is left open where something as near as landNear.y would have come from there.
export const CARRY=`#define LOOK_AS_IT_IS
precision highp float;precision highp int;
uniform highp sampler2D landColour;uniform highp sampler2D landDepth;
uniform mat4 landWay;uniform mat4 landWorld;uniform vec4 landSize;uniform vec4 landTile;uniform vec4 landRay;uniform vec4 landWho[${WALK.most}];uniform float landCount;uniform mat4 landHome;uniform vec2 landNear;
float deep(ivec2 t){return texelFetch(landDepth,clamp(t-ivec2(int(landTile.x),0),ivec2(0),ivec2(landTile.y,landSize.y)-1),0).r;}
vec3 go(vec2 s,float z){vec4 c=landWay*vec4(s*landSize.zw*2.-1.,z*2.-1.,1.);vec3 n=c.xyz/c.w;return vec3((n.xy*.5+.5)*landSize.xy,n.z*.5+.5);}
vec4 find(vec2 p,vec2 s){
 vec2 t;vec3 q;for(int i=0;i<3;i++){t=floor(s)+.5;q=go(t,deep(ivec2(t)));s=t+p-q.xy;}
 vec2 r=p-q.xy;return vec4(s,q.z,max(abs(r.x),abs(r.y)));}
// where in the kept picture a place lay that has the depth z now: h: the place at depth 0, k: one farther
vec2 lay(vec4 h,vec4 k,float z){vec4 q=h+k*z;return (q.xy/q.w*.5+.5)*landSize.xy;}
vec3 look(vec2 s){
 s.x-=landTile.x;
 const float K=${WALK.keen};vec2 c=floor(s-.5)+.5,f=s-c,g=1.-f,a=-K*f*g*g,b=1.+f*f*((2.-K)*f-3.+K),d=1.+g*g*((2.-K)*g-3.+K),e=-K*g*f*f,m=b+d,i=vec2(landTile.z,landSize.w),u=(c-1.)*i,v=(c+d/m)*i,w=(c+2.)*i;
 vec4 k=vec4(m.x*a.y,a.x*m.y,e.x*m.y,m.x*e.y);float mid=m.x*m.y;
 vec3 o=texture2D(landColour,vec2(v.x,u.y)).rgb*k.x+texture2D(landColour,vec2(u.x,v.y)).rgb*k.y+texture2D(landColour,v).rgb*mid+texture2D(landColour,vec2(w.x,v.y)).rgb*k.z+texture2D(landColour,vec2(v.x,w.y)).rgb*k.w;
 return clamp(o/(mid+k.x+k.y+k.z+k.w),0.,1.);}
void main(){
 vec2 p=gl_FragCoord.xy;vec4 a=find(p,p);
 // the line on which what stands at p now can have stood
 vec4 h=landHome*vec4(p*landSize.zw*2.-1.,-1.,1.),k=landHome[2]*2.,b=vec4(0.,0.,9.,9.);
 vec2 from=lay(h,k,landNear.x),to=lay(h,k,1.),lo=vec2(landTile.x,0.),hi=lo+vec2(landTile.y,landSize.y);float wide=length(to-from)*${1/WALK.looks};
 if(wide>.25){wide=wide*.8+1.;wide*=wide;for(int i=0;i<${WALK.looks};i++){
  vec2 t=floor(lay(h,k,mix(landNear.x,1.,(float(i)+.5)*${1/WALK.looks})))+.5;if(any(lessThan(t,lo))||any(greaterThan(t,hi)))continue;
  vec2 e=p-go(t,deep(ivec2(t))).xy;if(dot(e,e)<wide){t+=e;if(distance(t,a.xy)>1.5||a.w>=1.)b=find(p,t);break;}}}
 bool A=a.w<1.,B=b.w<1.;if(!A&&!B)discard;vec4 s=A&&(!B||a.z<=b.z)?a:b;
 if(s.z>=.999985||any(lessThan(s.xy,lo+.5))||any(greaterThan(s.xy,hi-.5)))discard;
 if(s.z>landNear.y){vec2 c=lay(h,k,landNear.y);if(any(lessThan(c,lo))||any(greaterThan(c,hi)))discard;}
 // somebody's shadow, and the grass round his feet
 vec4 w4=landWorld*vec4(p*landSize.zw*2.-1.,s.z*2.-1.,1.);vec3 w=w4.xyz/w4.w;int count=int(landCount);
 for(int i=0;i<${WALK.most};i++){if(i>=count)break;vec4 h=landWho[i];vec3 d=w-h.xyz;float t=max(0.,-dot(d.xz,landRay.xz)/max(dot(landRay.xz,landRay.xz),1e-4)),y=d.y+landRay.y*t;vec2 o=d.xz+landRay.xz*t;if(y>-.6&&y<landRay.w&&dot(o,o)<h.w*h.w)discard;}
 gl_FragColor=vec4(look(s.xy),1.);gl_FragDepth=s.z;
}`;

// The engine's own numbers for the stencil, both sides of a face, as they were: read(), then back().
const NUMBERS=['Buffer','Mask','Function','BackFunction','FunctionReference','FunctionMask','OperationFail','BackOperationFail','OperationDepthFail','BackOperationDepthFail','OperationPass','BackOperationPass'],GET=NUMBERS.map(n=>'getStencil'+n),SET=NUMBERS.map(n=>'setStencil'+n);

export function createWalk({scene,engine,camera,renderer}){
 const wrapper=new EffectWrapper({engine,name:'keptWalk',vertexShader:VERTEX,fragmentShader:CARRY,attributeNames:['position'],uniformNames:['landWay','landWorld','landSize','landTile','landRay','landWho','landCount','landHome','landNear'],samplerNames:['landColour','landDepth']});
 const back=new Matrix(),way=new Matrix(),home=new Matrix(),who=new Float32Array(WALK.most*4),held=new Array(NUMBERS.length),theirs={enabled:true};let count=0;
 const read=()=>{for(let i=0;i<GET.length;i++)held[i]=engine[GET[i]]();},give=()=>{for(let i=0;i<SET.length;i++)engine[SET[i]](held[i]);};
 const rule=(how,mark,write,pass)=>{const both=['setStencilFunction','setStencilBackFunction'];for(const name of both)engine[name](how);engine.setStencilFunctionReference(mark);engine.setStencilFunctionMask(WALK.mark);engine.setStencilMask(write);
  engine.setStencilOperationFail(Constants.KEEP);engine.setStencilBackOperationFail(Constants.KEEP);engine.setStencilOperationDepthFail(Constants.KEEP);engine.setStencilBackOperationDepthFail(Constants.KEEP);engine.setStencilOperationPass(pass);engine.setStencilBackOperationPass(pass);};
 // The depth (0..1) of what stands so many metres before the lens.
 const depthOf=far=>{const m=scene.getProjectionMatrix().m;return (Math.abs(m[10])*far+m[14])/far*.5+.5;};
 return {
  get ready(){return wrapper.effect.isReady();},who,get count(){return count;},
  /** Whom to leave out, told anew in every picture: clear(), then add() for each. x, y, z: his feet; r: how wide he is. Parts of one body count once. */
  clear(){count=0;},
  add(x,y,z,r){
   for(let i=0;i<count;i++){const o=i*4,a=who[o]-x,b=who[o+2]-z;if(a*a+b*b<.09){if(r>who[o+3])who[o+3]=r;return;}}
   let at=count;if(count<WALK.most)count++;else{
    // no room for all of them: the farthest from the lens has to go
    const e=camera.globalPosition;let far=(x-e.x)*(x-e.x)+(z-e.z)*(z-e.z);at=-1;for(let i=0;i<count;i++){const a=who[i*4]-e.x,b=who[i*4+2]-e.z,d=a*a+b*b;if(d>far){far=d;at=i;}}if(at<0)return;
   }
   who[at*4]=x;who[at*4+1]=y;who[at*4+2]=z;who[at*4+3]=r;
  },
  /** From here to close() the stencil is ours. mark(): what is drawn next says that its dots are known. */
  open(){read();},
  mark(){rule(Constants.ALWAYS,WALK.mark,WALK.mark,Constants.REPLACE);engine.setStencilBuffer(true);},
  /** Puts down what is known of a strip and marks it. x, w: where in the picture (width by height) it lies; then: the view it was drawn with; toward: the way to the light; near: metres, how near the nearest of the land can be. */
  carry({x,w,texW,colour,depth,then},{width,height,toward,near}){
   const {effect}=wrapper,now=scene.getTransformMatrix();then.invertToRef(back);back.multiplyToRef(now,way);now.invertToRef(back);back.multiplyToRef(then,home);const depthRule=engine.getDepthFunction();
   renderer.applyEffectWrapper(wrapper,true,true);rule(Constants.ALWAYS,WALK.mark,WALK.mark,Constants.REPLACE);engine.setAlphaMode(Constants.ALPHA_DISABLE);engine.setColorWrite(true);engine.setDepthWrite(true);engine.setDepthFunction(Constants.ALWAYS);engine._viewport(x,0,w,height);
   effect.setMatrix('landWay',way);effect.setMatrix('landWorld',back);effect.setFloat4('landSize',width,height,1/width,1/height);effect.setFloat4('landTile',x,w,1/(texW??w),0);effect.setFloat4('landRay',toward.x,toward.y,toward.z,WALK.tall);effect.setArray4('landWho',who);effect.setFloat('landCount',count);effect.setMatrix('landHome',home);effect.setFloat2('landNear',depthOf(near),depthOf(Math.max(near,WALK.side)));
   effect.setTexture('landColour',colour);effect.setTexture('landDepth',depth);renderer.draw();
   if(depthRule===null||depthRule===undefined)engine.setDepthFunctionToLessOrEqual();else engine.setDepthFunction(depthRule);scene.resetCachedMaterial();
  },
  /** What is drawn next is drawn only where nothing is known: also what has a rule of its own for the stencil. Houses, fences and carts mark their dots (village-toon.js), and their ink goes where none of the others is marked (village-outlines.js):
   *  both are asked in our words while this lasts, else all of them would be painted twice. */
  gaps(){
   rule(Constants.EQUAL,0,0,Constants.KEEP);engine.setStencilBuffer(true);const composer=engine.stencilStateComposer,native=composer.apply;
   composer.apply=function(gl){
    const own=this.stencilMaterial;if(!own?.enabled||own.func!==Constants.ALWAYS&&own.func!==Constants.NOTEQUAL)return native.call(this,gl);
    const ink=own.func===Constants.NOTEQUAL;theirs.func=theirs.backFunc=Constants.EQUAL;theirs.funcRef=ink?0:own.funcRef&~WALK.mark;theirs.funcMask=ink?own.funcMask|WALK.mark:WALK.mark;theirs.mask=own.mask;
    theirs.opStencilFail=own.opStencilFail;theirs.opDepthFail=own.opDepthFail;theirs.opStencilDepthPass=own.opStencilDepthPass;theirs.backOpStencilFail=own.backOpStencilFail;theirs.backOpDepthFail=own.backOpDepthFail;theirs.backOpStencilDepthPass=own.backOpStencilDepthPass;
    this.stencilMaterial=theirs;try{native.call(this,gl);}finally{this.stencilMaterial=own;}
   };
  },
  close(){delete engine.stencilStateComposer.apply;give();scene.resetCachedMaterial();},
  dispose(){wrapper.dispose();},
 };
}
