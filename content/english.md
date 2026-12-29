---
path: /english/
language: en
title: "Church in Berlin-Pankow, {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}} – Kirchehoch3"
description: "Kirchehoch3 is a Free Evangelical Church in Berlin-Pankow. Our service is on {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}} at {{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.stadt}}."
updated: 2026-12-29
area: ""
letterhead: none
notice: true
switch: /
show_date: true
---

# Welcome.
*Can I just come?*

Kirchehoch3 is a Free Evangelical Church in Berlin-Pankow. Our service is on {{gottesdienst.tag}} at {{gottesdienst.uhrzeit}} at {{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.stadt}}. You can just come as you are, whether you are a Christian or not.

::: jump
- [What happens on a Sunday](#sunday)
- [Children](#children)
- [Brunch](#brunch)
- [Getting here](#getting-here)
- [Someone to talk to](#talk)
- [Has someone harmed you?](#worried)
:::

::: plate rose
*{{gottesdienst.tag|gross}}, {{gottesdienst.uhrzeit}}*
`{{gemeinde.strasse}}`
`{{gemeinde.plz}} {{gemeinde.ort}}`
:::

::: fest kontakt
## Will I understand it? {#language}

::: slot sprache
::: else
Ask us before you come how much English you will hear and whether anyone can translate: {{kontakte.alles}}. You can write in English. You are welcome either way.
:::

This page is in English. The rest of our website is in German.
:::

## What happens on a Sunday? {#sunday}

On the first Sunday of the month we have our [brunch service](#brunch), at {{brunch.uhrzeit}} in the same place. The other Sundays are relaxed and informal. This is what happens:

::: rows
### Songs
`During the service`
We make music and sing songs that praise God.

### Sermon
`During the service`
Someone talks about what the Bible has to do with our lives today. [Recordings of our sermons (page in German)](/predigtarchiv/)

### Communion
`At least once a month`
We share bread and the cup, as Jesus did with his friends on the evening before he died, and so we remember him. Everyone who wants to live a committed life with Jesus Christ is invited. If that is not for you, or you are not sure, you do not have to take anything. You are just as welcome.

### Prayer and blessing
`Afterwards, if you like`
You say what is on your mind. Someone prays with you.

### Coffee
`Afterwards`
We drink it standing up. Take your time, or get to know someone.
:::

::: each ausfaelle spaeter
`{{eintrag.datum}}: no service{{eintrag.um}}`

:::

::: when besondere-kommt
`Special services`

::: rows
::: each besondere_gottesdienste
### {{eintrag.name}}
`{{eintrag.datum}}, {{eintrag.uhrzeit}}`
`{{eintrag.woanders}}`

:::
:::

[Where it is, and more about it (in German)](/gottesdienst/#besondere)
:::

::: fest kinderschutz
## What about my children? {#children}

During the service, children have their own program with qualified care.

::: slot kinder_alter
::: else
You can just come. If you would like to know first which ages it is for and whether you can stay with your child, ask us: {{gemeinde.telefon}} or {{kontakte.alles}}.
:::

On the first Sunday of the month, at the [brunch service](#brunch), there are thousands of bricks for them to play with, and a short sermon for children.

::: slot kinder_brunch
::: else
Ask us whether the children’s program runs on that morning too: {{gemeinde.telefon}} or {{kontakte.alles}}.
:::

Everyone who works with us signs a code of conduct. Everyone also shows an enhanced police record check (erweitertes Führungszeugnis) to one of our two contact people for child protection, {{personen.vertrauen}}.

::: contact
**If someone has harmed you or a child**
[In danger right now? Call the police: {{notruf.polizei}}](tel:{{notruf.polizei}})
{{kontakte.kinderschutz}}
[Help from outside our church (nina-info.de)]({{links.nina}})
:::

[Who reads your email, and what you can do](#worried)
:::

::: fest kontakt
## What is the brunch? {#brunch}

On the first Sunday of the month our service is a brunch, at {{brunch.uhrzeit}} at {{gemeinde.strasse}}.
::: when brunch-kommt
The next dates: {{brunch.termine|und}}.
:::
There are thousands of LEGO® bricks for children to play with. At the same time we have a potluck brunch, which means that everyone brings something to eat. Towards the end there is a short time of worship and a short sermon for children.

Grown-ups may build too, and stories from the Bible are recreated with the bricks. What matters most to us is that people get to know each other and talk.

::: slot brunch_praktisch
::: else
Come just as you are. Ask us whether you should bring food when you are here for the first time, whether to sign up, whether it costs anything and how long it takes: {{gemeinde.telefon}} or {{kontakte.alles}}.
:::

## Getting here {#getting-here}

**{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}**

Trams {{anfahrt.tram|und}} and buses {{anfahrt.bus|und}} bring you here.
::: slot tuer
::: else
Do you need step-free access, or are you coming with a stroller? Ask us what the entrance is like: {{gemeinde.telefon}} or {{kontakte.alles}}.
:::

[Open route (Google Maps)]({{anfahrt.karte}})
[Find a connection (bvg.de)]({{anfahrt.bvg}})
:::

::: fest hilfe
## Is there someone I can talk to? {#talk}

::: slot nachts
:::

Yes, with someone who works in our church. Write us one sentence, and we will arrange a time: {{kontakte.alles}}.

It may be a while before we answer, especially at night. **If you cannot go on, or are thinking of ending your life, do not wait for us. Call the emergency number.**
[Emergency number: {{notruf.rettung}}](tel:{{notruf.rettung}})

::: slot reden_vertraulich
::: else
Your email goes to our general mailbox. That is one more reason why one sentence is enough.
:::

The Alpha course is for talking about faith with others, whether you believe or not: {{kurse.alpha.treffen}} sessions about life’s big questions, each with a film, a few thoughts and conversation.
::: when alpha-termin
The next one starts on {{kurse.alpha.beginn}} at {{kurse.alpha.uhrzeit}}. You will find the place on our [Alpha course page (in German)](/alphakurs/#alpha).
::: else
::: when alpha-wann
The next one is {{kurse.alpha.wann}}.
:::
:::
Ask us whether you can take part in English, and what it costs: {{kontakte.alpha}}.

## Can someone help us as a couple? {#couples}

At Kirchehoch3 you can get counseling as a couple, before the wedding and after it, with or without a church background. You talk with {{personen.paarberatung_1}} or with {{personen.paarberatung_2}}. Lin counsels couples and individuals in German and Chinese, {{beratung.lin_kurz}}. When Lin prepares couples for marriage, the Christian faith plays a central part. Ask in your first email whether you can talk in English and what it costs.

::: contact
**{{personen.paarberatung_1}}**
{{kontakte.heimlich}}
**{{personen.paarberatung_2}} (German and Chinese)**
{{kontakte.lin}}
:::

**Are you afraid of your partner?** Then talking together is not the first step. Get help for yourself first. You can also [talk to one of us on your own](#talk). If you are in danger, call the police.
[Call the police: {{notruf.polizei}}](tel:{{notruf.polizei}})

::: slot gewalt
:::

The marriage course runs over {{kurse.ehekurs.abende}} evenings. You eat together and have time to talk as a couple. You do not have to be married.

::: when ehekurs-termin
It starts on {{kurse.ehekurs.beginn}}. Sign up: {{kontakte.ehekurs}}.
::: else
There is no date yet. Write to {{kontakte.ehekurs}} if you would like to join.
:::

## During the week {#week}

We also meet in small groups, in someone’s home or online. Teenagers have their own. Ask which one could suit you: {{kontakte.gruppen}}.
:::

::: fest kinderschutz
## Has someone harmed you or a child? {#worried}

**Is someone in danger right now? Call the police first.**
[Call the police: {{notruf.polizei}}](tel:{{notruf.polizei}})

Write to our contact people for child protection, {{personen.vertrauen}}: {{kontakte.kinderschutz}}. Your email reaches both of them. You can also write if you are afraid that someone is harming a child. A suspicion is enough.

::: slot vertrauen_telefon
:::

**Are you a child or a teenager?** What happened is not your fault. You may talk about it, even if someone told you to keep it secret. Write to us, or show this page to an adult you trust.

**Is it about one of our two contact people?** Then do not write to this address. Go straight to N.I.N.A. e. V., which offers help and advice in cases of abuse: [nina-info.de]({{links.nina}}). You can also do that if you would rather talk to someone who does not know us, or if it is about someone who leads this church.

::: slot hilfetelefon
:::

::: when vertrauen-telefon-fehlt
Phone numbers will follow here. Until then, you will find both on the first page of our [handout (PDF in German)]({{links.handout_kinderschutz}}).
:::
:::

## Who we are {#about}

Kirchehoch3 is German for “church to the third power”. Faith, love and hope are at our center and hold us together. We want to make room for every person, to meet one another and God. And we trust in the triune God, who became man in Jesus Christ. Triune means: Father, Son and Holy Spirit are one God.

We have been a church in Pankow since {{gemeinde.seit}}. We belong to the federation of Free Evangelical Churches in Germany (Bund FeG), are independent of the state and do not collect church tax. We work together with Christians from other churches, for example in the [Ökumenischer Rat Berlin-Brandenburg (oerbb.de)]({{links.oekumenischer_rat}}) and with [Gemeinsam für Berlin (gfberlin.de)]({{links.gemeinsam_fuer_berlin}}). We chose the name Kirchehoch3 in 2018, and we have met at {{gemeinde.strasse}} since {{gemeinde.dort_seit}}.

We baptize people who believe in Jesus themselves. We do not baptize infants, but we gladly bless them and their parents. Every person should decide for themselves what they believe in.

::: verbatim
*Discover faith, follow Jesus, spread hope.*

**A hope-giving church for Pankow, Berlin, and the world.**

We’re a colorful and diverse church where the Good News of Jesus Christ lies at the center point. Jesus is the one who renews and shapes our lives. We welcome people from all backgrounds. We create space to encounter one another and God.

We live out a church culture that’s one of healing. We experience God’s power in everyday situations and share our faith with others. We do our best to practice Jesus’ culture of love and grace in all areas of life and are on God’s mission in the world.

As we’re moved by him, we serve those around us, seek the best for our neighborhood and city of Berlin, and plant new churches of hope.

We believe that Jesus Christ came to this world to make it possible for every individual to get to know him and have a relationship with him. He wants to give new life! God’s love is for every person, his power can be experienced by all, and his peace (“Shalom”) changes the world. This liberating message of the Bible makes life worth living and brings wholeness and excitement to our journey. Through inspirational church services, in-person small groups and mutual support, we desire to share what it is that inspires us.
:::

::: fest kontakt
## Contact {#contact}

{{gemeinde.telefon}}
{{kontakte.alles}}

Short-notice changes are in our app: [open it in your browser (communiapp.de)]({{links.app}}).

::: next-step
Tell us in English when you would like to come.
{{kontakte.alles}}
:::

LEGO® is a trademark of the LEGO Group of companies which does not sponsor, authorize or endorse this offer.
:::
