const test = require('node:test');
const assert = require('node:assert/strict');
const Spelling = require('../spelling.js');

const known = new Map(
  'annapolis baltimore comedy concert hamilton jazz movies movie strathmore theater symphony eastern'
    .split(' ')
    .map((w, i) => [w, i + 1]),
);
const fix = (text) => Spelling.fix(text.split(' '), known).join(' ');

test('fixes missed, added, changed and swapped letters', () => {
  assert.equal(fix('anapolis'), 'annapolis');
  assert.equal(fix('comdey'), 'comedy');
  assert.equal(fix('hamliton'), 'hamilton');
  assert.equal(fix('theatter'), 'theater');
  assert.equal(fix('symphany concrt'), 'symphony concert');
});
test('leaves correct, half-typed, short and unknown words alone', () => {
  for (const w of ['comedy', 'com', 'hamil', 'jaz', 'zoo', 'longwood', '2027']) assert.equal(fix(w), w);
});
