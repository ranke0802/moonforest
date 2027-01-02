// (copied from the comparison page by sync.sh: do not change here)
// The line of ink round the new cape, as every figure of the game has one: as wide on the screen as her body's own (character-outlines.js, the hero's line). Black cloth would swallow it: so a thin light rim in the
// cloth's own cool grey-blue runs between the two, and shows where one fold hangs before another. Three light things make it, about ten thousand small triangles in all and no picture of the scene:
//  - the drawn sheet twice more, its corners moved outwards on the screen along their own way out and laid a little behind the cloth: its rounded edges and folds (first the rim, farther out and farther behind the ink);
//  - a ribbon along the cloth's cut edges, half rim, half ink, laid anew each picture from the same corners (Border): so neither can tremble by itself or come off;
//  - the locks of the fur, the brooch and the chain once more, each a line broader.
// Beyond 12 m there is none, and from 5 m on it grows into the cloth's own tone.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {CHARACTER_STYLE_DEFAULTS} from '../../../../../character-style-settings.js';
import {INK_FADE} from '../../../../../character-ink-shaders.js';
import {inkStrength} from '../../../../../ink-tone.js';
import {drawMergeCounts,drawMergeOn} from '../../../../draw-merge-fast.js';
import {FUR_PLACE} from './fur-paint.js';
export const INK=Object.freeze({share:1.15,rim:1.05,// widths of ink and rim, in lines of hers
 fold:.0055,out:.050,edge:.0016,// how far behind the cloth (m): a fold must hang so far before the next for its light line; the ink stays round the whole; at the cut edges both lie close to it
 full:5,none:12,// from how far off the line begins to fade, and where it ends (m)
 tone:[.185,.115,.120],hers:[.27,.165,.155],light:[.372,.408,.486],lining:[.545,.420,.455],fur:[.330,.215,.190],cloth:[.110,.118,.149],furFar:[.733,.647,.620]});
const v3=a=>`vec3(${a.map(v=>v.toFixed(3))})`,f=x=>x.toFixed(4);
// (before it stands index.js' own text PULL: world, viewProjection, eyeAt, pullBy(), before(): how far the cloth is drawn towards the eye. The lines are laid relative to that, whatever it is)
const HEAD=`uniform vec4 frame;uniform vec4 wide;varying float vFade;
// points of the screen a metre covers there; how many of them one line of hers is wide: her setting, the thickness of her hull, never less than the picture holds
float perMetre(float w){return length(vec3(viewProjection[0][1],viewProjection[1][1],viewProjection[2][1]))/frame.y/max(w,.001);}
float line(float w){return max(wide.z,wide.x+wide.y*perMetre(w));}
vec4 behind(vec3 at,float by){vec3 d=normalize(eyeAt-at);vec4 p=viewProjection*vec4(at,1.),q=viewProjection*vec4(at+d*by,1.);p.z=q.z/q.w*p.w;return p;}
// where the cloth itself is drawn, and so much farther back
vec4 under(vec3 at,vec3 n,float gap){vec4 w=vec4(at,1.),a=before(w,n,pullBy(at)),c=viewProjection*w,q=viewProjection*vec4(at-normalize(eyeAt-at)*gap,1.);a.z+=(q.z/q.w-c.z/c.w)*a.w;return a;}
// which way something points on the screen, in its points
vec2 onScreen(vec4 c,vec3 at,vec3 way){vec4 q=viewProjection*vec4(at+way*.004,1.);return (q.xy/q.w-c.xy/c.w)/frame.xy;}
vec2 unit(vec2 v){float l=length(v);return l>1e-5?v/l:vec2(0.);}
// small things (a lock, the brooch, the chain) keep their lines only while a point of the screen is small beside them: 1 near by, 0 from about 3 m on
float close(vec4 c){return 1.-smoothstep(.0013,.0028,1./perMetre(c.w));}
// wide.w: how strong the player wants every line (ink-tone.js); the rest is the cloth's own tone
float fades(vec3 at){return wide.w*(1.-smoothstep(${INK.full.toFixed(1)},${INK.none.toFixed(1)},distance(eyeAt,at)));}
`;
const CLOTH_VS=HEAD+`attribute vec3 position;attribute vec3 normal;attribute vec4 mark;varying float vRim;void main(){bool rim=gl_InstanceID>0;vec3 at=(world*vec4(position,1.)).xyz,d=normalize(eyeAt-at);vec4 c=viewProjection*vec4(at,1.);float l=line(c.w),r=l*${f(INK.rim)},s=rim?r:r+l*${f(INK.share)},n=dot(normal,d),e=smoothstep(.030,.006,mark.x),gap=rim?mix(${f(INK.fold)},${f(INK.edge)},e):mix(${f(INK.out)},${f(INK.edge*1.6)},e);
 // moved aside on a slope it would come out before the cloth: so much farther back
 gap+=s/perMetre(c.w)*min(9.,sqrt(max(0.,1.-n*n))/max(abs(n),.05));gl_Position=under(at,normal,gap);gl_Position.xy+=unit(onScreen(c,at,normal))*s*frame.xy*gl_Position.w;vRim=rim?1.:0.;vFade=fades(at);}`;
const CLOTH_FS=`precision highp float;uniform vec3 tone;varying float vRim;varying float vFade;void main(){gl_FragColor=vec4(mix(${v3(INK.cloth)},vRim>.5?${v3(INK.light)}:tone,vFade),1.);}`;
const EDGE_VS=HEAD+`attribute vec3 position;attribute vec3 normal;attribute vec3 along;attribute vec3 inner;attribute vec2 side;varying vec3 vE;void main(){vec3 at=(world*vec4(position,1.)).xyz,d=normalize(eyeAt-at);vec4 c=viewProjection*vec4(at,1.);float l=line(c.w),r=l*${f(INK.rim)},s=r+l*${f(INK.share)},n=dot(normal,d);
 vec2 a=unit(onScreen(c,at,along)),o=vec2(-a.y,a.x);if(dot(o,onScreen(c,at,inner))>0.)o=-o;gl_Position=under(at,normal,${f(INK.edge)});gl_Position.xy+=o*s*side.x*frame.xy*gl_Position.w;vE=vec3(side.x*s,r,n);vFade=fades(at);}`;
const EDGE_FS=`precision highp float;uniform vec3 tone;varying vec3 vE;varying float vFade;void main(){vec3 c=mix(vE.z>0.?${v3(INK.light)}:${v3(INK.lining)},tone,smoothstep(vE.y-.45,vE.y+.45,vE.x));gl_FragColor=vec4(mix(${v3(INK.cloth)},c,vFade),1.);}`;
const FUR_VS=HEAD+FUR_PLACE+`\nuniform vec4 head;\nattribute vec3 position;attribute vec3 edge;void main(){vec3 p,o,r;furPlace(position,edge,p,o,r);vec3 at=(world*vec4(p,1.)).xyz;vec4 c=viewProjection*vec4(at,1.);float l=line(c.w)*1.1;float clearFace=smoothstep(head.w*1.05,head.w*1.75,distance(at,head.xyz));float fp=min(pullBy(at),pullMost)*clearFace;/* from afar only the outermost locks have one: it lies so far behind that the roll covers the rest */gl_Position=behind(at,fp-mix(.0450,.0080,close(c)));gl_Position.xy+=unit(onScreen(c,at,o))*max(.5,l*soft.w*(.75+.5*fract(mark.w*7.7)))*frame.xy*gl_Position.w;vFade=fades(at)*(1.-.5*smoothstep(.0014,.0045,1./perMetre(c.w)));}`;
const HARE_VS=HEAD+`uniform float own;\nattribute vec3 position;attribute vec3 normal;uniform mat4 seat;void main(){vec3 at=(world*(seat*vec4(position,1.))).xyz,n=(seat*vec4(normal,0.)).xyz;vec4 c=viewProjection*vec4(at,1.);gl_Position=behind(at,pullBy(at)+own);vec2 o=onScreen(c,at,n);if(length(o)>.12*.004*perMetre(c.w))gl_Position.xy+=unit(o)*line(c.w)*close(c)*frame.xy*gl_Position.w;vFade=1.;}`;
// the chain: its ribbons are turned to the eye as index.js does it, and a line broader
const CHAIN_VS=HEAD+`uniform float own;\nattribute vec3 position;attribute vec3 normal;attribute vec2 mark;uniform float pixel;void main(){vec3 at=(world*vec4(position,1.)).xyz,d=eyeAt-at;float far=length(d);d/=far;vec4 c=viewProjection*vec4(at,1.);at+=normalize(cross(normal,d))*(max(.00095,far*pixel*.6)+line(c.w)*close(c)*.85*far*pixel)*mark.x;gl_Position=behind(at,pullBy(at)+own);vFade=1.;}`;
const ONE_FS='precision highp float;uniform vec3 tone;uniform vec3 far;varying float vFade;void main(){gl_FragColor=vec4(mix(far,tone,vFade),1.);}';
// ---- the cut edges as a ribbon: from the third row (above it lies the fur) down one front, along the hem, up the other. (The hood's own edges lie in the fur and on the cape: the line round the sheet goes round it.)
export function createBorder(sheet,from=2){
 const {C2,R2,P,N}=sheet,L=[];for(let r=from;r<R2-1;r++)L.push([r*C2,r*C2+1]);L.push([(R2-1)*C2,(R2-2)*C2+1]);for(let c=1;c<C2-1;c++)L.push([(R2-1)*C2+c,(R2-2)*C2+c]);L.push([R2*C2-1,(R2-1)*C2-2]);for(let r=R2-2;r>=from;r--)L.push([r*C2+C2-1,r*C2+C2-2]);
 const n=L.length,S=12,D=new Float32Array(n*2*S),side=new Float32Array(n*4),I=[];for(let i=0;i<n;i++){side[i*4+2]=1;if(i){const a=i*2-2;I.push(a,a+1,a+2,a+1,a+3,a+2);}}
 // for each place twice: where it is, the cloth's way out there, along the edge, into the cloth
 function follow(){for(let i=0;i<n;i++){const a=L[i][0]*3,b=L[i][1]*3,p=L[i?i-1:i][0]*3,q=L[i<n-1?i+1:i][0]*3,o=i*2*S;for(let e=0;e<3;e++){D[o+e]=D[o+S+e]=P[a+e];D[o+3+e]=D[o+S+3+e]=N[a+e];D[o+6+e]=D[o+S+6+e]=P[q+e]-P[p+e];D[o+9+e]=D[o+S+9+e]=P[b+e]-P[a+e];}}}
 return {n:n*2,stride:S,D,side,I:Uint16Array.from(I),follow};}
export function createInk({scene,node,black,fur,hare,bunny=null,chain,trim,sheet,own=null,pull,metal=[.007,.005],paint=null,joint=null}){// pull: index.js' text PULL; metal: how much more than the cloth it draws brooch and chain towards the eye (m): each line lies a little behind what it goes round
 const E=scene.getEngine(),dress=(q,name,vs,fs,attributes,uniforms)=>{const [V,F]=paint?.text(name,'precision highp float;'+pull+vs,fs)??['precision highp float;'+pull+vs,fs],m=new ShaderMaterial(name,scene,{vertexSource:V,fragmentSource:F},{attributes,uniforms:['world','viewProjection','eyeAt','nape','pullMost','frame','wide','tone','far',...uniforms,...paint?.uniforms??[]]});m.backFaceCulling=false;q.parent=node;q.material=m;q.isPickable=false;q.alwaysSelectAsActiveMesh=true;q.receiveShadows=false;q.metadata={characterStyleGroup:'player'};return q;};
 const again=(name,of)=>{const q=new Mesh(name,scene);of.geometry.applyToMesh(q);return q;};
 const cloth=dress(again('rika-cape-ink',black),'rika-cape-ink',CLOTH_VS,CLOTH_FS,['position','normal','mark'],[]);cloth.forcedInstanceCount=2;
 // the locks alone: the roll under them has no line of its own
 const F=trim.fur,tufts=new Mesh('rika-cape-fur-ink',scene);for(const k of ['position','mark','soft'])tufts.setVerticesBuffer(fur.getVertexBuffer(k));tufts.setVerticesBuffer(new VertexBuffer(E,F.O,'edge',false,false,3));tufts.setIndices(F.I.slice(F.roll));dress(tufts,'rika-cape-fur-ink',FUR_VS,ONE_FS,['position','mark','soft','edge'],['head','ring','sway']);
 const moon=dress(again('rika-cape-hare-ink',hare),'rika-cape-hare-ink',HARE_VS,ONE_FS,['position','normal'],['seat','own']);
 const pin=bunny?dress(again('rika-cape-bunny-ink',bunny),'rika-cape-bunny-ink',HARE_VS,ONE_FS,['position','normal'],['seat','own']):null;
 const chainActive=chain.isEnabled();
 const links=dress(again('rika-cape-chain-ink',chain),'rika-cape-chain-ink',CHAIN_VS,ONE_FS,['position','normal','mark'],['pixel','own']);if(!chainActive)links.setEnabled(false);
 const B=createBorder(sheet,sheet.from),hem=new Mesh('rika-cape-edge-ink',scene),data=new VertexBuffer(E,B.D,'position',true,false,B.stride,false,0,3);B.follow();hem.setVerticesBuffer(data);for(const [k,o] of [['normal',3],['along',6],['inner',9]])hem.setVerticesBuffer(new VertexBuffer(E,data._buffer,k,true,false,B.stride,false,o,3));hem.setVerticesBuffer(new VertexBuffer(E,B.side,'side',false,false,2));hem.setIndices(B.I);dress(hem,'rika-cape-edge-ink',EDGE_VS,EDGE_FS,['position','normal','along','inner','side'],[]);
 const meshes=[cloth,hem,tufts,moon,...(pin?[pin]:[]),links],baseMeshes=[cloth,hem,tufts],activeDetail=[moon,...(pin?[pin]:[]),...(chainActive?[links]:[])],frame=new Vector4(),wide=new Vector4(),c3=a=>new Color3(...a),hers=own?.metadata?.outlineTint??c3(INK.hers);
 for(const [q,t,z] of [[cloth,c3(INK.tone),INK.cloth],[hem,c3(INK.tone),INK.cloth],[tufts,c3(INK.fur),INK.furFar],[moon,hers,INK.hers],...(pin?[[pin,hers,INK.hers]]:[]),[links,hers,INK.hers]]){q.material.setColor3('tone',t);q.material.setColor3('far',c3(z));}
 moon.material.setFloat('own',metal[0]-.0045);if(pin)pin.material.setFloat('own',metal[0]-.0045);links.material.setFloat('own',metal[1]-.0012);let shown=true,detailShown=true;
 // follow: the cloth has moved; look: before each picture. seat: where the clasp sits; bunnySeat: where the chest bunny pin sits
 return {meshes,border:B,follow(){B.follow();data.updateDirectly(B.D,0);},look({eye,nape,pixel,seat,bunnySeat=null,most=.060,furMost=.008,head=null}){const m=seat.m,p=node.position,dist=Math.hypot(m[12]+p.x-eye.x,m[13]+p.y-eye.y,m[14]+p.z-eye.z),near=dist<INK.none+.8;
  // Clasp & bunny pin ink collapse to 0px offset (close(c)===0) behind opaque metal/enamel when (dist-0.25)*pixel >= 0.00285.
  const detail=near&&(!drawMergeOn()||(dist-.25)*pixel<.00285);
  if(near!==shown){shown=near;for(const q of baseMeshes)q.setEnabled(near);}
  if(detail!==detailShown){detailShown=detail;for(const q of activeDetail)q.setEnabled(detail);}
  if(!near)return;
  const s=E.getHardwareScalingLevel?.()||1;frame.copyFromFloats(2/E.getRenderWidth(),2/E.getRenderHeight(),0,0);wide.copyFromFloats((scene.metadata?.characterStyleSettings?.player?.outlineWidth??CHARACTER_STYLE_DEFAULTS.player.outlineWidth)/s,INK_FADE.hullMetres,INK_FADE.hullFloor,inkStrength());
  for(const q of detail?[...baseMeshes,...activeDetail]:baseMeshes){const t=q.material;paint?.bind(t,joint);t.setVector3('eyeAt',eye);t.setVector4('frame',frame);t.setVector4('wide',wide);t.setVector3('nape',nape);t.setFloat('pullMost',q===tufts?furMost:most);}
  if(head)tufts.material.setVector4('head',head);
  tufts.material.setArray4('ring',trim.ring);tufts.material.setArray4('sway',trim.sway);
  if(detail){moon.material.setMatrix('seat',seat);if(pin&&bunnySeat)pin.material.setMatrix('seat',bunnySeat);if(chainActive)links.material.setFloat('pixel',pixel);}
  else if(drawMergeOn())drawMergeCounts.capeInkSkipped+=activeDetail.length;}};}
