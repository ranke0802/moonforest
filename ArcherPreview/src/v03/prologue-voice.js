// The prologue's narration (2026-12-02, user: "프롤로그 일어버전 … 대사창 나오는거에 맞게 … 화면터치해서 대사가 빨리 나오면
// 자연스럽게 그 다음 대사 … 건너뛰기 누르면 멈추고 … 크기 줄여서"). One file per language holds the dream's seven
// captions one after another with 0.3 s of silence between them; a line is [offset, seconds] in that file, 0.1 s of
// the silence included on both sides so an mp3 decoder's delay cannot clip a word. opening.js asks for a line when
// its caption starts and stops it when the caption is passed or the dream is skipped.
//
// Files: src/v03/audio/voice (mono 32 kHz mp3, LAME V3 about 72 kbps; Japanese 574 KB → 284 KB). Only Japanese has a
// recording now: another language is one more entry here. The file of the chosen language alone is fetched.
// The lines were cut by the pauses in the recording and matched to the script in order (ja/01_player.txt, rows 2 to 9);
// its first row ("…また、あの夢が来る。", the tap-to-begin sentence) is left out: that screen shows before sound is allowed.
//
// Lifetime: the decoded buffer (about 4.0 MB) is held here only: prepare() makes it, release() drops it (opening.js at
// the end of the dream or on cancel, boot.js when play starts). A playing clip is one of GameAudio's effect voices.
import {language} from './i18n.js';
export const PROLOGUE_VOICE=Object.freeze({
 ja:Object.freeze({url:new URL('./audio/voice/prologue-ja.mp3',import.meta.url).href,volume:1,lines:Object.freeze({'opening.intro.0':Object.freeze([0.2,1.91]),'opening.intro.1':Object.freeze([2.21,5.42]),'opening.0':Object.freeze([7.73,6.52]),'opening.1':Object.freeze([14.35,6.63]),'opening.2':Object.freeze([21.08,5.55]),'opening.3':Object.freeze([26.73,3.14]),'opening.4':Object.freeze([29.97,1.36])})}),
});
// A window opens 0.15 s before its first word; a line passed by a tap fades this long.
export const VOICE_LEAD_S=.15,VOICE_FADE_S=.18;
// api: the game's audio (decodeClip, playClip); lang(): the language now; now(): ms.
export function createPrologueVoice({api,lang=language,now=()=>globalThis.performance?.now?.()??Date.now()}={}){
 let buffer=null,held=null,loading=null,clip=null,endsAt=0,token=0;
 const pack=()=>PROLOGUE_VOICE[lang()]??null;
 const ready=()=>!!buffer&&held===lang();
 return {
  get ready(){return ready();},
  // Fetches and decodes the chosen language's narration (false: it has none, or it could not be read). Safe to repeat.
  prepare(){
   const id=lang(),entry=PROLOGUE_VOICE[id];
   if(!entry){this.release();return Promise.resolve(false);}
   if(buffer&&held===id)return Promise.resolve(true);
   if(loading?.id===id)return loading.promise;
   const mine=++token;buffer=null;held=null;
   const promise=Promise.resolve().then(()=>api?.decodeClip?.(entry.url)).then(decoded=>{
    if(mine!==token)return false;loading=null;if(!decoded)return false;buffer=decoded;held=id;return true;
   },()=>{if(mine===token)loading=null;return false;});
   loading={id,promise};return promise;
  },
  // Seconds a line takes to say (0: no narration for it now).
  seconds(key){const row=ready()?pack()?.lines[key]:null;return row?row[1]:0;},
  // Says a line after delay seconds; returns the ms until it has been said (0: nothing plays).
  play(key,delay=0){
   this.stop(0);const entry=pack(),row=ready()?entry?.lines[key]:null;if(!row)return 0;
   try{clip=api?.playClip?.(buffer,{kind:'sfx',volume:entry.volume,offset:row[0],duration:row[1],delay})??null;}catch{clip=null;}
   if(!clip)return 0;const ms=(delay+row[1])*1000;endsAt=now()+ms;return ms;
  },
  leftMs(){return clip?Math.max(0,endsAt-now()):0;},
  stop(fade=VOICE_FADE_S){const playing=clip;clip=null;endsAt=0;try{playing?.stop(fade);}catch{/* already over */}},
  release(){this.stop(0);token++;buffer=null;held=null;loading=null;},
 };
}
