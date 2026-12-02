// 0.3's own map and battle music (2026-12-02, user: "지금 올린 버전으로 변경 … 디폴트는 변경본, 설정에서 이전 BGM선택하면
// 이전 BGM으로 … 엘레나 이외는 보스들도 일반 전투곡 사용"). Seven tracks the user made with ElevenLabs Music (paid plan) replace
// the manifest's music for the maps, combat and the two Elena phases; the setting "이전 음악" plays the manifest's again.
// The prologue has its own track too (user, 16:56: "프롤로그 곡도 반영 … 설정에서 기존 BGM 체크하면 기존걸로"): a screen score,
// chosen by screenScore(). The title, its download screen and the resume screen play Prayer of the Fallen Saint (the
// saint's theme, as before: the track the title shared with Elena's first phase) since 2026-12-02 21:53 (user: the
// earlier title track can no longer be used; "타이틀 쪽 1순위걸로 교체"). The earlier one stays under "이전 음악" until the
// user retires that option.
//
// Files (src/v03/audio/bgm, 32 kHz stereo mp3, LAME V1 about 190 kbps; the game's AudioContext runs at 32 kHz): each is one
// loop cut on the track's own beat grid from the 30 s source, tail cross-faded into head, with 0.25 s of the same material
// before and after, and plays between loop[0] and loop[1] (audio-beds.js). 40.4 MB of wav became 4.1 MB.
// The prologue (60 s, 11.5 MB of wav → 1.45 MB, the same encoding) plays its first 8 s once (intro) and then
// repeats the 52 s after them; its tail is cross-faded into the bar before the loop start, so the wrap lands on the downbeat.
// They ship with the 0.3 bundle (literal new URL, as sfx-extra.js) and are fetched only when first played;
// assets/audio.json (shared with 0.1/0.2) is untouched. Volumes match the old tracks' loudness in the game.
//
// Lifetime: the definitions are frozen module constants; decoded buffers live in AudioBeds' cache (two per channel,
// 48 MiB), the same as the manifest's music. The settings row is made with the settings dialog and goes with it; it
// keeps no listener in this module.
export const BGM_SET_KEY='moonforest:bgm-set:v1';
export const BGM_SETS=Object.freeze(['new','classic']);
export const V03_MUSIC=Object.freeze({
 v03_plains:Object.freeze({url:new URL('./audio/bgm/plains.mp3',import.meta.url).href,volume:0.184,loop:Object.freeze([0.25,27.678563]),decodedBytes:7160832,sampleRate:32000,channels:2}), // Dusk on the Plain (2026-12-02 18:07, replaces Fields Beyond the Ridge), four 6.86 s phrases = 27.43 s loop, 640008 bytes
 v03_village:Object.freeze({url:new URL('./audio/bgm/village.mp3',import.meta.url).href,volume:0.184,loop:Object.freeze([0.25,30.25]),decodedBytes:7824384,sampleRate:32000,channels:2}), // Lanterns Beyond the Gate, 30.00 s loop, 725976 bytes
 v03_forest:Object.freeze({url:new URL('./audio/bgm/forest.mp3',import.meta.url).href,volume:0.188,loop:Object.freeze([0.25,21.583813]),decodedBytes:5603328,sampleRate:32000,channels:2}), // Forest of Unease, 21.33 s loop, 461448 bytes
 v03_cave:Object.freeze({url:new URL('./audio/bgm/cave.mp3',import.meta.url).href,volume:0.288,loop:Object.freeze([0.25,21.08]),decodedBytes:5474304,sampleRate:32000,channels:2}), // Cave Of The Fallen Saint, 20.83 s loop, 506448 bytes
 v03_combat:Object.freeze({url:new URL('./audio/bgm/combat.mp3',import.meta.url).href,volume:0.343,loop:Object.freeze([0.25,25.964]),decodedBytes:6727680,sampleRate:32000,channels:2}), // Iron Oath March, 25.71 s loop, 649368 bytes
 v03_elena_saint:Object.freeze({url:new URL('./audio/bgm/elena-saint.mp3',import.meta.url).href,volume:0.316,loop:Object.freeze([0.25,25.36575]),decodedBytes:6571008,sampleRate:32000,channels:2}), // Prayer of the Fallen Saint, 25.12 s loop, 605160 bytes
 v03_elena_mourning:Object.freeze({url:new URL('./audio/bgm/elena-mourning.mp3',import.meta.url).href,volume:0.347,loop:Object.freeze([0.25,24.2495]),decodedBytes:6285312,sampleRate:32000,channels:2}), // Lament of the Fallen Saint, 24.00 s loop, 576648 bytes
 v03_prologue:Object.freeze({url:new URL('./audio/bgm/prologue.mp3',import.meta.url).href,volume:0.234,loop:Object.freeze([8,60]),intro:true,decodedBytes:15446016,sampleRate:32000,channels:2}), // Cathedral of Sleep, 8 s intro + 52 s loop
});
// The game's music key (or place) → the track that plays instead. Bosses other than Elena use the combat track.
export const V03_SCORE_MAP=Object.freeze({plains:'v03_plains',village:'v03_village',forest:'v03_forest',cave:'v03_cave',combat:'v03_combat',boss:'v03_combat',elena_saint:'v03_elena_saint',elena_mourning:'v03_elena_mourning'});
// Screen scores that have a track of their own in the new set (boot.js SCREEN_SCORE names the earlier one).
export const V03_SCREEN_SCORE=Object.freeze({boot:'v03_elena_saint',title:'v03_elena_saint',resume:'v03_elena_saint',opening:'v03_prologue'});
let value=null,storage=null,target=null,changed=null;
function read(){
 if(value)return value;
 try{storage??=globalThis.localStorage??null;const raw=storage?.getItem(BGM_SET_KEY);value=BGM_SETS.includes(raw)?raw:'new';}catch{value='new';}
 return value;
}
const send=()=>{try{target?.setScoreMap?.(read()==='classic'?null:V03_SCORE_MAP);}catch{/* music is optional */}};
// The score of a screen: the new set's own track if it has one, otherwise the earlier one (fallback).
export function screenScore(screen,fallback=null){return read()==='classic'?fallback:V03_SCREEN_SCORE[screen]??fallback;}
// store: where the choice is kept; api: the game's audio (addMusic, setScoreMap); onChange(set): after the player changes
// the set (boot.js asks for the current screen's score again). Registers the tracks and applies the choice.
export function setupBgm({store=null,api=null,onChange=null}={}){
 if(store)storage=store;value=null;target=api;changed=onChange;
 try{api?.addMusic?.(V03_MUSIC);}catch{/* music is optional */}
 send();
 return {get value(){return read();},dispose(){if(target===api){target=null;changed=null;}}};
}
export function bgmSet(){return read();}
export function setBgmSet(id){
 value=BGM_SETS.includes(id)?id:'new';
 try{storage?.setItem(BGM_SET_KEY,value);}catch{/* kept for this visit */}
 send();try{changed?.(value);}catch{/* music is optional */}return value;
}
// One row in the settings group "소리" (audio-mix.js mountAudioSettings makes the group; mount after it).
export function mountBgmSettings({doc,host,t}){
 const body=host?.querySelector('#v03-audio-settings .settings-section-body');
 if(!body||body.querySelector('[data-bgm-set]'))return null;
 const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const row=make('label','mf-a11y-row mf-bgm-row'),select=make('select','quality-select');select.setAttribute('data-bgm-set','');
 for(const [id,key] of [['new','settings.bgmNew'],['classic','settings.bgmClassic']]){const option=make('option','',t(key));option.value=id;if(id===read())option.selected=true;select.append(option);}
 select.addEventListener('change',()=>{setBgmSet(select.value);});
 row.append(make('span','',t('settings.bgm')),select);body.append(row);
 return {element:row,dispose(){row.remove();}};
}
