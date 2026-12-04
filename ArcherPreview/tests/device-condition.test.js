// 2026-12-05: the recording probe carries the battery, charging and CPU pressure, and runs the fixed
// calculation every fifth second instead of every second.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDeviceCondition,calibrationDue,CALIBRATION_EVERY} from '../src/device-condition.js';

const settle=()=>new Promise(resolve=>setTimeout(resolve,0));

test('battery and pressure are read once asked; a device without either reports null and unsupported',async()=>{
 const none=createDeviceCondition({nav:{},Pressure:undefined});
 assert.deepEqual({...none.sample()},{batteryLevel:null,charging:null,cpuPressure:'unsupported'});
 let asked=0,made=0,report=null;const battery={level:.42,charging:true};
 class Pressure{constructor(callback){made++;report=callback;this.stopped=false;}observe(){return Promise.resolve();}disconnect(){this.stopped=true;}}
 let t=0;
 const condition=createDeviceCondition({nav:{getBattery(){asked++;return Promise.resolve(battery);}},Pressure,now:()=>t});
 assert.equal(asked,0);assert.equal(made,0,'nothing starts before a recording asks');
 const first=condition.sample();assert.equal(first.batteryLevel,null);assert.equal(first.cpuPressure,null);
 await settle();report([{state:'fair'},{state:'serious'}]);
 const next=condition.sample();assert.equal(next,first,'one object, reused');
 assert.deepEqual({...next},{batteryLevel:42,charging:true,cpuPressure:'serious'});
 battery.level=.4;battery.charging=false;assert.deepEqual({...condition.sample()},{batteryLevel:40,charging:false,cpuPressure:'serious'});
 assert.equal(asked,1);assert.equal(made,1);
 // The recording ended: the next report after five idle seconds stops the observer; a new recording starts one again.
 t=6000;report([{state:'nominal'}]);assert.equal(condition.watching,false);
 condition.sample();assert.equal(made,2);assert.equal(condition.watching,true);
});

test('a refused observer or a throwing battery leaves the probe working',async()=>{
 let tries=0;class Refused{constructor(){tries++;}observe(){return Promise.reject(new Error('NotAllowedError'));}disconnect(){}}
 const condition=createDeviceCondition({nav:{getBattery(){throw new Error('no');}},Pressure:Refused});
 condition.sample();await settle();
 assert.deepEqual({...condition.sample()},{batteryLevel:null,charging:null,cpuPressure:'refused'});
 condition.sample();assert.equal(tries,1,'not asked again');
});

test('the fixed calculation runs every fifth probe, and main reads both from the probe',()=>{
 assert.equal(CALIBRATION_EVERY,5);
 assert.deepEqual([0,1,2,3,4,5,6,10].map(calibrationDue),[true,false,false,false,false,true,false,true]);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/calibrationMs:calibrationDue\(probeCount\+\+\)\?calibrationMs\(\):null,\.\.\.deviceCondition\.sample\(\),/);
});
