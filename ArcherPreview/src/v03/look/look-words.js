// The switches in the five languages of the game: [name, what it does]. Kept beside the switches, like riding-locale.js beside the horse.
export const LOOK_TITLE=Object.freeze({
 ko:['화면 효과','모두 켜기','모두 끄기','끄면 그 효과만 사라집니다. 화면이 느려지면 게임이 먼저 스스로 가볍게 조절합니다.'],
 en:['Visual effects','All on','All off','Turning one off removes only that effect. If the picture slows down, the game lightens the effects by itself first.'],
 ja:['画面効果','すべてオン','すべてオフ','オフにするとその効果だけが消えます。画面が重くなったときは、まずゲームが自動で軽くします。'],
 vi:['Hiệu ứng hình ảnh','Bật tất cả','Tắt tất cả','Tắt công tắc nào thì chỉ hiệu ứng đó biến mất. Khi hình bị chậm, trò chơi sẽ tự giảm nhẹ hiệu ứng trước.'],
 zh:['画面效果','全部开启','全部关闭','关闭后只会去掉该效果。画面变慢时，游戏会先自动降低这些效果的负担。'],
});
// The season the land wears: [name, [as the story, spring, summer, autumn, winter], what winter does].
export const LOOK_SEASON=Object.freeze({
 ko:['계절',['이야기대로','봄','여름','가을','겨울'],'겨울에는 비 대신 눈이 내리고 쌓입니다. 다른 계절에도 날씨에서 눈을 고를 수 있습니다.'],
 en:['Season',['As in the story','Spring','Summer','Autumn','Winter'],'In winter, snow falls instead of rain and settles. In other seasons you can choose snow under Weather.'],
 ja:['季節',['物語どおり','春','夏','秋','冬'],'冬は雨の代わりに雪が降り、積もります。ほかの季節でも天気で雪を選べます。'],
 vi:['Mùa',['Theo cốt truyện','Mùa xuân','Mùa hè','Mùa thu','Mùa đông'],'Vào mùa đông, tuyết rơi thay mưa và đọng lại. Ở mùa khác, có thể chọn tuyết trong mục Thời tiết.'],
 zh:['季节',['跟随剧情','春','夏','秋','冬'],'冬天不下雨，改为下雪，雪会积起来。其他季节也可以在“天气”中选择下雪。'],
});
// The line round the figures (ink-tone.js): [name, what it does].
export const LOOK_INK=Object.freeze({
 ko:['외곽선 진하기','인물과 동물을 두르는 선의 진하기. 0%는 선 없음'],
 en:['Outline strength','How dark the line around people and animals is. 0% means no line'],
 ja:['輪郭線の濃さ','人物と動物を囲む線の濃さ。0%で線なし'],
 vi:['Độ đậm đường viền','Độ đậm của nét viền quanh người và thú. 0% là không có nét'],
 zh:['描边强度','人物和动物描边的深浅。0%为无描边'],
});
export const LOOK_WORDS=Object.freeze({
 ko:{
  noise:['표면 질감','흙과 이끼, 나무껍질, 바위의 결'],normal:['굴곡','길의 바퀴 자국과 발자국, 돌과 껍질의 요철'],rough:['반짝임 차이','젖은 돌과 금속은 반짝이고 흙은 무광'],ao:['맞닿은 그늘','나무와 바위가 땅에 닿는 곳의 어두움'],
  skylight:['하늘빛 조명','그 시각의 하늘빛과 땅에서 되비친 빛'],softshadow:['부드러운 그림자','가까이는 또렷하고 멀수록 부드러운 그림자'],mirror:['물 반사','강과 연못에 비치는 풍경'],scatter:['스며드는 빛','햇빛이 비쳐 드는 잎과 꽃잎, 풀'],
  motes:['입자','날리는 꽃잎과 꽃가루, 발밑의 먼지, 반딧불'],shafts:['빛줄기','나무 사이로 내려오는 햇살'],blur:['모션 블러','빠르게 움직일 때 번지는 화면 가장자리'],grade:['색 보정','장소와 시각에 맞춘 전체 색감'],splash:['물 튀김','물에 들어가면 발밑에서 튀는 물과 번지는 물결'],wet:['젖고 마르기','비를 맞거나 물에 들어가면 젖고, 시간이 지나면 마르는 옷과 머리'],snow:['눈','내리는 눈과 쌓이는 눈. 지붕과 바위, 나뭇가지에도 쌓입니다'],steps:['발자국','눈과 젖은 흙에 남는 발자국'],
 },
 en:{
  noise:['Surface grain','Earth, moss, bark and rock with a grain of their own'],normal:['Relief','Wheel ruts and footprints, stones and bark that stand out'],rough:['Gloss','Wet stone and metal glint, earth stays dull'],ao:['Contact shade','Darker where trees and rocks meet the ground'],
  skylight:['Sky light','The light of the sky at that hour and its bounce from the ground'],softshadow:['Soft shadows','Sharp at the foot, softer with distance'],mirror:['Water reflections','The land mirrored in river and pool'],scatter:['Light through leaves','Leaves, petals and grass glow against the sun'],
  motes:['Particles','Petals and pollen in the air, dust under the feet, fireflies'],shafts:['Light shafts','Sunbeams coming down between the trees'],blur:['Motion blur','The edges of the picture blur at speed'],grade:['Colour grading','Overall colour matched to the place and the hour'],splash:['Water splashes','Water thrown up by the feet and rings that spread when you wade'],wet:['Getting wet','Clothes and hair that darken in rain and water and dry again after a while'],snow:['Snow','Falling snow and snow that settles on ground, roofs, rocks and branches'],steps:['Footprints','Footprints that stay in snow and wet earth'],
 },
 ja:{
  noise:['表面の質感','土、苔、樹皮、岩の細かな模様'],normal:['凹凸','道のわだちや足跡、石や樹皮の起伏'],rough:['つやの違い','濡れた石や金属は光り、土はつやなし'],ao:['接地の陰','木や岩が地面に触れる場所の暗がり'],
  skylight:['空の光','その時刻の空の色と地面からの照り返し'],softshadow:['やわらかい影','近くははっきり、遠いほどやわらかい影'],mirror:['水面の反射','川や池に映る景色'],scatter:['透ける光','日差しが透ける葉、花びら、草'],
  motes:['粒子','舞う花びらと花粉、足元の土ぼこり、蛍'],shafts:['光の筋','木々の間から差し込む日差し'],blur:['モーションブラー','速く動くと画面の端が流れる'],grade:['色調補正','場所と時刻に合わせた全体の色合い'],splash:['水しぶき','水に入ると足元で跳ねる水と広がる波紋'],wet:['濡れと乾き','雨や水で濡れ、時間がたつと乾く服と髪'],snow:['雪','降る雪と積もる雪。屋根や岩、枝にも積もります'],steps:['足跡','雪や濡れた土に残る足跡'],
 },
 vi:{
  noise:['Chất liệu bề mặt','Vân của đất, rêu, vỏ cây và đá'],normal:['Độ gồ ghề','Vết bánh xe, dấu chân, đá và vỏ cây nổi rõ'],rough:['Độ bóng','Đá ướt và kim loại lấp lánh, đất thì mờ'],ao:['Bóng tiếp xúc','Chỗ cây và đá chạm đất tối hơn'],
  skylight:['Ánh sáng bầu trời','Màu trời theo giờ và ánh sáng hắt lên từ mặt đất'],softshadow:['Bóng mềm','Rõ ở gần, càng xa càng mềm'],mirror:['Phản chiếu mặt nước','Cảnh vật soi bóng xuống sông và hồ'],scatter:['Ánh sáng xuyên lá','Lá, cánh hoa và cỏ sáng lên khi ngược nắng'],
  motes:['Hạt bay','Cánh hoa và phấn hoa bay, bụi dưới chân, đom đóm'],shafts:['Tia nắng','Nắng rọi xuống giữa những hàng cây'],blur:['Nhòe chuyển động','Rìa hình nhòe đi khi di chuyển nhanh'],grade:['Chỉnh màu','Tông màu chung theo nơi chốn và giờ'],splash:['Nước bắn','Nước bắn lên dưới chân và gợn sóng lan ra khi lội nước'],wet:['Ướt và khô','Quần áo và tóc ướt đi vì mưa hay nước rồi khô dần theo thời gian'],snow:['Tuyết','Tuyết rơi và tuyết đọng trên mặt đất, mái nhà, đá và cành cây'],steps:['Dấu chân','Dấu chân còn lại trên tuyết và đất ướt'],
 },
 zh:{
  noise:['表面质感','泥土、苔藓、树皮和岩石的纹理'],normal:['凹凸','道路的车辙和脚印、石头与树皮的起伏'],rough:['光泽差异','湿石和金属会发亮，泥土则无光泽'],ao:['接触阴影','树木和岩石与地面相接处较暗'],
  skylight:['天空光照','该时刻的天光以及地面的反射光'],softshadow:['柔和阴影','近处清晰，越远越柔和'],mirror:['水面倒影','河流与池水中的景色'],scatter:['透光','阳光透过树叶、花瓣和草'],
  motes:['粒子','飘落的花瓣与花粉、脚下的尘土、萤火虫'],shafts:['光束','从树木间洒下的阳光'],blur:['动态模糊','快速移动时画面边缘变得模糊'],grade:['色彩校正','配合地点与时刻的整体色调'],splash:['水花','走进水里时脚下溅起的水花和扩散的涟漪'],wet:['淋湿与变干','衣服和头发被雨水或河水打湿，过一段时间又会变干'],snow:['雪','飘落的雪和积雪，屋顶、岩石和树枝上也会积雪'],steps:['脚印','留在雪地和湿泥上的脚印'],
 },
});
