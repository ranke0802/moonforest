// What Rika has learned about Elena's light (0.4, chapter 2, E33; user 2026-12-24: "엘레나 패턴에 적합한 방어 패턴을 학습시킨 다음 투입").
// Not rules written by hand: a table of what each thing she can do is worth in each situation, learned in some ten thousand practice
// bouts against many ways of playing Elena (scripts/train-rival.mjs) with the very code of the game's bout (party-rival.js). In the
// game she starts from it and goes on learning, a little, from the one who plays: what keeps failing against this player she does less.
// Pure numbers: no scene, no DOM.
import {LEARNED} from './rival-learned.js';

// press: at her, and cut. guard: behind the blade, step by step nearer. side: a roll off the line. into: a roll through, towards her.
// back: give ground and breathe.
export const DEEDS=Object.freeze(['press','guard','side','into','back']);
const NEAR=[2.4,4.5,8],BREATHS=[24,60],SOON=[.16,.38];
const band=(v,edges)=>{let i=0;while(i<edges.length&&v>=edges[i])i++;return i;};
// What comes (nothing, she gathers a lance, small light in three nearnesses, a lance in three) x how far x how much breath.
export const STATES=8*4*3;
export function stateOf({threat=null,d=9,breath=100,gathering=false}){
 const what=threat?(threat.heavy?5:2)+band(threat.seconds,SOON):gathering?1:0;
 return (what*4+band(d,NEAR))*3+band(breath,BREATHS);
}
// The table as it is kept: one letter a value, -1..1 of `scale` (rival-learned.js).
const LOW=35,WIDE=88;
export const pack=(q,scale)=>Array.from(q,v=>{let n=LOW+Math.round((Math.max(-1,Math.min(1,v/scale))+1)/2*WIDE);if(n>=92)n++;if(n>=96)n++;return String.fromCharCode(n);}).join('');
export const unpack=(text,scale)=>Float32Array.from(text,c=>{let n=c.charCodeAt(0);if(n>96)n--;if(n>92)n--;return ((n-LOW)/WIDE*2-1)*scale;});

// learn: how much one lesson moves a value; slip: how often she does the next best thing instead (skill, rival-skill.js).
export function createMind({random=Math.random,table=null,learn=.08,trace=.72,keep=.93}={}){
 const from=table??(LEARNED?unpack(LEARNED.table,LEARNED.scale):new Float32Array(STATES*DEEDS.length)),q=Float32Array.from(from),e=new Float32Array(q.length),N=DEEDS.length;
 let state=-1,deed=0,earned=0,slip=0,count=null;const touched=[];
 const best=s=>{let b=0;for(let i=1;i<N;i++)if(q[s*N+i]>q[s*N+b])b=i;return b;};
 function lesson(target){
  if(state<0)return;const at=state*N+deed;if(!e[at])touched.push(at);e[at]=1;const wrong=target-q[at];
  for(let i=touched.length-1;i>=0;i--){const k=touched[i];q[k]+=learn*wrong*e[k];e[k]*=keep*trace;if(e[k]<.02){e[k]=0;touched[i]=touched[touched.length-1];touched.pop();}}
 }
 const clear=()=>{for(const k of touched)e[k]=0;touched.length=0;state=-1;earned=0;};
 return {
  q,get slip(){return slip;},set slip(v){slip=v>0?v:0;},set learn(v){learn=v;},set count(v){count=v;},
  begin(){clear();},
  reward(r){earned+=r;},
  choose(s){
   const b=best(s);if(state>=0)lesson(earned+keep*q[s*N+b]);
   let pick=b;if(slip&&random()<slip)pick=Math.min(N-1,Math.floor(random()*N));
   state=s;deed=pick;earned=0;if(count)count[s*N+pick]++;return DEEDS[pick];
  },
  // Struck down: that is the end of this lesson.
  fell(){lesson(earned-.5);clear();},
 };
}
