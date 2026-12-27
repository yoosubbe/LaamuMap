V=/tmp/fmdata/updates/1.9.0; cd /home/claude/win/app; cp *.js *.json *.sql $V/ 2>/dev/null; cp public/* $V/public/; cp ocr/* $V/ocr/; chown -R tester $V 2>/dev/null
if [ "$1" = r ]; then su tester -c "PATH=$PATH bash /opt/fm/run.sh stop" >/dev/null 2>&1; sleep 2; (su tester -c "PATH=$PATH bash /opt/fm/run.sh" >> /tmp/fm.log 2>&1 &); sleep 6; tail -4 /tmp/fm.log | head -2; fi
