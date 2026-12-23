// A quiet gold light on a figure that carries a blessing (user 2026-12-23: "캐릭터에게 은은하게 금빛으로 빛나는 셰이더").
// It runs along the outline and climbs slowly like warm air; the middle of the body, and so the face, keeps its own colours.
// mesh.metadata.aura = {strength 0..1, phase}: one object per body, written by its owner (v03/party/party.js shine), read for
// every draw. Nothing on anybody else: the term is skipped at strength 0. No extra draw, texture, pass or shader variant.
// line: how much wider the outline gets; ink: how far its ink turns to gold.
export const AURA=Object.freeze({rim:.70,veil:.05,power:1.8,line:.7,ink:.92,gold:Object.freeze([1.0,.80,.40])});
export const auraStrength=mesh=>{const v=mesh?.metadata?.aura?.strength;return v>0?Math.min(1,v):0;};
export const auraPhase=mesh=>mesh?.metadata?.aura?.phase??0;
/** The outline of a blessed figure (character-outlines.js): its ink turned to gold, breathing slowly. */
export function auraInk(out,ink,strength,phase){const k=strength*AURA.ink*(.86+.14*Math.sin(phase)),g=AURA.gold;out.r=ink.r+(g[0]-ink.r)*k;out.g=ink.g+(g[1]-ink.g)*k;out.b=ink.b+(g[2]-ink.b)*k;return out;}
const f=v=>v.toFixed(3);
export const AURA_CODE=`
    if (characterAura.x > 0.0) {
      float auraRim = pow(1.0-clamp(abs(dot(normalize(normalW),viewDirectionW)),0.0,1.0),${f(AURA.power)});
      float auraClimb = .72+.28*sin(vPositionW.y*5.5-characterAura.y);
      vec3 auraGold = vec3(${AURA.gold.map(f).join(',')});
      finalColor.rgb = mix(finalColor.rgb,auraGold,characterAura.x*auraRim*auraClimb*${f(AURA.rim)})+auraGold*(characterAura.x*auraClimb*${f(AURA.veil)});
    }`;
