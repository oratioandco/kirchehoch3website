---
path: /freizeit/
language: de
title: "Himmelfahrt-Freizeit vom {{freizeit.beginn|tag}} bis {{freizeit.ende}} – Kirchehoch3"
description: "Himmelfahrt-Freizeit von Kirchehoch3 aus Berlin-Pankow: {{freizeit.beginn|tag}} bis {{freizeit.ende}} im {{freizeit.haus}} in Wünsdorf, mit Bibel, Workshops und freien Nachmittagen."
updated: 2026-12-26
area: ""
letterhead: full
notice: false
switch: /english/
show_date: true
---

# Freizeit.
`{{freizeit.beginn|tag}} bis {{freizeit.ende}}, Wünsdorf`

::: when freizeit-vorbei
Die Himmelfahrt-Freizeit von Kirchehoch3 vom {{freizeit.beginn|tag}} bis {{freizeit.ende}} ist vorbei. Nach der nächsten kannst du unter {{kontakte.alles}} fragen.
::: else
::: when fruehpreis
Vom {{freizeit.beginn|tag}} bis {{freizeit.ende}} fährt Kirchehoch3 über Himmelfahrt ins {{freizeit.haus}} nach Wünsdorf: vier Tage zusammen, außerhalb von Berlin. Erwachsene zahlen als Frühbucher ab {{freizeit.preise.mehrbett_gemeinschaftsbad.frueh}} Euro, Kinder von 2 bis 5 Jahren {{freizeit.preise.kinder_2_bis_5.frueh}} Euro. Diese Preise gelten bis {{freizeit.fruehpreis_bis}}. Anmelden kannst du dich ab {{freizeit.anmeldung_ab}}.
::: else
Vom {{freizeit.beginn|tag}} bis {{freizeit.ende}} fährt Kirchehoch3 über Himmelfahrt ins {{freizeit.haus}} nach Wünsdorf: vier Tage zusammen, außerhalb von Berlin. Erwachsene zahlen ab {{freizeit.preise.mehrbett_gemeinschaftsbad.spaeter}} Euro, Kinder von 2 bis 5 Jahren {{freizeit.preise.kinder_2_bis_5.spaeter}} Euro.
:::
:::

::: when freizeit-vorbei
::: else
::: jump
- [Preise](#preise)
- [Anmelden und bezahlen](#anmelden)
- [Was wir vorhaben](#programm)
- [Hinkommen](#anreise)
:::
:::

![Viele Hände liegen nebeneinander auf einem Baumstamm.](1527525443983-6e60c75fff46)

::: photo-note
Dieses Foto ist von Unsplash und zeigt nicht unsere Gemeinde.
:::

> Zuerst durch ein eigenes Foto von einer Freizeit ersetzen, auf dem niemand zu erkennen ist, der nicht zugestimmt hat.

::: when freizeit-vorbei
::: else
::: fest geld
## Was kostet das? {#preise}

Im Preis enthalten sind drei Nächte und das Essen: Abendessen am {{freizeit.beginn|wochentag}}, alle Mahlzeiten am Freitag und Samstag, Frühstück am {{freizeit.ende|wochentag}}.

| Pro Person | Frühbucher, bis {{freizeit.fruehpreis_bis}} | ab {{freizeit.spaeter_ab}} |
|---|---|---|
| Einzelzimmer mit Bad | {{freizeit.preise.einzelzimmer.frueh}} Euro | {{freizeit.preise.einzelzimmer.spaeter}} Euro |
| Mehrbettzimmer mit Bad | {{freizeit.preise.mehrbett_eigenes_bad.frueh}} Euro | {{freizeit.preise.mehrbett_eigenes_bad.spaeter}} Euro |
| Mehrbettzimmer mit Gemeinschaftsbad | {{freizeit.preise.mehrbett_gemeinschaftsbad.frueh}} Euro | {{freizeit.preise.mehrbett_gemeinschaftsbad.spaeter}} Euro |
| Ermäßigt, 6 bis 18 Jahre | {{freizeit.preise.kinder_6_bis_18.frueh}} Euro | {{freizeit.preise.kinder_6_bis_18.spaeter}} Euro |
| Ermäßigt, 2 bis 5 Jahre | {{freizeit.preise.kinder_2_bis_5.frueh}} Euro | {{freizeit.preise.kinder_2_bis_5.spaeter}} Euro |
| Kinder bis 2 Jahre | frei | frei |

Dein Kind ist gerade 2? Dann frag uns, welcher Preis gilt. Für Familien ist auf Anfrage auch eine Förderung möglich: {{kontakte.alles}}.

::: when fruehpreis
**Ein Beispiel:** Zwei Erwachsene im Mehrbettzimmer mit Bad und zwei Kinder von 4 und 8 Jahren zahlen zum Frühbucherpreis zusammen {{freizeit.beispiel.frueh.summe}} Euro. Die Hälfte, {{freizeit.beispiel.frueh.anzahlung}} Euro, überweist ihr als Anzahlung.
::: else
**Ein Beispiel:** Zwei Erwachsene im Mehrbettzimmer mit Bad und zwei Kinder von 4 und 8 Jahren zahlen zusammen {{freizeit.beispiel.spaeter.summe}} Euro. Die Hälfte, {{freizeit.beispiel.spaeter.anzahlung}} Euro, überweist ihr als Anzahlung.
:::

## Anmelden und bezahlen {#anmelden}

::: button
[Zum Anmeldeformular]({{links.freizeitformular}})
Anmeldung ab {{freizeit.anmeldung_ab}}. Öffnet ein Formular bei Microsoft Forms.
:::

1. Du füllst das [Formular]({{links.freizeitformular}}) aus.
2. Du überweist die Hälfte des Preises. Sobald das Geld da ist, bist du verbindlich angemeldet.
3. Du überweist den Rest so, dass er spätestens am {{freizeit.bezahlt_bis}} auf dem Konto ist.

::: account veranstaltungen
:::

Wenn du dich wieder abmeldest, können Stornogebühren anfallen. Wir empfehlen dir dringend eine Reiserücktrittsversicherung.
:::

## Was habt ihr vor? {#programm}

Wir reden über Texte aus der Bibel, beten, singen und feiern Gottesdienst. Dazu gibt es Workshops. Mindestens die Nachmittage sind frei: zum Kennenlernen, für Ausflüge oder für den See in der Nähe.

## Wie kommen wir hin? {#anreise}

**{{freizeit.haus}}**
{{freizeit.haus_strasse}}
{{freizeit.haus_ort}}
[Website des Hauses (helmut-gollwitzer-haus.de)]({{links.freizeithaus}})

**Mit der Bahn:** Regionalexpress bis Wünsdorf-Waldstadt, dann ein Kilometer zu Fuß. Wenn du dich vorher mit uns absprichst, kannst du dich abholen lassen.

**Mit dem Auto:** Auf der B96 nach Süden bis Wünsdorf, dort in die Chausseestraße abbiegen und auf der Hauptstraße den Schildern Richtung Sperenberg folgen, bis zum Haus.

**{{freizeit.beginn|wochentag}}, {{freizeit.beginn}}:** Sei bitte bis {{freizeit.anreise_bis}} da. Als Erstes essen wir zusammen zu Abend.

**{{freizeit.ende|wochentag}}, {{freizeit.ende}}:** Nach dem Abschlussgottesdienst fahren wir gegen {{freizeit.abreise_gegen}} nach Hause. Ein Mittagessen kannst du auf Anfrage dazubuchen.

[In den Kalender übernehmen (Datei)](/termine/freizeit.ics)

::: next-step
Fragen zur Anmeldung beantworten wir hier:
{{kontakte.alles}}
:::
:::

::: also-asked
- [Welche Gruppen gibt es unter der Woche?](/gruppen/)
:::
