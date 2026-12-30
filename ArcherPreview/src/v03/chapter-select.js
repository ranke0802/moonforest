import {CHAPTERS} from './chapter-progress.js';
import {language,t} from './i18n.js';

const WORDS={
 ko:{fresh:'새로 열림 · 엘레나와 요아힘으로 플레이',news:{2:'2장 엘레나 해금'},menu:'장 선택',resume:'이어하기',newSlot:'새 모험',after:{2:'1장 완료 후 권장'},complete:'완료 · 자유 탐험',locked:'이전 장 클리어 후',later:'준비 중',reset:'이 슬롯에서 처음부터',again:'다시 플레이',exitReplay:'자유 탐험으로 돌아가기',chapters:['전사 편','엘레나의 봄','마왕성','비비앙 편','되감긴 선택','인연의 식탁','에필로그']},
 en:{fresh:'New · Play as Elena and Joachim',news:{2:'Chapter 2 unlocked: Elena'},menu:'Chapters',resume:'Continue',newSlot:'Begin',after:{2:'Best after Chapter 1'},complete:'Cleared · Explore',locked:'Clear the previous chapter',later:'Coming later',reset:'Start over in this slot',again:'Replay',exitReplay:'Return to Free Explore',chapters:['The Warrior','Elena’s Spring','The Demon King’s Castle','Vivian','A Choice Rewound','The Table of Bonds','Epilogue']},
 ja:{fresh:'新しく解放・エレナとヨアヒムで遊ぶ',news:{2:'2章 エレナ 解放'},menu:'章を選ぶ',resume:'続きから',newSlot:'はじめる',after:{2:'1章のあとがおすすめ'},complete:'クリア済み・自由探索',locked:'前章クリアで解放',later:'準備中',reset:'このスロットで最初から',again:'再プレイ',exitReplay:'自由探索に戻る',chapters:['戦士編','エレナの春','魔王城','ヴィヴィアン編','巻き戻された選択','絆の食卓','エピローグ']},
 zh:{fresh:'新开放 · 操作艾莲娜与约阿希姆',news:{2:'第2章 艾莲娜 已解锁'},menu:'章节选择',resume:'继续',newSlot:'开始冒险',after:{2:'建议先完成第1章'},complete:'已通关 · 自由探索',locked:'通关上一章后解锁',later:'尚未开放',reset:'在此存档重新开始',again:'重玩',exitReplay:'返回自由探索',chapters:['战士篇','艾莲娜的春天','魔王城','薇薇安篇','回溯的抉择','羁绊的餐桌','尾声']},
 vi:{fresh:'Vừa mở · Chơi Elena và Joachim',news:{2:'Đã mở chương 2: Elena'},menu:'Chọn chương',resume:'Tiếp tục',newSlot:'Bắt đầu',after:{2:'Nên chơi sau chương 1'},complete:'Đã xong · Khám phá',locked:'Hoàn thành chương trước',later:'Sắp ra mắt',reset:'Chơi lại từ đầu ở ô này',again:'Chơi lại',exitReplay:'Về chế độ Khám phá',chapters:['Chiến binh','Mùa xuân của Elena','Lâu đài Ma Vương','Vivian','Lựa chọn được tua lại','Bàn tiệc duyên phận','Vĩ thanh']},
};
export const chapterWords=(lang=language())=>WORDS[lang]??WORDS.en;
// used: the slot already holds a record (the chapter it is on reads "continue").
// reset: offer "start over in this slot" (off in the load path: 새로하기 overwrites).
// picture(id): the face shown beside a chapter that has just opened.
export function chapterPanel({doc,box,close,progress,used,reset=used,picture=()=>null}){
 const words=chapterWords();
 const node=(tag,cls,text)=>{const el=doc.createElement(tag);el.className=cls;el.textContent=text;return el;};
 // A chapter opened since this record was last here: named above the list, lit in it, and taken by the first Enter.
 const news=CHAPTERS.find(chapter=>chapter.entry&&progress.news?.(chapter.id))?.id??null;let first=null;
 if(news!==null&&words.news[news]){const line=node('p','v03-chapter-news',words.news[news]);line.setAttribute('role','status');box.append(line);}
 box.append(node('h2','v03-panel-title',words.menu));
 const list=node('div','v03-slots','');
 for(const chapter of CHAPTERS){
  // Chapters that cannot be played yet are not listed (0.4: five rows of "준비 중" read as an unfinished game).
  if(!chapter.entry)continue;
  const id=chapter.id,allowed=progress.available(id);
  const title=words.chapters[id-1],action=node('button','v03-slot','');action.type='button';action.dataset.chapter=String(id);
  const fresh=id===news,detail=!chapter.entry?words.later:!allowed?words.locked:fresh?words.fresh:progress.done.has(id)?words.complete:used&&(id===progress.id||progress.started?.(id))?words.resume:id>1&&!progress.done.has(id-1)?words.after[id]??words.newSlot:words.newSlot;
  action.disabled=!allowed;action.append(node('span','v03-slot-number',id===7?'·':String(id)),node('strong','v03-slot-title',title),node('small','v03-slot-detail',detail));
  if(fresh){
   action.classList.add('is-new');first=action;const face=picture(id);
   if(face){const art=node('span','v03-slot-face',''),image=doc.createElement('img');image.src=face;image.alt='';image.decoding='async';art.append(image);action.append(art);}
  }
  action.addEventListener('click',()=>{if(fresh)progress.tell(id);close({id});});list.append(action);
  if(progress.done.has(id)&&allowed){
   if(progress.replay&&id===progress.id){
    const exit=node('button','v03-panel-back',words.exitReplay);exit.type='button';exit.dataset.exitReplay=String(id);exit.addEventListener('click',()=>close({id,exitReplay:true}));list.append(exit);
   }
   const replay=node('button','v03-panel-back',words.again+' · '+title);replay.type='button';replay.dataset.replay=String(id);replay.addEventListener('click',()=>close({id,replay:true}));list.append(replay);
  }
 }
 box.append(list);
 if(used&&reset){const button=node('button','v03-panel-back',words.reset);button.type='button';button.dataset.resetSlot='1';button.addEventListener('click',()=>close({reset:true,id:1}));box.append(button);}
 const back=node('button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));box.append(back);
 return first;
}
