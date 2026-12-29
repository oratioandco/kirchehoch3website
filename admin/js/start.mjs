// Puts the form together and starts the editor. Where it saves to stands in zugang.json, which only the server has.

import { LOCKED, PAGES, TABS } from './felder.mjs';
import { complete, inOrder, write } from './fakten.mjs';
import { rawFacts, setFacts } from './angaben.mjs';
import { askSunday, factFaults, otherSundays, pageFaults } from './pruefen.mjs';
import { putRight } from './richten.mjs';
import { judged } from './nein.mjs';
import { stamp } from './text.mjs';
import { pageField } from './seite.mjs';
import { el, wordBox } from './satz.mjs';
import { help } from './hilfe.mjs';
import { lastChanges } from './letzte.mjs';
import { setPlace, signOut } from './ablage.mjs';
import { afterReload, watch } from './stand.mjs';
import { ways } from './wege.mjs';

const { CMS, createClass, h } = window;

// A field drawn with plain page parts inside a component of the editor.
const field = (mount) => createClass({
  componentDidMount() { this.api = mount(this.root, this.props, (v) => this.props.onChange(v)); },
  componentDidUpdate() { this.api?.update?.(this.props.value); },
  render() { return h('div', { className: 'kh3', ref: (e) => { this.root = e; } }); },
});
CMS.registerFieldType('seite', field((root, props, onChange) => pageField(root, {
  value: props.value?.toJS?.() ?? props.value, onChange, addFile: props.addFile, name: props.field.get('seite'), path: props.field.get('pfad'), reason: props.field.get('grund'),
})));
CMS.registerFieldType('satz', field((root, props, onChange) => {
  const lang = props.field.get('name').endsWith('_en') ? 'en' : 'de';
  let now = props.value ?? '';
  const hint = el('div', { class: 'hinweis', role: 'status' });
  const draw = () => root.replaceChildren(wordBox({ text: now, lang, lines: Boolean(props.field.get('mehrzeilig')), label: props.field.get('label'), onHint: (...s) => hint.replaceChildren(...s), onChange: (s) => { now = s; onChange(s); } }), hint);
  draw();
  return { update(v) { if ((v ?? '') !== now) { now = v ?? ''; draw(); } } };
}));

const originals = {};
CMS.registerCustomFormat('angaben', 'json', {
  fromFile: (text) => { const f = JSON.parse(text); setFacts(f); return structuredClone(f); },
  toFile: (value) => { const f = inOrder(complete(rawFacts(), putRight(value))); setFacts(f); return write(f); },
});
for (const [name] of [...PAGES, ...LOCKED]) {
  CMS.registerCustomFormat(`seite-${name}`, 'md', {
    fromFile: (text) => { originals[name] = text; return { inhalt: { text, neu: {} } }; },
    toFile: ({ inhalt }) => { originals[name] = stamp(inhalt.text); return originals[name]; },
  });
  CMS.registerValidator({ collection: '_singletons', file: name, validate: ({ data }) => {
    const faults = pageFaults(data.inhalt?.text ?? '', originals[name]);
    judged(name, faults.map(([, s]) => ['inhalt', s]));
    return faults.length ? { inhalt: faults.map(([, s]) => s) } : null;
  } });
}
const agreed = new Set();
CMS.registerValidator({ collection: '_singletons', file: 'angaben', validate: ({ data }) => {
  const faults = factFaults(complete(rawFacts(), putRight(data)), rawFacts());
  judged('angaben', Object.entries(faults));
  if (faults['']) return faults[''];
  if (Object.keys(faults).length) return faults;
  for (const d of otherSundays(data, rawFacts()).filter((x) => !agreed.has(x))) {
    if (!window.confirm(askSunday(d))) {
      const no = [`brunch.termine.${data.brunch.termine.indexOf(d)}`, 'Such hier den richtigen Sonntag aus.'];
      judged('angaben', [no]);
      return Object.fromEntries([no]);
    }
    agreed.add(d);
  }
  return null;
} });
const extra = (id, label, icon, fill) => CMS.registerCustomPage({ id, label, icon, component: () => h('div', { className: 'kh3 hilfe', ref: (e) => { if (e && !e.firstChild) fill(e); } }) });
extra('aenderungen', 'Letzte Änderungen', 'history', (e) => lastChanges(e, { saved: afterReload }));
// The form shows afterwards what was saved, not what was typed.
CMS.registerEventListener({ name: 'preSave', handler: ({ entry }) => {
  const data = entry.get('data');
  if (!data?.get('gemeinde')) return undefined;
  const right = putRight(data.toJS());
  return data.set('gemeinde', right.gemeinde).set('besondere_gottesdienste', right.besondere_gottesdienste ?? []);
} });
CMS.registerEventListener({ name: 'postSave', handler: () => watch(true) });

const page = ([name, label, path, icon], reason) => ({
  name, label, icon: icon ?? 'lock', file: `content/${name}.md`, format: `seite-${name}`, readonly: Boolean(reason), preview_path: path, editor: { preview: false },
  fields: [{ name: 'inhalt', label: `Seite „${label}“`, widget: 'seite', seite: name, pfad: path, ...(reason ? { grund: reason } : {}) }],
});
const config = (backend) => ({
  load_config_file: false,
  backend,
  app_title: 'Website von Kirchehoch3',
  logo: { src: '../images/icon.svg' },
  site_url: new URL('..', location.href).href.replace(/\/$/, ''),
  media_folder: 'images',
  public_folder: '/images',
  asset_library: { readonly: true },
  editor: { preview: false, assistant: false, second_pane: false },
  theme: { colors: { accent: '#1f5446', neutral: '#8a8478', background: '#fdfcfa' }, border_radius: 8 },
  singletons: [
    { name: 'angaben', label: 'Termine und Angaben', icon: 'event', file: 'content/facts.json', format: 'angaben', editor: { preview: false }, field_groups: TABS.map(({ name, label, fields }) => ({ name, label, fields })) },
    { divider: true },
    ...PAGES.map((p) => page(p)),
    { divider: true },
    ...LOCKED.map(([name, label, path, reason]) => page([name, label, path], reason)),
  ],
});

const access = await fetch('zugang.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
if (!access) document.getElementById('nc-root').append(el('div', { class: 'kh3 leer' }, el('h1', {}, 'Website bearbeiten'), el('p', {}, 'Hier könnt ihr später Termine, Texte und Fotos ändern. In diesem Entwurf ist das noch nicht eingeschaltet.'), ...help()));
else {
  const server = new URL(access.server, location.href).href.replace(/\/$/, '');
  setPlace({ ...access, server });
  await CMS.init({ config: config({ name: 'gitea', repo: access.ablage, branch: access.zweig ?? 'main', base_url: server, api_root: `${server}/api/v1`, app_id: access.kennung, auth_methods: ['oauth'],
    commit_messages: { create: '{{collection}} „{{slug}}“ angelegt', update: 'Im Formular geändert: {{path}}', uploadMedia: 'Foto dazu: {{path}}' } }) });
  ways();
  document.addEventListener('click', (e) => { if (e.target.closest?.('[role=menuitem]')?.innerText.trim().endsWith('Abmelden')) signOut(); }, true);
  watch();
}
