// Count the serialized geometry and animation inputs of completed startup models.
// Shared buffers belong to the plan once, regardless of how many LODs use them.
export function modelByteProgress(paths,sizes){
  const remaining=new Map();
  let total=0,loaded=0;
  for(const path of paths){
    const name=path.slice(path.lastIndexOf('/')+1);
    const size=sizes[name];
    if(!/\.(?:bin|gltf|glb)$/i.test(name)||remaining.has(name)||!Number.isSafeInteger(size)||size<=0)continue;
    remaining.set(name,size);
    total+=size;
  }
  return {
    get loaded(){return loaded;},total,
    finish(resources){
      for(const path of resources){
        const name=path.slice(path.lastIndexOf('/')+1);
        if(remaining.has(name)){loaded+=remaining.get(name);remaining.delete(name);}
      }
    },
  };
}
