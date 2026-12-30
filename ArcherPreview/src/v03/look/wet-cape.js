// Rain and water on what is painted by shaders of its own and not by the figures' common paint (0.4, 2026-12-30): new Rika's cape of black cloth and light fur (her page's src/fur-cape/index.js).
//
// It gets the state of her who wears it, no noise and no picture: black cloth shows no more than that it is darker, from the shoulders down in soft tongues, and up to where the water stood; its hems dry last. Wet fur hangs, and its tufts part.
// Cloth stays as thick as it is; silver does not change. Dry, every pixel is as it was: all of this is multiplied by nothing.
// Whoever makes such a material takes `text` before he gives his shader away, adds `uniforms` to his list, and calls `bind` for each picture. The numbers lie with the material.
import {WHERE} from './wet.js';
import {shownOf,swingOf} from './wet-figures.js';

const W=WHERE,F=v=>{const s=String(+v.toFixed(5));return /[.e]/.test(s)?s:s+'.';};
// wet: how much rain has come down on her, how far that has dried, metres above her soles up to where water stood, how far that has dried. wetOn: how high her soles are in the world, how tall she is.
// The same numbers as for everybody (wet.js wetAt), without single drops: wool takes them slowly, and on black they are not to be seen. thin: how much sooner it dries; rag: metres the edge is off here.
const HERE=`uniform vec4 wet;uniform vec2 wetOn;
float wetHere(float y,float thin,float rag){
 if(wet.x+wet.z<=0.)return 0.;
 float h=y-wetOn.x,way=1.-h/wetOn.y,a=0.,g=wet.x*.70;
 if(wet.x>0.){
  a=smoothstep(-${F(W.ahead)},${F(W.behind)},(g-${F(W.begin)})*${F(W.creep)}+${F(W.from)}-way+4.*rag)*smoothstep(${F(W.begin-.09)},${F(W.begin+.13)},g);a=1.-(1.-a)*(1.-smoothstep(${F(W.through)},${F(W.done)},g));a*=mix(${F(W.first)},1.,smoothstep(.25,.9,g));
  if(wet.y>0.){float gone=min(1.,wet.y*.5),k=clamp(${F(W.dry)}+${F(W.below)}*way-thin+2.*rag,${F(W.soonest)},${F(W.last)});a*=(1.-smoothstep(k-${F(W.edge)},k+${F(W.edge)},gone*${F(W.end)}))*(1.-${F(W.pale)}*gone);}
 }
 if(wet.z>0.){float line=wet.z+rag;a=max(a,(1.-smoothstep(line-${F(W.line)},line+${F(W.line)},h))*mix(1.,${F(W.least)},smoothstep(line-${F(W.fade)},line,h))*(1.-smoothstep(${F(W.low)},${F(W.low+W.lowHem+.2)},wet.w)));}
 return a;
}
`;
const put=(text,before,what)=>{const i=text.lastIndexOf(before);if(i<0)throw new Error('the cape\'s shader has changed: '+before);return text.slice(0,i)+what+text.slice(i);};
// what stands before `main` in the fragment: after the precision, which has to come first
const ahead=(text,what)=>{const i=text.indexOf('void main()');if(i<0)throw new Error('no main in the cape\'s shader');return text.slice(0,i)+what+text.slice(i);};
const KINDS={
 // black cloth and its lining. vP: the place in the world; vM: metres from the cloth's edge, metres along it
 'rika-fur-cape':(vs,fs)=>[vs,put(ahead(fs,HERE),'gl_FragColor=',`{float wetC=wetHere(vP.y,-.20*(1.-smoothstep(.006,.05,vM.x)),.016*sin(vM.y*29.)+.010*sin(vM.y*71.+2.));c=mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.+.10*wetC)*(1.-.30*wetC);}`)],
 // light fur. mark: place along the ring, how far out (0 root .. 1 tip), across the lock (-1 .. 1), a lot of its own. Its place is reckoned before the matrix: there the tips sink
 'rika-cape-fur':(vs,fs)=>[
  put(ahead(vs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;'),HERE),'vec4 w=world*vec4(p,1.);','vWet=wetHere((world*vec4(p,1.)).y,0.,0.);p.y-=.011*vWet*mark.y*mark.y;'),
  put(fs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;'),'gl_FragColor=','col=mix(col,LINE,.42*vWet*(1.-smoothstep(.10,.42,1.-abs(q)))*smoothstep(.12,.45,t));col*=1.-vWet*(.17+.15*fract(lot*5.3));')],
};
export const WET_CAPE=Object.freeze({
 uniforms:Object.freeze(['wet','wetOn']),
 /** The shader of one of its parts with the wet in it; parts that do not change with water come back as they are. */
 text(name,vertex,fragment){return KINDS[name]?.(vertex,fragment)??[vertex,fragment];},
 /** For each picture. thing: a joint of hers, her skeleton or a mesh of hers. */
 bind(material,thing){
  let own=kept.get(material);if(own===undefined){kept.set(material,own={wet:{x:0,y:0,z:0,w:0},on:{x:0,y:1.7}});material.setVector4('wet',own.wet);material.setVector2('wetOn',own.on);}
  // (the snow on her comes with the second number: wet-figures.js show)
  const f=shownOf(thing),v=own.wet;if(f===null){v.x=v.z=0;return;}
  v.x=f.shown[0];v.y=f.shown[1]%4;v.z=f.shown[2];v.w=f.shown[4];own.on.x=f.y;own.on.y=Math.max(.5,f.tall);
 },
 /** How much the air still moves it: 1 dry .. 2/3 soaked. */
 swing:swingOf,
});
// the numbers lie with their material and go with it; Babylon reads them where they are, for every picture
const kept=new WeakMap();
