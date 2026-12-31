// Chapter 1 closing scene (home-letter): Rika writing to the Church by candlelight in the room
// Milona kept for Elena upstairs at the inn, with Milona looking on from the doorway.
// Replaces the old 2D painting with the live 3D new Rika & Milona models, keeping the five lines intact.
// Uses the same upstairs room frame as act4a-door.js (house-02-tall-home, floor 3.06 m, table +0.76 m).
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ROOM} from './act4a-door.js';
import {clamp,ease,frameOf,shapedLight,softLights,solids} from './act4a-parts.js';

const PANES=Object.freeze([[-.19,.045,3.79,4.17],[.135,.43,3.79,4.17],[-.19,.045,4.23,4.56],[.135,.43,4.23,4.56]].map(Object.freeze));
const LAMP=Object.freeze([1,.70,.34]),FLAME=Object.freeze([1,.88,.62]),MOON=Object.freeze([.34,.52,.86]);

// Rika sits at (r, a) facing yaw = set.yaw + turn deg; the desk stands directly before her.
export const LETTER_LAYOUT=Object.freeze({
 floor:ROOM.floor,
 table:ROOM.table,
 rika:Object.freeze({r:.48,a:-1.15,turn:162}),
 milona:Object.freeze({r:-.62,a:-1.25,turn:110}),
 desk:Object.freeze({r:.65,a:-1.68,turn:162,wide:1.22,deep:.64}),
});

export default function make(stage,set){
 const scene=stage.scene,own=[];
 const at=frameOf(set,stage.height),yaw=set.yaw;
 const keep=one=>{own.push(one);return one;};
 const turnRad=LETTER_LAYOUT.rika.turn*Math.PI/180,sr=Math.sin(turnRad),cr=Math.cos(turnRad);
 // Point in desk/Rika local frame: (left, fwd, upFromTable) -> world [x, y, z]
 // With Rika facing (dr=sr, da=cr), her left vector in (r, a) is (dr=cr, da=-sr)? Let's verify:
 // At turn=0 (+a), left is -r (since +r is screen right when looking +a).
 // Rotating (-1, 0) by turnRad clockwise toward +a: left = (-cos(turn), sin(turn)) in (r, a).
 const deskAt=(left,fwd,up=0)=>{
  const r=LETTER_LAYOUT.desk.r-cr*left+sr*fwd;
  const a=LETTER_LAYOUT.desk.a+sr*left+cr*fwd;
  return at(r,a,LETTER_LAYOUT.floor+LETTER_LAYOUT.table+up);
 };
 const rikaWorld=at(LETTER_LAYOUT.rika.r,LETTER_LAYOUT.rika.a,LETTER_LAYOUT.floor);
 const rikaYaw=yaw+turnRad;

 let roomMesh=null,letterOpen=null,letterFolded=null,journalClosed=null,journalOpen=null,penMesh=null;
 let moonWindow=null,moonFloor=null,glow=null;
 let time=0,glanceTarget=0,glanceNow=0,journalTarget=0,journalNow=0,opened=false;
 let savedPlayer=null,savedRika=null;
 const handPos=new Vector3(),tipPos=new Vector3();

 function build(){
  const F=LETTER_LAYOUT.floor,T=F+LETTER_LAYOUT.table;
  const s=solids();

  // ---- Floor boards & dark under-backing ----
  const wood=['#4f3e31','#584536','#48382c','#544233','#5c4838','#4b3b2f'];
  s.quad([at(-2.1,.02,F-.006),at(2.1,.02,F-.006),at(2.1,-3.35,F-.006),at(-2.1,-3.35,F-.006)],'#110c09');
  for(let i=0;i<18;i++){
   const l=-2.05+i*.228,r=l+.222;
   s.quad([at(l,0,F),at(r,0,F),at(r,-3.3,F),at(l,-3.3,F)],wood[i%wood.length],.9+.1*(i%3)/2);
  }

  // ---- Walls enclosing the cozy upstairs room, leaving the 4-pane window open at a=0 ----
  const wall='#353746',beam='#3c2c20',sill='#523c2c',H=F+2.42;
  // Window wall (a = -0.02): left of window, right of window, below sill, above header
  s.quad([at(-2.05,-.02,F),at(-.21,-.02,F),at(-.21,-.02,H),at(-2.05,-.02,H)],wall,.94);
  s.quad([at(.45,-.02,F),at(2.05,-.02,F),at(2.05,-.02,H),at(.45,-.02,H)],wall,.92);
  s.quad([at(-.21,-.02,F),at(.45,-.02,F),at(.45,-.02,3.77),at(-.21,-.02,3.77)],wall,.86);
  s.quad([at(-.21,-.02,4.58),at(.45,-.02,4.58),at(.45,-.02,H),at(-.21,-.02,H)],wall,.88);
  // Window frame, sill, and diamond/cross mullions
  s.box(...at(.12,-.07,3.74),.82,.06,.16,sill,{yaw});
  s.box(...at(.12,-.05,4.59),.78,.05,.10,beam,{yaw});
  s.box(...at(-.21,-.05,4.17),.05,.86,.10,beam,{yaw});
  s.box(...at(.45,-.05,4.17),.05,.86,.10,beam,{yaw});
  s.box(...at(.09,-.045,4.17),.032,.82,.05,beam,{yaw});
  s.box(...at(.12,-.045,4.20),.66,.032,.05,beam,{yaw});
  // Left, right, back walls & ceiling (all outside the 5 camera cones)
  s.quad([at(-2.05,0,F),at(-2.05,-3.3,F),at(-2.05,-3.3,H),at(-2.05,0,H)],wall,.84);
  s.quad([at(2.05,-3.3,F),at(2.05,0,F),at(2.05,0,H),at(2.05,-3.3,H)],wall,.86);
  s.quad([at(2.05,-3.3,F),at(-2.05,-3.3,F),at(-2.05,-3.3,H),at(2.05,-3.3,H)],wall,.78);
  s.quad([at(-2.05,0,H),at(2.05,0,H),at(2.05,-3.3,H),at(-2.05,-3.3,H)],'#262430',.8);
  // Exposed timber beams along the walls and ceiling
  for(const zBeam of [-.08,-1.55,-3.15])s.box(...at(0,zBeam,H-.07),4.06,.12,.12,beam,{yaw});
  s.box(...at(-1.98,-.08,F+1.2),.12,2.40,.12,beam,{yaw});
  s.box(...at(1.98,-.08,F+1.2),.12,2.40,.12,beam,{yaw});

  // ---- Small wildflower vase on the windowsill (left of window) ----
  s.rod(at(-.13,-.08,3.77),at(-.13,-.08,3.91),.042,.028,'#7c6c60',{sides:8});
  for(const [dx,dz,h,c] of [[0,0,.15,'#ece5d4'],[-.04,.02,.13,'#e7dfc6'],[.035,-.02,.14,'#d8e2cf'],[-.02,-.03,.11,'#f1ead9']]){
   s.rod(at(-.13,-.08,3.90),at(-.13+dx,-.08+dz,3.90+h),.003,.002,'#496548',{sides:4});
   s.rod(at(-.13+dx,-.08+dz,3.90+h),at(-.13+dx,-.08+dz,3.90+h+.022),.015,.006,c,{sides:6});
  }

  // ---- Elena's bed in the right-rear corner (r=1.42, a=-0.82) ----
  const bedW=.96,bedL=1.82,bedH=.44;
  s.box(...at(1.42,-.92,F+bedH*.5),bedW,bedH,.06,beam,{yaw});
  s.box(...at(1.42,-.92,F+bedH*.48),bedW-.04,bedH*.55,bedL,'#523d2d',{yaw});
  s.box(...at(1.42,-.92,F+bedH+.07),bedW-.08,.14,bedL-.08,'#4f6084',{yaw}); // moonlit blanket
  s.box(...at(1.42,-.24,F+bedH+.17),.64,.10,.34,'#7a89a8',{yaw}); // pillow
  s.box(...at(1.42,-.06,F+.48),bedW,.94,.06,'#4b3626',{yaw}); // headboard
  // Wall shelf above the bed with two small bottles
  s.box(...at(1.38,-.14,F+1.45),.72,.04,.18,'#4d3929',{yaw});
  s.rod(at(1.22,-.14,F+1.47),at(1.22,-.14,F+1.58),.025,.020,'#5f6f78',{sides:7});
  s.rod(at(1.34,-.14,F+1.47),at(1.34,-.14,F+1.55),.020,.015,'#75675a',{sides:7});

  // ---- Writing desk & wooden chair ----
  const oak=['#7b5c3e','#846344','#74563a'];
  s.box(...deskAt(0,0,-.022),LETTER_LAYOUT.desk.wide,.044,LETTER_LAYOUT.desk.deep,oak[0],{yaw:rikaYaw});
  for(const sx of [-.54,.54])for(const sz of [-.26,.26]){
   s.rod(deskAt(sx,sz,-LETTER_LAYOUT.table),deskAt(sx,sz,-.04),.024,.028,'#543d29',{sides:6});
  }
  // Wooden chair under Rika (seat at 0.45 m, backrest behind her so it never blocks front/side cameras)
  const chairAt=(l,f,u)=>at(LETTER_LAYOUT.rika.r-cr*l+sr*f,LETTER_LAYOUT.rika.a+sr*l+cr*f,F+u);
  s.box(...chairAt(0,-.02,.435),.46,.036,.44,'#5e432c',{yaw:rikaYaw});
  for(const sx of [-.19,.19])for(const sz of [-.20,.17])s.rod(chairAt(sx,sz,0),chairAt(sx,sz,.43),.018,.020,'#493422',{sides:6});
  for(const sx of [-.19,.19])s.rod(chairAt(sx,-.21,.44),chairAt(sx,-.24,.90),.018,.016,'#493422',{sides:6});
  s.box(...chairAt(0,-.23,.76),.40,.14,.028,'#5a402a',{yaw:rikaYaw});

  // ---- Brass candlestick (left-front of desk from viewer = Rika's right-far side, below face line) ----
  const cBase=deskAt(-.42,.08,0);
  s.rod(cBase,deskAt(-.42,.08,.016),.064,.058,'#8c7240',{sides:10});
  s.rod(deskAt(-.42,.08,.016),deskAt(-.42,.08,.044),.024,.028,'#9d8048',{sides:8});
  s.rod(deskAt(-.42,.08,.042),deskAt(-.42,.08,.168),.021,.018,'#e7dcc4',{sides:9}); // wax
  s.rod(deskAt(-.42,.08,.168),deskAt(-.42,.08,.182),.0025,.0018,'#1d1714',{sides:4}); // wick
  // ---- Inkwell (to Rika's left-front on the desk) ----
  s.rod(deskAt(.18,.06,0),deskAt(.18,.06,.042),.030,.026,'#31384a',{sides:9});
  s.rod(deskAt(.18,.06,.042),deskAt(.18,.06,.056),.014,.016,'#31384a',{sides:9});
  s.rod(deskAt(.18,.06,.056),deskAt(.18,.06,.058),.011,.011,'#0d0b14',{sides:8});

  roomMesh=keep(s.mesh(scene,'v04-letter-room',{pixels:.35}));

  // ---- Open letter sheet (lines 1-4) ----
  const lo=solids();
  const sheet=(l,f,u)=>deskAt(-.02+l,-.04+f,u);
  lo.quad([sheet(-.12,-.15,.003),sheet(.12,-.15,.003),sheet(.12,.15,.004),sheet(-.12,.15,.004)],'#efe4cc');
  for(let row=0;row<4;row++){
   const z=.09-row*.042,len=.16-(row===3?.06:0);
   lo.quad([sheet(.08,z,.005),sheet(.08-len,z,.005),sheet(.08-len,z-.007,.005),sheet(.08,z-.007,.005)],'#2d2638');
  }
  letterOpen=keep(lo.mesh(scene,'v04-letter-sheet',{outline:null,pixels:0}));

  // ---- Folded letter (line 5) ----
  const lf=solids();
  lf.box(...deskAt(-.20,-.05,.009),.15,.012,.10,'#ece0c6',{yaw:rikaYaw+.18});
  letterFolded=keep(lf.mesh(scene,'v04-letter-folded',{pixels:.25}));

  // ---- Closed purple-ribbon journal (lines 1-4) ----
  const jc=solids();
  jc.box(...deskAt(.34,-.03,.017),.17,.034,.23,'#5e4535',{yaw:rikaYaw-.12});
  jc.box(...deskAt(.34,-.03,.035),.174,.005,.028,'#8a65a6',{yaw:rikaYaw-.12}); // purple ribbon
  jc.box(...deskAt(.34,-.03,.035),.028,.005,.234,'#8a65a6',{yaw:rikaYaw-.12});
  journalClosed=keep(jc.mesh(scene,'v04-letter-journal-closed',{pixels:.3}));

  // ---- Open journal (line 5: "첫 장의 날짜는 지난해 봄이었다") ----
  const jo=solids();
  jo.box(...deskAt(.15,-.03,.010),.36,.016,.24,'#5b4232',{yaw:rikaYaw-.04});
  // Left & right cream pages
  jo.box(...deskAt(.235,-.03,.021),.165,.010,.22,'#efe6d2',{yaw:rikaYaw-.04});
  jo.box(...deskAt(.065,-.03,.021),.165,.010,.22,'#eae0ca',{yaw:rikaYaw-.04});
  // Date header & handwritten strokes on the first page
  for(let r=0;r<5;r++){
   const f=.07-r*.032,w=r===0?.07:.12;
   jo.quad([deskAt(.29,f,.027),deskAt(.29-w,f,.027),deskAt(.29-w,f-.006,.027),deskAt(.29,f-.006,.027)],r===0?'#59386b':'#2d2738');
  }
  // Untied purple ribbon resting beside the journal
  jo.quad([deskAt(.36,.06,.004),deskAt(.43,.01,.004),deskAt(.41,-.09,.004),deskAt(.35,-.05,.004)],'#8a65a6');
  journalOpen=keep(jo.mesh(scene,'v04-letter-journal-open',{pixels:.28}));

  // ---- Goose quill pen ----
  const q=solids();
  q.rod([0,0,0],[0,.028,0],.0007,.0022,'#362f33',{sides:5});
  q.rod([0,.028,0],[0,.21,0],.0022,.0013,'#e7dfd0',{sides:6});
  for(let i=0;i<7;i++){
   const y=.092+i*.0165,k=1-Math.abs(i-3.4)*.09;
   q.quad([[.001,y,0],[.014*k,y+.014,.002],[.013*k,y+.030,.002],[.001,y+.0165,0]],'#f2ede2',.98-.03*(i%2));
   q.quad([[-.001,y,0],[-.009*k,y+.015,.001],[-.008*k,y+.030,.001],[-.001,y+.0165,0]],'#eae3d6',.96-.03*(i%2));
  }
  penMesh=keep(q.mesh(scene,'v04-letter-pen',{outline:null,pixels:0}));

  // ---- Moonlit window panes & moonlight projection on the wooden floor ----
  const wp=(r,u)=>at(r,-.03,u);
  moonWindow=keep(shapedLight(scene,'v04-letter-moon-panes',PANES.map(([l,r,lo,hi])=>[wp(l,lo),wp(r,lo),wp(r,hi),wp(l,hi)]),MOON,{soft:.14}));
  const mf=(r,u)=>at(r*1.05-.10+(u-3.79)*.18,-.38-(u-3.79)*1.05,F+.005);
  moonFloor=keep(shapedLight(scene,'v04-letter-moon-floor',PANES.map(([l,r,lo,hi])=>[mf(l,lo),mf(r,lo),mf(r,hi),mf(l,hi)]),MOON,{soft:.24}));

  // ---- Warm candlelight flame + desk pool + soft face fill ----
  glow=keep(softLights(scene,'v04-letter-candle-glow',4));
 }

 function syncJournalState(open){
  if(letterOpen)letterOpen.mesh.setEnabled(!open);
  if(letterFolded)letterFolded.mesh.setEnabled(open);
  if(journalClosed)journalClosed.mesh.setEnabled(!open);
  if(journalOpen)journalOpen.mesh.setEnabled(open);
 }

 function placePlayerInRoom(){
  const actor=stage.api.getPlayer?.();
  if(!actor)return;
  if(!savedPlayer){
   savedPlayer={x:actor.position.x,y:actor.position.y,z:actor.position.z,yaw:actor.rotation.y};
  }
  actor.position.set(rikaWorld[0],rikaWorld[1],rikaWorld[2]);
  actor.rotation.y=rikaYaw+(stage.api.forwardYaw?.()??0);
  actor.computeWorldMatrix?.(true);
 }

 function rikaHandle(){
  return stage.api.getPlayer?.()?.metadata?.rikaNew??stage.api.world?.newRika??null;
 }

 function restorePlayer(){
  const actor=stage.api.getPlayer?.();
  if(actor&&savedPlayer){
   actor.position.set(savedPlayer.x,savedPlayer.y,savedPlayer.z);
   actor.rotation.y=savedPlayer.yaw;
   actor.computeWorldMatrix?.(true);
  }
  savedPlayer=null;
  const rn=rikaHandle();
  if(rn?.scenes)rn.scenes.rest?.();
  savedRika=null;
 }

 function placeQuill(){
  if(!penMesh?.mesh)return;
  const pen=penMesh.mesh;
  if(journalNow>.5){
   // Resting beside the inkwell on line 5
   const p=deskAt(.26,.04,.008);
   pen.position.set(p[0],p[1],p[2]);
   pen.rotation.set(Math.PI/2,rikaYaw-.65,0);
   return;
  }
  const rn=rikaHandle();
  const rHand=rn?.joint?.('RightHand')??stage.api.world?.newRika?.rika?.rig?.joint?.('RightHand')?.node;
  if(rHand){
   rHand.computeWorldMatrix(true);
   handPos.copyFrom(rHand.getAbsolutePosition());
   const w=deskAt(-.06+Math.sin(time*3.2)*.012,-.03+Math.cos(time*2.1)*.008,.004);
   tipPos.set(w[0],w[1],w[2]);
   handPos.subtractToRef(tipPos,handPos);
   const len=handPos.length()||1;
   handPos.scaleInPlace(1/len);
   pen.position.copyFrom(tipPos);
   pen.rotation.set(Math.acos(clamp(handPos.y,-1,1)),Math.atan2(handPos.x,handPos.z),0);
  }else{
   const w=deskAt(-.06,-.03,.005);
   pen.position.set(w[0],w[1],w[2]);
   pen.rotation.set(.42,rikaYaw+.35,0);
  }
 }

 return {
  async prepare(){
   build();
   await Promise.all(own.map(one=>one.settled));
  },
  open(){
   opened=true;time=0;glanceTarget=1;glanceNow=1;journalTarget=0;journalNow=0;
   if(roomMesh)roomMesh.mesh.setEnabled(true);
   if(penMesh)penMesh.mesh.setEnabled(true);
   if(moonWindow)moonWindow.show(true);
   if(moonFloor)moonFloor.show(true);
   if(glow)glow.show(true);
   syncJournalState(false);
   placePlayerInRoom();
   const rn=rikaHandle();
   if(rn?.told){
    savedRika=rn;
    rn.told('write',1,glanceNow,journalNow,rikaWorld[1]);
   }
  },
  shot(name){
   if(name==='milona'){glanceTarget=1;journalTarget=0;}
   else if(name==='journal'){glanceTarget=0;journalTarget=1;}
   else{glanceTarget=0;journalTarget=0;}
  },
  act(name){
   if(name==='glance'){glanceTarget=1;journalTarget=0;}
   else if(name==='write'){glanceTarget=0;journalTarget=0;}
   else if(name==='journal'){glanceTarget=0;journalTarget=1;syncJournalState(true);}
  },
  sees(one,out){
   // Milona looks warmly at Rika's seated face at the desk.
   if(one.role!=='i')return false;
   out.set(rikaWorld[0],rikaWorld[1]+1.00,rikaWorld[2]);
   return true;
  },
  update(dt){
   if(!opened)return;
   time+=dt;
   const k=dt>0?1-Math.exp(-dt*5):1;
   glanceNow+=(glanceTarget-glanceNow)*k;
   journalNow+=(journalTarget-journalNow)*k;
   syncJournalState(journalNow>.45);
   placePlayerInRoom();
   const rn=rikaHandle();
   if(rn?.told){
    savedRika=rn;
    rn.told('write',1,glanceNow,journalNow,rikaWorld[1]);
   }
   // Candle flame & soft warm pools + moonlight shimmer
   const flicker=.91+.055*Math.sin(time*6.9)+.035*Math.sin(time*12.3+1.1);
   if(moonWindow)moonWindow.level(.38+.04*Math.sin(time*.55));
   if(moonFloor)moonFloor.level(.22+.03*Math.sin(time*.48+.7));
   if(glow){
    const flame=deskAt(-.42,.08,.196);
    const halo=deskAt(-.42,.08,.19);
    const pool=deskAt(-.12,-.02,.015);
    const faceFill=deskAt(-.15,-.22,.36);
    glow.spot(0,flame[0],flame[1],flame[2],.024,.044,FLAME,.95*flicker);
    glow.spot(1,halo[0],halo[1],halo[2],.14,.14,LAMP,.38*flicker);
    glow.pool(2,pool[0],pool[1],pool[2],rikaYaw,.58,.46,LAMP,.24*flicker);
    glow.spot(3,faceFill[0],faceFill[1],faceFill[2],.32,.26,LAMP,.12*flicker);
    glow.send();
   }
  },
  draw(){
   if(!opened)return;
   placeQuill();
  },
  close(){
   opened=false;
   restorePlayer();
   for(const one of own.splice(0))one.dispose();
   roomMesh=letterOpen=letterFolded=journalClosed=journalOpen=penMesh=moonWindow=moonFloor=glow=null;
  },
 };
}
