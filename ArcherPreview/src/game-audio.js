import { AudioBeds } from './audio-beds.js';
import {bossMusicContext,availableBossMusic} from './boss-music.js';
import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';
import {readMapManifest} from './map-manifests.js';
const DEFAULTS={volume:.55,priority:2,cooldown:.055};
const AUDIO_BUSES=Object.freeze(['music','ambience','sfx']);
const SETTINGS={
 foot_0:{volume:.19,priority:0,cooldown:.12},foot_1:{volume:.19,priority:0,cooldown:.12},foot_2:{volume:.19,priority:0,cooldown:.12},
 ui_click:{volume:.24,priority:0,cooldown:.1},ui_open:{volume:.28,priority:0},ui_back:{volume:.28,priority:0},
 death:{volume:.65,priority:4,cooldown:2},victory:{volume:.5,priority:3,cooldown:2},
 boss_warning:{volume:.33,cooldown:1.2},boss_appear:{volume:.48,priority:3},
 slash:{volume:.5},slash_heavy:{volume:.7},block:{volume:.75,priority:3},parry:{volume:.65,priority:3},
 boss_hit:{volume:.8,priority:3,cooldown:.045},player_hit:{volume:.75,priority:3},land:{volume:.78,priority:3},
 critical:{volume:.35,cooldown:.12},heal_tick:{volume:.16,cooldown:.3},charge_ready:{volume:.28,cooldown:.5},
 low_health:{volume:.3,priority:3,cooldown:5},
};

// Some decoders (Safari's) hand out the silence an mp3 begins with, 25 to 50 ms: a blow would be heard that much after it is seen.
// Seconds of nothing at the start of a decoded effect, at most .08; a buffer that cannot be read has none.
export function silentLead(buffer,quiet=.001){
  const row=buffer?.getChannelData?.(0),rate=buffer?.sampleRate;if(!row||!(rate>0))return 0;
  const most=Math.min(row.length,Math.round(rate*.08));let i=0;while(i<most&&Math.abs(row[i])<quiet)i++;
  return i>=most?0:Math.max(0,i/rate-.001);
}

// Liveness guard: seconds the output stays up after the last painted frame, its fade, and
// how often a beat is written to the audio clock at most.
export const GUARD_HOLD=3,GUARD_FADE=.4,GUARD_BEAT=.5;
export class GameAudio {
  constructor({contextFactory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)({latencyHint:'interactive',sampleRate:32000}),fetcher=null,maxVoices=12,manifestUrl,audioSession=globalThis.navigator?.audioSession,now=()=>Date.now(),loadTimeoutMs=20000,retryDelayMs=5000,timers}={}){
    this.customFetcher=typeof fetcher==='function';
    this.contextFactory=contextFactory;this.fetcher=this.customFetcher?fetcher:(...args)=>fetch(...args);this.maxVoices=maxVoices;
    this.buffers=new Map();this.variants=new Map();this.variantIndex=new Map();this.voices=new Set();this.lastPlayed=new Map();this.listener={x:0,z:0};this.seed=27183;
    this.musicWanted=false;this.beds=new AudioBeds(this);this.environment=null;this.combatMode=null;this.combatHeld=false;this.bossTheme=null;
    // An edition's own score (0.3, 2026-12-02): place is the map as the score map names it ('plains' shares the
    // village's manifest music), scoreMap {manifest key or place: added music key} or null (the manifest's music).
    this.place=null;this.scoreMap=null;
    // Sound settings (0.3, 2026-12-02): music, ambience and effects each through its own gain under the master.
    this.mix={all:true,music:true,ambience:true,sfx:true};this.buses=null;
    this.manifestUrl=manifestUrl;
    this.audioSession=audioSession;this.now=now;this.resumeAttempts=0;this.resumePending=null;this.gestureCleanup=null;
    this.suspended=false;this.requestedSuspended=false;this.starved=false;this.liveGuard=false;this.guard=null;this.beatAt=-Infinity;this.sfxMuted=false;this.score=null;this.pendingScore=null;this.played=0;this.dropped=0;this.failed=0;this.peakVoices=0;this.disposed=false;
    this.loadTimeoutMs=loadTimeoutMs;this.retryDelayMs=retryDelayMs;this.timers=timers;this.audioGeneration=0;this.audioLifetimes=new Set();this.sfxSources=new Map();this.sfxDecodeJobs=new Set();this.sfxLoading=null;
    // Cues added by an edition at run time (addSounds) and the looping voices started by loop().
    this.extraSounds=new Map();this.loops=new Map();this.loopWanted=new Map();
    // Other recordings (0.4, v03/sfx-new.js): recordings() gives {cue:{url:'…' or ['…'], loop?, volume?…}}. It is asked for with the first
    // gesture, beside the manifest and before any effect is fetched: of a cue's two recordings only the one that plays is ever on the line.
    this.recordings=null;this.recorded=new Map();this.leads=new WeakMap();
  }
  bindUnlock(target){
    this.gestureCleanup?.();
    const types=['pointerdown','pointerup','touchend','click','keydown'],listener=()=>this.unlock();
    for(const type of types)target.addEventListener(type,listener,{capture:true,passive:true});
    this.gestureCleanup=()=>{for(const type of types)target.removeEventListener(type,listener,true);this.gestureCleanup=null;};
    return this.gestureCleanup;
  }
  // Liveness guard (audio-liveness.js, 0.3). The output passes through one more gain whose
  // fade to silence is always scheduled GUARD_HOLD seconds ahead on the audio clock. beat()
  // (called from painted frames) pushes it back; a page that stops painting, even one whose
  // main thread is stuck and can run no handler, goes quiet by itself.
  enableLiveGuard(){
    if(this.liveGuard)return;this.liveGuard=true;
    if(this.context&&this.master&&!this.guard){try{this.master.disconnect();}catch{}this.wireGuard();}
  }
  wireGuard(){
    const context=this.context;
    if(!context?.createGain){this.master.connect(context.destination);return;}
    this.guard=context.createGain();this.guard.gain.value=1;this.master.connect(this.guard);this.guard.connect(context.destination);this.beatAt=-Infinity;this.beat();
  }
  beat(){
    const context=this.context,gain=this.guard?.gain;
    if(!gain||context.state!=='running')return;
    const at=context.currentTime;
    if(at-this.beatAt<GUARD_BEAT)return;
    this.beatAt=at;
    try{gain.cancelScheduledValues(at);gain.setValueAtTime(1,at);gain.setValueAtTime(1,at+GUARD_HOLD);gain.linearRampToValueAtTime(0,at+GUARD_HOLD+GUARD_FADE);}catch{/* the watchdog still suspends the context */}
  }
  // The page is not painting (audio-liveness.js): suspend whatever the game asked for, and
  // hand the "playback" session back so the system does not keep the page alive for it.
  setStarved(value){
    value=!!value;if(this.starved===value)return;this.starved=value;
    if(value)this.releaseAudioSession();
    this.applySuspended(this.requestedSuspended||value);
  }
  releaseAudioSession(){
    try{if(this.audioSession&&this.previousSessionType!==undefined&&this.audioSession.type==='playback')this.audioSession.type=this.previousSessionType||'auto';}catch{}
  }
  selectAudioSession(){
    // Safari's default Web Audio session may be silent with the hardware mute
    // switch. Request playback for this user-started music/effects session.
    try{if(this.audioSession){this.previousSessionType??=this.audioSession.type;if(this.audioSession.type!=='playback')this.audioSession.type='playback';}}catch{}
  }
  makeContext(){
    this.context=this.contextFactory();this.master=this.context.createGain();this.master.gain.value=this.mix.all===false?0:.75;this.guard=null;this.beatAt=-Infinity;
    if(this.liveGuard)this.wireGuard();else this.master.connect(this.context.destination);
    this.buses={};for(const kind of AUDIO_BUSES){const bus=this.context.createGain();bus.gain.value=this.mix[kind]===false?0:1;bus.connect(this.master);this.buses[kind]=bus;}
    const context=this.context;
    this.contextStateChanged=()=>{if(!this.disposed&&this.context===context&&context.state==='running'&&!this.suspended){this.beatAt=-Infinity;this.beat();this.syncMusic();this.startWantedLoops();}};
    context.addEventListener?.('statechange',this.contextStateChanged);
    // A one-frame silent source is started in the same gesture as resume,
    // rather than waiting for the first downloaded sound to unlock the route.
    if(context.createBuffer){const source=context.createBufferSource();source.buffer=context.createBuffer(1,1,context.sampleRate||32000);source.connect(this.master);source.onended=()=>{source.disconnect();source.buffer=null;if(this.primer===source)this.primer=null;};source.start();this.primer=source;}
  }
  resumeContext({gesture=false}={}){
    const context=this.context;if(!context||context.state==='closed'||this.suspended||this.disposed)return Promise.resolve();
    if(context.state==='running'){this.beatAt=-Infinity;this.beat();this.syncMusic();this.startWantedLoops();return Promise.resolve();}
    // A fresh trusted tap must be able to retry a WebKit resume promise which
    // never settled. Automatic visibility updates still share one request.
    if(this.resumePending&&!gesture)return this.resumePending;
    this.selectAudioSession();this.resumeAttempts++;
    let pending;try{pending=Promise.resolve(context.resume());}catch{this.failed++;return Promise.resolve();}
    const settled=pending.then(()=>{if(this.disposed||this.context!==context)return;if(this.suspended&&context.state==='running')context.suspend().catch(()=>{});else if(context.state==='running'){this.beatAt=-Infinity;this.beat();this.syncMusic();this.startWantedLoops();}},()=>{if(!this.disposed)this.failed++;}).finally(()=>{if(this.resumePending===settled)this.resumePending=null;});
    this.resumePending=settled;return settled;
  }
  unlock(){
    if(this.disposed||this.suspended)return;
    try{
      this.selectAudioSession();
      if(!this.context)this.makeContext();
      const resumed=this.resumeContext({gesture:true});
      // Fetch/decode must not be held hostage by a pending iOS resume promise.
      if(!this.loading)this.loading=this.preload();else this.loadSoundEffects();
      this.beds.retryFailed();this.selectBed();this.syncMusic();return resumed;
    }catch{this.failed++;}
  }
  async preload(){
    const generation=++this.audioGeneration,context=this.context,lifetime=this.loadLifetime('audio-manifest');
    const other=this.recordings?Promise.resolve().then(()=>this.recordings()).catch(()=>null):null;
    try{
      const manifestUrl=this.manifestUrl||new URL(`${import.meta.env?.BASE_URL??'/'}assets/audio.json`,globalThis.location.href);
      // Start I/O in the trusted gesture, even when WebKit resume never settles.
      let manifest;
      if(this.customFetcher){
        const response=await lifetime.wait(this.fetcher(manifestUrl,{cache:'no-cache',signal:lifetime.signal}));if(!response.ok)throw new Error('audio manifest');
        manifest=await lifetime.wait(response.json());
      }else{
        manifest=await lifetime.wait(readMapManifest(manifestUrl,{signal:lifetime.signal,timeoutMs:this.loadTimeoutMs,timers:this.timers}));
      }
      if(other)this.takeRecordings(await lifetime.wait(other));
      this.checkAudioLoad(generation,context,lifetime);this.closeLoadLifetime(lifetime);
      const {sounds}=manifest;this.cueSettings=manifest.cueSettings;this.beds.configure(this.recorded.size?{...manifest,ambience:this.recordedBeds(manifest.ambience)}:manifest,manifestUrl);this.resolvedManifestUrl=manifestUrl;
      if(this.pendingScore){const pending=this.pendingScore;this.pendingScore=null;this.setScore(pending.key,pending.fade);}
      this.selectBed();
      this.sfxSources.clear();
      for(const [name,paths] of Object.entries(sounds))this.setSources(name,this.recorded.get(name)?.url??paths,manifestUrl);
      for(const [name,entry] of this.extraSounds)this.addSource(name,entry.url);
      const soundsLoading=this.loadSoundEffects();
      // A stalled effect must not hold the selected map's music/ambience hostage.
      // AudioBeds still owns suspension, map selection and stale-load checks.
      this.beds.ready=true;this.syncMusic();
      await soundsLoading;
    }catch(error){lifetime.abort(error);if(!this.disposed&&this.audioGeneration===generation){this.failed++;this.loading=null;}}
    finally{this.closeLoadLifetime(lifetime);}
  }
  loadLifetime(stage){const lifetime=new MapLoadLifetime({timeoutMs:this.loadTimeoutMs,timers:this.timers,stage});this.audioLifetimes.add(lifetime);return lifetime;}
  closeLoadLifetime(lifetime){lifetime.close();this.audioLifetimes.delete(lifetime);}
  checkAudioLoad(generation,context,lifetime){
    if(this.disposed||generation!==this.audioGeneration||this.context!==context||context?.state==='closed')lifetime.abort(mapLoadAbortError());lifetime.check();
  }
  // Cues an edition adds at run time (0.3: src/v03/sfx-extra.js), outside assets/audio.json:
  // {name:{url,volume,priority,cooldown}}. Loaded like the manifest's effects, kept across a
  // manifest reload, and their settings join play()'s. Nothing is fetched until the manifest is in.
  addSounds(entries){
    let added=false;
    for(const [name,entry] of Object.entries(entries??{})){
      if(!entry?.url||this.extraSounds.has(name))continue;
      this.extraSounds.set(name,entry);added=true;
      if(this.resolvedManifestUrl)this.addSource(name,entry.url);
    }
    if(added&&this.resolvedManifestUrl)this.loadSoundEffects();
    return added;
  }
  // The files of a cue, one key for each (they take turns); a file two cues share is read once.
  setSources(name,paths,base){
    const variants=(Array.isArray(paths)?paths:[paths]).map((path,i)=>({key:i?`${name}_${i}`:name,path}));
    this.variants.set(name,variants.map(v=>v.key));for(const v of variants){const url=new URL(v.path,base).href;let source=this.sfxSources.get(url);if(!source){source={url,keys:[],status:'new',retryAt:0};this.sfxSources.set(url,source);}source.keys.push(v.key);}
  }
  // The table of recordings is in: what has a volume of its own is a cue nobody else names (its settings join play()'s), the rest stands in for a file.
  takeRecordings(table){
    this.recorded.clear();
    for(const [name,entry] of Object.entries(table??{})){
      const url=[entry?.url].flat().filter(Boolean);if(!url.length)continue;
      this.recorded.set(name,{...entry,url});if(entry.volume!==undefined&&!this.extraSounds.has(name))this.extraSounds.set(name,{...entry,url:url[0]});
    }
  }
  recordedBeds(beds){return Object.fromEntries(Object.entries(beds??{}).map(([name,bed])=>{const own=this.recorded.get(name);return [name,own?{...bed,...own,url:own.url[0]}:bed];}));}
  // The recording the table has for a sound that is not one of the manifest's cues (the horse, the rain, the dots of a talk), or null.
  fileOf(name){return this.recorded.get(name)?.url[0]??null;}
  addSource(name,url){
    const own=this.recorded.get(name)?.url;if(own){this.setSources(name,own,url);return;}
    if(!this.variants.has(name))this.variants.set(name,[name]);
    let source=this.sfxSources.get(url);if(!source){source={url,keys:[],status:'new',retryAt:0};this.sfxSources.set(url,source);}
    if(!source.keys.includes(name))source.keys.push(name);
  }
  // A cue that repeats until stopLoop(name) (0.3: the forge's fire). One voice per cue: a
  // second call while it plays does nothing. Returns whether it plays.
  loop(name,{volume=1}={}){
    const playing=this.loops.get(name);if(playing&&!playing.cleaned)return true;
    this.loops.delete(name);
    const buffer=this.buffers.get(name);
    // Not decoded yet (Astra 0017), or the output is paused or not running yet (Astra 0018): it starts once both
    // are ready, unless stopLoop came first. Pausing the output (applySuspended -> stopVoices) drops the wish.
    if(!buffer||this.suspended||this.sfxMuted||this.context?.state!=='running'){this.loopWanted.set(name,volume);return false;}
    this.loopWanted.delete(name);
    const settings={...DEFAULTS,...this.cueSettings?.[name],...this.extraSounds.get(name),...SETTINGS[name]};
    const voice=this.startEffectVoice(buffer,{volume:settings.volume*volume,priority:settings.priority,loop:true});
    if(!voice)return false;
    this.loops.set(name,voice);return true;
  }
  // Loops asked for while the output was not running start now (resume settled, statechange to running).
  startWantedLoops(){
    if(!this.loopWanted.size||this.suspended||this.sfxMuted||this.context?.state!=='running')return;
    for(const [name,volume] of [...this.loopWanted])if(this.buffers.has(name))this.loop(name,{volume});
  }
  stopLoop(name){const wanted=this.loopWanted.delete(name),voice=this.loops.get(name);if(!voice)return wanted;this.loops.delete(name);voice.stop();return true;}
  // 0.4 (2026-12-30): the effects (56 files, 3.2 MB) wait while the first map's files are on the line. Nothing plays before the map stands.
  holdEffects(value){const was=this.effectsHeld;this.effectsHeld=!!value;if(was&&!value&&this.resolvedManifestUrl)this.loadSoundEffects();}
  loadSoundEffects(){
    if(this.disposed||this.effectsHeld||!this.context||this.context.state==='closed'||this.sfxLoading)return this.sfxLoading;
    const queue=[...this.sfxSources.values()].filter(source=>source.status==='new'||source.status==='failed'&&this.now()>=source.retryAt);
    if(!queue.length)return;
    const generation=this.audioGeneration,context=this.context;
    const pending=Promise.all(Array.from({length:3},async()=>{while(queue.length&&!this.disposed&&this.audioGeneration===generation){
      const source=queue.shift(),lifetime=this.loadLifetime('audio-effect');source.status='loading';
      try{
        this.checkAudioLoad(generation,context,lifetime);
        const response=await lifetime.wait(this.fetcher(source.url,{cache:'force-cache',signal:lifetime.signal}),{onLate:response=>response.body?.cancel().catch(()=>{})});if(!response.ok)throw new Error('audio effect');
        const bytes=await lifetime.wait(response.arrayBuffer());this.checkAudioLoad(generation,context,lifetime);
        // Native decode cannot be interrupted. Do not accumulate new native
        // decodes after timed-out calls; late results have no publication path.
        if(this.sfxDecodeJobs.size>=3)throw new Error('Audio decoder is still busy');
        const decode=Promise.resolve(context.decodeAudioData(bytes));this.sfxDecodeJobs.add(decode);
        decode.then(()=>this.sfxDecodeJobs.delete(decode),()=>this.sfxDecodeJobs.delete(decode));
        const buffer=await lifetime.wait(decode);this.checkAudioLoad(generation,context,lifetime);
        const lead=silentLead(buffer);if(lead)this.leads.set(buffer,lead);
        for(const key of source.keys){this.buffers.set(key,buffer);if(this.loopWanted.has(key))this.loop(key,{volume:this.loopWanted.get(key)});}source.status='loaded';
      }catch(error){
        lifetime.abort(error);
        if(!this.disposed&&this.audioGeneration===generation){source.status='failed';source.retryAt=this.now()+this.retryDelayMs;this.failed++;}
      }finally{this.closeLoadLifetime(lifetime);}
    }})).finally(()=>{
      if(this.sfxLoading!==pending)return;
      this.sfxLoading=null;
      // Sources added while this run's queue was fixed (addSounds during the first load, Astra 0017) are read now, without waiting for another gesture.
      if(!this.disposed&&this.audioGeneration===generation){for(const source of this.sfxSources.values())if(source.status==='new'){this.loadSoundEffects();break;}}
    });
    this.sfxLoading=pending;return pending;
  }
  setSuspended(value){this.requestedSuspended=!!value;this.applySuspended(!!value||this.starved);}
  applySuspended(value){
    this.suspended=value;
    if(value){this.resumePending=null;this.stopVoices();this.context?.suspend().catch(()=>{});}
    // A rejected resume is retried by the next pointer/key gesture.
    else {this.beds.retryFailed();this.selectBed();this.resumeContext();}
  }
  onEffectsStopped(callback){
    (this.effectStopListeners??=new Set()).add(callback);
    return ()=>this.effectStopListeners.delete(callback);
  }
  stopVoices(){
    for(const callback of this.effectStopListeners??[])callback();
    for(const voice of this.voices)voice.stop();
    this.loops.clear();this.loopWanted.clear();this.lastPlayed.clear();
  }
  // Music added by an edition (beds.addMusic) and the map that sends the game's music to it. The map covers the
  // maps, combat and bosses (selectBed); a screen score (setScore) is played as asked. A key that is missing or
  // failed to load falls back to the manifest's music.
  addMusic(entries){const added=this.beds.addMusic(entries);if(added&&this.scoreMap&&!this.score)this.selectBed();return added;}
  setScoreMap(map){this.scoreMap=map&&typeof map==='object'?map:null;if(!this.score)this.selectBed();}
  mapped(key){const to=this.scoreMap?.[key];return to&&this.beds.definitions.music?.[to]?.url&&!this.beds.failed.has('music:'+to)?to:key;}
  stopAll(){this.stopVoices();this.environment=null;this.place=null;this.combatMode=null;this.combatHeld=false;this.bossTheme=null;this.staged=null;this.musicWanted=false;this.pendingScore=null;this.dropLoan();this.beds.stop();}
  dropLoan(){if(this.lent){this.lent=null;this.score=null;}}
  setEnvironment(character){
    const map=character==='warrior-v5'?'cave':character==='warrior-v4'?'forest':'village';
    const ambience=character==='warrior-v5'?'cave':(character==='warrior-v4'||character==='warrior-plains')?'forest':'village';
    this.environment=map;this.place=character==='warrior-plains'?'plains':map;this.combatMode=null;this.combatHeld=false;this.bossTheme=null;this.staged=null;this.beds.entry=null;this.dropLoan();this.selectBed();
    this.beds.request('ambience','ambience_'+ambience);
  }
  setCombat({active=false,boss=false,alive=true}={}){
    const mode=!alive?'dead':active?(boss?'boss':'combat'):null;
    if(mode===this.combatMode){if(mode!=='boss')this.bossTheme=null;return;}this.combatMode=mode;if(mode)this.combatHeld=false;if(mode!=='boss')this.bossTheme=null;this.selectBed();
  }
  // A story scene starts the battle music before the fight's own combat state does (0.3 opening: from the wolf's
  // ambush, 2026-12-02 user). The fight's combat state takes over (setCombat clears it); the story releases it otherwise.
  holdCombat(on){on=!!on;if(on===this.combatHeld)return;this.combatHeld=on;if(!this.combatMode)this.selectBed();}
  setBossContext(encounters){
    if(this.disposed)return;
    const theme=bossMusicContext(encounters);
    // Keep the last score through transformation and ActionAudio's short
    // victory hold; map/death/reset explicitly clear this small string state.
    if(!theme&&this.combatMode==='boss')return;
    if(theme===this.bossTheme)return;this.bossTheme=theme;
    if(this.combatMode==='boss')this.selectBed();
  }
  onBedError(channel,key){
    if(channel==='music'&&(this.scoreMap||key===this.bossTheme&&this.combatMode==='boss'))this.selectBed();
  }
  // A screen score (0.3 title / prologue) overrides the map's music; the
  // screen's own sound effects can be muted (the title's demo fight).
  prefetchScore(key){if(!key||!this.beds.definitions?.music?.[key])return Promise.resolve(false);if(!this.context)this.makeContext?.();return this.beds.prefetch('music',key);}
  setScore(key,fade=1.6){
    if(key&&!this.beds.definitions.music?.[key]&&!this.resolvedManifestUrl){this.pendingScore={key,fade};return;}
    this.pendingScore=null;this.lent=null;
    key=key&&this.beds.definitions.music?.[key]?key:null;if(key===this.score)return;this.score=key;if(key&&!this.quiet){this.musicWanted=false;this.beds.request('music',key,fade);}else this.selectBed();
  }
  // A talk of the story has a piece of its own for as long as it lasts (0.4, chapter 1: v03/story.js). lendMusic puts it over the
  // place's own and remembers where that one stood; takeMusicBack lets the place go on from there, under the same slow fade, and
  // not from its beginning. It gives nothing back that is no longer lent: a screen's score, a trip or stopAll ends the loan.
  lendMusic(key,fade=2.2){
    if(!key||this.quiet||this.score&&!this.lent||!this.beds.definitions.music?.[key])return false;
    if(this.score===key)return true;
    const was=this.lent??this.beds.place('music')??{key:null,offset:0};this.setScore(key,fade);this.lent=was;return true;
  }
  takeMusicBack(fade=2.2){
    const was=this.lent;if(!was)return false;this.lent=null;this.score=null;
    if(was.key)this.beds.enterAt(was.key,was.offset);this.selectBed(fade);return true;
  }
  setSfxMuted(value){this.sfxMuted=!!value;if(this.sfxMuted)this.stopVoices();}
  // No music at all (0.4, chapter 2: the evening the bell stops). Maps and fights ask as before; nothing answers until it is lifted.
  setQuiet(on,fade=1.2){on=!!on;if(on===(this.quiet===true))return;this.quiet=on;if(on){this.musicWanted=false;this.beds.request('music',null,fade);}else this.selectBed();}
  // A cut that ends in a fight has the music to itself (0.4, Elena's turn): takeMusic lets the piece go and keeps the map and
  // the fight from bringing one in; enterMusic brings `key` in, somewhere inside it, under a slow fade; giveMusicBack(false)
  // hands that same playing voice to the fight, which asks for the same piece once it is joined: no cut, no second start.
  // giveMusicBack(true), a map, a death or a screen's score end it at once.
  takeMusic({fade=1,next=null}={}){this.staged={key:null,handed:false};this.musicWanted=false;this.beds.request('music',null,fade);if(next)void Promise.resolve(this.prefetchScore(this.mapped(next))).catch(()=>{});}
  enterMusic(key,{fade=3,offset=0}={}){key=this.mapped(key);if(!this.beds.definitions.music?.[key]||this.quiet)return;this.staged={key,handed:false};this.musicWanted=true;this.beds.enterAt(key,offset);this.beds.request('music',key,fade);}
  giveMusicBack(now=false){if(!this.staged)return;if(now||!this.staged.key)this.staged=null;else this.staged.handed=true;this.selectBed();}
  selectBed(fade=undefined){
    if(this.quiet){this.staged=null;this.beds.request('music',null);return;}
    if(this.score){this.staged=null;this.beds.request('music',this.score);return;}
    // (The saint's own fight still counts as one for a moment after she has fallen: it does not take the music back.)
    if(this.staged){if(this.staged.handed&&this.combatMode&&!(this.combatMode==='boss'&&this.bossTheme==='elena_saint'))this.staged=null;else{this.beds.request('music',this.staged.key);return;}}
    const combat=this.combatMode||(this.combatHeld?'combat':null),mode=this.combatMode==='dead'?null:combat||this.environment;
    let key=mode==='boss'?availableBossMusic(this.bossTheme,this.beds.definitions.music,this.beds.failed):mode;
    if(this.scoreMap&&key){const place=!combat&&this.environment?this.place:null,placed=place?this.mapped(place):place;key=placed!==place?placed:this.mapped(key);}
    this.musicWanted=mode==='boss';this.beds.request('music',key,fade);
  }
  // Compatibility for existing integrations that only request the boss score.
  setBossMusic(active,fade=.8){this.musicWanted=active;this.combatMode=active?'boss':null;this.bossTheme=null;this.beds.request('music',active?'boss':this.environment,fade);if(!active&&!fade&&!this.environment)for(const v of [...this.beds.voices])if(v.channel==='music')this.beds.end(v,0);}
  syncMusic(){this.selectBed();return this.beds.sync();}
  get music(){return this.beds.current.music;}
  get musicBuffer(){return this.music?.source.buffer??this.beds.cache.get('music:boss')??null;}
  get musicLoading(){return this.beds.pending;}
  duckMusic(now){this.beds.duck(now);}
  hush(seconds){const now=this.context?.currentTime;if(Number.isFinite(now))this.beds.hush(now,seconds);}
  play(name,{position,volume=1,rate=1,duck=true,jitter=true}={}){
    const variants=this.variants.get(name)||[name],index=this.variantIndex.get(name)||0;
    const context=this.context,buffer=this.buffers.get(variants[index%variants.length])||this.buffers.get(name);
    if(this.suspended||this.sfxMuted||context?.state!=='running'||!buffer){this.dropped++;return false;}
    const settings={...DEFAULTS,...this.cueSettings?.[name],...this.extraSounds.get(name),...SETTINGS[name]},now=context.currentTime;
    if(now-(this.lastPlayed.get(name)??-Infinity)<settings.cooldown)return false;
    const distance=position?Math.hypot(position.x-this.listener.x,position.z-this.listener.z):0;
    if(distance>18)return false;
    const attenuation=1/(1+Math.max(0,distance-1.5)*.18);
    const voice=this.startEffectVoice(buffer,{rate,jitter,volume:settings.volume*volume*attenuation,priority:settings.priority});
    if(!voice)return false;
    this.variantIndex.set(name,index+1);this.lastPlayed.set(name,now);
    if(duck&&['boss_hit','player_hit','land','block','parry'].includes(name))this.duckMusic(now);
    return true;
  }
  // The gain a kind of sound goes through ('music', 'ambience', 'sfx'); the master before a context exists.
  bus(kind){return this.buses?.[kind]??this.master;}
  // mix: {all, music, ambience, sfx} booleans (v03/audio-mix.js keeps the player's choice). A short ramp, no clicks.
  setMix(mix){
    this.mix={...this.mix,...mix};const context=this.context;if(!context||!this.master)return;
    const now=context.currentTime??0,set=(node,value)=>{if(!node)return;try{node.gain.cancelScheduledValues(now);node.gain.setTargetAtTime(value,now,.03);}catch{node.gain.value=value;}};
    set(this.master,this.mix.all===false?0:.75);for(const kind of AUDIO_BUSES)set(this.buses?.[kind],this.mix[kind]===false?0:1);
  }
  startEffectVoice(buffer,{rate=1,volume=1,priority=2,jitter=false,when=0,loop=false,loopStart=0,loopEnd=0}={}){
    const context=this.context;
    if(this.disposed||this.suspended||this.sfxMuted||context?.state!=='running'||!buffer)return null;
    if(this.voices.size>=this.maxVoices){
      let victim=null;
      for(const voice of this.voices)if(voice.priority<priority&&(!victim||voice.priority<victim.priority||voice.priority===victim.priority&&voice.started<victim.started))victim=voice;
      if(!victim){this.dropped++;return null;}victim.stop();
    }
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;
    if(jitter){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;rate*=.975+this.seed/4294967296*.05;}
    source.playbackRate.value=rate;gain.gain.value=Math.min(1,volume);
    if(loop){source.loop=true;source.loopStart=loopStart;source.loopEnd=loopEnd;}
    source.connect(gain);gain.connect(this.bus('sfx'));
    const voice={source,gain,priority,started:context.currentTime,cleaned:false,
      stop(){if(voice.cleaned)return;try{source.stop();}catch{}voice.cleanup();},
      cleanup:()=>{if(voice.cleaned)return;voice.cleaned=true;source.onended=null;source.disconnect();gain.disconnect();source.buffer=null;this.voices.delete(voice);}};
    source.onended=voice.cleanup;this.voices.add(voice);
    const lead=loop?0:this.leads.get(buffer)??0;
    try{if(lead)source.start(when,lead);else source.start(when);}catch{voice.cleanup();this.failed++;return null;}
    this.played++;this.peakVoices=Math.max(this.peakVoices,this.voices.size);return voice;
  }
  // A recorded clip an edition owns (0.3: the prologue's narration). decodeClip fetches and decodes it without keeping
  // it: the caller holds the buffer and drops it when done. playClip plays a part of it (offset, duration seconds, after
  // delay seconds) through a kind's gain and returns {stop(fade)}, or null when sound cannot play now. A clip is one of
  // the effect voices: stopVoices() ends it, and it is never the voice dropped to make room.
  async decodeClip(url){
    if(this.disposed||!url)return null;if(!this.context)this.makeContext?.();const context=this.context;if(!context)return null;
    const response=await this.fetcher(url,{cache:'force-cache'});if(!response.ok)return null;
    const data=await response.arrayBuffer();if(this.disposed||this.context!==context||context.state==='closed')return null;
    return context.decodeAudioData(data);
  }
  playClip(buffer,{kind='sfx',volume=1,offset=0,duration=undefined,delay=0}={}){
    const context=this.context;
    if(this.disposed||this.suspended||this.sfxMuted||context?.state!=='running'||!buffer)return null;
    const source=context.createBufferSource(),gain=context.createGain(),startAt=context.currentTime+Math.max(0,delay);
    source.buffer=buffer;gain.gain.value=Math.min(1,Math.max(0,volume));source.connect(gain);gain.connect(this.bus(kind));
    const clip={source,gain,priority:9,started:startAt,cleaned:false,
      stop(fade=0){
        if(clip.cleaned)return;
        if(fade>0&&context.currentTime>startAt){try{const now=context.currentTime,param=gain.gain;param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);param.linearRampToValueAtTime(0,now+fade);source.stop(now+fade);return;}catch{/* stop at once below */}}
        try{source.stop();}catch{}clip.cleanup();
      },
      cleanup:()=>{if(clip.cleaned)return;clip.cleaned=true;source.onended=null;source.disconnect();gain.disconnect();source.buffer=null;this.voices.delete(clip);}};
    source.onended=clip.cleanup;this.voices.add(clip);
    try{if(duration===undefined)source.start(startAt,Math.max(0,offset));else source.start(startAt,Math.max(0,offset),Math.max(0,duration));}catch{clip.cleanup();this.failed++;return null;}
    this.played++;return clip;
  }
  inspect(){const unique=new Set(this.buffers.values());let decodedSfxBytes=0;for(const buffer of unique){const bytes=(buffer.length??Math.round((buffer.duration??0)*(buffer.sampleRate??32000)))*(buffer.numberOfChannels??2)*4;if(Number.isFinite(bytes))decodedSfxBytes+=bytes;}return {state:this.context?.state??'locked',sampleRate:this.context?.sampleRate??null,loaded:this.buffers.size,decodedSfxBuffers:unique.size,decodedSfxBytes,pendingSfxDecodes:this.sfxDecodeJobs.size,failedSfxSources:[...this.sfxSources.values()].filter(source=>source.status==='failed').length,active:this.voices.size,peak:this.peakVoices,played:this.played,dropped:this.dropped,failed:this.failed,resumeAttempts:this.resumeAttempts,audioSession:this.audioSession?.type??null,music:this.music&&!this.music.ending?(this.suspended||this.context?.state!=='running'?'paused':'playing'):'stopped',musicLoaded:!!this.musicBuffer,bossThemeRequested:this.bossTheme,bossThemeAvailable:!!this.beds.definitions.music[this.bossTheme]?.url,...this.beds.inspect()};}
  dispose(){this.disposed=true;this.audioGeneration++;for(const lifetime of this.audioLifetimes)lifetime.abort(mapLoadAbortError());this.gestureCleanup?.();this.stopAll();this.buffers.clear();this.sfxSources.clear();this.beds.dispose();this.context?.removeEventListener?.('statechange',this.contextStateChanged);if(this.primer){this.primer.onended=null;try{this.primer.stop();}catch{}this.primer.disconnect();this.primer.buffer=null;this.primer=null;}this.context?.close().catch(()=>{});try{if(this.audioSession?.type==='playback'&&this.previousSessionType!=null)this.audioSession.type=this.previousSessionType;}catch{}}
}
