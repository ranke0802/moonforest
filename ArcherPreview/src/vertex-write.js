// New numbers into the vertex buffer a mesh already has, as Mesh.updateVerticesData does it, without what that adds for
// a mesh whose buffers could have changed: it throws away the vertex array object and marks the material's switches, so
// both are made anew for the next drawing, every frame, for a cape or a sword's trail (2026-12-25). The buffer is the
// same one, of the same length; the picture is the same. For a mesh made with updatable vertex data, whose bounds the
// caller keeps. Off: ?vertexwrite=full.
let direct=true;
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('vertexwrite')==='full')direct=false;
export function setDirectVertexWrite(on){direct=!!on;}
export function writeVertices(mesh,kind,data){
 const geometry=mesh.geometry,buffer=direct?geometry?.getVertexBuffer?.(kind):null;
 // A buffer that lost its size (or a stand-in in a test) goes the long way.
 if(!buffer?.update||!buffer.isUpdatable?.()||buffer.getData?.()?.length!==data.length||!buffer.getBuffer?.()){mesh.updateVerticesData(kind,data,false,false);return false;}
 buffer.update(data);if(kind==='position')geometry._resetPointsArrayCache?.();return true;
}
