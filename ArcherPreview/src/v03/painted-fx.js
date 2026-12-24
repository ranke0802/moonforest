// What happens inside a painting while its lines are read (chapter 2, the throne; user 2026-12-24): the air torn by one finger, a shadow drawn
// out of it, the clear bead that rolls down the stair, his breath in it, gold going to black violet, and at the very end nothing but the dark. Drawn, not filmed: gradients and
// transforms over the picture and under the words. One element, made on first use, gone with the picture.
const STYLE='v04-painted-fx',CSS=`
.v04-paint-fx{position:absolute;inset:0;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .5s ease}
.v04-paint-fx.is-in{opacity:1}
.v04-paint-fx svg{position:absolute;left:50%;top:40%;width:min(64vmin,46vw);aspect-ratio:1;transform:translate(-50%,-50%);overflow:visible}
.v04-paint-fx [class^=pf-]{transform-box:fill-box;transform-origin:center}
.v04-paint-fx .pf-rent{animation:pf-rent 1.1s cubic-bezier(.2,.9,.25,1) both}
.v04-paint-fx .pf-edge{animation:pf-edge 1.7s ease-in-out infinite alternate}
.v04-paint-fx .pf-smoke{animation:pf-smoke 3.2s ease-out infinite}
.v04-paint-fx .pf-smoke.b{animation-delay:1.1s}.v04-paint-fx .pf-smoke.c{animation-delay:2.1s}
.v04-paint-fx .pf-gather{animation:pf-gather 2.4s cubic-bezier(.5,0,.2,1) both}
.v04-paint-fx .pf-born{animation:pf-born 1s 1.7s ease-out both}
.v04-paint-fx .pf-roll{animation:pf-roll 2.6s cubic-bezier(.3,.1,.35,1) both}
.v04-paint-fx .pf-turn{animation:pf-turn 2.6s cubic-bezier(.3,.1,.35,1) both}
.v04-paint-fx .pf-breath{animation:pf-breath 2.8s ease-in-out infinite}
.v04-paint-fx i{position:absolute;inset:0}
.v04-paint-fx .pf-gold{background:radial-gradient(circle at 50% 74%,#ffd87a99 0,#ffc65a4d 13%,#0000 30%);animation:pf-breath 3s ease-in-out infinite}
.v04-paint-fx .pf-violet{background:radial-gradient(circle at 50% 70%,#0000 0,#3a0f5a59 24%,#1c0433cc 62%,#0b0118f2 100%);animation:pf-stain 7s ease-out both}
.v04-paint-fx .pf-near{background:radial-gradient(circle at 50% 40%,#2a1c4ee0 0,#0b0616f2 34%,#040208fa 70%);animation:pf-stain 1.4s ease-out both}
.v04-paint-fx .pf-pulse{background:radial-gradient(circle at 50% 42%,#ffe3a266 0,#ffcf7a26 22%,#0000 44%),radial-gradient(circle at 50% 42%,#0000 30%,#05020acc 92%);animation:pf-breath 1.5s ease-in-out infinite}
.v04-paint-fx .pf-black{background:#000;animation:pf-stain 1.6s ease-in both}
@keyframes pf-rent{0%{transform:scale(.05,.02) rotate(-9deg)}60%{transform:scale(1.12,1.05) rotate(1deg)}100%{transform:none}}
@keyframes pf-edge{from{opacity:.55}to{opacity:1}}
@keyframes pf-smoke{0%{transform:translate(0,0) scale(.3);opacity:0}25%{opacity:.9}100%{transform:translate(18px,62px) scale(1.5);opacity:0}}
@keyframes pf-gather{0%{transform:translate(0,-34px) scale(1.8,.5);opacity:0}30%{opacity:.95}80%{transform:translate(0,30px) scale(.5);opacity:.95}100%{transform:translate(0,34px) scale(.28);opacity:0}}
@keyframes pf-born{from{transform:scale(.1);opacity:0}to{transform:none;opacity:1}}
@keyframes pf-roll{0%{transform:translate(-52px,-88px) scale(.34)}22%{transform:translate(-30px,-46px) scale(.45)}30%{transform:translate(-24px,-56px) scale(.5)}48%{transform:translate(-8px,-8px) scale(.66)}56%{transform:translate(-2px,-18px) scale(.72)}78%{transform:translate(12px,30px) scale(.95)}100%{transform:translate(4px,34px) scale(1)}}
@keyframes pf-turn{from{transform:rotate(-520deg)}to{transform:none}}
@keyframes pf-breath{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes pf-stain{from{opacity:0}to{opacity:1}}
html[data-mf-motion="reduce"] .v04-paint-fx *{animation-duration:.01s!important;animation-iteration-count:1!important;animation-delay:0s!important}
`;
const BEAD=(turn='')=>`<g ${turn}><circle cx="0" cy="0" r="22" fill="url(#pfGlass)" stroke="#f3fbff" stroke-opacity=".75" stroke-width="1.4"/><path d="M-13-9a16 16 0 0 1 15-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle class="pf-breath" cx="0" cy="3" r="9" fill="url(#pfSoul)"/></g>`;
const DEFS=`<defs><radialGradient id="pfGlass" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".75"/><stop offset=".35" stop-color="#d9ecff" stop-opacity=".28"/><stop offset=".85" stop-color="#8fa9e8" stop-opacity=".34"/><stop offset="1" stop-color="#e9f3ff" stop-opacity=".8"/></radialGradient>
<radialGradient id="pfSoul"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffd87a" stop-opacity=".85"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
<radialGradient id="pfGlow"><stop offset="0" stop-color="#cfe3ff" stop-opacity=".55"/><stop offset="1" stop-color="#cfe3ff" stop-opacity="0"/></radialGradient>
<radialGradient id="pfShade"><stop offset="0" stop-color="#0a0212"/><stop offset=".7" stop-color="#1a0630" stop-opacity=".85"/><stop offset="1" stop-color="#1a0630" stop-opacity="0"/></radialGradient>
<linearGradient id="pfRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd9f2"/><stop offset=".5" stop-color="#c06bff"/><stop offset="1" stop-color="#5b1fb0"/></linearGradient></defs>`;
const RENT='M3-86L8-66 4-54 15-36 9-24 21-6 14 6 19 24 9 38 12 54 1 88-5 60-12 47-7 33-19 16-13 2-20-14-9-30-13-46-3-62z';
const smoke=c=>`<circle class="pf-smoke ${c}" cx="${c==='b'?-6:c==='c'?6:0}" cy="4" r="17" fill="url(#pfShade)"/>`;
const tear=`<g class="pf-rent"><path d="${RENT}" fill="#05010a" stroke="url(#pfRim)" stroke-width="3.4" stroke-linejoin="round"/><path class="pf-edge" d="${RENT}" fill="none" stroke="#e7b8ff" stroke-opacity=".6" stroke-width="8" stroke-linejoin="round"/></g>`;
const svg=body=>`<svg viewBox="-100 -100 200 200" aria-hidden="true">${DEFS}${body}</svg>`;
const PICTURES={
 tear:()=>svg(tear),
 shade:()=>svg(tear+smoke('a')+smoke('b')+smoke('c')+`<ellipse class="pf-gather" cx="0" cy="8" rx="34" ry="34" fill="url(#pfShade)"/><g transform="translate(0 44) scale(.62)"><g class="pf-born"><circle r="44" fill="url(#pfGlow)"/>${BEAD()}</g></g>`),
 orb:()=>svg(`<g class="pf-roll"><circle r="50" fill="url(#pfGlow)"/>${BEAD('class="pf-turn"')}</g>`),
 // So near that there is nothing else.
 breath:()=>'<i class="pf-near"></i>'+svg(`<circle class="pf-breath" r="86" fill="url(#pfGlow)"/><g transform="scale(2.1)">${BEAD()}</g>`),
 violet:()=>'<i class="pf-gold"></i><i class="pf-violet"></i>',
 // Warmth where the painting's own light is: his hand.
 pulse:()=>'<i class="pf-pulse"></i>',
 black:()=>'<i class="pf-black"></i>',
};
export const PAINTED_FX=Object.freeze(Object.keys(PICTURES));
export function createPaintedFx({doc,layer,before=null}){
 let node=null,shown=null;
 return {
  get shown(){return shown;},
  show(name){
   if(!PICTURES[name]){if(shown===null)return;shown=null;node?.classList.remove('is-in');if(node)node.innerHTML='';return;}
   if(name===shown)return;shown=name;
   if(doc.head&&!doc.getElementById(STYLE)){const style=doc.createElement('style');style.id=STYLE;style.textContent=CSS;doc.head.append(style);}
   if(!node){node=doc.createElement('div');node.className='v04-paint-fx';node.setAttribute('aria-hidden','true');layer.insertBefore(node,before);}
   node.innerHTML=PICTURES[name]();node.classList.remove('is-in');void node.offsetWidth;node.classList.add('is-in');
  },
 };
}
