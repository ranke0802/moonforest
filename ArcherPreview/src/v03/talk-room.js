// The room two people have while they talk (0.4, user 2026-12-28: the pupil behind Rika stopped in the middle of his practice, and so did the cat, for as
// long as she spoke with Valtan). Everybody else goes on with his day meanwhile; what they keep out of is this: the ground between the two, and the
// way from the lens to whoever is seen (talk-shots.js), or from the play's own camera where the talk has no picture of its own.
//
// Written anew each frame of a talk by story.js, asked by whoever walks: a stroll ends before it (crosses), somebody who has to get somewhere goes round
// it (circles, the list of body-block.js), and so do the animals (village-pets.js). Nothing is made per frame.
const MOST=8,STEP=.6,MOST_CIRCLES=20;
// person: from the middle of a body to these lines; circle: the same for whoever goes round.
export const TALK_ROOM=Object.freeze({person:.62,circle:.6,reach:3.2});
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};
export function createTalkRoom(){
 const rows=new Float64Array(MOST*4);let count=0;
 function line(a,b,most=Infinity){
  if(!a||!b||count>=MOST)return;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(!(d<Infinity))return;const k=d>most?most/d:1,i=count++*4;rows[i]=a.x;rows[i+1]=a.z;rows[i+2]=a.x+dx*k;rows[i+3]=a.z+dz*k;
 }
 return {
  get on(){return count>0;},
  // hero, partner: {x,z}, the second may be null (she speaks to herself). film: what talk-shots.js has laid out, or null; eye: the camera's own place then.
  set(hero,partner,film,eye){
   count=0;if(!hero)return;if(partner)line(hero,partner);
   if(!film){line(eye,partner??hero);return;}
   line(film.them,film.partner);line(film.her,film.me);line(film.both,film.me);line(film.both,film.partner);line(film.over,film.at,TALK_ROOM.reach);if(film.guest)line(film.guest.eye,film.guest);
  },
  clear(){count=0;},
  crosses(x,z,room=TALK_ROOM.person){for(let i=0;i<count*4;i+=4)if(beside(x,z,rows[i],rows[i+1],rows[i+2],rows[i+3])<room)return true;return false;},
  // Adds (x, z, radius) from n on and returns how many there are.
  circles(list,n,radius=TALK_ROOM.circle){
   const end=n+MOST_CIRCLES;
   for(let i=0;i<count*4;i+=4){const dx=rows[i+2]-rows[i],dz=rows[i+3]-rows[i+1],parts=Math.max(1,Math.ceil(Math.hypot(dx,dz)/STEP));for(let k=0;k<=parts&&n<end;k++){list[n*3]=rows[i]+dx*k/parts;list[n*3+1]=rows[i+1]+dz*k/parts;list[n*3+2]=radius;n++;}}
   return n;
  },
 };
}
