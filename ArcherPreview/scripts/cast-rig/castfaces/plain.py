# plain.py NAME… : lids, looks and words for a face that stays its own model's paint (draw.py `over`), with a mouth of its own size: a woman's small one, a child's, a man's.
import sys,os,lids as L
if __name__=='__main__':
    import draw
    draw.BROAD={'A':(.62,.24,.13),'E':(.66,.15,.16),'O':(.42,.27,.20),'surprised':(.40,.28,.22)};out=L.OUT;os.makedirs(out+'lids',exist_ok=True)
    from looks import LOOKS
    WOMAN=draw.BROAD;KIDS={'A':(.62,.30,.13),'E':(.72,.17,.16),'O':(.42,.34,.24),'surprised':(.42,.36,.24)};MAN={'A':(.72,.205,.10),'E':(.80,.135,.15),'O':(.44,.185,.30),'surprised':(.46,.205,.30)}
    for k in sys.argv[1:]:
        if k in('herbalist','elder','innkeeper'):LOOKS[k].update(broad=True,tilt=0,corner=dict(herbalist=1.4,elder=2.2,innkeeper=2.6)[k],lip='4a2a24',lipw=1.1);draw.BROAD={**WOMAN,'A':(.62 if k!='elder' else .56,.24,.13)}
        else:LOOKS[k].update(broad=True,tilt=0);draw.BROAD=dict(KIDS if 'trainee' in k else WOMAN if k=='vivian' else MAN)
        L.K=10;L.OUT=out+'lids/';L.person(k);L.OUT=out;L.K=draw.K;draw.person(k)
