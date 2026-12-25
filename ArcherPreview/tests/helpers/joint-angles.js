// The measure of every joint check (docs: /home/claude/joints README, 2026-12-25): the same file as joints/angles.mjs.
// 관절 각(README 표). 순수 함수, 의존성 없음. Node와 브라우저 어디서나.
//
//  const meter=createMeter(nodes)            nodes: [{name, parent(번호, 없으면 -1), bind(Float 16, 바인드 자세의 월드 행렬)}]
//  const a=meter.measure(i=>world16(i))      world16(i): 지금 자세의 월드 행렬(16개, 이동이 12..14번 — glTF와 Babylon의 m이 같은 순서)
//  a['L.wristFlex'] ...                      각도(도). KEYS에 이름과 뜻, LIMITS에 한도. over(key,value,a): 한도를 얼마나 넘었는지(도, 0이면 정상)
//  meter.turns(world16)                      관절별 부모에 대한 회전(3x3) 묶음. flips(앞, 뒤): 한 프레임에 돈 각
//
// 모두 가슴(Spine2)에 대한 "바인드에서 얼마나 돌았나"로 잰다: 몸의 자리·크기·거울(Babylon __root__의 z=-1)은 상관없다.
const D=180/Math.PI,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]),unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
// 옆으로 벗어난 각: 곧은 것(0)과 바인드에 이미 있던 것(rest) 사이는 벗어난 것이 아니다
const beside=(v,rest)=>{const lo=Math.min(0,rest),hi=Math.max(0,rest);return v>hi?v-hi:v<lo?v-lo:0;};
const flat=(a,n)=>unit(sub(a,scale(n,dot(a,n)))),clamp=x=>Math.max(-1,Math.min(1,x)),wrap=d=>{while(d>180)d-=360;while(d<-180)d+=360;return d;};
// 16 = 열 우선(glTF). mul(a,b)=a*b
export function mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
export function invert(m){// 아핀
 const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10],A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,k=1/(a*A+b*B+c*C);
 const r=[A*k,(c*h-b*i)*k,(b*f-c*e)*k,B*k,(a*i-c*g)*k,(c*d-a*f)*k,C*k,(b*g-a*h)*k,(a*e-b*d)*k],t=[m[12],m[13],m[14]];
 return [r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,-(r[0]*t[0]+r[1]*t[1]+r[2]*t[2]),-(r[3]*t[0]+r[4]*t[1]+r[5]*t[2]),-(r[6]*t[0]+r[7]*t[1]+r[8]*t[2]),1];
}
export function compose(t,q,s){const [x,y,z,w]=q;return [(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,t[0],t[1],t[2],1];}
// 회전만(3x3, 세 열): 열을 직교로
const rot=m=>{const x=unit([m[0],m[1],m[2]]);let y=[m[4],m[5],m[6]];y=unit(sub(y,scale(x,dot(x,y))));let z=cross(x,y);if(dot(z,[m[8],m[9],m[10]])<0)z=scale(z,-1);return [x,y,z];};
const on=(R,v)=>[R[0][0]*v[0]+R[1][0]*v[1]+R[2][0]*v[2],R[0][1]*v[0]+R[1][1]*v[1]+R[2][1]*v[2],R[0][2]*v[0]+R[1][2]*v[1]+R[2][2]*v[2]],back=(R,v)=>[dot(R[0],v),dot(R[1],v),dot(R[2],v)];
const between=(A,B)=>[back(A,B[0]),back(A,B[1]),back(A,B[2])];// Aᵀ·B
const angleOf=R=>Math.acos(clamp((R[0][0]+R[1][1]+R[2][2]-1)/2))*D;
// a를 b로 가장 짧게 돌린 뒤의 v
function carry(a,b,v){const k=dot(a,b),w=cross(a,b);if(k<-.99999)return scale(v,-1);const c=cross(w,v),d=cross(w,c);return add(add(v,c),scale(d,1/(1+k)));}
const about=(v,n,d)=>{const t=d/D,c=Math.cos(t),s=Math.sin(t),w=cross(n,v),k=dot(n,v)*(1-c);return [v[0]*c+w[0]*s+n[0]*k,v[1]*c+w[1]*s+n[1]*k,v[2]*c+w[2]*s+n[2]*k];};// 축 n 둘레로 d도
const pos=m=>[m[12],m[13],m[14]];
const signed=(from,to,axis)=>Math.atan2(dot(cross(from,to),axis),dot(from,to))*D;// axis 둘레로 from에서 to까지
// 비탄의 마녀는 뼈 이름이 다르다
const ALIAS=name=>{const m=/^DEF_(?:Prayer_)?(.+?)(?:\.([LR]))?$/.exec(name);if(!m)return name;/* .L/.R은 보는 쪽에서 본 이름이라 몸의 왼쪽은 .R */const side=m[2]==='R'?'Left':m[2]==='L'?'Right':'',f=/^Finger(\d)_(\d)$/.exec(m[1]);if(f)return side+'Hand'+['Thumb','Index','Middle','Ring','Pinky'][f[1]-1]+f[2];return side+({UpperArm:'Arm',Forearm:'ForeArm',ForeArm:'ForeArm',Clavicle:'Shoulder',Thigh:'UpLeg',Shin:'Leg',Toe:'ToeBase',Chest:'Spine2',Abdomen:'Hips'}[m[1]]??m[1]);};
export const plain=name=>ALIAS(name).replace(/^.*mixamorig[:_]?/,'').replace(/^(Clone of |.*\.)/,'');

const FINGERS=['Index','Middle','Ring','Pinky'];
export const LIMITS=Object.freeze({// [아래, 위]: 넘으면 고칠 것. easy: 자연스러운 범위
 wristFlex:{low:-80,high:70,easy:[-70,60],what:'손목 굽힘(-, 손바닥 쪽)/젖힘(+)'},wristSide:{low:-30,high:40,easy:[-20,30],what:'손목 옆: 엄지 쪽(-)/새끼 쪽(+)'},
 foreTwist:{low:-90,high:90,easy:[-80,80],what:'아래팔 비틀림: 손과 팔꿈치 경첩(실제 굽힘면) 사이, 엄지가 굽히는 쪽을 보면 0, 손바닥이 아래(엎침)면 +'},twistAtElbow:{low:-40,high:40,what:'그 가운데 팔꿈치 관절에 몰린 비틀림'},twistAtWrist:{low:-40,high:40,what:'그 가운데 손목 관절에 몰린 비틀림'},
 elbow:{low:-5,high:150,easy:[0,145],what:'팔꿈치 굽힘(뒤로 꺾이면 -)'},elbowSide:{low:-10,high:10,easy:[-5,5],what:'팔꿈치가 경첩에서 벗어난 각(위팔 기준, 곧은 것과 바인드의 운반각 사이는 0, 안쪽 +)'},
 clavicle:{low:-1e9,high:1e9,what:'쇄골 든 각'},armLift:{low:-1e9,high:1e9,what:'위팔 든 각(늘어뜨리면 0). 90 넘는데 쇄골 5 미만이면 고칠 것'},
 finger:{low:-25,high:100,easy:[0,100],what:'손가락 마디 굽힘 가운데 가장 나쁜 것'},fingerSide:{low:-25,high:25,what:'손가락 옆 가운데 가장 나쁜 것(바인드 기준)'},
 knee:{low:-5,high:150,easy:[0,145],what:'무릎 굽힘'},kneeSide:{low:-10,high:10,easy:[-5,5],what:'무릎 옆(바인드 기준)'},ankle:{low:-55,high:35,easy:[-45,25],what:'발목: 발끝 내림(-)/올림(+), 바인드 기준'},
 headPitch:{low:-50,high:55,what:'목+머리: 숙임(-)/젖힘(+), 가슴 기준'},headYaw:{low:-75,high:75,what:'목+머리 돌림(왼쪽 +)'},
});
const part=key=>key.slice(key.indexOf('.')+1);
/** 한도를 넘은 만큼(도). a: 같은 순간의 각 묶음(쇄골 규칙에 쓴다) */
export function over(key,value,a=null){if(value==null)return 0;const p=part(key);if(typeof value!=='number')return 0;if(p==='clavicle'){const lift=a?.[key[0]+'.armLift']??0;return lift>90&&value<5?5-value:0;}const l=LIMITS[p];return l?Math.max(0,value-l.high,l.low-value):0;}

/** 바인드 월드 행렬이 없을 때: 노드의 t/r/s에서 만든다(노드 기본 자세가 바인드인 모델만). */
export function worldsOf(nodes,local=n=>n.matrix??compose(n.t,n.r,n.s)){const out=[];const at=i=>out[i]??=nodes[i].parent>=0?mul(at(nodes[i].parent),local(nodes[i])):local(nodes[i]);nodes.forEach((_,i)=>at(i));return out;}
/** glTF 스킨의 역바인드로 바인드 월드를 만든다. 스킨에 없는 노드(손가락 끝 등)는 부모에 이어 붙인다. model: gltf.mjs readModel() 모양 */
export function bindOf(model){const known=new Map();for(const s of model.skins)if(s.inverse)s.joints.forEach((j,i)=>{if(!known.has(j))known.set(j,invert(Array.from(s.inverse.subarray(i*16,i*16+16))));});
 const rest=worldsOf(model.nodes),out=[];const at=i=>out[i]??=known.get(i)??(model.nodes[i].parent>=0?mul(at(model.nodes[i].parent),mul(invert(rest[model.nodes[i].parent]),rest[i])):rest[i]);model.nodes.forEach((_,i)=>at(i));return out;}

/** flexTo: {L:[x,y,z],R:[...]} 팔꿈치가 굽는 쪽(바인드 공간). 없으면 몸 앞쪽(배운 것과 20도 안쪽으로 다르다). learnHinge()가 클립에서 배워 주고, 배운 값은 hinges.json. */
export function createMeter(nodes,{flexTo=null}={}){
 const byName=new Map();nodes.forEach((n,i)=>{const p=plain(n.name);if(!byName.has(p))byName.set(p,i);});const id=n=>byName.get(n)??-1,B=i=>nodes[i].bind,P=n=>pos(B(id(n)));
 for(const need of ['Hips','Spine2','LeftArm','RightArm','LeftForeArm','LeftHand'])if(id(need)<0)throw new Error('angles: 없는 관절 '+need);
 const chest=id('Spine2'),up=unit(sub(P(id('Neck')>=0?'Neck':'Spine2'),P('Hips'))),left=flat(sub(P('LeftArm'),P('RightArm')),up);
 let ahead=cross(left,up);// 오른손 좌표: 왼 × 위 = 앞
 const mirrored=id('LeftFoot')>=0&&id('LeftToeBase')>=0&&dot(ahead,add(sub(P('LeftToeBase'),P('LeftFoot')),sub(P('RightToeBase'),P('RightFoot'))))<0;if(mirrored)ahead=scale(ahead,-1);
 const hand3=mirrored?(a,b)=>scale(cross(a,b),-1):cross;// 거울 바인드에서도 손바닥 쪽이 맞게
 const inverseBind=nodes.map(n=>invert(n.bind)),arms=[],legs=[];
 for(const [side,s] of [['Left','L'],['Right','R']]){
  const S=id(side+'Shoulder'),A=id(side+'Arm'),F=id(side+'ForeArm'),H=id(side+'Hand'),m=id(side+'HandMiddle1'),pinky=id(side+'HandPinky1'),index=id(side+'HandIndex1'),thumb=id(side+'HandThumb1');
  const u=unit(sub(pos(B(F)),pos(B(A)))),f=unit(sub(pos(B(H)),pos(B(F))));
  const lead=index>=0?index:m,thumbSide=lead>=0&&pinky>=0?sub(pos(B(lead)),pos(B(pinky))):thumb>=0?sub(pos(B(thumb)),pos(B(H))):ahead,l=flat(thumbSide,f),n=s==='L'?hand3(f,l):hand3(l,f);
  const bent=Math.acos(clamp(dot(u,f)))*D,to=flexTo?.[s]?flat(flexTo[s],u):flat(ahead,u),hinge=s==='L'?cross(to,u):cross(u,to);// 안쪽(몸 쪽) +
  const inner=scale(left,s==='L'?-1:1),axis=dot(hinge,inner)<0&&Math.abs(dot(hinge,inner))>.3?scale(hinge,-1):hinge;
  const fingers=[];for(const name of FINGERS)for(let k=1;k<=3;k++){const me=id(side+'Hand'+name+k),next=id(side+'Hand'+name+(k+1));if(me<0||next<0)continue;const from=k===1?H:id(side+'Hand'+name+(k-1)),p=unit(sub(pos(B(me)),pos(B(from)))),d=unit(sub(pos(B(next)),pos(B(me)))),side1=flat(l,p),toPalm=s==='L'?hand3(p,side1):hand3(side1,p);fingers.push({name:name+k,me,from,p,d,side:side1,palm:toPalm,rest:Math.asin(clamp(dot(d,side1)))*D});}
  arms.push({s,S,A,F,H,u,f,l,n,to,axis,bent,restSide:Math.asin(clamp(dot(f,axis)))*D,front:flat(to,f),restTwist:signed(flat(to,f),l,f),collar:S>=0?unit(sub(pos(B(A)),pos(B(S)))):null,fingers});
  const T=id(side+'UpLeg'),C=id(side+'Leg'),O=id(side+'Foot'),E=id(side+'ToeBase');if(T<0||C<0||O<0)continue;
  const thigh=unit(sub(pos(B(C)),pos(B(T)))),shin=unit(sub(pos(B(O)),pos(B(C)))),toe=E>=0?unit(sub(pos(B(E)),pos(B(O)))):ahead,bend=flat(scale(add(flat(toe,up),ahead),-1),thigh),lateral=cross(thigh,bend);
  legs.push({s,T,C,O,thigh,shin,toe,bend,lateral,rest:Math.asin(clamp(dot(shin,lateral)))*D,shinToe:flat(toe,lateral)});
 }
 const neck=id('Neck'),head=id('Head');
 const joints={};for(const a of arms)Object.assign(joints,{[a.s+'.shoulder']:[a.S>=0?a.S:chest,a.A],[a.s+'.elbow']:[a.A,a.F],[a.s+'.wrist']:[a.F,a.H],...Object.fromEntries(a.fingers.map(f=>[a.s+'.'+f.name,[f.from,f.me]]))});for(const g of legs)Object.assign(joints,{[g.s+'.hip']:[id('Hips'),g.T],[g.s+'.knee']:[g.T,g.C],[g.s+'.ankle']:[g.C,g.O]});if(head>=0&&neck>=0){joints.neck=[chest,neck];joints.head=[neck,head];}
 const meter={arms,legs,mirrored,frame:{up,left,ahead},joints,
  /** 가슴에 대한 각 관절의 회전 */
  pose(world){const base=mul(B(chest),invert(world(chest))),kept=[];return i=>kept[i]??=rot(mul(mul(base,world(i)),inverseBind[i]));},
  measure(world,out={}){
   const R=meter.pose(world);
   for(const a of arms){
    const k=a.s+'.',Ra=R(a.A),Rf=R(a.F),Rh=R(a.H),low=on(Ra,a.u);
    out[k+'armLift']=Math.acos(clamp(-dot(low,up)))*D;if(a.collar)out[k+'clavicle']=(Math.asin(clamp(dot(on(R(a.S),a.collar),up)))-Math.asin(clamp(dot(a.collar,up))))*D;
    const f=back(Ra,on(Rf,a.f)),bend=Math.acos(clamp(dot(f,a.u)))*D;
    out[k+'elbow']=Math.abs(Math.atan2(dot(f,a.to),dot(f,a.u))*D)>170?bend:Math.atan2(dot(f,a.to),dot(f,a.u))*D;out[k+'elbowSide']=beside(Math.asin(clamp(dot(f,a.axis)))*D,a.restSide);
    // 아래팔 뼈와 손의 비틀림: 경첩 하나로만 접었을 때의 아래팔에 대해
    const wristL=on(Rh,a.l),along=on(Rh,a.f),fore=on(Rf,a.f),handSide=carry(along,fore,wristL),boneSide=on(Rf,a.l),fold=signed(flat(a.f,a.axis),flat(f,a.axis),a.axis),folded=on(Ra,carry(about(a.f,a.axis,fold),f,about(a.front,a.axis,fold))),bindFold=a.restTwist;
    const pronate=a.s==='L'?1:-1,turn=(p,q)=>wrap(signed(p,q,fore))*pronate;
    out[k+'twistAtWrist']=turn(boneSide,handSide);out[k+'twistAtElbow']=wrap(turn(folded,boneSide)-bindFold*pronate);
    // 실제 굽힘면: 팔이 굽어 있으면 위팔 축이 아니라 두 뼈가 만드는 면이 경첩이다
    // (타고난 운반각은 빼고 본다. 8도 아래로 굽었으면 면이 없으니 위팔의 경첩을 쓴다)
    const own=Math.sin(a.restSide/D),lean=dot(f,a.axis),g=sub(f,scale(a.axis,Math.max(Math.min(0,own),Math.min(Math.max(0,own),lean)))),out1=len(sub(g,scale(a.u,dot(g,a.u)))),w=Math.max(0,Math.min(1,(Math.asin(Math.min(1,out1))*D-8)/15)),shift=w>0?signed(a.to,flat(g,a.u),a.u)*w:0;
    out[k+'foreTwist']=wrap(turn(folded,handSide)-(dot(g,a.to)<0&&Math.abs(shift)>90?0:shift)*pronate);
    const v=back(Rh,fore);out[k+'wristFlex']=Math.atan2(dot(v,a.n),dot(v,a.f))*D;out[k+'wristSide']=Math.asin(clamp(dot(v,a.l)))*D;
    let worst=0,wv=0,ws=0,name='',sname='';for(const g of a.fingers){const d=back(R(g.from),on(R(g.me),g.d)),bendK=Math.atan2(dot(d,g.palm),dot(d,g.p))*D,sideK=Math.asin(clamp(dot(d,g.side)))*D-g.rest,o=Math.max(0,-bendK+.0,bendK-100);if(o>=worst){worst=o;wv=bendK;name=g.name;}if(Math.abs(sideK)>Math.abs(ws)){ws=sideK;sname=g.name;}}
    if(a.fingers.length){out[k+'finger']=wv;out[k+'fingerSide']=ws;out[k+'fingerName']=name;out[k+'fingerSideName']=sname;}
   }
   for(const g of legs){const k=g.s+'.',Rt=R(g.T),Rs=R(g.C),d=back(Rt,on(Rs,g.shin));out[k+'knee']=Math.atan2(dot(d,g.bend),dot(d,g.thigh))*D;out[k+'kneeSide']=beside(Math.asin(clamp(dot(d,g.lateral)))*D,g.rest);const t=back(Rs,on(R(g.O),g.toe));out[k+'ankle']=wrap(signed(g.shinToe,flat(t,g.lateral),g.lateral))*(dot(cross(g.lateral,g.shinToe),g.shin)<0?1:-1);}
   if(head>=0){const v=on(R(head),ahead);out.headPitch=Math.asin(clamp(dot(v,up)))*D;out.headYaw=Math.atan2(dot(v,left),dot(v,ahead))*D;}
   return out;
  },
  turns(world){const R=meter.pose(world),o={};for(const k in joints)o[k]=between(R(joints[k][0]),R(joints[k][1]));return o;},
 };
 return meter;
}
/** 한 프레임(1/30초) 사이에 관절마다 돈 각(도). 25 넘으면 플립으로 적는다. */
export function flips(a,b,out={}){for(const k in a)out[k]=angleOf(between(a[k],b[k]));return out;}
export const FLIP=25;
/** 팔꿈치가 실제로 굽는 쪽을 여러 자세에서 배운다: worldsList는 자세마다 world16 함수. 35도 넘게 굽은 자세의 굽힘 방향 평균(위팔 틀)과 흩어짐(도). */
export function learnHinge(nodes,worldsList){const m=createMeter(nodes),sum={L:[0,0,0],R:[0,0,0]},count={L:0,R:0};for(const w of worldsList){const R=m.pose(w);for(const a of m.arms){const f=back(R(a.A),on(R(a.F),a.f));if(dot(f,a.u)>Math.cos(35/D)||dot(f,a.u)<-.9)continue;sum[a.s]=add(sum[a.s],flat(f,a.u));count[a.s]++;}}
 return {L:count.L>20?unit(sum.L):null,R:count.R>20?unit(sum.R):null,count,tight:{L:len(sum.L)/(count.L||1),R:len(sum.R)/(count.R||1)}};}
