import {BoundingInfo, Color3, Constants, Mesh, ShaderMaterial, Vector2, Vector3, Vector4, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {reducedMotion,onAccessibilityChange} from './accessibility.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// Mounted charge effects (2026-11-27). Created with the mounted horse and
// prepared while the rider climbs on, so the first charge draws at once.
// - a pool of PULSE_CAPACITY cards: the kick-off and its wind, the ram's
//   bursts and the slowing dust. Idle cards are disabled (no draw).
//   2026-12-23: they were flat orange rings and eight-pointed stars added onto
//   the light (a toy's bang). Now ink and earth from the scene's brush picture,
//   turned the way the horse goes: a torn horseshoe of earth thrown back from
//   the hooves, a fan of turf kicked up, a broken blot with splinters on the ram.
// - a camera kick: an additive FOV offset on the existing camera, restored on dispose.
// - screen-edge speed lines: one DOM layer, opacity only (hidden at rest).
// Driven by the rider's frame (update); no timers, RAF or render targets.
export const PULSE_CAPACITY=5;

const vertexSource=`
  precision highp float;
  attribute vec3 position;
  uniform mat4 worldViewProjection;
  varying vec2 at;
  void main(){at=position.xy;gl_Position=worldViewProjection*vec4(position,1.0);}`;
// at: the card, -1..1, turned so that +y is the way the horse goes. look: kind, age, seed, strength.
const fragmentSource=`
  precision highp float;
  uniform sampler2D uAtlas;
  uniform vec4 look;
  uniform vec3 tint;
  uniform vec2 way;
  varying vec2 at;
  const vec3 INK=vec3(0.034,0.034,0.044);
  void main(){
    float kind=look.x,age=look.y,seed=look.z,ease=1.0-pow(1.0-age,3.0);
    vec2 p=vec2(at.x*way.y-at.y*way.x,at.x*way.x+at.y*way.y);
    float r=length(p),turn=atan(p.x,-p.y);
    if(r>1.0)discard;
    vec4 brush=texture2D(uAtlas,vec2(turn*0.48+seed,r*0.62-age*0.22)),cloud=texture2D(uAtlas,p*0.38+vec2(seed,seed*1.7)-vec2(0.0,age*0.10));
    vec4 result=vec4(0.0);
    if(kind<0.5){
      // The kick-off: a horseshoe torn open ahead, clods drawn out behind it.
      float at0=0.26+0.62*ease,open=1.0-smoothstep(0.80,1.75,abs(turn)+(cloud.g-0.5)*1.1);
      float back=1.0-smoothstep(0.0,mix(0.34,0.16,age),at0-r),front=1.0-smoothstep(0.0,0.055,r-at0);
      float band=back*front*step(r,at0+0.06)*open;
      float torn=smoothstep(0.24+age*0.62,0.31+age*0.62,band*(0.50+0.62*brush.r)+0.10*cloud.a*band);
      float rays=pow(max(0.0,texture2D(uAtlas,vec2(turn*1.9+seed,0.62+r*0.10)).r-0.38)*1.7,1.5)*open*smoothstep(at0*0.40,at0*0.95,r)*(1.0-smoothstep(at0*0.95,at0,r));
      float lip=(1.0-smoothstep(0.012,0.026,abs(r-at0+(cloud.g-0.5)*0.07)))*open*(1.0-age)*smoothstep(0.40,0.50,brush.r+0.25-age*0.3);
      float fade=1.0-smoothstep(0.50,1.0,age),a=clamp(torn*0.78+rays*0.45,0.0,0.86)*fade;
      vec3 col=mix(INK,tint,0.35+0.55*cloud.a);
      result=vec4(col*a+vec3(0.80,0.74,0.62)*lip*0.55*fade,clamp(a+lip*0.42*fade,0.0,0.92));
    }else if(kind<1.5){
      // Earth and turf kicked up from under the hooves: a fan of torn strokes that leaps and falls back.
      vec2 q=vec2(p.x,p.y+0.86);
      float reach=length(q),fan=atan(q.x,max(0.001,q.y)),leap=0.80+0.95*(1.0-pow(1.0-min(1.0,age*1.5),2.0))-0.25*age*age;
      float cell=fan*3.6+seed*9.0,id=floor(cell),h=fract(sin(id*17.3+seed*51.0)*915.7),mid=abs(fract(cell)-0.5)*2.0;
      float top=leap*(0.45+0.65*h),along=reach/max(0.05,top),foot=top*0.55*age*age*1.4;
      float body=(1.0-smoothstep(0.72,0.80,mid+along*along*0.70+(0.5-brush.r)*0.7))*step(foot,reach)*step(along,1.0)*step(abs(fan),1.25);
      float a=body*(1.0-smoothstep(0.55,1.0,age))*0.92;
      result=vec4(mix(INK,tint,step(0.34,h+cloud.a*0.20)*0.90)*a,a);
    }else if(kind<2.5){
      // The ram: a broad cut across, splinters all round it and a torn blot behind.
      float edge=r+(cloud.g-0.5)*1.15+(brush.r-0.5)*0.45,grow=0.30+0.28*ease;
      float blot=(1.0-smoothstep(grow-0.05,grow+0.05,edge))*smoothstep(age*0.62-0.12,age*0.62+0.06,edge)*(1.0-smoothstep(0.40,0.95,age))*0.72;
      result=vec4(mix(INK,tint*0.4,0.10)*blot,blot);
      float cell=(turn/6.2831853+0.5)*11.0+seed*7.0,id=floor(cell),h=fract(sin(mod(id,11.0)*17.3+seed*51.0)*915.7),mid=fract(cell)-0.5-(h-0.5)*0.35;
      float near=0.12+0.46*ease*(0.5+0.8*h),u=(r-near)/(0.20+0.24*h),half0=(0.10+0.10*h)*pow(max(0.0,1.0-u),0.8)*smoothstep(0.0,0.16,u);
      if(u>0.0&&u<1.0&&abs(mid)*r*2.2<half0*1.3){float s=abs(mid)*r*2.2/(half0*1.3),a=(1.0-smoothstep(0.55,1.0,age))*0.92;result=mix(result,vec4(mix(INK,mix(vec3(0.96,0.97,0.98),tint,age),step(0.42,h)*(1.0-smoothstep(0.62,0.72,s)))*a,a),a);}
      vec2 q=vec2(p.x*0.86-p.y*0.51,p.x*0.51+p.y*0.86);
      float run=min(1.0,age*7.0),x=(q.x+0.92)/1.84,half1=0.105*pow(max(0.0,x),0.85)*pow(max(0.0,1.0-x),0.55)*1.9*(1.0-0.5*age),s1=abs(q.y)/max(0.004,half1);
      s1+=(0.55-brush.r)*0.36;
      if(x<run&&s1<0.94){float a=(1.0-smoothstep(0.60,1.0,age))*0.95,heart=(1.0-smoothstep(0.56,0.62,s1+age*0.35))*step(age,0.7);result=mix(result,vec4(mix(INK,vec3(0.96,0.97,0.98),heart)*a,a),a);}
    }else{
      // Slowing: earth that settles, thicker ahead of the hooves.
      float edge=r+(cloud.g-0.5)*0.85+(brush.r-0.5)*0.20,ahead=0.55+0.45*smoothstep(-0.6,0.7,p.y);
      float body=(1.0-smoothstep(0.34+0.30*ease,0.62+0.34*ease,edge))*(0.35+0.65*cloud.a)*ahead;
      float a=body*(1.0-smoothstep(0.25,1.0,age))*0.62;
      result=vec4(mix(INK,tint,0.55+0.45*cloud.a)*a,a);
    }
    if(result.a<0.012)discard;
    gl_FragColor=result*look.w;
  }`;

function cardGeometry(){
  const data=new VertexData();data.positions=[-1,-1,0,1,-1,0,1,1,0,-1,1,0];data.indices=[0,1,2,0,2,3];return data;
}

// Kinds: number in the shader, size (m), seconds, colour, placement.
export const PULSE_KINDS=Object.freeze({
  launchRing:{look:0,size:2.7,seconds:.55,tint:[.56,.47,.35],ground:true},
  launchFlash:{look:1,size:1.25,seconds:.46,tint:[.50,.41,.30],ground:false},
  impact:{look:2,size:1.35,seconds:.34,tint:[.42,.58,.88],ground:false},
  dust:{look:3,size:2.1,seconds:.75,tint:[.60,.50,.38],ground:true},
});
const TINTS=Object.fromEntries(Object.entries(PULSE_KINDS).map(([k,v])=>[k,new Color3(...v.tint)]));
const KICK_NAMES=['launch','impact'];
const KICKS={launch:{amp:.09,rise:.1,fall:.45},impact:{amp:-.035,rise:.03,fall:.2}};

export function createRidingChargeFx({scene,camera=()=>scene?.activeCamera,root=null}={}){
  if(!scene)return {launch(){},impact(){},finish(){},update(){},reset(){},inspect:()=>({ready:false}),dispose(){}};
  const pulses=[],atlas=acquireVfxAtlas(scene);
  for(let i=0;i<PULSE_CAPACITY;i++){
    const mesh=new Mesh('v03-riding-charge-burst-'+i,scene);
    if(i===0)cardGeometry().applyToMesh(mesh);
    else pulses[0].mesh.geometry.applyToMesh(mesh);
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1,-1,-.1),new Vector3(1,1,.1)));
    const material=new ShaderMaterial('v03-riding-charge-burst-'+i,scene,{vertexSource,fragmentSource},{
      attributes:['position'],uniforms:['worldViewProjection','look','tint','way'],samplers:['uAtlas'],needAlphaBlending:true,
    });
    material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;
    if(atlas)material.setTexture('uAtlas',atlas);
    mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=false;
    mesh.setEnabled(false);
    pulses.push({mesh,material,look:new Vector4(0,0,0,1),way:new Vector2(0,1),time:0,seconds:0,busy:false});
  }
  let lines=null;
  if(root?.ownerDocument){
    lines=root.ownerDocument.createElement('div');
    lines.className='v03-gallop-lines';lines.setAttribute('aria-hidden','true');lines.hidden=true;
    const canvas=root.querySelector?.('#viewport');
    if(canvas?.parentNode===root)canvas.after(lines);else root.append(lines);
  }
  const kicks={launch:-1,impact:-1};
  let disposed=false,ready=false,preparation=null,reduced=reducedMotion(),fovApplied=0,shownLines=0,cursor=0,launched=0,impacts=0,busy=0,goX=0,goZ=1;
  preparation=prepareModelShaders({meshes:pulses.map(p=>p.mesh)},{includeInstanceVariants:false,keepPrograms:false})
    .then(()=>{ready=!disposed;})
    .catch(error=>{if(!disposed)console.warn('[MoonForest 0.4] charge effects unavailable',error);});
  const stopListening=onAccessibilityChange(()=>{reduced=reducedMotion();});
  function spawn(kind,x,y,z){
    if(!ready||disposed)return null;
    const spec=PULSE_KINDS[kind];
    // Reuse the oldest disc when all are busy: capacity is fixed.
    let slot=null;
    for(let i=0;i<PULSE_CAPACITY&&!slot;i++){const p=pulses[(cursor+i)%PULSE_CAPACITY];if(!p.busy)slot=p;}
    slot??=pulses[cursor];
    cursor=(pulses.indexOf(slot)+1)%PULSE_CAPACITY;
    const {mesh,material}=slot;
    mesh.position.set(x,y,z);
    mesh.scaling.setAll(spec.size*(reduced&&!spec.ground?.7:1));
    if(spec.ground){mesh.billboardMode=Mesh.BILLBOARDMODE_NONE;mesh.rotation.set(Math.PI/2,Math.atan2(goX,goZ),0);slot.way.set(0,1);}
    else{mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;mesh.rotation.set(0,0,0);screenWay(slot.way);}
    if(!slot.busy)busy++;
    slot.time=0;slot.seconds=spec.seconds;slot.busy=true;
    slot.look.set(spec.look,0,(launched*.37+impacts*.61)%1,1);material.setVector4('look',slot.look);material.setVector2('way',slot.way);material.setColor3('tint',TINTS[kind]);
    if(!mesh.isEnabled(false))mesh.setEnabled(true);
    return slot;
  }
  // The way the horse goes as the eye sees it (straight away from it: up the card).
  function screenWay(out){
    const m=camera()?.getViewMatrix?.()?.m;if(!m){out.set(0,1);return;}
    const x=goX*m[0]+goZ*m[8],y=goX*m[1]+goZ*m[9],d=Math.sqrt(x*x+y*y);
    if(d<.08)out.set(0,1);else out.set(x/d,y/d);
  }
  function envelope(kick,t){
    if(t<0)return 0;
    if(t<kick.rise)return kick.amp*(t/kick.rise);
    const k=(t-kick.rise)/kick.fall;
    return k>=1?0:kick.amp*(1-k)*(1-k);
  }
  function applyFov(offset){
    const cam=camera();
    if(!cam||!Number.isFinite(cam.fov)){fovApplied=0;return;}
    if(Math.abs(offset-fovApplied)<1e-5)return;
    cam.fov+=offset-fovApplied;fovApplied=offset;
  }
  function showLines(strength){
    if(!lines)return;
    // At most .7: the lines frame the charge without hiding the road ahead.
    const value=reduced?0:Math.round(Math.max(0,Math.min(1,strength))*7)/10;
    if(value===shownLines)return;
    if(value>0&&lines.hidden)lines.hidden=false;
    lines.style.opacity=String(value);
    if(!value)lines.hidden=true;
    shownLines=value;
  }
  return {
    // Gallop start, at the horse's feet (x,y,z) facing (fx,fz).
    launch(x,y,z,fx,fz){
      launched++;if(Number.isFinite(fx)&&Number.isFinite(fz)){goX=fx;goZ=fz;}
      spawn('launchRing',x,y+.06,z);
      // Behind her, from the ground up; its foot stays level whichever way the horse goes.
      const kicked=spawn('launchFlash',x-fx*1.0,y+.98,z-fz*1.0);if(kicked){kicked.way.set(0,1);kicked.material.setVector2('way',kicked.way);}
      kicks.launch=0;
    },
    impact(x,y,z){
      impacts++;
      spawn('impact',x,y+.9,z);
      kicks.impact=0;
    },
    finish(x,y,z){spawn('dust',x,y+.05,z);},
    update(dt,lineStrength=0){
      if(disposed)return;
      if(busy===0&&kicks.launch<0&&kicks.impact<0&&!fovApplied&&!shownLines&&!lineStrength)return;
      const step=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
      for(let i=0;i<PULSE_CAPACITY;i++){
        const p=pulses[i];
        if(!p.busy)continue;
        p.time+=step;
        const age=p.time/p.seconds;
        if(age>=1){p.busy=false;busy--;p.mesh.setEnabled(false);continue;}
        p.look.y=age;p.material.setVector4('look',p.look);
      }
      let offset=0;
      for(let n=0;n<KICK_NAMES.length;n++){
        const name=KICK_NAMES[n];
        if(kicks[name]<0)continue;
        kicks[name]+=step;
        const kick=KICKS[name];
        if(kicks[name]>=kick.rise+kick.fall)kicks[name]=-1;
        else offset+=envelope(kick,kicks[name]);
      }
      applyFov(offset*(reduced?.25:1));
      showLines(lineStrength);
    },
    // Stop at once: discs hidden, camera restored, lines hidden (dismount, capture, travel).
    reset(){
      if(disposed)return;
      kicks.launch=kicks.impact=-1;
      for(const p of pulses)if(p.busy){p.busy=false;p.mesh.setEnabled(false);}
      busy=0;
      applyFov(0);showLines(0);
    },
    inspect:()=>({ready,busy,fovOffset:fovApplied,lines:shownLines,launched,impacts}),
    dispose(){
      if(disposed)return;
      disposed=true;stopListening();
      applyFov(0);
      for(const p of pulses){p.mesh.dispose();p.material.dispose();}
      pulses.length=0;releaseVfxAtlas(scene);
      lines?.remove();lines=null;preparation=null;
    },
  };
}
