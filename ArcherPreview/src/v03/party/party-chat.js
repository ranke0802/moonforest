// Things said while the play goes on (0.4, chapter 2): on the ride, in the woods, in the last fight. A line stands at the
// bottom for as long as it takes to read, then the next; nothing is pressed and nothing stops. A talk window, a scene or
// a loading screen holds it back; it goes on afterwards.
import {speaker} from '../i18n.js';
const STYLE='v04-chat-style',CSS=`
.v04-chat{position:fixed;left:50%;bottom:clamp(92px,calc(19vh / var(--v03-ui,1)),170px);transform:translateX(-50%);z-index:846;max-width:min(680px,calc(82vw / var(--v03-ui,1)));padding:9px 28px 11px;text-align:center;pointer-events:none;opacity:0;transition:opacity .3s ease;background:linear-gradient(90deg,#0000,#0a080cb8 18%,#0a080cb8 82%,#0000);color:#fff4d6;font-size:clamp(16px,calc(2.5vmin / var(--v03-ui,1)),21px);line-height:1.5;text-shadow:0 2px 6px #000;word-break:keep-all;overflow-wrap:anywhere}
.v04-chat.is-in{opacity:1}
.v04-chat b{display:block;font-size:13px;letter-spacing:.12em;font-weight:600;color:var(--v03-gold,#e8c484);margin-bottom:2px}
.v04-chat b:empty{display:none}
html[data-v03-talk] .v04-chat,html[data-loading] .v04-chat{visibility:hidden}
@media (max-height:480px){.v04-chat{bottom:clamp(64px,calc(24vh / var(--v03-ui,1)),110px);font-size:16px}}
`;
export const readingTime=text=>Math.max(1.9,Math.min(6.5,1.25+[...String(text)].length*(/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(text)?.105:.055)));

export function createPartyChat({doc,host=doc.body}){
 if(doc.head&&!doc.getElementById(STYLE)){const style=doc.createElement('style');style.id=STYLE;style.textContent=CSS;doc.head.append(style);}
 const box=doc.createElement('div'),who=doc.createElement('b'),text=doc.createElement('span');box.className='v04-chat';box.setAttribute('role','status');box.append(who,text);host?.append(box);
 let lines=null,index=0,left=0,gap=0,id=null,onEnd=null,onEach=null;
 // The button to talk or pick up (.v03-prompt) stands where the thumb expects it: while it is there, the line stands over it (until
 // 2026-12-24 the two were written into each other on a phone). Measured when it comes, when it goes and with every new line only.
 let prompt=null,raised=null;
 function clear(again=false){
  if(!prompt?.isConnected)prompt=doc.querySelector?.('.v03-prompt')??null;const there=!!prompt&&prompt.hidden!==true&&prompt.classList.contains('is-in');if(there===raised&&!again)return;raised=there;
  const at=there?parseFloat(doc.defaultView?.getComputedStyle?.(prompt).bottom):NaN,own=there?prompt.offsetHeight:0;box.style.bottom=Number.isFinite(at)&&own>0?Math.round(at+own+10)+'px':'';
 }
 const hide=()=>box.classList.remove('is-in');
 function show(){const line=lines[index];who.textContent=line.who?speaker(line.who):'';text.textContent=line.text;left=line.seconds??readingTime(line.text);clear(true);box.classList.add('is-in');onEach?.(index,line);}
 function over(whole){const done=onEnd;lines=null;id=null;onEnd=onEach=null;done?.(whole);}
 return {
  element:box,get active(){return lines!==null;},get id(){return id;},get index(){return lines?index:-1;},
  // end(whole): called once, always: true when the last line has been read, false when the talk was broken off (whoever waits
  // for it would wait for ever otherwise).
  play(name,rows,{end=null,each=null}={}){if(!rows?.length)return false;const before=onEnd;lines=rows;id=name;index=0;gap=0;onEnd=end;onEach=each;show();before?.(false);return true;},
  // Asked every frame while the chapter has no party (chapter-stage.js): silent already, it touches nothing.
  stop(){if(!lines)return;hide();over(false);},
  update(dt,held=false){
   if(!lines||held)return;
   if(gap>0){gap-=dt;if(gap<=0)show();return;}
   if((left-=dt)>0){clear();return;}hide();
   if(++index<lines.length){gap=lines[index].pause??.45;return;}
   over(true);
  },
  dispose(){box.remove();if(lines)over(false);},
 };
}
