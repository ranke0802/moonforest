// The new Rika's skirt in a roll (page/skirt-wrap.js, body.js, stage.js): eight strips of cloth cannot go round two legs, so while she rolls the skirt's own net is taken out of her body's and laid on both thighs. What the
// game has to see to: that she is never without a skirt (programs not there yet, a window opened half way, the end of the roll), that the coarser net from afar and the copies for a distance do not draw a second one, that
// a scene which holds the skirt in its own way keeps it, and that nothing of it stays when she goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {chooseCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('in a roll the skirt lies on both thighs, once, and is her own again afterwards, in a window and in a scene',async t=>{
 chooseCloak('none');const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rika}=p.played,{fit}=rika.rika,{wrap,lining}=fit;assert.ok(wrap,'her skirt was found in her net');
 attachScenes({world:{scene:st.scene},actor:p.actor,container:p.container,played:p.played});const held=wrap.mesh,{src}=lining,line=st.scene.meshes.find(m=>m!==src&&m.geometry===src.geometry&&m.metadata?.moonforestOutline),whole=src.getTotalIndices();
 assert.ok(line&&wrap.ink,'the skirt has its line');assert.ok(rika.meshes.includes(held)&&rika.meshes.includes(wrap.ink),'their programs are made ready with hers');for(const m of [held,lining.mesh,lining.panel])assert.ok(m.isVerticesDataPresent('armAt')&&m.getVerticesData('armAt').every(v=>v===-1),m.name+' is no arm');
 // so many pictures; what is asked is asked of what stands in the picture
 const step=(n,seen=null)=>{for(let i=0;i<n;i++)newRikaStep(st,[p],1/60,()=>seen?.(i));},range=m=>[m.subMeshes[0].indexStart,m.subMeshes[0].indexCount],is=(on,why)=>{assert.equal(held.isVisible,on,why);assert.equal(wrap.ink.isVisible,on,why);for(const m of [src,line]){const [a,n]=range(m);assert.ok(m.subMeshes[0].getBoundingInfo(),why);if(on){assert.equal(a,0,why);assert.ok(n<=whole-held.getTotalIndices(),`${why}: ${m.name} still draws the skirt`);}}};
 step(40);is(false,'standing');assert.deepEqual(range(src),[0,whole]);
 // far away as well: the coarser net draws another part of the same buffer
 const net=p.played.small();await net.settled;net.hold(2);net.look();const far=range(src);assert.ok(far[0]>=whole);
 const drawn=()=>{for(const m of [src,line,held,wrap.ink])m.visibility=.5;st.scene.render();for(const m of [src,line,held,wrap.ink])m.visibility=1;};
 // how far from the middle of the nearer thigh the cloth lies on the outer half of it, metres (between the thighs it spans from one to the other)
 const joint=n=>{const l=[];for(let x=rika.joint(n);x;x=x.parent)l.unshift(x);for(const x of l)x.computeWorldMatrix(true);return rika.joint(n).getAbsolutePosition().clone();},off=()=>{const M=held.computeWorldMatrix(true),P=held.getVerticesData('position'),legs=['Left','Right'].map(s=>[joint(s+'UpLeg'),joint(s+'Leg')]),out=legs[0][0].subtract(legs[1][0]).normalize(),v=new Vector3();let most=0,corners=0;
  for(let i=0;i<P.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(P[i],P[i+1],P[i+2],M,v);let near=9,down=0,side=0;for(const [n,[a,b]] of legs.entries()){const d=b.subtract(a),k=Vector3.Dot(v.subtract(a),d)/d.lengthSquared(),r=v.subtract(a.add(d.scale(Math.max(0,Math.min(1,k))))),q=r.length();if(q<near){near=q;down=k;side=Vector3.Dot(r,out)*(n?-1:1);}}if(down>.3&&side>.02){corners++;most=Math.max(most,near);}}assert.ok(corners>60,`${corners} corners on her thighs`);return most;};
 const roll=()=>{p.move.y=1;p.dodge();let laid=0,most=0,mid=false;step(110,()=>{if(wrap.on){laid++;is(true,'in the roll');{const u=p.played.told.rollT??0;if(u>.2&&u<.55)most=Math.max(most,off());}if(!mid&&p.played.told.rollT>.55){mid=true;drawn();
    const window=p.played.figure(false);let asked=false;window.stand(()=>{asked=true;is(false,'in the window');assert.deepEqual(range(src).slice(0,1),[0]);assert.equal(range(src)[1],whole,'she stands there without her skirt');assert.ok(lining.mesh.isVisible);});assert.ok(asked);is(true,'behind the window');}}else is(false,'beside the roll');});p.move.y=0;return [laid,most,mid];};
 // a program that is not there yet (on the bench none ever is: here it is said): she rolls in the skirt she has, held by its strips
 let there=false;held.isReady=()=>there;assert.equal(wrap.ready(),false);let strips=0;{p.move.y=1;p.dodge();step(110,()=>{is(false,'no program yet');strips=Math.max(strips,fit.hold);});p.move.y=0;assert.ok(strips>.9,'the strips hold it');step(40);}there=true;
 const [laid,most,mid]=roll();assert.ok(mid&&laid>25,'laid on her thighs in '+laid+' pictures');assert.ok(most<.11,`the cloth stands ${(most*100).toFixed(1)} cm off the middle of a thigh`);step(40);is(false,'after the roll');net.look();assert.deepEqual(range(src),far,'and from afar the coarser net again');net.hold(null);net.dispose();assert.deepEqual(range(src),[0,whole]);
 // whoever holds the skirt for a scene has it by its strips
 const her=p.actor.metadata.rikaNew,say=st.scene.onBeforeRenderObservable.add(()=>her.told('sit',1,0),-1,true);step(50,()=>is(false,'sitting'));assert.ok(fit.hold>.9);st.scene.onBeforeRenderObservable.remove(say);step(40);
 t.diagnostic(`laid on her thighs in ${laid} pictures, at most ${(most*100).toFixed(1)} cm from the middle of a thigh; ${held.getTotalIndices()/3} triangles, ${wrap.corners} corners`);
 p.dispose();for(let i=0;i<3;i++)await new Promise(done=>setTimeout(done,5));assert.deepEqual(st.scene.meshes.filter(m=>/rika-skirt/.test(m.name)).map(m=>m.name),[],'nothing of it stays');
});
