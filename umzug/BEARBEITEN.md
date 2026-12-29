# Das Formular einrichten

Für die Person, die die Website betreut. Die Anleitung für alle, die nur etwas ändern, steht im Formular selbst unter „So geht’s“.

## Was wo läuft

Alles läuft auf einem Server und unter einer Adresse:

| Teil | Aufgabe |
|---|---|
| `/admin/` | das Formular, der Editor Sveltia CMS 5.26.2. Er liegt in `admin/editor/` und lädt nichts von fremden Servern |
| `/git/` | Gitea: Konten, Passwörter und jede frühere Fassung |
| `veroeffentlichen.mjs` | sieht alle fünf Sekunden nach, baut, prüft und schaltet um. Was die Prüfung ablehnt, kommt nicht online, und das Formular zeigt den Grund |
| Caddy | liefert die Seiten aus und sorgt für https |

Aus der Ablage kommen nur Texte, Angaben und Fotos. Das Programm nimmt der Server aus deinem eigenen Ordner. Wer ein Konto fürs Formular hat, kann auf dem Server also nichts ausführen.

## Einrichten

1. Server mit Node 22, Git, Gitea und Caddy. Die Vorlagen liegen in `umzug/server/`: `app.ini`, `Caddyfile`, `website.service`. Überall `beispiel.de` ersetzen.
2. Diese Website vollständig, mit allen früheren Fassungen, nach `/srv/website/programm` holen. Den Ordner `umzug/server/gitea/templates` in den Ordner `custom` von Gitea kopieren (meist `/var/lib/gitea/custom`): Damit ist die Anmeldung schlicht und auf Deutsch. Gitea und Caddy starten.
3. Als Benutzer von Gitea: `GITEA="gitea --config /etc/gitea/app.ini" WEBSITE=https://beispiel.de/ SERVER=https://beispiel.de/git sh umzug/server/einrichten.sh`
4. `einstellungen.beispiel.json` als `/srv/website/einstellungen.json` speichern und bei `zugang` die Zeile eintragen, die das Skript ausgibt. Dann `website.service` starten.
5. Je Person ein Konto: dieselbe Zeile, am Ende `konto NAME E-MAIL`. Das Passwort gilt nur für die erste Anmeldung.
6. Einmal selbst ein Datum ändern und zusehen, bis es online ist.

## Kosten

Alle Programme sind kostenlos und quelloffen. Es bleiben der Server, die Adresse und deine Zeit: jeden Monat Updates für System und Gitea, bei Bedarf ein vergessenes Passwort (`gitea admin user change-password`).

## Sicherung

Jede Nacht `gitea dump` ausführen und die Datei zusammen mit `/srv/website/einstellungen.json` auf einen zweiten Ort kopieren. Darin stecken alle Fassungen, Konten und Passwörter. Zurück geht es so: `repos`, `data` und `custom` aus der Datei an ihren Platz legen, `gitea-db.sql` mit `sqlite3` in eine leere Datenbank einlesen, Gitea starten. Einmal im Jahr ausprobieren.

## Aufhören oder umziehen

Die Website besteht aus gewöhnlichen Dateien. `git clone` holt sie mit allen Fassungen, `node build.mjs --out=../fertig` legt die fertigen Seiten in einen Ordner, den jeder Webhoster ausliefern kann. Ohne `zugang.json` ist das Formular aus. Die Texte lassen sich dann weiter von Hand ändern, wie es im README steht.

## Gut zu wissen

- **Gitea erneuern:** Danach einmal neu anmelden. Die Seite `grant.tmpl` gehört zu Gitea 1.27.3. Klemmt nach einem Update die erste Anmeldung, lösch sie aus `custom`, dann zeigt Gitea seine eigene.
- **Das Programm erneuern:** nur wenn im Formular „Alles ist online“ steht. Dateien in `/srv/website/programm` ersetzen, dann den Dienst neu starten.
- **Den Editor erneuern:** Fassung und Prüfsumme in `umzug/editor/holen.mjs` ändern, `node umzug/editor/holen.mjs` ausführen, prüfen, einmal alles durchklicken.
- **Eigene Fotos** speichert das Formular als JPG in zwei Größen, nicht als AVIF. Sie sind etwas schwerer.
- **Ein Foto muss ganz weg?** Getauschte Fotos gehen mit der nächsten Änderung offline. In den früheren Fassungen bleiben sie. Will jemand dort auch nicht mehr stehen, musst du das Foto aus der Ablage und den Sicherungen löschen.
- **„Letzte Änderungen“** zeigt nur, was über das Formular gespeichert wurde, zurück bis zu deiner letzten eigenen Änderung. Weiter zurück kommst du mit Git.
- **Nicht im Formular** stehen Bankverbindung, Spendenlinks, Vertrauenspersonen und Notrufnummern. Impressum, Datenschutz und „Kinder schützen“ lassen sich dort nur lesen.

## Warum so

| Weg | Dafür | Dagegen |
|---|---|---|
| **Gitea auf dem eigenen Server** | Name und Passwort genügen, alles bleibt auf einem Server, jede Fassung ist aufgehoben | ein Programm mehr, das Updates braucht |
| GitHub mit Anmeldehilfe | kein eigener Git-Server | jede Person braucht ein Konto bei GitHub, die Anmeldehilfe läuft bei einem weiteren Anbieter |
| Eigenes kleines Speicherprogramm | am wenigsten Software | Anmeldung und Verlauf selbst gebaut, niemand sonst pflegt sie |

Ausprobiert ist alles auf einem Testrechner mit Gitea 1.27.3 und Caddy 2.11.9, noch nicht auf einem echten Server. Forgejo ist eng mit Gitea verwandt und müsste ebenso gehen.
