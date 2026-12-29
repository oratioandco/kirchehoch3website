#!/bin/sh
# Richtet die Ablage ein: Konto für die Betreuung, Verzeichnis, Anmeldung für das Formular, Schutz der Programmdateien.
# Einmal ausführen, wenn Gitea läuft, als derselbe Benutzer wie Gitea. Aufruf und Reihenfolge stehen in umzug/BEARBEITEN.md.
#   GITEA="gitea --config /etc/gitea/app.ini" WEBSITE=https://beispiel.de/ SERVER=https://beispiel.de/git sh einrichten.sh
#   Danach je Person:  … sh einrichten.sh konto NAME E-MAIL
set -eu
: "${GITEA:?}" "${WEBSITE:?}" "${SERVER:?}"
here=$(cd "$(dirname "$0")/../.." && pwd)
key=${SCHLUESSEL:-$HOME/.website-betreuung}
api() { curl -sS --fail-with-body -X "$1" -H "Authorization: token $(cat "$key")" -H 'Content-Type: application/json' "$SERVER/api/v1$2" ${3:+-d "$3"}; }

if [ "${1:-}" = konto ]; then
  $GITEA admin user create --username "$2" --email "$3" --random-password --must-change-password
  api PUT "/repos/betreuung/website/collaborators/$2" '{"permission":"write"}'
  echo "Das Passwort oben gilt nur für die erste Anmeldung."
  exit
fi
umask 077
$GITEA admin user create --admin --username betreuung --email betreuung@example.invalid --random-password --must-change-password=false
$GITEA admin user generate-access-token --username betreuung --token-name einrichten --scopes all --raw | tail -n 1 > "$key"
api POST /user/repos '{"name":"website","private":true,"default_branch":"main"}' > /dev/null
git -C "$here" -c http.extraHeader="Authorization: token $(cat "$key")" push -q "$SERVER/betreuung/website.git" HEAD:refs/heads/main
api POST /repos/betreuung/website/branch_protections '{"rule_name":"main","enable_push":true,"enable_force_push":false,"protected_file_patterns":"*.mjs;*.md;*.json;*.html;.*;admin/**;build/**;css/**;fonts/**;js/**;umzug/**;content/impressum.md;content/datenschutz.md;content/kinder-schuetzen.md"}' > /dev/null
id=$(api POST /user/applications/oauth2 "{\"name\":\"Website bearbeiten\",\"redirect_uris\":[\"${WEBSITE}admin/\"],\"confidential_client\":false,\"skip_secondary_authorization\":true}" | sed 's/.*"client_id":"\([^"]*\)".*/\1/')
echo "In einstellungen.json bei zugang eintragen:"
echo "{ \"server\": \"/git\", \"ablage\": \"betreuung/website\", \"zweig\": \"main\", \"kennung\": \"$id\" }"
