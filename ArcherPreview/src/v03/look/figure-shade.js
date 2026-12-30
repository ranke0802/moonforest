// The shade on whoever stands in it (0.4, 2026-12-30). A white horse under an oak was as white as in the open meadow while the grass at its hooves lay in the dark: figures bring their light with their paint.
// So the very bodies that lay the shade on the land (sky-shade.js) are asked here, along lines from the figure's middle and head towards the sun, ten times a second for each figure that is drawn; what comes of it goes over into his paint within a
// third of a second (character-air.js: the same four numbers as the hour and the weather, so no program gets anything new and no picture is read back). ?figshade=0: as before.
// Lifetime: one visit of a map, like every part of the look. How much sun somebody has lies with himself (wet-figures.js Figure.sun) and is 1 for everybody when the part goes.
import {figureAt,figures,meet,shownOf} from './wet-figures.js';
import {setFigureSun} from '../../character-air.js';

const FOLLOW=.14,ASK=.1,HIGH=[.45,.86],LEAP=1.6,THIN=.6;   // seconds to go over; seconds between two questions; where on him; metres in one picture that are a cut, not a step; what is slimmer than this gives no shade worth a whole figure's (a post, a trunk: its crown does)
export const figureShadeWanted=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('figshade')!=='0';}catch{return true;}};

// Does the line from o (seen from the body's middle) towards the sun meet it: the shader's own ray() (sky-shade.js), for the middle of the sun.
function met(b,ox,oy,oz,dx,dy,dz){
 const c=Math.cos(b.last),s=Math.sin(b.last),x=c*ox-s*oz,z=s*ox+c*oz,ex=c*dx-s*dz,ez=s*dx+c*dz;
 if(b.type<1.5){const qx=x/b.rx,qy=oy/b.ry,qz=z/b.rz,fx=ex/b.rx,fy=dy/b.ry,fz=ez/b.rz,ff=fx*fx+fy*fy+fz*fz,t=-(qx*fx+qy*fy+qz*fz)/ff;return t>0&&qx*qx+qy*qy+qz*qz-t*t*ff<1;}
 if(b.airy)return roof(b,x,oy,z,ex,dy,ez);
 let near=-Infinity,far=Infinity;
 for(let k=0;k<3;k++){const o=k===0?x:k===1?oy:z,d=k===0?ex:k===1?dy:ez,h=k===0?b.rx:k===1?b.ry:b.rz;if(Math.abs(d)<1e-6){if(Math.abs(o)>h)return roof(b,x,oy,z,ex,dy,ez);continue;}const p=(-h-o)/d,q=(h-o)/d;near=Math.max(near,Math.min(p,q));far=Math.min(far,Math.max(p,q));}
 return near<far&&far>0||roof(b,x,oy,z,ex,dy,ez);
}
function roof(b,x,y,z,ex,dy,ez){
 if(b.type<2.5)return false;const rise=b.ry*.85;
 for(let i=0;i<6;i++){const h=(i+.5)/6*rise,t=(h+b.ry-y)/dy;if(t>0&&Math.abs(x+ex*t)<b.rx*1.08&&Math.abs(z+ez*t)<b.rz*1.12*(1-h/rise))return true;}
 return false;
}
/** How much of the sun comes to a place, 0..1: through crowns as the shade on the ground is reckoned (without its lumps), none past walls, roofs and rocks. */
export function sunAt(shade,toward,x,y,z){
 const tx=toward.x,ty=toward.y,tz=toward.z;if(!(ty>.02))return 1;let open=1;
 const crowns=shade.crowns,solids=shade.solids;
 for(let i=0;i<crowns.length;i++){
  const b=crowns[i],ox=x-b.x,oz=z-b.z;if(ox>45||ox<-45||oz>45||oz<-45)continue;const oy=y-b.y,rx=b.rx*1.06,ry=b.ry*1.06,rz=b.rz*1.06;
  const qx=ox/rx,qy=oy/ry,qz=oz/rz,ex=tx/rx,ey=ty/ry,ez=tz/rz,ee=ex*ex+ey*ey+ez*ez,t=-(qx*ex+qy*ey+qz*ez)/ee;if(!(t>0))continue;
  const m=qx*qx+qy*qy+qz*qz-t*t*ee;if(m>=1)continue;open*=Math.max(.10,Math.exp(-2*Math.pow(1-m,.95)/Math.sqrt(ee)*b.last*.34));if(open<.05)return .05;
 }
 for(let i=0;i<solids.length;i++){const b=solids[i];if(b.airy===2||b.type===2&&Math.max(b.rx,b.rz)<THIN)continue;const ox=x-b.x,oz=z-b.z;if(ox>45||ox<-45||oz>45||oz<-45)continue;if(met(b,ox,y-b.y,oz,tx,ty,tz))return 0;}
 return open;
}

export function createFigureShade(ctx){
 if(!figureShadeWanted()||ctx.map?.cave===true||ctx.map?.mapId==='witch-cave')return null;
 const {options,light}=ctx,shut=light?.uniforms?.lkSun;let shown=true,turn=0;
 // how much there is to lose: nothing under a shut sky, less by the moon
 const strength=()=>shown&&options.on('softshadow')?Math.max(0,1-(shut?.w??0))*(1-.45*Math.min(1,Math.max(0,ctx.sun?.night??0))):0;
 function update(dt){
  const shade=ctx.shade,toward=light?.sun?.toward,most=shade?.ready&&toward?strength():0,n=figures(),k=1-Math.exp(-dt/FOLLOW);turn+=dt;
  for(let i=0;i<n;i++){
   const f=figureAt(i);if(!f?.mesh||!(f.x===f.x))continue;
   const fresh=f.lit!==f.lit||Math.abs(f.x-f.litX)+Math.abs(f.z-f.litZ)>LEAP;   // seen for the first time, or put somewhere else at a cut: at once
   if(fresh||(f.litAsk-=dt)<=0){
    f.litAsk=ASK*(.8+.4*f.seed);let open=0;if(most>0)for(let j=0;j<HIGH.length;j++)open+=sunAt(shade,toward,f.x,f.y+f.tall*HIGH[j],f.z)/HIGH.length;else open=1;f.lit=open;
   }
   f.litX=f.x;f.litZ=f.z;const want=1-most*(1-f.lit);f.sun=fresh?want:f.sun+(want-f.sun)*k;
  }
 }
 setFigureSun(thing=>shown?thing.getTotalVertices?meet(thing):shownOf(thing):null);
 return {update,show(on){shown=on;},cost:()=>({draws:0,figures:figures()}),dispose(){setFigureSun(null);for(let i=0;i<figures();i++){const f=figureAt(i);f.sun=1;f.lit=NaN;}}};
}
