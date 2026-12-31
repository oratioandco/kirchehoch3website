---
kind: frame
language: de
updated: 2026-12-29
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
- [Impressum](/impressum/)

> Am Fuß des Menüs steht der nächste Gottesdienst, derselbe wie in der Eröffnung.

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

`Mehr von uns`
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

::: when anders
Am {{anders.datum}} feiern wir um {{anders.uhrzeit}} Gottesdienst {{anders.woanders}}.
`{{anders.name}}`
:::

> Das zweite Band steht da, solange bei einem besonderen Gottesdienst an einem Sonntag noch nicht feststeht, ob es zur gewöhnlichen Uhrzeit auch einen gibt (facts.json, sonntag). Es sagt nur, was sicher ist, und führt zur Seite Gottesdienst. Dort steht, wen man fragen kann.

> Im ersten Band gibt es die letzte Zeile nur, wenn ein besonderer Gottesdienst woanders gefeiert wird. Wo, steht auf der Seite Gottesdienst: Im Rahmen der Seiten stehen nur Tag, Uhrzeit und feste Worte. Im ersten Fall führt das Band zur Seite dieses Termins (Brunch: /brunch/, besonderer Gottesdienst: /gottesdienst/#besondere), sonst zu /gottesdienst/. Ein Termin, der mehr als sieben Tage nach dem Ausfall liegt, steht hier nicht. Sonst sieht es aus, als wäre bis dahin geschlossen.

## Der nächste Gottesdienst {#block-termin}

> Steht in der Eröffnung und am Fuß des Menüs, als ein Link, und wechselt von selbst: drei Stunden nach dem Beginn eines Gottesdienstes steht dort der nächste. Ein ausgefallener Sonntag wird übersprungen. Fällt der nächste Sonntag aus und sind es bis dahin höchstens 8 Tage, steht zuerst das dort. Der Wochentag steht immer dabei, das Jahr nicht. `{{eintrag.platz}}` ist unsere Straße, nur bei einem besonderen Gottesdienst mit eigenem Ort steht dort `an einem anderen Ort`. Wo das ist, steht auf der Seite Gottesdienst, und dorthin führt die Zeile.

| Lage | Erste Zeile | Zweite Zeile |
|---|---|---|
| naechster | {{eintrag.wann}} | {{eintrag.name}}, {{eintrag.platz}} |
| dazu | {{eintrag.wann}}: {{eintrag.name}}, {{eintrag.platz}} | |
| ausfall | Am {{ausfall.datum}} {{ausfall.um}}kein Gottesdienst | dieselbe zweite Zeile wie im Hinweisband |
| ohne-datum | Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} | {{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}} / Am {{ausfall.datum}} {{ausfall.um}}kein Gottesdienst / Brunch-Gottesdienst am {{brunch.kommend}} |

> „dazu“ ist eine dritte Zeile: ein besonderer Gottesdienst, der in höchstens 14 Tagen kommt, aber nicht der nächste ist. Auch dort steht immer der Ort dabei. „ohne-datum“ liest, wer kein JavaScript hat, zum Beispiel eine Suchmaschine: nur, was über Monate wahr bleibt, und darunter mit ihrem Datum die Tage, an denen etwas anders ist.

## Einladung am Ende der Seite {#einladung}

> Steht am Ende jeder Seite, die einlädt, und nennt denselben Gottesdienst wie die Eröffnung, auf der Seite Brunch den nächsten Brunch. Auf den Seiten für schwere Momente, bei den Spenden und auf den rechtlichen Seiten steht sie nicht. „woanders“ steht statt „route“, wenn ein besonderer Gottesdienst einen eigenen Ort hat: Der Knopf führt dann zur Seite Gottesdienst.

| Schlüssel | Worte |
|---|---|
| tag | Sonntag |
| gottesdienst | {{eintrag.zeit}}, {{eintrag.platz}}. Du kannst einfach kommen. |
| brunch | {{eintrag.name}}, {{eintrag.zeit}}, {{eintrag.platz}}. Komm, wie du bist. |
| besonderer | {{eintrag.name}}, {{eintrag.zeit}}, {{eintrag.platz}}. Du kannst einfach kommen. |
| ohne-datum | {{gottesdienst.tag\|gross}} um {{gottesdienst.uhrzeit}}, {{gemeinde.strasse}}. Du kannst einfach kommen. |
| route | Route |
| woanders | Wo das ist |
| kalender | In den Kalender |

## Kleine Worte {#worte}

| Schlüssel | Worte |
|---|---|
| termin-usual | Gottesdienst |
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
| bilderreihe | Bilderreihe, seitlich zu verschieben |
| foto-eines | Dieses Foto ist von Unsplash und zeigt nicht unsere Gemeinde. |
| foto-eines-davon | Eines dieser Fotos ist von Unsplash und zeigt nicht unsere Gemeinde. |
| foto-einige | Einige dieser Fotos sind von Unsplash und zeigen nicht unsere Gemeinde. |
| nachweis-eines | Das Foto auf {Seiten} stammt von Unsplash (unsplash.com). Es zeigt nicht unsere Gemeinde. |
| nachweis-mehrere | Die Fotos auf {Seiten} stammen von Unsplash (unsplash.com). Sie zeigen nicht unsere Gemeinde. |
| seite-umgezogen-titel | Diese Seite ist umgezogen – Kirchehoch3 |
| seite-umgezogen | Diese Seite ist umgezogen. Du findest sie hier: |

## Vorschaubild {#vorschau}

Bild beim Weiterleiten eines Links, Beschreibung: Die Worte „{Worte}“, darunter das Logo von Kirchehoch3 und „{Angabe}“.

## Kalender und Termindaten {#kalender}

| Schlüssel | Worte |
|---|---|
| gottesdienst-name | Gottesdienst |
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
Du kommst mit Rollstuhl, Rollator oder Kinderwagen? Frag uns, ob der Weg ohne Stufen geht: {{gemeinde.telefon}} oder {{kontakte.alles}}.
:::

[Route mit Bus und Tram (Google Maps)]({{anfahrt.route}})
[Verbindung suchen (bvg.de)]({{anfahrt.bvg}})

> Linien und Eingang stehen mit Absicht in einem Absatz. Programme, die nur die Sätze einer Seite lesen, lassen einzelne Zeilen mit Linien weg.

> Platz für ein eigenes Foto auf den Seiten Kontakt und Gottesdienst: der Eingang, so wie man ihn von der Straße aus sieht. Beschreibung dann: Der Eingang, von der Straße aus gesehen. Woran man ihn erkennt, gehört dazu (Farbe der Tür, Schild).
