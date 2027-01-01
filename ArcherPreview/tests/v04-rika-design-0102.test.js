// 2027-01-02 Rika design update (rika-design-0102.jpg):
// - Short elbow-length A-line cape with asymmetric front opening, flat hem with bottom-only stitched dash, white fur collar, crescent clasp, and 3D white+pink bunny brooch on Rika's right chest.
// - Live-toggleable dark sheer stockings ('stockings' default / 'bare') in player settings (outside Developer section) across 5 languages, with zero gap under skirt/above boots and zero geometry change.
// - Default cloak equipment ('fur') removable ('none') or swappable to old purple cloak ('purple'); bunny brooch disappears when unequipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEG_STYLES,LEG_STYLE_KEY,chooseLegStyle,forgetLegStyle,legStyleChoice,mountLegStyleSetting,registerLegStyleListener} from '../src/v03/leg-style.js';
import {chooseCloak,forgetCloak} from '../src/v03/cloak-choice.js';
import {buildBrooch,buildBunnyPin} from '../src/v03/rika-new/page/src/fur-cape/trim.js';
import {CLOTH,createCloth,edgeOf} from '../src/v03/rika-new/page/src/fur-cape/cloth.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
const inWindow=(win,work)=>{const prev=globalThis.window;globalThis.window=win;forgetLegStyle();try{return work();}finally{globalThis.window=prev;forgetLegStyle();}};

test('leg-style setting defaults to stockings, toggles live, persists, stays outside Developer, and translates in 5 languages',async()=>{
 const ls=store(),page=search=>({localStorage:ls,location:{search}});
 inWindow(page(''),()=>{
  assert.deepEqual([...LEG_STYLES],['stockings','bare']);
  assert.equal(legStyleChoice(),'stockings');
  const seen=[];const unsub=registerLegStyleListener(v=>seen.push(v));
  assert.equal(chooseLegStyle('invalid'),false);
  assert.equal(chooseLegStyle('bare'),true);
  assert.equal(legStyleChoice(),'bare');
  assert.equal(ls.getItem(LEG_STYLE_KEY),'bare');
  assert.deepEqual(seen,['bare']);
  unsub();
 });
 inWindow(page(''),()=>assert.equal(legStyleChoice(),'bare','persists across reloads'));
 inWindow(page('?legs=stockings'),()=>assert.equal(legStyleChoice(),'stockings','URL overrides saved value'));

 // Mounts outside Developer section in Display / Camera
 const {parseHTML}=await import('linkedom');
 const {document,window}=parseHTML('<html><body><div id="host"><div class="settings-section"><div class="settings-section-body"><div class="settings-display-options"></div><div id="camera-zoom-options"></div></div></div><details id="developer-settings-details"></details></div></body></html>');
 await inWindow(page(''),async()=>{
  const host=document.getElementById('host');
  let changed=null;
  const ui=mountLegStyleSetting({doc:document,host,t:k=>k,onChange:v=>{changed=v;}});
  assert.ok(ui?.element);
  assert.equal(ui.element.closest('#developer-settings-details'),null,'leg style row must stay outside Developer section');
  assert.equal(ui.select.value,'bare');
  for(const o of ui.select.options){if(o.value==='stockings')o.setAttribute('selected','');else o.removeAttribute('selected');}
  ui.select.dispatchEvent(new window.Event('change'));
  assert.equal(changed,'stockings');
  assert.equal(legStyleChoice(),'stockings');
  ui.dispose();
 });

 // 5 languages have non-empty distinct labels
 for(const lang of ['ko','en','ja','zh','vi']){
  const {default:{ui:words}}=await import(`../src/v03/locales/${lang}.js`);
  for(const key of ['settings.rikaLegs','settings.rikaLegsStockings','settings.rikaLegsBare']){
   assert.ok(words[key]&&words[key].length>=1,`${lang} missing ${key}`);
  }
  assert.notEqual(words['settings.rikaLegsStockings'],words['settings.rikaLegsBare'],`${lang} distinct leg labels`);
 }

 // Non-loading boundary: leg-style.js must never statically import rika-new/*
 const src=readFileSync(new URL('../src/v03/leg-style.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/from\s+['"][^'"]*rika-new\//,'leg-style.js stays outside rika-new lazy boundary');
});

test('bunny brooch has 3D white/pink/eye geometry, crescent clasp has silver+backing, and hem stitch excludes vertical front edges',()=>{
 const bunny=buildBunnyPin();
 assert.ok(bunny.n>300,'3D bunny brooch has rich geometry');
 const tones=new Set(bunny.A);
 assert.ok(tones.has(1.0),'bunny white enamel tone');
 assert.ok(tones.has(1.5),'bunny soft-pink inner ears/bow tone');
 assert.ok(tones.has(2.0),'bunny dark eyes/nose tone');

 const clasp=buildBrooch();
 assert.ok(clasp.n>100,'crescent clasp geometry');
 const cTones=new Set(clasp.A);
 assert.ok(cTones.has(0),'silver crescent tone');
 assert.ok(cTones.has(0.5),'dark backing medallion tone');

 // edgeOf marks front vertical seams with L < 0 and flat bottom hem with L > 0
 const C=2*CLOTH.half+1,ring=new Float64Array(C*3);
 for(let c=0;c<C;c++){const a=(c/(C-1)*2-1)*Math.PI;ring[c*3]=Math.sin(a)*.07;ring[c*3+2]=Math.cos(a)*.07;}
 const cloth=createCloth({ring,held:[0]}),C2=(C-1)*CLOTH.fine+1,R2=(CLOTH.rows-1)*CLOTH.fine+1;
 const {L}=edgeOf(cloth,C2,R2);
 assert.ok(L[6*C2+0]<-0.05,'right vertical front edge has L < 0 (no stitch)');
 assert.ok(L[6*C2+(C2-1)]<-0.05,'left vertical front edge has L < 0 (no stitch)');
 assert.ok(L[(R2-1)*C2+Math.floor(C2/2)]>0.2,'bottom hem center has L > 0 (stitched)');
});

test('stockings legMask covers legs without gap/skirt bleed, bunny brooch tracks right chest cloth and disappears when cape is unequipped',async t=>{
 forgetCloak();forgetLegStyle();
 const st=newRikaStage();
 t.after(()=>{forgetCloak();forgetLegStyle();st.release();});
 chooseCloak('fur');
 const p=await newRikaPlayer(st,{newRika:true});
 const {rika}=p.played,{cloak}=rika;
 for(let i=0;i<300&&!cloak.ready;i++)await new Promise(r=>setTimeout(r,10));
 assert.ok(cloak.ready);
 for(let i=0;i<30;i++)newRikaStep(st,[p],1/60);

 // 1. Stockings vertex buffer attached cleanly to body skin with proper leg/skirt/boot isolation
 const body=rika.meshes.find(m=>m.name==='rika_new_primitive1');
 assert.ok(body,'rika body skin mesh exists');
 const mask=body.getVerticesData('legMask');
 assert.ok(mask&&mask.length===body.getTotalVertices()*2,'legMask vec2 attribute present');
 const pos=body.getVerticesData('position'),idx=body.getVerticesData('matricesIndices'),wts=body.getVerticesData('matricesWeights');
 const names=body.skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,''));
 let legCovered=0,legTotal=0,skirtTinted=0,bootOuterTinted=0;
 for(let i=0;i<pos.length/3;i++){
  const y=pos[i*3+1],cov=mask[i*2];
  let legW=0,skirtW=0;
  for(let k=0;k<4;k++){
   const w=wts[i*4+k],bn=names[idx[i*4+k]];
   if(/^cloth_sk/.test(bn))skirtW+=w;
   else if(/^(Left|Right)(UpLeg|Leg)$/.test(bn))legW+=w;
  }
  if(skirtW>=0.25&&cov>0)skirtTinted++;
  if(legW>=0.6&&skirtW<0.05&&y>=0.31&&y<=0.84){legTotal++;if(cov>=0.99)legCovered++;}
  if(y<0.15&&cov>0)bootOuterTinted++;
 }
 assert.equal(skirtTinted,0,'skirt vertices must never receive stockings tint');
 assert.equal(bootOuterTinted,0,'lower boot foot vertices must never receive stockings tint');
 assert.ok(legTotal>500&&legCovered===legTotal,`100% of exposed leg skin must be covered (${legCovered}/${legTotal})`);

 // 2. Bunny brooch sits on Rika's right chest cape surface and disappears when unequipped
 const made=cloak.cape.made;
 assert.ok(cloak.meshes.some(m=>m.name==='rika-cape-bunny'),'bunny brooch mesh active with fur cape');
 const bs=made.trim.bunnySeat,rootP=rika.root.position,wm=rika.root.computeWorldMatrix(true).m;
 const dx=bs[12]-rootP.x,dy=bs[13]-rootP.y,dz=bs[14]-rootP.z;
 const lx=dx*wm[0]+dy*wm[1]+dz*wm[2],ly=dx*wm[4]+dy*wm[5]+dz*wm[6],lz=dx*wm[8]+dy*wm[9]+dz*wm[10];
 assert.ok(lx<-0.03&&lx>-0.24,`bunny pin sits on Rika right chest (lx=${lx.toFixed(3)})`);
 assert.ok(ly>1.15&&ly<1.42,`bunny pin sits on upper chest below collar (ly=${ly.toFixed(3)})`);
 assert.ok(lz>0.03,`bunny pin faces forward on chest front (lz=${lz.toFixed(3)})`);

 // 2b. Standing back A-line silhouette widens monotonically to the hem (no jar pinch) and keeps a level horizontal hem
 {
  const {sheet,env}=made,{C2,R2,P}=sheet,pose=env.pose,{left:l,up:u,front:f,at}=pose;
  const pts=[];
  for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){
   const o=(r*C2+c)*3,dx=P[o]-at[0],dy=P[o+1]-at[1],dz=P[o+2]-at[2];
   pts.push({r,c,x:dx*l[0]+dy*l[1]+dz*l[2],y:dx*u[0]+dy*u[1]+dz*u[2],z:dx*f[0]+dy*f[1]+dz*f[2]});
  }
  const bw=(yLo,yHi)=>{const b=pts.filter(q=>q.r>=3&&q.y>=yLo&&q.y<=yHi);return b.length?Math.max(...b.map(q=>q.x))-Math.min(...b.map(q=>q.x)):0;};
  const shW=bw(-.08,-.04),waW=bw(-.22,-.18),hemW=bw(-.37,-.31);
  assert.ok(hemW>waW&&waW>shW,`back silhouette must widen monotonically shoulder(${shW.toFixed(3)}) < waist(${waW.toFixed(3)}) < hem(${hemW.toFixed(3)})`);
  const hemPts=pts.filter(q=>q.r===R2-1);
  const hemFrontR=hemPts[0].y,hemSideR=hemPts[Math.round(C2*.25)].y,hemBack=hemPts[Math.round(C2*.5)].y,hemSideL=hemPts[Math.round(C2*.75)].y;
  const levelSpan=Math.max(hemFrontR,hemSideR,hemBack,hemSideL)-Math.min(hemFrontR,hemSideR,hemBack,hemSideL);
  assert.ok(levelSpan<0.025,`front/sides/back hem must stay level within 25mm (got ${(levelSpan*1000).toFixed(1)}mm)`);
 }

 // 3. Unequipping cape removes both cape and bunny brooch cleanly
 chooseCloak('none');
 for(let i=0;i<6;i++)newRikaStep(st,[p],1/60);
 assert.equal(cloak.meshes.length,0,'unequipping cape removes cape and bunny brooch');

 p.dispose();
});
