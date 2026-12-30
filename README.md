# Die Website von Kirchehoch3

Diese Website besteht aus einfachen, fertigen Seiten. Es gibt keine Datenbank und kein Programm auf dem Server, das veralten kann.

- **Entwurf:** https://oratioandco.github.io/kirchehoch3website/
- **Später:** https://kirchehoch3.berlin/

Der Entwurf sagt unten auf jeder Seite, dass er einer ist, und bittet Suchmaschinen, ihn nicht aufzunehmen (`noindex`). Geheim ist er nicht: **Dieses Verzeichnis ist öffentlich.** Jeder kann lesen, was hier steht, auch die Texte in `content` und jede frühere Fassung. Offene Fragen und Vertrauliches gehören darum nicht hierher.

**So hängt alles zusammen:** Im Ordner `content` stehen die Texte und Angaben. Ein kleines Programm, `build.mjs`, macht daraus die fertigen Seiten. Die fertigen Seiten (`index.html`, `kontakt/index.html` und so weiter) bitte nie von Hand ändern, der nächste Bau überschreibt sie.

---

## 1. Etwas ändern

| Was | Wo |
|---|---|
| Ein Sonntag fällt aus | `content/facts.json`, bei `ausfaelle` |
| Brunch-Termine | `content/facts.json`, bei `brunch` |
| Besonderer Gottesdienst (Karfreitag, Heiligabend) | `content/facts.json`, bei `besondere_gottesdienste`. Der Name ist einer aus der Liste `SERVICES` in `admin/js/felder.mjs`. Liegt er auf einem Sonntag, sag bei `sonntag` dazu, ob euer Gottesdienst zur gewohnten Zeit `entfaellt` oder `bleibt`. Solange dort `offen` steht, nennt die Website ihn an diesem Tag nicht und sagt, wen man fragt |
| Uhrzeit, Adresse, Telefon, E-Mail, Konto | `content/facts.json` |
| Preise und Fristen der Freizeit | `content/facts.json`, bei `freizeit` |
| Ankündigung auf der Startseite | `content/facts.json`, bei `gast`. Der Satz ist einer aus der Liste `GUEST` in `admin/js/felder.mjs`. Er steht auch auf der Seite, zu der er führt. Es gibt immer nur eine Ankündigung, eine neue ersetzt die alte |
| Eine Angabe, für die schon Platz vorbereitet ist | `content/facts.json`, bei `offen` |
| Ein Satz auf einer Seite | die Datei mit dem Namen der Seite, zum Beispiel `content/taufe.md` |
| Menü, Fußzeile, Hinweise | `content/_rahmen.de.md`, auf Englisch `content/_rahmen.en.md` |

Jede Angabe steht nur einmal. Änderst du die Uhrzeit in `facts.json`, ändert sie sich auf allen Seiten, auf Englisch, in der Kalenderdatei und in den Daten für Suchmaschinen.

### Ein Sonntag fällt aus

1. Öffne `content/facts.json`.
2. Such `"ausfaelle"`. Trag das Datum ein, als Jahr-Monat-Tag. Zwischen zwei Terminen steht ein Komma:

   ```json
   "ausfaelle": [
     { "datum": "JJJJ-MM-TT" },
     { "datum": "JJJJ-MM-TT" }
   ],
   ```
3. Trag oben in der Datei bei `stand` das Datum von heute ein. Es steht unten auf den Seiten.
4. Speichern, bauen, prüfen, veröffentlichen (Teil 2).

Die Startseite nennt den Ausfall in den acht Tagen davor. Die Seiten Gottesdienst und English nennen ihn sofort. War an dem Tag Brunch, verschwindet der Brunch-Termin von selbst.

Die Schritte 3 und 4 gelten für jede Änderung in `facts.json`.

### Eine Angabe nachtragen

In `facts.json` stehen bei `offen` Plätze für Angaben, die noch fehlen, zum Beispiel wie der Eingang ist. Bei `wo` steht, auf welchen Seiten die Angabe erscheint. Schreib sie bei `text` auf Deutsch und, wo es `text_en` gibt, dort auf Englisch. Trag nur ein, was die Gemeinde bestätigt hat. Die offenen Fragen bekommt die Gemeinde gesondert.

### Was von selbst passiert

Vergangene Termine verschwinden, ohne dass jemand die Website baut. Der nächste Gottesdienst auf der Startseite, im Menü und in der Einladung am Ende einer Seite, der Hinweis oben auf den Seiten, die Brunch-Liste, der Frühbucherpreis und die Ankündigung der Freizeit richten sich nach dem Datum in Berlin.

Der nächste Gottesdienst wechselt drei Stunden nach seinem Beginn. Kommt in den zwei Wochen danach ein besonderer Gottesdienst, steht er auf der Startseite mit dabei und führt zur Seite Gottesdienst.

Ohne JavaScript zeigt die Seite den Stand vom letzten Bau. Auch der stimmt, denn jeder Termin steht dort mit seinem Datum. **Bau die Website trotzdem regelmäßig neu, am besten jeden Montag, mindestens am Montag nach dem Brunch.** Dann nennt sie auch Suchmaschinen und KI-Assistenten den nächsten Termin und nicht den letzten.

### Wann jemand daran denken muss

| Wann | Was |
|---|---|
| Sobald ihr es wisst | Ausfälle und besondere Gottesdienste eintragen |
| Bevor der letzte Brunch-Termin vorbei ist | neue Brunch-Termine eintragen |
| Im Frühjahr | Termin des Alpha-Kurses, Angaben zu den Gruppen |
| Vor der nächsten Freizeit | Daten, Preise, Formular |
| Zum neuen Jahr | Jahresthema und Ordner der Predigten |

Am besten ist **eine Person** für `facts.json` verantwortlich, mit Namen.

### Eine Person ändern

Die Namen stehen in `facts.json` bei `personen`, manche ein zweites Mal für die englische Seite (`_en`). Auf den Seiten Paare und English kommen dazu die Vornamen im Text vor. Such im Ordner `content` nach Nachname und Vorname, dann findest du jede Stelle.

Zwei Dinge gehören dazu:

- Bei `beratung` in `facts.json` stehen Sätze über Lin. Sie erscheinen auf den Seiten Paare, Reden und English.
- Die E-Mail-Adressen stehen in `facts.json` bei `kontakte`.

### Ein Foto austauschen

Die Fotos sind Beispielbilder und zeigen nicht die Gemeinde. Eigene Fotos sind besser. Wer darauf zu erkennen ist, muss vorher zustimmen, bei Kindern die Eltern.

Der Rahmen richtet sich nach dem Foto. **Ein quer aufgenommenes Foto steht quer (5:4), ein hochkant aufgenommenes hochkant (4:5).** Einstellen muss man dafür nichts. Was am Rand über dieses Verhältnis hinausgeht, schneidet die Seite ab. Vier Stellen haben ihren festen Rahmen: Oben auf einer Seite und unter einer Frage steht jedes Foto quer, neben „Gottesdienste.“ und in der Reihe „Menschen.“ steht jedes hochkant. Auf einem großen Bildschirm sind manche Rahmen etwas flacher, damit das Foto seine Spalte füllt. Lass deshalb rings um das Wichtige etwas Luft.

Ist das Wichtige am Rand, sag der Seite, worauf es ankommt: `![Was zu sehen ist](name-des-fotos){Mitte 50 80, näher 1.3}`. Die erste Zahl zählt in Prozent von links, die zweite von oben. „näher“ geht von 1 bis 1.6 und darf fehlen. Ein Foto aus dem Formular ist schon zugeschnitten und braucht das nicht.

Jedes Foto liegt im Ordner `images` in mehreren Größen als AVIF und in der größten auch als JPG. Die Zahl im Dateinamen ist die Breite in Pixeln, zum Beispiel `name-des-fotos-544.avif`, `name-des-fotos-816.avif`, `name-des-fotos-1088.avif` und `name-des-fotos-1088.jpg`:

| Stelle | Breiten |
|---|---|
| in der Reihe „Menschen.“ | 432, 640 und 864 |
| unter „Bauen.“, „Essen.“ und den anderen Worten, und mitten im Text | 432, 864 und 1088 |
| oben auf einer Seite, unter einer Frage, neben „Gottesdienste.“ | 544, 816 und 1088 |
| im Raum hinter dem Licht | 544, 816, 1088 und 1440 |

Die Website sucht sich für jedes Gerät die passende heraus. Fehlt eine Zwischengröße, geht nichts kaputt, ein Telefon lädt dann nur mehr. Für die Reihe und für „Gottesdienste.“ schneid das Foto vorher hochkant zu (4:5). Von einem Querformat zeigt die Website dort nur die Mitte, und die wird unscharf. Das Formular im Browser schneidet zu und legt die Größen von selbst an.

**Das Fotofenster im Formular** hilft Fotos vom Handy, und zwar im Browser, bevor etwas gespeichert wird. Gelbes Lampenlicht und Dunkelheit nimmt es etwas zurück und stellt „Original“ und „Für die Website“ nebeneinander. Wo das Licht gut ist, bietet es nichts an, auch nicht bei Sonnenuntergang, Kerzen und Schwarz-Weiß. Dazu kann man ein Foto gerade rücken und auf das Wichtigste tippen. Es ändert nur Licht, Farbe und Ausschnitt, nie ein Gesicht oder einen Körper. Ist ein Foto zu klein, unscharf oder zu dunkel, sagt es das und was dann hilft. Ohne Antwort auf die Frage, wer zu erkennen ist und ob alle gefragt sind, geht es nicht weiter. Die Antwort wird nicht gespeichert. Aus dem Formular kommen JPG-Dateien, die AVIF-Dateien dazu macht der Server (`umzug/BEARBEITEN.md`).

Mit Fotos von Menschen wiegt die Startseite auf einem Telefon rund 420 KB, ohne sie rund 137 KB. Das ist mit Absicht so: Gesichter sollen scharf sein.

Eine AVIF-Datei soll nicht schwerer als 90 KB sein, die mit 1440 Pixeln nicht schwerer als 160 KB.

So geht es:

1. Speichere das neue Foto unter den alten Dateinamen. **Tausch immer alle Dateien dieses Fotos aus.** Fast alle Browser zeigen eine der AVIF-Dateien. Ist nur das JPG neu, sehen die Besucher weiter das alte Bild.
2. Pass die Bildbeschreibung im Text an. Das ist der Satz in eckigen Klammern hinter dem Ausrufezeichen.
3. Unter einem Foto kann eine kurze Zeile stehen, die sagt, was es zeigt. Sie steht im Text direkt unter dem Foto zwischen `` ` ``. Nennt sie etwas von euch, zum Beispiel „Kaffee nach dem Gottesdienst“, muss es auch euer Foto sein. Unter einem Beispielbild lässt die Prüfung das nicht zu.
4. Der Satz „Dieses Foto ist von Unsplash“ unter den Fotos verschwindet von selbst, sobald dort keine Beispielbilder mehr stehen. Der Bildnachweis im Impressum ändert sich mit.
5. Bauen und prüfen (Teil 2). Die Prüfung erkennt am Inhalt der Dateien, wo noch ein Beispielbild steht. Sie sagt, welche Datei noch die alte ist und welcher Satz fehlt oder zu viel ist.

### Lichtfeld oder eigenes Foto oben auf einer Seite

Auf Brunch, Gottesdienst, Kinder, Kontakt, Wer wir sind, Taufe, Gruppen, Freizeit und English steht die Überschrift auf einem Feld aus Licht, darunter die wichtigste Angabe der Seite, zum Beispiel „Sonntags, 11 Uhr“. Mit einem eigenen Foto endet das Licht dort, wo das Foto beginnt, und nichts liegt auf dem Foto. In der Datei der Seite steht die Angabe zwischen `::: plate` und `:::`, vor dem ersten Abschnitt mit `##`.

- **Foto statt Feld:** Schreib in der Datei der Seite über den ersten Abschnitt mit `##` eine Zeile wie `![Was auf dem Foto zu sehen ist](name-des-fotos)`. Die Dateien dazu heißen `name-des-fotos-544.avif`, `name-des-fotos-816.avif`, `name-des-fotos-1088.avif` und `name-des-fotos-1088.jpg`.
- **Andere Worte:** Die erste Zeile zwischen Sternchen steht groß und hat höchstens 32 Zeichen, die Zeilen zwischen `` ` `` stehen klein darunter und haben höchstens 44. Die Farben macht die Website selbst.
- **Kein Feld:** alles von `::: plate` bis `:::` streichen.

Reden, Paare und Kinder schützen haben mit Absicht nichts davon. Dort kommt die Hilfe zuerst.

### Die Startseite

Die Startseite steht in `content/start.md`, von oben nach unten in der Reihenfolge der Datei. Abschnitte lassen sich umstellen, streichen und dazuschreiben.

- **Der Raum hinter dem Licht** ist der erste Abschnitt. Darin steht ein Satz und ein Foto, quer oder hoch. Ohne Foto wird der Satz größer. **An diese Stelle kommt nur ein Foto von eurem eigenen Tisch oder Raum, nie ein Beispielbild.** Auf einem großen Bildschirm füllt es die rechte Hälfte des Fensters.
- **Menschen** ist eine Reihe mit drei bis sechs eigenen Fotos. Sie stehen zwischen `::: row` und `:::`, jedes in einer eigenen Zeile. Mit weniger als drei zeigt die Website diesen Teil nicht.
- **Der nächste Sonntag** steht zweimal in der Datei, einmal als Brunch (`::: sunday brunch`) und einmal als gewöhnlicher Sonntag (`::: sunday`). Zu sehen ist immer der, der als Nächstes kommt.
- **Fotos unter „Bauen.“, „Essen.“ und den anderen Worten:** Die Zeile mit dem Foto kommt direkt unter die Zeile mit `###`. Nimm nur ein Foto, das genau dieses Wort zeigt. Fehlt eins, steht das Wort selbst an seiner Stelle, so groß wie seine Spalte. Gibt es nur eins, steht es groß links, und alle drei Worte stehen daneben. Ganz ohne Foto stehen die Worte allein. Im Formular nimmt „Foto weglassen“ ein Foto samt seiner Zeile heraus.
- **Drei Überschriften füllen eine ganze Zeile:** „Sonntag.“, „Menschen.“ und „Gottesdienste.“ Sie haben höchstens 22 Zeichen. Ist eine länger, sagt es das Formular oder der Bau.
- **Handyfotos sind richtig hier.** Nur das Foto im Raum hinter dem Licht steht groß. Alle anderen füllen höchstens ihre Hälfte der Seite, 660 Pixel, und keins muss eine Seite allein tragen. Dafür reicht ein Foto direkt aus dem Handy. Eines aus einem Chat ist zu klein.

### Die Einladung am Ende einer Seite

Fast jede Seite endet mit dem Tag des nächsten Gottesdienstes, „Route“ und „In den Kalender“. Auf der Seite Brunch ist es der nächste Brunch. Feiert ihr einen besonderen Gottesdienst woanders, steht dort „an einem anderen Ort“, und statt „Route“ führt „Wo das ist“ zur Seite Gottesdienst. Die Tage kommen aus `facts.json`, die Worte aus `content/_rahmen.de.md` bei „Einladung“. Reden, Paare, Kinder schützen, Spenden, Impressum und Datenschutz enden ohne Einladung. Welche das sind, steht in `build.mjs`.

### Das Bild, das beim Weiterleiten erscheint

Wer einen Link per WhatsApp oder E-Mail weitergibt, sieht ein Bild. Startseite, Gottesdienst, Brunch, Kinder, Reden und English haben je ein eigenes, alle anderen Seiten zeigen das der Startseite. Auf dem Bild stehen die Worte der Seite selbst: ihre große Überschrift, die Zeile darunter, Uhrzeit und Ort. Ein Tag steht nie darauf, denn das Bild liegt noch wochenlang in einem Chat. Auch kein Foto, solange es keins von euch ist.

Ändern sich diese Worte, die Farben oder die Schrift, passt das Bild nicht mehr. Die Website merkt das von selbst und zeigt bis dahin das Bild der Startseite, auf dem nichts veralten kann. Neue Bilder macht ein Befehl auf einem Rechner mit Playwright:

```
node vorschau.mjs
node build.mjs
```

Was auf den Bildern steht, legt `build/teilen.mjs` fest, die Beschreibung für Menschen, die das Bild nicht sehen, steht in `content/_rahmen.de.md` bei „Vorschaubild“.

### Regeln für Texte

- Wir sagen „du“.
- Uhrzeit, Adresse, Telefon, Termine und Preise nie in den Text tippen, sondern so: `{{gottesdienst.uhrzeit}}`. Alle Platzhalter erklärt `content/FORMAT.txt`.
- LEGO ist eine Marke. Die Veranstaltung heißt **Brunch**, nie „LEGO Brunch“.
- Änderst du eine Seite, dann ändere oben in der Datei auch das Datum bei `updated`.
- Manche Texte sind euer eigener Wortlaut, zum Beispiel zum Kinderschutz und zur Vision. Sie stehen zwischen `::: verbatim` und `:::`. Die Prüfung meldet jede Änderung daran. Ist die Änderung gewollt, steht in der Meldung, was in `check.mjs` einzutragen ist.
- Zwischen `::: fest hilfe` und `:::` steht, worauf sich Menschen verlassen: Hilfe, Schutz von Kindern (`kinderschutz`), Geld (`geld`), Telefon und Postfächer (`kontakt`), Pflichtangaben (`recht`). Das sind immer ganze Abschnitte, von Überschrift zu Überschrift. „Jemand zum Reden“, „Für Paare“, „Kinder“, „Kontakt“ und „Spenden“ sind ganz fest. Auf der Startseite sind es der Satz im Raum hinter dem Licht, unter den trotzdem ein eigenes Foto darf, und die beiden Abschnitte mit den Fragen. Die beiden Zeilen sind auf der Website nicht zu sehen. Im Formular lassen sich diese Stellen nur lesen, und dieselbe Regel gilt auf dem Server. In der Datei änderst du sie wie jeden Text. Danach gehört auf dem Server ein Abgleich dazu (`umzug/BEARBEITEN.md`).
- Angaben, die an einer festen Stelle stehen, zum Beispiel Telefon, Adresse und Postfächer, zeigt das Formular nur an (`readonly` in `admin/js/felder.mjs`). Uhrzeiten und Tage bleiben offen, auch einzelne Preise. Was ganz oben auf den Seiten steht, sucht man dort aus einer Liste aus. Wie lang ein Wert sein darf und was hineinpasst, steht in `admin/js/werte.mjs`. Danach richten sich das Formular und der Server.
- Nach draußen führt ein Link nur, wenn sein Ziel in `content/facts.json` bei `links`, `predigten`, `kontakte` oder `notruf` steht. Sonst hält der Bau an und nennt den Link.

---

## 2. Bauen, prüfen, veröffentlichen

Dafür brauchst du [Node](https://nodejs.org/), Version 22 oder neuer. Sonst muss nichts installiert werden.

```
node build.mjs            baut alle Seiten
node --test check.mjs     prüft alles, dauert einige Minuten
```

Hat `facts.json` oder ein Text einen Fehler, baut das Programm nichts. Es sagt auf Deutsch, in welcher Datei und meist auch in welcher Zeile der Fehler steckt. Beginnt eine Meldung mit „Hinweis“, wird gebaut, aber jemand sollte etwas nachtragen, zum Beispiel neue Brunch-Termine.

Wer an `css/`, an `js/scroll.js` oder am Anfang der Startseite etwas ändert, startet dazu `node --test check-fenster.mjs`. Das öffnet die Website in einem echten Browser. In 16 Fenstergrößen, auch in kleinen und gedrehten, meldet es, wenn sich im ersten Bild Logo, Worte, Datum oder Foto berühren. Dann scrollt es und prüft, was sich bewegt: das Licht über den Fotos, den Wechsel der beiden großen Sätze, die Reihe der Fotos, den Kopf nach dem Neuladen, das Telefon, das jemand dreht, lange Worte, weit gesetzte und doppelt so große Buchstaben und den Notruf im ersten Bild von „Reden“. Dafür muss Playwright mit Chromium installiert sein. Fehlt es, wird die Prüfung übersprungen. Sie dauert etwa zehn Minuten. Wer am Fotofenster des Formulars etwas ändert (`admin/js/foto.mjs`, `licht.mjs`, `ausschnitt.mjs`), startet genauso `node --test check-foto-fenster.mjs`. Das dauert eine halbe Minute.

Die Prüfung findet unter anderem: tote Links, von Hand getippte Angaben, alte Adressen, fehlende Bildbeschreibungen, Verbindungen zu fremden Servern, zu schwere Seiten und Seiten, die nicht zum letzten Bau passen.

**Ansehen:** `npx serve .` starten und die Adresse öffnen, die dort steht. Beim ersten Mal lädt Node dafür ein kleines Programm.

**Veröffentlichen:** alle geänderten Dateien committen und in den Zweig `main` bringen. GitHub Pages zeigt sie nach wenigen Minuten.

### Ändern im Browser, ohne ein Programm

Unter `/admin/` liegt ein Formular für Termine, Texte und Fotos. Es fragt nach Name und Passwort, sagt vor dem Speichern, was nicht stimmt, und zeigt danach, ob alles online ist. Wie man damit umgeht, steht dort unter „So geht’s“. Wer die Website betreut, bekommt nach jeder Änderung eine Notiz, was jetzt anders ist.

**Es ist noch nicht eingeschaltet.** Es braucht einen Server, der die Konten verwaltet und die Seiten nach jeder Änderung baut und prüft. Auf einem Rechner ist das ausprobiert, im Internet noch nicht. `umzug/BEARBEITEN.md` beschreibt die Einrichtung.

Ohne diesen Server gibt es einen zweiten Weg, der noch nicht ausprobiert ist: Wer `umzug/bauen.yml` nach `.github/workflows/bauen.yml` kopiert, lässt GitHub nach jeder Änderung im Ordner `content` und jeden Montag selbst bauen, prüfen und veröffentlichen.

---

## 3. Vom Entwurf zur echten Website

Der Schalter steht in `site.json`:

```json
"entwurf": false
```

Leg ihn erst um, wenn die Gemeinde alle Texte geprüft hat, auch Impressum und Datenschutz. Danach neu bauen. Dann

- verschwindet unten auf jeder Seite und oben im Impressum der Hinweis, dass alles noch ein Entwurf ist,
- dürfen Suchmaschinen die Seiten aufnehmen (`noindex` verschwindet),
- entstehen die Listen aller Seiten für Suchmaschinen (`sitemap.xml`) und für KI-Assistenten (`llms.txt`),
- gilt die Adresse bei `adresse`,
- entstehen kleine Weiterleitungsseiten für die alten Adressen.

Zum Ausprobieren, ohne den Schalter umzulegen: `node build.mjs --live --out=../probe`. In `../probe` liegt dann alles, was der Server braucht, und nichts anderes.

Im selben Schritt:

1. **Datenschutz:** In `facts.json` steht bei `website`, wer die Seiten ausliefert. Beim Umzug auf einen anderen Server ändern, und den Text der Seite noch einmal prüfen lassen.
2. **Das Handout zum Kinderschutz muss an seiner alten Adresse erreichbar bleiben** (mit dem Formular: `/srv/website/dateien`, siehe `umzug/BEARBEITEN.md`)**:** `/wp-content/uploads/2026/04/Handout-Kinderschutz-in-der-Kh3_mit-Gesetzen-2026.docx.pdf`. Es gehört nur auf den Server, nicht in dieses Verzeichnis.
3. **Weiterleitungen** einrichten (Teil 4).
4. In der Google Search Console und in den Bing Webmaster Tools `sitemap.xml` anmelden.
5. **Überall dieselbe Adresse und Uhrzeit.** Suchmaschinen und Assistenten vergleichen, was andere über die Gemeinde schreiben. Einmal nachsehen und berichtigen: das Google-Unternehmensprofil, die Gemeindesuche des Bundes FeG, christliche-gemeinden.eu, christlich-in-pankow.de, das Spendenportal, Instagram und Facebook. Überall: Name, Straße, Uhrzeit am Sonntag und die Adresse der neuen Website.

---

## 4. Alte Adressen

Diese Adressen gibt es schon heute, und sie bleiben: `/`, `/alphakurs/`, `/english/`, `/freizeit/`, `/impressum/`, `/kinder-schuetzen/`, `/kontakt/`, `/predigtarchiv/`, `/spenden/`, `/taufe/`, `/wer-wir-sind/`.

Diese ziehen um:

| Alt | Neu |
|---|---|
| `/alpha-ehe-kurs/` | `/paare/#ehekurs` |
| `/buecher/` | `/kontakt/#wer-antwortet` |
| `/datenschutzerklaerung-2/` | `/datenschutz/` |
| `/ehekurs/` | `/paare/#ehekurs` |
| `/ehekurs-feedback/` | `/paare/#ehekurs` |
| `/en-vision/` | `/english/#about` |
| `/events/` | `/english/` |
| `/freizeit-feedback/` | `/freizeit/` |
| `/getting-in-touch/` | `/english/#contact` |
| `/gottesdienste-predigten/` | `/gottesdienst/` |
| `/infoseite-mitglieder-test/` | `/` |
| `/karow-buch/` | `/gruppen/#karow` |
| `/kleingruppen/` | `/gruppen/` |
| `/lego-brunch/` | `/brunch/` |
| `/mitgestalten-formular/` | `/gruppen/#dazukommen` |
| `/paare-starken/` | `/paare/` |
| `/spenden-home/` | `/spenden/` |
| `/startseite/` | `/` |
| `/willkommen-zu-hause/` | `/` |
| `/wordpress/angebote/` | `/gottesdienst/` |
| `/wordpress/wer-wir-sind/` | `/wer-wir-sind/` |
| `/wp-content/uploads/2019/05/Unsere-Vision-Stand-31.1.2019.docx.pdf` | `/wer-wir-sind/#vision` |

- **Eigener Server (Apache):** Die fertige Datei ist `umzug/weiterleitungen.htaccess`. Sie kommt als `.htaccess` in den Hauptordner der Website.
- **Eigener Server (Caddy, mit dem Formular):** Nichts zu tun. `umzug/server/Caddyfile` holt sich `umzug/weiterleitungen.caddy` und schickt `www.` auf die eine Adresse.
- **GitHub Pages:** Der Bau legt mit `"entwurf": false` für jede alte Seite eine kleine Weiterleitungsseite an. Für das PDF geht das dort nicht.
- Die Liste steht in `umzug/weiterleitungen.json`. Wird etwas ergänzt, danach neu bauen.

---

## 5. Für die Technik

| Datei | Wofür |
|---|---|
| `site.json` | Schalter Entwurf oder echt, Adressen |
| `content/` | Texte und Angaben. `FORMAT.txt` erklärt die Schreibweise |
| `build.mjs`, `build/` | baut die Seiten, ohne fremde Pakete. `build/page.mjs` setzt sie zusammen, die Reihenfolge der Startseite steht dort in einer Liste. `build/naechster.mjs` nennt den nächsten Gottesdienst, `build/bilder.mjs` misst die Fotos, `build/breite.mjs` weiß, wie breit ein großes Wort wird |
| `vorschau.mjs` | macht die Bilder, die beim Weiterleiten eines Links erscheinen (Teil 1) |
| `check.mjs`, `check-angaben.mjs`, `check-formular.mjs`, `check-foto.mjs`, `check-geschlossen.mjs`, `check-notiz.mjs`, `check-server.mjs`, `check-tage.mjs`, `check-fenster.mjs`, `check-foto-fenster.mjs` | die Prüfungen für die Seiten, für Werte und Sätze, für das Formular, für Licht und Ausschnitt der Fotos, für die festen Stellen, für die tägliche Notiz, für das Programm, das veröffentlicht, für jeden Tag vom 30. Dezember bis 25. Januar und für andere Kalender, für das erste Bild in vielen Fenstern und für das Fotofenster im Browser. Jede läuft auch allein, zum Beispiel `node --test check-notiz.mjs`. `check-lesen.mjs` ist keine Prüfung, sondern hilft zweien davon, eine Seite zu lesen |
| `admin/` | das Formular. `editor/` ist Sveltia CMS mit seinen Lizenzen, etwa 4 MB. Keine öffentliche Seite lädt etwas daraus |
| `css/` | Gestaltung, ein Abschnitt je Block. Steht nach dem Bau in jeder Seite |
| `images/` | Fotos, Zeichen, Vorschaubilder. `vorschau.json` merkt sich, welche Worte und welches Licht jedes Vorschaubild zeigt, `beispielbilder.json`, welche Fotos nur Beispiele sind |
| `js/today.js` | wählt den Text, der zum heutigen Datum passt |
| `js/site.js` | Menü, Nummer kopieren, sanftes Erscheinen, Rückweg von English zur passenden deutschen Seite, Hilfe bei sehr großer Schrift. Passt ein langes Wort in einer großen Überschrift nicht auf den Bildschirm, wird sie kleiner |
| `js/scroll.js` | alles, was sich mit dem Scrollen bewegt: das Licht, die Bänder, die Fotoreihe auf breiten Bildschirmen. Lädt GSAP erst, wenn es gebraucht wird |
| `fonts/` | Playfair Display und Inter als kleine Auszüge, mit ihren Lizenzen. In den Auszügen heißen sie „KH3 Serif“ und „KH3 Sans“, weil die Lizenz den Namen Playfair für veränderte Dateien schützt. `umzug/schriften.py` schneidet sie |
| `termine/` | Kalenderdateien, vom Bau erzeugt: eine für jeden Gottesdienst der nächsten Wochen, dazu alle Brunch-Termine, alle besonderen Gottesdienste und die Freizeit |
| `umzug/` | Weiterleitungen, der Server für das Formular und das Programm, das den Editor holt |

- **Kein Kontakt zu fremden Servern**, bis jemand auf einen Link tippt. Keine Cookies, kein Speicher im Browser.
- **Ohne JavaScript und ohne Bewegung** ist jeder Inhalt sichtbar.
- **GSAP** 3.12.5 liegt im eigenen Ordner. Es gilt die kostenlose Standardlizenz von GSAP.
- Ein anderer Tag zum Testen: `node build.mjs --day=2027-05-10 --out=../probe`.

### Die Blöcke

Jeder Abschnitt hat einen Klassennamen und kann später ein WordPress-Block werden.

| Klasse | Block |
|---|---|
| `kh3-bar` | Kopfzeile |
| `kh3-sheet` | Menü |
| `kh3-entrance` | die Eröffnung und der Raum dahinter: Das Licht geht beim Scrollen auf wie eine Tür |
| `kh3-opening` | die drei Worte auf dem Licht, das Zeichen und der nächste Gottesdienst |
| `kh3-room` | der Raum hinter dem Licht: ein großer Satz und, wenn es eins gibt, ein Foto |
| `kh3-coming` | der nächste Gottesdienst unten im Menü |
| `kh3-band` | Band, das sich mit dem Scrollen bewegt |
| `kh3-row` | Reihe mit drei bis sechs Fotos von Menschen, die beim Scrollen vorbeizieht |
| `kh3-sunday` | der nächste Sonntag: „Brunch.“ oder „Sonntag.“, dahinter hochgestellt der Tag. Welcher es ist, weiß die Website von selbst |
| `kh3-steps` | was der Reihe nach oder gleichzeitig passiert: ein Wort, sein Wann, ein Satz und, wenn es eins gibt, ein Foto genau davon |
| `kh3-answer` | eine Frage, die mit einem Wort oder wenigen beantwortet ist: „Ja.“ |
| `kh3-horizon` | ein Satz auf dem Licht, darunter das ganze Zeichen auf der Kante des Papiers und was es heißt |
| `hoch` | ein Wort und hochgestellt dahinter sein Wann. In der Datei ist das eine Zeile mit `^` direkt unter der Überschrift |
| `kh3-questions` | „Vielleicht fragst du dich“ |
| `kh3-services` | Gottesdienste: links die Worte und wer Fragen beantwortet, rechts wann und wo. Mit einem Foto steht dieses rechts, und wann und wo stehen unter den Worten |
| `kh3-large` | ein Satz, groß auf dem Licht |
| `kh3-invite` | Einladung am Ende einer Seite. Ihr Licht kommt aus dem Zeichen in der Fußzeile darunter |
| `kh3-notice` | Hinweis auf einen Ausfall, ganz oben |
| `kh3-letterhead` | Zeile mit Name, Uhrzeit und Adresse |
| `kh3-head` | Kopf einer Seite |
| `kh3-plate` | Foto oder Lichtfeld neben dem Kopf |
| `kh3-section` | Abschnitt: Überschrift links, Text rechts |
| `kh3-short` | mehrere kurze Antworten zwischen feinen Linien |
| `kh3-rows` | Liste zwischen feinen Linien |
| `kh3-reach` | Kontakt an der senkrechten Linie |
| `kh3-account` | Konto mit „Nummer kopieren“ |
| `kh3-prices` | Preistabelle |
| `kh3-button` | Knopf zu einem Formular |
| `kh3-figure`, `kh3-figures` | Foto in einem Abschnitt, mehrere nebeneinander |
| `kh3-verbatim` | Wortlaut der Gemeinde, nicht verändern |
| `kh3-jump` | Sprungliste |
| `kh3-closing` | Ende einer Seite |
| `kh3-next` | der eine nächste Schritt |
| `kh3-also` | „Auch gefragt“ |
| `kh3-foot`, `kh3-pages` | Fußzeile und Liste aller Seiten |
