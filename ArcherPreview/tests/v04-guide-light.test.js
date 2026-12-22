// The guide light's choice: always (default), only when needed, off (src/v03/guide-light-mode.js, story.js updateGuide).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {GUIDE_BRIEF,GUIDE_LIGHT_KEY,createGuideCue,guideLight,mountGuideLightSettings,setGuideLight,setupGuideLight} from '../src/v03/guide-light-mode.js';
import {createStory} from '../src/v03/story.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const run=(cue,seconds,mode,at,map,goal,distance=40,facing=1)=>{let level=0;for(let i=0;i<Math.round(seconds*60);i++)level=cue.update(1/60,mode,at,map,goal,distance,facing);return level;};

test('always is the default and is remembered; an unknown value falls back to it',()=>{
 const store=memory();assert.equal(setupGuideLight({store}),'always');
 setGuideLight('brief');assert.equal(store.getItem(GUIDE_LIGHT_KEY),'brief');assert.equal(setupGuideLight({store}),'brief');
 store.setItem(GUIDE_LIGHT_KEY,'x');assert.equal(setupGuideLight({store}),'always');
});

test('only when needed: after a map, a new goal and a long stand; it fades by itself',()=>{
 const cue=createGuideCue(),at={x:0,z:0};
 assert.ok(run(cue,.3,'brief',at,'village','npc:a')<1,'it comes in, not at once');
 assert.equal(run(cue,2,'brief',at,'village','npc:a'),1);
 let walked=0;const walk=(seconds,...rest)=>{let level=0;for(let i=0;i<seconds*60;i++){at.x=walked+=.05;level=cue.update(1/60,'brief',at,...rest);}return level;};
 assert.equal(walk(GUIDE_BRIEF.show+GUIDE_BRIEF.fadeOut,'village','npc:a',40,1),0,'gone after its time');
 assert.equal(walk(30,'village','npc:a',40,1),0,'and stays away while she walks on');
 assert.equal(walk(2,'village','npc:b',40,1),1,'a new goal brings it back');
 walk(GUIDE_BRIEF.show+3,'village','npc:b',40,1);
 assert.equal(walk(2,'great-plains','npc:b',40,1),1,'so does a new map');
 walk(GUIDE_BRIEF.show+3,'great-plains','npc:b',40,1);
 assert.equal(run(cue,GUIDE_BRIEF.idle-2,'brief',at,'great-plains','npc:b'),0);
 assert.equal(run(cue,4,'brief',at,'great-plains','npc:b'),1,'twenty seconds of standing still');
});

test('only when needed: not for a goal near by and in view, but for one behind; none without a goal',()=>{
 const at={x:0,z:0};
 assert.equal(run(createGuideCue(),3,'brief',at,'village','npc:a',6,1),0);
 assert.equal(run(createGuideCue(),3,'brief',at,'village','npc:a',6,-.8),1);
 assert.equal(run(createGuideCue(),3,'brief',at,'village',null,0,1),0);
 assert.equal(run(createGuideCue(),3,'always',at,'village',null,0,1),1,'always: it circles the player as before');
 assert.equal(run(createGuideCue(),3,'off',at,'village','npc:a'),0);
 const cue=createGuideCue();run(cue,2,'brief',at,'village','npc:a');cue.block();assert.equal(cue.level,0);assert.equal(run(cue,2,'brief',at,'village','npc:a'),1,'the time it had is kept through a talk');
});

function stage(ctx){
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const player={position:{x:0,z:0}},goal={x:0,z:60},seen={light:null,shows:0,paths:0};
 const camera={globalPosition:{x:0,y:4,z:-6},getTarget:()=>({x:player.position.x,y:1,z:player.position.z})};
 const world={scene:{isDisposed:false},mapId:'village',camera,terrain:{heightAt:()=>0},navigation:{free:()=>true,path(_from,to){seen.paths++;return [to];}}};
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null};
 const quest={id:'go',title:'Go',steps:[{id:'exit',type:'reach',map:'great-plains',text:'Exit'}]};
 const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content:{QUESTS:[quest],NPCS:[],ROUTES:{village:{'great-plains':goal}}},
  createGuide:()=>({show(x,y,z,_t,_m,strength){seen.light={x,z,strength};seen.shows++;},hide(){seen.light=null;},dispose(){}})});
 ctx.after(()=>{story.dispose();setGuideLight('always');});story.start();
 return {world,api,seen,player,frames:seconds=>{for(let i=0;i<seconds*60;i++)story.update(1/60,{ready:true,mapId:'village',character:'warrior-v3'});}};
}
test('in the game: off shows nothing and looks for no way; when needed it leads, then rests without searching',ctx=>{
 setGuideLight('off');const off=stage(ctx);off.frames(4);assert.equal(off.seen.shows,0);assert.equal(off.seen.paths,0);
 setGuideLight('brief');const brief=stage(ctx);brief.frames(3);
 assert.equal(brief.seen.light?.strength,1);assert.ok(brief.seen.light.z>2,'ahead on the way');
 brief.frames(GUIDE_BRIEF.show);assert.equal(brief.seen.light,null,'faded');
 const paths=brief.seen.paths;brief.frames(4);assert.equal(brief.seen.paths,paths,'no path search while it is away');
});
test('no light in a sparring with the ink shadow, whatever the choice',ctx=>{
 setGuideLight('always');const game=stage(ctx);game.frames(2);assert.ok(game.seen.light);
 game.world.villageDoppelganger={active:true};game.frames(.5);assert.equal(game.seen.light,null);
 game.world.villageDoppelganger.active=false;game.frames(2);assert.ok(game.seen.light);
});

test('the settings row stands with the display options once, in five languages',()=>{
 const {document}=parseHTML('<main id="app"><div class="settings-sections"><details class="settings-section"><div class="settings-display-options"></div></details></div></main>'),host=document.querySelector('.settings-sections');
 setGuideLight('brief');const row=mountGuideLightSettings({doc:document,host,t:k=>k}),select=host.querySelector('[data-guide-light]');
 assert.equal(select.querySelectorAll('option').length,3);assert.equal(mountGuideLightSettings({doc:document,host,t:k=>k}),null);
 Object.defineProperty(select,'value',{value:'off',configurable:true});select.dispatchEvent(new document.defaultView.Event('change'));assert.equal(guideLight(),'off');
 row.dispose();assert.equal(host.querySelector('[data-guide-light]'),null);setGuideLight('always');
 for(const lang of ['ko','en','ja','vi','zh']){const src=readFileSync(new URL(`../src/v03/locales/${lang}.js`,import.meta.url),'utf8');for(const key of ['guideLight','guideLightAlways','guideLightBrief','guideLightOff','guideLightNote'])assert.ok(src.includes(`'settings.${key}':`),lang+' '+key);}
});
