# studio.sh : the studio anew. It carries its own copies of the game's models and sheets: after every change of a file under src/ this comes first, or the pictures show the old one.
cd /home/claude/heads3/studio && node ../../ranke0802/moonforest/ArcherPreview/node_modules/vite/bin/vite.js build --config vite.config.js 2>&1 | tail -1
