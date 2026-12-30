---
path: /gottesdienst/
language: de
title: "Gottesdienst {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} in Berlin-Pankow – Kirchehoch3"
description: "Kirchehoch3 feiert {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} Gottesdienst in der {{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}. So läuft ein Sonntag ab, und so kommst du hin."
updated: 2026-12-30
area: /gottesdienst/
letterhead: none
notice: true
switch: /english/#sunday
show_date: true
---

# Gottesdienst.
^ sonntags
*Kann ich einfach kommen?*

Ja, du kannst einfach kommen, auch wenn du kein Christ bist oder zum ersten Mal eine Kirche besuchst. Kirchehoch3 feiert {{gottesdienst.tag}} um {{gottesdienst.uhrzeit}} Gottesdienst in der {{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}.

::: when gast /gottesdienst/
**{{gast.text}}.**
:::

::: jump
- [So läuft ein Sonntag ab](#ablauf)
- [So kommst du hin](#anfahrt)
:::

::: plate both
*{{gottesdienst.uhrzeit}}, {{gemeinde.strasse}}*
`{{gemeinde.plz}} {{gemeinde.ort}}`

::: when naechster brunch
[Am {{eintrag.tag}}: {{eintrag.name}}](/brunch/)
:::

::: when naechster special
[Am {{eintrag.tag}}, {{eintrag.zeit}}: {{eintrag.name}}, {{eintrag.platz}}](#besondere)
:::
:::

> Ist der nächste Gottesdienst ein Brunch oder ein besonderer, steht das von selbst als letzte Zeile unter der Adresse.

::: when besondere-kommt
## Besondere Gottesdienste {#besondere}

::: rows days
::: each besondere_gottesdienste
### {{eintrag.datum}}
**{{eintrag.name}}**
`{{eintrag.uhrzeit}}`
`{{eintrag.ort}}`

{{eintrag.text}}

::: when eintrag-offen
Ob an diesem Tag auch um {{gottesdienst.uhrzeit}} in der {{gemeinde.strasse}} Gottesdienst ist, sagen wir dir gern: {{gemeinde.telefon}} oder {{kontakte.alles}}.
:::

:::
:::

[In den Kalender übernehmen (Datei)](/termine/besondere.ics)
:::

## So läuft ein Sonntag ab {#ablauf}

::: each ausfaelle spaeter
`{{eintrag.datum}}: {{eintrag.um}}kein Gottesdienst`

:::

> Der nächste Ausfall steht im Band ganz oben. Hier stehen nur die, die noch weiter weg sind.

::: when brunch-kommt
Am ersten Sonntag im Monat feiern wir um {{brunch.uhrzeit}} [Brunch-Gottesdienst](/brunch/), am selben Ort. Da läuft der Vormittag anders. Der nächste Brunch ist am {{brunch.kommend}}. An allen anderen Sonntagen gehört das hier dazu:
::: else
Am ersten Sonntag im Monat feiern wir um {{brunch.uhrzeit}} [Brunch-Gottesdienst](/brunch/), am selben Ort. Da läuft der Vormittag anders. An allen anderen Sonntagen gehört das hier dazu:
:::

::: rows large
### Lieder
`Im Gottesdienst`
Wir machen Musik und singen Lieder, die Gott loben.

### Predigt
`Im Gottesdienst`
Jemand spricht darüber, was die Bibel mit unserem Leben heute zu tun hat.

### Abendmahl
`Mindestens einmal im Monat`
Wir teilen Brot und Kelch, wie Jesus es am Abend vor seinem Tod mit seinen Freunden getan hat, und erinnern uns so an ihn.

### Gebet und Segen
`Danach, wenn du möchtest`
Du sagst, was dich beschäftigt, und jemand betet mit dir. Segen heißt: Jemand spricht dir Gutes von Gott zu.

### Kaffee
`Danach`
Wir trinken ihn im Stehen. Du kannst das Gehörte in Ruhe verdauen oder jemanden kennenlernen.

::: slot buechertisch
:::
:::

## Muss ich mitmachen? {#mitmachen}

**Nein.**
Es geht entspannt und ungezwungen zu, und du kannst einfach dabeisitzen und zuhören. Auch Abendmahl und Gebet sind Angebote. Zum Abendmahl sind alle eingeladen, die verbindlich mit Jesus Christus leben möchten. Wenn das für dich nicht passt oder du dir nicht sicher bist, musst du nichts nehmen. Du bist genauso willkommen.

Der Gottesdienst von Kirchehoch3 in Pankow ist offen für alle, die neu sind, zweifeln oder Gott suchen. Komm allein, zu zweit oder mit deinen Kindern.

> Platz für ein eigenes Foto: ein Sonntag in unserem Raum, von hinten gesehen, bei Tageslicht. Es steht links unter der Frage. Beschreibung dann zum Beispiel: Menschen sitzen in Reihen, vorn steht jemand am Mikrofon.

::: slot sprache
:::

::: slot dauer_kollekte
::: else
Wenn du vorher wissen möchtest, wie lange der Gottesdienst dauert oder ob Geld gesammelt wird, ruf an oder schreib uns: {{gemeinde.telefon}} oder {{kontakte.alles}}.
:::

::: fest kinderschutz
## Und die Kinder? {#kinder}

Während des Gottesdienstes haben die Kinder ihr eigenes Programm, mit qualifizierter Betreuung. Beim Brunch spielen sie mit Bausteinen. [Mehr für Eltern](/kinder/)
:::

## Kann ich vorher reinhören? {#predigten}

Die meisten Predigten nehmen wir auf. [Hör dir eine der letzten drei an](/predigtarchiv/)

## So kommst du hin {#anfahrt}

{{block.anfahrt}}

::: also-asked
- [Was machen meine Kinder?](/kinder/)
- [Was passiert beim Brunch?](/brunch/)
:::
