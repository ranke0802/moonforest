// The canvas in CSS pixels, read once a frame. clientWidth makes the browser settle the page's layout, and every ink line bound its own
// width by it: with nine people in the village a twentieth of a frame's scripts (profile 2026-12-24).
const seen=new WeakMap();
export function canvasCss(engine){
 let size=seen.get(engine);if(!size)seen.set(engine,size={frame:NaN,width:0,height:0});
 if(size.frame!==engine.frameId){size.frame=engine.frameId;const canvas=engine.getRenderingCanvas?.();size.width=canvas?.clientWidth||engine.getRenderWidth();size.height=canvas?.clientHeight||engine.getRenderHeight();}
 return size;
}
