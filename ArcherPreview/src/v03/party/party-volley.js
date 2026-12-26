// The held light of Elena (0.4, chapter 2; user 2026-12-26: "관통샷이 아니라 다연발 레이저 공격 같은 느낌 … 대상 개수와 방향에 맞춰 정면
// 마법진이 생성되고 차징이 끝나면 마법 공격을 두다다다다다 쏟아붓는 형식으로").
//
// While the button is down circles open before her in a bow, one for each foe in front of her and in reach, each turned to its own
// foe; the longer she gathers the more of them there are (up to five), the larger, and the more rays they hold. Let go, the rays pour
// out of them in turn, one every `every` seconds. None goes through anybody: each ends in whoever it meets. All of them together are
// worth what the gathered light is worth, and more with every further circle (strike-power.js lightRain). The first ray that reaches a foe
// breaks off what it is doing, the last one pushes it (party-blow.js).
//
// This file says which circles, where, whose turn it is and how much; party-magic.js flies the rays, party-circle.js draws.
// No allocation per frame.
export const VOLLEY=Object.freeze({
 most:5,from:.23,first:.42,next:.17,full:1.12, // seconds the button is down: the first circle begins, is written, each further one, all that can be gathered
 rays:Object.freeze([12,18]),more:2,cap:24,every:.07,longest:1.3, // rays of one circle, for each further one, at most; seconds between two, and of all of them
 reach:15,wide:1.9, // metres, and radians to either side of the way she faces
 leave:.34,lost:.45, // seconds they take to go; and until they go by themselves when nobody says that it is still held
});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),unit=v=>v<0?0:v>1?1:v;
// How far to either side the bow reaches with so many circles in it (radians).
const BOW=[0,0,.62,.98,1.22,1.42];
export function createVolley({foes=()=>null,chest,sees=()=>true,circles,shoot,random=Math.random}){
 const row=()=>({foe:null,x:0,y:0,z:0,gx:0,gy:0,gz:0,yaw:0,pitch:0,size:.4,written:0,flare:0,side:0,rank:0,fresh:true,loads:0,struck:false});
 const rows=Array.from({length:VOLLEY.most},row),hand={x:0,y:0,z:0},mark={x:0,y:0,z:0};
 // One ray as it leaves; read by shoot() during the call. first, last: of those for this foe.
 const ray={x:0,y:0,z:0,yaw:0,pitch:0,foe:null,damage:0,dark:0,first:false,last:false,id:0,n:0};
 let count=0,mode='off',yaw=0,down=0,quiet=0,gone=0,spin=0,dark=0,left=0,rays=0,due=0,turn=0,total=0,every=VOLLEY.every,given=0,serial=0;
 const alive=foe=>!!foe?.active&&foe.brain?.hp>0&&foe.renderVisible!==false,near=foe=>{const p=foe.actor.position;return Math.hypot(p.x-hand.x,p.z-hand.z);};
 const aside=foe=>{const p=foe.actor.position;return wrap(Math.atan2(p.x-hand.x,p.z-hand.z)-yaw);};
 const taken=foe=>{for(let i=0;i<count;i++)if(rows[i].foe===foe)return true;return false;};
 const fits=(foe,more=0)=>alive(foe)&&near(foe)<VOLLEY.reach+more&&Math.abs(aside(foe))<VOLLEY.wide+more*.2;
 // The next foe that has no circle yet, nearest and straightest first.
 function pick(free=true){let best=null,score=Infinity;const list=foes();if(list)for(let i=0;i<list.length;i++){const foe=list[i];if(!fits(foe)||free&&taken(foe))continue;const value=near(foe)+Math.abs(aside(foe))*3.2;if(value<score&&sees(foe)){score=value;best=foe;}}return best;}
 const power=()=>unit((down-VOLLEY.first)/(VOLLEY.full-VOLLEY.first));
 function add(foe){const r=rows[count++];r.foe=foe;r.written=0;r.flare=0;r.fresh=true;r.struck=false;}
 function remove(i){const last=rows[--count],r=rows[i];rows[i]=last;rows[count]=r;r.foe=null;}
 // Where each stands: in a bow over her hands, from the left of whom she faces to the right as their foes stand, so that no ray crosses another.
 function place(dt){
  const q=power(),fx=Math.sin(yaw),fz=Math.cos(yaw);
  for(let i=0;i<count;i++){const r=rows[i];r.side=r.foe?aside(r.foe):0;}
  for(let i=0;i<count;i++){let n=0;for(let k=0;k<count;k++)if(rows[k].side<rows[i].side||rows[k].side===rows[i].side&&k<i)n++;rows[i].rank=n;}
  for(let i=0;i<count;i++){
   const r=rows[i],one=count===1,a=one?0:BOW[count]*(2*r.rank/(count-1)-1),across=one?0:Math.sin(a)*1.55,up=one?.10:-.12+Math.cos(a)*1.0,ahead=one?.62:.52;
   r.gx=hand.x+fx*ahead+fz*across;r.gy=hand.y+up;r.gz=hand.z+fz*ahead-fx*across;
   const k=r.fresh?1:1-Math.exp(-11*dt);r.x+=(r.gx-r.x)*k;r.y+=(r.gy-r.y)*k;r.z+=(r.gz-r.z)*k;
   const size=one?.52+.28*q:(.38+.14*q)*(count>3?.90:1);r.size=r.fresh?size:r.size+(size-r.size)*k;
   if(r.foe&&alive(r.foe)){chest(r.foe,mark);const dx=mark.x-r.x,dy=mark.y-r.y,dz=mark.z-r.z,way=Math.atan2(dx,dz),lift=Math.max(-.9,Math.min(.9,Math.atan2(dy,Math.hypot(dx,dz)))),t=r.fresh?1:1-Math.exp(-14*dt);r.yaw+=wrap(way-r.yaw)*t;r.pitch+=(lift-r.pitch)*t;}
   else if(!r.foe&&mode==='hold'){r.yaw=yaw;r.pitch=0;}
   r.fresh=false;
  }
 }
 function draw(calm){for(let i=0;i<count;i++){const r=rows[i];circles.front(i,r.x,r.y,r.z,r.size*(1+.10*gone),r.yaw,r.pitch,look(r,calm));}}
 const shown={written:1,rich:0,flare:0,gone:0,dark:0,spin:0},look=(r,calm)=>{shown.written=r.written;shown.rich=power()*r.written;shown.flare=calm?r.flare*.4:r.flare;shown.gone=gone;shown.dark=dark;shown.spin=spin;return shown;};
 // Whose turn it is. A foe that has fallen leaves its circle to another one; with nobody left the rest go straight on.
 function next(){
  const r=rows[turn++%count];
  if(!alive(r.foe)){let to=null;for(let i=0;i<count;i++)if(rows[i].foe&&alive(rows[i].foe)&&(!to||rows[i].loads<to.loads))to=rows[i];r.foe=to?.foe??pick(false);r.struck=!!to?.struck;}
  r.loads++;return r;
 }
 return {
  rows,get count(){return count;},get mode(){return mode;},get left(){return left;},get power(){return power();},get pouring(){return mode==='pour';},get serial(){return serial;},
  // Every frame while the button is down. at: her hands; way: where she faces.
  hold(at,way,seconds,tone=0){
   if(mode!=='hold'){count=0;gone=0;mode='hold';}
   hand.x=at.x;hand.y=at.y;hand.z=at.z;yaw=way;down=seconds;dark=tone;quiet=0;if(down<VOLLEY.from)return;
   for(let i=count-1;i>=0;i--)if(rows[i].foe&&!fits(rows[i].foe,1))remove(i);
   const may=Math.min(VOLLEY.most,1+Math.max(0,Math.floor((down-VOLLEY.first)/VOLLEY.next+1e-6)));
   if(count===1&&!rows[0].foe)rows[0].foe=pick();
   while(count<may){const foe=pick();if(!foe)break;add(foe);}
   if(!count)add(null);
  },
  // Let go. worth(power, circles): of all the rays together. Returns the seconds it takes.
  pour(worth){
   if(mode!=='hold'||!count)return 0;for(let i=count-1;i>=0;i--)if(count>1&&rows[i].foe&&!alive(rows[i].foe))remove(i);
   rays=left=Math.min(VOLLEY.cap,Math.round(VOLLEY.rays[0]+(VOLLEY.rays[1]-VOLLEY.rays[0])*power())+VOLLEY.more*(count-1));every=Math.min(VOLLEY.every,VOLLEY.longest/rays);mode='pour';due=0;turn=0;total=worth(power(),count);given=0;serial++;for(let i=0;i<count;i++){rows[i].loads=0;rows[i].struck=false;rows[i].written=1;}
   return rays*every;
  },
  drop(){if(mode==='off'||mode==='leave')return;mode='leave';left=0;},
  update(dt,calm=false){
   if(mode==='off')return 0;if(!calm)spin+=dt*(mode==='pour'?2.6:.9);
   if(mode==='hold'&&(quiet+=dt)>VOLLEY.lost)mode='leave';
   for(let i=0;i<count;i++){const r=rows[i];r.written=Math.min(1,r.written+dt/(VOLLEY.first-VOLLEY.from));r.flare=Math.max(0,r.flare-dt*7);}
   place(dt);
   if(mode==='pour'){
    for(due-=dt;due<=0&&left>0;due+=every){
     const r=next(),n=rays-left+1,sum=Math.round(total*n/rays),damage=sum-given;given=sum;left--;r.flare=1;
     // Out of the circle's inner ring, not all from one point.
     const a=random()*6.283,o=r.size*.42*Math.sqrt(random()),u=Math.cos(a)*o,v=Math.sin(a)*o;
     ray.x=r.x+Math.cos(r.yaw)*u;ray.y=r.y+v;ray.z=r.z-Math.sin(r.yaw)*u;ray.yaw=r.yaw;ray.pitch=r.pitch;ray.foe=r.foe;ray.damage=damage;ray.dark=dark;ray.first=!r.struck;ray.last=left<count;ray.id=serial;ray.n=n;shoot(ray);ray.foe=null;r.struck=true;
    }
    if(!left&&due<=0)mode='leave';
   }
   if(mode==='leave'&&(gone+=dt/VOLLEY.leave)>=1){this.reset();return 0;}
   draw(calm);return count;
  },
  reset(){mode='off';for(const r of rows){r.foe=null;r.written=r.flare=0;}count=0;left=0;gone=0;},
 };
}
