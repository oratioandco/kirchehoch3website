#!/bin/sh
# Richtet die Ablage ein: Konto für die Betreuung, Verzeichnis, Anmeldung für das Formular, Schutz der Programmdateien.
# Einmal ausführen, wenn Gitea läuft, als derselbe Benutzer wie Gitea. Aufruf und Reihenfolge stehen in umzug/BEARBEITEN.md.
#   export GITEA="gitea --config /etc/gitea/app.ini" WEBSITE=https://beispiel.de/ SERVER=http://127.0.0.1:3000
#   export ABLAGE=/var/lib/gitea/repositories/gemeinde/website.git
#   sh einrichten.sh anfang NAME        NAME: das Konto der Betreuung. Nimm einen, den niemand errät, er steht nirgends öffentlich.
#   sh einrichten.sh konto NAME E-MAIL  je Person, die das Formular benutzt
#   sh einrichten.sh weg NAME           schließt ein Konto. Alle seine Anmeldungen gelten sofort nicht mehr
#   sh einrichten.sh tuer               stellt die Tür vor die Ablage noch einmal auf, zum Beispiel nach einem Umzug
#   sh einrichten.sh abgleich           nachdem du in content/ geändert hast, was nicht im Formular steht, und nach jeder Erneuerung
set -eu
: "${GITEA:?}" "${WEBSITE:?}" "${SERVER:?}" "${ABLAGE:?}"
here=$(cd "$(dirname "$0")/../.." && pwd)
key=${SCHLUESSEL:-$HOME/.website-betreuung}
store=gemeinde/website
door=$ABLAGE/hooks/pre-receive.d/formular
api() { curl -sS --fail-with-body -X "$1" -H "Authorization: token $(cat "$key")" -H 'Content-Type: application/json' "$SERVER/api/v1$2" ${3:+-d "$3"}; }
as_owner() { git -c http.extraHeader="Authorization: token $(cat "$key")" "$@"; }
# Welche Dateien eine Änderung trifft, steht in ihr drin, nicht in der Adresse. Darum prüft sie die Ablage selbst, bevor sie sie annimmt.
put_door() {
  owner=$(api GET /user | sed 's/.*"login":"\([^"]*\)".*/\1/')
  printf '#!/bin/sh\nexec "%s" "%s/umzug/server/tuer.mjs" "%s"\n' "$(command -v node)" "$here" "$owner" > "$door"
  chmod 755 "$door"
}
protect() {
  api POST "/repos/$store/branch_protections" '{"rule_name":"main","enable_push":true,"enable_force_push":false,"protected_file_patterns":"*.mjs;*.md;*.json;*.html;.*;admin/**;build/**;css/**;fonts/**;js/**;umzug/**;content/impressum.md;content/datenschutz.md;content/kinder-schuetzen.md;content/404.md;content/_*.md;content/FORMAT.txt"}' > /dev/null
  # Und keine Zweige neben dem einen, aus dem die Website entsteht.
  api POST "/repos/$store/branch_protections" '{"rule_name":"**","enable_push":false}' > /dev/null
}

case "${1:-}" in
konto)
  [ -x "$door" ] || { echo "Kein Konto angelegt: Vor der Ablage fehlt die Tür. Ruf zuerst auf: einrichten.sh tuer"; exit 1; }
  $GITEA admin user create --username "$2" --email "$3" --random-password --must-change-password
  api PUT "/repos/$store/collaborators/$2" '{"permission":"write"}'
  echo "Das Passwort oben gilt nur für die erste Anmeldung."
  ;;
weg)
  # Mit --purge gehen auch Ablagen und Gruppen des Kontos weg, sonst ließe sich das Schließen damit aufhalten.
  # Gehörte ihm die Website selbst, ginge sie mit. Darum nie das Konto der Betreuung, und im Zweifel gar nichts.
  member=$(curl -sS -o /dev/null -w '%{http_code}' -H "Authorization: token $(cat "$key")" "$SERVER/api/v1/orgs/${store%/*}/members/$2")
  [ "$member" = 404 ] || { echo "Nichts geschlossen: $2 ist das Konto der Betreuung, oder Gitea antwortet nicht ($member)."; exit 1; }
  $GITEA admin user delete --purge --username "$2"
  echo "Das Konto ist zu, und jede Anmeldung damit gilt nicht mehr. Was es geändert hat, bleibt."
  ;;
tuer)
  put_door
  echo "Die Tür steht: $door"
  ;;
abgleich)
  work=$(mktemp -d)
  as_owner clone -q --depth 1 "$SERVER/$store.git" "$work"
  node "$here/umzug/server/abgleich.mjs" "$here" "$work"
  git -C "$work" add -A
  if git -C "$work" diff --cached --quiet; then echo "Es gibt nichts abzugleichen."; rm -rf "$work"; exit; fi
  git -C "$work" -c user.name=Betreuung -c user.email=betreuung@example.invalid commit -qm 'Von der Betreuung geändert'
  # Die geschützten Dateien darf niemand ändern, auch die Betreuung nicht. Der Schutz ist nur für diesen einen Schritt weg und kommt
  # auch nach einem Abbruch wieder. Die Tür steht die ganze Zeit.
  put_door
  trap protect EXIT
  trap 'exit 1' HUP INT TERM
  for rule in main %2A%2A; do api DELETE "/repos/$store/branch_protections/$rule"; done
  as_owner -C "$work" push -q origin HEAD:main
  rm -rf "$work"
  echo "Abgeglichen. In einer Minute ist es online."
  ;;
anfang)
  umask 077
  $GITEA admin user create --admin --username "$2" --email betreuung@example.invalid --random-password --must-change-password=false
  $GITEA admin user generate-access-token --username "$2" --token-name einrichten --scopes all --raw | tail -n 1 > "$key"
  api POST /orgs '{"username":"gemeinde","visibility":"private"}' > /dev/null
  api POST /orgs/gemeinde/repos '{"name":"website","private":true,"default_branch":"main"}' > /dev/null
  as_owner -C "$here" push -q "$SERVER/$store.git" HEAD:refs/heads/main
  put_door
  protect
  id=$(api POST /user/applications/oauth2 "{\"name\":\"Website bearbeiten\",\"redirect_uris\":[\"${WEBSITE}admin/\"],\"confidential_client\":false,\"skip_secondary_authorization\":true}" | sed 's/.*"client_id":"\([^"]*\)".*/\1/')
  echo "In einstellungen.json bei zugang eintragen:"
  echo "{ \"server\": \"/git\", \"ablage\": \"$store\", \"zweig\": \"main\", \"kennung\": \"$id\", \"betreuung\": { \"name\": \"Vorname\", \"wem\": \"ihm\" } }"
  ;;
*) echo "Aufruf: einrichten.sh anfang NAME | konto NAME E-MAIL | weg NAME | tuer | abgleich"; exit 1 ;;
esac
