// Chapter 1 closing scene (home-letter): Rika writing to the Church by candlelight in the room
// Milona kept for Elena upstairs at the inn, with Milona looking on from the doorway.
// Replaces the old 2D painting with the live 3D new Rika & Milona models, keeping the five lines intact.
// Uses the same upstairs room frame as act4a-door.js (house-02-tall-home, floor 3.06 m, table +0.76 m).
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ROOM} from './act4a-door.js';
import {clamp,frameOf,shapedLight,softLights,solids} from './act4a-parts.js';

const PANES=Object.freeze([[-.19,.045,3.79,4.17],[.135,.43,3.79,4.17],[-.19,.045,4.23,4.56],[.135,.43,4.23,4.56]].map(Object.freeze));
const LAMP=Object.freeze([1,.72,.36]),FLAME=Object.freeze([1,.90,.66]),MOON=Object.freeze([.34,.52,.86]);

// Rika sits at (r, a) facing yaw = set.yaw + turn deg; the desk stands directly before her.
export const LETTER_LAYOUT=Object.freeze({
 floor:ROOM.floor,
 table:ROOM.table,
 rika:Object.freeze({r:.48,a:-1.15,turn:162}),
 milona:Object.freeze({r:-.62,a:-1.25,turn:110}),
 desk:Object.freeze({r:.65,a:-1.68,turn:162,wide:1.26,deep:.66}),
});

// Desk prop footprints in desk-local [left, fwd] coordinates (metres), kept mutually clear.
export const LETTER_PROPS=Object.freeze({
 candlestick:Object.freeze({left:-.45,fwd:.13,r:.064}),
 inkwell:Object.freeze({left:-.24,fwd:.17,r:.032}),
 letterOpen:Object.freeze({left:-.02,fwd:-.04,w:.24,d:.30}),
 letterFolded:Object.freeze({left:-.21,fwd:-.06,w:.15,d:.10}),
 journalClosed:Object.freeze({left:.34,fwd:-.03,w:.17,d:.23}),
 journalOpen:Object.freeze({left:.16,fwd:-.03,w:.36,d:.24}),
 penRest:Object.freeze({left:-.19,fwd:.10}),
});

export default function make(stage,set){
 const scene=stage.scene,own=[];
 const at=frameOf(set,stage.height),yaw=set.yaw;
 const keep=one=>{own.push(one);return one;};
 const turnRad=LETTER_LAYOUT.rika.turn*Math.PI/180,sr=Math.sin(turnRad),cr=Math.cos(turnRad);
 // Point in desk/Rika local frame: (left, fwd, upFromTable) -> world [x, y, z].
 // At turn=0 (+a), left is -r. Rotating (-1, 0) by turnRad toward +a gives left = (-cos(turn), sin(turn)) in (r, a).
 const deskAt=(left,fwd,up=0)=>{
  const r=LETTER_LAYOUT.desk.r-cr*left+sr*fwd;
  const a=LETTER_LAYOUT.desk.a+sr*left+cr*fwd;
  return at(r,a,LETTER_LAYOUT.floor+LETTER_LAYOUT.table+up);
 };
 const rikaWorld=at(LETTER_LAYOUT.rika.r,LETTER_LAYOUT.rika.a,LETTER_LAYOUT.floor);
 const rikaYaw=yaw+turnRad;

 let shellMesh=null,roomMesh=null,letterOpen=null,letterFolded=null,journalClosed=null,journalOpen=null,penMesh=null;
 let moonWindow=null,moonFloor=null,glow=null;
 let time=0,glanceTarget=1,glanceNow=1,journalTarget=0,journalNow=0,opened=false,capeRested=false;
 let savedPlayer=null;
 const pinchPos=new Vector3(),tipPos=new Vector3(),penDir=new Vector3(),handV=new Vector3(),idxV=new Vector3(),thmV=new Vector3();

 // Draw delicate fine-nib cursive ink strokes (irregular word lengths & gentle loops, like act4a-door.js).
 function drawScript(s,place,rows,{color='#2c2438',headerColor=null,thickness=.00085}={}){
  for(let r=0;r<rows.length;r++){
   const {x0,words,y,u,seed=r}=rows[r],hex=r===0&&headerColor?headerColor:color;
   let curX=x0;
   for(let w=0;w<words.length;w++){
    const wLen=words[w],steps=Math.max(8,Math.round(wLen/.0024));
    let prev=null;
    for(let i=0;i<=steps;i++){
     const k=i/steps,x=curX-k*wLen;
     const ph=seed*3.7+w*2.1+i*.95;
     const asc=(i%7===2)?.0022:0;
     const py=y+Math.sin(ph)*.0012+Math.cos(ph*.43)*.0006+asc;
     if(prev){
      const dx=x-prev[0],dy=py-prev[1],dl=Math.hypot(dx,dy)||1,nx=-dy/dl*thickness,ny=dx/dl*thickness;
      s.quad([place(prev[0]+nx,prev[1]+ny,u),place(x+nx,py+ny,u),place(x-nx,py-ny,u),place(prev[0]-nx,prev[1]-ny,u)],hex);
     }
     prev=[x,py];
    }
    curX-=wLen+.0085;
   }
  }
 }

 function build(){
  const F=LETTER_LAYOUT.floor,H=F+2.38,W_RAIL=F+.94;
  // ---- 1. Enclosed inn room architecture (warm plaster, oak wainscoting, timber framing, ceiling, doorway) ----
  // Built without character ink outlines so wall panels read cleanly as solid warm interior plaster & wood.
  const w=solids();
  const wood=['#5a4536','#644d3c','#523f31','#5e4838','#69513f','#564233'];
  const plaster='#a69178',plasterWarm='#b89e7e',plasterShade='#8c7c6c';
  const wainscot='#5d4533',rail='#71553f',baseboard='#463325',beam='#4a3525',ceilPlank='#574232';

  // Floor boards + dark backing
  w.quad([at(-2.05,.04,F-.006),at(2.05,.04,F-.006),at(2.05,-3.38,F-.006),at(-2.05,-3.38,F-.006)],'#150f0b');
  for(let i=0;i<18;i++){
   const l=-2.02+i*.224,r=l+.218;
   w.quad([at(l,.02,F),at(r,.02,F),at(r,-3.35,F),at(l,-3.35,F)],wood[i%wood.length],.92+.10*(i%3)/2);
  }

  // Helper to build solid wall strip (wainscoting below W_RAIL, warm plaster above W_RAIL, baseboard & chair rail)
  const wallSpan=(r0,a0,r1,a1,topCol=plaster,k=1)=>{
   w.quad([at(r0,a0,F),at(r1,a1,F),at(r1,a1,W_RAIL),at(r0,a0,W_RAIL)],wainscot,k*.95);
   w.quad([at(r0,a0,W_RAIL),at(r1,a1,W_RAIL),at(r1,a1,H),at(r0,a0,H)],topCol,k);
  };

  // Window wall (a = -0.04) with exact window opening r=[-0.21, +0.45], u=[3.77, 4.58]
  wallSpan(-2.02,-.04,-.21,-.04,plasterWarm,.96); // right of window (behind Milona)
  wallSpan(.45,-.04,2.02,-.04,plaster,.93);       // left of window (above Elena's bed)
  // Below window sill (solid wainscoting up to 3.77 < W_RAIL = 4.00)
  w.quad([at(-.21,-.04,F),at(.45,-.04,F),at(.45,-.04,3.77),at(-.21,-.04,3.77)],wainscot,.90);
  // Above window header (plaster from 4.58 to ceiling)
  w.quad([at(-.21,-.04,4.58),at(.45,-.04,4.58),at(.45,-.04,H),at(-.21,-.04,H)],plaster,.92);

  // Side walls (left r=+2.02, right r=-2.02) and back wall (a=-3.35) enclosing the entire camera volume
  wallSpan(-2.02,-.04,-2.02,-3.35,plasterShade,.88);
  wallSpan(2.02,-3.35,2.02,-.04,plasterShade,.90);
  wallSpan(2.02,-3.35,-2.02,-3.35,plasterShade,.84);

  // Wainscoting chair rail & baseboard moldings flush along the visible walls
  w.box(...at(-1.12,-.07,W_RAIL),1.82,.055,.055,rail,{yaw});
  w.box(...at(1.24,-.07,W_RAIL),1.58,.055,.055,rail,{yaw});
  w.box(...at(-1.12,-.07,F+.05),1.82,.10,.05,baseboard,{yaw});
  w.box(...at(1.24,-.07,F+.05),1.58,.10,.05,baseboard,{yaw});
  w.box(...at(-1.98,-1.70,W_RAIL),.055,.055,3.32,rail,{yaw});
  w.box(...at(1.98,-1.70,W_RAIL),.055,.055,3.32,rail,{yaw});
  // Vertical wainscoting grooves along window wall so the wood reads as real tongue-and-groove panels
  for(const rg of [-1.80,-1.52,-1.24,-.96,-.68,-.40,.66,.94,1.22,1.50,1.78]){
   w.box(...at(rg,-.055,F+.47),.018,.90,.018,baseboard,{yaw});
  }

  // Ceiling planking + sturdy exposed timber rafters & wall posts (all cleanly joined to walls & floor)
  for(let i=0;i<10;i++){
   const c0=-.02-i*.335,c1=c0-.328;
   w.quad([at(-2.04,c0,H),at(2.04,c0,H),at(2.04,c1,H),at(-2.04,c1,H)],ceilPlank,.88+.08*(i%2));
  }
  for(const zBeam of [-.10,-1.18,-2.26,-3.26])w.box(...at(0,zBeam,H-.07),4.06,.14,.12,beam,{yaw});
  // Top wall plate along window wall & corner/stud posts from floor to ceiling
  w.box(...at(0,-.08,H-.08),4.06,.14,.10,beam,{yaw});
  for(const rp of [-1.96,-.42,.62,1.96])w.box(...at(rp,-.08,F+1.19),.11,2.38,.10,beam,{yaw});
  for(const zb of [-1.18,-2.26])w.box(...at(-1.96,zb,F+1.19),.10,2.38,.11,beam,{yaw});
  for(const zb of [-1.18,-2.26])w.box(...at(1.96,zb,F+1.19),.10,2.38,.11,beam,{yaw});

  // Recessed wooden doorframe behind Milona (right-of-window wall, r = -1.62 .. -0.82) — she stands right by the open inn room door
  const doorDark='#271e1a',doorWood='#533c2a',doorTrim='#432f20';
  w.quad([at(-1.58,-.075,F),at(-.86,-.075,F),at(-.86,-.075,F+1.96),at(-1.58,-.075,F+1.96)],doorDark);
  // Subtle wood door leaf slightly ajar inside the dark hall
  w.box(...at(-1.46,-.085,F+.98),.30,1.92,.04,doorWood,{yaw:yaw+.28});
  w.box(...at(-1.60,-.09,F+.98),.08,1.98,.08,doorTrim,{yaw});
  w.box(...at(-.84,-.09,F+.98),.08,1.98,.08,doorTrim,{yaw});
  w.box(...at(-1.22,-.09,F+1.98),.86,.09,.09,doorTrim,{yaw});

  // Deep recessed 4-pane window casing, sill, header, mullions, and soft cream curtains tied back on either side
  const sill='#614734';
  w.box(...at(.12,-.09,3.74),.88,.07,.20,sill,{yaw});        // deep windowsill
  w.box(...at(.12,-.07,4.59),.84,.06,.16,beam,{yaw});        // top casing
  w.box(...at(-.22,-.07,4.17),.06,.88,.16,beam,{yaw});       // right jamb
  w.box(...at(.46,-.07,4.17),.06,.88,.16,beam,{yaw});        // left jamb
  w.box(...at(.09,-.055,4.17),.032,.82,.05,beam,{yaw});      // center vertical mullion
  w.box(...at(.12,-.055,4.20),.66,.032,.05,beam,{yaw});      // center horizontal mullion
  // Soft cream linen curtain panels hung on a wooden rod above the window
  w.rod(at(-.36,-.11,4.66),at(.60,-.11,4.66),.014,.014,beam,{sides:6});
  w.box(...at(-.27,-.11,4.22),.13,.84,.045,'#c7baa2',{yaw,k:.96});
  w.box(...at(.51,-.11,4.22),.13,.84,.045,'#c7baa2',{yaw,k:.92});

  // Small framed herbal sketch hanging on the plaster wall between window and bed (mounted flush, with a delicate pressed moonwort sprig inside)
  w.box(...at(.88,-.075,F+1.52),.34,.40,.03,'#4a3525',{yaw});
  w.quad([at(.74,-.092,F+1.35),at(1.02,-.092,F+1.35),at(1.02,-.092,F+1.69),at(.74,-.092,F+1.69)],'#d9ccb4');
  w.rod(at(.87,-.096,F+1.41),at(.89,-.096,F+1.61),.003,.002,'#4f664b',{sides:4});
  w.rod(at(.88,-.096,F+1.49),at(.82,-.096,F+1.55),.0025,.0018,'#4f664b',{sides:4});
  w.rod(at(.88,-.096,F+1.52),at(.94,-.096,F+1.58),.0025,.0018,'#4f664b',{sides:4});
  for(const [fx,fy] of [[.89,F+1.62],[.82,F+1.56],[.94,F+1.59]])w.rod(at(fx,-.097,fy),at(fx,-.097,fy+.016),.010,.005,'#6f84b4',{sides:6});

  shellMesh=keep(w.mesh(scene,'v04-letter-shell',{outline:null,pixels:0}));

  // ---- 2. Furniture & room props (with clean painted cel outlines) ----
  const s=solids();

  // Small wildflower vase sitting solidly on the windowsill
  s.rod(at(-.13,-.10,3.775),at(-.13,-.10,3.91),.042,.028,'#8c7a6c',{sides:8});
  for(const [dx,dz,h,c] of [[0,0,.15,'#f0e9d8'],[-.04,.02,.13,'#eadfc8'],[.035,-.02,.14,'#d8e4cf'],[-.02,-.03,.11,'#f4ede0']]){
   s.rod(at(-.13,-.10,3.90),at(-.13+dx,-.10+dz,3.90+h),.003,.002,'#4b6b4a',{sides:4});
   s.rod(at(-.13+dx,-.10+dz,3.90+h),at(-.13+dx,-.10+dz,3.90+h+.022),.015,.006,c,{sides:6});
  }

  // Elena's bed in the left-rear corner (r=1.42, a=-0.92), headboard flush against the wall
  const bedW=.96,bedL=1.82,bedH=.44;
  s.box(...at(1.42,-.96,F+bedH*.48),bedW-.04,bedH*.55,bedL,'#5b4331',{yaw});
  s.box(...at(1.42,-.96,F+bedH+.07),bedW-.08,.14,bedL-.08,'#566990',{yaw}); // moonlit blanket
  s.box(...at(1.42,-.28,F+bedH+.17),.64,.10,.34,'#93a1bc',{yaw});           // pillow
  s.box(...at(1.42,-.09,F+.48),bedW,.94,.07,'#523b2a',{yaw});              // headboard flush to wall
  for(const bx of [1.42-bedW*.46,1.42+bedW*.46])for(const bz of [-.12,-1.84])s.rod(at(bx,bz,F),at(bx,bz,F+bedH+.02),.028,.028,'#473324',{sides:6});

  // Wall shelf above the bed, mounted FLUSH to the solid warm plaster wall with wooden corbel brackets
  s.box(...at(1.42,-.14,F+1.45),.76,.042,.20,'#5a422f',{yaw});
  for(const bx of [1.14,1.70]){
   s.box(...at(bx,-.09,F+1.36),.04,.16,.06,'#4b3626',{yaw});
   s.rod(at(bx,-.08,F+1.29),at(bx,-.21,F+1.43),.016,.016,'#4b3626',{sides:5});
  }
  s.rod(at(1.22,-.15,F+1.47),at(1.22,-.15,F+1.59),.026,.020,'#6c828c',{sides:7});
  s.rod(at(1.34,-.15,F+1.47),at(1.34,-.15,F+1.56),.021,.015,'#8b7766',{sides:7});
  s.box(...at(1.56,-.15,F+1.52),.16,.10,.11,'#6d4c3b',{yaw:yaw+.06});

  // Writing desk & wooden chair
  const oak='#856444';
  s.box(...deskAt(0,0,-.022),LETTER_LAYOUT.desk.wide,.044,LETTER_LAYOUT.desk.deep,oak,{yaw:rikaYaw});
  for(const sx of [-.56,.56])for(const sz of [-.27,.27]){
   s.rod(deskAt(sx,sz,-LETTER_LAYOUT.table),deskAt(sx,sz,-.04),.024,.028,'#58402b',{sides:6});
  }
  const chairAt=(l,f,u)=>at(LETTER_LAYOUT.rika.r-cr*l+sr*f,LETTER_LAYOUT.rika.a+sr*l+cr*f,F+u);
  s.box(...chairAt(0,-.02,.435),.46,.036,.44,'#644730',{yaw:rikaYaw});
  for(const sx of [-.19,.19])for(const sz of [-.20,.17])s.rod(chairAt(sx,sz,0),chairAt(sx,sz,.43),.018,.020,'#4e3724',{sides:6});
  for(const sx of [-.19,.19])s.rod(chairAt(sx,-.21,.44),chairAt(sx,-.24,.90),.018,.016,'#4e3724',{sides:6});
  s.box(...chairAt(0,-.23,.76),.40,.14,.028,'#5f442d',{yaw:rikaYaw});

  // Brass candlestick (to Rika's right-far corner, below face line)
  const C=LETTER_PROPS.candlestick;
  s.rod(deskAt(C.left,C.fwd,0),deskAt(C.left,C.fwd,.016),.064,.058,'#967a44',{sides:10});
  s.rod(deskAt(C.left,C.fwd,.016),deskAt(C.left,C.fwd,.044),.024,.028,'#a98a4e',{sides:8});
  s.rod(deskAt(C.left,C.fwd,.042),deskAt(C.left,C.fwd,.168),.021,.018,'#ede2ca',{sides:9}); // wax
  s.rod(deskAt(C.left,C.fwd,.168),deskAt(C.left,C.fwd,.182),.0025,.0018,'#1d1714',{sides:4}); // wick

  // Inkwell: placed cleanly to Rika's right-far side beside the candlestick — well outside both open & closed journal footprints
  const IK=LETTER_PROPS.inkwell;
  s.rod(deskAt(IK.left,IK.fwd,0),deskAt(IK.left,IK.fwd,.042),.030,.026,'#374056',{sides:9});
  s.rod(deskAt(IK.left,IK.fwd,.042),deskAt(IK.left,IK.fwd,.056),.014,.016,'#374056',{sides:9});
  s.rod(deskAt(IK.left,IK.fwd,.056),deskAt(IK.left,IK.fwd,.058),.011,.011,'#100e18',{sides:8});

  roomMesh=keep(s.mesh(scene,'v04-letter-room',{pixels:.30}));

  // ---- 3. Open letter sheet (lines 1-4) with delicate handwritten cursive strokes ----
  const lo=solids(),LO=LETTER_PROPS.letterOpen;
  const sheet=(l,f,u)=>deskAt(LO.left+l,LO.fwd+f,u);
  lo.quad([sheet(-.12,-.15,.003),sheet(.12,-.15,.003),sheet(.12,.15,.004),sheet(-.12,.15,.004)],'#f2e8d2');
  drawScript(lo,sheet,[
   {x0:.088,words:[.032,.044,.026,.042],y:.086,u:.0052,seed:1},
   {x0:.088,words:[.048,.024,.038,.036],y:.056,u:.0052,seed:2},
   {x0:.088,words:[.028,.046,.032,.034],y:.026,u:.0052,seed:3},
   {x0:.088,words:[.036,.028,.024],y:-.004,u:.0052,seed:4},
  ],{thickness:.0009});
  letterOpen=keep(lo.mesh(scene,'v04-letter-sheet',{outline:null,pixels:0}));

  // ---- 4. Folded letter (line 5) ----
  const lf=solids(),LF=LETTER_PROPS.letterFolded;
  lf.box(...deskAt(LF.left,LF.fwd,.008),LF.w,.012,LF.d,'#efe4cc',{yaw:rikaYaw+.18});
  // Fold crease & small wax dot
  lf.box(...deskAt(LF.left,LF.fwd,.0145),.024,.003,.024,'#7b4d5a',{yaw:rikaYaw+.18});
  letterFolded=keep(lf.mesh(scene,'v04-letter-folded',{pixels:.22}));

  // ---- 5. Closed purple-ribbon journal (lines 1-4) ----
  const jc=solids(),JC=LETTER_PROPS.journalClosed;
  jc.box(...deskAt(JC.left,JC.fwd,.017),JC.w,.034,JC.d,'#644a38',{yaw:rikaYaw-.10});
  jc.box(...deskAt(JC.left,JC.fwd,.035),JC.w+.004,.005,.026,'#8f6aac',{yaw:rikaYaw-.10});
  jc.box(...deskAt(JC.left,JC.fwd,.035),.026,.005,JC.d+.004,'#8f6aac',{yaw:rikaYaw-.10});
  journalClosed=keep(jc.mesh(scene,'v04-letter-journal-closed',{pixels:.28}));

  // ---- 6. Open journal (line 5: "첫 장의 날짜는 지난해 봄이었다") — 100% clear of inkwell! ----
  const jo=solids(),JO=LETTER_PROPS.journalOpen;
  jo.box(...deskAt(JO.left,JO.fwd,.010),JO.w,.016,JO.d,'#5f4534',{yaw:rikaYaw-.03});
  // Left & right cream pages with subtle spine recess
  jo.box(...deskAt(JO.left+.086,JO.fwd,.021),.166,.010,.22,'#f2e9d6',{yaw:rikaYaw-.03});
  jo.box(...deskAt(JO.left-.086,JO.fwd,.021),.166,.010,.22,'#ece2cc',{yaw:rikaYaw-.03});
  jo.box(...deskAt(JO.left,JO.fwd,.022),.010,.010,.222,'#c7baa2',{yaw:rikaYaw-.03});
  // Delicate purple date header at the top of the page (viewer POV) + cursive diary entries across both pages
  const pageAt=(x,y,u)=>deskAt(JO.left+x,JO.fwd+y,u);
  drawScript(jo,pageAt,[
   {x0:.145,words:[.034,.024,.020],y:-.074,u:.027,seed:11},
   {x0:.145,words:[.036,.042,.028],y:-.044,u:.027,seed:12},
   {x0:.145,words:[.026,.038,.044],y:-.016,u:.027,seed:13},
   {x0:.145,words:[.042,.028,.034],y:.012,u:.027,seed:14},
   {x0:.145,words:[.030,.040,.022],y:.040,u:.027,seed:15},
  ],{color:'#2d2638',headerColor:'#6d4389',thickness:.0009});
  drawScript(jo,pageAt,[
   {x0:-.022,words:[.038,.032,.034],y:-.058,u:.027,seed:21},
   {x0:-.022,words:[.028,.044,.030],y:-.028,u:.027,seed:22},
   {x0:-.022,words:[.040,.026,.024],y:.002,u:.027,seed:23},
  ],{color:'#3a3346',thickness:.0008});
  // Graceful curved untied purple ribbon lying cleanly beside the left edge of the open journal
  const ribPts=[[JO.left+.185,JO.fwd+.065],[JO.left+.222,JO.fwd+.040],[JO.left+.232,JO.fwd-.010],[JO.left+.205,JO.fwd-.055],[JO.left+.225,JO.fwd-.098],[JO.left+.252,JO.fwd-.122]];
  for(let i=0;i<ribPts.length-1;i++){
   const [x0,y0]=ribPts[i],[x1,y1]=ribPts[i+1];
   jo.rod(deskAt(x0,y0,.005),deskAt(x1,y1,.005),.009,.0085,'#8f6aac',{sides:5,cap:i===0||i===ribPts.length-2});
  }
  journalOpen=keep(jo.mesh(scene,'v04-letter-journal-open',{pixels:.26}));

  // ---- 7. Goose quill pen (natural 0.215 m length, cream-white plume & dark nib, clearly readable without poking her face) ----
  const q=solids();
  q.rod([0,0,0],[0,.032,0],.0010,.0025,'#2c242b',{sides:6});
  q.rod([0,.032,0],[0,.215,0],.0025,.0013,'#efe7d6',{sides:6});
  for(let i=0;i<8;i++){
   const y=.076+i*.0165,t=i/7,wOut=(.012+.013*Math.sin(t*Math.PI)),wIn=(.007+.008*Math.sin(t*Math.PI));
   const c1=i%2?'#f8f4ea':'#f0e9db',c2=i%2?'#ede6d8':'#e5ddcd';
   q.quad([[.0015,y,0],[wOut,y+.012,.0025],[wOut*.92,y+.026,.0025],[.0015,y+.0165,0]],c1);
   q.quad([[-.0015,y,0],[-wIn,y+.013,.0012],[-wIn*.90,y+.026,.0012],[-.0015,y+.0165,0]],c2);
  }
  penMesh=keep(q.mesh(scene,'v04-letter-pen',{outline:'sword',pixels:.20}));

  // ---- 8. Moonlit window panes & moonlight projection on the wooden floor ----
  const wp=(r,u)=>at(r,-.03,u);
  moonWindow=keep(shapedLight(scene,'v04-letter-moon-panes',PANES.map(([l,r,lo,hi])=>[wp(l,lo),wp(r,lo),wp(r,hi),wp(l,hi)]),MOON,{soft:.14}));
  const mf=(r,u)=>at(r*1.05-.10+(u-3.79)*.18,-.38-(u-3.79)*1.05,F+.005);
  moonFloor=keep(shapedLight(scene,'v04-letter-moon-floor',PANES.map(([l,r,lo,hi])=>[mf(l,lo),mf(r,lo),mf(r,hi),mf(l,hi)]),MOON,{soft:.24}));

  // ---- 9. Warm candlelight flame + desk pool + soft face fill ----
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
 }

 function placeQuill(){
  if(!penMesh?.mesh)return;
  const pen=penMesh.mesh;
  pen.rotationQuaternion??=new Quaternion();
  if(journalNow>.5){
   // Resting cleanly on the desk beside the inkwell & folded letter (well clear of the open journal)
   const PR=LETTER_PROPS.penRest,p=deskAt(PR.left,PR.fwd,.009);
   pen.position.set(p[0],p[1],p[2]);
   const pEnd=deskAt(PR.left-.16,PR.fwd+.12,.014);
   penDir.set(pEnd[0]-p[0],pEnd[1]-p[1],pEnd[2]-p[2]).normalize();
   Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly,penDir,pen.rotationQuaternion);
   return;
  }
  const rn=rikaHandle();
  const rHand=rn?.joint?.('RightHand')??stage.api.world?.newRika?.rika?.rig?.joint?.('RightHand')?.node;
  const rIdx=rn?.joint?.('RightHandIndex1')??stage.api.world?.newRika?.rika?.rig?.joint?.('RightHandIndex1')?.node;
  const rThm=rn?.joint?.('RightHandThumb2')??rn?.joint?.('RightHandThumb1')??stage.api.world?.newRika?.rika?.rig?.joint?.('RightHandThumb2')?.node;
  if(rHand){
   rHand.computeWorldMatrix(true);
   handV.copyFrom(rHand.getAbsolutePosition());
   if(rIdx&&rThm){
    rIdx.computeWorldMatrix(true);rThm.computeWorldMatrix(true);
    idxV.copyFrom(rIdx.getAbsolutePosition());thmV.copyFrom(rThm.getAbsolutePosition());
    // Pinch point between thumb and index knuckle/base
    pinchPos.set((idxV.x+thmV.x)*.5,(idxV.y+thmV.y)*.5,(idxV.z+thmV.z)*.5);
   }else{
    // Fallback offset forward from wrist toward fingertips
    pinchPos.set(handV.x+Math.sin(rikaYaw)*.065,handV.y-.012,handV.z+Math.cos(rikaYaw)*.065);
   }
   // Nib touches the letter paper right at her thumb/index fingertips, with a gentle writing motion
   const swayL=Math.sin(time*3.2)*.008,swayF=Math.cos(time*2.1)*.005;
   const deskDirF_x=Math.sin(rikaYaw),deskDirF_z=Math.cos(rikaYaw);
   const deskDirR_x=Math.cos(rikaYaw),deskDirR_z=-Math.sin(rikaYaw);
   const paperY=set.y+LETTER_LAYOUT.floor+LETTER_LAYOUT.table+.005;
   tipPos.set(
    pinchPos.x+deskDirF_x*(.052+swayF)-deskDirR_x*(.008-swayL),
    paperY,
    pinchPos.z+deskDirF_z*(.052+swayF)-deskDirR_z*(.008-swayL),
   );
   // Quill rises from the nib cleanly through her finger pinch and outward to her right (never crossing her chin/collar in Cut 3)
   penDir.set(
    pinchPos.x-tipPos.x-deskDirF_x*.010+deskDirR_x*.052,
    Math.max(.064,pinchPos.y-tipPos.y+.042),
    pinchPos.z-tipPos.z-deskDirF_z*.010+deskDirR_z*.052,
   ).normalize();
   pen.position.copyFrom(tipPos);
   Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly,penDir,pen.rotationQuaternion);
  }else{
   const w=deskAt(-.04,-.02,.005);
   pen.position.set(w[0],w[1],w[2]);
   penDir.set(-.35,.82,-.45).normalize();
   Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly,penDir,pen.rotationQuaternion);
  }
 }

 return {
  async prepare(){
   build();
   await Promise.all(own.map(one=>one.settled));
  },
  open(){
   opened=true;time=0;glanceTarget=1;glanceNow=1;journalTarget=0;journalNow=0;capeRested=false;
   if(shellMesh)shellMesh.mesh.setEnabled(true);
   if(roomMesh)roomMesh.mesh.setEnabled(true);
   if(penMesh)penMesh.mesh.setEnabled(true);
   if(moonWindow)moonWindow.show(true);
   if(moonFloor)moonFloor.show(true);
   if(glow)glow.show(true);
   syncJournalState(false);
   placePlayerInRoom();
   const rn=rikaHandle();
   if(rn?.told)rn.told('write',1,glanceNow,journalNow,rikaWorld[1]);
  },
  shot(name){
   if(name==='milona'){glanceTarget=1;journalTarget=0;}
   else if(name==='rika'){glanceTarget=.28;journalTarget=0;}
   else if(name==='window'){glanceTarget=.48;journalTarget=0;}
   else if(name==='journal'){glanceTarget=0;journalTarget=1;}
   else{glanceTarget=0;journalTarget=0;}
  },
  act(name){
   if(name==='glance'){glanceTarget=1;journalTarget=0;}
   else if(name==='write'){journalTarget=0;}
   else if(name==='journal'){glanceTarget=0;journalTarget=1;syncJournalState(true);}
  },
  sees(one,out){
   // Milona looks warmly at Rika's seated face at the desk.
   if(one.role!=='i')return false;
   out.set(rikaWorld[0],rikaWorld[1]+1.02,rikaWorld[2]);
   return true;
  },
  update(dt){
   if(!opened)return;
   time+=dt;
   const k=dt>0?1-Math.exp(-dt*6):1;
   glanceNow+=(glanceTarget-glanceNow)*k;
   journalNow+=(journalTarget-journalNow)*k;
   syncJournalState(journalNow>.45);
   placePlayerInRoom();
   const rn=rikaHandle();
   if(rn?.told)rn.told('write',1,glanceNow,journalNow,rikaWorld[1]);
   // Once seated pose is applied on the opening beat, snap the fur cape open behind both arms so neither sleeve is ever swallowed.
   if(!capeRested&&time>.04){
    capeRested=true;
    stage.api.world?.newRika?.rika?.cloak?.rest?.();
   }
   // Candle flame & soft warm pools + moonlight shimmer
   const flicker=.91+.055*Math.sin(time*6.9)+.035*Math.sin(time*12.3+1.1);
   if(moonWindow)moonWindow.level(.36+.04*Math.sin(time*.55));
   if(moonFloor)moonFloor.level(.22+.03*Math.sin(time*.48+.7));
   if(glow){
    const C=LETTER_PROPS.candlestick;
    const flame=deskAt(C.left,C.fwd,.196);
    const halo=deskAt(C.left,C.fwd,.19);
    const pool=deskAt(-.12,-.02,.015);
    const faceFill=deskAt(-.10,-.22,.38);
    glow.spot(0,flame[0],flame[1],flame[2],.024,.044,FLAME,.95*flicker);
    glow.spot(1,halo[0],halo[1],halo[2],.15,.15,LAMP,.40*flicker);
    glow.pool(2,pool[0],pool[1],pool[2],rikaYaw,.62,.48,LAMP,.26*flicker);
    glow.spot(3,faceFill[0],faceFill[1],faceFill[2],.34,.28,LAMP,.14*flicker);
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
   shellMesh=roomMesh=letterOpen=letterFolded=journalClosed=journalOpen=penMesh=moonWindow=moonFloor=glow=null;
  },
 };
}
