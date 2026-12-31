// What stands beside the pages: structured data, calendar files, site map, robots, llms.txt, redirects.

import { formatTime, formatDate, inlineText, inline, flat } from './render.mjs';
import { tableOf } from './parse.mjs';
import { addDays, coming } from './days.mjs';

/* ---- structured data ------------------------------------------------------- */

const address = (g) => ({ '@type': 'PostalAddress', streetAddress: g.strasse, postalCode: g.plz, addressLocality: g.stadt, addressCountry: 'DE' });
const phone = (g) => g.telefon_link;

// 2027-04-04 11:00 in Berlin, with the offset that holds there on that day.
export function berlinTime(date, time) {
  const utc = new Date(`${date}T${time}:00Z`);
  const part = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' }).formatToParts(utc);
  return `${date}T${time}:00${part.find((p) => p.type === 'timeZoneName').value.replace('GMT', '')}`;
}

// picture(path): the address of the picture a page is forwarded with (teilen.mjs). A date in the calendar of a search engine shows the same one.
export function structuredData(ctx, base, picture) {
  const { facts: f, meta } = ctx;
  const g = f.gemeinde;
  const cal = Object.fromEntries(Object.entries(tableOf(ctx.frame.kalender ?? [{ t: 'table', rows: [] }])).map(([k, v]) => [k, v.words]));
  const organizer = { '@type': 'Organization', '@id': `${base}#gemeinde`, name: g.name, url: base };
  const here = { '@type': 'Church', '@id': `${base}#ort`, name: g.name, address: address(g) };
  const event = (page, date, time, more) => ({
    '@type': 'Event',
    // Two services on one day are two things: the hour belongs to the name.
    '@id': `${base}${page}/#${date}${time ? `-${time.replace(':', '')}` : ''}`,
    url: `${base}${page}/`,
    startDate: time ? berlinTime(date, time) : date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    image: picture(meta.path),
    location: here,
    organizer,
    ...more,
  });
  let graph = [];
  if (meta.path === '/') {
    const name = `${g.name} – ${g.zusatz}`;
    graph = [
      { '@type': 'Organization', '@id': `${base}#gemeinde`, name, alternateName: [g.name, f.konten.gemeinde.inhaber], url: base, logo: `${base}images/logo.png`, email: f.kontakte.alles, telephone: phone(g), address: address(g), parentOrganization: { '@type': 'Organization', name: g.bund, url: f.links.feg }, sameAs: [f.links.instagram, f.links.facebook], location: { '@id': `${base}#ort` } },
      // How long a service lasts is not known (facts.json, "offen"), so there are no opening hours here: the sentence says when it begins.
      { '@type': 'Church', '@id': `${base}#ort`, name: g.name, description: inlineText(inline(ctx, meta.description)), url: base, image: picture('/'), telephone: phone(g), address: address(g), hasMap: f.anfahrt.karte },
      { '@type': 'WebSite', '@id': `${base}#website`, name: g.name, alternateName: name, url: base, inLanguage: 'de', publisher: { '@id': `${base}#gemeinde` } },
    ];
  }
  if (meta.path === '/brunch/') {
    graph = coming(f.brunch.termine, ctx.day).map((d) => event('brunch', d, f.brunch.uhrzeit, { name: cal['brunch-name'], description: cal['brunch-text'] }));
  }
  if (meta.path === '/gottesdienst/') {
    const special = coming(f.besondere_gottesdienste, ctx.day).map((s) => event('gottesdienst', s.datum, s.uhrzeit, { name: s.name, ...(s.text ? { description: s.text } : {}), ...(s.ort ? { location: { '@type': 'Place', name: s.ort.split(', ')[0], address: s.ort } } : {}) }));
    const usual = ctx.services.filter((s) => s.kind === 'usual').slice(0, 4).map((s) => event('gottesdienst', s.datum, s.uhrzeit, { name: `${cal['gottesdienst-name']} in ${g.ort}`, description: inlineText(inline(ctx, meta.description)) }));
    graph = [...special, ...usual].sort((a, b) => a.startDate.localeCompare(b.startDate));
  }
  if (meta.path === '/freizeit/' && ctx.day <= f.freizeit.ende) {
    const z = f.freizeit;
    const [plz, rest] = [z.haus_ort.slice(0, 5), z.haus_ort.slice(6)];
    graph = [event('freizeit', z.beginn, '', { endDate: z.ende, name: cal['freizeit-name'], description: cal['freizeit-text'], location: { '@type': 'Place', name: z.haus, address: { '@type': 'PostalAddress', streetAddress: z.haus_strasse, postalCode: plz, addressLocality: rest.split(',')[0], addressCountry: 'DE' } } })];
  }
  if (!graph.length) return '';
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
}

/* ---- calendar files ---------------------------------------------------------- */

const ZONE = `BEGIN:VTIMEZONE
TZID:Europe/Berlin
BEGIN:STANDARD
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
END:DAYLIGHT
END:VTIMEZONE`;
const text = (s) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
// A line holds at most 75 bytes, the rest goes on in the next one after a blank.
const fold = (line) => {
  const out = [];
  let now = '';
  for (const c of line) {
    if (Buffer.byteLength(now + c) > (out.length ? 74 : 75)) { out.push(now); now = ''; }
    now += c;
  }
  return [...out, now].join('\r\n ');
};
const calendar = (name, events) => `${['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${name}//Termine//DE`, 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${text(name)}`, ...ZONE.split('\n'),
  ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;

export function calendars(ctx, site, updated) {
  const { facts: f, day } = ctx;
  const g = f.gemeinde;
  const w = Object.fromEntries(Object.entries(tableOf(ctx.frame.kalender)).map(([k, v]) => [k, v.words]));
  const stamp = (d) => `${d.replace(/-/g, '')}T000000Z`;
  const compact = (d, t) => `${d.replace(/-/g, '')}${t ? `T${t.replace(':', '')}00` : ''}`;
  const host = new URL(site.adresse).host;
  const own = `${g.strasse}, ${g.plz} ${g.stadt}`;
  const one = (kind, page, d, t, name, about, place) => [`UID:${kind}-${d}${kind === 'gottesdienst' ? `-${t.replace(':', '')}` : ''}@${host}`, `DTSTAMP:${stamp(updated[`/${page}/`])}`, `DTSTART;TZID=Europe/Berlin:${compact(d, t)}`,
    `SUMMARY:${text(name)}`, ...(about ? [`DESCRIPTION:${text(about)}`] : []), `LOCATION:${text(place || own)}`, `URL:${site.adresse}${page}/`];
  const files = {};
  // One file for each service the pages may name as the next one: "In den Kalender" is about this one date.
  for (const s of ctx.services) {
    const lines = s.kind === 'brunch' ? one('brunch', 'brunch', s.datum, s.uhrzeit, w['brunch-name'], w['brunch-text'])
      : s.kind === 'usual' ? one('sonntag', 'gottesdienst', s.datum, s.uhrzeit, w['gottesdienst-name'])
        : one('gottesdienst', 'gottesdienst', s.datum, s.uhrzeit, s.entry.name, s.entry.text, s.entry.ort);
    files[`termine/${s.file}.ics`] = calendar(w['kalender-name'], [lines]);
  }
  const brunch = coming(f.brunch.termine, day);
  if (brunch.length) files['termine/brunch.ics'] = calendar(w['kalender-name'], brunch.map((d) => one('brunch', 'brunch', d, f.brunch.uhrzeit, w['brunch-name'], w['brunch-text'])));
  const special = coming(f.besondere_gottesdienste, day);
  if (special.length) files['termine/besondere.ics'] = calendar(w['kalender-name'], special.map((s) => one('gottesdienst', 'gottesdienst', s.datum, s.uhrzeit, s.name, s.text, s.ort)));
  const z = f.freizeit;
  if (day <= z.ende) {
    files['termine/freizeit.ics'] = calendar(w['kalender-name'], [[`UID:freizeit-${z.beginn}@${host}`, `DTSTAMP:${stamp(updated['/freizeit/'])}`,
      `DTSTART;VALUE=DATE:${compact(z.beginn)}`, `DTEND;VALUE=DATE:${compact(addDays(z.ende, 1))}`, `SUMMARY:${text(w['freizeit-name'])}`, `DESCRIPTION:${text(w['freizeit-text'])}`,
      `LOCATION:${text(`${z.haus}, ${z.haus_strasse}, ${z.haus_ort}`)}`, `URL:${site.adresse}freizeit/`]]);
  }
  return files;
}

/* ---- for search engines and assistants ----------------------------------------- */

export function sitemap(base, pages) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `<url><loc>${base}${p.path.slice(1)}</loc><lastmod>${p.updated}</lastmod></url>`).join('\n')}
</urlset>
`;
}
export const robots = (base) => `User-agent: *\nAllow: /\n${base ? `\nSitemap: ${base}sitemap.xml\n` : ''}`;

export function llms(ctx, base, pages) {
  const f = ctx.facts;
  const g = f.gemeinde;
  const c = flat(ctx, ctx.day);
  const special = coming(f.besondere_gottesdienste, ctx.day);
  const off = coming(f.ausfaelle, ctx.day).filter((a) => !special.some((x) => x.datum === a.datum)).map((a) => formatDate(a.datum, 'de'));
  const brunch = coming(f.brunch.termine, ctx.day).map((d) => formatDate(d, 'de'));
  const say = (t) => inlineText(inline(c, t)).replace(/\u00a0/g, ' ');
  return `# ${g.name}

> ${g.name} ist die ${g.zusatz}. Gottesdienst ${f.gottesdienst.tag} um ${formatTime(f.gottesdienst.uhrzeit, 'de')} in der ${g.strasse}, ${g.plz} ${g.ort}. Telefon ${g.telefon}, E-Mail ${f.kontakte.alles}.
${off.length ? `\nKein Gottesdienst: ${off.join(', ')}.\n` : ''}${special.map((x) => `\n${x.name} am ${formatDate(x.datum, 'de')} um ${formatTime(x.uhrzeit, 'de')}, ${x.ort || `${g.strasse}, ${g.plz} ${g.ort}`}.${x.text ? ` ${x.text}` : ''}${f.ausfaelle.some((a) => a.datum === x.datum) ? ` An diesem Tag ist um ${formatTime(f.gottesdienst.uhrzeit, 'de')} kein Gottesdienst in der ${g.strasse}.` : ''}${x.ungewiss ? ` Ob an diesem Tag auch um ${formatTime(f.gottesdienst.uhrzeit, 'de')} in der ${g.strasse} Gottesdienst ist, sagt die Gemeinde.` : ''}\n`).join('')}${brunch.length ? `\nBrunch-Gottesdienst am ersten Sonntag im Monat um ${formatTime(f.brunch.uhrzeit, 'de')}: ${brunch.join(', ')}.\n` : ''}
## Seiten

${pages.map((p) => `- [${p.title}](${base}${p.path.slice(1)}): ${say(p.description)}`).join('\n')}
`;
}

/* ---- the move from the old address ------------------------------------------------ */

export function htaccess(redirects) {
  const rule = ([from, to]) => `RewriteRule ^${from.slice(1).replace(/\/$/, '').replace(/[.]/g, '\\.')}${from.endsWith('/') ? '/?' : ''}$ ${to} [R=301,NE,L]`;
  return `# Weiterleitungen für den Umzug von der alten auf die neue Website.
# Erzeugt von build.mjs aus umzug/weiterleitungen.json. Auf dem Server heißt diese Datei .htaccess
# und liegt im Hauptordner der Website, neben index.html.

RewriteEngine On
ErrorDocument 404 /404.html

${redirects.map(rule).join('\n')}
`;
}
/* The same list for Caddy. Its own file, because the Caddyfile is written by hand and this list is not. An old link may stand somewhere with or
   without the last stroke; what comes after a question mark is not looked at. */
export function caddy(redirects) {
  const lines = redirects.flatMap(([from, to]) => (from.endsWith('/') ? [from.slice(0, -1), from] : [from]).map((f) => `\t${f} ${to}`));
  return `# Weiterleitungen für den Umzug von der alten auf die neue Website, für den Webserver Caddy.
# Erzeugt von build.mjs aus umzug/weiterleitungen.json. umzug/server/Caddyfile holt diese Datei selbst.

map {path} {umzug} {
${lines.join('\n')}
\tdefault ""
}
@umzug expression \`{umzug} != ""\`
redir @umzug {umzug} 301
`;
}
export const forwarding = (ctx, site, to) => {
  const w = ctx.words;
  const url = `${site.adresse}${to.slice(1)}`;
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${w['seite-umgezogen-titel']}</title>
<link rel="canonical" href="${url.replace(/#.*/, '')}"><meta http-equiv="refresh" content="0; url=${url}"></head>
<body><p>${w['seite-umgezogen']} <a href="${url}">${url}</a></p></body></html>
`;
};
