// Pictures of the running game taken on GitHub's machines (workflow try.yml, job "pictures"): the built site is served here, the game is opened with ?qa and every job of qa-pictures/*.json is set up and photographed.
//   node qa-pictures.mjs <site folder> <part> <parts> <out folder>
// A job: {name, start:'ch2'|'ch1'|'first' (chapter 2 from its first moment), step:'E22/meet', season, hour, js, sets, poses, cues:[{cue,at:[seconds],name,say}], play:true|'E22/meet', only:[2,3], wait, shots:[{js,wait,name}], size:[800,360], limit:seconds}. party/stage-lab.js has what `step` and `up` do.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const [,,site,part='0',parts='1',out='out']=process.argv,here=path.dirname(new URL(import.meta.url).pathname),t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a);
const {chromium}=createRequire(process.env.PW??(process.cwd()+'/x.js'))('playwright-core');
const all=[];for(const f of fs.readdirSync(path.join(here,'qa-pictures')).sort())if(f.endsWith('.json')){const list=JSON.parse(fs.readFileSync(path.join(here,'qa-pictures',f),'utf8'));for(const job of [].concat(list.jobs??list))all.push({...job,who:f.replace('.json','')});}
const mine=all.filter((_,i)=>i%+parts===+part);fs.mkdirSync(out,{recursive:true});say(all.length+' jobs, '+mine.length+' here');if(!mine.length)process.exit(0);
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.woff2':'font/woff2'};
http.createServer((q,r)=>{const f=path.join(site,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!f.startsWith(path.resolve(site))&&!f.startsWith(site)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':TYPE[path.extname(f)]??'application/octet-stream','cache-control':'max-age=3600'});fs.createReadStream(f).pipe(r);}).listen(8123,'127.0.0.1');
const PAGE='http://127.0.0.1:8123/ArcherPreviewSite/moonforest-0.4.html';
const b=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,args:['--no-sandbox','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-networking']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let page=null,open=null,log=[];
async function begin(start,season){
 const key=start+'|'+(season??'');if(open===key&&page&&!page.isClosed())return;await page?.context().close().catch(()=>{});open=key;
 const c=await b.newContext({viewport:{width:800,height:360},serviceWorkers:'block',locale:'ko-KR'});page=await c.newPage();page.setDefaultTimeout(240000);page.on('pageerror',e=>log.push('PE '+(e.stack||e.message).slice(0,400)));page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GL Driver|ERR_FAILED|404|preload|GPU stall/.test(m.text()))log.push(m.type()+' '+m.text().slice(0,260));});
 await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
 await c.addInitScript(({start})=>{try{const L=localStorage,two=start!=='ch1',K=two?'moonforest-0.4-ch2:':'moonforest-0.4:';sessionStorage.setItem('moonforest-0.4:intent:v1',JSON.stringify({slot:1,mode:two?'load':'new'}));sessionStorage.setItem(K+'intent:v1',JSON.stringify({slot:1,mode:two?'load':'new'}));if(!two||L.getItem(K+'slot1:v04-story-chapter-2'))return;const now=Date.now(),o={'had-saves:v1':'1','imported:v1':'0','last-slot:v1':'1','slots:v1':JSON.stringify({1:{slot:1,used:true,chapter:2,title:'',titleKey:'E22',place:'',character:start==='first'?'warrior-plains':'warrior-v3',level:8,playSeconds:0,createdAt:now,savedAt:now}}),'slot1:v03-chapters-v1':'{"id":2,"done":[1],"places":{}}','slot1:v03-story-v1':'{"v":2,"id":"#end","quest":99,"step":0,"count":0,"done":[]}','slot1:v04-story-chapter-2':JSON.stringify(start==='first'?{v:2,id:'E21',quest:0,at:'prologue',step:0,count:0,done:[]}:{v:2,id:'E22',quest:1,at:'meet',step:9,count:0,done:['E21']})};for(const k in o)L.setItem(K+k,o[k]);}catch{}},{start});
 await page.goto(PAGE+'?qa=1&audio=0'+(start==='ch1'?'':'&chapter=2&character='+(start==='first'?'warrior-plains':'warrior-v3'))+(season?'&look-season='+season:'')+(process.env.QUERY??''),{waitUntil:'commit'});
 for(let i=0;i<300;i++){await wait(1000);const s=await page.evaluate(()=>{for(const b of document.querySelectorAll('button'))if(b.offsetParent&&/^(확인|한국어|괜찮아요)$/.test(b.textContent.trim()))b.click();return {scr:document.documentElement.dataset.v03Screen,load:document.documentElement.dataset.loading,ready:!!window.moonforestStage};}).catch(()=>null);if(i%20===0)say('  '+JSON.stringify(s));if(s?.scr==='failed')throw new Error('the game failed to start: '+log.slice(-4).join(' | '));if(s?.ready&&(start==='first'||s.load===undefined&&s.scr==='play'))break;}
 say('game ready',key);await page.evaluate(()=>window.moonforestStage.bare?.(true));
}
const shot=async(name,size)=>{if(size)await page.setViewportSize({width:size[0],height:size[1]});await wait(250);await page.screenshot({path:path.join(out,name.replace(/[^\w.-]+/g,'-')+'.jpg'),type:'jpeg',quality:88,timeout:120000});};
async function run(job){
 const n=job.who+'_'+(job.name??'job');log=[];await begin(job.start??'ch2',job.season);
 if(job.sets)await page.evaluate(s=>{for(const k in s)window.moonforestStage.sets[k]={...(window.moonforestStage.sets[k]??{}),...s[k]};},job.sets);
 if(job.poses)await page.evaluate(s=>Object.assign(window.moonforestStage.poses,s),job.poses);
 if(job.step)say('  step',job.step,await page.evaluate(k=>window.moonforestStage.step(k),job.step));
 if(job.hour!==undefined)await page.evaluate(h=>window.moonforestStage.hour(h),job.hour);
 if(job.js)say('  js',JSON.stringify(await page.evaluate(job.js)).slice(0,900));
 for(const [i,one] of (job.cues??[]).entries()){await page.evaluate(c=>window.moonforestStage.up(c,.05),one.cue);await page.evaluate(t=>window.moonforestStage.words(t??''),one.say);const from=Date.now();for(const s of one.at??[1.2]){const more=s*1000-(Date.now()-from);if(more>0)await wait(more);await shot(n+'_'+(one.name??String(i+1).padStart(2,'0'))+(one.at?.length>1?'_'+s:''),job.size);}}
 if(job.cues)await page.evaluate(()=>window.moonforestStage.words(''));
 if(job.play){
  if(typeof job.play==='string')await page.evaluate(k=>window.moonforestStage.step(k),job.play);const until=Date.now()+90000;while(Date.now()<until&&!await page.evaluate(()=>window.moonforestV03.story.dialogueOpen))await wait(200);
  for(let i=1;i<=(job.most??40);i++){
   for(let k=0;k<60;k++){if(await page.evaluate(()=>!document.querySelector('.v04-fade.is-on')&&!document.querySelector('.v03-dialogue')?.classList.contains('is-away')))break;await wait(200);}
   const seen=await page.evaluate(()=>document.querySelector('.v03-dialogue-text')?.textContent??'');await wait(job.wait??1300);if(!job.only||job.only.includes(i))await shot(n+'_'+String(i).padStart(2,'0'),job.size);
   for(let k=0;k<8;k++){await page.evaluate(()=>document.querySelector('.v03-dialogue-next')?.click());await wait(300);const s=await page.evaluate(()=>[window.moonforestV03.story.dialogueOpen,document.querySelector('.v03-dialogue-text')?.textContent??'']);if(!s[0]||s[1]!==seen&&!s[1].startsWith(seen))break;}
   if(!await page.evaluate(()=>window.moonforestV03.story.dialogueOpen))break;}
 }
 for(const [i,s] of (job.shots??[]).entries()){if(s.js)say('  js',JSON.stringify(await page.evaluate(s.js)).slice(0,900));await wait((s.wait??.6)*1000);await shot(n+'_'+(s.name??'s'+(i+1)),job.size);}
 return log.slice(0,10);
}
const report=[];mine.sort((a,b)=>String((a.start??'ch2')+(a.season??'')).localeCompare(String((b.start??'ch2')+(b.season??''))));
for(const job of mine){const at=Date.now();let row;try{const l=await Promise.race([run(job),new Promise((_,no)=>setTimeout(()=>no(new Error('over '+(job.limit??240)+' s')),(job.limit??240)*1000))]);row={job:job.who+'/'+job.name,ok:true,log:l};}catch(e){row={job:job.who+'/'+job.name,ok:false,err:String(e.message??e).slice(0,600),log:log.slice(0,10)};await page?.screenshot({path:path.join(out,job.who+'_'+(job.name??'job')+'_ERR.jpg'),type:'jpeg',timeout:60000}).catch(()=>{});open=null;}
 row.s=Math.round((Date.now()-at)/1000);report.push(row);say(JSON.stringify(row).slice(0,1500));fs.writeFileSync(path.join(out,'report-'+part+'.json'),JSON.stringify(report,null,1));}
await b.close();process.exit(0);
