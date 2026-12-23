import {BoundingInfo, Color3, Constants, Mesh, ShaderMaterial, Vector2, Vector3, Vector4, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {reducedMotion,onAccessibilityChange} from './accessibility.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';
import {earthLight} from './earth-light.js';

// Mounted charge effects (2026-11-27). Created with the mounted horse and
// prepared while the rider climbs on, so the first charge draws at once.
// - a pool of PULSE_CAPACITY cards: the kick-off and its wind, the ram's
//   shove and the slowing dust. Idle cards are disabled (no draw).
//   2026-12-23: they were flat orange rings and eight-pointed stars added onto
//   the light (a toy's bang). Now ink and earth from the scene's brush picture,
//   turned the way the horse goes: gouges, a low broad bank of dust and heavy clods
//   thrown to the sides and back, and on the ram earth and pieces shoved on ahead.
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
  // The upper edge of a bank of dust: five unlike heaves side by side, never one hill. lean: which way it is shoved.
  float heaves(float x,float mid,float wide,float high,float lean,float s){
    float top=0.0;
    for(int i=0;i<5;i++){
      float n=float(i),h=fract(sin(n*31.7+s*43.0)*915.7),k=fract(h*57.31);
      float w=wide*(0.26+0.34*k),u=(x-mid-wide*((n-2.0)*0.40+(h-0.5)*0.40))/w;
      top=max(top,high*(0.40+0.60*h)*(1.0-0.17*abs(n-2.0-lean*1.2))*sqrt(max(0.0,1.0-u*u)));
    }
    return top;
  }
  // A clod or a broken piece, tumbling: flat faces, the one that looks up is lit, a hem of ink. q: from its middle.
  vec4 clod(vec2 q,float size,float turned,float s,vec3 paint){
    if(dot(q,q)>size*size*1.3)return vec4(0.0);
    float c=cos(turned),w=sin(turned),d=0.0;
    vec2 v=vec2(q.x*c+q.y*w,q.y*c-q.x*w)/size;v.y*=1.15+0.55*fract(s*31.7);
    for(int j=0;j<6;j++){
      float n=float(j),h=fract(sin(n*12.99+s*78.23)*437.55),a=(n+0.85*(h-0.5))*1.0472;
      d=max(d,dot(v,vec2(cos(a),sin(a)))/(0.58+0.42*fract(h*43.71)));
    }
    if(d>1.0)return vec4(0.0);
    vec2 rim=vec2(cos(s*6.28),sin(s*6.28));
    float cut=dot(v,rim)-0.22*(fract(s*17.3)-0.5),top=rim.x*w+rim.y*c;
    return vec4(mix(paint*mix(0.34,0.92,step(0.0,cut*(top<0.0?-1.0:1.0))),INK,step(0.90-0.08*smoothstep(0.03,0.10,size),d)),1.0);
  }
  void main(){
    float kind=look.x,age=look.y,seed=look.z,ease=1.0-pow(1.0-age,3.0);
    vec2 p=kind>0.5&&kind<2.5?at:vec2(at.x*way.y-at.y*way.x,at.x*way.x+at.y*way.y);
    float r=length(p),turn=atan(p.x,-p.y);
    if(r>1.0&&(kind<0.5||kind>2.5))discard;
    vec4 brush=texture2D(uAtlas,vec2(turn*0.48+seed,r*0.62-age*0.22)),cloud=texture2D(uAtlas,p*0.38+vec2(seed,seed*1.7)-vec2(0.0,age*0.10));
    vec4 result=vec4(0.0);
    if(kind<0.5){
      // The kick-off from above: dust shoved out to both sides and behind (hardly any ahead), four gouges where the hooves dug in.
      float behind=smoothstep(-0.55,0.75,-p.y/max(0.001,r)),spread=(0.22+0.70*ease)*mix(0.42,1.0,behind);
      vec4 rag=texture2D(uAtlas,p*1.15+vec2(seed*1.3,seed));
      float edge=r+(cloud.g-0.5)*0.55+(rag.g-0.5)*0.34+(rag.a-0.5)*0.20;
      float body=1.0-smoothstep(spread-0.10,spread+0.03,edge),gone=age*1.25-0.36;
      body*=smoothstep(gone-0.10,gone+0.10,rag.a*0.60+cloud.a*0.25+(1.0-r)*0.25);
      float crest=smoothstep(spread*0.50,spread*0.50+0.05,edge+(cloud.a-0.5)*0.30);
      float a=body*mix(0.34,0.56,crest)*(1.0-smoothstep(0.62,1.0,age));
      result=vec4(mix(tint*0.52,tint,crest)*a,a);
      vec2 g=vec2(abs(p.x)-0.105,p.y+0.10+0.13*sign(p.x));g.y=abs(g.y)-0.20;
      vec4 scrape=texture2D(uAtlas,vec2(p.x*2.6+seed,p.y*0.55+seed));
      float cut=1.0-smoothstep(0.80,1.0,abs(g.x)/0.052+pow(abs(g.y)/0.17,2.0)*0.75+(0.5-scrape.r)*0.9);
      float dug=cut*(1.0-smoothstep(0.55,1.0,age))*0.88;
      result=mix(result,vec4(INK*dug,dug),dug);
    }else if(kind<1.5){
      // The same kick from the side: heavy clods thrown low to both sides over a broad bank of dust. Metres from the ground under the card.
      vec2 m=vec2(p.x*2.30,(p.y+0.92)*0.80);
      float wide=0.55+1.45*ease,rise=heaves(m.x,0.0,wide,0.36+0.56*ease,0.0,seed+0.3);
      vec4 puff=texture2D(uAtlas,vec2(m.x*0.34-m.x/(abs(m.x)+0.20)*ease*0.20+seed,m.y*0.50-age*0.10+seed*1.7));
      float top=rise*(0.60+0.95*puff.a)+(puff.g-0.5)*0.22-0.05,inside=smoothstep(0.0,0.10+0.16*puff.g,m.y)*(1.0-smoothstep(top-0.12,top+0.02,m.y)),gone=age*1.30-0.45;
      inside*=smoothstep(gone-0.06,gone+0.06,puff.a*0.70+(1.0-m.y)*0.30);
      float lit=smoothstep(top*0.52,top*0.52+0.05,m.y+(puff.g-0.5)*0.22),a=inside*mix(0.62,0.72,lit)*(1.0-smoothstep(0.58,1.0,age));
      result=vec4(mix(tint*0.60,tint*1.06,lit)*a,a);
      float t=age*0.62,late=1.0-smoothstep(0.72,1.0,age);
      for(int i=0;i<11;i++){
        float n=float(i),side=mod(n,2.0)*2.0-1.0,h=fract(sin(n*17.3+seed*51.0)*915.7),k=fract(h*57.31),e=fract(k*83.17);
        float size=0.070+0.105*k*k,up=1.7+2.1*h,out0=side*(0.7+2.7*e)*(1.15-k*0.45),land=2.0*up/9.8,f=min(t,land);
        vec2 q=m-vec2(side*(0.08+0.22*k)+out0*f+out0*0.12*min(0.12,t-f),size*0.6+up*f-4.9*f*f);
        vec4 lump=clod(q,size,h*6.28+f*(4.0+5.0*e)*side,h,tint)*late;result=mix(result,lump,lump.a);
      }
    }else if(kind<2.5){
      // The ram: the ground is torn up and thrown on the way the horse goes (way.x: to the side as the eye sees it; straight
      // away from the eye it parts to both sides): tongues of earth of unlike length, low and ahead, bending down as they
      // fly, that let go of the ground and break up; low dust drags after them. Metres from the ground.
      vec2 m=vec2(p.x*2.30,(p.y+0.92)*0.98);
      float lean=way.x,off=1.0-abs(lean),hand=m.x<0.0?0.0:1.0,s=m.x*lean+abs(m.x)*off+0.20*(1.0-off),own=seed*31.0+hand*off*5.7;
      float quick=1.0-pow(1.0-min(1.0,age*2.1),2.4),fall=0.10+1.05*age;
      float y=m.y+fall*s*s*0.42,far=length(vec2(s,y)),aim=atan(y,s);
      // How far the earth got in this direction: furthest a little over the ground, little straight up, hardly any behind.
      float to=aim*5.6+own,cell=floor(to),in0=fract(to),h0=fract(sin(cell*12.99+3.1)*437.5),h1=fract(sin((cell+1.0)*12.99+3.1)*437.5);
      float tongue=mix(h0,h1,smoothstep(0.55,1.0,in0))*(1.0-0.70*pow(abs(in0-0.42)*1.72,1.5));
      vec4 pull=texture2D(uAtlas,vec2(far*0.30-quick*0.42+own*0.13,aim*1.15+own*0.31)),grit=texture2D(uAtlas,vec2(s*0.62+own*0.2,m.y*0.62+own*0.37));
      float reach=(0.55+3.45*quick)*(0.42+0.90*tongue)*mix(1.0,0.34,smoothstep(0.25,1.05,aim))*(1.0-0.80*smoothstep(1.05,1.60,aim))*(1.0-smoothstep(1.75,2.3,aim));
      reach*=0.78+0.50*(grit.g-0.5)+0.85*(pull.r-0.42);
      float inner=2.75*max(0.0,age-0.16)*(0.75+0.6*grit.g),holes=smoothstep(0.10,0.75,age)*0.72;
      float body=(1.0-smoothstep(reach-0.045,reach+0.02,far))*smoothstep(inner-0.05,inner+0.08,far)*step(holes,grit.a*0.62+pull.r*0.46)*step(0.0,m.y+0.02);
      float lit=step(0.52,far/max(0.05,reach)*0.55+(grit.g-0.5)*0.9+0.42*pull.r+0.10*m.y),hem=smoothstep(reach-0.15*pull.r-0.05,reach-0.04,far)*step(0.30,pull.r+0.2*tongue);
      float a=body*0.94*(1.0-smoothstep(0.52,0.78,age));
      result=vec4(mix(mix(tint*0.40,tint*1.04,lit),INK,hem*0.92)*a,a);
      // The dust that stays low and goes on after it.
      float roll=0.35+1.95*(1.0-pow(1.0-age,2.0)),heap=(0.20+0.42*sqrt(age))*smoothstep(-0.55+1.3*age,0.25+1.3*age,s)*(1.0-smoothstep(roll*0.70,roll,s))+0.001;
      vec4 veil=texture2D(uAtlas,vec2(s*0.52-age*0.42+own*0.1,m.y*0.95+own*0.23)),veil2=texture2D(uAtlas,vec2(s*1.15-age*0.70+own*0.3,m.y*1.9+own*0.41));
      float thin=0.10+0.52*pow(max(0.0,m.y)/heap,1.3)+0.42*age,mist=veil.a*0.42+veil.g*0.38+veil2.g*0.24;
      float dust=smoothstep(thin-0.04,thin+0.05,mist)*smoothstep(-0.02,0.06,m.y)*step(m.y,heap*1.6)*smoothstep(0.02,0.10,age)*(1.0-smoothstep(0.50,1.0,age))*0.50*smoothstep(0.03,0.12,heap);
      result+=vec4(mix(tint*0.70,tint*1.16,step(thin+0.10,mist+0.20*m.y/heap))*dust,dust)*(1.0-result.a);
      float t=age*0.72,late=1.0-smoothstep(0.80,1.0,age);
      for(int i=0;i<16;i++){
        float n=float(i),h=fract(sin(n*23.7+seed*47.0)*915.7),k=fract(h*57.31),e=fract(k*83.17),plate=step(11.5,n),side=lean+off*(mod(n,2.0)*2.0-1.0);
        float size=mix(0.026+0.120*k*k*k,0.040+0.045*k,plate),up=1.3+2.5*h*(1.0-0.5*k),out0=side*(1.6+5.2*e)*(1.0-0.40*k),start=plate*(0.35+0.50*k),land=(up+sqrt(up*up+19.6*start))/9.8,f=min(t,land);
        vec2 q=m-vec2(side*(0.10+0.25*k)+out0*f+out0*0.10*min(0.14,t-f),start+size*0.55+up*f-4.9*f*f);
        vec4 lump=clod(q,size,h*6.28+f*(6.0+9.0*e)*(side<0.0?1.0:-1.0),k,mix(tint,vec3(0.96,0.92,0.92)*dot(tint,vec3(0.36)),plate))*late;result=mix(result,lump,lump.a);
      }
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
  launchRing:{look:0,size:2.5,seconds:.80,tint:[.47,.385,.275],ground:true},
  // Stands on the ground, turned to the eye: 4.6 m wide, 1.6 m high (the numbers the shader counts in).
  launchFlash:{look:1,size:2.30,high:.80,seconds:.80,tint:[.47,.385,.275],ground:false},
  impact:{look:2,size:2.80,high:1.19,seconds:.72,tint:[.47,.385,.275],ground:false},
  dust:{look:3,size:2.1,seconds:.75,tint:[.50,.41,.30],ground:true},
});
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
    pulses.push({mesh,material,look:new Vector4(0,0,0,1),way:new Vector2(0,1),tint:new Color3(),time:0,seconds:0,busy:false});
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
    const scale=spec.size*(reduced&&!spec.ground?.7:1);
    mesh.scaling.set(scale,spec.high?scale*spec.high/spec.size:scale,scale);
    mesh.position.set(x,spec.high?y+mesh.scaling.y*.92:y,z);
    if(spec.ground){mesh.billboardMode=Mesh.BILLBOARDMODE_NONE;mesh.rotation.set(Math.PI/2,Math.atan2(goX,goZ),0);slot.way.set(0,1);}
    else{mesh.billboardMode=Mesh.BILLBOARDMODE_Y;mesh.rotation.set(0,0,0);screenWay(slot.way);}
    if(!slot.busy)busy++;
    slot.time=0;slot.seconds=spec.seconds;slot.busy=true;
    slot.look.set(spec.look,0,(launched*.37+impacts*.61)%1,1);material.setVector4('look',slot.look);material.setVector2('way',slot.way);earthLight(scene,slot.tint);slot.tint.r*=spec.tint[0];slot.tint.g*=spec.tint[1];slot.tint.b*=spec.tint[2];material.setColor3('tint',slot.tint);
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
      // Behind her, on the ground.
      spawn('launchFlash',x-fx*.9,y,z-fz*.9);
      kicks.launch=0;
    },
    // The foe she rode into at (x,y,z), y on the ground; (fx,fz): the way the horse goes.
    impact(x,y,z,fx,fz){
      impacts++;if(Number.isFinite(fx)&&Number.isFinite(fz)){goX=fx;goZ=fz;}
      spawn('impact',x+goX*.45,y,z+goZ*.45);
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
