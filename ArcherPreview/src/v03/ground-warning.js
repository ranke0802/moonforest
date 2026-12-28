// One picture for every place a blow is about to land, whoever strikes (0.4, user 2026-12-28 15:19: "보스몬스터 포함 모든 몬스터 예상 공격 지점 바닥에
// 깔리는거. 이상한 문양 넣지말고 깔끔하게 붉은계열 선으로 통일해줘. 지저분해보임."): a red line round it and an even red inside. No soot, no cracks, no embers, no runes, no texture at all.
// The circle a caster stands in is another thing (boss-skill-vfx.js): that says who casts, this says where it hurts.
export const RED=Object.freeze({told:Object.freeze([196/255,30/255,34/255]),near:Object.freeze([1,58/255,48/255])});
const glsl=c=>`vec3(${c.map(x=>x.toFixed(3)).join(',')})`;
// 15:34 the same day: "외곽선이 너무 진해 … 이전처럼 공격 시전까지 걸리는 시간동안 해당 공격 범위가 채워지는 식으로"; 15:43: "너무 어색하고 퀄리티 떨어져보이는데? …
// 몬스터 부분도 포함해서 해야하는거 아닌가?": it begins under the foe's own body, and it is light on the ground, not a sheet of paper: strongest along its
// border, thinning inward so that the ground shows through; the filling comes from the foe with a soft bright front and is full when the blow comes.
// Metres: rim: the bright border; glow: how far its light falls inward; front: how far behind the front its light reaches. The others: how much red (0..1).
export const WARNING=Object.freeze({rim:.07,glow:.42,front:.55,border:.50,inward:.26,empty:.05,filled:.17,lead:.20});
// hem: metres inward from the border. ahead: metres the filling still has to go to this point (less than 0: it is filled). progress 0..1: 1 when the
// blow comes. flash 0..1: it has come.
export const GROUND_WARNING_GLSL=`
 vec4 groundWarning(float hem,float ahead,float progress,float flash){
  float px=max(fwidth(hem),.002),pa=max(fwidth(ahead),.004),hot=max(smoothstep(.82,1.,progress),flash),born=smoothstep(0.,.05,progress+flash);
  float rim=smoothstep(-px*.5,px,hem)*(1.-smoothstep(${WARNING.rim.toFixed(3)}*.35,${WARNING.rim.toFixed(3)}+px,hem)),glow=exp(-max(0.,hem)/${WARNING.glow.toFixed(3)});
  float filled=max(1.-smoothstep(-pa,pa,ahead),flash),lead=filled*exp(min(0.,ahead)/${WARNING.front.toFixed(3)})*(1.-flash)*(1.-.6*hot);
  float a=${WARNING.empty.toFixed(3)}+${WARNING.filled.toFixed(3)}*filled+${WARNING.lead.toFixed(3)}*lead+glow*${WARNING.inward.toFixed(3)}*(.55+.45*filled)+rim*${WARNING.border.toFixed(3)}+hot*filled*.12;
  a=min(a,.82)*born*smoothstep(-px*.5,px*.5,hem);
  vec3 red=mix(${glsl(RED.told)},${glsl(RED.near)},clamp(.30+rim*.6+glow*.35+lead*.5+hot*.4,0.,1.));red=mix(red,vec3(1.,.55,.42),clamp(rim*.35+lead*.22,0.,1.)*(.5+.5*hot));
  return vec4(red*a,a);
 }`;
