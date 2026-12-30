// What the form asks for, in the order in which it is needed. The tabs of "Termine und Angaben" are parts of content/facts.json.

// What only the owner changes: every value that is printed in a closed place of a page (build/bereiche.mjs), such as the telephone, the
// mailboxes, the address and the people one can turn to. Whoever knows somebody's password could otherwise lead people elsewhere. The field
// shows the value and this sentence, with the name from the settings (betreuung.mjs). The form, the door of the store and the program that
// publishes all go by the word readonly. Times, days, numbers and answers to choose from stay open: they cannot say anything else.
const CARE = 'Das ändert {wer} für euch. Schreib {wem} kurz.';
const shut = { readonly: true };

const f = (name, label, more = {}) => ({ name, label, widget: 'string', ...more });
const date = (name, label, more = {}) => ({ name, label, widget: 'datetime', type: 'date', format: 'YYYY-MM-DD', ...more });
const time = (name, label, more = {}) => ({ name, label, widget: 'datetime', type: 'time', format: 'HH:mm', ...more });
// The answer to a question of yes or no, in the words the page then says. It stands in a closed place on two pages, so nobody
// writes a sentence of their own there. What the English page says follows from it (fakten.mjs).
export const BRUNCH = { 'Das Kinderprogramm läuft auch an diesem Vormittag.': 'The children’s program runs on that morning too.', 'An diesem Vormittag gibt es kein eigenes Kinderprogramm.': 'There is no separate children’s program on that morning.' };
// The announcement on the start page: a sentence to choose, and the page it leads to. Nobody writes one of their own there: it stands on the
// page most people see first, and no rule can tell a true sentence from a false one. A day and a time come from the fields below it. No
// sentence leads to a page about help, children, money or the ways to reach the church. The owner adds another one here.
const ON = '{{gast.tag|wochentag}}, {{gast.tag}}';
export const GUEST = {
  'Vier Tage zusammen wegfahren: Himmelfahrt-Freizeit, {{freizeit.beginn|tag}} bis {{freizeit.ende}}': '/freizeit/',
  [`Gemeindeversammlung nach dem Gottesdienst: ${ON}`]: '/wer-wir-sind/',
  [`Nach dem Gottesdienst essen wir zusammen: ${ON}`]: '/gottesdienst/',
  [`Wir feiern Taufe: ${ON}`]: '/taufe/',
  [`Wir feiern ein Fest: ${ON}, {{gast.uhrzeit}}`]: '/gottesdienst/',
  [`Konzert bei uns: ${ON}, {{gast.uhrzeit}}`]: '/gottesdienst/',
  [`Wir beten zusammen: ${ON}, {{gast.uhrzeit}}`]: '/gruppen/',
  [`Wir räumen zusammen auf, viele Hände helfen: ${ON}, {{gast.uhrzeit}}`]: '/gruppen/',
  [`Der Hauskreis fängt einmal zu einer anderen Zeit an: ${ON}, {{gast.uhrzeit}}`]: '/gruppen/',
  [`Der Hauskreis fällt einmal aus: ${ON}`]: '/gruppen/',
  [`Ein neuer Alpha-Kurs beginnt: ${ON}, {{gast.uhrzeit}}`]: '/alphakurs/',
};
const guest = (s) => s.replace(ON, 'Tag').replace('{{gast.uhrzeit}}', 'Uhrzeit').replace(/\{\{[^}]*\}\}/g, '…');
// What a special service is called. The name stands in the band above every page and at the very top of the start page, so it is one of these.
// Whatever else there is to say about it goes into its sentence, on the page Gottesdienst. The English name follows from it (fakten.mjs).
export const SERVICES = {
  Gottesdienst: 'Service', Andacht: 'Short service', 'Gottesdienst mit Taufe': 'Service with baptism', 'Gottesdienst im Freien': 'Open-air service', 'Gottesdienst für Familien': 'Family service',
  'Andacht im Advent': 'Short service in Advent', 'Gottesdienst an Heiligabend': 'Christmas Eve service', 'Gottesdienst an Weihnachten': 'Christmas service', 'Gottesdienst an Silvester': 'New Year’s Eve service', 'Gottesdienst an Neujahr': 'New Year’s Day service',
  'Gottesdienst an Gründonnerstag': 'Maundy Thursday service', 'Gottesdienst an Karfreitag': 'Good Friday service', 'Andacht zur Osternacht': 'Easter Vigil', 'Gottesdienst an Ostern': 'Easter service', 'Gottesdienst an Himmelfahrt': 'Ascension Day service', 'Gottesdienst an Pfingsten': 'Pentecost service',
  'Gottesdienst an Erntedank': 'Harvest Thanksgiving service', 'Gottesdienst am Reformationstag': 'Reformation Day service', 'Gottesdienst am Buß- und Bettag': 'Service on the Day of Repentance and Prayer', 'Gottesdienst am Ewigkeitssonntag': 'Remembrance Sunday service',
  'Gottesdienst zur Allianz-Gebetswoche': 'Prayer week service', 'Gottesdienst für verfolgte Christen': 'Service for persecuted Christians',
};
// When a group meets. A choice, so that nothing but a day can stand there.
const WEEKDAYS = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
const choice = (name, label, values, more = {}) => ({ name, label, widget: 'select', options: values.map((v) => (typeof v === 'string' ? { label: v, value: v } : v)), ...more });
const weekday = choice('tag', 'Tag', [...WEEKDAYS, ...WEEKDAYS.map((d) => `voraussichtlich ${d}`)]);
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
  ['kinder-schuetzen', 'Kinder schützen', '/kinder-schuetzen/', 'Diese Seite beruht auf eurem Schutzkonzept, und Menschen in Not verlassen sich auf jedes Wort. Sie lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit den Vertrauenspersonen und der Gemeindeleitung absprechen, dann ändert es {wer} für euch.'],
  ['impressum', 'Impressum', '/impressum/', 'Das Impressum ist eine Pflichtangabe nach dem Gesetz. Es lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit der Gemeindeleitung absprechen, dann ändert es {wer} für euch.'],
  ['datenschutz', 'Datenschutz', '/datenschutz/', 'Die Datenschutzerklärung muss zu dem passen, was die Website wirklich tut. Sie lässt sich hier nur lesen. Soll sich etwas ändern: bitte vorher mit der Gemeindeleitung absprechen, dann ändert es {wer} für euch.'],
];

// What a closed place of a page is about (build/bereiche.mjs).
export const CLOSED = { hilfe: 'Hilfe für Menschen in Not', kinderschutz: 'Schutz von Kindern', geld: 'Geld und Konto', kontakt: 'So erreicht man euch', recht: 'Pflichtangaben' };

const fixed = (name, label, more = {}) => f(name, label, { ...shut, ...more });
const group = (name, label, more = [], place = f('ort', 'Ort')) => part(name, label, [weekday, time('von', 'Beginn', { hint: 'Gilt für jedes Treffen. Nur ein einziges Mal anders? Das kündigst du unter „Termine“ an.' }), ...more, place,
  { name: 'termine', label: 'Einzelne Termine', label_singular: 'Termin', widget: 'list', required: false, hint: 'Nur wenn ihr sie wisst. Vergangene verschwinden von selbst.', field: date('tag', 'Tag') }], { collapsed: true, summary: '{{fields.tag}}, {{fields.ort}}' });
// english: null: no page needs it.
const open = (name, label, wo, { german = {}, english = { ...shut, hint: `Steht unter „English“. ${CARE}` } } = {}) => part(name, label, [words('text', 'Text', { ...free, mehrzeilig: true, hint: wo, ...german }), ...(english ? [words('text_en', 'Auf Englisch', { ...free, mehrzeilig: true, ...english })] : [])], { collapsed: true, summary: '{{fields.text}}' });
const closed = (name, label, wo, en = true) => open(name, label, `${wo} ${CARE}`, { german: shut, ...(en ? {} : { english: null }) });
const year = (y) => part(y, `Jahr ${y}`, [f('thema', 'Thema des Jahres', free), f('satz', 'Ein Satz dazu', free), f('ganzes_jahr', 'Link zum Ordner', { ...free, hint: 'Das Jahr erscheint, sobald Thema und Link ausgefüllt sind.' })]);

export const TABS = [
  { name: 'termine', label: 'Termine', fields: [
    { name: 'ausfaelle', label: 'Sonntage ohne Gottesdienst', label_singular: 'Sonntag', widget: 'list', required: false, hint: 'Der Gottesdienst fällt aus? Trag hier den Sonntag ein. War an dem Tag Brunch, verschwindet der Brunch von selbst. Ganz oben auf der Startseite steht der Ausfall ab acht Tagen vorher. Platz ist für 20 Sonntage.', collapsed: true, summary: DAY('datum'), fields: [date('datum', 'Sonntag')] },
    part('brunch', 'Brunch', [{ name: 'termine', label: 'Brunch-Termine', label_singular: 'Termin', widget: 'list', required: false, hint: 'Meist der erste Sonntag im Monat. Ein anderer Sonntag geht auch. Vergangene Termine verschwinden von selbst. Platz ist für 20, die noch kommen.', collapsed: true, summary: DAY('tag'), field: date('tag', 'Tag') }, time('uhrzeit', 'Uhrzeit beim Brunch')]),
    { name: 'besondere_gottesdienste', label: 'Besondere Gottesdienste', label_singular: 'Gottesdienst', widget: 'list', required: false, hint: 'Zum Beispiel Heiligabend, oder ein einzelner Sonntag zu einer anderen Uhrzeit. 14 Tage vorher steht er ganz oben auf der Startseite. Platz ist für 20, die noch kommen.', collapsed: true, summary: `${DAY('datum')}: {{fields.name}}`, fields: [
      choice('name', 'Was feiert ihr?', Object.keys(SERVICES), { hint: 'Was es sonst zu sagen gibt, passt unten in den Satz dazu.' }), date('datum', 'Tag'), time('uhrzeit', 'Uhrzeit'),
      { name: 'sonntag', label: 'Wenn es ein Sonntag ist: Was ist mit dem gewöhnlichen Gottesdienst?', hint: 'Steht es noch nicht fest, nennt die Website an diesem Tag nur den besonderen und sagt, wen man fragen kann.', widget: 'select', required: false, options: [{ label: 'Kein Sonntag, oder Zeit und Ort wie immer', value: '' }, { label: 'Er fällt dafür aus', value: 'entfaellt' }, { label: 'Er findet auch statt', value: 'bleibt' }, { label: 'Das steht noch nicht fest', value: 'offen' }] }, f('ort', 'Anderer Ort', { ...free, hint: 'Nur wenn ihr woanders feiert, mit Straße und Hausnummer. Er steht auf der Seite Gottesdienst. Überall sonst steht: an einem anderen Ort.' }),
      f('text', 'Ein Satz dazu', { ...free, widget: 'text', hint: 'Steht auf der Seite Gottesdienst.' })] },
    part('gast', 'Ankündigung auf der Startseite', [choice('text', 'Was kündigt ihr an?', [{ label: 'Gerade nichts', value: '' }, ...Object.keys(GUEST).map((value) => ({ label: guest(value), value }))], { ...free, hint: 'Sie führt von selbst zur passenden Seite und verschwindet, wenn der Tag vorbei ist. Es gibt immer nur eine: Eine neue ersetzt die alte. Fehlt hier etwas, das bei euch öfter vorkommt? Dann ergänzt es {wer} für euch. Schreib {wem} kurz.' }),
      date('tag', 'An welchem Tag?', free), time('uhrzeit', 'Um wie viel Uhr?', { ...free, hint: 'Nur wenn oben „Uhrzeit“ steht.' })]),
  ] },
  { name: 'zeiten', label: 'Zeit, Adresse, Telefon', fields: [
    part('gottesdienst', 'Gottesdienst', [time('uhrzeit', 'Uhrzeit', { hint: 'Gilt für jeden Sonntag und ändert sich auf allen Seiten. Nur an einem Sonntag anders? Trag ihn oben unter „Termine“ bei „Besondere Gottesdienste“ ein.' })]),
    part('gemeinde', 'Adresse und Telefon', [fixed('strasse', 'Straße und Hausnummer'), fixed('plz', 'Postleitzahl'), fixed('ort', 'Ort'), fixed('telefon', 'Telefon')], { hint: CARE }),
    part('anfahrt', 'Bus und Tram', [f('tram', 'Trams', { hint: 'Mit Komma dazwischen' }), f('bus', 'Busse', { hint: 'Mit Komma dazwischen' })]),
  ] },
  { name: 'freizeit', label: 'Freizeit', fields: [part('freizeit', 'Freizeit', [
    date('beginn', 'Beginn', { hint: 'Der Donnerstag an Himmelfahrt. Das Ende, der Sonntag danach, kommt von selbst.' }), time('anreise_bis', 'Anreise bis'), time('abreise_gegen', 'Abreise gegen'), f('anmeldung_ab', 'Anmeldung ab', { hint: 'Zum Beispiel: Januar 2027' }),
    date('fruehpreis_bis', 'Frühbucherpreis bis'), date('bezahlt_bis', 'Alles bezahlt bis'), f('haus', 'Name des Hauses'), f('haus_strasse', 'Straße'), f('haus_ort', 'Postleitzahl und Ort'),
    part('preise', 'Preise', [euro('einzelzimmer', 'Einzelzimmer mit Bad'), euro('mehrbett_eigenes_bad', 'Mehrbettzimmer mit Bad'), euro('mehrbett_gemeinschaftsbad', 'Mehrbettzimmer mit Gemeinschaftsbad'), euro('kinder_6_bis_18', '6 bis 18 Jahre'), euro('kinder_2_bis_5', '2 bis 5 Jahre')]),
  ])] },
  { name: 'gruppen', label: 'Gruppen und Kurse', fields: [
    part('gruppen', 'Gruppen', [group('musikteam', 'Musikteam'), group('hauskreis', 'Hauskreis'), group('psalmengebet', 'Psalmengebet'), group('teenagerkreis', 'Teenagerkreis', [time('bis', 'Ende')], fixed('ort', 'Ort', { hint: CARE })), part('karow', 'Nachmittag in Karow', [time('von', 'Beginn'), time('bis', 'Ende'), f('ort', 'Ort')], { collapsed: true })], { hint: 'Nur ein einziges Mal anders? Das kündigst du unter „Termine“ an, bei „Ankündigung auf der Startseite“. Eine neue Gruppe trägt {wer} für euch ein. Schreib {wem} kurz.' }),
    part('kurse', 'Kurse', [
      part('alpha', 'Alpha-Kurs', [f('wann', 'Ungefähr wann', { ...free, hint: 'Solange der Tag noch nicht feststeht. Zum Beispiel: voraussichtlich im Frühjahr 2027' }), f('wann_en', 'Ungefähr wann, auf Englisch', free), date('beginn', 'Erster Abend', free), time('uhrzeit', 'Uhrzeit', free), f('ort', 'Ort', free)]),
      part('ehekurs', 'Ehekurs', [date('beginn', 'Erster Abend', { ...free, hint: 'Sobald der Tag feststeht. Danach verschwindet er von selbst.' })])]),
  ] },
  { name: 'menschen', label: 'Namen und E-Mail', fields: [
    part('personen', 'Namen', [f('aelteste_1', 'Älteste, erste Person'), f('aelteste_2', 'Älteste, zweite Person'), f('gemeinderat', 'Gemeinderat', { widget: 'text' }), f('gemeinderat_zeit', 'Gemeinderat, für welche Jahre'), fixed('paarberatung_1', 'Beratung für Paare, erstes Team'), fixed('paarberatung_1_en', 'Dasselbe auf Englisch'), fixed('paarberatung_2', 'Beratung für Paare, zweites Team'), fixed('ehekurs', 'Ehekurs'), fixed('ehekurs_en', 'Dasselbe auf Englisch')], { hint: 'Die Namen für die Beratung von Paaren, den Ehekurs und die Vertrauenspersonen ändert {wer} für euch. Schreib {wem} kurz.' }),
    part('kontakte', 'E-Mail-Adressen', [fixed('alles', 'Allgemein'), fixed('alpha', 'Alpha-Kurs'), fixed('gruppen', 'Gruppen'), fixed('leitung', 'Leitung'), fixed('heimlich', 'Beratung für Paare, erstes Team'), fixed('lin', 'Beratung für Paare, zweites Team'), fixed('ehekurs', 'Ehekurs'), fixed('karow', 'Karow und Buch'), fixed('buecher', 'Bücher')], { hint: CARE }),
  ] },
  { name: 'predigten', label: 'Predigten', fields: [part('predigten', 'Predigten', [f('letzte_drei', 'Link zu den letzten drei Predigten'), year('2027')])] },
  { name: 'offen', label: 'Fehlt noch', fields: [part('offen', 'Angaben, die noch fehlen', [
    closed('tuer', 'Der Eingang', 'Stufen, Kinderwagen, Toilette, Parken. Steht auf Gottesdienst, Brunch und Kontakt.'), closed('kinder_alter', 'Kinderprogramm', 'Für welches Alter, wo, ob Eltern dabeibleiben können. Steht auf der Seite Kinder.'), part('kinder_brunch', 'Kinderprogramm beim Brunch', [{ name: 'text', label: 'Läuft es auch dann?', widget: 'select', required: false, hint: 'Steht auf Kinder und English, der englische Satz kommt von selbst.', options: [{ label: 'Das steht noch nicht fest', value: '' }, ...Object.keys(BRUNCH).map((value, i) => ({ label: `${['Ja', 'Nein'][i]}: ${value}`, value }))] }], { collapsed: true, summary: '{{fields.text}}' }),
    open('brunch_praktisch', 'Brunch: Essen, Anmeldung, Kosten', 'Was man mitbringt, ob man sich anmeldet, was es kostet, wie lange es dauert.'), open('sprache', 'Übersetzung', 'Ob jemand ins Englische übersetzt. Steht auf Gottesdienst und English.'), open('dauer_kollekte', 'Dauer und Kollekte', 'Wie lange der Gottesdienst dauert und ob Geld gesammelt wird.', { english: null }),
    open('buechertisch', 'Büchertisch', 'Letzte Zeile im Ablauf auf der Seite Gottesdienst.', { english: null }), closed('newsletter', 'Newsletter', 'Steht auf der Seite Kontakt.', false)], { hint: 'Trag nur ein, was die Gemeinde bestätigt hat. Solange ein Feld leer ist, steht auf der Website, wen man fragen kann.' })] },
];
// Where a fact is changed that comes by itself in a sentence: the beginning of its name, the tab. Without a tab: only the owner changes it.
const HOME = [[/^(brunch\.(termine|kommend|regel)|ausfall|ausfaelle|danach|eintrag|gast|besondere)/, 'termine'], [/^brunch\.uhrzeit/, 'termine'], [/^(gottesdienst\.uhrzeit|anfahrt\.(tram|bus))/, 'zeiten'], [/^freizeit\./, 'freizeit'],
  [/^(gruppen\.(?!teenagerkreis\.ort)|kurse\.(alpha\.(wann|beginn|uhrzeit|ort)|ehekurs\.beginn))/, 'gruppen'], [/^personen\.(aelteste|gemeinderat)/, 'menschen'], [/^predigten\.(letzte_drei|2027)/, 'predigten']];
export const homeOf = (path) => TABS.find((t) => t.name === HOME.find(([re]) => re.test(path))?.[1]);
