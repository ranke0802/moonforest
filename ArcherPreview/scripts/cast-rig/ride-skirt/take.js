window.__take=async(tag)=>{const F=__film;F.freeze();__key(0,'KeyW');__key(0,'ShiftLeft');await F.step(25);let k=0;const put=async n=>{await __send(tag+'-'+n+'.json',__dump(k++===0));};
await put('stand');__key(1,'KeyW');await F.step(20);for(let i=0;i<8;i++){await F.step(4);await put('walk'+i);}
__key(1,'KeyW','ShiftLeft');await F.step(30);for(let i=0;i<10;i++){await F.step(2);await put('gallop'+i);}__key(0,'KeyW');__key(0,'ShiftLeft');const r=moonforestQA.world.riding;return {k,gait:r.gait};};1
