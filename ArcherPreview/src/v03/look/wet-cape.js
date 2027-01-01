// Rain, water and snow on what is painted by shaders of its own and not by the figures' common paint (0.4): new Rika's cape of black cloth, light fur collar, and bunny brooch (her page's src/fur-cape/index.js).
//
// It gets the same state (rain, dry, line, snow) as the rest of her clothes (wet-figures.js):
//   - Rain darkens cloth from shoulders down in soft tongues and dries hems last; wet fur hangs and parts its tufts.
//   - Snow settles as flakes then soft white heaps on upward-facing shoulders, upper cape, fur collar and bunny brooch, matching wet-shade.js SNOW_THIN/SNOW_FULL (converted to sRGB before airy() linearizes).
// Dry & clear, every pixel is identical to before.
import {SNOWY,WHERE} from './wet.js';
import {shownOf,swingOf} from './wet-figures.js';

const W=WHERE,S=SNOWY,F=v=>{const s=String(+v.toFixed(5));return /[.e]/.test(s)?s:s+'.';};
// sRGB equivalents of wet-shade.js linear SNOW_FULL (.82,.85,.90) and SNOW_THIN (.70,.75,.83) so airy() (pow 2.2) matches clothes exactly.
const SNOW_FULL='vec3(.914,.929,.953)',SNOW_THIN='vec3(.850,.878,.919)';
// wet: [rain, dry + 4*round(250*snow), waterLine, waterDry]. wetOn: [soleY, tall].
const HERE=`uniform vec4 wet;uniform vec2 wetOn;
float wetDryVal(){return wet.y-4.*floor(wet.y*.25);}
float wetSnowVal(){return floor(wet.y*.25)*.004;}
float wetHere(float y,float thin,float rag){
 if(wet.x+wet.z<=0.)return 0.;
 float h=y-wetOn.x,way=1.-h/wetOn.y,a=0.,g=wet.x*.70,wd=wetDryVal();
 if(wet.x>0.){
  a=smoothstep(-${F(W.ahead)},${F(W.behind)},(g-${F(W.begin)})*${F(W.creep)}+${F(W.from)}-way+4.*rag)*smoothstep(${F(W.begin-.09)},${F(W.begin+.13)},g);a=1.-(1.-a)*(1.-smoothstep(${F(W.through)},${F(W.done)},g));a*=mix(${F(W.first)},1.,smoothstep(.25,.9,g));
  if(wd>0.){float gone=min(1.,wd*.5),k=clamp(${F(W.dry)}+${F(W.below)}*way-thin+2.*rag,${F(W.soonest)},${F(W.last)});a*=(1.-smoothstep(k-${F(W.edge)},k+${F(W.edge)},gone*${F(W.end)}))*(1.-${F(W.pale)}*gone);}
 }
 if(wet.z>0.){float line=wet.z+rag;a=max(a,(1.-smoothstep(line-${F(W.line)},line+${F(W.line)},h))*mix(1.,${F(W.least)},smoothstep(line-${F(W.fade)},line,h))*(1.-smoothstep(${F(W.low)},${F(W.low+W.lowHem+.2)},wet.w)));}
 return a;
}
float capeHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float capeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(capeHash(i),capeHash(i+vec2(1.,0.)),f.x),mix(capeHash(i+vec2(0.,1.)),capeHash(i+vec2(1.,1.)),f.x),f.y);}
vec2 capeSnow(vec2 uv,float up,float open){
 float sn=wetSnowVal();if(sn<=.0001)return vec2(0.);
 float lies=sn*smoothstep(${F(S.open)},${F(S.opens)},open)*smoothstep(${F(S.flat)},${F(S.flats)},up);
 if(lies<=.0001)return vec2(0.);
 float patchN=capeNoise(uv*2.6)*.65+capeNoise(uv*6.3+4.1)*.35;
 float threadN=capeNoise(uv*14.0+1.7);
 vec2 cell=uv*20.0,id=floor(cell),f=fract(cell)-.5;
 vec2 off=vec2(capeHash(id+3.1)-.5,capeHash(id+19.7)-.5)*.55;
 float born=capeHash(id+7.3)*1.8,dist=length(f-off)*1.95;
 float flSize=${F(S.flake)}+${F(S.grows)}*sn,flRim=${F(S.rim)}+.08;
 float flake=step(born,lies*${F(S.taken)})*(1.-smoothstep(flSize-flRim,flSize+flRim,dist));
 float heap=smoothstep(-${F(S.edge)},${F(S.edge)},lies*${F(S.heap)}-${F(S.least)}-${F(S.patch)}*(patchN-.5)-${F(S.thread)}*(threadN-.5));
 return vec2(max(heap,flake),heap);
}
`;
const put=(text,before,what)=>{const i=text.lastIndexOf(before);if(i<0)throw new Error('the cape\'s shader has changed: '+before);return text.slice(0,i)+what+text.slice(i);};
// what stands before `main` in the fragment: after the precision, which has to come first
const ahead=(text,what)=>{const i=text.indexOf('void main()');if(i<0)throw new Error('no main in the cape\'s shader');return text.slice(0,i)+what+text.slice(i);};
const KINDS={
 // black cloth and its lining. vP: world pos; vM: (edgeDist, alongHem, foldDepth, gather)
 'rika-fur-cape':(vs,fs)=>[vs,put(ahead(fs,HERE),'gl_FragColor=',`{float wetC=wetHere(vP.y,-.20*(1.-smoothstep(.006,.05,vM.x)),.016*sin(vM.y*29.)+.010*sin(vM.y*71.+2.))*(outer?1.:.45);c=mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.+.10*wetC)*(1.-.30*wetC);if(outer&&wetC>.01){float upR=reflect(-normalize(eyeAt-vP),n).y;c+=smoothstep(.58,.90,upR)*wetC*.065;}if(outer){float openH=smoothstep(wetOn.y*.52,wetOn.y*.84,vP.y-wetOn.x);vec2 sn=capeSnow(vec2(vM.y*4.8,vM.x*6.2),n.y,mix(.35,.96,openH));if(sn.x>.001)c=mix(c,mix(${SNOW_THIN},${SNOW_FULL},sn.y),sn.x*(.80+.20*sn.y));}}`)],
 // white fur collar: darkens, clumps and droops when wet; collects crisp snow flakes/heaps on upward-facing locks when snowing.
 'rika-cape-fur':(vs,fs)=>[
  put(ahead(vs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;varying float vRingU;'),HERE),'vec4 w=world*vec4(p,1.);','vWet=wetHere((world*vec4(p,1.)).y,0.,0.);vRingU=mark.x;p.y-=.011*vWet*mark.y*mark.y;'),
  put(ahead(fs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;varying float vRingU;'),HERE),'gl_FragColor=',`{col=mix(col,LINE,.42*vWet*(1.-smoothstep(.10,.42,1.-abs(q)))*smoothstep(.12,.45,t));col*=1.-vWet*(.17+.15*fract(lot*5.3));vec2 sn=capeSnow(vec2(vRingU*.45,t*1.8+q*.35),n.y,.95);if(sn.x>.001)col=mix(col,mix(${SNOW_THIN},${SNOW_FULL},sn.y),sn.x*(.78+.22*sn.y));}`)],
 // bunny brooch (white+pink pin on cape chest): takes light darkening when soaked and snow on top edges; silver clasp ('rika-cape-hare') stays clean metal!
 'rika-cape-bunny':(vs,fs)=>[vs,put(ahead(fs,HERE),'gl_FragColor=',`{vec3 wn=normalize(vN);if(wet.x>0.){float wd=wetDryVal(),wc=clamp(wet.x*.65,0.,1.)*(1.-smoothstep(.25,1.1,wd*.55));c*=1.-.22*wc;}vec2 sn=capeSnow(wn.xz*3.5+vec2(vL),wn.y,.88);if(sn.x>.001)c=mix(c,mix(${SNOW_THIN},${SNOW_FULL},sn.y),sn.x*.78);}`)],
};
export const WET_CAPE=Object.freeze({
 uniforms:Object.freeze(['wet','wetOn']),
 /** The shader of one of its parts with the wet and snow in it; parts that do not change come back as they are. */
 text(name,vertex,fragment){return KINDS[name]?.(vertex,fragment)??[vertex,fragment];},
 /** For each picture. thing: a joint of hers, her skeleton or a mesh of hers. */
 bind(material,thing){
  let own=kept.get(material);if(own===undefined){kept.set(material,own={wet:{x:0,y:0,z:0,w:0},on:{x:0,y:1.7}});material.setVector4('wet',own.wet);material.setVector2('wetOn',own.on);}
  // Preserve packed snow+dry in shown[1] (4 * round(250 * snow * white) + dry) just like WetFigure!
  const f=shownOf(thing),v=own.wet;if(f===null){v.x=v.y=v.z=0;return;}
  v.x=f.shown[0];v.y=f.shown[1];v.z=f.shown[2];v.w=f.shown[4];own.on.x=f.y;own.on.y=Math.max(.5,f.tall);
 },
 /** How much the air still moves it: 1 dry .. 2/3 soaked. */
 swing:swingOf,
});
// the numbers lie with their material and go with it; Babylon reads them where they are, for every picture
const kept=new WeakMap();
