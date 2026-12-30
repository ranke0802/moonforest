// The village defends itself (0.4, user 2026-12-24: "전투가 발생했는데 요아힘과 주인공만싸움 … 다른 마을 보초병이 벨을 울리고 …
// 제프리, 촌장이나 여관 주인 할리안 같은 인물들이 전투에 참여"). Who takes up what when the bell rings, where they stand, what
// they call out, and what they say while a wound heals. Numbers and words only; militia/militia.js plays it.
//
// Chapter 1 is told after chapter 2: Halian is gone by then. The foster father cannot walk and never fights.

import {VILLAGE_GATE,restPlaces as cots} from '../village-works.js';

// weapon: militia/militia-arms.js WEAPONS. hp: beside a blow of 68 (a goblin's, before the raid's own scale). power: of the
// share they do together. post: where he holds the line, [to the right of the gate, ahead of it] in metres from GATE.
// hip: where it hangs when he has not drawn it, beside its sheath: the grip from the joint of the hips [up, ahead, to the left] in metres, how far its point hangs back and out (degrees).
// helmet: no linen round the head. always: carries it in daily life too. rear: stays behind the line and meets only what comes through.
export const FIGHTERS=Object.freeze({
 'guard-1':Object.freeze({weapon:'spear',hp:560,power:1.1,helmet:true,post:[2.7,2.0],cuts:['thrust','thrust','zwerchhau'],guard:.55}),
 'guard-2':Object.freeze({weapon:'soldier-sword',hp:560,power:1.1,helmet:true,post:[-2.9,1.9],cuts:['oberhau-right','oberhau-left','unterhau','thrust'],guard:.55}),
 youth:Object.freeze({weapon:'longsword',hp:420,power:1,post:[-1.7,3.3],cuts:['oberhau-right','oberhau-left','thrust'],guard:.45,always:true}),
 chief:Object.freeze({weapon:'chief-spear',hp:400,power:.8,post:[2.3,.1],cuts:['thrust'],guard:.45}),
 innkeeper:Object.freeze({weapon:'fork',hp:380,power:.75,post:[-2.3,.0],cuts:['thrust','unterhau'],guard:.4}),
 smith:Object.freeze({weapon:'hammer',hp:640,power:1.25,post:[1.7,3.5],cuts:['scheitelhau','oberhau-right'],guard:.4}),
 // He has worn it since he was a boy (chapter 1 clue-sword; act1.js: "손잡이에 붉은 끈을 감은 검. 그는 그 끈을 자꾸 만졌다."), at his left hip in its sheath, wherever he is.
 halian:Object.freeze({weapon:'halian-sword',sheath:'halian-sheath',hip:Object.freeze({grip:Object.freeze([.04,.12,.245]),back:30,out:3}),hp:460,power:.7,post:[.2,-3.6],cuts:['oberhau-right','thrust'],guard:.5,rear:true,always:true}),
});
// Before the doors of the north gate (village-works.js); out: along +z.
export const GATE=Object.freeze({x:VILLAGE_GATE.x,z:VILLAGE_GATE.z+2.5});
// Where the weapons of the others stand in daily life: a rack against the wall behind the west tower (yaw: the way it faces).
export const RACK=Object.freeze({x:-5.6,z:51.6,yaw:Math.PI/2,slots:Object.freeze(['spear','soldier-sword','chief-spear','fork','hammer'])});
// The rope of the watch bell (scenery-items.js watch-bell), let down from the bell tower to where a hand reaches it.
export const BELL=Object.freeze({node:'v03-scenery-watch-bell',x:9.3,z:48.35,top:[8.75,7.0,49.39],stand:Object.freeze({x:9.45,z:47.8}),strokes:4,every:1.25});
// Who comes to which fight. share: what the villagers do together beside what everyone the player brings does (measured while
// the fight goes on). ring: who runs to the bell. spare: they wear a foe down and leave the last blow: the two of the story count
// theirs themselves ("넷. 성녀님은요?" "셋이요").
// after: that many have to fall first: until then the two stand alone, with whoever owes her (below). Then the bell rings.
//  E22: nobody. He holds the gate alone when she comes: that is what the act is about (two guards beside him and in the picture of
//  their first words, seen 2026-12-24); the watch is out at the west fence, as he says for Halian afterwards. E24: the guards are in bed, Jeffrey
//  sees the lights. E28 is not in the village, and from E30 on nobody comes: that is the story.
export const CALLS=Object.freeze({
 W01:Object.freeze({who:['guard-1','guard-2','youth','chief','innkeeper','smith'],ring:'guard-1',share:.40}),
 'E24/hold':Object.freeze({who:['youth','guard-1','guard-2'],ring:'youth',share:.26,spare:true}),
 'E26/raid':Object.freeze({who:['guard-1','guard-2','youth','chief','innkeeper','smith','halian'],ring:'guard-1',share:.30,after:4}),
});
// Whom her light has healed (chapter 2) is there from the beginning of the next fight, hurt or not: health beside his own (user 2026-12-26). Once.
export const OWING=Object.freeze({health:1.25});
// Days (in the game's own count; told: in a chapter whose days are its quests) a bad wound keeps somebody out of the fights; her light after a fight takes one of them away.
export const HEALING=Object.freeze({days:1,told:2,light:1,reach:3.6,fightReach:7,fightShare:.34});
// Where the wounded live until they are well: fighter id -> {x, z, yaw, pose:'stand'|'sit'} on the village map: on the foot of a cot,
// in the open ward and in the clinic. Not named: at his own place.
const onCot=i=>{const cot=cots[i];return Object.freeze({x:cot.x+Math.sin(cot.yaw)*.78,z:cot.z+Math.cos(cot.yaw)*.78,yaw:cot.yaw,pose:'sit'});};
export const restPlaces={'guard-1':onCot(2),'guard-2':onCot(3),youth:onCot(4),innkeeper:onCot(5),chief:onCot(0),smith:onCot(1)};

// ---- the two guards as people of the village (story.js cast) ----
const guard=(id,x,z,yaw,more)=>Object.freeze({id,name:'보초병',visual:'guard',map:'village',x,z,yaw,...more});
export const GUARDS_1=Object.freeze([
 guard('guard-1',4.1,50.6,.05,{roam:1.3,idle:'guard-idle-1'}),
 guard('guard-2',-6.6,46.4,.5,{roam:2.4,idle:'guard-idle-2'}),
]);
// Chapter 2: at night he keeps the palisade alone, so they are in bed; the first evening they are out at the west fence.
// Her first morning they lie in the ward, hurt at that fence (chapter2.js E22/rounds, and what is said there after it).
const MORNING=['E22/rounds','E22/thanks'];
const EVENING=['E22/alarm','E22/gate','E22/wound','E22/tend','E22/meet','E22/cover'],NIGHT=['E22/bell','E24/night','E24/swap','E24/after','E24/count','E27/soup','E27/moon','E27/ring','E27/wish','E29/promise','E30/water','E30/bell'];
export const guards2=away=>{
 const absent=[...new Set([...away,...EVENING,...NIGHT,...MORNING,'E24/hold'])],beds=[restPlaces['guard-1'],restPlaces['guard-2']];
 return [
  guard('guard-1',4.1,50.6,.05,{roam:1.3,idle:'c2-idle-guard-1',absent}),guard('guard-2',-6.6,46.4,.5,{roam:2.4,idle:'c2-idle-guard-2',absent}),
  guard('guard-1',-13.4,43.2,.9,{roam:false,idle:'c2-idle-guard-1',during:EVENING}),guard('guard-2',-15,42.2,.9,{roam:false,idle:'c2-idle-guard-2',during:EVENING}),
  guard('guard-1',beds[0].x,beds[0].z,beds[0].yaw,{roam:false,idle:'c2-idle-guard-1',during:MORNING}),guard('guard-2',beds[1].x,beds[1].z,beds[1].yaw,{roam:false,idle:'c2-idle-guard-2',during:MORNING}),
  guard('guard-1',-3.6,17.4,.2,{roam:false,idle:'c2-idle-guard-1',during:['E24/hold']}),guard('guard-2',-4.8,16.4,.2,{roam:false,idle:'c2-idle-guard-2',during:['E24/hold']}),
 ];
};

// ---- words: [Korean, English, Japanese, Chinese, Vietnamese] ----
const LANG={ko:0,en:1,ja:2,zh:3,vi:4};
export const wordsOf=(rows,lang)=>rows.map(row=>row[LANG[lang]??1]);
export const IDLE_LINES=Object.freeze({
 'guard-idle-1':[['성문은 저희가 밤낮으로 봅니다. 걱정 마십시오.','We watch the gate day and night. Don’t worry.','門は俺たちが昼も夜も見ています。ご安心を。','城门我们白天黑夜都看着。放心吧。','Cổng để chúng tôi canh cả ngày lẫn đêm. Cứ yên tâm.']],
 'guard-idle-2':[['종소리가 나면 창부터 잡으세요. 저희는 그렇게 배웠습니다.','When the bell rings, reach for a spear first. That is how we were taught.','鐘が鳴ったら、まず槍を取れ。俺たちはそう教わりました。','钟一响，先抓长枪。我们就是这么学的。','Nghe chuông là chộp lấy giáo trước đã. Chúng tôi được dạy vậy.']],
 'c2-idle-guard-1':[['성녀님, 이쪽은 바람이 셉니다. 안쪽 길로 다니세요.','It’s windy on this side, Saint. Take the inner path.','聖女様、こちらは風が強いです。内側の道をどうぞ。','圣女大人，这边风大。请走里面的路。','Thánh nữ, phía này gió mạnh. Người đi đường trong nhé.']],
 'c2-idle-guard-2':[['종이 울리면 저희가 먼저 뜁니다. 그러라고 있는 사람들이니까요.','When the bell rings, we run first. That’s what we’re here for.','鐘が鳴れば、俺たちが真っ先に走ります。そのためにいるんですから。','钟一响，我们先跑过去。我们就是干这个的。','Chuông vang là chúng tôi chạy trước. Chúng tôi ở đây vì việc đó mà.']],
});
// Called out in the fight; one voice at a time.
export const SHOUTS=Object.freeze({
 bell:[['고블린이다!! 종을 울려라!!','Goblins!! Ring the bell!!','ゴブリンだ！！鐘を鳴らせ！！','哥布林来了！！敲钟！！','Yêu tinh!! Đánh chuông mau!!'],['목책으로!! 다들 목책으로!!','To the palisade!! Everyone!!','柵へ！！みんな柵へ！！','去木栅！！都去木栅！！','Ra hàng rào!! Mọi người ra hàng rào!!']],
 chief:[['한 걸음도 물러서지 말게!!','Not one step back!!','一歩も下がるな！！','一步也别退！！','Không lùi một bước!!']],
 innkeeper:[['우리 집 문 앞까지는 못 와!!','You’re not getting to my door!!','うちの店先までは来させないよ！！','别想到我家门口！！','Đừng hòng tới cửa quán ta!!']],
 smith:[['이놈들, 달군 쇠 맛을 봐라!!','Have a taste of hot iron!!','鉄の味を教えてやる！！','尝尝铁的滋味！！','Nếm mùi sắt đi!!']],
 youth:[['저도 싸울 수 있어요!','I can fight, too!','ぼくだって戦えます！','我也能打！','Em cũng đánh được!']],
 halian:[['…안쪽은 내가 지킨다.','…I’ll hold the inside.','…内側は俺が守る。','……里面我来守。','…Bên trong để ta giữ.']],
 'guard-1':[['옆을 비우지 마!!','Close the gap!!','脇を空けるな！！','别空出侧面！！','Đừng để hở sườn!!']],
 'guard-2':[['여기는 막았습니다!','This side holds!','こっちは抑えました！','这边守住了！','Bên này giữ được rồi!']],
 // Said by whoever owes her, instead of his own first word.
 owed:[['성녀님 덕분에 나았습니다! 제가 앞에 설게요!','The Saint healed me! I’ll take the front!','聖女様のおかげで治りました！俺が前に立ちます！','多亏圣女大人，我的伤好了！我来站前面！','Nhờ Thánh nữ mà tôi khỏi rồi! Để tôi đứng phía trước!'],['이제 멀쩡합니다! 같이 막겠습니다!','I’m well again! I’ll hold them off with you!','もう大丈夫です！一緒に防ぎます！','我已经没事了！我来一起守！','Tôi khỏe lại rồi! Tôi sẽ cùng chặn chúng!']],
 down:[['윽… 난 됐어, 앞을 봐!','Ugh… I’m fine. Eyes front!','くっ…俺はいい、前を見ろ！','呃……别管我，看前面！','Ự… Kệ tôi, nhìn phía trước!'],['다리가… 말을 안 듣네.','My leg… it won’t listen.','足が…言うことを聞かない。','腿……不听使唤了。','Chân… không nghe lời nữa.']],
 healed:[['고맙습니다. 한결 낫네요.','Thank you. That’s much better.','ありがとうございます。だいぶ楽になりました。','谢谢。好多了。','Cảm ơn. Đỡ nhiều rồi.']],
});
// What a wounded one says when spoken to and nothing of the story waits. any: whoever has none of their own.
export const WOUNDED=Object.freeze({
 any:[['괜찮습니다. 이삼일이면 낫는답니다.','I’m all right. Two or three days, they say.','大丈夫です。二、三日で治るそうです。','没事。说是两三天就好。','Không sao. Nghe bảo hai ba ngày là lành.'],['옆구리가 아직 좀 당겨요. 며칠 쉬면 된대요.','My side still pulls a little. A few days’ rest, they say.','脇腹がまだ少し痛みます。何日か休めばいいそうです。','肋下还有点扯着疼。说是歇几天就好。','Sườn vẫn còn hơi căng. Nghe bảo nghỉ vài ngày là được.']],
 youth:[['스치기만 했어요. …진짜예요. 누우면 좀 아프고요.','Just a scratch. …Really. It only hurts when I lie down.','かすっただけです。…本当ですよ。寝ると少し痛いですけど。','只是擦伤。……真的。躺下才有点疼。','Chỉ sượt qua thôi. …Thật mà. Nằm xuống mới hơi đau.'],['내일은 저도 다시 설 수 있어요. 아마도요.','I’ll be back on my feet tomorrow. Probably.','明日にはまた立てます。たぶん。','明天我又能站岗了。大概吧。','Mai em lại đứng gác được. Chắc thế.']],
 chief:[['늙은 몸이라 좀 더디 낫는군. 사람들에게는 말하지 말게.','Old bodies mend slowly. Don’t tell the others.','老いた体は治りが遅い。皆には言わんでくれ。','老骨头好得慢。别告诉大伙。','Thân già lành chậm. Đừng nói với mọi người.'],['다들 무사하니 됐네. 나는 괜찮아.','Everyone is safe. That’s enough. I’m fine.','皆が無事ならそれでいい。私は大丈夫だ。','大家都平安就好。我没事。','Mọi người bình an là được. Ta không sao.']],
 innkeeper:[['국자는 왼손으로도 들 수 있어요. 가게는 열어야죠.','I can hold a ladle in my left hand. The inn stays open.','おたまは左手でも持てます。店は開けないと。','汤勺左手也拿得动。店总得开。','Tay trái vẫn cầm được muôi. Quán vẫn phải mở.'],['조금만 쉬면 돼요. 걱정 말고 가세요.','I just need a little rest. Don’t worry about me.','少し休めば大丈夫。心配しないで行って。','歇一会儿就好。别担心，去忙吧。','Nghỉ một chút là được. Đừng lo, đi đi.']],
 smith:[['망치질은 못 해도 불은 볼 수 있지.','I can’t swing a hammer, but I can mind the fire.','槌は振れんが、火の番ならできる。','锤子抡不动，看火还行。','Không quai búa được thì vẫn trông lửa được.'],['어깨가 좀 결린다. 며칠이면 낫겠지.','My shoulder’s stiff. A few days and it’ll be right.','肩が少しこわばる。何日かすれば治るだろう。','肩膀有点僵。过几天就好了。','Vai hơi cứng. Vài hôm là khỏi thôi.']],
 halian:[['…별것 아니야. 보지 마.','…It’s nothing. Don’t look.','…大したことじゃない。見るな。','……没什么。别看。','…Không có gì. Đừng nhìn.']],
});
