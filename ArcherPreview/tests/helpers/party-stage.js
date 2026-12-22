// The two of chapter 2 on a bare map, with the shipped skeletons, clips and strokes and no paint (a NullEngine draws nothing).
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,DynamicTexture,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {setAnimationCompaction} from '../../src/animation-compaction.js';
import {createDirectCastWorld} from '../../src/v03/cast-direct.js';
import {createParty} from '../../src/v03/party/party.js';
import {createPartyBody} from '../../src/v03/party/party-body.js';
import {createPartyFencer} from '../../src/v03/party/party-fencer.js';
import {readStrokes} from '../../src/v03/party/party-strokes.js';
import {bareCast} from './cast-rig.js';
import {createWarriorRig,loadWarriorContainer,warriorConfig} from './warrior-rig.js';

export const strokeData=()=>JSON.parse(readFileSync(new URL('../../src/v03/data/party-strokes.json',import.meta.url),'utf8'));
export function bareStage(t){
 const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1,0),scene);
 t.mock.method(DynamicTexture.prototype,'getContext',()=>null);t.after(()=>{scene.dispose();engine.dispose();});
 return {engine,scene};
}
// Everything is made before the first frame of a visit: the preparation shares each frame's budget and nobody draws the next.
export async function partyStage(t,{battle={},options={}}={}){
 setAnimationCompaction(true);t.after(()=>setAnimationCompaction(false)); // as in the game (main.js)
 const {engine,scene}=bareStage(t),hero=await createWarriorRig(scene,'hero'),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),root=document.getElementById('app');
 const casters=new Set(),world={scene,mapId:'village',camera:scene.activeCamera,terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},shadows:{isReady:()=>true,addShadowCaster:mesh=>casters.add(mesh),removeShadowCaster:mesh=>casters.delete(mesh)}};
 const foe={active:true,radius:.45,world:{},brain:{hp:1e9,mode:'idle',hit:()=>true},actor:{position:new Vector3(0,0,3),rotation:new Vector3()}};
 const fight={encounters:[foe],combatCount:1,combat:{hp:90,maxHp:100},playerMaxHp:100,playerAlive:true,playerHp:90,...battle},controller={state:'idle',stamina:100,maxStamina:100,spendStamina:()=>true};
 const api={world,battle:fight,getPlayer:()=>hero.root,getController:()=>controller,playerModel:()=>hero.container,forwardYaw:()=>0,attackPower:()=>20};
 const loadFencer=more=>createPartyFencer({...more,load:async()=>loadWarriorContainer(scene),fetchJson:async()=>warriorConfig()});
 const party=createParty({api,doc:document,root,bodies:more=>createPartyBody({...more,makeWorld:(target,spec)=>createDirectCastWorld(target,spec,bareCast)}),fencer:loadFencer,strokes:async()=>readStrokes(strokeData()),sword:()=>null,...options});
 const frame=(state={playing:true,blocked:false,ready:true})=>{hero.animator.update(1/60);party.update(1/60,state);scene.onBeforeRenderObservable.notifyObservers(scene);};
 return {engine,scene,hero,document,root,casters,world,foe,battle:fight,controller,api,loadFencer,party,frame};
}
