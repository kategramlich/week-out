// Picks and learning. Pure functions, no page access.
const Engine = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = (s) => new Date(s.slice(0, 10) + 'T00:00');
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = (d) => add(d, -((d.getDay() + 6) % 7));

  // Part of the week a dated showing falls in; runs have none, since you choose the day.
  function slot(when) {
    if (!when || when.length < 11) return null;
    const h = +when.slice(11, 13),
      wd = day(when).getDay(),
      wkend = wd === 0 || wd === 6;
    if (h >= 20) return 'late';
    return (wkend ? 'weekend ' : 'weekday ') + (h >= 17 || (wd === 5 && h >= 17) ? 'evenings' : 'daytime');
  }
  // Dates of an event between two day keys, from now on.
  function occurs(e, from, to) {
    if (e.run) {
      const a = e.run[0] > from ? e.run[0] : from,
        b = e.run[1] < to ? e.run[1] : to;
      if (a > b) return [];
      if (!e.closed) return [null];
      // Shows that skip some weekdays, such as Mondays, need at least one open day in the range.
      for (let i = 0; i < 7; i++) {
        const d = add(day(a), i);
        if (key(d) > b) break;
        if (!e.closed.includes(d.getDay())) return [null];
      }
      return [];
    }
    // Leave out showings that have already started today.
    return (e.dates || []).filter(
      (x) => x.slice(0, 10) >= from && x.slice(0, 10) <= to && !(x.length > 10 && api.now && x < api.now),
    );
  }
  // Movie runs have no fixed closing date, so never call them a last chance.
  const ends = (e) => e.run && e.cat !== 'movies' && !e.place;
  // Places are open every week, so shuffle them by week. The same week always gives the same order.
  const shuffle = (text) => {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const lastDay = (e) => (e.run ? e.run[1] : e.dates[e.dates.length - 1].slice(0, 10));
  const snap = (e, when) => ({
    title: e.title,
    cat: e.cat,
    area: e.area,
    tags: e.tags,
    price: e.price ?? null,
    slot: slot(when),
    when: when || null,
    last: lastDay(e),
  });

  // Turns every rating into weights for kinds, tags, places and times.
  function learn(state) {
    const w = { cat: {}, tag: {}, area: {}, slot: {}, cost: 0, n: 0, seen: {} };
    const up = (o, k, v) => {
      if (k) o[k] = (o[k] || 0) + v;
    };
    for (const f of Object.values(state.fb || {})) {
      if (!f.v || !f.s) continue;
      const { cat, tags = [], area, slot, price } = f.s;
      w.n++;
      w.seen[cat] = (w.seen[cat] || 0) + 1;
      const all = (c, t, a) => {
        up(w.cat, cat, c);
        tags.forEach((x) => up(w.tag, x, t));
        up(w.area, area, a);
      };
      if (f.v === 'yes') {
        all(0.5, 0.8, 0.25);
        up(w.slot, slot, 0.2);
      }
      if (f.v === 'loved') {
        all(0.9, 1.4, 0.5);
        up(w.slot, slot, 0.4);
      }
      if (f.v === 'ok') all(0.1, 0.1, 0);
      if (f.v === 'bad') all(-0.4, -1.2, 0);
      if (f.v === 'no') {
        if (f.why === 'kind') all(-0.35, -1.1, 0);
        if (f.why === 'far') up(w.area, area, -1.6);
        if (f.why === 'time') up(w.slot, slot, -1.4);
        if (f.why === 'cost') {
          w.cost += 0.8;
          if (price == null) up(w.cat, cat, -0.2);
        }
      }
    }
    return w;
  }
  // Longer drives start slightly behind, until someone shows they like going there.
  const DRIVE = { Baltimore: 0.5, Annapolis: 0.5, Frederick: 0.4, 'Northern Virginia': 0.1 };
  const soft = (x, m) => m * Math.tanh((x || 0) / m);

  function score(e, when, state, w) {
    const p = state.prefs || {},
      like = (p.cats || {})[e.cat];
    let s = 2 + (like === 'love' ? 1.6 : 0);
    s += soft(w.cat[e.cat], 2) + soft(w.area[e.area], 2.5) + soft(w.slot[slot(when)], 2);
    s += e.tags.reduce((t, x) => t + soft(w.tag[x], 2.5), 0) / Math.sqrt(e.tags.length || 1);
    if (e.price >= 40) s -= soft(w.cost, 2);
    if (!e.run) s += 0.4;
    s -= DRIVE[e.area] || 0;
    if (state.boost?.has(e.id)) s += 1.2;
    if (e.venue === 'AMC Montgomery 16') s += 0.3; // the closest big theater, so a small head start
    return s;
  }
  function allowed(e, when, state) {
    const p = state.prefs || {};
    if ((p.cats || {})[e.cat] === 'skip' || (p.off || []).includes(e.area)) return false;
    if (p.max && e.price != null && e.price > p.max) return false;
    if (p.early && slot(when) === 'late') return false;
    return true;
  }
  // A short, honest reason built from what was rated.
  function reason(e, when, state, w, wk) {
    const best = e.tags.filter((t) => w.tag[t] > 0.3).sort((a, b) => w.tag[b] - w.tag[a])[0];
    if (best === 'intimate venue') return 'A small venue, which you tend to like';
    if (best) {
      const src = Object.values(state.fb).find(
        (f) => (f.v === 'loved' || f.v === 'yes') && f.s?.tags?.includes(best) && f.s.title !== e.title,
      );
      return src ? `Because you liked ${src.s.title}` : `You tend to like ${best}`;
    }
    if (ends(e) && e.run[1] >= wk[0] && e.run[1] <= wk[1]) return 'Last chance to see it';
    if (((state.prefs || {}).cats || {})[e.cat] === 'love') return 'One of your favorites';
    if (!e.place && w.area[e.area] > 0.4) return `You like going to ${e.area}`;
    return '';
  }
  function picks(events, state, from, to, n = 5) {
    const w = learn(state),
      out = [],
      cats = {},
      areas = {},
      left = [];
    for (const e of events) {
      const f = (state.fb || {})[e.id];
      if (f && f.v) continue;
      const o = occurs(e, from, to).filter((x) => allowed(e, x, state));
      if (!o.length) continue;
      const when = o
        .slice()
        .sort((a, b) => score(e, b, state, w) - score(e, a, state, w) || (a < b ? -1 : 1))[0];
      let s = score(e, when, state, w);
      if (ends(e) && e.run[1] <= to) s += 0.6;
      if (e.place) s += 0.8 * e.fame + 0.9 * shuffle(e.id + to);
      left.push({ e, when, s, others: o.length - 1 });
    }
    const take = (x, wild) => {
      left.splice(left.indexOf(x), 1);
      cats[x.e.cat] = (cats[x.e.cat] || 0) + 1;
      areas[x.e.area] = (areas[x.e.area] || 0) + 1;
      out.push({
        ...x,
        wild,
        why: wild ? 'Something different, to see what you think' : reason(x.e, x.when, state, w, [from, to]),
      });
    };
    const adj = (x) => x.s - 1.1 * (cats[x.e.cat] || 0) - 0.3 * (areas[x.e.area] || 0);
    const top = (from = left) => from.reduce((a, b) => (adj(b) > adj(a) + 1e-9 ? b : a));
    // Kinds marked "Love" always get a share: two spots for one kind, three for two, and so on.
    // The rest go to other kinds, so the week stays varied.
    const likes = (state.prefs || {}).cats || {},
      isLoved = (x) => likes[x.e.cat] === 'love',
      share = Math.min(n - 1, 1 + new Set(left.filter(isLoved).map((x) => x.e.cat)).size);
    while (out.length < share) {
      const loved = left.filter((x) => isLoved(x) && x.s > 0);
      if (!loved.length) break;
      take(top(loved));
    }
    const some = out.length > 0;
    while (left.length && out.length < (some || w.n >= 3 ? n - 1 : n)) {
      const others = left.filter((x) => !isLoved(x) && x.s > 0);
      take(top(some && others.length ? others : left));
    }
    // Once there is some history, keep one slot for the kind rated least so tastes can still change.
    if (left.length && out.length < n) {
      const pool = left.filter((x) => !cats[x.e.cat] && x.s > 0);
      if (pool.length)
        take(pool.sort((a, b) => (w.seen[a.e.cat] || 0) - (w.seen[b.e.cat] || 0) || b.s - a.s)[0], true);
      else take(top());
    }
    return out.sort((a, b) => ((a.when || '9') < (b.when || '9') ? -1 : 1));
  }
  // Everything of one kind, in one area, or both, in the chosen days, soonest first. Saved events stay in, turned-down ones don't.
  // Asking for a kind by name beats having it set to "Skip".
  function list(events, state, from, to, cat, area) {
    const ask = { ...state, prefs: { ...state.prefs } };
    if (cat) ask.prefs.cats = {};
    if (area) ask.prefs.off = [];
    return events
      .filter((e) => (!cat || e.cat === cat) && (!area || e.area === area))
      .filter((e) => [undefined, null, 'yes'].includes((state.fb || {})[e.id]?.v))
      .map((e) => {
        const o = occurs(e, from, to).filter((x) => allowed(e, x, ask));
        return { e, when: o[0] || null, others: o.length - 1 };
      })
      .filter((x) => x.others >= 0)
      .sort((a, b) => (a.when || '9').localeCompare(b.when || '9'));
  }
  // Same person on two devices: newest answer per event wins.
  function merge(a, b) {
    const reset = Math.max(a.reset || 0, b.reset || 0),
      fb = {};
    for (const src of [a.fb || {}, b.fb || {}])
      for (const [k, f] of Object.entries(src))
        if ((f.t || 0) > reset && (!fb[k] || f.t > fb[k].t)) fb[k] = f;
    const newer = (b.pt || 0) > (a.pt || 0) ? b : a;
    return { fb, reset, prefs: newer.prefs || {}, pt: newer.pt || 0 };
  }
  const api = {
    key,
    day,
    add,
    monday,
    slot,
    occurs,
    lastDay,
    snap,
    learn,
    picks,
    list,
    merge,
    allowed,
    now: '',
  };
  return api;
})();
if (typeof module !== 'undefined') module.exports = Engine;
