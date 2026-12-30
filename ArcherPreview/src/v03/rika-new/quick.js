// Where a joint is in the world, asked for by force (computeWorldMatrix(true)): Babylon then works out that joint and every one of its parents anew, however often it is asked. Her movements ask
// so some three hundred times a frame, a finger with thirteen parents each time. These nodes answer the same with the same numbers, but work out only what has changed since: a value of
// their own (every vector and quaternion of Babylon's says so itself), or a parent.
// Only for nodes of our own: plain ones, without a pivot, a billboard or a frozen matrix.
const answers=new Map();
function answer(plain){
 let quick=answers.get(plain);if(quick)return quick;
 quick=function(force=false,camera=null){
  if(!force)return plain.call(this,false,camera);
  const up=this._parentNode;if(up)up.computeWorldMatrix(true);
  if(!this._isDirty&&this._isSynchronized()&&(!up||this._parentUpdateId===up._childUpdateId)){this._currentRenderId=this.getScene().getRenderId();return this._worldMatrix;}
  this._isDirty=true;return plain.call(this,false,camera);
 };
 quick.plain=plain;answers.set(plain,quick);return quick;
}
export const QUICK={on:true};// (tests: false, to compare)
export function quickMatrices(nodes){if(!QUICK.on)return;for(const node of nodes){const now=node?.computeWorldMatrix;if(now&&!now.plain)node.computeWorldMatrix=answer(now);}}
