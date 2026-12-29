// Chapter 2, the palisade in summer (0.4, user 2026-12-26): between the fever and the hobgoblin (E26/plan, before she speaks to the chief) the
// two may stand there up to three nights. Not asked for, and nothing of the story waits for it. party/summer-watch.js plays it.
// Rows and cues as in act1.js: [who, picture, ko, en, ja, zh, vi].
// And how many each of them brought down, said with what they really did (party/party-kills.js): "넷. 성녀님은요?" "셋이요."

const GOBLIN='goblin-warrior',ARCHER='goblin-archer';
export const SUMMER=Object.freeze({
 quest:'E26',step:'plan',map:'village',nights:3,hour:21,
 // spot: inside the gate, where the evening is asked for by day. stand: before the gate, where they wait for what the torches bring.
 // start, mate: where the two are as it gets dark; morning, mateMorning: and the next day.
 spot:Object.freeze({x:.2,z:52.9,radius:2.1}),stand:Object.freeze({x:-.3,z:58.2,radius:1.7}),
 start:Object.freeze({x:.3,z:58.1,yaw:0}),mate:Object.freeze({x:-1.1,z:58.3,yaw:0}),morning:Object.freeze({x:.35,z:44,yaw:Math.PI}),mateMorning:Object.freeze({x:-1.0,z:44.8,yaw:Math.PI}),
 torches:Object.freeze([{x:-3.6,z:62.8},{x:.9,z:65.4},{x:4.3,z:62.6}].map(Object.freeze)),reach:1.7,
 // How many come for one torch, for two, for three.
 waves:Object.freeze([[GOBLIN,GOBLIN,GOBLIN],[GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN],[GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,ARCHER,GOBLIN]].map(Object.freeze)),
 at:Object.freeze({x:0,z:57,radius:15}),from:Object.freeze({x:0,z:68}),hp:.5,damage:.5,maxAlive:4,
});
export const SUMMER_WORDS=Object.freeze({
 offer:["선택 · 해가 지면 목책에 서기","Optional · Stand at the palisade after dark","任意 · 日が暮れたら柵に立つ","可选 · 天黑后去木栅站岗","Tùy chọn · Trời tối thì ra đứng ở hàng rào"],
 dusk:["해가 지면","After dark","日が暮れたら","天黑之后","Khi trời tối"],
 watch:["목책에 서기","Stand at the palisade","柵に立つ","在木栅站岗","Đứng ở hàng rào"],
 torch:["횃불","Torch","松明","火把","Ngọn đuốc"],light:["켜기","Light it","灯す","点燃","Thắp"],
 gate:["문 앞","Before the gate","門の前","门前","Trước cổng"],here:["여기 서기","Stand here","ここに立つ","站在这里","Đứng ở đây"],
 // That the number is theirs to choose is said here, and nowhere else.
 toLight:["문 밖의 횃불 켜기 · 켠 만큼 옵니다","Light the torches outside · More light, more goblins","門の外の松明を灯す・灯した分だけ来ます","点燃门外的火把 · 点得越多来得越多","Thắp đuốc ngoài cổng · Thắp nhiều, đến nhiều"],
 toStand:["횃불을 더 켜거나 문 앞에 서기 ({n}/3)","Light more, or stand before the gate ({n}/3)","もっと灯すか、門の前に立つ ({n}/3)","再点几支，或站到门前 ({n}/3)","Thắp thêm hoặc đứng trước cổng ({n}/3)"],
 allLit:["문 앞에 서기","Stand before the gate","門の前に立つ","站到门前","Đứng trước cổng"],
 fight:["몰려온 고블린 막기 ({n}/{all})","Hold off the goblins ({n}/{all})","押し寄せるゴブリンを防ぐ ({n}/{all})","挡住涌来的哥布林 ({n}/{all})","Chặn lũ yêu tinh ({n}/{all})"],
});
// No jokes and no play on words here (user 2026-12-26). The second and the third night begin without a word, and the second ends without one:
// she ties the ribbon (TYING, summer-watch.js).
export const SUMMER_LINES=Object.freeze({
 'c2-summer-1':[
  {set:"gateNight",cam:"two",e:{look:"j"},j:{look:"out"}},
  ["요아힘",0,"횃불을 켜면 그걸 보고 옵니다. 놔두면 한꺼번에 몰려오고요.","If we light the torches, the goblins see them and come. If we don’t, they all come at once.","松明を灯せば、それを見て来ます。放っておけば、一度に押し寄せてきます。","点上火把，它们看见就会过来。要是不管，就会一下子全涌来。","Thắp đuốc lên là chúng thấy mà đến. Cứ để yên thì chúng kéo đến cùng một lúc."],
  {cam:"e",j:{look:"e"}},
  ["엘레나",1,"조금씩 불러서 막는 거네요.","So we draw them a few at a time.","少しずつ呼んで防ぐんですね。","就是一点一点引过来挡住，对吧。","Vậy là mình gọi chúng đến từng ít một để chặn."],
 ],
 // One of them has fallen: nobody dies of it, and the night is not counted.
 'c2-summer-lost':[
  {set:"gateNight",cam:"j",j:{look:"e"},e:{look:"j",face:"worried"}},
  ["요아힘",0,"오늘은 여기까지 하죠. 다들 무사합니다.","Let’s leave it there for tonight. Everyone is safe.","今日はここまでにしましょう。皆、無事です。","今晚就到这里吧。大家都平安。","Hôm nay đến đây thôi. Mọi người đều bình an."],
 ],
});
const ENDS=Object.freeze({1:[
  {cam:"j",j:{face:"neutral",look:"down"}},
  ["요아힘",0,"끈이 풀렸습니다.","The ribbon has come loose.","紐がほどけました。","带子松了。","Dải lụa tuột rồi."],
  {cam:"ej",e:{face:"smile",look:"j"},j:{look:"e"}},
  ["엘레나",1,"이리 와요. 다시 묶어 줄게요.","Come here. I’ll tie it again.","こっちに来てください。結び直しますから。","过来。我给你重新系上。","Lại đây. Tôi buộc lại cho."],
 ],2:[],3:[
  {cam:"j",j:{face:"neutral",look:"e"}},
  ["요아힘",0,"오늘도 다 무사합니다.","Everyone is safe tonight, too.","今日も、皆無事です。","今晚大家也都平安。","Hôm nay mọi người vẫn bình an."],
  {cam:"two",e:{face:"smile",look:"j"}},
  ["엘레나",1,"네. 이제 들어가요.","Yes. Let’s go in now.","はい。もう中に入りましょう。","嗯。我们回去吧。","Vâng. Giờ vào thôi."],
 ]});
// The end of the second night: the picture alone, for so many seconds.
export const TYING=Object.freeze({night:2,cue:Object.freeze({set:'gateTie',cam:'hands'}),seconds:3.2});

// ----- how many -----
// By language, 1 to 8. Korean and Japanese count things with words of their own; the particles after them are in the lines below.
const COUNT=Object.freeze({
 ko:['하나','둘','셋','넷','다섯','여섯','일곱','여덟'],en:['One','Two','Three','Four','Five','Six','Seven','Eight'],ja:['一匹','二匹','三匹','四匹','五匹','六匹','七匹','八匹'],
 zh:['一个','两个','三个','四个','五个','六个','七个','八个'],vi:['Một','Hai','Ba','Bốn','Năm','Sáu','Bảy','Tám']});
const LANGS=Object.freeze(['ko','en','ja','zh','vi']),of=(n,i)=>COUNT[LANGS[i]][n-1]??String(n);
// "하나요", "둘이요"; "하나면", "둘이면": a word that ends in an open syllable takes no 이.
const open=word=>{const code=word.charCodeAt(word.length-1)-0xAC00;return code>=0&&code<11172&&code%28===0;};
export const koIyo=word=>word+(open(word)?'요':'이요'),koImyeon=word=>word+(open(word)?'면':'이면');
const say=(n,i)=>i===0?koIyo(of(n,0)):i===2?of(n,i)+'です':of(n,i),each=fn=>LANGS.map((_,i)=>fn(i));
const NONE=["하나도 못 맞혔어요.","I didn’t hit a single one.","一匹も当たりませんでした。","一个都没打中。","Tôi chẳng bắn trúng con nào."],SHUT=[" 눈을 감고 쐈거든요."," I had my eyes shut.","目をつぶって撃ったので。","因为我是闭着眼打的。"," Vì tôi nhắm mắt bắn mà."];
const ASK=Object.freeze({
 saint:["성녀님은요?","And you, Saint?","聖女様は？","圣女大人呢？","Còn Thánh nữ?"],
 elena:["엘레나는요?","And you, Elena?","エレナは？","艾莲娜呢？","Còn Elena?"],
});
const ZERO=["저는 하나도요.","Not a single one.","俺は一匹も。","我一个也没有。","Tôi thì chẳng được con nào."];
const asks=(j,whom)=>each(i=>(j>0?of(j,i)+(i===2||i===3?'。':'.'):ZERO[i])+(i===2||i===3?'':' ')+ASK[whom][i]);
// c2-count (E24): its own lines, only the numbers in them changed. counts: {joachim, elena}, or null: nobody counted (as it was written: four
// and three). None of hers: then he has nothing to say to it either, and his line goes.
export function countLines(rows,counts){
 const j=counts?.joachim??4,e=counts?.elena??3;if(!(j+e>0))return rows;
 const hers=e===0?each(i=>NONE[i]+SHUT[i]):e===1?each(i=>say(1,i)+(i===2||i===3?'。':'.')+SHUT[i]):each(i=>say(e,i)+[". …반은 눈 감고 쐈어요.",". …Half of those with my eyes shut.","。…半分は目をつぶって撃ちました。","。……有一半是闭着眼打的。",". …Một nửa là nhắm mắt bắn đấy."][i]);
 const his=e===0?null:each(i=>[`눈 감고 ${koImyeon(of(e,0))} 대단한 겁니다.`,`${of(e,1)} with your eyes shut is remarkable.`,`目をつぶって${of(e,2)}なら、大したものです。`,`闭着眼还能打中${of(e,3)}，了不起。`,`Nhắm mắt mà được ${of(e,4).toLowerCase()} thì giỏi lắm.`][i]);
 const said=[asks(j,'saint'),hers,his];let k=0;return rows.flatMap(row=>{if(!Array.isArray(row)||k>2)return [row];const text=said[k++];return text?[[row[0],row[1],...text]]:[];});
}
// After a night at the palisade: how many, and what is said then. all: how many came, for a raid nobody counted.
export function summerCount(night,counts,all=7){
 const counted=counts&&counts.joachim+counts.elena>0,j=counted?counts.joachim:Math.ceil(all/2),e=counted?counts.elena:Math.floor(all/2);
 return [{set:'gateNight',cam:'two',j:{look:'e'},e:{look:'j'}},['요아힘',0,...asks(j,'elena')],{cam:'e'},['엘레나',1,...(e?each(i=>say(e,i)+(i===2||i===3?'。':'.')):NONE)],...(ENDS[night]??[])];
}
