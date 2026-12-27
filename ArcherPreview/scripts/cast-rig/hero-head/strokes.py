
hair=(94,76,78)
def shape(P,c):dr.polygon(q(P),fill=c)
# brows: the same place, thickness and colour, with ends that go on under the hair
shape(curve([(322,510),(352,520),(440,536),(520,551)])+curve([(524,570),(516,582),(440,563),(366,542),(322,516)]),hair)
shape(curve([(914,552),(980,539),(1057,518),(1092,506)])+curve([(1092,512),(1057,540),(985,556),(922,567)]),hair)
white=(226,218,222)
shape(curve([(300,690),(262,694),(236,700)])+curve([(238,742),(262,792),(300,826),(330,830)]),None) if 0 else None
# lashes: the outer corners the hair had been painted over
shape(curve([(310,627),(268,630),(238,645),(218,668),(205,700)])+curve([(222,695),(236,695),(258,686),(290,672)]),ink)
shape(curve([(1080,634),(1112,637),(1146,648),(1176,670),(1194,704)])+curve([(1180,699),(1162,700),(1140,690),(1100,674)]),ink)
rim=(150,104,98)
dr.line(q(curve([(226,696),(236,742),(262,794),(300,828)])),fill=rim,width=int(2.6*s*S),joint='curve')
dr.line(q(curve([(1166,696),(1128,752),(1094,808),(1056,840)])),fill=rim,width=int(2.6*s*S),joint='curve')
