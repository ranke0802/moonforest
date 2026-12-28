# last.sh NAME file-name : from w/NAME-headthin0.pkl on: shape, pack, into the game
set -e; cd /home/claude/heads3; python3 shape.py $1; python3 cross.py $1 headthin --quick | cut -c1-300; LS="$LS" bash pack.sh $1 headthin full $1 | tail -4; bash ship.sh $1 $2
