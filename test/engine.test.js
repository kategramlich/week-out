const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../engine.js');
const check = require('../scripts/check-events.js');

const ev = (id, cat, tags, extra = {}) => ({
  id,
  title: id,
  cat,
  tags,
  area: 'Rockville',
  venue: 'Hall',
  price: null,
  dates: ['2027-01-20T19:00'],
  ...extra,
});
const events = [
  ev('jazz1', 'music', ['jazz']),
  ev('jazz2', 'music', ['jazz']),
  ev('rock', 'music', ['rock & pop']),
  ev('play', 'theater', ['play']),
  ev('game', 'sports', ['college sports']),
  ev('late', 'music', ['jazz'], { dates: ['2027-01-20T21:00'] }),
  ev('pricey', 'theater', ['musical'], { price: 90 }),
  ev('far', 'local', ['art'], { area: 'Olney' }),
  ev('next', 'local', ['art'], { dates: ['2027-01-27T19:00'] }),
];
const WEEK = ['2027-01-18', '2027-01-24'];
const state = (fb = {}, prefs = {}) => ({ fb, prefs });
const rate = (id, v, why) => ({
  [id]: {
    v,
    why,
    t: 1,
    s: Engine.snap(
      events.find((e) => e.id === id),
      '2027-01-20T19:00',
    ),
  },
});
const ids = (s, n = 5) => Engine.picks(events, s, ...WEEK, n).map((p) => p.e.id);

test('gives up to five picks, all from the chosen week', () => {
  const got = ids(state());
  assert.equal(got.length, 5);
  assert.ok(!got.includes('next'));
});
test('a rated event leaves the picks', () => {
  assert.ok(!ids(state(rate('play', 'no', 'kind')), 9).includes('play'));
});
test('liking jazz puts more jazz ahead of rock', () => {
  const by = Object.fromEntries(
    Engine.picks(events, state(rate('jazz1', 'loved')), ...WEEK, 9).map((p) => [p.e.id, p.s]),
  );
  assert.ok(by.jazz2 > by.rock);
});
test('"too far" lowers the place, not the kind of event', () => {
  const w = Engine.learn(state(rate('far', 'no', 'far')));
  assert.ok(w.area.Olney < 0);
  assert.equal(w.tag.art, undefined);
});
test('settings hide what they should', () => {
  const got = ids(state({}, { max: 50, early: true, cats: { sports: 'skip' }, off: ['Olney'] }), 9);
  for (const id of ['pricey', 'late', 'game', 'far']) assert.ok(!got.includes(id), id);
});
test('merging two devices keeps the newest answer', () => {
  const m = Engine.merge({ fb: { a: { v: 'yes', t: 1 } } }, { fb: { a: { v: 'no', t: 2 } } });
  assert.equal(m.fb.a.v, 'no');
});
test('events.json is valid', () => assert.deepEqual(check(require('../events.json')), []));

const many = [
  ...['a', 'b', 'c', 'd', 'e'].map((id) => ev(id, 'music', ['jazz'])),
  ...['f', 'g', 'h'].map((id) => ev(id, 'theater', ['play'])),
  ...['i', 'j'].map((id) => ev(id, 'local', ['art'])),
  ev('k', 'sports', ['college sports']),
];
test('a loved kind gets a share and the rest stays varied', () => {
  const kinds = (prefs) => Engine.picks(many, state({}, prefs), ...WEEK).map((p) => p.e.cat);
  const one = kinds({ cats: { music: 'love' } });
  assert.equal(one.filter((c) => c === 'music').length, 2);
  assert.equal(new Set(one).size, 4);
  const two = kinds({ cats: { music: 'love', theater: 'love' } });
  assert.equal(two.filter((c) => c === 'music' || c === 'theater').length, 3);
});
test('one kind lists everything that week except what was turned down', () => {
  const s = state({ a: { v: 'yes' }, b: { v: 'no' } }, { cats: { music: 'skip' } });
  const got = Engine.list(many, s, ...WEEK, 'music').map((x) => x.e.id);
  assert.deepEqual(got, ['a', 'c', 'd', 'e']);
});

test('lists by area, and "today" skips weekdays a show is closed', () => {
  const show = ev('show', 'theater', ['play'], {
    dates: undefined,
    run: ['2027-01-01', '2027-02-01'],
    closed: [1],
    area: 'Baltimore',
  });
  const on = (a, b) => Engine.list([show, ...many], state(), a, b, '', 'Baltimore').length;
  assert.equal(on('2027-01-18', '2027-01-18'), 0); // a Monday
  assert.equal(on('2027-01-19', '2027-01-19'), 1);
  assert.equal(on('2027-01-18', '2027-01-24'), 1);
});
