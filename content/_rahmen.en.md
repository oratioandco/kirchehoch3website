---
kind: frame
language: en
updated: 2026-12-26
---

# Frame of the English page

## Header {#kopf}

| key | words | target |
|---|---|---|
| sprungmarke | Skip to content | #inhalt |
| sprache | Deutsch | / |
| wort-1 | Sunday | #sunday |
| wort-2 | Brunch | #brunch |
| wort-3 | Children | #children |
| logo | Kirchehoch3, to the start page (in German) | / |
| wort-4 | Who we are | #about |
| wort-5 | Contact | #contact |
| menue | Menu | #seiten |
| menue-zu | Close | |
| menue-name | All sections | |
| navigation-name | Main sections | |

## Menu {#menue}

Large:

- [Sunday](#sunday)
- [Brunch](#brunch)
- [Children](#children)
- [Who we are](#about)
- [Contact](#contact)

Small:

- [Someone to talk to](#talk)
- [Couples](#couples)
- [During the week](#week)
- [Getting here](#getting-here)
- [Has someone harmed you?](#worried)
- [All pages in German](/)

At the foot of the menu:

**Service: {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}}**
`{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.stadt}}`

::: when ausfall
{{ausfall.datum}}: no service{{ausfall.um}}
:::

## Foot {#fuss}

**Kirchehoch3**
Free Evangelical Church in Berlin-Pankow

`Address`
Service: {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}}
{{gemeinde.strasse}}
{{gemeinde.plz}} {{gemeinde.ort}}
[Open map (Google Maps)]({{anfahrt.karte}})

`Contact`
{{kontakte.alles}}
{{gemeinde.telefon}}

`Follow us`
[Instagram]({{links.instagram}})
[Facebook]({{links.facebook}})
[App in your browser]({{links.app}})

### On this page {#seiten}

- [Will I understand it?](#language)
- [Sunday](#sunday)
- [Children](#children)
- [Brunch](#brunch)
- [Getting here](#getting-here)
- [Someone to talk to](#talk)
- [Couples](#couples)
- [During the week](#week)
- [Has someone harmed you?](#worried)
- [Who we are](#about)
- [Contact](#contact)
- [All pages in German](/)

© {Year} Kirchehoch3 · [Impressum (legal notice, in German)](/impressum/) · [Datenschutz (privacy, in German)](/datenschutz/)

## Line of the draft {#entwurf}

Draft, not yet reviewed by the church. The official website is [kirchehoch3.berlin]({{website.adresse}}).

## Notice {#hinweis}

::: when ausfall
There is no service{{ausfall.um}} on {{ausfall.datum}}.
::: when danach
`{{danach.datum}}, {{danach.uhrzeit}}: {{danach.name}}`
`{{danach.woanders}}`
::: else
::: when ausfall-weiter
`No service on {{ausfall.weiterer}} either`
::: else
`After that, {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}} as usual`
:::
:::
:::

> In the first case the band leads to #brunch or to the special services under #sunday, otherwise to #sunday.

## Small words {#worte}

| key | words |
|---|---|
| termin-brunch | brunch service |
| anderer-ort | in another place |
| sprungliste | Quick links |
| stand | Last updated: {{seite.stand}} |

## Preview picture {#vorschau}

Description of the picture that appears when a link is forwarded: The sign of Kirchehoch3 with the words “Glaube. Liebe. Hoffnung.” (faith, love, hope) below it.
