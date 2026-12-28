// The canvas in CSS pixels. clientWidth makes the browser settle the page's layout there and then, and every ink line bound its own
// width by it: with nine people in the village a twentieth of a frame's scripts (profile 2026-12-24). So it was read once a frame; but the
// one read still settled the whole HUD in the middle of the frame, 1 to 3 % of the scripts (profile 2026-12-28), for a number that
// changes when the phone is turned. The browser says when it does (ResizeObserver, after the layout of that very frame): read again then,
// on the next frame. Without an observer: once a frame, as before.
const seen=new WeakMap();
function watch(size,canvas){
 size.observer?.disconnect();size.observer=null;size.canvas=canvas;
 const Observer=canvas?.ownerDocument?.defaultView?.ResizeObserver;
 if(typeof Observer==='function'){size.observer=new Observer(()=>{size.frame=NaN;});size.observer.observe(canvas);}
}
export function canvasCss(engine){
 let size=seen.get(engine);if(!size)seen.set(engine,size={frame:NaN,width:0,height:0,canvas:null,observer:null});
 if(size.frame===engine.frameId||(size.observer!==null&&size.frame===size.frame))return size;
 const canvas=engine.getRenderingCanvas?.()??null;if(canvas!==size.canvas)watch(size,canvas);
 size.frame=engine.frameId;size.width=canvas?.clientWidth||engine.getRenderWidth();size.height=canvas?.clientHeight||engine.getRenderHeight();
 return size;
}
