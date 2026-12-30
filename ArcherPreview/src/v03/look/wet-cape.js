// Rain and water on what is painted by shaders of its own and not by the figures' common paint (0.4, 2026-12-30): new Rika's cape of black cloth and light fur (her page's src/fur-cape/index.js).
//
// It gets the state of her who wears it, no noise and no picture: black cloth shows no more than that it is darker, from the shoulders down and evenly, and up to where the water stood. Wet fur hangs, and its tufts part.
// Cloth stays as thick as it is; silver does not change. Dry, every pixel is as it was: all of this is multiplied by nothing.
// Whoever makes such a material takes `text` before he gives his shader away, adds `uniforms` to his list, and calls `bind` for each picture. The numbers lie with the material.
import {WHERE} from './wet.js';
import {shownOf,swingOf} from './wet-figures.js';

const W=WHERE,F=v=>{const s=String(+v.toFixed(5));return /[.e]/.test(s)?s:s+'.';};
// wet: how far the rain is down, how far that has dried, metres above her soles up to where water stood, how far that has dried. wetOn: how high her soles are in the world, how tall she is.
// The same numbers as for everybody (wet.js wetAt), without the slow waves. up: how much a place faces up; thin: how much sooner it dries; rag: metres the water's edge is off here.
const HERE=`uniform vec4 wet;uniform vec2 wetOn;
float wetHere(float y,float up,float thin,float rag){
 if(wet.x+wet.z<=0.)return 0.;
 float h=y-wetOn.x,way=1.-h/wetOn.y,a=0.;
 if(wet.x>0.){
  float ask=max(${F(W.soft)},${F(W.start)}+${F(W.way)}*way-${F(W.up)}*up);
  a=smoothstep(ask-${F(W.soft)},ask+${F(W.soft)},wet.x)*mix(${F(W.front)},1.,smoothstep(${F(W.rest)}+${F(W.late)}*way,${F(W.full)}+${F(W.late)}*way,wet.x));
  if(wet.y>0.){float from=max(${F(W.edge)},min(${F(W.end-W.edge)},${F(W.first)}+${F(W.below)}*way-thin));a*=1.-smoothstep(from-${F(W.edge)},from+${F(W.edge)},wet.y*${F(W.end)});}
 }
 if(wet.z>0.){float line=wet.z*(1.-${F(W.sink)}*wet.w)+rag,soft=.018+${F(W.airy)}*wet.w;a=max(a,(1.-smoothstep(line-soft,line+soft,h))*(1.-smoothstep(${F(W.gone)},${F(W.gone+.25)},wet.w)));}
 return a;
}
`;
const put=(text,before,what)=>{const i=text.lastIndexOf(before);if(i<0)throw new Error('the cape\'s shader has changed: '+before);return text.slice(0,i)+what+text.slice(i);};
// what stands before `main` in the fragment: after the precision, which has to come first
const ahead=(text,what)=>{const i=text.indexOf('void main()');if(i<0)throw new Error('no main in the cape\'s shader');return text.slice(0,i)+what+text.slice(i);};
const KINDS={
 // black cloth and its lining. vP: the place in the world; vM: metres from the cloth's edge, metres along it
 'rika-fur-cape':(vs,fs)=>[vs,put(ahead(fs,HERE),'gl_FragColor=',`{float wetC=wetHere(vP.y,0.,.09*(1.-smoothstep(.02,.16,vM.x)),.016*sin(vM.y*29.)+.010*sin(vM.y*71.+2.));c=mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.+.10*wetC)*(1.-.30*wetC);}`)],
 // light fur. mark: place along the edge, how far out (0 root .. 1 tip), 0 the rim of a tuft .. 1 its ridge, a lot of its own
 'rika-cape-fur':(vs,fs)=>[
  put(ahead(vs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;'),HERE),'gl_Position=','vWet=wetHere((world*vec4(p,1.)).y,.4,0.,0.);p.y-=.011*vWet*mark.y*mark.y;'),
  put(fs.replace('varying vec3 vA;','varying vec3 vA;varying float vWet;'),'gl_FragColor=','c=mix(c,LINE,.42*vWet*(1.-smoothstep(.10,.42,vA.y))*smoothstep(.12,.45,t));c*=1.-vWet*(.17+.15*vA.z);')],
};
export const WET_CAPE=Object.freeze({
 uniforms:Object.freeze(['wet','wetOn']),
 /** The shader of one of its parts with the wet in it; parts that do not change with water come back as they are. */
 text(name,vertex,fragment){return KINDS[name]?.(vertex,fragment)??[vertex,fragment];},
 /** For each picture. thing: a joint of hers, her skeleton or a mesh of hers. */
 bind(material,thing){
  let own=kept.get(material);if(own===undefined){kept.set(material,own={wet:{x:0,y:0,z:0,w:0},on:{x:0,y:1.7}});material.setVector4('wet',own.wet);material.setVector2('wetOn',own.on);}
  const f=shownOf(thing),v=own.wet;if(f===null){v.x=v.z=0;return;}
  v.x=f.shown[0];v.y=f.shown[1];v.z=f.shown[2];v.w=f.shown[4];own.on.x=f.y;own.on.y=Math.max(.5,f.tall);
 },
 /** How much the air still moves it: 1 dry .. 2/3 soaked. */
 swing:swingOf,
});
// the numbers lie with their material and go with it; Babylon reads them where they are, for every picture
const kept=new WeakMap();
