// What the form asks for, in the order in which it is needed. The tabs of "Termine und Angaben" are parts of content/facts.json.

const f = (name, label, more = {}) => ({ name, label, widget: 'string', ...more });
const date = (name, label, more = {}) => ({ name, label, widget: 'datetime', type: 'date', format: 'YYYY-MM-DD', ...more });
const time = (name, label, more = {}) => ({ name, label, widget: 'datetime', type: 'time', format: 'HH:mm', ...more });
const part = (name, label, fields, more = {}) => ({ name, label, widget: 'object', fields, ...more });
const words = (name, label, more = {}) => ({ name, label, widget: 'satz', ...more });
const free = { required: false };
const DAY = (name) => `{{fields.${name} | date('dddd, D. MMMM YYYY')}}`;
const euro = (name, label) => part(name, label, [f('frueh', 'Frühbucher, in Euro', { widget: 'number', value_type: 'int' }), f('spaeter', 'Danach, in Euro', { widget: 'number', value_type: 'int' })], { collapsed: true, summary: '{{fields.frueh}} Euro, danach {{fields.spaeter}} Euro' });

export const PAGES = [
  ['start', 'Startseite', '/', 'home'], ['gottesdienst', 'Gottesdienst', '/gottesdienst/', 'church'], ['brunch', 'Brunch', '/brunch/', 'restaurant'], ['freizeit', 'Freizeit', '/freizeit/', 'hiking'],
  ['gruppen', 'Gruppen', '/gruppen/', 'group'], ['kinder', 'Kinder', '/kinder/', 'child_care'], ['kontakt', 'Kontakt', '/kontakt/', 'call'], ['wer-wir-sind', 'Wer wir sind', '/wer-wir-sind/', 'info'],
  ['paare', 'Für Paare', '/paare/', 'favorite'], ['reden', 'Jemand zum Reden', '/reden/', 'forum'], ['alphakurs', 'Fragen zum Glauben', '/alphakurs/', 'help'], ['taufe', 'Taufe', '/taufe/', 'water_drop'],
  ['predigtarchiv', 'Predigten', '/predigtarchiv/', 'mic'], ['spenden', 'Spenden', '/spenden/', 'volunteer_activism'], ['english', 'English', '/english/', 'language'],
];
// Readable, not changeable: a wrong word there has legal weight, or somebody in need does not find help.
export const LOCKED = [
  ['kinder-schuetzen', 'Kinder schützen', '/kinder-schuetzen/', 'Diese Seite beruht auf eurem Schutzkonzept, und Menschen in Not verlassen sich auf jedes Wort. Sie lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit den Vertrauenspersonen und der Gemeindeleitung absprechen, dann ändert es, wer eure Website betreut.'],
  ['impressum', 'Impressum', '/impressum/', 'Das Impressum ist eine Pflichtangabe nach dem Gesetz. Es lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit der Gemeindeleitung absprechen, dann ändert es, wer eure Website betreut.'],
  ['datenschutz', 'Datenschutz', '/datenschutz/', 'Die Datenschutzerklärung muss zu dem passen, was die Website wirklich tut. Sie lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit der Gemeindeleitung absprechen, dann ändert es, wer eure Website betreut.'],
];

const group = (name, label, more = []) => part(name, label, [f('tag', 'Tag', { hint: 'Zum Beispiel: mittwochs' }), time('von', 'Beginn'), ...more, f('ort', 'Ort'),
  { name: 'termine', label: 'Einzelne Termine', label_singular: 'Termin', widget: 'list', required: false, hint: 'Nur wenn ihr sie wisst. Vergangene verschwinden von selbst.', field: date('tag', 'Tag') }], { collapsed: true, summary: '{{fields.tag}}, {{fields.ort}}' });
const open = (name, label, wo, en = true) => part(name, label, [words('text', 'Text', { ...free, mehrzeilig: true, hint: wo }), ...(en ? [words('text_en', 'Auf Englisch', { ...free, mehrzeilig: true })] : [])], { collapsed: true, summary: '{{fields.text}}' });
const year = (y) => part(y, `Jahr ${y}`, [f('thema', 'Thema des Jahres', free), f('satz', 'Ein Satz dazu', free), f('ganzes_jahr', 'Link zum Ordner', { ...free, hint: 'Das Jahr erscheint, sobald Thema und Link ausgefüllt sind.' })]);

export const TABS = [
  { name: 'termine', label: 'Termine', fields: [
    { name: 'ausfaelle', label: 'Sonntage ohne Gottesdienst', label_singular: 'Sonntag', widget: 'list', required: false, hint: 'Der Gottesdienst fällt aus? Trag hier den Sonntag ein. War an dem Tag Brunch, verschwindet der Brunch von selbst.', collapsed: true, summary: DAY('datum'), fields: [date('datum', 'Sonntag')] },
    part('brunch', 'Brunch', [{ name: 'termine', label: 'Brunch-Termine', label_singular: 'Termin', widget: 'list', required: false, hint: 'Meist der erste Sonntag im Monat. Ein anderer Sonntag geht auch. Vergangene Termine verschwinden von selbst.', collapsed: true, summary: DAY('tag'), field: date('tag', 'Tag') }, time('uhrzeit', 'Uhrzeit beim Brunch')]),
    { name: 'besondere_gottesdienste', label: 'Besondere Gottesdienste', label_singular: 'Gottesdienst', widget: 'list', required: false, hint: 'Zum Beispiel Heiligabend, oder ein einzelner Sonntag zu einer anderen Uhrzeit. 14 Tage vorher steht er ganz oben auf der Startseite.', collapsed: true, summary: `${DAY('datum')}: {{fields.name}}`, fields: [
      f('name', 'Name', { hint: 'Zum Beispiel: Andacht im Advent. Bei einem Feiertag genügt sein Name, etwa Karfreitag.' }), date('datum', 'Tag'), time('uhrzeit', 'Uhrzeit'),
      { name: 'sonntag', label: 'Wenn es ein Sonntag ist: Was ist mit dem gewöhnlichen Gottesdienst?', widget: 'select', required: false, options: [{ label: 'Es ist kein Sonntag', value: '' }, { label: 'Er fällt dafür aus', value: 'entfaellt' }, { label: 'Er findet auch statt', value: 'bleibt' }] }, f('ort', 'Anderer Ort', { ...free, hint: 'Nur wenn ihr woanders feiert, mit Straße.' }),
      f('text', 'Ein Satz dazu', { ...free, widget: 'text' }), f('name_en', 'Name auf Englisch', free), f('text_en', 'Der Satz auf Englisch', { ...free, widget: 'text' })] },
    part('gast', 'Ankündigung auf der Startseite', [words('text', 'Text', { ...free, hint: 'Ein Satz. Ist nichts anzukündigen, lass das Feld leer. Steht ein Tag im Satz, stell unten ein, dass er danach verschwindet.' }),
      { name: 'seite', label: 'Wohin führt sie?', widget: 'select', options: PAGES.filter(([n]) => n !== 'start').map(([, label, value]) => ({ label: `Seite ${label}`, value })) }, date('bis', 'Zu sehen bis', { ...free, hint: 'Danach verschwindet sie von selbst.' })]),
  ] },
  { name: 'zeiten', label: 'Zeit, Adresse, Telefon', fields: [
    part('gottesdienst', 'Gottesdienst', [time('uhrzeit', 'Uhrzeit', { hint: 'Gilt für jeden Sonntag und ändert sich auf allen Seiten. Nur an einem Sonntag anders? Trag ihn oben unter „Termine“ bei „Besondere Gottesdienste“ ein.' })]),
    part('gemeinde', 'Adresse und Telefon', [f('strasse', 'Straße und Hausnummer'), f('plz', 'Postleitzahl'), f('ort', 'Ort'), f('telefon', 'Telefon', { hint: 'Mit Vorwahl, zum Beispiel: 030 / 12 34 56' })]),
    part('anfahrt', 'Bus und Tram', [f('tram', 'Trams', { hint: 'Mit Komma dazwischen' }), f('bus', 'Busse', { hint: 'Mit Komma dazwischen' })]),
  ] },
  { name: 'freizeit', label: 'Freizeit', fields: [part('freizeit', 'Freizeit', [
    date('beginn', 'Beginn', { hint: 'Der Donnerstag an Himmelfahrt. Das Ende, vier Tage später, rechnet die Website aus.' }), time('anreise_bis', 'Anreise bis'), time('abreise_gegen', 'Abreise gegen'), f('anmeldung_ab', 'Anmeldung ab', { hint: 'Zum Beispiel: Januar 2027' }),
    date('fruehpreis_bis', 'Frühbucherpreis bis'), date('bezahlt_bis', 'Alles bezahlt bis'), f('haus', 'Name des Hauses'), f('haus_strasse', 'Straße'), f('haus_ort', 'Postleitzahl und Ort'),
    part('preise', 'Preise', [euro('einzelzimmer', 'Einzelzimmer mit Bad'), euro('mehrbett_eigenes_bad', 'Mehrbettzimmer mit Bad'), euro('mehrbett_gemeinschaftsbad', 'Mehrbettzimmer mit Gemeinschaftsbad'), euro('kinder_6_bis_18', '6 bis 18 Jahre'), euro('kinder_2_bis_5', '2 bis 5 Jahre')]),
  ])] },
  { name: 'gruppen', label: 'Gruppen und Kurse', fields: [
    part('gruppen', 'Gruppen', [group('musikteam', 'Musikteam'), group('hauskreis', 'Hauskreis'), group('psalmengebet', 'Psalmengebet'), group('teenagerkreis', 'Teenagerkreis', [time('bis', 'Ende')]), part('karow', 'Nachmittag in Karow', [time('von', 'Beginn'), time('bis', 'Ende'), f('ort', 'Ort')], { collapsed: true })]),
    part('kurse', 'Kurse', [
      part('alpha', 'Alpha-Kurs', [f('wann', 'Ungefähr wann', { ...free, hint: 'Solange der Tag noch nicht feststeht. Zum Beispiel: voraussichtlich im Frühjahr 2027' }), f('wann_en', 'Ungefähr wann, auf Englisch', free), date('beginn', 'Erster Abend', free), time('uhrzeit', 'Uhrzeit', free), f('ort', 'Ort', free)]),
      part('ehekurs', 'Ehekurs', [date('beginn', 'Erster Abend', { ...free, hint: 'Sobald der Tag feststeht. Danach verschwindet er von selbst.' })])]),
  ] },
  { name: 'menschen', label: 'Namen und E-Mail', fields: [
    part('personen', 'Namen', [f('pastor', 'Pastor'), f('pastor_kurz', 'Pastor, kurz'), f('aelteste_1', 'Älteste, erste Person'), f('aelteste_2', 'Älteste, zweite Person'), f('gemeinderat', 'Gemeinderat', { widget: 'text' }), f('gemeinderat_zeit', 'Gemeinderat, gewählt von bis'), f('paarberatung_1', 'Beratung für Paare, erstes Team'), f('paarberatung_1_en', 'Dasselbe auf Englisch'), f('paarberatung_2', 'Beratung für Paare, zweites Team'), f('ehekurs', 'Ehekurs'), f('ehekurs_en', 'Dasselbe auf Englisch')], { hint: 'Die Vertrauenspersonen ändert, wer eure Website betreut, denn ihre Namen stehen auch im Schutzkonzept.' }),
    part('kontakte', 'E-Mail-Adressen', [f('alles', 'Allgemein'), f('alpha', 'Alpha-Kurs'), f('gruppen', 'Gruppen'), f('leitung', 'Leitung'), f('heimlich', 'Beratung für Paare, erstes Team'), f('lin', 'Beratung für Paare, zweites Team'), f('ehekurs', 'Ehekurs'), f('karow', 'Karow und Buch'), f('buecher', 'Bücher')]),
  ] },
  { name: 'predigten', label: 'Predigten', fields: [part('predigten', 'Predigten', [f('letzte_drei', 'Link zu den letzten drei Predigten'), year('2027')])] },
  { name: 'offen', label: 'Fehlt noch', fields: [part('offen', 'Angaben, die noch fehlen', [
    open('tuer', 'Der Eingang', 'Stufen, Kinderwagen, Toilette, Parken. Steht auf Gottesdienst, Brunch und Kontakt.'), open('kinder_alter', 'Kinderprogramm', 'Für welches Alter, wo, ob Eltern dabeibleiben können. Steht auf der Seite Kinder.'), open('kinder_brunch', 'Kinderprogramm beim Brunch', 'Ob es auch dann läuft. Steht auf der Seite Kinder.'),
    open('brunch_praktisch', 'Brunch: Essen, Anmeldung, Kosten', 'Was man mitbringt, ob man sich anmeldet, was es kostet, wie lange es dauert.'), open('sprache', 'Übersetzung', 'Ob jemand ins Englische übersetzt. Steht auf Gottesdienst und English.'), open('dauer_kollekte', 'Dauer und Kollekte', 'Wie lange der Gottesdienst dauert und ob Geld gesammelt wird.', false),
    open('buechertisch', 'Büchertisch', 'Letzte Zeile im Ablauf auf der Seite Gottesdienst.', false), open('newsletter', 'Newsletter', 'Steht auf der Seite Kontakt.', false)], { hint: 'Trag nur ein, was die Gemeinde bestätigt hat. Solange ein Feld leer ist, steht auf der Website, wen man fragen kann. Bitte immer auch den englischen Satz ausfüllen.' })] },
];
// Where a fact is changed that comes by itself in a sentence: the beginning of its name, the tab. Without a tab: not in this form.
const HOME = [[/^(brunch\.(termine|kommend|regel)|ausfall|ausfaelle|danach|eintrag|gast|besondere)/, 'termine'], [/^brunch\.uhrzeit/, 'termine'], [/^(gottesdienst\.uhrzeit|gemeinde\.(strasse|plz|ort|telefon)|anfahrt\.(tram|bus))/, 'zeiten'], [/^freizeit\./, 'freizeit'],
  [/^(gruppen\.|kurse\.(alpha\.(wann|beginn|uhrzeit|ort)|ehekurs\.beginn))/, 'gruppen'], [/^(personen\.(?!vertrauen)|kontakte\.(?!kinderschutz))/, 'menschen'], [/^predigten\.(letzte_drei|2027)/, 'predigten']];
export const homeOf = (path) => TABS.find((t) => t.name === HOME.find(([re]) => re.test(path))?.[1]);
