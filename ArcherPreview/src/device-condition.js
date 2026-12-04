// What the device says about itself while a long recording runs (2026-12-05): battery level and
// charging, and the browser's CPU pressure state where it has one. Across three weeks of Galaxy S23
// records the fixed calculation sat at about 3.8 ms or about 6.5 ms, and the frame cost followed it;
// nothing the page could read said which state the phone was in, or why.
//
// Lifetime: page. One battery manager (the browser's own object) and at most one PressureObserver,
// which disconnects itself once sample() has not been called for IDLE_MS (the recording ended).
// Nothing here holds a scene, a map or a mesh.
const IDLE_MS=5000;
export function createDeviceCondition({nav=globalThis.navigator,Pressure=globalThis.PressureObserver,now=()=>performance.now()}={}){
 let battery=null,batteryAsked=false,observer=null,pressure=Pressure?null:'unsupported',lastSample=-Infinity;
 function askBattery(){
  batteryAsked=true;
  try{Promise.resolve(nav?.getBattery?.()).then(found=>{battery=found??null;},()=>{battery=null;});}catch{battery=null;}
 }
 function watchPressure(){
  if(observer||!Pressure||pressure==='refused')return;
  try{
   const made=new Pressure(records=>{
    const last=records[records.length-1];if(last?.state)pressure=last.state;
    if(now()-lastSample>IDLE_MS){try{made.disconnect();}catch{/* already stopped */}if(observer===made)observer=null;}
   });
   observer=made;
   Promise.resolve(made.observe('cpu',{sampleInterval:2000})).catch(()=>{pressure='refused';if(observer===made)observer=null;});
  }catch{pressure='refused';observer=null;}
 }
 // Two numbers and a word, read once a second by the recording probe.
 const out={batteryLevel:null,charging:null,cpuPressure:null};
 return {
  sample(){
   lastSample=now();if(!batteryAsked)askBattery();watchPressure();
   out.batteryLevel=battery&&Number.isFinite(battery.level)?Math.round(battery.level*100):null;
   out.charging=battery?!!battery.charging:null;out.cpuPressure=pressure;return out;
  },
  get watching(){return !!observer;},
 };
}
// The fixed calculation costs 3.4-6.6 ms on a phone, inside one frame. Once a second it made one frame
// of every sixty that much longer while a recording ran; every fifth second keeps the reading and a
// fifth of the cost. The other seconds carry null.
export const CALIBRATION_EVERY=5;
export function calibrationDue(count){return count%CALIBRATION_EVERY===0;}
