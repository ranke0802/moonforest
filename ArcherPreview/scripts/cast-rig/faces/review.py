# review.py OUT.html : the one page the user judges by. Pictures inside it, nothing from outside.
import base64,io,os,sys,html
from PIL import Image
SF,G='/tmp/sf/','/home/claude/wt/out-faces/game/'
def b(f,w,crop=None,q=82):
    # the address of the picture, and its size so that the page does not jump while it loads
    im=Image.open(f);im=(Image.alpha_composite(Image.new('RGBA',im.size,(244,240,241,255)),im.convert('RGBA')) if im.mode!='RGB' else im).convert('RGB');im=im.crop(crop) if crop else im
    if im.width>w:im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    o=io.BytesIO();im.save(o,'WEBP',quality=q,method=6);return 'data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode()+f'" width="{im.width}" height="{im.height}'
D='/home/claude/wt/scene/ArcherPreview/src/v03/portraits/'
PT=dict(coachman=('coachman',(230,0,600,390)),halian=('halian',(130,0,460,330)),chief=('innkeeper',(240,0,600,360)),youth=('youth',(220,0,580,360)),foster=('foster-father',(330,0,700,370)),smith=('driver',(250,0,620,370)),herbalist=('herbalist',(150,0,500,350)),elder=('elder',(160,0,540,400)),innkeeper=('farmer',(170,20,520,370)),vivian=('vivian',(300,0,720,420)))
GC=dict(foster=(270,60,750,400),smith=(270,60,750,400),innkeeper=(270,60,750,400))
P=[
('coachman','군타 · 마부','두 눈의 높이와 크기가 다르고 한쪽 눈동자가 뭉개졌습니다. 콧구멍과 입은 흐린 얼룩이었습니다.','눈, 눈썹, 코, 웃는 입, 눈가와 볼의 주름을 초상화대로 새로 그렸습니다. 움푹 꺼진 눈 자리를 폈습니다.','옆에서 보면 턱 밑 그림자가 각져 보입니다. 원래 모델의 면이 커서 그렇습니다.'),
('halian','할리안','눈과 눈썹이 번져 있고, 입은 거의 안 보였습니다. 앞머리 끝에 살색 얼룩이 있었습니다.','눈매, 눈썹, 콧날, 다문 입을 또렷하게 그렸습니다. 앞머리 얼룩을 지웠습니다.','초상화는 이를 드러내고 웃지만 게임 얼굴은 다문 입으로 두었습니다. 머리색도 초상화(검정)보다 밝은 갈색 그대로입니다.'),
('chief','오르반 · 촌장','눈동자 안에 흰 얼룩이 있고 좌우 눈썹이 달랐습니다. 수염 가장자리가 번지고 입이 없었습니다.','눈과 짙은 눈썹을 새로 그리고, 수염에 결과 또렷한 가장자리를 넣고, 콧수염 아래 입을 그렸습니다.','옆 45도에서 콧방울 선이 조금 겹쳐 보입니다.'),
('youth','제프리','한쪽 눈이 하얗게 녹아 있고 두 눈의 크기가 달랐습니다. 눈썹과 앞머리가 뒤섞여 있었습니다.','두 눈을 같은 모양으로 그리고, 앞머리에 가려도 눈과 눈썹이 보이게 했습니다. 입 모양을 넣었습니다.','오른쪽 눈썹 위에 아주 작은 선 조각이 남아 있습니다. 가까이 봐야 보입니다.'),
('foster','발탄 · 양아버지','촌장과 같은 머리, 같은 그림을 쓰고 있어 같은 문제가 있었습니다.','초상화대로 눈썹을 낮추고 입꼬리를 올려 촌장보다 부드러운 인상으로 그렸습니다.','머리 모양과 수염은 여전히 촌장과 같습니다. 두 사람을 확실히 다르게 하려면 머리 모델이 따로 필요합니다.'),
('smith','대장장이','한쪽 눈은 어둡고 한쪽은 하얗게 떠 있었습니다. 눈썹이 끊겨 있었습니다.','두 눈을 같은 밝기로 그리고, 눈썹과 콧수염을 새로 그렸습니다.','눈동자를 회청색에서 초상화의 갈색으로 바꿨습니다. 원래 색이 좋으면 말씀해 주세요.'),
('herbalist','약초사','두 눈의 높이가 다르고 한쪽 눈동자가 깨져 있었습니다. 코는 점 하나였습니다.','초상화의 푸른 눈, 얇은 눈썹, 작은 코와 웃는 입을 그렸습니다.','눈 색이 초상화보다 조금 더 파랗습니다.'),
('elder','할머니','눈동자가 톱니처럼 깨지고 눈썹과 입이 거의 지워져 있었습니다.','눈, 회색 눈썹, 주름, 웃는 입을 그렸습니다.','눈썹이 초상화보다 가늡니다. 가까이서 보면 콧날 옆에 짧은 선이 남아 있습니다(원래 모델의 접힌 면).'),
('innkeeper','여관 주인','두 눈의 모양이 다르고 앞머리 그림자가 이마에 번져 있었습니다.','초상화의 호박색 눈과 눈썹, 웃는 입을 그렸습니다.','초상화처럼 이를 보이는 웃음은 아닙니다.'),
('vivian','비비앙','그림이 가장 거칠어 눈이 검은 얼룩으로 보였습니다.','반쯤 감긴 금색 눈, 가는 눈썹, 작은 코와 입을 그렸습니다.','얼굴만 고쳤습니다. 옷깃과 어깨의 번진 그림은 그대로입니다.'),
]
V=[('front','정면'),('left','왼쪽 45도'),('right','오른쪽 45도'),('side','옆모습'),('scene','컷씬 거리')]
import json
F=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'findings.json')))
s=[]
for k,name,bad,did,left in P:
    c=[]
    for t,l in V:
        a,z=SF+f'{k}-old-{t}.jpg',SF+f'{k}-new-{t}.jpg'
        if os.path.exists(a) and os.path.exists(z):c.append((l,b(a,800,q=86),b(z,800,q=86)))
    for t,l in(('face','게임 화면'),):
        a,z=G+f'old-{t}-{k}.jpg',G+f'new-{t}-{k}.jpg'
        if os.path.exists(a) and os.path.exists(z):c.append((l,b(a,900,GC.get(k)),b(z,900,GC.get(k))))
    fig=''.join(f'<figure class="{"wide" if l in("게임 화면","회의 장면") else ""}"><div class="pair"><button type="button" class="pic" data-n="{name} · {l} · 지금"><img src="{o}" alt="{name} {l} 지금 모습" loading="lazy"><i>지금</i></button><button type="button" class="pic" data-n="{name} · {l} · 고친 뒤"><img src="{n}" alt="{name} {l} 고친 모습" loading="lazy"><i class="n">고친 뒤</i></button></div><figcaption>{l}</figcaption></figure>' for l,o,n in c)
    d,r=PT[k];fig=fig.replace('<figure class="wide">','<!--P--><figure class="wide">',1) if 'class="wide"' in fig else fig+'<!--P-->';fig=fig.replace('<!--P-->',f'<figure><button type="button" class="pic one" data-n="{name} · 대화창 초상화"><img src="{b(D+d+".webp",460,r)}" alt="{name} 대화창 초상화" loading="lazy"></button><figcaption>대화창 초상화 (비교용)</figcaption></figure>',1)
    ch=''.join(f'<label><input type="radio" name="{k}" value="{v}"><span>{v}</span></label>' for v in('적용','다시','그대로'))
    s.append(f'<section id="{k}" data-name="{name}"><h2>{name}</h2><p><b>문제</b> {bad}</p><p><b>고친 것</b> {did}</p><p class="left"><b>아쉬운 점</b> {left}</p><div class="figs">{fig}</div><fieldset><legend>{name}, 어떻게 할까요?</legend>{ch}<input type="text" placeholder="다시 할 점이 있으면 적어 주세요" aria-label="{name} 메모"></fieldset></section>')
f=''.join(f'<li><button type="button" class="pic" data-n="{html.escape(x["t"])}"><img src="{b(x["f"],720,x.get("c"))}" alt="{html.escape(x["t"])}" loading="lazy"></button><div><h3>{html.escape(x["t"])}</h3><p>{html.escape(x["b"])}</p><p><b>제안</b> {html.escape(x["r"])}</p></div></li>' for x in F)
page=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'review.html')).read().replace('<!--PEOPLE-->',''.join(s)).replace('<!--FINDINGS-->',f).replace('<!--NAV-->',''.join(f'<a href="#{k}">{n.split(" · ")[0]}</a>' for k,n,*_ in P))
open(sys.argv[1],'w').write(page);print(sys.argv[1],round(len(page)/1e6,2),'MB',page.count('data:image'),'pictures')
