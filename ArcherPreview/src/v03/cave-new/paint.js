// The paint of the cave's stone, as one piece of shader for whatever is made of it: the rock (walls, roof, cliffs, pillars: view.js, a program of its own) and the floor one walks on (view.js, inside
// the floor's material, so that shadows fall on it). Both call caveStonePaint with the same numbers, so there is no line where one ends and the other begins.
// Drawn light, no PBR: the light worked out with the skin (skin.js) falls in a few soft washes, clefts are dark as if inked, moss lies on what looks up, wet stone is darker and has a glint. The
// picture of the stone is the land's own (look/ground-art.js, layer "rock"), laid on from three sides, so nothing is fetched for it.
// For whoever paints the look next: WHERE is in caveLight and caveKind (skin.js) and in caveTint (the zones' colours, blended); TONES holds every colour; the function below is all there is.
//  light  rgb: root of the linear light, a: how open (dark in clefts)   kind  x wet, y green, z floor   tint  the zone's stone   shade  1 lit .. 0 in somebody's shadow
export const TONES=Object.freeze({
 // one line a zone, in the order of ZONES (skin.js): mouth, roots, mana, mine and laboratory, her room, lake, sanctuary, dawn, wood of the roots
 stone:Object.freeze([[.128,.130,.140],[.132,.124,.112],[.100,.128,.142],[.132,.116,.140],[.158,.130,.104],[.104,.120,.142],[.124,.128,.158],[.160,.130,.124],[.105,.074,.050]]),
 air:Object.freeze([.0042,.0085,.024]),moss:Object.freeze([.040,.066,.032]),lamp:Object.freeze([.135,.10,.062]),
});
const v3=c=>`vec3(${c.map(v=>v.toFixed(4)).join(',')})`;
/** The colour of the stone lies in the skin (skin.js tint), blended from TONES.stone, this many times as bright. */
export const TINT_SCALE=4;
export const STONE_PAINT_GLSL=`
vec4 caveLay(vec2 uv){return caveArt>.5?texture(caveStoneArt,vec3(uv,4.)):vec4(.55,0.,.5,.5);}
float caveHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float caveSoft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(caveHash(i),caveHash(i+vec2(1.,0.)),f.x),mix(caveHash(i+vec2(0.,1.)),caveHash(i+vec2(1.,1.)),f.x),f.y);}
vec3 caveStonePaint(vec3 p,vec3 normal,vec4 light,vec3 kind,vec3 tint,vec3 eye,vec4 lamp,float shade){
 vec3 n=normalize(normal),to=eye-p;float far=length(to);to/=far;
 vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;
 // near by its grain, from afar great plates of the same stone
 vec4 X=mix(caveLay(p.zy*.30+.37),caveLay(p.yz*.083+.11).rgab,.5),Y=mix(caveLay(p.xz*.32),caveLay(p.zx*.087+.2).rgab,.45),Z=mix(caveLay(p.xy*.30+.71),caveLay(p.yx*.083+.6).rgab,.5);
 float tone=X.r*w.x+Y.r*w.y+Z.r*w.z;
 vec2 a=(X.ba-.5)*w.x,b=(Y.ba-.5)*w.y,c=(Z.ba-.5)*w.z;
 vec3 tilt=vec3(b.x+c.x,a.y+c.y,a.x+b.y),m=normalize(n-tilt*(1.5-kind.z*.7));
 // broad beds of the stone, a little warmer and colder by turns
 float bed=caveSoft(vec2(p.y*.55+caveSoft(p.xz*.09)*4.,p.x*.03+p.z*.02)),patchy=caveSoft(p.xz*.21+p.y*.17);
 vec3 stone=tint*(.72+.42*bed)*mix(vec3(1.05,1.,.94),vec3(.93,1.,1.08),patchy)*(.62+.78*tone);
 float up=smoothstep(.30,.78,m.y+(tone-.5)*.5),grown=kind.y*up*smoothstep(.42,.66,caveSoft(mat2(.80,.60,-.60,.80)*p.xz*.55+patchy*1.7)*.62+caveSoft(mat2(.6,-.8,.8,.6)*p.xz*1.9+tone)*.38);
 stone*=1.-.16*kind.z;stone=mix(stone,${v3(TONES.moss)}*(.7+.9*tone),grown*.85);
 float wet=kind.x*(.55+.45*caveSoft(p.xz*.5+p.y*.8));stone*=1.-.42*wet;
 // the light in steps, as everything in the land is drawn: its colour stays, its strength is laid in washes with a painted edge
 vec3 L=light.rgb*light.rgb*mix(.46,1.,shade);
 vec3 hers=lamp.xyz-p;float near=length(hers),fill=lamp.w*(1.-smoothstep(.8,7.,near))*(.35+.65*max(0.,dot(m,hers/max(near,.01))));L+=${v3(TONES.lamp)}*fill*mix(.55,1.,shade);
 float s=max(max(L.r,L.g),max(L.b,1e-4)),edge=(tone-.5)*.07+(patchy-.5)*.07,q=sqrt(s)*(1.+.62*dot(m-n,vec3(-.34,.80,.50)))+edge;
 float wash=.10+.20*smoothstep(.20,.27,q)+.25*smoothstep(.38,.47,q)+.30*smoothstep(.62,.73,q)+.42*smoothstep(.92,1.06,q);wash=mix(wash*wash*1.30+wash*.20,s,.38);
 vec3 col=stone*(L/s)*wash*4.6;
 // ink in the clefts
 col*=mix(.44,1.,smoothstep(.36,.80,light.a))*mix(.62,1.,smoothstep(.22,.46,tone));
 // a glint on wet stone, and the thin rim the drawn world has against the dark
 float g=pow(max(0.,dot(reflect(-to,m),vec3(-.2077,.9346,.2596))),22.);col+=(L/s)*smoothstep(.25,.6,g*wet*2.2)*wash*.34;
 col+=${v3(TONES.air)}*2.2*pow(1.-max(dot(n,to),0.),3.)*(.4+q);
 float haze=1.-exp(-max(0.,far-6.)*.0125);col=mix(col,${v3(TONES.air)}*(1.+1.3*L/s*min(1.,s*2.)),haze*.82);
 col*=1.9;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);return pow(clamp(col,0.,1.),vec3(.4545));
}`;
