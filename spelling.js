// Fixes typing mistakes by comparing each word with words the app already knows.
const Spelling = (() => {
  // How many letters were missed, added, changed or swapped.
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let before = [],
      last = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          row[j] = Math.min(row[j], before[j - 2] + 1);
      }
      before = last;
      last = row;
    }
    return last[b.length];
  }
  // `known` maps each known word to how often it appears. A word that starts a known one is left alone,
  // so results do not jump around while someone is still typing.
  function fixWord(word, known) {
    if (word.length < 4 || /\d/.test(word)) return word;
    for (const k of known.keys()) if (k.startsWith(word)) return word;
    const max = word.length < 6 ? 1 : 2;
    let best = word,
      score = Infinity;
    for (const [k, times] of known) {
      if (k.length < 4) continue;
      const d = distance(word, k, max);
      if (d > max) continue;
      // Closest first, then the same first letter, then the more common word.
      const s = d * 10 + (k[0] === word[0] ? 0 : 4) - Math.min(times, 100) / 100;
      if (s < score) {
        score = s;
        best = k;
      }
    }
    return best;
  }
  const fix = (words, known) => words.map((w) => fixWord(w, known));
  return { distance, fix };
})();
if (typeof module !== 'undefined') module.exports = Spelling;
