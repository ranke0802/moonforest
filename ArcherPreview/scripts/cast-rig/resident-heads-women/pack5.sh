# pack5.sh out : the head of back5.py and the body of bib.py, six clips
set -e; cd /home/claude/heads3; python3 bin5.py j5 b5; BIN=w/bin-b5 KEEP=Idle_Stand,Casual_Walk,Talk_with_Hands_Open,Stand_and_Chat,Big_Wave_Hello,Listening_Gesture bash pack4.sh $1 e80 300
