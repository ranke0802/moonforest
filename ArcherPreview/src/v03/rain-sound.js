// The sound of rain, and the gust before it (0.4, user 2026-12-26: the painting under the oak speaks of loud rain, and none was heard). Made
// here, once, out of noise: no file, no download. Two loops of the same few seconds: the rain itself, a bright hiss with single drops in it,
// and low wind. Both go through the ambience gain (audio-mix.js), so its switch and the master hold for them.
// Approved by the author (2026-12-26: "빗소리 넣어주고"). Off: ?rainsound=0.
const SECONDS=3.4,RATE=24000,FULL=Object.freeze({rain:.55,wind:.32}),QUIET=.004;

// Samples that loop without a seam. kind 'rain' or 'wind'; random: 0..1.
export function rainNoise(kind,rate=RATE,seconds=SECONDS,random=Math.random){
 const n=Math.round(rate*seconds),seam=Math.round(rate*.35),raw=n+seam,a=new Float32Array(raw),out=new Float32Array(n);
 if(kind==='wind'){let deep=0,deeper=0;for(let i=0;i<raw;i++){deep+=(random()*2-1-deep)*.020;deeper+=(deep-deeper)*.045;a[i]=deeper;}}
 else{
  let low=0;for(let i=0;i<raw;i++){const w=random()*2-1;low+=(w-low)*.42;a[i]=(w*.35+low*.65)*.30;}
  // Drops that are heard one by one: short falling pips, some near and most far.
  for(let k=0,drops=Math.round(seconds*40);k<drops;k++){
   const life=.003+random()*.006,long=Math.round(rate*life*4),at=Math.floor(random()*(raw-long)),loud=.05+random()*random()*.32,pitch=900+random()*2600;
   for(let i=0;i<long;i++){const t=i/rate;a[at+i]+=Math.sin(Math.PI*2*(pitch-pitch*9*t)*t)*Math.exp(-t/life)*loud;}
  }
 }
 // The end runs into the beginning.
 let most=0;for(let i=0;i<n;i++){const k=i<seam?i/seam:1;out[i]=k<1?a[i]*Math.sqrt(k)+a[n+i]*Math.sqrt(1-k):a[i];most=Math.max(most,Math.abs(out[i]));}
 for(let i=0;i<n;i++)out[i]*=.92/most;return out;
}

export function createRainSound({audio,enabled=()=>!/[?&]rainsound=0\b/.test(globalThis.location?.search??''),random=Math.random}){
 let made=null,buffers=null,voices=null,disposed=false;const on=enabled();
 function make(context){
  if(made!==context){made=context;voices=null;buffers={};}
  for(const kind of ['wind','rain'])if(!buffers[kind]){const row=rainNoise(kind,RATE,SECONDS,random),b=context.createBuffer(1,row.length,RATE);b.getChannelData(0).set(row);buffers[kind]=b;return kind==='rain';}
  return true;
 }
 function start(context,out){
  const voice=(buffer,rate)=>{const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;gain.gain.value=0;source.connect(gain);gain.connect(out);source.start();return {source,gain,level:0};};
  voices={rain:voice(buffers.rain,1),wind:voice(buffers.wind,.8)};
 }
 function stop(){if(!voices)return;for(const {source,gain} of Object.values(voices)){try{source.stop();}catch{/* it never began */}source.disconnect();gain.disconnect();}voices=null;}
 function level(voice,value,now){if(Math.abs(value-voice.level)<.01&&(value>0||voice.level===0))return;voice.level=value;voice.gain.gain.setTargetAtTime(value,now,.35);}
 let idle=0;
 return {
  // rain, wind: 0..1, every frame. Nothing is made before it first rains, and nothing plays on once it has been dry for a while.
  update(dt,rain,wind){
   if(!on||disposed)return;const a=audio?.(),context=a?.context,wanted=rain>QUIET||wind>QUIET;
   if(!wanted){if(voices&&context===made){level(voices.rain,0,context.currentTime);level(voices.wind,0,context.currentTime);if((idle+=dt)>3)stop();}return;}
   idle=0;if(!context?.createBuffer||context.state!=='running'||a.suspended)return;
   try{if(!make(context))return;if(!voices)start(context,a.bus?.('ambience')??context.destination);level(voices.rain,FULL.rain*Math.pow(rain,.8),context.currentTime);level(voices.wind,FULL.wind*wind,context.currentTime);}
   catch(error){disposed=true;console.warn('[MoonForest 0.4] rain sound unavailable',error);}
  },
  // Behind the picture of a trip: made there, once, and never in the middle of play.
  prepare(){if(!on||disposed)return;const context=audio?.()?.context;if(!context?.createBuffer||context.state==='closed')return;try{make(context);make(context);}catch{/* made when it rains */}},
  stop,dispose(){stop();disposed=true;buffers=made=null;},
  inspect:()=>({on,playing:!!voices,rain:+(voices?.rain.level??0).toFixed(3),wind:+(voices?.wind.level??0).toFixed(3)}),
 };
}
