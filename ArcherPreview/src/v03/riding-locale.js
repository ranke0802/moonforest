const strings = {
  ko: ['말 타기', '말에서 내리기', '말 불러오기 취소', '말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.', '말이 준비됐습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.', '말을 저장할 수 없습니다.', '승마 자세를 준비하지 못했습니다. 다시 시도해 주세요.', '말을 불러오지 못했습니다. 다시 시도해 주세요.'],
  en: ['Mount', 'Dismount', 'Cancel horse loading', 'Horse acquired. Select the horse beside your bag or press H to mount.', 'Your horse is ready. Select the horse beside your bag or press H to mount.', 'Your horse could not be saved.', 'The riding pose could not be prepared. Please try again.', 'Your horse could not be loaded. Please try again.'],
  ja: ['乗馬', '下馬', '馬の呼び出しをキャンセル', '馬を入手しました。バッグの横の馬アイコンかHキーで乗れます。', '馬の準備ができました。バッグの横の馬アイコンかHキーで乗れます。', '馬を保存できませんでした。', '騎乗姿勢を準備できませんでした。もう一度お試しください。', '馬を読み込めませんでした。もう一度お試しください。'],
  zh: ['上马', '下马', '取消召唤坐骑', '已获得坐骑。点按背包旁的马形图标或按 H 键上马。', '坐骑已就绪。点按背包旁的马形图标或按 H 键上马。', '无法保存坐骑。', '无法准备骑乘姿势，请重试。', '无法加载坐骑，请重试。'],
  vi: ['Lên ngựa', 'Xuống ngựa', 'Hủy gọi ngựa', 'Bạn đã nhận được ngựa. Chạm biểu tượng ngựa bên cạnh túi đồ hoặc nhấn H để lên ngựa.', 'Ngựa đã sẵn sàng. Chạm biểu tượng ngựa bên cạnh túi đồ hoặc nhấn H để lên ngựa.', 'Không thể lưu ngựa.', 'Không thể chuẩn bị tư thế cưỡi ngựa. Vui lòng thử lại.', 'Không thể tải ngựa. Vui lòng thử lại.']
};
const feedback={
  ko:['말에 탑승했습니다.','말에서 내렸습니다.','쾌속 질주','말은 동굴 밖에서 기다립니다. 밖으로 나가면 다시 탑니다.'],
  en:['Mounted.','Dismounted.','Gallop','Your horse will wait outside the cave. You’ll mount again when you leave.'],
  ja:['馬に乗りました。','馬から降りました。','全速疾走','馬は洞窟の外で待っています。外に出るとまた騎乗します。'],
  zh:['已上马。','已下马。','全速疾驰','坐骑会在洞外等候，离开洞穴后将重新骑乘。'],
  vi:['Đã lên ngựa.','Đã xuống ngựa.','Phi nước đại','Ngựa sẽ đợi ngoài hang. Khi ra ngoài, bạn sẽ lại cưỡi ngựa.']
};
// 2026-11-27: mounted run (held dodge input) and the charge (attack input) are separate.
const charge={
  ko:['달리기 (길게 누르기)','쾌속 질주 · 들이받기','이동하며 Shift를 누르고 있으면 달립니다. J를 누르면 돌진해 적을 들이받습니다.'],
  en:['Run (hold)','Gallop charge','Hold Dodge (Shift) to run. Press Attack (J) to gallop at full speed and ram enemies.'],
  ja:['走る（長押し）','全速疾走・体当たり','回避ボタン（Shift）を押し続けると走り、攻撃ボタン（J）で全速疾走して敵に体当たりします。'],
  zh:['奔跑（长按）','全速疾驰・冲撞','按住闪避键（Shift）奔跑，按攻击键（J）全速疾驰并冲撞敌人。'],
  vi:['Chạy (giữ nút)','Phi nước đại · Húc','Giữ nút Né (Shift) để chạy. Nhấn Tấn công (J) để phi nước đại và húc kẻ địch.']
};
// 2026-12-08 (user): a hit throws the rider and the horse stays down until the fight ends; the charge
// waits 15 s; the first fight met in the saddle says to get down.
const fallen={
  ko:['전투가 끝나면 말을 일으킬 수 있습니다.','쓰러진 말 가까이 가세요.','말에서 내려 전투에 대비하세요.','돌진은 {s}초 뒤에 다시 쓸 수 있습니다.'],
  en:['You can help your horse up once the fight is over.','Go closer to your fallen horse.','Dismount and get ready to fight.','Charge ready in {s}s.'],
  ja:['戦闘が終われば馬を起こせます。','倒れた馬のそばに行ってください。','馬から降りて戦闘に備えましょう。','突進はあと{s}秒で使えます。'],
  zh:['战斗结束后才能扶起坐骑。','请走到倒下的马旁边。','下马准备战斗。','冲撞还需 {s} 秒。'],
  vi:['Hết trận mới đỡ ngựa dậy được.','Hãy lại gần con ngựa bị ngã.','Xuống ngựa và chuẩn bị chiến đấu.','Có thể húc lại sau {s} giây.']
};
const space={ko:'말 옆에 설 공간이 필요합니다. 조금 더 탁 트인 곳으로 이동하세요.',en:'Move to a clear space beside the horse.',ja:'馬の横に立てる広い場所に移動してください。',zh:'请移到马身旁有足够空间的开阔处。',vi:'Hãy đến chỗ thoáng để có thể đứng bên cạnh ngựa.'};
const labels={};
for(const [lang,values] of Object.entries(strings)){
 const [mount,dismount,cancel,acquired,ready,saveError,poseError,loadError]=values;
 const [mounted,dismounted,gallop,parked]=feedback[lang];
 const [run,gallopCharge,controlsHint]=charge[lang];
 const [downedFight,downedFar,combatWarn,chargeWait]=fallen[lang];
 labels[lang]={space:space[lang],mount,dismount,cancel,acquired,ready,saveError,poseError,loadError,mounted,dismounted,gallop,parked,run,charge:gallopCharge,controlsHint,downedFight,downedFar,combatWarn,chargeWait};
}
// Touch screens (2026-11-29, Astra 0009): no H key and no Space/J. The lines name the
// on-screen horse icon and the dodge/attack buttons instead.
const touchWords={
  ko:['말을 얻었습니다. 가방 옆 말 아이콘을 눌러 타세요.','말이 준비됐습니다. 가방 옆 말 아이콘을 눌러 타세요.','회피 버튼을 누르고 있으면 달리고, 공격 버튼을 누르면 쾌속 질주로 적을 들이받습니다.'],
  en:['Horse acquired. Tap the horse beside your bag to mount.','Your horse is ready. Tap the horse beside your bag to mount.','Hold Dodge to run. Tap Attack to gallop at full speed and ram enemies.'],
  ja:['馬を入手しました。バッグの横の馬アイコンをタップして乗れます。','馬の準備ができました。バッグの横の馬アイコンをタップして乗れます。','回避ボタンを押し続けると走り、攻撃ボタンで全速疾走して敵に体当たりします。'],
  zh:['已获得坐骑。点按背包旁的马形图标上马。','坐骑已就绪。点按背包旁的马形图标上马。','按住闪避键奔跑，点按攻击键全速疾驰并冲撞敌人。'],
  vi:['Bạn đã nhận được ngựa. Chạm biểu tượng ngựa bên cạnh túi đồ để lên ngựa.','Ngựa đã sẵn sàng. Chạm biểu tượng ngựa bên cạnh túi đồ để lên ngựa.','Giữ nút Né để chạy. Chạm nút Tấn công để phi nước đại và húc kẻ địch.']
};
const touchLabels={};
for(const [lang,[acquired,ready,controlsHint]] of Object.entries(touchWords))touchLabels[lang]=Object.freeze({...labels[lang],acquired,ready,controlsHint});
// riding-horse.js reads the labels every frame: one MediaQueryList per window (its .matches is live)
// instead of a new matchMedia() each call. Page-lifetime objects only.
let coarseView=null,coarseMatch=null,coarseQuery=null;
const coarse=doc=>{
  const view=doc.defaultView,match=view?.matchMedia;
  if(view!==coarseView||match!==coarseMatch||!coarseQuery){coarseView=view;coarseMatch=match;coarseQuery=match?view.matchMedia('(pointer: coarse)'):null;}
  return coarseQuery?.matches===true;
};
export function ridingLabels(doc,options) {
  const touch=options===undefined||options.touch===undefined?coarse(doc):options.touch;
  const lang = doc.documentElement?.dataset?.lang ?? doc.documentElement?.lang ?? 'ko';
  const set=touch?touchLabels:labels;
  return set[lang] ?? (lang==='zh-Hans' ? set.zh : set.ko);
}
