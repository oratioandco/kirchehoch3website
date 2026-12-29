// Which files of the store the form writes. The door (tuer.mjs) takes only these, and only these go from there to the website.

import { PAGES } from '../../admin/js/felder.mjs';

export const PHOTO = /^images\/foto-[\w-]+-\d+\.jpg$/;
export const OFFERED = ['content/facts.json', ...PAGES.map(([name]) => `content/${name}.md`)];
export const isOffered = (path) => OFFERED.includes(path);
