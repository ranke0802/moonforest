set -e; cd /home/claude/heads3; python3 ribbon.py | grep trian; python3 lay3.py | tail -1; python3 paint3.py --fresh --look | grep -v "^ "; python3 final3.py; bash pack4.sh $1 e192 300
