import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {propMaterial} from './placeholder-actor.js';

// Each section is [height, half-width, half-depth]. The square profile has
// bevelled corners. All the sections of a tool share one painted draw.
const square=[[-.78,-1],[.78,-1],[1,-.78],[1,.78],[.78,1],[-.78,1],[-1,.78],[-1,-.78]];
const round=Array.from({length:14},(_,i)=>[Math.cos(i*2*Math.PI/14),Math.sin(i*2*Math.PI/14)]);
export function forgeModel(scene,key){
 const positions=[],indices=[],colors=[],normals=[];
 function solid(rings,color,{x=0,y=0,z=0,horizontal=false,profile=square}={}){
  const paint=Color3.FromHexString(color);
  const rows=rings.map(([h,a,b])=>profile.map(([u,v])=>horizontal?[x+h,y-a*u,z+b*v]:[x+a*u,y+h,z+b*v]));
  function face(points){
   const [a,b,c]=points,ab=b.map((n,i)=>n-a[i]),ac=c.map((n,i)=>n-a[i]);
   const nx=ac[1]*ab[2]-ac[2]*ab[1],ny=ac[2]*ab[0]-ac[0]*ab[2],nz=ac[0]*ab[1]-ac[1]*ab[0],len=Math.hypot(nx,ny,nz)||1;
   const light=(-.35*nx+.85*ny-.4*nz)/len,k=light>.62?1:light>.1?.85:light>-.35?.67:.48;
   const start=positions.length/3;
   for(const p of points){positions.push(...p);normals.push(nx/len,ny/len,nz/len);colors.push(paint.r*k,paint.g*k,paint.b*k,1);}
   for(let i=1;i<points.length-1;i++)indices.push(start,start+i,start+i+1);
  }
  for(let i=1;i<rows.length;i++)for(let j=0;j<profile.length;j++){
   const next=(j+1)%profile.length;face([rows[i-1][j],rows[i-1][next],rows[i][next],rows[i][j]]);
  }
  face([...rows[0]].reverse());face(rows.at(-1));
 }
 if(key==='anvil'){
  solid([[-.60,.23,.205],[-.56,.26,.22],[-.29,.235,.20],[-.25,.22,.185]],'#925f37',{profile:round});
  for(const h of [-.53,-.32])solid([[h,.25,.218],[h+.023,.25,.218]],'#585554',{profile:round});
  solid([[-.26,.228,.127],[-.242,.24,.136],[-.20,.21,.115],[-.17,.132,.078],[-.113,.103,.067],[-.083,.135,.081],[-.059,.214,.102]],'#596574');
  solid([[-.081,.266,.107],[-.024,.279,.114],[-.008,.278,.113],[0,.267,.105]],'#9eaab4');
  solid([[.226,.076,.106],[.30,.068,.086],[.376,.051,.059],[.448,.026,.032],[.50,.005,.006]],'#84909d',{y:-.068,horizontal:true,profile:round});
  solid([[-.355,.028,.076],[-.343,.03,.085],[-.246,.035,.094]],'#727d88',{y:-.053,horizontal:true});
 }else if(key==='hammer'){
  solid([[-.79,.018,.019],[-.66,.019,.018],[-.50,.015,.016],[-.413,.022,.021],[-.337,.02,.019],[-.326,.017,.017]],'#ad7646',{horizontal:true,profile:round});
  for(let i=0;i<5;i++){const x=-.467+i*.021;solid([[x,.023,.022],[x+.014,.023,.022]],'#77533d',{horizontal:true,profile:round});}
  solid([[-.11,.049,.042],[-.104,.054,.047],[-.091,.054,.047],[-.071,.046,.04],[-.035,.042,.038],[.012,.048,.043],[.044,.044,.038],[.096,.021,.03],[.109,.013,.025]],'#87929c',{x:-.765});
  solid([[-.11,.05,.043],[-.105,.054,.047]],'#bcc9d0',{x:-.765});
 }else{
  // These three armour items have inventory illustrations but no wearable model.
  const metal=key==='guard-armor',hunter=key==='hunter-coat';
  const body=metal?'#85909b':hunter?'#80573c':'#9a7250',edge=metal?'#424c58':'#513b31';
  solid([[-.24,.164,.079],[-.20,.16,.084],[-.06,.117,.076],[.066,.165,.095],[.134,.163,.086],[.17,.094,.063]],body,{profile:round});
  solid([[-.11,.13,.083],[-.083,.129,.083]],edge,{profile:round});
  solid([[.153,.087,.06],[.184,.077,.054],[.188,.065,.047]],edge,{profile:round});
  for(const x of [-.15,.15]){
   solid([[.068,.051,.067],[.112,.065,.083],[.15,.053,.067],[.16,.027,.041]],metal?'#aeb9be':hunter?'#c1aa8e':'#785239',{x,profile:round});
  }
  solid([[-.108,.023,.008],[-.08,.023,.008]],'#b99c62',{z:.084});
 }
 const data=new VertexData();Object.assign(data,{positions,normals,colors,indices});
 const mesh=new Mesh('v03-forge-'+key,scene);data.applyToMesh(mesh);mesh.material=propMaterial(scene);return mesh;
}
