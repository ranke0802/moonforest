// The game's swordsman in Node (NullEngine draws nothing), with or without the new Rika over her: two of them side by side, given the same keys, have to do the same to the last digit.
import {readFileSync,readdirSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,DynamicTexture,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {loadWarriorContainer,warriorConfig} from './warrior-rig.js';
import {bareCast,decoders} from './cast-rig.js';
import {buildPlayer,stepPlayers} from './new-rika-player.js';
import {readBinaryMapContainer} from '../../src/map-container.js';
import {setAnimationCompaction} from '../../src/animation-compaction.js';

const SHEATH=new URL('../../src/v03/models/props/warrior-scabbard-v2.glb',import.meta.url),FILES=new URL('../../public/assets/rika-r1/',import.meta.url);
// A scene that draws nothing. release(): with everything in it.
export function newRikaStage(){
 setAnimationCompaction(true);const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',Math.PI/2,1.3,5,new Vector3(0,1,0),scene);
 DynamicTexture.prototype.getContext=()=>null;const {document,window}=parseHTML('<html><head></head><body><main id="app"><canvas id="viewport"></canvas><div class="action-controls"><button id="attack-button"></button></div></main></body></html>');
 globalThis.document??=document;globalThis.window??=window;globalThis.matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 return {engine,scene,document,root:document.getElementById('app'),release(){scene.dispose();engine.dispose();}};
}
// Her files as they lie in public/assets/rika-r1/ (glb: another model file in place of the packed one). Once a process.
let opened=null;
export function newRikaFiles({glb=null}={}){
 return opened??=(async()=>{const files=await import('../../src/v03/rika-new/files.js');await decoders();
  await files.openRikaFiles({ahead:false,fetch:async at=>{const name=String(at).split('/').pop().split('?')[0];try{const bytes=readFileSync(new URL(name,FILES));return {ok:true,status:200,text:async()=>bytes.toString('utf8'),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};}catch{return {ok:false,status:404};}}});
  files.setModelLoader((scene,name)=>bareCast.load(scene,glb??new URL(readdirSync(FILES).find(f=>f===String(files.url(name)).split('/').pop()),FILES)));return files;})();
}
export const newRikaPlayer=(st,o={})=>buildPlayer(st,{load:loadWarriorContainer,config:warriorConfig(),files:newRikaFiles,sheath:scene=>readBinaryMapContainer(st.scene,readFileSync(SHEATH),'',{skipMaterials:true,fileName:'s.glb'}),...o});
export const newRikaStep=stepPlayers;
