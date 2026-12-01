// View depth in metres for the perspective gameplay camera. The same screen-door mask
// cuts the painted surface and its hull without changing depth ordering or shadow casters.
export const firstPersonCut = `
  if (firstPersonNear > 0.0) {
    float depth = 1.0 / gl_FragCoord.w;
    if (depth < 1.65) {
      vec2 pixel = mod(floor(gl_FragCoord.xy), 2.0);
      float threshold = (pixel.x * 2.0 + pixel.y * 3.0 - 4.0 * pixel.x * pixel.y + 0.5) * 0.25;
      if (smoothstep(0.55, 1.65, depth) < threshold) discard;
    }
  }`;
// Babylon's default overlayAlpha is nonzero even before a character takes a hit.
export const firstPersonFlashes=new WeakMap();
export function firstPersonEnemy(mesh){
  const group=mesh.metadata?.characterStyleGroup;
  return (group==='boss'||group==='mourning')&&mesh.getScene?.()?.activeCamera?.metadata?.moonforestFirstPerson===true;
}
