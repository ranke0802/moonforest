// The four pictures of c2-door (act4.js): the front of the inn that night, a lamp behind the panes of the room over the door; the place beside the door where nobody stands, and the lamp goes
// out; much later the boards by that window in the moonlight, on them her emblem, broken in two, its cord beside it; and by day a sheet of paper and her hand with a pen that has stopped.
// NOTHING of what was done to her is in any of them, and nobody but her: a hand and a sleeve, at the end.
//
// Everything stands in the set's own frame (data/chapter2/stage-act4a.js door): right and left as one looks at the house, metres from the wall, metres over the ground. The room is where it is,
// over the door (settlement-scenery.js: house-02-tall-home); the boards, the table and what lies on them are made here and go with the picture.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {loadOwnedModel} from '../../owned-model.js';
import {loadPropModel} from '../../prop-models.js';
import {PINCH} from '../pose-parts.js';
import {ease,frameOf,shapedLight,softLights,solids} from './act4a-parts.js';

// The panes of her window, in the set's frame: [left, right, low, high]; the glass lies `glass` metres behind the wall's face.
const PANES=Object.freeze([[-.19,.045,3.79,4.17],[.135,.43,3.79,4.17],[-.19,.045,4.23,4.56],[.135,.43,4.23,4.56]].map(Object.freeze)),GLASS=-.098;
const LAMP=Object.freeze([1,.66,.30]),PALE=Object.freeze([1,.84,.58]),MOON=Object.freeze([.42,.50,.86]),DAY=Object.freeze([1,.88,.66]);
// The boards of the room, over the ground; the table's top over them.
export const ROOM=Object.freeze({floor:3.06,table:.76,lamp:Object.freeze({out:2.6,dies:.75})});
// Where the two halves lie on the boards, and the sheet on the table: right, from the wall, turned by.
const HALVES=Object.freeze([[.02,-1.36,.35],[.155,-1.275,-.22]].map(Object.freeze)),SHEET=Object.freeze({at:Object.freeze([.02,-1.91]),turn:.10,wide:.21,long:.29,/* the end of the line, on the sheet */ends:Object.freeze([-.058,.074])});
// The crack: across the disc (its middle .0645 over its lowest point), in metres of the model.
const crack=(x,y)=>{const u=x*.94+(y-.0645)*.34,v=(y-.0645)*.94-x*.34;return u-.004+.0052*(Math.abs(((v*62+.3)%2+2)%2-1)*2-1)+.0022*Math.sin(v*210);};
// One mesh as two, cut where `side` changes its sign; each half its own geometry, the paint the same.
function halve(asset,side){
 for(const mesh of asset.meshes.slice()){
  const P=mesh.getVerticesData?.('position'),I=mesh.getIndices?.();if(!P||!I)continue;const N=mesh.getVerticesData('normal'),T=mesh.getVerticesData('uv'),halves=[0,1].map(()=>({positions:[],normals:[],uvs:[],indices:[]}));
  const at=i=>({p:[P[i*3],P[i*3+1],P[i*3+2]],n:N?[N[i*3],N[i*3+1],N[i*3+2]]:[0,0,1],t:T?[T[i*2],T[i*2+1]]:[0,0],s:side(P[i*3],P[i*3+1])}),mid=(a,b)=>{const k=a.s/(a.s-b.s),l=(u,v)=>u.map((x,i)=>x+(v[i]-x)*k);return {p:l(a.p,b.p),n:l(a.n,b.n),t:l(a.t,b.t),s:0};};
  const put=(h,ring)=>{const o=h.positions.length/3;for(const v of ring){h.positions.push(...v.p);h.normals.push(...v.n);h.uvs.push(...v.t);}for(let i=1;i+1<ring.length;i++)h.indices.push(o,o+i,o+i+1);};
  for(let i=0;i<I.length;i+=3){const tri=[at(I[i]),at(I[i+1]),at(I[i+2])];for(let h=0;h<2;h++){const inside=v=>h?v.s>=0:v.s<0,ring=[];for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if(inside(a))ring.push(a);if(inside(a)!==inside(b)&&a.s!==b.s)ring.push(mid(a,b));}if(ring.length>2)put(halves[h],ring);}}
  const other=mesh.clone(mesh.name+'-half',mesh.parent);other.makeGeometryUnique();mesh.makeGeometryUnique?.();
  for(const [one,h] of [[mesh,halves[0]],[other,halves[1]]]){const data=new VertexData();Object.assign(data,h);data.applyToMesh(one);}
  asset.meshes.push(other);if(!other.parent&&asset.rootNodes.includes(mesh))asset.rootNodes.push(other);
 }
 return asset;
}

export default function make(stage,set=globalThis.moonforestStageSets?.door){
 const scene=stage.scene,controller=new AbortController(),own=[],groups={front:[],floor:[],page:[]},herbs=[];let emblem=null,moonwort=null,lamp=null,glow=null,moon=null,day=null,time=0,out=NaN,shown='front',pen=null,closed=false;
 const at=frameOf(set,stage.height),yaw=set.yaw,keep=(one,...into)=>{own.push(one);for(const name of into)groups[name].push(one);return one;};
 const hand={right:new Vector3()},f=new Vector3(),t=new Vector3(),p=new Vector3(),tip=new Vector3(),top=new Vector3();
 function build(){
  // ---- before the door ----
  // His stool, and on it the lantern he walked her home with: it does not burn.
  const S=[.98,.30],W='#6b5138',I='#4a4c55',seat=.44,s=solids(),leg=(a)=>s.rod(at(S[0]+Math.cos(a)*.145,S[1]+Math.sin(a)*.145,.0),at(S[0]+Math.cos(a)*.085,S[1]+Math.sin(a)*.085,seat-.03),.019,.022,W,{sides:6,k:.9});
  s.rod(at(...S,seat-.045),at(...S,seat),.168,.172,W,{sides:11});for(const a of [.5,2.6,4.7])leg(a);
  const L=[S[0]-.01,S[1]+.01];s.rod(at(...L,seat),at(...L,seat+.022),.066,.066,I,{sides:6});s.rod(at(...L,seat+.225),at(...L,seat+.285),.076,.018,I,{sides:6});for(let k=0;k<6;k++){const a=k/6*Math.PI*2;s.rod(at(L[0]+Math.cos(a)*.058,L[1]+Math.sin(a)*.058,seat+.02),at(L[0]+Math.cos(a)*.058,L[1]+Math.sin(a)*.058,seat+.228),.0055,.0055,I,{sides:4});}
  s.rod(at(...L,seat+.02),at(...L,seat+.09),.021,.019,'#cfc6ae',{sides:7});s.rod(at(...L,seat+.09),at(...L,seat+.108),.0022,.0016,'#1d1a18',{sides:4});for(let k=0;k<9;k++){const u=k/9*Math.PI,v=(k+1)/9*Math.PI;s.rod(at(L[0]+Math.cos(u)*.05,L[1],seat+.27+Math.sin(u)*.075),at(L[0]+Math.cos(v)*.05,L[1],seat+.27+Math.sin(v)*.075),.0032,.0032,I,{sides:4,cap:false});}
  keep(s.mesh(scene,'v04-door-place',{pixels:.4}),'front');
  // The lamp in her room, seen on the panes; what of it comes down before the door.
  const w=(r,u)=>at(r,GLASS,u);lamp=keep(shapedLight(scene,'v04-door-panes',PANES.map(([l,r,lo,hi])=>[w(l,lo),w(r,lo),w(r,hi),w(l,hi)]),LAMP,{soft:.10}),'front');
  glow=keep(softLights(scene,'v04-door-lamp',5),'front');
  // ---- the boards by the window ----
  const b=solids(),F=ROOM.floor,wood=['#5d4a3a','#665140','#54432f','#5f4b38','#6a5443','#574637'];
  b.quad([at(-2.2,.0,F-.03),at(2.2,.0,F-.03),at(2.2,-3.4,F-.03),at(-2.2,-3.4,F-.03)],'#120d0a');
  for(let i=0;i<20;i++){const l=-2.2+i*.22,r=l+.213,joint=-.1-((i*.83)%1)*2.1-.55;for(const [n,m] of [[0,joint],[joint-.006,-3.4]]){const k=.86+.24*((i*7+(n?3:0))%5)/5;b.quad([at(l,n,F),at(r,n,F),at(r,m,F),at(l,m,F)],wood[(i*5+(n?2:0))%6],k);
    // the grain, and the heads of the nails
    for(let g=0;g<3;g++){const x=l+.04+g*.065+((i+g)%3)*.008;b.quad([at(x,n-.02,F+.0008),at(x+.0035,n-.02,F+.0008),at(x+.009,m+.02,F+.0008),at(x+.0055,m+.02,F+.0008)],wood[(i*5)%6],k*.66);}
    for(const x of [l+.03,r-.03])b.rod(at(x,m+.035,F),at(x,m+.035,F+.002),.0045,.004,'#2b2523',{sides:5});}}
  keep(b.mesh(scene,'v04-door-boards',{outline:null,pixels:0}),'floor','page');
  // The moon through that window: its four panes on the boards, drawn long and a little aside.
  const M=(r,u)=>at(r*1.04-.20+(u-3.06)*.17,-.36-(u-ROOM.floor)*1.02,F+.004);moon=keep(shapedLight(scene,'v04-door-moon',PANES.map(([l,r,lo,hi])=>[M(l,lo),M(r,lo),M(r,hi),M(l,hi)]),MOON,{soft:.13}),'floor');
  // Her cord, from the half that has its ring: a loose turn on the boards.
  const c=solids(),[hx,ha,ht]=HALVES[0],ring=(d,e)=>[hx+Math.cos(ht)*d-Math.sin(ht)*e,ha+Math.sin(ht)*d+Math.cos(ht)*e],way=[ring(.0,.071),ring(-.035,.115),ring(-.115,.140),ring(-.215,.105),ring(-.275,.010),ring(-.235,-.085),ring(-.130,-.118),ring(-.060,-.075),ring(-.085,.000),ring(-.180,.030),ring(-.300,-.030),ring(-.390,-.120)];
  const curve=u=>{const n=way.length-1,i=Math.min(n-1,Math.floor(u*n)),k=u*n-i,q=j=>way[Math.max(0,Math.min(n,j))],[A,B,C,D]=[q(i-1),q(i),q(i+1),q(i+2)];return [0,1].map(j=>.5*(2*B[j]+(C[j]-A[j])*k+(2*A[j]-5*B[j]+4*C[j]-D[j])*k*k+(3*B[j]-A[j]-3*C[j]+D[j])*k*k*k));};
  let last=null;for(let i=0;i<=46;i++){const [x,y]=curve(i/46),over=.0042+(i>27&&i<33?.0062:0),q=at(x,y,F+over);if(last)c.rod(last,q,.0036,.0036,'#7d6a9c',{sides:5,cap:false,k:.9+.1*(i%2)});last=q;}
  keep(c.mesh(scene,'v04-door-cord',{outline:null,pixels:0}),'floor');
  // ---- the table ----
  const T=F+ROOM.table,d=solids(),oak=['#8a6a48','#93724e','#826243','#8d6d4a'];for(let i=0;i<4;i++){const n=-1.28-i*.215;d.box(...at(0,n-.1055,T-.018),1.36,.036,.209,oak[i],{yaw:yaw+Math.PI,k:.96+.05*(i%2)});for(let g=0;g<3;g++){const y=n-.04-g*.06;d.quad([at(-.67,y,T+.0006),at(.67,y+.012,T+.0006),at(.67,y+.009,T+.0006),at(-.67,y-.003,T+.0006)],oak[i],.74);}}
  // One sheet, a line on it, and nothing under the line. An ink pot, and the sheets that are still empty.
  const [px,pa]=SHEET.at,on=(x,y,u)=>{const q=Math.cos(SHEET.turn),z=Math.sin(SHEET.turn);return at(px+x*q-y*z,pa+x*z+y*q,T+u);},wd=SHEET.wide/2,lg=SHEET.long/2;
  for(let i=0;i<4;i++){const y0=-lg+i*lg/2,y1=y0+lg/2,h0=.0022+(i===0?.004:0),h1=.0022+(i===3?.007:0);d.quad([on(-wd,y0,h0),on(wd,y0,h0),on(wd,y1,h1),on(-wd,y1,h1)],'#efe5cf',.99+.01*(i%2));}
  // Words as a hand writes them, too small to be read: loops and strokes on one line, the last of them under the pen.
  {let u=0;const [ex,ey]=SHEET.ends,words=[.026,.017,.031,.013,.024],gap=.0052,all=words.reduce((a,b)=>a+b,0)+gap*(words.length-1);let x0=ex+all;for(const [w,long] of words.entries()){const n=Math.round(long/.00085);let last=null;for(let i=0;i<=n;i++){const k=i/n,wave=u+i*.62,h=.0017+.0011*Math.sin(w*2.1+i*.19)+(i%23===7?.0026:0),x=x0-k*long+.0011*Math.cos(wave),y=ey+h*Math.sin(wave)+.0004*Math.sin(i*.05+w);if(last){const [a,b]=last,dx=x-a,dy=y-b,l=Math.hypot(dx,dy)||1,t=.00042+.00022*Math.max(0,-dy/l),nx=-dy/l*t,ny=dx/l*t;d.quad([on(a+nx,b+ny,.0036),on(x+nx,y+ny,.0036),on(x-nx,y-ny,.0036),on(a-nx,b-ny,.0036)],'#262036');}last=[x,y];}u+=n*.62;x0-=long+gap;}}
  for(let i=0;i<4;i++)d.quad([at(-.42+i*.004,-1.50-i*.003,T+.001+i*.0012),at(-.21+i*.006,-1.53-i*.002,T+.001+i*.0012),at(-.25+i*.006,-1.81,T+.001+i*.0012),at(-.46+i*.004,-1.78,T+.001+i*.0012)],'#e9dfc8',.93+.02*i);
  d.rod(at(-.15,-1.62,T),at(-.15,-1.62,T+.045),.030,.027,'#39404f',{sides:9});d.rod(at(-.15,-1.62,T+.045),at(-.15,-1.62,T+.058),.015,.016,'#39404f',{sides:9});d.rod(at(-.15,-1.62,T+.0581),at(-.15,-1.62,T+.0585),.012,.012,'#0f0d16',{sides:9});
  keep(d.mesh(scene,'v04-door-table',{pixels:.35}),'page');
  day=keep(shapedLight(scene,'v04-door-day',PANES.map(([l,r,lo,hi])=>{const D=(x,u)=>at(x*1.35+.02+(u-3.79)*.30,-1.52-(u-3.79)*.62,T+.012);return [D(l,lo),D(r,lo),D(r,hi),D(l,hi)];}),DAY,{soft:.2}),'page');
  // The pen: a goose quill, cut.
  const q=solids();q.rod([0,0,0],[0,.030,0],.0006,.0021,'#3a3236',{sides:5});q.rod([0,.030,0],[0,.205,0],.0022,.0014,'#e6dfd2',{sides:6});for(let i=0;i<7;i++){const y=.095+i*.0165,k=1-Math.abs(i-3.4)*.09;q.quad([[.001,y,0],[.014*k,y+.014,.002],[.013*k,y+.030,.002],[.001,y+.0165,0]],'#f1ece2',.98-.03*(i%2));q.quad([[-.001,y,0],[-.009*k,y+.015,.001],[-.008*k,y+.030,.001],[-.001,y+.0165,0]],'#e9e3d8',.96-.03*(i%2));}
  pen=keep(q.mesh(scene,'v04-door-pen',{outline:null,pixels:0}),'page').mesh;
 }
 // Bundles of herbs hung head down under the beam to dry: the flowers of the hill she went for with him, without their leaves.
 function hang(model){
  moonwort=model;const mesh=model.meshes.find(one=>one.getTotalVertices?.()>0);if(!mesh)return;const P=mesh.getVerticesData('position'),I=mesh.getIndices(),kept=[];for(let i=0;i<I.length;i+=3)if(P[I[i]*3+1]>.12&&P[I[i+1]*3+1]>.12&&P[I[i+2]*3+1]>.12)kept.push(I[i],I[i+1],I[i+2]);if(kept.length)mesh.setIndices(kept);
  for(const [i,[r,up,size]] of [[-1.05,2.80,.86],[-.80,2.80,.74],[.68,2.80,.80]].entries()){const one=i?mesh.createInstance('v04-door-herbs-'+i):mesh;one.parent=null;one.isPickable=false;const [x,y,z]=at(r,.03,up);one.position.set(x,y+.12*size,z);one.rotationQuaternion=null;one.rotation.set(0,i*2.1,Math.PI);one.scaling.set(.42*size,size,.42*size);one.setEnabled(false);herbs.push({mesh:one,x,y:y+.12*size,phase:i*1.9,long:.35*size});groups.front.push({mesh:one});}
 }
 function lay(model){
  emblem=model;for(const mesh of model.meshes){if(!mesh.getTotalVertices?.())continue;const half=/-half/.test(mesh.name)?1:0,[r,a,turn]=HALVES[half],[x,y,z]=at(r,a,ROOM.floor+.0062);mesh.parent=null;mesh.position.set(x,y,z);mesh.rotationQuaternion=null;mesh.rotation.set(-Math.PI/2,yaw+Math.PI-turn,0);mesh.isPickable=false;mesh.setEnabled(false);groups.floor.push({mesh});}
 }
 const show=name=>{shown=name;for(const key of ['front','floor','page'])for(const one of groups[key])one.mesh.setEnabled(false);for(const one of groups[name]??[])one.mesh.setEnabled(true);};
 const pageOf=name=>name==='floor'?'floor':name==='page'?'page':'front';
 return {
  async prepare(){
   build();const load=(id,change)=>loadPropModel(scene,id,{signal:controller.signal,...(change?{load:(...a)=>loadOwnedModel(...a).then(change)}:{})}).then(model=>{if(closed){model.dispose();return;}(id==='moonwort'?hang:lay)(model);}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] '+id+' in the picture',error);});
   await Promise.all([load('moonwort'),load('holy-emblem',asset=>halve(asset,crack)),...own.map(one=>one.settled)]);
  },
  open(){time=0;out=NaN;show(pageOf(stage.cam));},
  shot(name){const next=pageOf(name);if(next!==shown)show(next);},
  // 'out': the lamp behind the panes, a moment after the picture has come (until then `out` is no number).
  act(name){if(name==='out')out=-ROOM.lamp.out;},
  // Her right hand on the paper, where the line ends (the wrist: party/poses/act4a.js write).
  reach(one){if(one.role!=='e'||shown!=='page')return null;const [x,y,z]=at(SHEET.at[0]+SHEET.ends[0]-.075,SHEET.at[1]+SHEET.ends[1]-.094,ROOM.floor+ROOM.table+.048);hand.right.set(x,y,z);return hand;},
  update(dt){
   time+=dt;out+=dt;
   if(shown==='front'){
    const lit=out>=0?1-ease(out/ROOM.lamp.dies):1,flame=lit*(.90+.06*Math.sin(time*7.3)+.04*Math.sin(time*12.9+1.3)),gust=.5+.5*Math.sin(time*.47)*Math.sin(time*.21+1);
    lamp.level(flame*.92);const n=at(.12,GLASS+.012,4.02),halo=at(.12,.02,4.12),step=at(.1,1.15,.035);
    glow.spot(0,n[0],n[1],n[2],.085,.11,PALE,.62*flame);glow.sheet(1,halo[0],halo[1],halo[2],yaw,1.05,.92,LAMP,.17*flame);glow.pool(2,step[0],step[1],step[2],yaw,1.15,1.35,LAMP,.105*flame);
    const sill=at(.12,.20,3.62);glow.sheet(3,sill[0],sill[1],sill[2],yaw,.62,.10,LAMP,.22*flame);const wet=at(-.1,.42,.17);glow.pool(4,wet[0],wet[1],wet[2],yaw,.52,.26,LAMP,.10*flame);glow.send();
    for(let i=0;i<herbs.length;i++){const h=herbs[i],a=(.035+.085*gust)*Math.sin(time*(1.7+.2*i)+h.phase)+.05*gust;h.mesh.rotation.x=a;h.mesh.rotation.z=Math.PI+a*.45*Math.cos(time*.9+h.phase);}
   }else if(shown==='floor')moon.level(.36+.17*Math.sin(time*.42-.6)+.03*Math.sin(time*1.1));
   else day.level(.20+.03*Math.sin(time*1.3)+.02*Math.sin(time*2.9+1));
  },
  draw(){
   if(shown!=='page'||!pen)return;const one=stage.people.get('e'),wrist=one?.rig?.find('mixamorig:RightHand'),finger=one?.rig?.find('mixamorig:RightHandMiddle1'),thumb=one?.rig?.find('mixamorig:RightHandThumb1');if(!wrist||!finger||!thumb)return;
   for(const node of [wrist,finger,thumb])node.computeWorldMatrix(true);finger.absolutePosition.subtractToRef(wrist.absolutePosition,f);f.normalize();thumb.absolutePosition.subtractToRef(wrist.absolutePosition,t);const k=Vector3.Dot(t,f);t.x-=f.x*k;t.y-=f.y*k;t.z-=f.z*k;t.normalize();Vector3.CrossToRef(f,t,p);if(p.y>0)p.scaleInPlace(-1);
   // Between thumb and forefinger; its point where the last stroke ends, its feather back over the hand.
   top.copyFrom(wrist.absolutePosition);top.addInPlace(f.scaleToRef(PINCH[0],tip));top.addInPlace(t.scaleToRef(PINCH[1],tip));top.addInPlace(p.scaleToRef(PINCH[2],tip));
   tip.copyFrom(top);tip.x+=f.x*.030+t.x*.004;tip.z+=f.z*.030+t.z*.004;tip.y=set.y+ROOM.floor+ROOM.table+.0036;
   top.subtractInPlace(tip);top.normalize();pen.position.copyFrom(tip);const lean=Math.acos(Math.max(-1,Math.min(1,top.y))),turn=Math.atan2(top.x,top.z);pen.rotation.set(lean,turn,0);
  },
  close(){closed=true;controller.abort();for(const one of herbs)if(one.mesh!==moonwort?.meshes[0]&&!one.mesh.isDisposed())one.mesh.dispose();herbs.length=0;for(const one of own.splice(0))one.dispose();emblem?.dispose();moonwort?.dispose();emblem=moonwort=lamp=glow=moon=day=pen=null;for(const key in groups)groups[key].length=0;},
 };
}
