// Foes that strike from outside the picture (0.4): a red splinter at the edge of the screen, pointing to their side, while
// they wind up, brighter as the blow lands: the same red as the way of the blow (foresight-fx.js) and the sword ring. Nothing is drawn for a foe that can be seen. DOM only: at most MAX arrows, moved by transform and opacity.
import {unseen} from './attack-tells.js';
export const MAX_ARROWS=3;
const STYLE_ID='v03-threat-edge-style',CSS=`
.v03-threat-edge{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:23}
.v03-threat-edge>i{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;opacity:0;transition:opacity .1s linear}
.v03-threat-edge>i>svg{width:100%;height:100%;display:block;fill:#1a0508;stroke:rgb(196,30,34);stroke-width:.5}
.v03-threat-edge>i>svg>path+path{fill:rgb(196,30,34);stroke:none}
.v03-threat-edge>i.is-near>svg>path+path{fill:rgb(255,58,48)}
`;
// Where a point stands in the camera's picture: out.x/out.y in -1..1 (y up), out.behind when it is behind the eye.
export function screenSide(m,x,y,z,out){
 const w=x*m[3]+y*m[7]+z*m[11]+m[15],cx=x*m[0]+y*m[4]+z*m[8]+m[12],cy=x*m[1]+y*m[5]+z*m[9]+m[13],k=Math.abs(w)>1e-5?1/Math.abs(w):1e5;
 out.behind=w<=0;out.x=cx*k;out.y=cy*k;out.seen=w>0&&Math.abs(out.x)<=.94&&Math.abs(out.y)<=.96;return out;
}
export function createThreatEdge({doc,host}){
 if(!doc.getElementById(STYLE_ID)){const style=doc.createElement('style');style.id=STYLE_ID;style.textContent=CSS;doc.head.append(style);}
 const layer=doc.createElement('div');layer.className='v03-threat-edge';layer.setAttribute('aria-hidden','true');
 const arrows=Array.from({length:MAX_ARROWS},()=>{const node=doc.createElement('i');node.innerHTML='<svg viewBox="0 0 24 24"><path d="M1 4.6 8.6 9 23.4 12 9.6 14.7 .6 19.8 5.4 13.2 3.2 11.4z"/><path d="M6.4 9.9 11 11.1 20.4 12 11.6 12.9 5 15.8 7.8 12.3z"/></svg>';layer.append(node);return {node,shown:false,near:false,x:NaN,y:NaN};});
 host.append(layer);
 const side={x:0,y:0,behind:false,seen:false};let any=false;
 // A layer of its own only while it points at somebody.
 const put=(arrow,shown)=>{if(arrow.shown!==shown){arrow.shown=shown;arrow.node.style.opacity=shown?'1':'0';arrow.node.style.willChange=shown?'transform,opacity':'';}};
 return {
  element:layer,
  // box: the element the arrows run along; its size is read only for a foe that needs an arrow (reading it asks for layout).
  update(encounters,matrix,box){
   let used=0,width=0,height=0;
   if(encounters&&matrix&&box)for(const foe of encounters){
    if(used>=MAX_ARROWS)break;
    const s=foe?.tellState;// A charge has no line to parry, but it is the one to know about when it starts behind the warrior.
    if(!foe?.active||!s?.windup||!(foe.brain?.hp>0)||unseen(foe)||!foe.attackLine?.line&&!s.charge)continue;
    const p=foe.actor.position;screenSide(matrix,p.x,p.y+.9,p.z,side);if(side.seen)continue;
    if(!width){width=box.clientWidth;height=box.clientHeight;if(!(width>0))break;}
    // A point behind the eye projects mirrored through the middle; it is shown toward the bottom edge.
    let x=side.x,y=side.y;if(side.behind)y=-Math.abs(y)-.6;
    const k=1/Math.max(Math.abs(x),Math.abs(y),1e-3),ax=x*k,ay=y*k,arrow=arrows[used++];
    const px=Math.round(ax*(width*.5-34)),py=Math.round(-ay*(height*.5-40)),near=s.remaining<.3;
    if(px!==arrow.x||py!==arrow.y){arrow.x=px;arrow.y=py;arrow.node.style.transform=`translate(${px}px,${py}px) rotate(${Math.round(Math.atan2(-ay,ax)*57.3)}deg)`;}
    if(near!==arrow.near){arrow.near=near;arrow.node.classList.toggle('is-near',near);}
    put(arrow,true);
   }
   for(let i=used;i<MAX_ARROWS;i++)put(arrows[i],false);any=used>0;
  },
  reset(){for(const arrow of arrows)put(arrow,false);any=false;},
  get showing(){return any;},
  dispose(){layer.remove();},
 };
}
