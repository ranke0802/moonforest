#!/bin/bash
cd /home/claude/work/studio && node_modules/.bin/vite build --config vite.config.js 2>&1 | tail -2 && rm -rf /home/claude/site/ArcherPreviewSite/studio-assets && cp -a dist/. /home/claude/site/ArcherPreviewSite/
