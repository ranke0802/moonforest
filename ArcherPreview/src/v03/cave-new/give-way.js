// What hangs from the roof (dripstones, roots), and what grew against it from below, gives way when it comes between the lens and her: it draws back to where it grows out of the stone, as far as it is in the
// way and no further. Nothing remembers anything: how far it has gone follows from where the lens and she are, so it comes back as softly as it went.
// One rule, said once: GIVE_GLSL is what the rock's vertex program does (view.js), givesWay the same for whoever checks it (tests/v04-cave-new.test.js asks it for every place of the plan).
//  In the skin (skin.js) such a point has no floor and no gravel; there it carries how far it is from its root and how long the whole is, and in the last byte of `way` which sort it is.
export const GIVE=Object.freeze({metres:12,hang:245,stand:230,root:14,/* beside the line from the lens to her: this near all the way, this far not at all */near:.78,far:1.90,/* from where her place is told (1.05 m over the ground, player-dimensions.js sightFocusHeight) up over her head and down to her feet */over:.75,under:1.05,most:.97});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Metres this point goes up (down: negative). deep: metres from its root, long: of the whole, negative for what stands on the ground; eye: the lens, her: [x, 1.05 m over the ground, z]. */
export function givesWay(x,y,z,deep,long,eye,her){
 const dx=her[0]-eye[0],dz=her[2]-eye[2],qx=x-eye[0],qz=z-eye[2],t=Math.max(0,Math.min(1,(qx*dx+qz*dz)/Math.max(dx*dx+dz*dz,.01))),off=Math.sqrt((qx-dx*t)**2+(qz-dz*t)**2),side=1-smooth(GIVE.near,GIVE.far,off);
 if(long>=0)return deep*GIVE.most*side*(1-smooth(.15,.60,y+deep-long-(eye[1]+(her[1]+GIVE.over-eye[1])*t)));
 return -deep*GIVE.most*side*smooth(-.45,0,y-deep-long-(eye[1]+(her[1]-GIVE.under-eye[1])*t));
}
const n=v=>v.toFixed(4),sort=v=>n(v/255);
/** bool caveGives(sort): is this point one of them; float caveGive(p, kind, sort, eye, her): how far it goes up now. her.w 0: nobody there. */
export const GIVE_GLSL=`
bool caveGives(float sort){return (sort>${sort(GIVE.root-6)}&&sort<${sort(GIVE.root+6)})||(sort>${sort(GIVE.stand-6)}&&sort<${sort(GIVE.hang+4)});}
float caveGive(vec3 p,vec2 kind,float sort,vec3 eye,vec4 her){
 if(her.w<.5||!caveGives(sort))return 0.;
 float deep=kind.x*${n(GIVE.metres)},whole=kind.y*${n(GIVE.metres)};vec2 d=her.xz-eye.xz,q=p.xz-eye.xz;float t=clamp(dot(q,d)/max(dot(d,d),.01),0.,1.),side=1.-smoothstep(${n(GIVE.near)},${n(GIVE.far)},length(q-d*t));
 if(sort>${sort(GIVE.stand-6)}&&sort<${sort(GIVE.stand+6)})return -deep*${n(GIVE.most)}*side*smoothstep(-.45,0.,p.y-deep+whole-mix(eye.y,her.y-${n(GIVE.under)},t));
 return deep*${n(GIVE.most)}*side*(1.-smoothstep(.15,.60,p.y+deep-whole-mix(eye.y,her.y+${n(GIVE.over)},t)));
}`;
/** Writes it into the skin: gives: [{from, data: [deep, long, deep, long, ...]}] (drip.js, wood.js). */
export function markGiving(gives,kind,way){
 const byte=v=>Math.round(Math.max(0,Math.min(1,v/GIVE.metres))*255);
 for(const {from,data} of gives??[])for(let i=0;i<data.length/2;i++){const q=(from+i)*4,long=data[i*2+1];kind[q+2]=byte(data[i*2]);kind[q+3]=byte(Math.abs(long));way[q+3]=long<0?GIVE.stand:way[q+3]>127?GIVE.hang:GIVE.root;}
}
