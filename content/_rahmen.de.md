---
kind: frame
language: de
updated: 2026-12-26
---

# Rahmen aller deutschen Seiten

## Kopf {#kopf}

| Schlüssel | Worte | Ziel |
|---|---|---|
| sprungmarke | Zum Inhalt springen | #inhalt |
| sprache | English | aus "switch" der Seite |
| wort-1 | Gottesdienst | /gottesdienst/ |
| wort-2 | Brunch | /brunch/ |
| wort-3 | Kinder | /kinder/ |
| logo | Kirchehoch3, zur Startseite | / |
| wort-4 | Wer wir sind | /wer-wir-sind/ |
| wort-5 | Kontakt | /kontakt/ |
| menue | Menü | #seiten |
| menue-zu | Schließen | |
| menue-name | Alle Seiten | |
| navigation-name | Hauptseiten | |

## Menü {#menue}

Groß:

- [Gottesdienst](/gottesdienst/)
- [Brunch](/brunch/)
- [Kinder](/kinder/)
- [Wer wir sind](/wer-wir-sind/)
- [Kontakt](/kontakt/)

Klein, links:

- [Jemand zum Reden](/reden/)
- [Für Paare](/paare/)
- [Fragen zum Glauben](/alphakurs/)
- [Taufe](/taufe/)
- [Kinder schützen](/kinder-schuetzen/)

Klein, rechts:

- [Gruppen](/gruppen/)
- [Freizeit](/freizeit/)
- [Predigten](/predigtarchiv/)
- [Spenden](/spenden/)

Am Fuß des Menüs:

**Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}}**
`{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.stadt}}`

::: when ausfall
{{ausfall.datum}}: {{ausfall.um}}kein Gottesdienst
:::

## Fuß {#fuss}

**Kirchehoch3**
Freie evangelische Gemeinde Berlin-Pankow, im Bund Freier evangelischer Gemeinden

`Adresse`
Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}}
{{gemeinde.strasse}}
{{gemeinde.plz}} {{gemeinde.ort}}
[Karte öffnen (Google Maps)]({{anfahrt.karte}})

`Kontakt`
{{kontakte.alles}}
{{gemeinde.telefon}}

`Verbinden`
[Instagram]({{links.instagram}})
[Facebook]({{links.facebook}})
[App im Browser]({{links.app}})

### Alle Seiten {#seiten}

**Sonntag**

- [Gottesdienst](/gottesdienst/)
- [Brunch](/brunch/)
- [Kinder](/kinder/)

**Für dich**

- [Jemand zum Reden](/reden/)
- [Für Paare](/paare/)
- [Ehekurs](/paare/#ehekurs)
- [Fragen zum Glauben](/alphakurs/)
- [Alpha-Kurs](/alphakurs/#alpha)
- [Taufe](/taufe/)

**Dabei sein**

- [Gruppen](/gruppen/)
- [Freizeit](/freizeit/)
- [Predigten](/predigtarchiv/)
- [Spenden](/spenden/)

**Über uns**

- [Wer wir sind](/wer-wir-sind/)
- [Kinder schützen](/kinder-schuetzen/)
- [Kontakt](/kontakt/)
- [English](/english/)

© {Jahr} Kirchehoch3 · [Impressum](/impressum/) · [Datenschutz](/datenschutz/)

## Zeile im Entwurf {#entwurf}

Entwurf, von der Gemeinde noch nicht geprüft. Die gültige Website ist [kirchehoch3.berlin]({{website.adresse}}).

> Sie steht unten auf jeder Seite, solange in site.json "entwurf": true steht. Danach verschwindet sie von selbst.

## Briefkopf {#briefkopf}

full:

Kirchehoch3, Freie evangelische Gemeinde Berlin-Pankow.
Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}}, {{gemeinde.strasse}}.

::: when ausfall
**{{ausfall.datum}}: {{ausfall.um}}kein Gottesdienst**
:::

name:

Kirchehoch3, Freie evangelische Gemeinde Berlin-Pankow

## Hinweisband {#hinweis}

::: when ausfall
Am {{ausfall.datum}} ist {{ausfall.um}}kein Gottesdienst.
::: when danach
`{{danach.datum}}, {{danach.uhrzeit}}: {{danach.name}}`
`{{danach.woanders}}`
::: else
::: when ausfall-weiter
`Auch am {{ausfall.weiterer}} kein Gottesdienst`
::: else
`Danach wieder {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}}`
:::
:::
:::

> Die letzte Zeile gibt es nur, wenn ein besonderer Gottesdienst woanders gefeiert wird. Wo, steht auf der Seite Gottesdienst: Im Rahmen der Seiten stehen nur Tag, Uhrzeit und feste Worte. Im ersten Fall führt das Band zur Seite dieses Termins (Brunch: /brunch/, besonderer Gottesdienst: /gottesdienst/#besondere), sonst zu /gottesdienst/. Ein Termin, der mehr als sieben Tage nach dem Ausfall liegt, steht hier nicht. Sonst sieht es aus, als wäre bis dahin geschlossen.

## Termin in der Eröffnung {#block-termin}

> Drei Zeilen, ein Link. Die dritte Zeile ist `{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}`. Nur wenn ein besonderer Gottesdienst einen eigenen Ort hat, steht dort `an einem anderen Ort`. Das Wort Gottesdienst steht in jeder Lage dabei, damit niemand rät, was um diese Zeit stattfindet. Auf schmalen Geräten bricht die zweite Zeile nach dem Doppelpunkt oder vor „am“ um.

| Lage | Erste Zeile | Zweite Zeile | Ziel |
|---|---|---|---|
| ausgeliefertes HTML | Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} | Am {{ausfall.datum}} {{ausfall.um}}kein Gottesdienst / Brunch-Gottesdienst am {{brunch.kommend}} | /gottesdienst/ |
| Ausfall in höchstens 8 Tagen | Am {{ausfall.datum}} {{ausfall.um}}kein Gottesdienst | dieselbe zweite Zeile wie im Hinweisband | dasselbe Ziel wie im Hinweisband |
| Brunch in höchstens 7 Tagen | {{brunch.kommend}}, {{brunch.uhrzeit}} | Brunch-Gottesdienst | /brunch/ |
| sonst | Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} | Brunch-Gottesdienst am {{brunch.kommend}} | /gottesdienst/ |
| kein Brunch-Termin mehr in der Datei | Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} | Brunch-Gottesdienst am ersten Sonntag im Monat | /gottesdienst/ |
| besonderer Gottesdienst in höchstens 14 Tagen | {{eintrag.datum}}, {{eintrag.uhrzeit}} | {{eintrag.name}} | /gottesdienst/#besondere |

> Treffen mehrere Lagen zugleich zu, gewinnt das früheste Datum. Am selben Tag gewinnt der besondere Gottesdienst. Ein Beispiel: ein Gottesdienst an Heiligabend und ein Ausfall am Sonntag danach. Bis Heiligabend steht hier Heiligabend, danach der Ausfall. Das Hinweisband zeigt den Ausfall schon vorher.

## Kleine Worte {#worte}

| Schlüssel | Worte |
|---|---|
| termin-brunch | Brunch-Gottesdienst |
| anderer-ort | an einem anderen Ort |
| sprungliste | Auf dieser Seite |
| auch-gefragt | Auch gefragt |
| stand | Stand: {{seite.stand}} |
| konto-kopieren | Nummer kopieren |
| konto-kopiert | Kopiert |
| konto-kopieren-geht-nicht | Bitte markiere die Nummer und kopiere sie selbst. |
| konto-inhaber | Inhaber |
| konto-bank | Bank |
| bewegung-aus | Bewegung anhalten |
| bewegung-an | Bewegung starten |
| bilderreihe | Bilderreihe, seitlich zu verschieben |
| foto-eines | Dieses Foto ist von Unsplash und zeigt nicht unsere Gemeinde. |
| foto-eines-davon | Eines dieser Fotos ist von Unsplash und zeigt nicht unsere Gemeinde. |
| foto-einige | Einige dieser Fotos sind von Unsplash und zeigen nicht unsere Gemeinde. |
| nachweis-eines | Das Foto auf {Seiten} stammt von Unsplash (unsplash.com). Es zeigt nicht unsere Gemeinde. |
| nachweis-mehrere | Die Fotos auf {Seiten} stammen von Unsplash (unsplash.com). Sie zeigen nicht unsere Gemeinde. |
| seite-umgezogen-titel | Diese Seite ist umgezogen – Kirchehoch3 |
| seite-umgezogen | Diese Seite ist umgezogen. Du findest sie hier: |

## Vorschaubild {#vorschau}

Bild beim Weiterleiten eines Links, Beschreibung: Das Zeichen von Kirchehoch3, darunter die Worte „Glaube. Liebe. Hoffnung.“

## Kalender und Termindaten {#kalender}

| Schlüssel | Worte |
|---|---|
| brunch-name | Brunch-Gottesdienst |
| brunch-text | Bausteine zum Spielen für die Kinder, gleichzeitig ein Brunch, zu dem alle etwas mitbringen, und gegen Ende Musik und eine kurze Predigt für Kinder. |
| freizeit-name | Himmelfahrt-Freizeit von Kirchehoch3 |
| freizeit-text | Vier gemeinsame Tage außerhalb von Berlin, mit Bibel, Workshops und freien Nachmittagen. |
| kalender-name | Kirchehoch3 |

## So kommst du hin {#block-anfahrt}

**{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}**

Zu uns fahren die Trams {{anfahrt.tram|und}} sowie die Busse {{anfahrt.bus|und}}.
::: slot tuer
::: else
Du brauchst einen Weg ohne Stufen oder kommst mit Kinderwagen? Frag uns, wie der Eingang ist: {{gemeinde.telefon}} oder {{kontakte.alles}}.
:::

[Route öffnen (Google Maps)]({{anfahrt.karte}})
[Verbindung suchen (bvg.de)]({{anfahrt.bvg}})

> Linien und Eingang stehen mit Absicht in einem Absatz. Programme, die nur die Sätze einer Seite lesen, lassen einzelne Zeilen mit Linien weg.

> Platz für ein eigenes Foto auf den Seiten Kontakt und Gottesdienst: der Eingang, so wie man ihn von der Straße aus sieht. Beschreibung dann: Der Eingang, von der Straße aus gesehen. Woran man ihn erkennt, gehört dazu (Farbe der Tür, Schild).
