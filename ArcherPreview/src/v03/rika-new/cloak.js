// What the new Rika wears over her shoulders: nothing, the old one's purple cape as it lies on this body (page/src/cape.js), or the black one with fur and a hood (page/src/fur-cape/). One at most. The choice is
// the player's (wardrobe.js, in the character window), is kept from game to game and holds for every Rika that is drawn: the one who is played, her double in a dream, the one whom Elena meets. What is not worn
// is not even loaded.
// Both were made for the comparison page. Here they get what the game has besides: hour, weather and mist on their paint, the wind of the land, the weight of rain, the ground she stands on, and an end.
//  const cloak=createCloak({scene,world,rika,shadows,sheath,sword,ground,rain});   rain: what water does to the black one's paint (look/wet-cape.js WET_CAPE), or null.     cloak.update(dt): last of a frame, when everything of her stands; cloak.again(): the same picture drawn once more
// Lifetime: the body's (body.js): dispose() frees cloth, paint and pictures. `everybody` holds a cloak only from its making to its dispose().
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {characterAir} from '../../character-air.js';
import {CAPE_WIND_PRESETS} from '../cape-cloth-sim.js';
import {rikaClothOn} from '../rika-cloth-fast.js';

export const CLOAKS=Object.freeze(['none','purple','fur']),CLOAK_KEY='moonforest:rika-cloak:v1';
// LONGEST: nobody waits longer than this for a cape (ms).
const LONGEST=5000,NONE=Object.freeze([]),everybody=new Set(),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;let chosen=null;
const store=()=>{try{return (globalThis.window??globalThis).localStorage??null;}catch{return null;}};
/** The one that is chosen: ?cloak=none|purple|fur, else what was kept, else the black one with fur. */
export function cloakChoice(){
 if(chosen===null){let said=null;try{said=new URLSearchParams((globalThis.window??globalThis).location?.search??'').get('cloak');}catch{/* no address here */}if(!CLOAKS.includes(said))try{said=store()?.getItem(CLOAK_KEY)??null;}catch{/* no memory here */}chosen=CLOAKS.includes(said)?said:'fur';}
 return chosen;
}
/** Everybody who is drawn changes at once. */
export function chooseCloak(id){if(!CLOAKS.includes(id))return false;chosen=id;try{store()?.setItem(CLOAK_KEY,id);}catch{/* only for this game then */}for(const one of everybody)one.wear(id);return true;}
/** Tests only: read again. */
export const forgetCloak=()=>{chosen=null;};

// The purple cloth has wind by the names of cape-cloth-sim.js. On the comparison page it hangs in the light air of the village, and that is how it hangs on every map: with the wind that the old cape has on the
// plains it stood away from a woman who only stands there. Rain brings more, still no storm.
const CALM=CAPE_WIND_PRESETS.village,WINDS=Object.freeze({cave:CAPE_WIND_PRESETS.cave,clear:CALM,rain:Object.freeze({...CALM,windSpeed:1.7,gustiness:.42,flutterBoost:1.0})});
// The black cape has shaders of its own, whose colours are meant as they are seen. The light of the hour (character-air.js) and the mist of the map are laid on them as on everybody's paint.
const AIRY=`uniform vec4 characterAir;uniform vec4 fogNow;vec3 airy(vec3 c){vec3 l=pow(max(c,vec3(0.)),vec3(2.2));l=mix(vec3(dot(l,vec3(.2126,.7152,.0722))),l,characterAir.w)*characterAir.rgb;return pow(mix(l,fogNow.rgb,fogNow.a),vec3(1./2.2));}
`;
export function airText(fragment){
 const main=fragment.indexOf('void main()'),out=/gl_FragColor=vec4\((.*),1\.\);\}\s*$/s.exec(fragment.slice(fragment.lastIndexOf('gl_FragColor=')));if(main<0||!out)throw new Error('the black cape has another shader now');
 return fragment.slice(0,main)+AIRY+fragment.slice(main,fragment.lastIndexOf('gl_FragColor='))+'gl_FragColor=vec4(airy('+out[1]+'),1.);}';
}

export function createCloak({scene,world=null,rika,shadows=null,sheath=()=>null,sword=()=>null,ground=()=>0,rain=null}){
 const made={purple:null,fur:null},asked=new Set();let now='none',shown=true,disposed=false,beside=null,coming=null;
 // ---- the wind: the purple cloth knows a few kinds of weather by name (cape-cloth-sim.js); the black one moves by her own movements alone
 const air={id:'',heavy:1};
 const heavy=()=>scene.metadata?.wetSwing?.(rika.record.encounter.asset.skeletons?.[0])??1;
 function weather(sim){
  const state=scene.metadata?.v03Remaster,map=world?.mapId??state?.mapId??'',id=map==='witch-cave'?'cave':state?.weatherMode==='rain'||(state?.rainIntensity??0)>.25?'rain':'clear',h=heavy();
  if(id===air.id&&Math.abs(h-air.heavy)<.03)return;air.id=id;air.heavy=h;const p=WINDS[id];sim.setEnvironment({...p,windSpeed:p.windSpeed*h,flutterBoost:p.flutterBoost*h});
  }
 // ---- hour, weather, mist and rain on the black cape's paint: numbers of its materials, written in place
 // Cache characterAir + fogNow once per frame (renderId) instead of recomputing 9-10x across cloth, fur, hare, chain and 5 ink meshes.
 const tones=new Map(),from=new Vector3(),lin=v=>Math.pow(Math.max(0,v),2.2),cachedAir=[1,1,1,1],cachedFog=[0,0,0,0];let cachedRenderId=-1,cachedJoint=null;
 const paint={
  text(name,vertex,fragment){const [v,f]=rain?.text(name,vertex,fragment)??[vertex,fragment];return [v,airText(f)];},
  uniforms:['characterAir','fogNow',...rain?.uniforms??[]],
  bind(material,joint){
   rain?.bind(material,joint);let t=tones.get(material);if(!t){t={air:new Vector4(1,1,1,1),fog:new Vector4(0,0,0,0)};tones.set(material,t);material.setVector4('characterAir',t.air);material.setVector4('fogNow',t.fog);}
   const rid=scene.getRenderId?.()??-1;
   if(!rikaClothOn()||rid!==cachedRenderId||joint!==cachedJoint){
    cachedRenderId=rid;cachedJoint=joint;
    const a=characterAir(scene,joint);cachedAir[0]=a[0];cachedAir[1]=a[1];cachedAir[2]=a[2];cachedAir[3]=a[3];
    const eye=scene.activeCamera?.globalPosition;
    if(scene.fogEnabled&&scene.fogMode===3&&eye){rika.root.position.subtractToRef(eye,from);const c=scene.fogColor;cachedFog[0]=lin(c.r);cachedFog[1]=lin(c.g);cachedFog[2]=lin(c.b);cachedFog[3]=clamp((from.length()-scene.fogStart)/Math.max(.01,scene.fogEnd-scene.fogStart));}else cachedFog[3]=0;
   }
   t.air.copyFromFloats(cachedAir[0],cachedAir[1],cachedAir[2],cachedAir[3]);
   t.fog.copyFromFloats(cachedFog[0],cachedFog[1],cachedFog[2],cachedFog[3]);
  },
 };
 const MAKE={
  async purple(){const {createCape}=await import('./page/src/cape.js');return disposed?null:createCape({scene,rika,shadows,sheath});},
  async fur(){const {createFurCape}=await import('./page/src/fur-cape/index.js');return disposed?null:createFurCape({scene,rika,shadows,sheath,sword,ground,paint});},
 };
 function put(id,on){const c=made[id];if(!c||c.on===on)return;c.wear(on);
  // (it is shown when paint and program are there; she may have gone out of the picture meanwhile)
  if(on)void c.made?.whole?.then(()=>{if(!disposed)c.made?.node.setEnabled(c.on&&shown);});}
 const api={
  // what stands beside her that the black one must not hang through: fn(places, from which, how many) moves them (ride.js keep), or null
  set beside(fn){beside=fn;},
  /** What she wears has been made and can be drawn, or is not to be had: its script and its programs come beside her, on a first visit sometimes a second after her. Who opens a cover on her waits for it (main.js finish), five seconds at most; at once where there is nothing to wait for. */
  get hung(){return coming?Promise.race([coming,new Promise(done=>{setTimeout(done,LONGEST)?.unref?.();})]):Promise.resolve();},
  get worn(){return now;},get ready(){return now==='none'||!!made[now]?.made?.ready;},get cape(){return made[now]??null;},get meshes(){return made[now]?.made?.meshes??NONE;},
  wear(id){
   if(disposed||id===now||!CLOAKS.includes(id))return;now=id;for(const k in made)put(k,k===id);if(id==='none'||made[id]||asked.has(id))return;
   asked.add(id);coming=MAKE[id]().then(cape=>{if(!cape)return;if(disposed){cape.dispose();return;}made[id]=cape;put(id,now===id);return cape.made?.whole;}).catch(error=>console.warn('[new Rika] cloak',id,error)).finally(()=>asked.delete(id));
  },
  // she is in the picture or not
  show(on){shown=on;const m=made[now]?.made;if(m)m.node.setEnabled(on&&m.ready);},
  update(dt){const c=made[now];if(!c?.made?.ready)return;if(now==='purple'){weather(c.made.sim);c.update(dt);return;}c.made.env.beside=beside;c.update(dt);c.made.draw();},
  again(){if(now==='fur'&&made.fur?.made?.ready)made.fur.made.draw();},
  // somewhere else at once: it hangs at rest there
  rest(){made[now]?.rest();},
  dispose(){if(disposed)return;disposed=true;everybody.delete(api);for(const k in made){made[k]?.dispose();made[k]=null;}tones.clear();},
 };
 everybody.add(api);api.wear(cloakChoice());return api;
}
