// MoonForest 0.4 — Genuine 40-Particle Silky Cloth Simulation (XPBD/Verlet)
// for the warrior's 9×5 DEF-Cloth.00.00..08.04 cape bone grid.
//
// Why this replaces the legacy baked-keyframe rubber-band spring (cape-spring.js):
//   - The warrior's Run_03 clip carries heavily skewed baked cloth keyframes (+24cm/-20cm
//     sideways swing & 32cm front-back diagonal skew), so tethering bones to baked keys
//     squashed the cape crookedly to one side while running.
//   - Here Row 0 (5 shoulder pins) follows Spine2, while Rows 1..8 (40 particles) run pure
//     world-space cloth physics: gravity, surface-normal aerodynamic drag & lift, downward
//     shoulder->hem traveling S-waves, symmetric structural + shear + bending constraints,
//     full segment-capsule body/scabbard colliders, and twist-free tangent-frame bone
//     orientations.
//   - Cost: 40 particles, zero per-frame heap allocations, zero extra meshes/shaders/FBOs,
//     designed for Galaxy S23 / iPhone 14 Pro 60 FPS (<0.15ms/frame).
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {length2,length3} from './plain-length.js';
import {clothCore,openCloth} from './cloth-core.js';

export const CLOTH_ROWS=9;
export const CLOTH_COLS=5;

// Light, silky flowing cloth defaults (approved user direction:
// "가볍고 찰랑이는 천 망토 — 미풍에도 부드럽게 S자 물결이 계속 흐름").
export const CLOTH_TUNING=Object.freeze({
 gravity:8.8,          // light silky cloth gravity (m/s^2)
 damping:0.982,        // smooth silk inertia without wild overshooting
 dragNormal:1.45,      // saturating surface-normal aerodynamic pressure (billows cleanly without sideways deflection)
 dragTangent:1.05,     // strong aerodynamic wind-vane slipstream aligning cape straight behind runner/horse!
 flutterAmp:2.6,       // shoulder->hem traveling S-wave amplitude along cloth normal
 flutterFreq:1.0,      // traveling wave frequency multiplier
 windScale:1.0,        // multiplier on environment wind speed
 shearStiff:0.42,      // diagonal shear resistance (eliminates one-sided squashing/skewing!)
 bendStiff:0.18,       // 2-hop bending softness (smooth silky S-curves without origami creases)
 acrossStiff:0.78,     // horizontal width preservation (prevents cloth collapsing into a thin strip)
 collarGuide:0.14,     // gentle upper-shoulder drape guide on Row 1 only so both shoulder blades stay covered during sprints!
 liftBias:0.08,        // subtle aerodynamic billow float (never flips cape above shoulders)
 iterations:4,         // XPBD/Verlet constraint solver passes per substep
 jump:1.4,             // teleport reset threshold (m/frame)
 maxStep:1/55,         // split longer frames into 2 substeps for 30fps mobile stability
});

// Environment / weather / speed wind presets (ready for Phase 2 live 0.3 map+weather binding).
export const CAPE_WIND_PRESETS=Object.freeze({
 cave:Object.freeze({
  id:'cave',label:'마녀의 동굴 (잔잔)',
  windX:0.12,windZ:-0.22,windSpeed:0.25,gustiness:0.18,flutterBoost:0.35,
 }),
 village:Object.freeze({
  id:'village',label:'몬트하임 마을 (미풍)',
  windX:0.35,windZ:-0.92,windSpeed:1.05,gustiness:0.32,flutterBoost:0.85,
 }),
 'plains-clear':Object.freeze({
  id:'plains-clear',label:'대평원 · 맑음',
  windX:0.28,windZ:-0.96,windSpeed:1.65,gustiness:0.42,flutterBoost:1.05,
 }),
 'plains-rain':Object.freeze({
  id:'plains-rain',label:'대평원 · 비/강풍',
  windX:0.62,windZ:-0.78,windSpeed:3.45,gustiness:0.65,flutterBoost:1.45,
 }),
 gallop:Object.freeze({
  id:'gallop',label:'기승 · 전력질주 후류',
  windX:0.15,windZ:-0.99,windSpeed:4.90,gustiness:0.48,flutterBoost:1.65,
 }),
});

// Neutral symmetrical trapezoid rest grid in world metres (measured from warrior-v3 bind pose,
// symmetrized left <-> right so straight running stays 100% centered with zero sideways bias).
const DEFAULT_DOWN_LEN=Float32Array.from([
 0.1066,0.1088,0.1105,0.1077,0.1095,0.1104,0.1095,0.1195,
]);
const DEFAULT_ACROSS_LEN=Float32Array.from([
 0.0847,0.0955,0.0956,0.1098,0.1205,0.1320,0.1444,0.1566,0.1563,
]);

// Capsule collider stride: [ax, ay, az, bx, by, bz, radius] = 7 floats per capsule.
export const CAPSULE_STRIDE=7;

// Body anti-tunneling plane (follows live tilted Hips -> Spine2 centerline so running/dodging
// forward lean NEVER shoves upper cape rows backward into a shelf, while strictly blocking chest/torso/leg tunneling!).
// Layout: [hipsX, hipsY, hipsZ, fwdX, fwdY, fwdZ, rightX, rightY, rightZ, hipsY, neckY, torsoHalfW, legHalfW, torsoBackZ, legBackZ, topX, topY, topZ]
export const GUARD_STRIDE=18;

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Pure headless cloth solver (no Babylon Scene required — fast & directly unit-testable in Node).
export function createClothSim({
 rows=CLOTH_ROWS,
 cols=CLOTH_COLS,
 tuning=CLOTH_TUNING,
 downLengths=null,
 acrossLengths=null,
}={}){
 const count=rows*cols;
 // The numbers lie in the small module that also takes the step (cloth-core.js), or in arrays of their own where there is none; advance() below is what both do.
 const core=openCloth(rows,cols),room=(name,length)=>core?core[name]:new Float32Array(length);
 const pos=room('pos',count*3);
 const prev=room('prev',count*3);
 const vel=room('vel',count*3);
 const pin=room('pin',cols*3);
 const prevPin=room('prevPin',cols*3);
 const endPin=new Float32Array(cols*3);
 const normals=room('normals',count*3);
 const collarTarget=new Float32Array(cols*3);

 // Precomputed symmetrical rest lengths per edge (normalized to world scale 1.0; scaled dynamically by actorScale).
 const segDown=room('segDown',(rows-1)*cols);
 const cumDown=room('cumDown',rows*cols); // exact cumulative shoulder->row rest arc length for inextensible LRA tether!
 const segAcross=room('segAcross',rows*(cols-1));
 const segShearA=room('segShearA',(rows-1)*(cols-1)); // (r-1,c) <-> (r,c+1)
 const segShearB=room('segShearB',(rows-1)*(cols-1)); // (r-1,c+1) <-> (r,c)
 const segBendDown=room('segBendDown',Math.max(0,rows-2)*cols);
 const segBendAcross=room('segBendAcross',rows*Math.max(0,cols-2));

 function setRestLengths(downArr,acrossArr){
  for(let r=0;r<rows-1;r++){
   const rFrac=r/Math.max(1,rows-2);
   for(let c=0;c<cols;c++){
    const idx=r*cols+c;
    const defIdx=Math.min(DEFAULT_DOWN_LEN.length-1,Math.round(rFrac*(DEFAULT_DOWN_LEN.length-1)));
    segDown[idx]=downArr?downArr[idx]:(DEFAULT_DOWN_LEN[defIdx]*(8/(rows-1)));
   }
  }
  for(let c=0;c<cols;c++){
   cumDown[c]=0;
   for(let r=1;r<rows;r++){
    cumDown[r*cols+c]=cumDown[(r-1)*cols+c]+segDown[(r-1)*cols+c];
   }
  }
  for(let r=0;r<rows;r++){
   const rFrac=r/Math.max(1,rows-1);
   for(let c=0;c<cols-1;c++){
    const idx=r*(cols-1)+c;
    const defIdx=Math.min(DEFAULT_ACROSS_LEN.length-1,Math.round(rFrac*(DEFAULT_ACROSS_LEN.length-1)));
    segAcross[idx]=acrossArr?acrossArr[idx]:(DEFAULT_ACROSS_LEN[defIdx]*(4/(cols-1)));
   }
  }
  // Exact diagonal shear lengths of each symmetric trapezoid quad:
  // For an isosceles trapezoid with top edge a, bottom edge b, height h:
  //   diag = sqrt(h^2 + ((a+b)/2)^2)
  for(let r=0;r<rows-1;r++){
   for(let c=0;c<cols-1;c++){
    const h=0.5*(segDown[r*cols+c]+segDown[r*cols+c+1]);
    const wTop=segAcross[r*(cols-1)+c];
    const wBot=segAcross[(r+1)*(cols-1)+c];
    const diag=length2(h,0.5*(wTop+wBot));
    const idx=r*(cols-1)+c;
    segShearA[idx]=diag;
    segShearB[idx]=diag;
   }
  }
  for(let r=0;r<rows-2;r++){
   for(let c=0;c<cols;c++){
    segBendDown[r*cols+c]=segDown[r*cols+c]+segDown[(r+1)*cols+c];
   }
  }
  for(let r=0;r<rows;r++){
   for(let c=0;c<cols-2;c++){
    segBendAcross[r*(cols-2)+c]=segAcross[r*(cols-1)+c]+segAcross[r*(cols-1)+c+1];
   }
  }
 }
 setRestLengths(downLengths,acrossLengths);

 // Per-row inverse mass (Row 0 = 0 pinned, gradually lighter toward hem for responsive silky wave propagation).
 const invMass=room('invMass',rows);
 invMass[0]=0;
 for(let r=1;r<rows;r++){
  const t=r/(rows-1);
  invMass[r]=0.72+0.55*t;
 }

 const cfg={...CLOTH_TUNING,...tuning};
 const env={windX:0.55,windZ:-0.84,windSpeed:1.85,gustiness:0.42,flutterBoost:1.05};
 let started=false;
 let clock=0;
 let airy=1; // how much the air moves this cloth: 1 dry .. 2/3 soaked (wet cloth is heavier; look/wet-figures.js swingOf)
 let phase1=0;
 let phase2=0;
 let lastScale=1;
 let smoothShVy=0;

 // Clean symmetrical hanging drape from the current Row 0 pins along backDir (-Z of Spine2) & down (-Y).
 function reset(backX=0,backY=0,backZ=-1,scale=1){
  lastScale=scale>0.1?scale:1;
  const bLen=length3(backX,backY,backZ)||1;
  const bx=backX/bLen,by=backY/bLen,bz=backZ/bLen;
  // Compute pin center & horizontal axis from Row 0
  const l0x=pin[0],l0y=pin[1],l0z=pin[2];
  const r0x=pin[(cols-1)*3],r0y=pin[(cols-1)*3+1],r0z=pin[(cols-1)*3+2];
  let ax=r0x-l0x,ay=r0y-l0y,az=r0z-l0z;
  const aLen=length3(ax,ay,az)||1;
  ax/=aLen;ay/=aLen;az/=aLen;
  const cx=0.5*(l0x+r0x),cy=0.5*(l0y+r0y),cz=0.5*(l0z+r0z);

  for(let c=0;c<cols;c++){
   const o=c*3;
   pos[o]=pin[o];pos[o+1]=pin[o+1];pos[o+2]=pin[o+2];
   prev[o]=pin[o];prev[o+1]=pin[o+1];prev[o+2]=pin[o+2];
   prevPin[o]=pin[o];prevPin[o+1]=pin[o+1];prevPin[o+2]=pin[o+2];
  }
  let dropY=0;
  const midCol=cols>>1;
  for(let r=1;r<rows;r++){
   const rowD=segDown[(r-1)*cols+midCol]*lastScale;
   dropY+=rowD;
   // Total width of row r
   let halfW=0;
   for(let c=0;c<cols-1;c++)halfW+=segAcross[r*(cols-1)+c]*lastScale;
   halfW*=0.5;
   const backOff=(0.045+0.095*(r/(rows-1)))*lastScale;
   const rf=r/(rows-1);
   // Crisp radial gather pleats strongest near shoulders (rf=0..0.4), opening smoothly into broad hem!
   const pleatAmp=(cols>=9?0.014*(1-0.55*rf):0)*lastScale;
   for(let c=0;c<cols;c++){
    const frac=(c/(cols-1))*2-1; // -1 .. +1 symmetric
    const arch=(1-frac*frac)*(cols>=9?0.062:0.032)*lastScale; // generous wrap-around U-drape
    const pleat=pleatAmp*Math.cos(frac*Math.PI*4); // radial gathered pleats flowing from shoulders -> hem
    const i=(r*cols+c)*3;
    const x=cx+ax*(frac*halfW)+bx*(backOff+arch+pleat);
    const y=cy-dropY+ay*(frac*halfW)+by*(backOff+arch+pleat);
    const z=cz+az*(frac*halfW)+bz*(backOff+arch+pleat);
    pos[i]=x;pos[i+1]=y;pos[i+2]=z;
    prev[i]=x;prev[i+1]=y;prev[i+2]=z;
   }
  }
  vel.fill(0);
  smoothShVy=0;if(core)core.state[3]=0;
  started=true;
 }

 // What one pull between two particles goes by: their two weights, the least and the most length, how stiff. It is asked some 800 times a step, and V8 puts
 // every fractional number handed to a function on the heap: 63 KB a frame of nothing else (2026-12-28). They lie here instead; the two places are whole numbers.
 const pull=new Float64Array(5);
 function solveDistance(iA,iB){
  const wA=pull[0],wB=pull[1],minLen=pull[2],maxLen=pull[3],stiffness=pull[4];
  const wSum=wA+wB;
  if(wSum<=1e-9)return;
  const oA=iA*3,oB=iB*3;
  const dx=pos[oB]-pos[oA],dy=pos[oB+1]-pos[oA+1],dz=pos[oB+2]-pos[oA+2];
  const dd=dx*dx+dy*dy+dz*dz;
  if(dd<=1e-14)return;
  const d=Math.sqrt(dd);
  let target=d;
  if(d>maxLen)target=maxLen;
  else if(d<minLen)target=minLen;
  else return;
  const corr=((d-target)/d)*stiffness/wSum;
  if(wA>0){
   const sA=corr*wA;
   pos[oA]+=dx*sA;pos[oA+1]+=dy*sA;pos[oA+2]+=dz*sA;
  }
  if(wB>0){
   const sB=corr*wB;
   pos[oB]-=dx*sB;pos[oB+1]-=dy*sB;pos[oB+2]-=dz*sB;
  }
 }

 // Hard inextensible cloth enforcement (industry-standard LRA shoulder tether + top-down wU=0 chain clamp):
 // Mathematically prevents ANY fast sword spin, lunge, or capsule ejection from ever stretching the cape like taffy!
 function enforceTethers(scale,maxSegMul=1.03,maxLraMul=1.02,rev=false,clampHoriz=true){
  // 1. Long-Range Attachment (LRA) tether from each particle's own Row 0 shoulder pin
  for(let r=1;r<rows;r++){
   for(let c=0;c<cols;c++){
    const pO=c*3,o=(r*cols+c)*3;
    const maxD=cumDown[r*cols+c]*scale*maxLraMul;
    const dx=pos[o]-pos[pO],dy=pos[o+1]-pos[pO+1],dz=pos[o+2]-pos[pO+2];
    const dd=dx*dx+dy*dy+dz*dz;
    if(dd>maxD*maxD){
     const s=maxD/Math.sqrt(dd);
     pos[o]=pos[pO]+dx*s;
     pos[o+1]=pos[pO+1]+dy*s;
     pos[o+2]=pos[pO+2]+dz*s;
    }
   }
  }
  // 2. Hard top-down inextensible chain pass (wU=0, wD=1: strictly moves child toward parent, zero cascade stretch!)
  for(let r=1;r<rows;r++){
   for(let c=0;c<cols;c++){
    const uO=((r-1)*cols+c)*3,o=(r*cols+c)*3;
    const maxL=segDown[(r-1)*cols+c]*scale*maxSegMul;
    const dx=pos[o]-pos[uO],dy=pos[o+1]-pos[uO+1],dz=pos[o+2]-pos[uO+2];
    const dd=dx*dx+dy*dy+dz*dz;
    if(dd>maxL*maxL){
     const s=maxL/Math.sqrt(dd);
     pos[o]=pos[uO]+dx*s;
     pos[o+1]=pos[uO+1]+dy*s;
     pos[o+2]=pos[uO+2]+dz*s;
    }
   }
  }
  // 3. Emergency horizontal over-stretch cap (alternating sweep direction -> zero left/right bias!)
  if(!clampHoriz)return;
  for(let r=1;r<rows;r++){
   for(let step=0;step<cols-1;step++){
    const c=rev?(cols-2-step):step;
    const oA=(r*cols+c)*3,oB=(r*cols+c+1)*3;
    const maxW=segAcross[r*(cols-1)+c]*scale*1.12;
    const dx=pos[oB]-pos[oA],dy=pos[oB+1]-pos[oA+1],dz=pos[oB+2]-pos[oA+2];
    const dd=dx*dx+dy*dy+dz*dz;
    if(dd>maxW*maxW){
     const corr=0.5*(1-maxW/Math.sqrt(dd));
     pos[oA]+=dx*corr;pos[oA+1]+=dy*corr;pos[oA+2]+=dz*corr;
     pos[oB]-=dx*corr;pos[oB+1]-=dy*corr;pos[oB+2]-=dz*corr;
    }
   }
  }
 }

 function projectCapsules(capsules,capsuleCount,floorY,bodyGuard,scale=1){
  const hasGuard=!!bodyGuard;
  const gox=hasGuard?bodyGuard[0]:0,goy=hasGuard?bodyGuard[1]:0,goz=hasGuard?bodyGuard[2]:0;
  const gfx=hasGuard?bodyGuard[3]:0,gfy=hasGuard?bodyGuard[4]:0,gfz=hasGuard?bodyGuard[5]:1;
  const grx=hasGuard?bodyGuard[6]:1,gry=hasGuard?bodyGuard[7]:0,grz=hasGuard?bodyGuard[8]:0;
  const hipsY=hasGuard?bodyGuard[9]:0,neckY=hasGuard?bodyGuard[10]:2;
  const torsoHalfW=hasGuard?bodyGuard[11]:0.24,legHalfW=hasGuard?bodyGuard[12]:0.20;
  const torsoBackZ=hasGuard?bodyGuard[13]:-0.08,legBackZ=hasGuard?bodyGuard[14]:-0.03;
  const hasTop=hasGuard&&bodyGuard.length>=18;
  const topX=hasTop?bodyGuard[15]:gox,topY=hasTop?bodyGuard[16]:goy+0.25,topZ=hasTop?bodyGuard[17]:goz;
  const invSpanY=1/Math.max(0.06,topY-goy);
  const upright=!hasTop||(topY-goy)>0.08*scale;
  const shY=pin[(cols>>1)*3+1];
  const headTopY=neckY+0.65*scale;
  const headHalfW=Math.max(torsoHalfW,0.255*scale);
  const headRampStart=neckY-0.02*scale;
  const headRampInv=1/Math.max(0.02,0.08*scale);
  // A number of its own: `y` set to the argument itself (null or a number) was made an object for every particle.
  const hasFloor=floorY!==null,low=hasFloor?+floorY:0;

  for(let r=1;r<rows;r++){
   for(let c=0;c<cols;c++){
    const o=(r*cols+c)*3;
    let x=pos[o],y=pos[o+1],z=pos[o+2];

    // 1. One-sided tilted-spine & rear-hair anti-tunneling barrier: follows Hips -> Spine2 forward lean
    //    and extends upward past the head/bob-hair volume so jump descents, braking, or rear headwind
    //    can NEVER push cloth through chest, torso, thighs, or hair!
    if(hasGuard&&y<=(upright?headTopY:neckY+0.08)){
     const tSpine=hasTop?Math.max(0,Math.min(1,(y-goy)*invSpanY)):0;
     const ox=gox+(topX-gox)*tSpine,oy=goy+(topY-goy)*tSpine,oz=goz+(topZ-goz)*tSpine;
     const rx=x-ox,ry=y-oy,rz=z-oz;
     const lat=rx*grx+ry*gry+rz*grz;
     const fwd=rx*gfx+ry*gfy+rz*gfz;
     const inHead=upright&&y>headRampStart;
     const inTorso=y>=hipsY-0.14;
     let halfW,backLimit,curveAmt;
     if(inHead){
      const headT=Math.max(0,Math.min(1,(y-headRampStart)*headRampInv));
      halfW=torsoHalfW+(headHalfW-torsoHalfW)*headT;
      backLimit=torsoBackZ-(0.092*scale)*headT;
      curveAmt=(0.048-0.024*headT)*scale;
     }else{
      halfW=inTorso?torsoHalfW:legHalfW;
      backLimit=inTorso?torsoBackZ:legBackZ;
      curveAmt=inTorso?0.048:0.036;
     }
     const absLat=Math.abs(lat);
     if(absLat<halfW&&fwd>backLimit){
      // Smooth curved shield wall: full back clearance across spine, rear bob-hair, & hip tassets/skirt
      const edgeT=absLat/halfW;
      const curvedLimit=backLimit+edgeT*edgeT*curveAmt;
      if(fwd>curvedLimit){
       const push=curvedLimit-fwd;
       x+=gfx*push;y+=gfy*push;z+=gfz*push;
      }
     }
    }

    // 2. Full-body segment-capsule projection (head/hair, torso, pauldrons, arms, legs, scabbard, shield)
    for(let n=0;n<capsuleCount;n++){
     const b=n*CAPSULE_STRIDE;
     const ax=capsules[b],ay=capsules[b+1],az=capsules[b+2];
     const bx=capsules[b+3],by=capsules[b+4],bz=capsules[b+5];
     const rad=capsules[b+6];
     const abx=bx-ax,aby=by-ay,abz=bz-az;
     const abLenSq=abx*abx+aby*aby+abz*abz;
     let t=0;
     if(abLenSq>1e-10){
      t=((x-ax)*abx+(y-ay)*aby+(z-az)*abz)/abLenSq;
      if(t<0)t=0;else if(t>1)t=1;
     }
     const cx=ax+abx*t,cy=ay+aby*t,cz=az+abz*t;
     const dx=x-cx,dy=y-cy,dz=z-cz;
     const dSq=dx*dx+dy*dy+dz*dz;
     if(dSq<rad*rad){
      if(dSq>1e-12){
       const s=rad/Math.sqrt(dSq);
       x=cx+dx*s;y=cy+dy*s;z=cz+dz*s;
      }else if(hasGuard){
       x=cx-gfx*rad;y=cy-gfy*rad;z=cz-gfz*rad;
      }
     }
    }

    // 3. Re-enforce tilted-spine torso & head-hair rear wall after capsules so no capsule ever ejects cloth forward!
    if(hasGuard&&y>=hipsY-0.14&&y<=(upright?headTopY:neckY+0.05)){
     const tSpine=hasTop?Math.max(0,Math.min(1,(y-goy)*invSpanY)):0;
     const ox=gox+(topX-gox)*tSpine,oy=goy+(topY-goy)*tSpine,oz=goz+(topZ-goz)*tSpine;
     const rx=x-ox,ry=y-oy,rz=z-oz;
     const lat=rx*grx+ry*gry+rz*grz;
     const fwd=rx*gfx+ry*gfy+rz*gfz;
     if(upright&&y>headRampStart){
      const headT=Math.max(0,Math.min(1,(y-headRampStart)*headRampInv));
      const halfW=(torsoHalfW+(headHalfW-torsoHalfW)*headT)*0.96;
      const limit=torsoBackZ+0.04*(1-headT)-(0.080*scale)*headT;
      if(Math.abs(lat)<halfW&&fwd>limit){
       const push=limit-fwd;
       x+=gfx*push;y+=gfy*push;z+=gfz*push;
      }
     }else if(Math.abs(lat)<torsoHalfW*0.92&&fwd>torsoBackZ+0.04){
      const push=(torsoBackZ+0.04)-fwd;
      x+=gfx*push;y+=gfy*push;z+=gfz*push;
     }
    }

    // 4. Smooth anti-overhead-flip arc ceiling: lets the cape billow heroically BEHIND the hero
    //    during fast jump descents & plunges while preventing an inverted flip over her head/hair!
    if(hasGuard&&upright){
     const rearDist=-((x-topX)*gfx+(z-topZ)*gfz);
     const baseRise=(r===1?-0.008:0.012)*scale;
     const clearBack=0.26*scale;
     const arcLift=rearDist>clearBack?Math.min(0.24*scale,(rearDist-clearBack)*0.40):0;
     const maxY=shY+baseRise+arcLift;
     if(y>maxY){
      const excess=y-maxY;
      y=maxY;
      const backPush=Math.min(0.14*scale,excess*0.42);
      x-=gfx*backPush;
      z-=gfz*backPush;
     }
    }

    if(hasFloor&&y<low)y=low;
    pos[o]=x;pos[o+1]=y;pos[o+2]=z;
   }
  }
 }

 function computeNormals(){
  for(let r=0;r<rows;r++){
   const rUp=r>0?r-1:0,rDn=r<rows-1?r+1:rows-1;
   for(let c=0;c<cols;c++){
    const cL=c>0?c-1:0,cR=c<cols-1?c+1:cols-1;
    const oL=(r*cols+cL)*3,oR=(r*cols+cR)*3;
    const oU=(rUp*cols+c)*3,oD=(rDn*cols+c)*3;
    // Across (left -> right) & Down (shoulder -> hem)
    const ux=pos[oR]-pos[oL],uy=pos[oR+1]-pos[oL+1],uz=pos[oR+2]-pos[oL+2];
    const vx=pos[oD]-pos[oU],vy=pos[oD+1]-pos[oU+1],vz=pos[oD+2]-pos[oU+2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const nLen=length3(nx,ny,nz);
    const o=(r*cols+c)*3;
    if(nLen>1e-8){normals[o]=nx/nLen;normals[o+1]=ny/nLen;normals[o+2]=nz/nLen;}
    else{normals[o]=0;normals[o+1]=0;normals[o+2]=-1;}
   }
  }
 }

 function advance(h,capsules,capsuleCount,floorY,bodyGuard,virtualVelX,virtualVelY,virtualVelZ,backX,backY,backZ,scale){
  if(core){
   if(capsuleCount<=core.most&&(!bodyGuard||bodyGuard.length>=15)){
    // In the module: what changes from step to step is laid down, the rest lies there.
    const g=core.given,top=!!bodyGuard&&bodyGuard.length>=18;
    g[0]=h;g[1]=capsuleCount;g[2]=floorY!==null?1:0;g[3]=floorY!==null?+floorY:0;g[4]=bodyGuard?1:0;g[5]=top?1:0;g[6]=virtualVelX;g[7]=virtualVelY;g[8]=virtualVelZ;g[9]=backX;g[10]=backY;g[11]=backZ;g[12]=scale;
    g[13]=cfg.damping;g[14]=cfg.gravity;g[15]=cfg.dragNormal;g[16]=cfg.dragTangent;g[17]=cfg.flutterAmp;g[18]=cfg.flutterFreq;g[19]=cfg.windScale;g[20]=cfg.shearStiff;g[21]=cfg.bendStiff;g[22]=cfg.acrossStiff;g[23]=cfg.collarGuide;g[24]=cfg.liftBias;
    g[25]=Math.max(1,Math.min(6,cfg.iterations|0));g[26]=env.windX;g[27]=env.windZ;g[28]=env.windSpeed;g[29]=env.gustiness;g[30]=env.flutterBoost;
    const put=core.capsules,n=capsuleCount*CAPSULE_STRIDE;for(let i=0;i<n;i++)put[i]=capsules[i];if(bodyGuard){const own=core.guard,m=top?18:15;for(let i=0;i<m;i++)own[i]=bodyGuard[i];}
    core.advance();clothCore.steps++;return;
   }
   [clock,phase1,phase2,smoothShVy]=core.state;
  }
  clock+=h;
  const invH=1/h;
  const dampPow=Math.pow(clamp(cfg.damping,0.85,0.999),h*60);
  const midPinOff=(cols>>1)*3;

  // Pin Row 0 exactly to current substep shoulder positions
  for(let c=0;c<cols;c++){
   const o=c*3;
   pos[o]=pin[o];pos[o+1]=pin[o+1];pos[o+2]=pin[o+2];
   prev[o]=pin[o];prev[o+1]=pin[o+1];prev[o+2]=pin[o+2];
   vel[o]=0;vel[o+1]=0;vel[o+2]=0;
  }

  // Compute true perpendicular back direction directly from Row 0 shoulder span (up x across)
  // so Spine2's inherent 16-deg bind-pose twist never shoves the cape crookedly to one side!
  const shAx=pin[(cols-1)*3]-pin[0],shAz=pin[(cols-1)*3+2]-pin[2];
  let bnx=shAz,bny=0,bnz=-shAx;
  const bLen=length2(bnx,bnz);
  if(bLen>1e-5){bnx/=bLen;bnz/=bLen;}
  else{
   const fbLen=length3(backX,backY,backZ)||1;
   bnx=backX/fbLen;bny=backY/fbLen;bnz=backZ/fbLen;
  }

  // Compute ambient wind direction & base speed (per-row gust propagation added inside row loop below!)
  const wLen=length2(env.windX,env.windZ)||1;
  const wDirX=env.windX/wLen,wDirZ=env.windZ/wLen;
  const wBase=Math.max(0,env.windSpeed*cfg.windScale);

  // Measure shoulders velocity so traveling wave speed scales naturally with real running / galloping too!
  const shVx=(pin[midPinOff]-prevPin[midPinOff])*invH;
  const shVy=(pin[midPinOff+1]-prevPin[midPinOff+1])*invH;
  const shVz=(pin[midPinOff+2]-prevPin[midPinOff+2])*invH;
  const shVyK=1-Math.exp(-h*22);
  smoothShVy+=(shVy-smoothShVy)*shVyK;
  const relFlowSpeed=length2(wDirX*wBase-virtualVelX-shVx,wDirZ*wBase-virtualVelZ-shVz);

  // Advance DOWNWARD traveling wave phases monotonically (strictly Shoulder -> Hem: phase - k_r * r!).
  const fMul=cfg.flutterFreq;
  phase1+=h*(3.4+relFlowSpeed*1.35)*fMul;
  phase2+=h*(5.8+relFlowSpeed*2.15)*fMul;
  if(phase1>1e5)phase1%=Math.PI*2;
  if(phase2>1e5)phase2%=Math.PI*2;

  computeNormals();

  // Row 1 collar guide targets (just below & slightly behind Row 0 shoulder plane)
  for(let c=0;c<cols;c++){
   const o=c*3;
   const d1=segDown[c]*scale;
   collarTarget[o]=pin[o]+bnx*(d1*0.28);
   collarTarget[o+1]=pin[o+1]-d1*0.94;
   collarTarget[o+2]=pin[o+2]+bnz*(d1*0.28);
  }

  // 1. Semi-implicit Verlet integration with gravity, saturating surface-normal aerodynamics & downward silky S-waves
  const grav=cfg.gravity;
  const dragN=cfg.dragNormal*airy;
  const dragT=cfg.dragTangent*airy;
  const flutterBase=cfg.flutterAmp*airy*env.flutterBoost*(0.52+Math.min(1.8,relFlowSpeed*0.24));
  const liftK=cfg.liftBias*Math.min(1.2,relFlowSpeed*0.20);
  const shY=pin[midPinOff+1]; // center shoulder height for gentle anti-overhead-flip ceiling
  const halfCols=(cols-1)*0.5;
  const rowStepScale=8/Math.max(1,rows-1);
  // Stylized jump-descent airflow coupling (0 during grounded idle/walk/run/gallop where sustained smoothShVy>=-1.45 m/s):
  // MoonForest 0.4 jump gravity (~19.9 m/s^2) and plunges (-16 m/s) outrun silky cloth gravity (8.8 m/s^2);
  // deflecting fall updraft cleanly rearward along bnx/bnz keeps the cape streaming heroically BEHIND her back!
  const fallSpeed=Math.max(0,-smoothShVy-1.45);
  const fallBlend=clamp(fallSpeed/2.0,0,1);
  const fallExtraGrav=Math.min(14.5,fallSpeed*2.3);
  const fallBackAccel=Math.min(28.0,fallSpeed*4.2);

  for(let r=1;r<rows;r++){
   const rowFrac=r/(rows-1);
   const rNorm=r*rowStepScale;
   // Drive the wind billow across the upper-mid back (peaking r=2..5) so cloth tension & inertia
   // naturally whip the trailing hem (r=6..8) AFTER the upper body — true Shoulder -> Hem silk waves!
   const rw=Math.sin(rowFrac*Math.PI*0.82)*(0.65+0.55*rowFrac);
   // Propagate ambient wind gusts smoothly downward from shoulders to hem (~0.048s per standard row)
   const tRow=clock-rNorm*0.048;
   const gustMod=1+env.gustiness*(0.52*Math.sin(tRow*1.25)+0.30*Math.sin(tRow*2.55+0.9)+0.16*Math.cos(tRow*0.58));
   const wMag=wBase*gustMod;
   const airX=wDirX*wMag-virtualVelX;
   const airY=-virtualVelY+smoothShVy*0.52*fallBlend;
   const airZ=wDirZ*wMag-virtualVelZ;
   const rowFallBack=fallBackAccel*(0.45+0.55*rowFrac);

   for(let c=0;c<cols;c++){
    const idx=r*cols+c,o=idx*3;
    const x=pos[o],y=pos[o+1],z=pos[o+2];
    const vx=(x-prev[o])*invH*dampPow;
    const vy=(y-prev[o+1])*invH*dampPow;
    const vz=(z-prev[o+2])*invH*dampPow;

    // Relative air velocity at this cloth particle
    const rvx=airX-vx,rvy=airY-vy,rvz=airZ-vz;
    const nx=normals[o],ny=normals[o+1],nz=normals[o+2];
    const vn=rvx*nx+rvy*ny+rvz*nz;

    // Saturating surface-normal aerodynamic pressure (lively in mild breeze, graceful 40-60 deg stream at sprint/gallop!)
    const absVn=Math.abs(vn);
    const normalPush=vn*dragN*(0.36+0.64*(absVn/(2.8+absVn)));
    let ax=nx*normalPush+rvx*dragT;
    let aeroY=ny*normalPush+rvy*dragT+liftK*rw*grav*0.25;
    // Softly prevent upward aerodynamic force or jump/dodge whips from flipping the cape over her head
    // (preserves exact grounded Run_03/idle drape while engaging tighter overhead protection during falls)
    const aeroStart=fallSpeed>0?shY-0.18*scale:shY-0.14*scale;
    const aeroEnd=fallSpeed>0?shY-0.01*scale:shY+0.02*scale;
    if(aeroY>0&&y>aeroStart){
     const cap=clamp((aeroEnd-y)/Math.max(0.02,aeroEnd-aeroStart),0,1);
     aeroY*=cap;
    }
    let vyCapped=vy;
    if(fallSpeed>0&&y>shY-0.12*scale&&vyCapped>shVy+0.9){
     const upBlend=clamp((y-(shY-0.12*scale))/(0.16*scale),0,1);
     const targetVy=shVy+0.9;
     vyCapped=vyCapped+(targetVy-vyCapped)*(0.55*upBlend);
    }else if(y>shY+0.05*scale&&vyCapped>shVy+2.2){
     vyCapped=shVy+2.2+(vyCapped-(shVy+2.2))*0.25;
    }
    let ay=-(grav+fallExtraGrav)+aeroY;
    let az=nz*normalPush+rvz*dragT;
    if(rowFallBack>0){
     ax+=bnx*rowFallBack;
     az+=bnz*rowFallBack;
    }

    // Silky downward traveling S-wave (NEGATIVE -rNorm phase = wave flows strictly Shoulder -> Hem!)
    const colOff=(c-halfCols)*(2/Math.max(1,halfCols)); // -2 .. +2 normalized across any col count!
    const w1=Math.sin(phase1-rNorm*0.52+Math.abs(colOff)*0.34);
    const w2=Math.sin(phase2-rNorm*0.92+colOff*0.48);
    const waveForce=(w1*0.80+w2*0.20)*flutterBase*rw;
    ax+=nx*waveForce;
    ay+=ny*waveForce*0.26;
    az+=nz*waveForce;

    // Subtle upper-back drape pull ONLY on Row 1 so cape flows smoothly over shoulder armor
    if(r===1&&cfg.collarGuide>0){
     const cg=cfg.collarGuide*36;
     ax+=(collarTarget[c*3]-x)*cg;
     ay+=(collarTarget[c*3+1]-y)*cg;
     az+=(collarTarget[c*3+2]-z)*cg;
    }

    // Clamp extreme accelerations so sudden dodge/teleport impulses never explode cloth
    const aSq=ax*ax+ay*ay+az*az;
    if(aSq>180*180){const s=180/Math.sqrt(aSq);ax*=s;ay*=s;az*=s;}

    prev[o]=x;prev[o+1]=y;prev[o+2]=z;
    const nxPos=x+(vx+ax*h)*h;
    const nyPos=y+(vyCapped+ay*h)*h;
    const nzPos=z+(vz+az*h)*h;
    pos[o]=nxPos;pos[o+1]=nyPos;pos[o+2]=nzPos;
   }
  }

  // 2. Multi-constraint XPBD/Verlet distance projection (Structural + Shear + Bending)
  const iters=Math.max(1,Math.min(6,cfg.iterations|0));
  const acrossK=clamp(cfg.acrossStiff,0.1,1);
  const shearK=clamp(cfg.shearStiff,0,0.9);
  const bendK=clamp(cfg.bendStiff,0,0.6);

  for(let iter=0;iter<iters;iter++){
   // 2a. Structural vertical (top-down, stiff: zero cheese-stretching)
   for(let r=1;r<rows;r++){
    const wU=invMass[r-1],wD=invMass[r];
    for(let c=0;c<cols;c++){
     const L=segDown[(r-1)*cols+c]*scale;
     pull[0]=wU;pull[1]=wD;pull[2]=L*0.95;pull[3]=L*1.015;pull[4]=0.95;solveDistance((r-1)*cols+c,r*cols+c);
    }
   }
   // 2b. Structural horizontal (alternating sweep direction for perfect left-right symmetry!)
   const rev=(iter&1)===1;
   for(let r=1;r<rows;r++){
    const w=invMass[r];
    for(let step=0;step<cols-1;step++){
     const c=rev?(cols-2-step):step;
     const W=segAcross[r*(cols-1)+c]*scale;
     pull[0]=w;pull[1]=w;pull[2]=W*0.91;pull[3]=W*1.03;pull[4]=acrossK;solveDistance(r*cols+c,r*cols+c+1);
    }
   }
   // 2c. Diagonal shear (alternating A/B order every pass -> mathematically symmetric, zero skew!)
   if(shearK>1e-4){
    for(let r=1;r<rows;r++){
     const wU=invMass[r-1],wD=invMass[r];
     for(let step=0;step<cols-1;step++){
      const c=rev?(cols-2-step):step;
      const dA=segShearA[(r-1)*(cols-1)+c]*scale;
      const dB=segShearB[(r-1)*(cols-1)+c]*scale;
      if(rev){
       pull[0]=wU;pull[1]=wD;pull[2]=dB*0.90;pull[3]=dB*1.05;pull[4]=shearK;solveDistance((r-1)*cols+c+1,r*cols+c);
       pull[0]=wU;pull[1]=wD;pull[2]=dA*0.90;pull[3]=dA*1.05;pull[4]=shearK;solveDistance((r-1)*cols+c,r*cols+c+1);
      }else{
       pull[0]=wU;pull[1]=wD;pull[2]=dA*0.90;pull[3]=dA*1.05;pull[4]=shearK;solveDistance((r-1)*cols+c,r*cols+c+1);
       pull[0]=wU;pull[1]=wD;pull[2]=dB*0.90;pull[3]=dB*1.05;pull[4]=shearK;solveDistance((r-1)*cols+c+1,r*cols+c);
      }
     }
    }
   }
   // 2d. 2-hop bending (soft silky curves, resists sharp creases)
   if(bendK>1e-4){
    for(let r=2;r<rows;r++){
     const wU=invMass[r-2],wD=invMass[r];
     for(let c=0;c<cols;c++){
      const B=segBendDown[(r-2)*cols+c]*scale;
      pull[0]=wU;pull[1]=wD;pull[2]=B*0.82;pull[3]=B*1.02;pull[4]=bendK;solveDistance((r-2)*cols+c,r*cols+c);
     }
    }
    for(let r=1;r<rows;r++){
     const w=invMass[r];
     const rf=r/(rows-1);
     // Keep rich gathered pleats near upper shoulders (0.72), then open gracefully toward a broad
     // flared adventurer hem (0.91) so gravity NEVER collapses the wide cloak into a skinny curtain!
     const minBendMul=cols>=9?(0.72+0.19*rf):0.78;
     const rowBendK=cols>=9?(bendK*(0.75+0.65*rf)):(bendK*0.8);
     for(let c=0;c<cols-2;c++){
      const B=segBendAcross[r*(cols-2)+c]*scale;
      pull[0]=w;pull[1]=w;pull[2]=B*minBendMul;pull[3]=B*1.03;pull[4]=rowBendK;solveDistance(r*cols+c,r*cols+c+2);
     }
    }
   }
   // 2e. Body + head/hair + scabbard capsules, anti-tunneling wall & floor inside solver so cloth wraps cleanly around limbs
   if(capsuleCount>0||floorY!==null||bodyGuard)projectCapsules(capsules,capsuleCount,floorY,bodyGuard,scale);
  }

  // Final inextensible tether + body collider convergence passes (zero rubber-band stretch AND zero armor/hair poke!)
  for(let k=0;k<3;k++){
   enforceTethers(scale,1.025,1.02,(k&1)===1,true);
   if(capsuleCount>0||floorY!==null||bodyGuard)projectCapsules(capsules,capsuleCount,floorY,bodyGuard,scale);
  }
  enforceTethers(scale,1.035,1.025,false,false);

  // Recompute smooth vertex normals on final projected mesh positions
  computeNormals();

  // Reconcile Verlet prev positions against extreme correction impulses (prevents slingshot rebound on fast sword spins!)
  const maxRelSpeed=7.2;
  const maxRelStep=maxRelSpeed*h;
  const maxRelStepSq=maxRelStep*maxRelStep;
  const shStepX=shVx*h,shStepY=shVy*h,shStepZ=shVz*h;
  for(let i=cols;i<count;i++){
   const o=i*3;
   const rx=(pos[o]-prev[o])-shStepX;
   const ry=(pos[o+1]-prev[o+1])-shStepY;
   const rz=(pos[o+2]-prev[o+2])-shStepZ;
   const rSq=rx*rx+ry*ry+rz*rz;
   if(rSq>maxRelStepSq){
    const s=maxRelStep/Math.sqrt(rSq);
    prev[o]=pos[o]-(shStepX+rx*s);
    prev[o+1]=pos[o+1]-(shStepY+ry*s);
    prev[o+2]=pos[o+2]-(shStepZ+rz*s);
   }
   vel[o]=(pos[o]-prev[o])*invH;
   vel[o+1]=(pos[o+1]-prev[o+1])*invH;
   vel[o+2]=(pos[o+2]-prev[o+2])*invH;
  }
  if(core)core.state.set([clock,phase1,phase2,smoothShVy]);
 }

 return {
  rows,cols,count,pos,prev,vel,pin,normals,
  get started(){return started;},
  get clock(){return core?core.state[0]:clock;},
  get tuning(){return {...cfg};},
  get environment(){return {...env};},
  setTuning(partial){
   if(!partial)return;
   for(const [k,v] of Object.entries(partial))if(k in cfg&&Number.isFinite(v))cfg[k]=v;
  },
  setEnvironment(partial){
   if(!partial)return;
   for(const [k,v] of Object.entries(partial))if(k in env&&Number.isFinite(v))env[k]=v;
  },
  setRestLengths,
  reset,
  step(dt,{
   capsules=null,capsuleCount=0,floorY=null,bodyGuard=null,
   virtualVelX=0,virtualVelY=0,virtualVelZ=0,
   backX=0,backY=0,backZ=-1,scale=1,air=1,
  }={}){
   airy=air;
   const s=scale>0.1?scale:1;
   lastScale=s;
   const midPinOff=(cols>>1)*3;
   if(!started){reset(backX,backY,backZ,s);return;}
   // Check Row 0 center jump (teleport/map switch)
   const jx=pin[midPinOff]-prevPin[midPinOff],jy=pin[midPinOff+1]-prevPin[midPinOff+1],jz=pin[midPinOff+2]-prevPin[midPinOff+2];
   if(length3(jx,jy,jz)>cfg.jump){reset(backX,backY,backZ,s);return;}
   if(!(dt>0)){
    prevPin.set(pin);
    return;
   }
   const frame=Math.min(dt,1/18);
   const steps=frame>cfg.maxStep?2:1;
   const h=frame/steps;
   if(steps===1){
    advance(h,capsules,capsuleCount,floorY,bodyGuard,virtualVelX,virtualVelY,virtualVelZ,backX,backY,backZ,s);
    prevPin.set(pin);
   }else{
    endPin.set(pin);
    for(let i=0;i<cols*3;i++)pin[i]=prevPin[i]+(endPin[i]-prevPin[i])*0.5;
    advance(h,capsules,capsuleCount,floorY,bodyGuard,virtualVelX,virtualVelY,virtualVelZ,backX,backY,backZ,s);
    prevPin.set(pin);
    pin.set(endPin);
    advance(h,capsules,capsuleCount,floorY,bodyGuard,virtualVelX,virtualVelY,virtualVelZ,backX,backY,backZ,s);
    prevPin.set(pin);
   }
  },
 };
}

// Engine binding for warrior-v3 (DEF-Cloth.00.00..08.04 under mixamorig:Spine2).
const SPINE='mixamorig:Spine2';
// Segment-capsule body colliders: [boneA, boneB, radius (world m at actor height ~1.6m), biasBack (m)]
const BODY_CAPSULES=Object.freeze([
 ['mixamorig:Spine1','mixamorig:Spine2',0.145],
 ['mixamorig:Hips','mixamorig:Spine',0.160],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',0.102],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',0.102],
 ['mixamorig:LeftLeg','mixamorig:LeftFoot',0.082],
 ['mixamorig:RightLeg','mixamorig:RightFoot',0.082],
]);

// Build an orthonormal right-handed frame quaternion from (across, down) tangent vectors
// using Babylon's native RotationQuaternionFromAxisToRef (zero allocations, exact handedness).
const vTanX=new Vector3(),vTanY=new Vector3(),vTanZ=new Vector3();
function frameQuatFromTangentsToRef(ax,ay,az,dx,dy,dz,out){
 const dLen=length3(dx,dy,dz);
 if(dLen<1e-7){out.set(0,0,0,1);return false;}
 const yx=dx/dLen,yy=dy/dLen,yz=dz/dLen;
 let zx=ay*yz-az*yy,zy=az*yx-ax*yz,zz=ax*yy-ay*yx;
 const zLen=length3(zx,zy,zz);
 if(zLen<1e-7){out.set(0,0,0,1);return false;}
 zx/=zLen;zy/=zLen;zz/=zLen;
 const xx=yy*zz-yz*zy,xy=yz*zx-yx*zz,xz=yx*zy-yy*zx;
 vTanX.set(xx,xy,xz);
 vTanY.set(yx,yy,yz);
 vTanZ.set(zx,zy,zz);
 Quaternion.RotationQuaternionFromAxisToRef(vTanX,vTanY,vTanZ,out);
 out.normalize();
 return true;
}

export function createCapeClothController({
 root,
 tuning=CLOTH_TUNING,
 environment=CAPE_WIND_PRESETS['plains-clear'],
 scabbardAnchor=null,
}={}){
 const nodes=new Map();
 for(const node of root?.getDescendants?.(false)??[]){
  if(node.getClassName?.()==='TransformNode'&&!nodes.has(node.name))nodes.set(node.name,node);
 }
 const spine=nodes.get(SPINE);
 const grid=[];
 for(let r=0;r<CLOTH_ROWS;r++){
  for(let c=0;c<CLOTH_COLS;c++){
   const node=nodes.get(`DEF-Cloth.0${r}.0${c}`);
   if(node&&node.parent===spine)grid.push(node);
  }
 }
 if(!spine||grid.length!==CLOTH_ROWS*CLOTH_COLS)return null;

 const count=CLOTH_ROWS*CLOTH_COLS;
 const bindPos=new Float32Array(count*3);
 const bindOffsetQuat=grid.map(()=>new Quaternion(0,0,0,1));
 const qFrame=new Quaternion();
 const qBind=new Quaternion();
 const qOut=new Quaternion();

 // Snapshot bind-pose local positions & symmetrized rest edge lengths (in Spine2 local units * spineScale).
 const initWorld=spine.computeWorldMatrix(true);
 const initScale=length3(initWorld.m[0],initWorld.m[1],initWorld.m[2])||1.8146;
 for(let i=0;i<count;i++){
  const p=grid[i].position;
  bindPos[i*3]=p.x;bindPos[i*3+1]=p.y;bindPos[i*3+2]=p.z;
 }

 // Compute left-right symmetrized rest edge lengths directly from the actual model bind pose!
 const rawDown=new Float32Array((CLOTH_ROWS-1)*CLOTH_COLS);
 const rawAcross=new Float32Array(CLOTH_ROWS*(CLOTH_COLS-1));
 for(let r=0;r<CLOTH_ROWS-1;r++){
  for(let c=0;c<CLOTH_COLS;c++){
   const o0=(r*CLOTH_COLS+c)*3,o1=((r+1)*CLOTH_COLS+c)*3;
   rawDown[r*CLOTH_COLS+c]=length3(bindPos[o1]-bindPos[o0],bindPos[o1+1]-bindPos[o0+1],bindPos[o1+2]-bindPos[o0+2])*initScale;
  }
 }
 for(let r=0;r<CLOTH_ROWS;r++){
  for(let c=0;c<CLOTH_COLS-1;c++){
   const o0=(r*CLOTH_COLS+c)*3,o1=(r*CLOTH_COLS+c+1)*3;
   rawAcross[r*(CLOTH_COLS-1)+c]=length3(bindPos[o1]-bindPos[o0],bindPos[o1+1]-bindPos[o0+1],bindPos[o1+2]-bindPos[o0+2])*initScale;
  }
 }
 const symDown=new Float32Array(rawDown.length);
 const symAcross=new Float32Array(rawAcross.length);
 for(let r=0;r<CLOTH_ROWS-1;r++){
  for(let c=0;c<CLOTH_COLS;c++){
   symDown[r*CLOTH_COLS+c]=0.5*(rawDown[r*CLOTH_COLS+c]+rawDown[r*CLOTH_COLS+(CLOTH_COLS-1-c)]);
  }
 }
 for(let r=0;r<CLOTH_ROWS;r++){
  for(let c=0;c<CLOTH_COLS-1;c++){
   symAcross[r*(CLOTH_COLS-1)+c]=0.5*(rawAcross[r*(CLOTH_COLS-1)+c]+rawAcross[r*(CLOTH_COLS-1)+(CLOTH_COLS-2-c)]);
  }
 }

 // Precompute exact bind-frame offset quaternions so bone rotation = qFrameLive * bindOffsetQuat
 // reproduces the bind pose with 0.000 deg error and zero mesh twist under 3D billow/turn!
 for(let r=1;r<CLOTH_ROWS;r++){
  for(let c=0;c<CLOTH_COLS;c++){
   const i=r*CLOTH_COLS+c;
   const o=i*3,oUp=((r-1)*CLOTH_COLS+c)*3;
   const cL=c>0?c-1:0,cR=c<CLOTH_COLS-1?c+1:CLOTH_COLS-1;
   const oL=(r*CLOTH_COLS+cL)*3,oR=(r*CLOTH_COLS+cR)*3;
   const ok=frameQuatFromTangentsToRef(
    bindPos[oR]-bindPos[oL],bindPos[oR+1]-bindPos[oL+1],bindPos[oR+2]-bindPos[oL+2],
    bindPos[o]-bindPos[oUp],bindPos[o+1]-bindPos[oUp+1],bindPos[o+2]-bindPos[oUp+2],
    qFrame
   );
   const rq=grid[i].rotationQuaternion;
   if(ok&&rq){
    qFrame.conjugateInPlace();
    qBind.copyFrom(rq);
    qFrame.multiplyToRef(qBind,bindOffsetQuat[i]);
    bindOffsetQuat[i].normalize();
   }else if(rq){
    bindOffsetQuat[i].copyFrom(rq);
   }
  }
 }

 const sim=createClothSim({
  rows:CLOTH_ROWS,cols:CLOTH_COLS,tuning,
  downLengths:symDown,acrossLengths:symAcross,
 });
 if(environment)sim.setEnvironment(environment);

 const bodyCaps=BODY_CAPSULES.map(([a,b,rad])=>({a:nodes.get(a),b:nodes.get(b),rad})).filter(x=>x.a&&x.b);
 // Reserve +2 extra slots: left-hip scabbard capsule + optional back-shield capsule
 const capsules=new Float32Array((bodyCaps.length+2)*CAPSULE_STRIDE);

 // Own Vector3/Quaternion instances so we never mutate shared animation keyframe objects in place.
 const ownPos=grid.map(()=>new Vector3());
 const ownRot=grid.map(()=>new Quaternion());
 const local=new Float32Array(count*3);
 const inverse=new Matrix();
 const stepOpts={capsules,capsuleCount:0,floorY:null,virtualVelX:0,virtualVelY:0,virtualVelZ:0,backX:0,backY:0,backZ:-1,scale:1};

 let enabled=true;
 let backShieldActive=false;
 let scabbardNode=scabbardAnchor;

 function readRow0Pins(m){
  for(let c=0;c<CLOTH_COLS;c++){
   // Pin Row 0 directly to Spine2's clean bind-pose shoulder anchor (never affected by crooked clip keys!)
   const o=c*3;
   const x=bindPos[o],y=bindPos[o+1],z=bindPos[o+2];
   sim.pin[o]=x*m[0]+y*m[4]+z*m[8]+m[12];
   sim.pin[o+1]=x*m[1]+y*m[5]+z*m[9]+m[13];
   sim.pin[o+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
  }
 }

 function step(dt,{floorY=null,virtualVel=null}={}){
  if(!enabled||!spine.isEnabled?.()||root.isDisposed?.())return false;
  const world=spine.computeWorldMatrix(true),m=world.m;
  const curScale=length3(m[0],m[1],m[2])||initScale;
  const relScale=curScale/initScale;

  // Spine2 -X points backward behind the warrior's shoulder blades
  const backX=-m[0],backY=-m[1],backZ=-m[2];
  readRow0Pins(m);

  // Build live world-space segment capsules for body + scabbard + optional back-shield
  let nCap=0;
  for(let n=0;n<bodyCaps.length;n++){
   const item=bodyCaps[n];
   const mA=item.a.computeWorldMatrix(true).m;
   const mB=item.b.computeWorldMatrix(true).m;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=mA[12];capsules[o+1]=mA[13];capsules[o+2]=mA[14];
   capsules[o+3]=mB[12];capsules[o+4]=mB[13];capsules[o+5]=mB[14];
   capsules[o+6]=item.rad*relScale;
   nCap++;
  }
  if(scabbardNode&&!scabbardNode.isDisposed?.()&&scabbardNode.isEnabled?.()){
   const sm=scabbardNode.computeWorldMatrix(true).m;
   // Scabbard runs from anchor (0,0,0) down along local -Y by ~0.46 local units (~0.83m world)
   const tipLen=0.45;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=sm[12];capsules[o+1]=sm[13];capsules[o+2]=sm[14];
   capsules[o+3]=sm[12]-sm[4]*tipLen;capsules[o+4]=sm[13]-sm[5]*tipLen;capsules[o+5]=sm[14]-sm[6]*tipLen;
   capsules[o+6]=0.048*relScale;
   nCap++;
  }
  if(backShieldActive){
   // Compact torso pad when shield is worn on back (keeps cape neatly tucked behind backplate)
   const bLen=length3(backX,backY,backZ)||1;
   const bx=backX/bLen,by=backY/bLen,bz=backZ/bLen;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=m[12]+bx*0.01;capsules[o+1]=m[13]+0.03;capsules[o+2]=m[14]+bz*0.01;
   capsules[o+3]=m[12]+bx*0.02;capsules[o+4]=m[13]-0.10;capsules[o+5]=m[14]+bz*0.02;
   capsules[o+6]=0.125*relScale;
   nCap++;
  }

  stepOpts.capsuleCount=nCap;
  stepOpts.floorY=Number.isFinite(floorY)?floorY+0.04:null;
  stepOpts.virtualVelX=virtualVel?.x??0;
  stepOpts.virtualVelY=virtualVel?.y??0;
  stepOpts.virtualVelZ=virtualVel?.z??0;
  stepOpts.backX=backX;stepOpts.backY=backY;stepOpts.backZ=backZ;
  stepOpts.scale=relScale;

  if(dt>0)sim.step(dt,stepOpts);
  else if(!sim.started)sim.reset(backX,backY,backZ,relScale);

  // Transform simulated world positions back into Spine2 local space
  world.invertToRef(inverse);
  const w=inverse.m;
  for(let i=0;i<count;i++){
   const o=i*3;
   const x=sim.pos[o],y=sim.pos[o+1],z=sim.pos[o+2];
   local[o]=x*w[0]+y*w[4]+z*w[8]+w[12];
   local[o+1]=x*w[1]+y*w[5]+z*w[9]+w[13];
   local[o+2]=x*w[2]+y*w[6]+z*w[10]+w[14];
  }

  // Write positions & twist-free orthonormal tangent-frame rotations onto Rows 1..8
  for(let r=1;r<CLOTH_ROWS;r++){
   for(let c=0;c<CLOTH_COLS;c++){
    const i=r*CLOTH_COLS+c,o=i*3;
    const node=grid[i];
    const p=ownPos[i];
    p.set(local[o],local[o+1],local[o+2]);
    node.position=p;
    if(!node.rotationQuaternion)continue;
    const oUp=((r-1)*CLOTH_COLS+c)*3;
    const cL=c>0?c-1:0,cR=c<CLOTH_COLS-1?c+1:CLOTH_COLS-1;
    const oL=(r*CLOTH_COLS+cL)*3,oR=(r*CLOTH_COLS+cR)*3;
    if(frameQuatFromTangentsToRef(
     local[oR]-local[oL],local[oR+1]-local[oL+1],local[oR+2]-local[oL+2],
     local[o]-local[oUp],local[o+1]-local[oUp+1],local[o+2]-local[oUp+2],
     qFrame
    )){
     qFrame.multiplyToRef(bindOffsetQuat[i],qOut);
     const rq=ownRot[i];
     rq.copyFrom(qOut);
     node.rotationQuaternion=rq;
    }
   }
  }
  return true;
 }

 function reset(){
  const m=spine.computeWorldMatrix(true).m;
  const curScale=length3(m[0],m[1],m[2])||initScale;
  readRow0Pins(m);
  sim.reset(-m[0],-m[1],-m[2],curScale/initScale);
 }

 return {
  sim,
  get enabled(){return enabled;},
  setEnabled(v){enabled=!!v;if(enabled)reset();},
  get tuning(){return sim.tuning;},
  setTuning(partial){sim.setTuning(partial);},
  get environment(){return sim.environment;},
  setEnvironment(partial){sim.setEnvironment(partial);},
  setBackShieldActive(v){backShieldActive=!!v;},
  setScabbardAnchor(node){scabbardNode=node??null;},
  reset,
  step,
  dispose(){grid.length=0;bodyCaps.length=0;nodes.clear();scabbardNode=null;},
 };
}
