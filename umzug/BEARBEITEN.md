# Das Formular einrichten

Für die Person, die die Website betreut. Wer nur etwas ändert, findet alles im Formular unter „So geht’s“.

## Was wo läuft

Alles läuft auf einem Server und unter einer Adresse.

| Teil | Aufgabe |
|---|---|
| `/admin/` | das Formular (Sveltia CMS 5.26.2). Es lädt nichts von fremden Servern |
| `/git/` | Gitea, die Ablage: Konten, Passwörter und jede frühere Fassung. Von außen ist nur offen, was das Formular braucht, jede Zeile einzeln im `Caddyfile`. Und `tuer.mjs` nimmt von den Konten nur an, was das Formular ändern kann |
| `website.service` | baut nach jeder Änderung, prüft und schaltet um. Was die Prüfung ablehnt, kommt nicht online, und das Formular zeigt den Grund |
| `website-notiz.timer` | verschickt alle fünf Minuten, was sich auf der Website geändert hat |
| Caddy, fail2ban | liefert die Seiten aus; sperrt für eine Viertelstunde, wer zehnmal ein falsches Passwort eingibt |

Aus der Ablage kommen nur Texte, Angaben und Fotos. Das Programm nimmt der Server aus deinem eigenen Ordner `/srv/website/programm`.

## Einrichten

1. Server mit Node 22, Git, Gitea, Caddy, fail2ban und `avifenc` (bei Debian und Ubuntu im Paket `libavif-bin`). Die Vorlagen liegen in `umzug/server/`, jede sagt oben, wohin sie gehört. Überall `beispiel.de` ersetzen. `beispiel.de` und `www.beispiel.de` zeigen beide auf den Server.
2. Diese Website mit allen früheren Fassungen nach `/srv/website/programm` holen. `umzug/server/gitea/templates` in den Ordner `custom` von Gitea kopieren (meist `/var/lib/gitea/custom`). Gitea, Caddy und fail2ban starten.
3. Das Handout zum Kinderschutz von der alten Website holen und unter seinem alten Pfad ablegen: `/srv/website/dateien/wp-content/uploads/2026/04/…`. Fehlt es, steht das im Protokoll von `website.service`.
4. Als Benutzer von Gitea, vor jedem Aufruf von `einrichten.sh`:
   `export GITEA="gitea --config /etc/gitea/app.ini" WEBSITE=https://beispiel.de/ SERVER=http://127.0.0.1:3000 ABLAGE=/var/lib/gitea/repositories/gemeinde/website.git`
   Dann `sh umzug/server/einrichten.sh anfang NAME`. NAME ist das Konto der Betreuung: ein Name, den niemand errät. Es arbeitet nur auf dem Server selbst, mit dem Schlüssel in `~/.website-betreuung`. Sein Passwort brauchst du nicht.
5. `einstellungen.beispiel.json` als `/srv/website/einstellungen.json` speichern und bei `zugang` die Zeile aus Schritt 4 eintragen. Bei `betreuung` steht, wie die Gemeinde dich nennt: `name` und das Wort nach „Schreib“ (`ihm` oder `ihr`). Das Formular sagt dann „Das ändert … für euch. Schreib ihm kurz.“ **`zugang` ist öffentlich lesbar:** nur der Vorname, nie das Konto der Betreuung. Bei `notiz` deine E-Mail-Adresse, sie bleibt auf dem Server. Dann `website.service` starten.
6. Je Person ein Konto, auch für dich: `sh umzug/server/einrichten.sh konto NAME E-MAIL`. Das Passwort gilt nur für die erste Anmeldung.
7. Für die Notizen ein Mailprogramm einrichten, das `sendmail` kennt, zum Beispiel msmtp, und `website-notiz.timer` einschalten.
8. Selbst ein Datum ändern, bis es online ist und die Notiz dazu bei dir ankommt. Zehnmal ein falsches Passwort eingeben, bis fail2ban sperrt.

## Was nur du änderst

Zwei einfache Regeln. Sie gelten im Formular, an der Tür der Ablage und beim Veröffentlichen gleich.

**Ein Ort ist fest, nicht ein Wort.** Fest ist alles zwischen `::: fest` und `:::`, immer in ganzen Abschnitten mit der Überschrift. Kein Wort ändert sich dort, und kein Text, kein Foto und keine Überschrift kommt dazu. Eine Stelle nimmt ein Foto an: Unter „Ein Raum für Fragen. Ein Ort fürs Leben.“ auf der Startseite darf ein eigenes stehen, sonst nichts.

| Seite | Fest |
|---|---|
| Jemand zum Reden, Für Paare, Kinder, Kontakt, Spenden | alles unter dem Titel |
| Kinder schützen, Impressum, Datenschutz | alles |
| Startseite | der Satz „Ein Raum für Fragen. Ein Ort fürs Leben.“, „Kann ich einfach kommen?“ und „Vielleicht fragst du dich“ |
| Gottesdienst | „Und die Kinder?“ |
| Freizeit | „Was kostet das?“ und „Anmelden und bezahlen“ |
| Fragen zum Glauben | „Zu zweit“ |
| Gruppen | „Teenagerkreis“ |
| English | Sprache, Kinder, Brunch und Weg, Reden, Paare, Hilfe unter der Woche, Sorge um ein Kind, Kontakt. Offen sind der Anfang, der Sonntag und „About us“ |

**Eine Angabe, die dort steht, ist auch fest:** Telefon, Adresse, E-Mail-Adressen, Vertrauenspersonen, Beratung für Paare, Ehekurs, Ort des Teenagerkreises, der Eingang, feste Links und Konten. Das Formular zeigt sie mit dem Satz „Das ändert … für euch“. Uhrzeiten, Tage, Preise und Antworten zum Auswählen bleiben offen, denn sie können nichts anderes sagen als eine Uhrzeit, einen Tag oder einen Preis. Links zu den Predigten führen nur in den Ordner, in dem sie in deinem Ordner schon liegen.

**Manches sucht man aus einer Liste aus:** die Ankündigung auf der Startseite, den Namen eines besonderen Gottesdienstes und den Wochentag einer Gruppe. Die Listen stehen in `admin/js/felder.mjs` bei `GUEST`, `SERVICES` und `WEEKDAYS`. Fehlt ein Satz oder ein Name, trägst du ihn dort ein. Feiert ihr woanders, steht der Ort auf der Seite Gottesdienst und in der Kalenderdatei. Oben auf den Seiten, im Menü und in der Einladung steht nur „an einem anderen Ort“, und der Knopf „Wo das ist“ führt zur Seite Gottesdienst. Eine neue Gruppe legst auch du an.

So änderst du es: in `/srv/website/programm/content` ändern, dann `sh umzug/server/einrichten.sh abgleich`. Die Texte und Termine der Gemeinde bleiben, wie sie sind. Was sich nicht von selbst zusammenfügen lässt, nennt der Abgleich beim Namen und lässt es stehen. Von den Feldern unter „Fehlt noch“ trägst du ein, was an einem festen Ort steht: Eingang, Kinderprogramm, Newsletter und die englischen Sätze.

Die Konten der Gemeinde können davon nichts speichern: Vor der Ablage steht eine Tür (`umzug/server/tuer.mjs`), die das ablehnt. Sie nimmt auch keine Änderung an, die den Namen von jemand anderem oder eine falsche Zeit trägt, und antwortet spätestens nach 20 Sekunden. Online geht davon immer nur, was in deinem Ordner steht. **Sagt das Formular trotzdem, etwas Festes sei anders, kennt vielleicht jemand ein fremdes Passwort:** Schließ das Konto mit `sh umzug/server/einrichten.sh weg NAME`, mach die Änderung rückgängig und leg das Konto mit `konto` neu an. Ein neues Passwort allein genügt nicht: Wer schon angemeldet ist, bliebe es. Genauso schließt du ein Konto, das niemand mehr braucht.

Telefonnummern, E-Mail-Adressen, Kontonummern und Internetadressen, die nicht zur Gemeinde gehören, nimmt das Formular in keinem Text an. Unsichtbare Zeichen und andere Schriften als die lateinische auch nicht, Emoji schon. Soll eine davon in einen offenen Text, schreib sie in deinem Ordner hinein und mit dem Konto der Betreuung genauso in die Ablage.

Passt eine Änderung nicht, wartet nur sie. Was andere gespeichert haben, geht trotzdem online, außer es steht in demselben Satz. Kommt der Bau mit einer Änderung gar nicht zurecht, steht der Grund im Protokoll von `website.service`.

## Die Notiz

Ob ein gewöhnlicher Satz stimmt, kann kein Programm prüfen. Darum schreibt der Server zu allem, was online geht, eine Notiz: was, auf welcher Seite, von wem, und wie es vorher hieß. Nach wenigen Minuten ist sie bei dir. **Lies jeden Satz, jeden Namen, jede Nummer und jede Uhrzeit darin, und sieh dir jedes Foto an.** Das ist der Schutz vor allem, was die Regeln nicht finden.

Stimmt etwas nicht: im Formular „Letzte Änderungen“ öffnen und bei der Änderung „Rückgängig machen“ wählen. Nach einer Minute ist sie weg. Steckt ein fremdes Passwort dahinter, schließ zuerst das Konto, wie oben beschrieben. Bist du länger nicht da, soll jemand anderes die Notizen lesen: Trag die Adresse bei `notiz` ein.

In den Notizen stehen Namen. Sie liegen in `/srv/website/notizen/`, verschickte löscht der Server nach 60 Tagen. Kommt keine, obwohl etwas geändert wurde, hilft `systemctl status website-notiz.service`. Was nicht hinausgeht, bleibt liegen und wird alle fünf Minuten neu versucht.

## Kosten

Alle Programme sind kostenlos und quelloffen. Es bleiben der Server, die Adresse und deine Zeit: jeden Monat Updates für System und Gitea.

## Sicherung

Jede Nacht `gitea dump` ausführen und die Datei mit `/srv/website/einstellungen.json` und `/srv/website/dateien` an einen zweiten Ort kopieren. Zurück geht es so: `repos`, `data` und `custom` an ihren Platz legen, `gitea-db.sql` mit `sqlite3` in eine leere Datenbank einlesen, Gitea starten, `sh umzug/server/einrichten.sh tuer` aufrufen. Einmal im Jahr ausprobieren.

## Aufhören oder umziehen

Die Website besteht aus gewöhnlichen Dateien. Auf dem Server holt `git clone http://127.0.0.1:3000/gemeinde/website.git` sie mit allen Fassungen (Name: das Konto der Betreuung, Passwort: der Schlüssel in `~/.website-betreuung`). `node build.mjs --out=../fertig` baut daraus Seiten für jeden Webhoster. Ohne `zugang.json` ist das Formular aus, und die Texte lassen sich von Hand ändern, wie es im README steht.

## Gut zu wissen

- **Programm erneuern:** wenn im Formular „Alles ist online“ steht. `website.service` anhalten, Dateien in `/srv/website/programm` ersetzen, `sh umzug/server/einrichten.sh abgleich` ausführen, `website.service` starten. Die Website bleibt so lange online.
- **Gitea erneuern:** Klemmt danach die erste Anmeldung, lösch `grant.tmpl` aus `custom`. Sie gehört zu Gitea 1.27.3. Zeigt der Browser (F12, Netzwerk) eine Antwort 404 unter `/git/`, fehlt im `Caddyfile` eine Zeile. Bei 403 mit „Nicht angenommen“ nennt die Tür den Grund. Probier danach mit deinem eigenen Konto einmal beides: eine gewöhnliche Änderung geht online, und in „Letzte Änderungen“ steht dein Name dabei. Die Tür prüft Namen und Zeit nur, wenn Gitea ihr sagt, welches Konto speichert (`GITEA_PUSHER_ID`).
- **Editor erneuern:** Fassung und Prüfsumme in `umzug/editor/holen.mjs` ändern und die Datei ausführen.
- **Fotos für die Besucher:** Aus dem Formular kommen JPG-Dateien. Der Server macht aus jeder ein AVIF, das meist weniger als halb so viel wiegt, und die Seite zeigt es von selbst. Er macht das für jedes Foto nur einmal (`/srv/website/stand/avif`). Fehlt `avifenc`, oder kommt es mit einem Foto nicht zurecht, geht das JPG online, und im Protokoll von `website.service` steht, warum.
- **Ein Foto muss ganz weg:** Getauschte Fotos gehen offline, bleiben aber in den früheren Fassungen und Sicherungen. Dort musst du sie selbst löschen.
- **„Auf dem Server klemmt gerade etwas“:** Der Text ist in Ordnung, der Server nicht, zum Beispiel ist die Festplatte voll. Er versucht es von selbst wieder. Den Grund nennt das Protokoll von `website.service`.

Warum Gitea: Name und Passwort genügen, und alles bleibt auf einem Server. Bei GitHub bräuchte jede Person dort ein Konto. Ausprobiert ist alles auf einem Testrechner mit Gitea 1.27.3, Caddy 2.11.9 und fail2ban 1.0.2, noch nicht auf einem echten Server.
