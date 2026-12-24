// The herbalist's cauldron (2026-12-24): one drawn picture, seen a little from above, in the game's cartoon line.
// Everything that moves is a transform or an opacity: the paddle goes round the brew, the fire stands up with the heat.
const NS='http://www.w3.org/2000/svg';
const RX=56,RY=17,CX=100,CY=66;
const PICTURE=`
<path fill="#0006" d="M30 176h140l-12 6H42z"/>
<g class="mf-cauldron-fire">
 <path fill="#d8481f" d="M52 176c-9-14 2-22 1-35 9 6 11 12 11 19 5-6 7-14 5-24 11 8 15 18 13 28 5-7 9-18 7-31 13 10 17 22 15 33 5-6 8-16 6-29 12 9 16 20 13 31 5-5 7-11 6-19 9 8 14 18 5 27z"/>
 <path fill="#ffb13d" d="M63 176c-5-9 1-14 1-22 6 4 7 9 7 13 4-5 6-11 5-19 8 7 10 14 9 21 4-5 7-13 6-22 8 8 11 16 10 24 4-5 6-11 5-19 8 7 11 14 8 24z"/>
 <path fill="#fff0a8" d="M78 176c-3-6 1-9 1-14 5 4 6 8 5 11 5-4 7-9 7-15 6 6 8 11 7 17 3-3 5-7 5-12 6 5 7 9 4 13z"/>
</g>
<g fill="#6a4526" stroke="#0a0d0b" stroke-width="3" stroke-linejoin="round"><path d="M58 170l78 6-1 8-78-6z"/><path fill="#7d5330" d="M144 169l-80 8 1 8 80-8z"/></g>
<g stroke="#0a0d0b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
 <path fill="#2b2f2c" d="M42 146l-8 27h12l9-20zM158 146l8 27h-12l-9-20z"/>
 <path fill="none" stroke="#6d7168" stroke-width="5" d="M27 82c-17 1-17 27 1 27M173 82c17 1 17 27-1 27"/>
 <path fill="#363c38" d="M27 68c-10 48 14 96 73 96s83-48 73-96z"/>
</g>
<path fill="#4d5650" d="M34 78c-5 34 8 62 30 74-13-20-17-46-15-72z"/>
<path fill="#1d211f" d="M166 80c4 36-13 72-62 80 33-14 49-42 49-78z"/>
<path fill="#d9b35c" stroke="#0a0d0b" stroke-width="2" d="M107 101a18 18 0 1 0 6 29 15 15 0 0 1-6-29z"/>
<ellipse cx="100" cy="66" rx="77" ry="26" fill="#5a625c" stroke="#0a0d0b" stroke-width="4"/>
<ellipse cx="100" cy="66" rx="66" ry="20.5" fill="#171b19" stroke="#0a0d0b" stroke-width="2"/>`;
export function createCauldron(doc,{color='#4d9b78',lit=false}={}){
 const node=doc.createElement('div');node.className='mf-cauldron';node.setAttribute('aria-hidden','true');if(lit)node.dataset.lit='';
 const svg=doc.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 200 188');svg.innerHTML=PICTURE;
 const make=(tag,attrs,parent=svg)=>{const one=doc.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))one.setAttribute(key,value);parent.append(one);return one;};
 const surface=make('ellipse',{class:'mf-cauldron-brew',cx:CX,cy:CY+3,rx:63,ry:18.5,fill:color});
 make('path',{fill:'#fff',opacity:.28,d:'M46 63c8-8 30-13 52-13-20 3-36 8-44 16z'});
 // Rings of the stirred brew: they turn as one picture, laid flat by the outer group.
 const flat=make('g',{transform:`translate(${CX} ${CY+3}) scale(1 .3)`}),swirl=make('g',{class:'mf-alchemy-swirl'},flat);
 make('path',{fill:'none',stroke:'#fff','stroke-opacity':.55,'stroke-width':4,'stroke-linecap':'round',d:'M-46 0a46 46 0 0 1 60-44M46 0a46 46 0 0 1-60 44'},swirl);
 make('path',{fill:'none',stroke:'#fff','stroke-opacity':.4,'stroke-width':4,'stroke-linecap':'round',d:'M-26 0a26 26 0 0 1 34-25M26 0a26 26 0 0 1-34 25'},swirl);
 for(const [x,y,r,n] of [[74,68,5,1],[121,73,4,2],[104,61,3,3]])make('circle',{class:'mf-alchemy-bubble mf-alchemy-bubble-'+n,cx:x,cy:y,r,fill:'#fff','fill-opacity':.55});
 // The paddle: its blade is in the brew, its handle leans out toward the hand.
 const paddle=make('g',{class:'mf-cauldron-paddle'});
 make('path',{fill:'#a9743f',stroke:'#0a0d0b','stroke-width':3,'stroke-linejoin':'round',d:'M-4 2L20-62l8 3L5 5z'},paddle);
 make('ellipse',{cx:0,cy:4,rx:10,ry:4,fill:'#fff','fill-opacity':.35},paddle);
 const steam=make('g',{class:'mf-cauldron-steam',fill:'none',stroke:'#fff','stroke-opacity':.3,'stroke-width':5,'stroke-linecap':'round'});
 for(const [x,n] of [[70,1],[104,2],[134,3]])make('path',{class:'mf-cauldron-wisp-'+n,d:`M${x} 40c-8-8 8-14 0-24`},steam);
 node.append(svg);
 const fire=svg.querySelector('.mf-cauldron-fire');
 function stir(angle,heat=.5,move=true){
  const at=move?angle:.6;
  paddle.setAttribute('transform',`translate(${(CX+Math.cos(at)*RX*.62).toFixed(1)} ${(CY+3+Math.sin(at)*RY*.62).toFixed(1)})`);
  if(move)swirl.setAttribute('transform',`rotate(${(angle*180/Math.PI).toFixed(1)})`);
  fire?.setAttribute('transform',`translate(0 ${(176*(1-(.45+heat*.75))).toFixed(1)}) scale(1 ${(.45+heat*.75).toFixed(3)})`);
 }
 stir(.6,lit?.5:.15,false);
 return {node,surface,stir};
}
