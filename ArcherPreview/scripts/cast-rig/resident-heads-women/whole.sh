# whole.sh NAME [bytes] : place, thin, shape, clear, pack, sheet
set -e; cd /home/claude/heads3; N=$1; python3 place.py $N > w/log-$N; python3 headthin.py $N >> w/log-$N; cp w/$N-headthin.pkl w/$N-headthin0.pkl
if [ $N != halian ]; then python3 shape.py $N; timeout 200 python3 clear.py $N | tail -3; fi; python3 cross.py $N headthin --quick
bash pack.sh $N headthin full $N $2 | tail -4; python3 facedump.py $N headthin w/$N-headthin.png 1024; python3 face.py $N > w/face-$N.log 2>&1; bash sheet.sh $N | tail -1; tail -1 w/face-$N.log
