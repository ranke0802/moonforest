// The balloon a line over a speaker's head is written in (play-hud.js setBubble; 2026-12-24, user: the
// old one was a dark box with a square corner stuck under it). It is drawn like the characters: a brush
// line that swells on the shaded side, warm paper, and a tail that bends toward whoever speaks.
// Drawn once per line as a few SVG paths, never in the frame. All numbers are CSS pixels.
export const TAIL=17;
// Room the drawing takes outside the text's own box.
export const REACH=16;
// A shout's points hide a short tail.
const SHOUT_TAIL=9;

const TAU=Math.PI*2,round=n=>Math.round(n*10)/10;
// The same line always draws the same balloon.
export function seedOf(text){let h=2166136261;for(const c of String(text)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function random(seed){let s=seed||1;return ()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return ((s^s>>>14)>>>0)/4294967296;};}

// What a line sounds like: two marks or a cry is a shout.
const CRY=/[!！][!！?？]|[?？][!！]|으악|으아|아악|꺄|うわ|きゃ|ぎゃ|啊啊|哇啊|A+a+h|Argh|Á+/u;
export const toneOf=text=>CRY.test(String(text??''))?'shout':'say';

const closed=points=>{
 // Catmull-Rom through the points, as cubic curves.
 const n=points.length,p=i=>points[(i+n)%n];let d=`M${round(points[0][0])} ${round(points[0][1])}`;
 for(let i=0;i<n;i++){const a=p(i-1),b=p(i),c=p(i+1),e=p(i+2);d+=`C${round(b[0]+(c[0]-a[0])/6)} ${round(b[1]+(c[1]-a[1])/6)} ${round(c[0]-(e[0]-b[0])/6)} ${round(c[1]-(e[1]-b[1])/6)} ${round(c[0])} ${round(c[1])}`;}
 return d+'Z';
};
const spiked=points=>'M'+points.map(([x,y])=>`${round(x)} ${round(y)}`).join('L')+'Z';

// A soft-cornered box between a rectangle and an ellipse, a little uneven by hand.
function sayOutline(w,h,next){
 const n=36,a=w/2+4,b=h/2+3,wave=[next()*TAU,next()*TAU],points=[];
 const power=2/Math.min(5.2,Math.max(3.1,2.5+w/h*.55));
 for(let i=0;i<n;i++){
  const t=i/n*TAU,c=Math.cos(t),s=Math.sin(t),wob=1+.011*Math.sin(2*t+wave[0])+.008*Math.sin(3*t+wave[1]);
  points.push([w/2+Math.sign(c)*Math.abs(c)**power*a*wob,h/2+Math.sign(s)*Math.abs(s)**power*b*wob]);
 }
 return points;
}
// Points thrown out all round at even steps along the edge, longer toward the corners, never of one length.
function shoutOutline(w,h,next){
 const x0=-3,y0=-1,W=w+6,H=h+2,around=2*(W+H),n=Math.max(12,Math.min(26,Math.round(around/27))),start=next()*around/n,points=[];
 const at=d=>{d=(d%around+around)%around;return d<W?[x0+d,y0,0,-1]:d<W+H?[x0+W,y0+d-W,1,0]:d<2*W+H?[x0+W-(d-W-H),y0+H,0,1]:[x0,y0+H-(d-2*W-H),-1,0];};
 for(let i=0;i<n;i++){
  const step=around/n,[ax,ay]=at(start+i*step+(next()-.5)*step*.3),[bx,by,nx,ny]=at(start+(i+.5)*step+(next()-.5)*step*.35);
  // Valleys sit on the edge (cut across the corners), tips lean away from the middle.
  const rx=ax-w/2,ry=ay-h/2,corner=Math.min(1,Math.abs(rx)/(W/2))*Math.min(1,Math.abs(ry)/(H/2)),pull=1-.09*Math.max(0,corner-.6)/.4;
  points.push([w/2+rx*pull,h/2+ry*pull]);
  const lean=(bx-w/2)/(W/2),leanY=(by-h/2)/(H/2),out=6+next()*(REACH-8);
  points.push([bx+(nx||lean*.8)*out,by+(ny||leanY*.45)*out*(ny?.85:1)]);
 }
 return points;
}
// The line's inner edge: the brush is thin where the light falls and heavy below and to the right.
function inset(points,w,h,light,heavy){
 const n=points.length;
 return points.map(([x,y],i)=>{
  const a=points[(i+n-1)%n],b=points[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len,ny=-dx/len;
  const shade=Math.max(0,nx*.45+ny*.89),t=light+(heavy-light)*shade;
  return [x-nx*t,y-ny*t];
 });
}
// The tail leaves the lower edge and bends toward (tip, h+TAIL).
function tail(w,h,tip,thin,long=0){
 const base=Math.max(-(w/2-22),Math.min(w/2-22,tip*.72)),x=w/2+base,half=8.5-thin,end=w/2+tip,lean=Math.sign(tip-base||1)*3,y=h-3,low=h+TAIL+long-thin*2.6;
 return `M${round(x-half)} ${round(y)}Q${round(x-half*.35+lean)} ${round(h+TAIL*.55)} ${round(end)} ${round(low)}Q${round(x+half*.9+lean)} ${round(h+TAIL*.5)} ${round(x+half)} ${round(y)}Z`;
}

// Everything the balloon is made of for a text box w × h whose speaker is `tip` px to the side.
export function balloonPaths(w,h,{tip=0,tone='say',seed=1}={}){
 const next=random(seed),shout=tone==='shout',outer=(shout?shoutOutline:sayOutline)(w,h,next),draw=shout?spiked:closed;
 const reach=Math.max(0,w/2-16),at=Math.max(-reach,Math.min(reach,tip));
 return {ink:draw(outer),paper:draw(inset(outer,w,h,shout?1.8:1.3,shout?3.4:3)),tailInk:tail(w,h,at,0,shout?SHOUT_TAIL:0),tailPaper:tail(w,h,at,2.1,shout?SHOUT_TAIL:0)};
}

const SVG='http://www.w3.org/2000/svg';
// The drawing under the text: a shadow laid beside it, the ink, the paper. draw() is called when a new
// line has been measured and placed; the same size and tail draw nothing.
export function createBalloon(doc){
 const make=(tag,attributes={})=>{const node=doc.createElementNS(SVG,tag);for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);return node;};
 const svg=make('svg',{class:'v03-bubble-art','aria-hidden':'true',focusable:'false'}),defs=make('defs'),paper=make('linearGradient',{id:'v03-bubble-paper',x1:0,y1:0,x2:0,y2:1});
 paper.append(make('stop',{offset:0,'stop-color':'#f8efd8'}),make('stop',{offset:.55,'stop-color':'#f1e4c4'}),make('stop',{offset:1,'stop-color':'#e6d6b1'}));defs.append(paper);
 const shade=make('g',{class:'v03-bubble-shade',transform:'translate(3 5)'}),shadeTail=make('path'),shadeBody=make('path');shade.append(shadeTail,shadeBody);
 const tailInk=make('path',{class:'v03-bubble-ink'}),ink=make('path',{class:'v03-bubble-ink'}),body=make('path',{fill:'url(#v03-bubble-paper)'}),tailPaper=make('path',{fill:'#e6d6b1'});
 svg.append(defs,shade,tailInk,ink,body,tailPaper);
 let drawn='';
 return {
  element:svg,
  draw(w,h,{tip=0,tone='say',text=''}={}){
   if(!(w>0&&h>0))return;tip=Math.round(tip);
   const key=[w,h,tip,tone,text].join('|');if(key===drawn)return;drawn=key;
   const p=balloonPaths(w,h,{tip,tone,seed:seedOf(text)});
   svg.setAttribute('width',w);svg.setAttribute('height',h);
   shadeTail.setAttribute('d',p.tailInk);shadeBody.setAttribute('d',p.ink);tailInk.setAttribute('d',p.tailInk);ink.setAttribute('d',p.ink);body.setAttribute('d',p.paper);tailPaper.setAttribute('d',p.tailPaper);
  }
 };
}
