#!/bin/sh
# Verschickt die Notizen (notiz.mjs) mit dem Mailprogramm des Servers, jede einmal. Aufruf: notiz-senden.sh /srv/website
# Alle fünf Minuten, durch website-notiz.timer. Klappt es bei einer nicht, bleibt sie liegen und geht beim nächsten Mal mit.
set -eu
cd "${1:?Ordner der Website}/notizen" 2>/dev/null || exit 0
mkdir -p verschickt
fehlt=0
for f in ????-??-??T??-??-??*.eml; do
  [ -f "$f" ] || continue
  # Ohne Adresse in einstellungen.json bleibt sie liegen.
  sed '/^$/q' "$f" | grep -q '^To: .' || continue
  if "${SENDMAIL:-/usr/sbin/sendmail}" -t -i < "$f"; then mv "$f" verschickt/; else fehlt=1; fi
done
# Namen und alte Worte bleiben nicht für immer liegen.
find verschickt -name '*.eml' -mtime +60 -delete
exit "$fehlt"
