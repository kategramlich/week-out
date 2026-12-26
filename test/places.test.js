const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../engine.js');
const Places = require('../places.js');

const here = { name: 'Ann Arbor', lat: 42.2776, lon: -83.7409 };
let n = 1;
const page = (title, description, length = 12000, lat = 42.28, lon = -83.74) => ({
  pageid: n++,
  title,
  description,
  length,
  coordinates: [{ lat, lon }],
});
const kind = (...a) => Places.toPlace(page(...a), here)?.cat ?? null;

test('sorts real descriptions into the right kind', () => {
  assert.equal(
    kind(
      'University of Michigan Museum of Art',
      'Art museum of the University of Michigan in Ann Arbor, Michigan',
    ),
    'museums',
  );
  assert.equal(
    kind('Michigan Stadium', 'Home stadium of the Michigan Wolverines. Ann Arbor, Michigan'),
    'sports',
  );
  assert.equal(kind('State Theatre (Ann Arbor, Michigan)', 'Movie theater in Ann Arbor, Michigan'), 'movies');
  assert.equal(
    kind('Michigan Theater (Ann Arbor, Michigan)', 'Theater in Michigan, United States'),
    'theater',
  );
  assert.equal(kind('Blind Pig (venue)', 'American music venue in Ann Arbor, Michigan'), 'music');
  assert.equal(kind('The Ark (folk venue)', undefined), 'music');
  assert.equal(kind('Nichols Arboretum', 'Arboretum at the University of Michigan campus'), 'outdoors');
  assert.equal(kind('Detroit Observatory', 'United States historic place'), 'landmarks');
});
test('a baseball park is sports, not outdoors', () => {
  assert.equal(kind('Rate Field', 'Baseball park in Chicago, Illinois, US'), 'sports');
});
test('spots places that are gone from the first sentence', () => {
  assert.equal(Places.isGone('Chicago Coliseum was the name of three large indoor arenas.'), true);
  assert.equal(Places.isGone('Rate Field is a baseball stadium that was built in 1991.'), false);
  assert.equal(Places.isGone(''), false);
});
test('leaves out things you cannot visit', () => {
  for (const [t, d] of [
    ['University of Michigan', 'Public university in Ann Arbor, Michigan, US'],
    ['School of Music, Theatre, and Dance', 'Performing arts school at the University of Michigan'],
    ['Stockwell Hall', 'Residence hall at the University of Michigan'],
    ['Ann Arbor Film Festival', 'Film festival in Michigan, United States'],
    ['Old Bijou', 'Former movie theater in Michigan'],
    ['Tech Center', 'Business park in Michigan'],
    ['Michigan Alpha Chapter House of Phi Delta Theta', 'Historic house in Michigan, U.S.'],
    ['Ann Arbor, Michigan', 'City in Michigan, United States'],
  ])
    assert.equal(kind(t, d), null, t);
  assert.equal(kind('Tiny Park', 'Park in Michigan', 900), null);
});
test('measures distance', () => {
  assert.ok(Math.abs(Places.miles(38.98, -77.1, 38.9, -77.04) - 6.4) < 0.3);
  assert.equal(
    Places.toPlace(page('Far Museum', 'Museum in Michigan', 9000, 42.4, -83.74), here).area,
    'Over 6 miles',
  );
});
test('drops repeats and puts better-known places first', () => {
  const a = page('Small Museum', 'Museum in Michigan', 4000),
    b = page('Big Museum', 'Museum in Michigan', 60000);
  assert.deepEqual(
    Places.choose([a, b, a], here).map((p) => p.title),
    ['Big Museum', 'Small Museum'],
  );
});
test('a state narrows the town search', () => {
  const t = (admin1) => ({
    name: 'Portland',
    admin1,
    country: 'United States',
    country_code: 'US',
    feature_code: 'PPLA2',
  });
  assert.deepEqual(
    Places.narrow([t('Oregon'), t('Maine')], 'ME').map((r) => r.admin1),
    ['Maine'],
  );
});
test('places change from week to week but not within one', () => {
  const list = Places.choose(
    Array.from({ length: 30 }, (_, i) => page(`Museum ${i}`, 'Museum in Michigan')),
    here,
  );
  const week = (a, b) =>
    Engine.picks(list, { fb: {}, prefs: {} }, a, b)
      .map((p) => p.e.id)
      .join();
  assert.equal(week('2027-01-04', '2027-01-10'), week('2027-01-07', '2027-01-10'));
  assert.notEqual(week('2027-01-04', '2027-01-10'), week('2027-01-11', '2027-01-17'));
});

test('puts map-style hours into plain words', () => {
  assert.equal(
    Places.sayHours('Mo-Fr 09:00-17:30; Sa 10:00-16:00; Su off'),
    'Mon to Fri 9 am to 5:30 pm; Sat 10 am to 4 pm; Sun closed',
  );
  assert.equal(Places.sayHours('24/7'), 'Open 24 hours');
  assert.equal(Places.sayHours('Tu-Su 11:00-24:00'), 'Tue to Sun 11 am to midnight');
  assert.equal(Places.sayHours('sunrise-sunset'), 'Sunrise to sunset');
  assert.equal(Places.sayHours('Mo[1] 10:00-12:00 "by appointment"'), '');
  assert.equal(Places.sayHours(undefined), '');
});

test('a place search keeps only titles that match', () => {
  assert.ok(Places.named('Longwood Gardens', 'longwood gardens'));
  assert.ok(Places.named('National Air and Space Museum', 'air space museum'));
  assert.ok(!Places.named('Hannah Freeman', 'Longwood Gardens'));
  assert.ok(!Places.named('List of museums in Maryland', 'museums'));
  assert.ok(!Places.named('Chestertown Armory', 'Easton, MD'));
});
