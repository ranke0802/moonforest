// The end of a chapter (0.4, user 2026-12-22: "이거 했는데도 그 다음 어떻게 진행되는지 모르겠음"). The story's last step used to
// leave one line in the quest panel and nothing to press. Now a card says the chapter is over and what comes next, with
// the next chapter one press away; whoever wants to stay keeps a button in the quest panel until they go.
//
// Pure DOM over injected callbacks. One <dialog>, made when first needed and removed when it closes.
import {CHAPTERS} from './chapter-progress.js';
import {language} from './i18n.js';

const WORDS={
 ko:{ended:n=>n+'장 끝',start:n=>n+'장 시작하기',stay:'조금 더 둘러보기',title:'타이틀로',back:n=>n+'장으로 돌아가기',go:n=>n+'장 시작',more:'무엇을 할까',
  next:{2:['2장 · 엘레나의 봄','지난해 봄, 몬트하임. 이번에는 견습 성녀 엘레나가 되어 요아힘을 만납니다. 두 사람을 번갈아 조작할 수 있습니다.']},
  last:['여기까지가 지금 준비된 이야기입니다','3장은 만들고 있습니다. 그동안 두 사람의 그 봄으로 돌아가, 엘레나와 요아힘으로 마을과 숲을 자유롭게 다닐 수 있습니다.'],
  note:'레벨과 장비, 돈은 장마다 따로 남습니다. 언제든 돌아와 이어할 수 있습니다.',walk:'두 사람과 더 걷기',
  soon:{2:['다음 이야기','2장 엘레나의 봄','마녀가 되기 전, 그해 봄','마을로 돌아가 1장을 마무리하면 열립니다']}},
 en:{ended:n=>'End of Chapter '+n,start:n=>'Start Chapter '+n,stay:'Look around a little longer',title:'Title screen',back:n=>'Return to Chapter '+n,go:n=>'Start Chapter '+n,more:'What next?',
  next:{2:['Chapter 2 · Elena’s Spring','Mondheim, last spring. This time you are Elena, an apprentice saint, and you meet Joachim. You can play either of them at any time.']},
  last:['This is as far as the story goes for now','Chapter 3 is being made. Until then the village and the forest of that spring stay open to Elena and Joachim.'],
  note:'Each chapter keeps its own level, gear and gold. You can come back to it at any time.',walk:'Keep walking with them',
  soon:{2:['The next story','Chapter 2: Elena’s Spring','That spring, before she was a witch','Return to the village and finish Chapter 1 to open it']}},
 ja:{ended:n=>n+'章 終わり',start:n=>n+'章を始める',stay:'もう少し見て回る',title:'タイトルへ',back:n=>n+'章へ戻る',go:n=>n+'章を始める',more:'次にすること',
  next:{2:['2章 · エレナの春','去年の春、モントハイム。今度は見習い聖女エレナとなり、ヨアヒムと出会います。二人を切り替えて操作できます。']},
  last:['ここまでが今読める物語です','3章は制作中です。それまであの春の村と森を、エレナとヨアヒムで自由に歩けます。'],
  note:'レベルと装備、お金は章ごとに別々に残ります。いつでも戻って続けられます。',walk:'二人ともう少し歩く',
  soon:{2:['次の物語','2章 エレナの春','魔女になる前、あの年の春','村へ戻り、1章を終えると開きます']}},
 zh:{ended:n=>'第'+n+'章 完',start:n=>'开始第'+n+'章',stay:'再逛一会儿',title:'回到标题',back:n=>'回到第'+n+'章',go:n=>'开始第'+n+'章',more:'接下来',
  next:{2:['第2章 · 艾莲娜的春天','去年春天，蒙特海姆。这一次你是见习圣女艾莲娜，与约阿希姆相遇。可以随时切换操作两人。']},
  last:['目前的故事到此为止','第3章正在制作。在那之前，可以用艾莲娜和约阿希姆在春天的村庄与森林里自由行走。'],
  note:'等级、装备和金钱按章节分别保留，随时可以回来继续。',walk:'和两人再走走',
  soon:{2:['下一段故事','第2章 艾莲娜的春天','成为魔女之前，那年春天','回到村庄，完成第1章后开启']}},
 vi:{ended:n=>'Hết chương '+n,start:n=>'Bắt đầu chương '+n,stay:'Dạo quanh thêm chút nữa',title:'Về màn hình chính',back:n=>'Quay lại chương '+n,go:n=>'Bắt đầu chương '+n,more:'Tiếp theo',
  next:{2:['Chương 2 · Mùa xuân của Elena','Mondheim, mùa xuân năm ngoái. Lần này bạn là Elena, vị thánh nữ tập sự, và gặp Joachim. Có thể đổi qua lại giữa hai người.']},
  last:['Câu chuyện hiện có đến đây là hết','Chương 3 đang được làm. Cho đến lúc đó, làng và khu rừng mùa xuân ấy vẫn mở cho Elena và Joachim.'],
  note:'Cấp độ, trang bị và tiền được giữ riêng cho từng chương. Bạn có thể quay lại bất cứ lúc nào.',walk:'Đi dạo cùng hai người',
  soon:{2:['Câu chuyện tiếp theo','Chương 2: Mùa xuân của Elena','Mùa xuân ấy, trước khi nàng thành phù thủy','Về làng và hoàn tất chương 1 để mở']}},
};
// note: every chapter has a bag, growth and gold of its own (save-slots.js CHAPTER_OWN, data/chapter-kits.js).
const words=()=>WORDS[language()]??WORDS.en;
export const CHAPTER_END_DELAY=2.4;
// The next chapter that can be played after `id`, or null.
export function chapterAfter(id){const row=CHAPTERS.find(chapter=>chapter.id===id+1);return row?.entry?row.id:null;}
// After the chapter's boss (0.4, user 2026-12-22): which story waits, and that this one is to be finished first. null: none waits.
export function chapterSoonWords(id){const next=chapterAfter(id),row=next?words().soon?.[next]:null;return row?{next,kicker:row[0],title:row[1],name:row[2],hint:row[3]}:null;}
export function chapterEndWords(id){const w=words(),next=chapterAfter(id);return {next,label:next?w.go(next):w.more};}

// go(id): on to that chapter; toTitle(): the title. open(id) shows the card for the finished chapter.
// walk(id): staying after the last chapter (back to where the two of them can walk about).
export function createChapterEnd({doc,host=()=>doc.body,go,toTitle,walk=()=>{}}){
 let card=null;
 const close=()=>{if(!card)return;const old=card;card=null;try{old.close();}catch{/* not open */}old.remove();};
 function open(id){
  if(card)return true;
  const w=words(),next=chapterAfter(id),[title,text]=next?w.next[next]??[w.start(next),'']:w.last;
  const make=(tag,cls,value)=>{const node=doc.createElement(tag);node.className=cls;if(value!==undefined)node.textContent=value;return node;};
  const button=(value,act,primary)=>{const node=make('button',primary?'v03-panel-accept':'v03-panel-back',value);node.type='button';node.addEventListener('click',()=>{close();act?.();});return node;};
  card=make('dialog','v03-chapter-end');card.dataset.ui='';
  const box=make('div','v03-panel-box v03-chapter-end-box'),row=make('div','v03-chapter-end-actions');
  box.append(make('small','v03-chapter-end-kicker',w.ended(id)),make('h2','v03-chapter-end-title',title),make('p','v03-chapter-end-text',text),make('p','v03-chapter-end-note',w.note));
  if(next)row.append(button(w.start(next),()=>go(next),true),button(w.stay));
  else row.append(button(id===2?w.walk:w.stay,()=>walk(id),true),button(w.back(1),()=>go(1)),button(w.title,toTitle));
  box.append(row);card.append(box);card.addEventListener('cancel',event=>{event.preventDefault();close();});
  card.addEventListener('keydown',event=>event.stopPropagation());
  host().append(card);card.showModal?.();if(!card.open)card.setAttribute('open','');row.firstChild.focus({preventScroll:true});return true;
 }
 return {open,close,get shown(){return !!card;},dispose:close};
}
