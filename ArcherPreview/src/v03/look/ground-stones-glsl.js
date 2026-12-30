// The words of the rocks' shader (new look, L1). The form of a rock lies as numbers in a small picture (ground-stones-grow.js): one mesh of nothing but corner numbers draws every form.
// aStone: x, y, z of its foot, turn · aSize: width, height, depth, where its form begins in the picture of forms · aKind: seed, kin (0 warm and dry .. 1 cool and wet), share of its pixels (ground-stones-place.js: below 0 those that the other level of detail leaves out), last metre it is drawn at
export const STONE_VERTEX_GLSL=`
void lgStone(float id,vec4 aStone,vec4 aSize,vec4 aKind){
 int k=(int(aSize.w+.5)+int(id+.5))*2;ivec2 at=ivec2(k%2048,k/2048);vec4 a=texelFetch(lgForms,at,0),b=texelFetch(lgForms,at+ivec2(1,0),0);
 float c=cos(aStone.w),s=sin(aStone.w);vec3 p=a.xyz*aSize.xyz,n=normalize(b.xyz/aSize.xyz+vec3(0.,1e-5,0.));p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);
 vStoneP=p+aStone.xyz;vStoneN=n;vStoneK=vec4(aKind.x+b.w*.37,aKind.y,aKind.z>=0.?aKind.z*(1.-smoothstep(aKind.w*.86,aKind.w,distance(aStone.xyz,lkEye.xyz))):aKind.z,a.w);
 // how high over the ground, how high on the rock, and over which spot of the ground the same ray of the sun passes: there the shade of the crowns is known
 float up=vStoneP.y-lgStand(vStoneP.xz).x;vStoneL=vec4(up,a.y,vStoneP.xz-lkToward.xz/max(lkToward.y,.25)*max(up,0.));
 gl_Position=viewProjection*vec4(vStoneP,1.);
}
`;
export const STONE_FRAGMENT_GLSL=`
vec3 lgStoneShade(vec3 p,vec3 n,vec4 kin,vec4 low){
 float seed=fract(kin.x*.731),edge=kin.w;vec3 v=lkEye.xyz-p;float d=length(v),near=1.-smoothstep(16.,44.,d);
 // --- the painted stone from three sides; every rock looks at another part of it
 vec3 w=n*n;w*=w;w/=w.x+w.y+w.z;vec2 off=vec2(seed*7.3,fract(seed*13.7)*5.1);vec4 rk=vec4(0.);vec3 rs=vec3(0.);
 if(w.x>.04){vec2 u=(p.zy+off)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.x;vec2 q=t.zw*2.-1.;rs+=vec3(0.,q.y,q.x)*w.x;}
 if(w.z>.04){vec2 u=(p.xy+off.yx)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.z;vec2 q=t.zw*2.-1.;rs+=vec3(q.x,q.y,0.)*w.z;}
 if(w.y>.04){vec2 u=(p.xz+off)*.40;vec4 t=texture(lgLayers,vec3(u,4.));rk+=t*w.y;vec2 q=t.zw*2.-1.;rs+=vec3(q.x,0.,q.y)*w.y;}
 rk/=step(.04,w.x)*w.x+step(.04,w.y)*w.y+step(.04,w.z)*w.z;
 // close by the same stone once more, three times as fine, on the side one looks at: grain and hair cracks instead of a blur
 float fine=1.-smoothstep(3.5,8.,d);if(fine>.01){vec2 u=(w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy)*1.31+off.yx;vec4 t=texture(lgLayers,vec3(u,4.));rk.x+=(t.x-.57)*.62*fine;vec2 q=(t.zw*2.-1.)*.55*fine;rs+=w.x>w.y&&w.x>w.z?vec3(0.,q.y,q.x):w.y>w.z?vec3(q.x,0.,q.y):vec3(q.x,q.y,0.);}
 rk=mix(vec4(.58,.06,.5,.5),rk,lgOn.x);
 vec4 nB=mix(LG_FLAT,texture(lgNoise,lgMid(p.xz+p.y*.7)),lgOn.x),nC=mix(LG_FLAT,texture(lgNoise,lgFine(p.xz+vec2(p.y*.8,-p.y*.5))),lgOn.x);
 // --- the stuff: its kin's colour, every bed a shade of its own, worn light at the edges, dirt in what is hollow
 vec3 alb=lgRow4(17,rk.y+(seed-.5)*.34)*mix(vec3(1.03,1.,.95),vec3(.86,.93,.98),kin.y)*(.46+.88*mix(.57,rk.x,.45+.55*near))*(.955+.09*fract(kin.x*3.17));
 // the beds it was laid down in: thin seams that run through the whole rock at one slant, now open, now shut
 float seam=p.y*2.3+dot(p.xz,vec2(cos(seed*40.),sin(seed*40.)))*.42+(nB.x-.5)*.9+(nC.x-.5)*.35+seed*9.,s1=abs(fract(seam)-.5),s2=abs(fract(seam*2.71+.3)-.5);
 float crack=(1.-smoothstep(.012,.045,s1))*smoothstep(.38,.60,nC.y)+(1.-smoothstep(.02,.08,s2))*.45*smoothstep(.50,.66,nB.y);alb*=(1.-.34*crack*near*(1.-w.y))*(.97+.07*step(.5,fract(floor(seam+.5)*.618)));
 alb*=1.+.17*edge*smoothstep(.42,.70,nC.y*.62+rk.x*.38+n.y*.10);
 // --- moss on what looks up and on the side the sun does not reach, thicker down where it is damp: cushions that begin in the seams, frayed by their own strokes, a dark rim where they lie on the stone. Olive, whatever the season
 // light and shade of the leaves lie softer on it than on the ground: half of it is only how much sun comes through
 float leaf_=lkShadeOn(vec3(low.z,p.y,low.w)).g,sun_=mix(lkThrough(vec3(low.z,p.y,low.w),leaf_),leaf_,.5)*lkClouds(low.zw);
 vec4 mo=mix(vec4(.47,.42,.5,.5),texture(lgLayers,vec3(p.xz*.92+vec2(p.y*.61,-p.y*.47),0.)),lgOn.x);
 float shady=.5-.5*dot(normalize(n.xz+1e-4),normalize(lkToward.xz)),foot=1.-smoothstep(.0,.55,low.x),cover=n.y*.60+(nC.x-.5)*.50+(nB.y-.5)*.36+(.62-rk.x)*.34+crack*.10+shady*.20*(1.-low.y)+foot*.30+kin.y*.10-edge*.08+(mo.x-.47)*mix(.45,1.15,near),moss=smoothstep(.60,.80,cover),rim=smoothstep(.42,.62,cover)*(1.-moss);
 vec3 green=mix(vec3(.330,.372,.222),vec3(.520,.548,.325),clamp((mo.x-.47)*1.9+.46+n.y*.12+(nB.x-.5)*.5,0.,1.))*mix(vec3(1.03,1.,.94),vec3(.90,.98,.94),kin.y);alb=mix(alb*(1.-.20*rim*lgOn.x),green,moss*.93*lgOn.x);rs=mix(rs,vec3(mo.z*2.-1.,0.,mo.w*2.-1.)*.9,moss*lgOn.x);
 // the earth it stands in has splashed up on it
 alb=mix(alb,lgRow4(5,.15)*.82,(1.-smoothstep(.02,.26,low.x+(nC.x-.5)*.18))*.62*(1.-moss*.6));
 // where two faces meet a fine dark line, as if drawn; the air takes it away with the rest
 alb*=1.-.30*(1.-smoothstep(.0,1.3,abs(edge-.42)/max(fwidth(edge),.004)))*step(.02,edge)*(1.-moss)*(1.-lkAirOf(p).w)*lgOn.x;
 // --- light: under a shut sky, where no sun tells the faces apart, the sky does: what looks up is light, a shoulder less, a wall about half, what hangs over dark, every face one of the four. In the sun a face is one tone, the relief of the stone breaks it only near by
 vec3 N=normalize(n+rs*lgOn.y*near*mix(.95,.40,moss));float band=lkBand(dot(N,lkToward.xyz)+.02),open=mix(1.,mix(.44,1.,smoothstep(-.02,.62,low.x))*(.86+.14*rk.x*1.6),lgOn.w);
 vec3 stuff=lgNight(lkLinear(alb)*mix(vec3(1.),vec3(.44,.47,.52),lkOut.w*.75*(1.-moss*.5))),c=stuff*(lkSun.rgb*band*sun_*mix(1.,open,.5)+lkSky(mix(N,normalize(vec3(n.x*.4,-.60+.55*smoothstep(-.12,-.05,n.y)+.55*smoothstep(.28,.35,n.y)+.50*smoothstep(.68,.75,n.y),n.z*.4)),.55+.35*lkOut.w))*open);
 // --- wet stone: one crisp glint
 vec3 H=normalize(v/d+lkToward.xyz);float shine=lkOut.w*lgOn.z*(1.-moss);c+=lkSun.rgb*.40*shine*sun_*smoothstep(.0,.012,dot(N,H)-.955);
 if(lgWorm.w>.001)c+=lgWormLight(stuff,length(p-lgWorm.xyz),lgWorm.w);
 return lkShow(lkAir(c,p));
}
`;
