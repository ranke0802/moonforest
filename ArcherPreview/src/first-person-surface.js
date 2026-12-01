// View depth in metres for the perspective gameplay camera. The same screen-door mask
// cuts the painted surface and its hull without changing depth ordering or shadow casters.
export const firstPersonCut = `
  if (firstPersonNear > 0.0) {
    float depth = 1.0 / gl_FragCoord.w;
    float coverage = min(firstPersonNear, smoothstep(0.55, 1.65, depth));
    if (coverage < 1.0) {
      vec2 pixel = mod(floor(gl_FragCoord.xy), 2.0);
      float threshold = (pixel.x * 2.0 + pixel.y * 3.0 - 4.0 * pixel.x * pixel.y + 0.5) * 0.25;
      if (coverage < threshold) discard;
    }
  }`;
// Babylon's default overlayAlpha is nonzero even before a character takes a hit.
export const firstPersonFlashes=new WeakMap();
const actorBySurface=new WeakMap();
export function trackFirstPersonFoe(mesh,actor){actorBySurface.set(mesh,actor);}
// A bear can surround the eye. Give every layer of the same actor the same
// screen-door ceiling so its far flank cannot fill the holes in its near shoulder.
export function firstPersonCoverage(mesh){
  if(!firstPersonEnemy(mesh))return 0;
  const actor=actorBySurface.get(mesh)??actorBySurface.get(mesh.parent);
  if(!actor)return 1;
  const feet=actor.position,eye=mesh.getScene().activeCamera.globalPosition;
  const dx=eye.x-feet.x,dz=eye.z-feet.z,dy=Math.max(0,eye.y-feet.y-2.2,feet.y-eye.y);
  const d2=dx*dx+dy*dy+dz*dz;
  if(d2>=3.61)return 1;
  if(d2<=1.21)return .38;
  const t=(Math.sqrt(d2)-1.1)/.8;
  return .38+.62*t*t*(3-2*t);
}
export function firstPersonEnemy(mesh){
  const group=mesh.metadata?.characterStyleGroup;
  return (group==='boss'||group==='mourning')&&mesh.getScene?.()?.activeCamera?.metadata?.moonforestFirstPerson===true;
}
