# all.sh NAME [size] : from the paint to the packed file
set -e; cd /home/claude/heads3; python3 place.py $1; python3 headthin.py $1 | grep -E "face|front hair|all|corners|edge"; bash pack.sh $1 headthin full $1
