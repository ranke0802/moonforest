// Where the HUD is on screen, for things drawn in the world that must stay readable (the
// guide light, Astra 0012, 2026-11-29). The boxes are measured only when a watched part
// changes size, appears or hides (ResizeObserver: its callback runs after layout, so the
// reads cost no extra layout), or when rescan() is called on a map arrival. Never per frame.
// Boxes are kept in normalized device coordinates of the canvas (x right, y up, -1..1).
export const HUD_SELECTORS=Object.freeze([
 '#player-hud','#gold-balance','.chapter-stack','.uit-track','.top-actions','#dot-minimap','#boss-hud',
 '#attack-button','#guard-button','#dodge-button','#potion-button','#run-button','.mf-potion-bar','#joystick',
 '#map-travel','.chapter-story','.chapter-context','.keyboard-hint','.camera-hint','#joystick-hint',
 '.v03-quest','.v03-tip','.v03-hint','.v03-prompt','.v03-caption','.mf-pickup-notice','#v03-doppelganger-hud',
 // 0.4: the companions, the left-hand skills, the jump, the skip button, the cave's line (all without a box while hidden).
 '.v03-party','.v03-party-heal','#v03-ls-wrestle','#jump-button','.v04-scene-skip','.v03-dungeon-hud',
]);
const STEPS=12;
export function createHudOccupancy({doc,canvas,selectors=HUD_SELECTORS,margin=14,Observer=doc?.defaultView?.ResizeObserver}={}){
 const boxes=[],watched=new Set();let observer=null,count=0,disposed=false;
 function measure(){
  if(disposed)return;
  const c=canvas?.getBoundingClientRect?.();count=0;
  if(c&&c.width>=1&&c.height>=1)for(const el of watched){
   if(!el.isConnected){watched.delete(el);observer?.unobserve?.(el);continue;}
   const r=el.getBoundingClientRect?.();if(!r||r.width<2||r.height<2)continue;
   const box=boxes[count]??(boxes[count]={x0:0,x1:0,y0:0,y1:0});count++;
   box.x0=(r.left-margin-c.left)/c.width*2-1;box.x1=(r.right+margin-c.left)/c.width*2-1;
   box.y1=1-(r.top-margin-c.top)/c.height*2;box.y0=1-(r.bottom+margin-c.top)/c.height*2;
  }
  boxes.length=count;
 }
 function watch(){
  if(!doc?.querySelectorAll)return;
  for(const selector of selectors)for(const el of doc.querySelectorAll(selector))if(!watched.has(el)){watched.add(el);observer?.observe?.(el);}
 }
 const inside=(x,y)=>{for(let i=0;i<count;i++){const b=boxes[i];if(x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1)return true;}return false;};
 if(typeof Observer==='function'){observer=new Observer(measure);if(canvas)observer.observe(canvas);}
 watch();measure();
 return {
  get boxes(){return boxes;},
  // Parts built later (a map's HUD, the story HUD): look for them again. Map arrival, not per frame.
  rescan(){watch();measure();},
  covers(x,y){return count>0&&inside(x,y);},
  // p {x,y} in device coordinates: if a HUD part covers it, slide it toward the middle of the
  // screen (the same side keeps the direction) to the first free place. True when moved.
  avoid(p){
   if(!count||!inside(p.x,p.y))return false;
   // Keep a lateral route cue on its side of the rider. A wide quest panel
   // can reach screen centre: moving straight inward would pin it to the saddle.
   if(Math.abs(p.x)>.22){
    let bestY=NaN,cost=Infinity;
    for(let i=0;i<count;i++){
     const b=boxes[i];if(p.x<=b.x0||p.x>=b.x1)continue;
     for(let side=0;side<2;side++){
      const y=side===0?b.y0-.005:b.y1+.005,delta=Math.abs(y-p.y);
      if(y<-.4||y>.3||delta>=cost||inside(p.x,y))continue;
      bestY=y;cost=delta;
     }
    }
    if(Number.isFinite(bestY)){p.y=bestY;return true;}
   }
   for(let i=1;i<=STEPS;i++){const k=1-i/STEPS,x=p.x*k,y=p.y*k;if(!inside(x,y)){p.x=x;p.y=y;return true;}}
   return false;   // even the middle is covered: leave it where it is
  },
  dispose(){disposed=true;observer?.disconnect?.();observer=null;watched.clear();boxes.length=0;count=0;},
 };
}
