// Checks events.json before it goes live. Run: npm run check
const fs = require('fs');
const path = require('path');

const CATS = ['theater', 'movies', 'sports', 'music', 'local'];
const AREAS = [
  'Downtown Bethesda',
  'Montgomery Mall',
  'North Bethesda',
  'Pike & Rose',
  'Rockville',
  'Olney',
  'College Park',
  'Wolf Trap',
  'Washington, DC',
  'Northern Virginia',
  'Baltimore',
  'Annapolis',
  'Frederick',
];
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

function check(data) {
  const errors = [],
    ids = new Set();
  const realDate = (s) => {
    if (!DATE.test(s)) return false;
    const [y, m, d] = s.slice(0, 10).split('-').map(Number),
      x = new Date(y, m - 1, d);
    return x.getMonth() === m - 1 && x.getDate() === d;
  };
  if (!realDate(data.checked || '')) errors.push('"checked" needs a date');
  for (const e of data.events || []) {
    const bad = (msg) => errors.push(`${e.id || e.title || '?'}: ${msg}`);
    for (const k of ['id', 'title', 'venue', 'blurb']) if (!e[k]) bad(`missing ${k}`);
    if (ids.has(e.id)) bad('duplicate id');
    ids.add(e.id);
    if (!CATS.includes(e.cat)) bad(`unknown cat "${e.cat}"`);
    if (!AREAS.includes(e.area)) bad(`unknown area "${e.area}"`);
    if (!Array.isArray(e.tags) || !e.tags.length) bad('needs tags');
    if (e.price != null && typeof e.price !== 'number') bad('price must be a number or null');
    for (const k of ['url', 'buy'])
      if (e[k] && !e[k].startsWith('https://')) bad(`${k} must start with https://`);
    if (!e.url) bad('missing url');
    if (!e.about) bad('missing about');
    if ('since' in e && !/^\d{4}-\d{2}-\d{2}$/.test(e.since)) bad('since must be a date like 2027-01-31');
    for (const k of ['about', 'hours', 'cost', 'tips'])
      if (k in e && (typeof e[k] !== 'string' || !e[k])) bad(`${k} must be text`);
    if ('closed' in e && !(e.run && Array.isArray(e.closed) && e.closed.every((x) => x >= 0 && x <= 6)))
      bad('closed needs a run and a list of weekdays, 0 for Sunday to 6 for Saturday');
    if (e.run) {
      if (e.run.length !== 2 || !e.run.every(realDate) || e.run[0] > e.run[1]) bad('run needs [start, end]');
    } else if (!e.dates?.length || !e.dates.every(realDate)) bad('needs valid dates or a run');
  }
  if (!data.events?.length) errors.push('no events');
  return errors;
}

module.exports = check;
if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'events.json'), 'utf8'));
  const errors = check(data);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`${data.events.length} events look good (checked ${data.checked}).`);
}
