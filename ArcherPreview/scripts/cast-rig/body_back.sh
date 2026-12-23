#!/bin/bash
# body_back.sh : 엘레나 몸의 뒤·옆모습 손질. e-mesh.orig.pkl, e-tex-body.orig.png(손질 전)에서 e-mesh.pkl, e-tex-body.png을 만든다
cd /home/claude/work/head; export PYTHONDONTWRITEBYTECODE=1; cp e-mesh.orig.pkl e-mesh.pkl; cp e-tex-body.orig.png e-tex-body.png
python3 waistback_e.py && cp e-tex-body.png e-t1.png && python3 hoodcape_e.py e-t1.png e-tex-body.png
python3 skirtpaint_e.py
python3 bagcut_e.py
python3 lining_e.py
