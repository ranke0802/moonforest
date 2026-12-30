// Rika blinks where her face is seen near: in a talk, in the cuts of chapter 1 (story.js), and as the one Elena meets at the cave's heart (party/party-fencer.js).
// Her model and its pictures stay as they are: the lids are a small sheet over her own face (scripts/cast-rig/castfaces/ 'rika', face-sheet.js), skinned as the
// face is, drawn only while an eye is not open or her mouth speaks (speak(seconds), user 2026-12-25); her face at rest is her own, not one pixel of it is the sheet's. In play and in a fight nothing of this runs: update() with on=false returns at once.
// Lifetime: the body's. The sheet is let go with the face it lies on, so a trip, a new game or another set of equipment leaves nothing behind.
import {createFaceSheet} from './face-sheet.js';
import {BLINK,createSpeech,lidAt} from './living-face.js';

export const HERO_FACE=Object.freeze({material:'V6_Face_Web_Colour',url:new URL('./models/cast-faces/rika.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/rika.js')});
// model: {meshes, transformNodes} of the warrior. Null for a body without her face.
export async function createHeroBlink({scene,model,spec=HERO_FACE,random=Math.random}){
 // Another body worn over this one (rika-new/): lids and mouth are that body's.
 if(model?.rikaNew)return model.rikaNew.face?.()??null;
 const skin=model?.meshes?.find(mesh=>mesh.material?.name===spec.material&&mesh.getTotalVertices?.()>0&&mesh.skeleton);if(!skin||skin.isDisposed())return null;
 let sheet=null,gone=null;
 try{
  const data=(await spec.data()).default;if(skin.isDisposed()||scene.isDisposed)return null;
  sheet=createFaceSheet({scene,nodes:model.transformNodes??[],skin,id:'rika',url:spec.url,data,group:'player'});if(!sheet)return null;
  gone=skin.onDisposeObservable.addOnce(()=>{sheet?.dispose();sheet=null;});
  await sheet.ready().catch(()=>{});
 }catch(error){console.warn('[MoonForest 0.4] hero lids',error);sheet?.dispose();sheet=null;return null;}
 const speech=createSpeech(random);let next=1+random()*2,t=-1,twice=false,shown=false,held=0;
 return {
  get sheet(){return sheet;},get stage(){return sheet?.stage??-1;},get skin(){return skin;},
  // body: her own living body (hero-life.js), which nods a little where a phrase of hers begins.
  // on: her face is in the picture; asleep: her eyes are shut; low: how far she has lowered them over something she looks at (hero-life.js).
  update(dt,on,asleep=false,low=0,body=null){
   if(!on){if(shown){shown=false;held=0;t=-1;sheet?.show(0);speech.start(0,sheet);sheet?.step(1);}return;}
   if(!sheet)return;shown=true;held+=((asleep?1:0)-held)*(1-Math.exp(-dt*7));if(!asleep&&held<.02)held=0;
   let shut=Math.max(held,low);
   if(t>=0){t+=dt;shut=Math.max(shut,lidAt(t));if(t>=BLINK.close+BLINK.shut+BLINK.open){t=-1;if(twice){twice=false;next=BLINK.again;}else{next=BLINK.wait+random()*BLINK.spread;twice=random()<BLINK.twice;}}}
   else if((next-=dt)<=0&&!asleep)t=0;
   sheet.show(shut);speech.step(dt,sheet);if(speech.beat){speech.beat=0;if(speech.phrased)body?.bow?.();}sheet.step(dt);
  },
  // Says something for so many seconds; 0: is silent. text: the line, whose own words her mouth says then (speech-line.js). Only while her face is in the picture (update with on).
  speak(seconds=0,text=null){if(sheet)speech.start(seconds,sheet,text);},get speaking(){return speech.on;},
  dispose(){speech.reset();if(gone&&!skin.isDisposed())skin.onDisposeObservable.remove(gone);gone=null;sheet?.dispose();sheet=null;},
 };
}
