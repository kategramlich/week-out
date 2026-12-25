{
  const $ = (i) => document.getElementById(i),
    E = Engine,
    LS = 'weekout:v1';
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const CATS = {
    theater: 'Theater',
    movies: 'Movies',
    sports: 'Sports',
    music: 'Live music',
    local: 'Local fun',
    museums: 'Museums',
    outdoors: 'Outdoors',
    landmarks: 'Landmarks',
    fun: 'Zoos and rides',
  };
  const params = new URLSearchParams(location.search);
  // The hand-checked event list covers this area. Personal links stay on it unless they name another.
  const HOME = { name: 'Bethesda', label: 'Bethesda, MD', lat: 38.9807, lon: -77.1003 },
    TRY = [
      HOME,
      { name: 'Ann Arbor', label: 'Ann Arbor, MI', lat: 42.2776, lon: -83.7409 },
      { name: 'Chicago', label: 'Chicago, IL', lat: 41.85, lon: -87.65 },
    ],
    AREA = 'weekout:area',
    FOUND = 'weekout:places',
    eventsOnly = params.has('for') && !params.has('area');
  let here = HOME,
    first = false,
    checked = '';
  // Only offer kinds of outing that this area has.
  const kinds = () =>
    Object.entries(CATS).filter(([c], i) => (evs.length ? evs.some((e) => cc(e.cat) === c) : i < 5));
  const cc = (c) => (CATS[c] ? c : 'local');
  const AREAS = [
    'Downtown Bethesda',
    'Montgomery Mall',
    'North Bethesda',
    'Pike & Rose',
    'Rockville',
    'Olney',
    'College Park',
    'Wolf Trap',
  ];
  let S = { fb: {}, prefs: {}, pt: 0, reset: 0 },
    evs = [],
    wk = 0,
    filter = '',
    only = '', // the kind chosen on Picks, or '' for a mix
    shown = 12,
    tab = 'home',
    asking = null,
    undo = null,
    tt,
    loaded = false;
  try {
    S = E.merge(S, JSON.parse(localStorage.getItem(LS)) || {});
  } catch {}
  const ic = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const today = () => new Date(),
    tk = () => E.key(today());
  const fmt = (d, o) => d.toLocaleDateString('en-US', o);
  const md = (s) => fmt(E.day(s), { month: 'short', day: 'numeric' });
  const time = (w) => {
    if (!w || w.length < 11) return '';
    let h = +w.slice(11, 13),
      m = w.slice(14, 16);
    return `${h % 12 || 12}${m === '00' ? '' : ':' + m} ${h < 12 ? 'am' : 'pm'}`;
  };
  const long = (w) =>
    w
      ? fmt(E.day(w), { weekday: 'long', month: 'long', day: 'numeric' }) +
        (time(w) ? `, ${time(w)}` : ', see site for time')
      : '';
  const week = () => {
    const m = E.add(E.monday(today()), wk * 7),
      a = E.key(m),
      b = E.key(E.add(m, 6));
    return [a < tk() ? tk() : a, b];
  };
  function persist() {
    try {
      localStorage.setItem(LS, JSON.stringify(S));
    } catch {}
  }
  function rate(id, v, why, when) {
    const e = evs.find((x) => x.id === id),
      old = S.fb[id];
    mark();
    S.fb[id] = { v, why: why || null, t: Date.now(), s: old?.s || (e && E.snap(e, when || null)) };
    // Keep a copy of a place, so My list still works after switching towns.
    if (e?.place && !S.fb[id].s.e) S.fb[id].s.e = e;
    asking = null;
    persist();
    draw();
    toast(
      {
        yes: 'Added to your list',
        no: 'Got it. Your picks are updated.',
        loved: 'Glad you loved it',
        ok: 'Thanks, noted',
        bad: 'Thanks, noted',
      }[v] || 'Removed',
      () => {
        S.fb[id] = old ? { ...old, t: Date.now() } : { v: null, t: Date.now() };
        persist();
        draw();
      },
    );
  }
  function toast(m, u) {
    undo =
      u &&
      (() => {
        mark();
        u();
      });
    $('toast').lastChild.hidden = !u;
    $('toast').firstChild.textContent = m;
    $('toast').hidden = false;
    clearTimeout(tt);
    tt = setTimeout(() => ($('toast').hidden = true), 7000);
  }
  $('toast').lastChild.onclick = () => {
    $('toast').hidden = true;
    undo?.();
  };
  const link = (u) => (/^https:\/\//.test(u || '') ? esc(u) : '#');
  const price = (e) => (e.price != null ? `From $${esc(e.price)}` : '');
  function cal(s, id, url) {
    const w = s.when;
    if (!w || w.length < 11) return '';
    const d = new Date(w),
      z = (x) =>
        E.key(x).replace(/-/g, '') +
        'T' +
        String(x.getHours()).padStart(2, '0') +
        String(x.getMinutes()).padStart(2, '0') +
        '00';
    const e = evs.find((x) => x.id === id);
    return `<a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(s.title)}&dates=${z(d)}/${z(new Date(+d + 9e6))}&ctz=America/New_York&location=${encodeURIComponent(e ? e.venue + ', ' + e.area : s.area)}">Add to Google Calendar</a>`;
  }
  const PLACE = {
    'AMC Montgomery 16': 'AMC Montgomery 16, 7101 Democracy Blvd, Bethesda, MD 20817',
    iPic: 'IPIC Theaters, 11830 Grand Park Ave, North Bethesda, MD 20852',
    'Bethesda Row Cinema': 'Landmark Bethesda Row Cinema, 7235 Woodmont Ave, Bethesda, MD 20814',
    'Cinema Art Bethesda': 'Landmark Bethesda Row Cinema, 7235 Woodmont Ave, Bethesda, MD 20814',
    'Bethesda Theater': 'Bethesda Theater, 7719 Wisconsin Ave, Bethesda, MD 20814',
    'Round House Theatre': 'Round House Theatre, 4545 East-West Hwy, Bethesda, MD',
    'F. Scott Fitzgerald Theatre': 'F. Scott Fitzgerald Theatre, 603 Edmonston Dr, Rockville, MD 20851',
    'The Barns at Wolf Trap': 'The Barns at Wolf Trap, 1635 Trap Rd, Vienna, VA 22182',
    'Olney Theatre Center': 'Olney Theatre Center, 2001 Olney Sandy Spring Rd, Olney, MD 20832',
    'Music Center at Strathmore': 'Music Center at Strathmore, 5301 Tuckerman Ln, North Bethesda, MD 20852',
    'The Mansion at Strathmore': 'The Mansion at Strathmore, 10701 Rockville Pike, North Bethesda, MD 20852',
    'Glenview Mansion': 'Glenview Mansion, 603 Edmonston Dr, Rockville, MD 20851',
    'Rockville Town Square': 'Rockville Town Square, 131 Gibbs St, Rockville, MD 20850',
    'Xfinity Center': 'Xfinity Center, 8500 Paint Branch Dr, College Park, MD 20742',
    'Pike & Rose': 'Pike & Rose, 11580 Old Georgetown Rd, North Bethesda, MD 20852',
  };
  const TOWN = {
    'Downtown Bethesda': 'Bethesda, MD',
    'Pike & Rose': 'North Bethesda, MD',
    'Wolf Trap': 'Vienna, VA',
  };
  const dir = (e) =>
    e.place
      ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}">Directions</a>`
      : /see listing|tba/i.test(e.venue)
        ? ''
        : `<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(PLACE[e.venue] || e.venue + ', ' + (TOWN[e.area] || e.area + ', MD'))}">Directions</a>`;
  const buy = (e) => {
    const site = e.place && DETAILS[e.id]?.site;
    if (site) return `<a class="btn" href="${link(site)}">Official site</a>`;
    return e.buy ? `<a class="btn" href="${link(e.buy)}">${esc(e.buyLabel || 'Buy tickets')}</a>` : '';
  };

  // What shows under a name when it is opened, so there is no need to visit a site for the basics.
  const DKEY = 'weekout:details';
  let DETAILS = {};
  try {
    DETAILS = JSON.parse(localStorage.getItem(DKEY)) || {};
  } catch {}
  function info(e) {
    const d = (e.place && DETAILS[e.id]) || {},
      waiting = e.place && !d.t,
      fact = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : ''),
      coming = (e.dates || []).filter((x) => x.slice(0, 10) >= tk()),
      when = coming.length
        ? coming
            .slice(0, 6)
            .map((x) => esc(short(x)))
            .join('<br>') + (coming.length > 6 ? '<br>and more' : '')
        : '',
      hours = esc(e.hours || d.hours || ''),
      where = e.place ? '' : esc(PLACE[e.venue] || e.venue || '');
    return `${d.photo ? `<img src="${link(d.photo)}" alt="${esc(e.title)}" loading="lazy">` : ''}<p>${esc(d.about || e.about || e.blurb)}</p><dl>${
      e.place
        ? fact('Hours', waiting ? 'Looking them up' : hours || 'Not listed. Check the site or call first.')
        : fact('When', [when, hours].filter(Boolean).join('<br>') || 'See the ticket page for times.')
    }${fact('Cost', esc(e.cost || d.cost || (e.price != null ? `From $${e.price}` : '')) || (e.place ? '' : e.buy ? 'Not listed. See the ticket page.' : ''))}${fact('Where', where)}${fact('Phone', esc(d.phone || ''))}${fact('Tips', esc(e.tips || ''))}</dl>${
      e.place && !waiting
        ? `<p class="src">${d.photo ? 'Text and photo' : 'Text'}: <a href="${link(e.url)}">Wikipedia</a>.${d.hours || d.phone ? ' Hours and phone: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, and may be out of date.' : ''}</p>`
        : ''
    }`;
  }
  const short = (x) => long(x).replace(/^(\w{3})\w*, (\w{3})\w*/, (_, day, month) => `${day}, ${month}`);
  const links = (e) =>
    `<div class="lk">${buy(e)}${dir(e)}${!e.place && e.url && e.url !== e.buy ? `<a href="${link(e.url)}">Website</a>` : ''}</div>`;
  const looking = new Set();
  async function lookUp(id) {
    const e = evs.find((x) => x.id === id) || S.fb[id]?.s?.e;
    if (!e?.place || looking.has(id) || Date.now() - (DETAILS[id]?.t || 0) < 14 * 864e5) return;
    looking.add(id);
    let d;
    try {
      d = { ...(await Places.details(e)), t: Date.now() };
    } catch {
      // Shown for now, but not saved, so the next visit tries again.
      d = { t: 1 };
    }
    looking.delete(id);
    DETAILS[id] = d;
    try {
      const keep = Object.entries(DETAILS)
        .filter(([, x]) => x.t > 1)
        .sort((a, b) => b[1].t - a[1].t)
        .slice(0, 60);
      localStorage.setItem(DKEY, JSON.stringify(Object.fromEntries(keep)));
    } catch {}
    document.querySelectorAll('[data-info]').forEach((x) => {
      if (x.dataset.info === id) x.innerHTML = info(e) + links(e);
    });
  }
  const WHY = [
    ['kind', 'Not my kind of thing'],
    ['time', 'Bad time'],
    ['far', 'Too far'],
    ['cost', 'Too expensive'],
    ['busy', 'Just busy'],
  ];

  // Back and Redo cover every action: ratings, settings, weeks and tabs.
  let past = [],
    ahead = [],
    moving = false;
  const now = () => ({ S: { ...S, fb: { ...S.fb } }, tab, wk, filter, only });
  const bar = () => {
    $('back').disabled = !past.length;
    $('fwd').disabled = !ahead.length;
  };
  function mark() {
    past.push(now());
    if (past.length > 60) past.shift();
    ahead = [];
    bar();
  }
  function step(from, to) {
    const v = from.pop();
    if (!v) return;
    const cur = now(),
      t = Date.now(),
      fb = {};
    to.push(cur);
    // Changed answers get a fresh time, so merging always keeps the newest.
    for (const id of new Set([...Object.keys(S.fb), ...Object.keys(v.S.fb)])) {
      const x = S.fb[id],
        y = v.S.fb[id];
      fb[id] = x && y && x.v === y.v && x.why === y.why ? x : { ...(y || { v: null }), t };
    }
    const answers = Object.keys(fb).some((id) => (fb[id].v || null) !== (S.fb[id]?.v || null)),
      prefs = JSON.stringify(v.S.prefs) !== JSON.stringify(S.prefs);
    S = { fb, prefs: v.S.prefs, pt: prefs ? (v.S.pt ? t : 0) : S.pt, reset: S.reset };
    wk = v.wk;
    filter = v.filter;
    only = v.only;
    asking = null;
    if (answers || prefs) persist();
    bar();
    $('toast').hidden = true;
    if (v.tab !== tab) {
      moving = true;
      location.hash = v.tab;
      route();
    } else draw();
    if (answers || prefs) toast(from === past ? 'Undone' : 'Put back', null);
  }

  const open = new Set();
  // One line per event. The name opens tickets and directions in place; thumbs answer without opening.
  function line(o) {
    const { id, cat, e, when, sc } = o,
      k = sc + id,
      on = open.has(k),
      yes = S.fb[id]?.v === 'yes',
      a = esc(id),
      w = esc(when || '');
    return `<div class="ev ${cc(cat)}" data-id="${a}"><div class="ln1"><button class="nm" data-open="${esc(k)}" aria-expanded="${on}">${ic(cc(cat))}<span><b>${esc(o.title)}${ic('chev')}</b><small>${o.meta}</small>${o.why ? `<small class="y">${esc(o.why)}</small>` : ''}</span></button><div class="th">${yes ? `<button class="on" data-r="" data-id="${a}" aria-label="On your list. Remove ${esc(o.title)}">${ic('check')}</button>` : `<button data-yes="${a}" data-when="${w}" aria-label="I'd go to ${esc(o.title)}">${ic('up')}</button><button data-ask="${asking === k ? '' : esc(k)}" aria-label="Not for me: ${esc(o.title)}">${ic('down')}</button>`}</div></div>
${asking === k ? `<div class="ask"><b>What put you off?</b><div class="row">${WHY.map(([y, t]) => `<button data-no="${a}" data-why="${y}" data-when="${w}">${t}</button>`).join('')}<button data-ask="">Go back</button></div></div>` : ''}<div class="more" ${on ? '' : 'hidden'}>${o.body}</div></div>`;
  }
  const at = (e) =>
    e.place ? esc(e.venue) : esc(e.venue.includes(e.area) ? e.venue : `${e.venue}, ${e.area}`);
  function item(p, sc, date) {
    const e = p.e,
      t = p.when
        ? (date ? md(p.when) + (time(p.when) ? ', ' : '') : '') +
          (time(p.when) || (date ? '' : 'See site for time'))
        : e.place
          ? 'Any day'
          : e.run[0] > tk()
            ? 'Opens ' + md(e.run[0])
            : cc(e.cat) === 'movies'
              ? 'Now showing'
              : 'Through ' + md(e.run[1]);
    return line({
      id: e.id,
      cat: e.cat,
      e,
      when: p.when,
      sc,
      title: e.title,
      why: p.why,
      meta: `${t} · ${at(e)}`,
      body: `<div data-info="${esc(e.id)}">${info(e)}${links(e)}</div>`,
    });
  }
  const dayName = (s) =>
    s === tk() ? 'Today' : fmt(E.day(s), { weekday: 'long', month: 'long', day: 'numeric' });
  // Rows under shared day headings, so a week reads like one calendar page.
  function days(rows, anyday) {
    let last = null;
    return rows
      .map(([d, html]) => {
        const head =
          d === last
            ? ''
            : `<h3 class="day">${d === '~' ? 'Places to visit any day' : d ? dayName(d) : anyday}</h3>`;
        last = d;
        return head + html;
      })
      .join('');
  }
  const empty = (h, p, to, b) =>
    `<div class="sm empty"><h3>${h}</h3><p class="soft">${p}</p>${to ? `<a class="btn" href="#${to}">${b}</a>` : ''}</div>`;
  const range = (a, b) =>
    a === b
      ? md(a)
      : `${md(a)} to ${E.day(a).getMonth() === E.day(b).getMonth() ? E.day(b).getDate() : md(b)}`;
  const planned = (id, f, sc = 'l') => {
    const e = evs.find((x) => x.id === id) || f.s.e,
      s = f.s,
      t = s.when
        ? sc === 'n'
          ? long(s.when)
          : time(s.when) || 'See site for time'
        : e?.place
          ? 'Any day'
          : cc(s.cat) === 'movies'
            ? 'Pick a showtime'
            : 'Until ' + md(s.last);
    return line({
      id,
      cat: s.cat,
      e,
      when: s.when,
      sc,
      title: s.title,
      meta: `${esc(t)}${e ? ' · ' + (e.place && e.near ? 'Near ' + esc(e.near) : at(e)) : ''}`,
      body: `${e ? `<div data-info="${esc(id)}">${info(e)}${links(e)}</div>` : ''}<div class="lk">${cal(s, id)}</div><div class="row">${s.when ? '' : `<button data-r="loved" data-id="${esc(id)}">Went, loved it</button><button data-r="bad" data-id="${esc(id)}">Went, didn't like it</button>`}<button data-r="" data-id="${esc(id)}">Remove</button></div>`,
    });
  };
  function draw() {
    const n = today();
    E.now =
      tk() + 'T' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
    const [a, b] = week(),
      h = n.getHours();
    $('greet').textContent =
      `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}! Here's ${eventsOnly ? "what's on" : 'what to do'} around ${here.name}.`;
    $('where-now').textContent = here.label;
    $('wkname').textContent = wk === 0 ? 'This week' : wk === 1 ? 'Next week' : 'Week of';
    $('wkdates').textContent = range(a, b);
    $('prev').disabled = wk === 0;
    $('next').disabled = wk >= 8;
    const isNew = !S.pt && !Object.values(S.fb).some((f) => f.v);
    $('hello').hidden = !isNew;
    const rated = Object.entries(S.fb).filter(([, f]) => f.v === 'yes' && f.s);
    const past = rated.filter(([, f]) => (f.s.when || f.s.last).slice(0, 10) < tk());
    const plan = rated
      .filter((x) => !past.includes(x))
      .sort((x, y) => ((x[1].s.when || x[1].s.last) < (y[1].s.when || y[1].s.last) ? -1 : 1));
    $('badge').hidden = !plan.length;
    $('badge').textContent = plan.length;
    $('been').hidden = !past.length;
    $('beenlist').innerHTML = past
      .map(
        ([id, f]) =>
          `<div class="sm"><h3>${esc(f.s.title)}</h3><div class="row"><button class="go" data-r="loved" data-id="${esc(id)}">Loved it</button><button data-r="ok" data-id="${esc(id)}">It was OK</button><button data-r="bad" data-id="${esc(id)}">Didn't like it</button><button data-r="" data-id="${esc(id)}">Didn't go</button></div></div>`,
      )
      .join('');
    $('goinglist').innerHTML =
      days(
        [...plan.filter((x) => x[1].s.when), ...plan.filter((x) => !x[1].s.when)].map((x) => [
          x[1].s.when?.slice(0, 10) || '',
          planned(...x),
        ]),
        'Any day you like',
      ) ||
      empty(
        'Nothing here yet',
        "When you tap I'd go on an event, it lands here with its tickets and directions.",
        'picks',
        'See my picks',
      );
    tastes();
    if (!loaded) return;
    if (only && !kinds().some(([c]) => c === only)) only = '';
    const P = only ? E.list(evs, S, a, b, only) : E.picks(evs, S, a, b),
      m = E.monday(n),
      W = wk === 0 && !only ? P : E.picks(evs, S, tk(), E.key(E.add(m, 6))),
      end = E.key(E.add(m, 6));
    $('mq1').textContent = range(tk(), end);
    $('mq2').textContent = W.length
      ? `${W.length} pick${W.length > 1 ? 's' : ''} for you`
      : 'Look at next week';
    $('wkcount').textContent = only
      ? `${CATS[only]}: ${P.length}`
      : P.length
        ? `${P.length} pick${P.length > 1 ? 's' : ''} for you`
        : 'No picks left this week';
    // Say so when nothing fits a favorite, rather than quietly filling in with other things.
    const loved = kinds().filter(([c]) => (S.prefs?.cats || {})[c] === 'love');
    $('few').hidden =
      only || !loved.length || !P.length || P.some((p) => loved.some(([c]) => c === cc(p.e.cat)));
    $('few').textContent =
      `Nothing is listed for ${loved.map(([, n]) => n.toLowerCase()).join(' or ')} this week, so these are other ideas.`;
    $('kind').innerHTML = [['', 'Mix'], ...kinds()]
      .map(([k, t]) => `<button data-k="${k}" aria-pressed="${only === k}">${t}</button>`)
      .join('');
    $('picks-tip').textContent = only
      ? 'Everything of this kind for the week. Tap Mix for a variety.'
      : 'A mix for the week. Tap a kind above to see everything there is.';
    $('picks-list').innerHTML =
      days(
        P.map((p) => [p.when?.slice(0, 10) || (p.e.run[0] > a ? p.e.run[0] : ''), item(p, 'p')]).sort(
          (x, y) => ((x[0] || '9') < (y[0] || '9') ? -1 : (x[0] || '9') > (y[0] || '9') ? 1 : 0),
        ),
        'Any day this week',
      ) ||
      empty(
        only ? `No ${CATS[only].toLowerCase()} listed` : 'Nothing left that fits',
        only
          ? 'Try the next week with the arrow above, or tap Mix.'
          : 'Try the next week with the arrow above, or allow more in your tastes.',
        'tastes',
        'Open my tastes',
      );
    const dated = plan.filter(([, f]) => f.s.when),
      up = dated[0] || plan[0];
    $('nexth').textContent = up ? 'Next on your list' : 'Top pick this week';
    const top = W.slice().sort((x, y) => y.s - x.s)[0];
    $('nextup').innerHTML = up
      ? planned(...up, 'n')
      : top
        ? item(top, 'h', true)
        : empty('This week is wrapped up', 'There is more waiting next week.', 'picks', 'See my picks');
    $('filters').innerHTML = [['', 'All'], ...kinds()]
      .map(([k, t]) => `<button data-f="${k}" aria-pressed="${filter === k}">${t}</button>`)
      .join('');
    browse();
  }
  // Search: other names people use for the same place or kind of event.
  const plain = (s) =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/['\u2019.]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const ALSO = {
    'College Park': 'umd um university of maryland terps terrapins terp bball big ten',
    'Montgomery Mall': 'westfield amc',
    'Downtown Bethesda': 'bethesda row',
    'North Bethesda': 'strathmore rockville pike',
    'Pike & Rose': 'north bethesda',
    'Wolf Trap': 'wolftrap vienna virginia va barns',
    Rockville: 'rockville town center',
    Olney: 'olney theater theatre',
    theater: 'theatre play plays show shows stage broadway',
    movies: 'movie film films cinema theater theatre',
    sports: 'sport game games ball',
    music: 'concert concerts band show shows live',
    local: 'activity activities things to do shops shopping market',
    museums: 'museum gallery art history science',
    outdoors: 'park parks garden nature hike hiking walk outside',
    landmarks: 'landmark history historic sightseeing',
    fun: 'zoo aquarium rides kids family',
  };
  const hay = (e) =>
    ' ' +
    plain(
      [
        e.title,
        e.venue,
        e.area,
        e.blurb,
        CATS[cc(e.cat)],
        ...e.tags,
        ALSO[e.area],
        ALSO[cc(e.cat)],
        e.dates
          ? e.dates.map((d) => fmt(E.day(d), { weekday: 'long', month: 'long', day: 'numeric' })).join(' ')
          : '',
      ].join(' '),
    ) +
    ' ';
  const near = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      a.slice(i) === b.slice(i + 1) ||
      a.slice(i + 1) === b.slice(i) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    );
  };
  const SKIP = ['the', 'a', 'an', 'at', 'in', 'of', 'and', 'vs', 'to', 'for'];
  function match(list, q) {
    const all = plain(q).split(' ').filter(Boolean),
      w = all.filter((x) => !SKIP.includes(x)),
      ws = w.length ? w : all;
    if (!ws.length) return list;
    const H = list.map((e) => [e, hay(e)]),
      hit = H.filter(([, s]) => ws.every((x) => s.includes(' ' + x)));
    if (hit.length) return hit.map((x) => x[0]);
    // Nothing exact: allow one wrong letter in longer words.
    return H.filter(([, s]) => {
      const t = s.split(' ');
      return ws.every((x) => s.includes(' ' + x) || (x.length > 3 && t.some((y) => near(x, y))));
    }).map((x) => x[0]);
  }
  function browse() {
    if (!loaded) return;
    const q = $('q').value.trim(),
      w = $('when').value,
      n = today(),
      m = E.monday(n);
    let from = tk(),
      to = '9999';
    if (w === 'wkend') {
      const f = E.key(E.add(m, 4));
      from = f > from ? f : from;
      to = E.key(E.add(m, 6));
    } else if (w) to = E.key(E.add(n, +w));
    const A = match(
      evs.filter(
        (e) =>
          (!filter || cc(e.cat) === filter) && (q || (S.fb[e.id]?.v !== 'no' && S.fb[e.id]?.v !== 'bad')),
      ),
      q,
    )
      .map((e) => {
        const o = E.occurs(e, from, to);
        return (
          o.length && { e, when: o[0], others: o.length - 1, k: o[0] || (e.run[0] > from ? e.run[0] : from) }
        );
      })
      .filter(Boolean)
      .sort((x, y) => {
        const f = (p) => (p.e.place ? '~' : p.e.run && p.e.run[0] <= from ? '' : p.k);
        return f(x) < f(y) ? -1 : f(x) > f(y) ? 1 : 0;
      });
    $('found').textContent = eventsOnly
      ? `${A.length} event${A.length === 1 ? '' : 's'}`
      : `${A.length} thing${A.length === 1 ? '' : 's'} to do`;
    $('all').innerHTML =
      days(
        A.slice(0, shown).map((p) => [
          p.e.place ? '~' : p.when?.slice(0, 10) || (p.e.run[0] > from ? p.e.run[0] : ''),
          item(p, 'a'),
        ]),
        'On now, pick your day',
      ) || empty('No matches', 'Try a different word or a longer stretch of time.');
    $('more').hidden = A.length <= shown;
  }
  function tastes() {
    const w = E.learn(S),
      t = Object.entries(w.tag),
      pr = S.prefs,
      name = (l) => l.map((x) => esc(x[0])).join(', ');
    const up = t
        .filter((x) => x[1] > 0.3)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      dn = t
        .filter((x) => x[1] < -0.3)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 5);
    const far = Object.entries(w.area).filter((x) => x[1] < -0.5),
      bad = Object.entries(w.slot)
        .filter((x) => x[1] < -0.5)
        .map((x) => [x[0] === 'late' ? 'shows at 8 pm or later' : x[0]]);
    $('learned').innerHTML = w.n
      ? kinds()
          .map(
            ([c]) =>
              `<div class="ln ${c}"><span>${CATS[c]}</span><div class="tr" role="img" aria-label="Interest ${Math.round(50 + 45 * Math.tanh((w.cat[c] || 0) / 2))} out of 100"><i style="width:${50 + 45 * Math.tanh((w.cat[c] || 0) / 2)}%"></i></div></div>`,
          )
          .join('') +
        (up.length ? `<p style="margin-top:12px"><b>More of:</b> ${name(up)}</p>` : '') +
        (dn.length ? `<p><b>Less of:</b> ${name(dn)}</p>` : '') +
        (far.length ? `<p><b>Less from:</b> ${name(far)}</p>` : '') +
        (bad.length ? `<p><b>Fewer:</b> ${name(bad)}</p>` : '') +
        (w.cost ? '<p><b>Fewer:</b> tickets of $40 and up</p>' : '')
      : '<p class="soft" style="margin-top:8px">Nothing yet. Rate a few picks and this fills in.</p>';
    $('cats').innerHTML = kinds()
      .map(
        ([c, n]) =>
          `<div class="cr"><span>${n}</span><div class="row">${[
            ['love', 'Love'],
            ['', 'Fine'],
            ['skip', 'Skip'],
          ]
            .map(
              ([v, l]) =>
                `<button data-c="${c}" data-v="${v}" aria-label="${n}: ${l}" aria-pressed="${((pr.cats || {})[c] || '') === v}">${l}</button>`,
            )
            .join('')}</div></div>`,
      )
      .join('');
    $('max').value = pr.max || '';
    $('early').setAttribute('aria-pressed', !!pr.early);
    $('areas').innerHTML = [...AREAS, ...Places.BANDS]
      .filter((x) => evs.some((e) => e.area === x))
      .map(
        (x) =>
          `<button data-area="${esc(x)}" aria-pressed="${!(pr.off || []).includes(x)}">${esc(x)}</button>`,
      )
      .join('');
    const no = Object.entries(S.fb)
      .filter(([id, f]) => f.v === 'no' && evs.some((e) => e.id === id && E.lastDay(e) >= tk()))
      .sort((x, y) => y[1].t - x[1].t);
    $('passed').hidden = !no.length;
    $('passlist').innerHTML = no
      .map(
        ([id, f]) =>
          `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span>${esc(f.s?.title)}</span><button style="flex:none" data-r="" data-id="${esc(id)}">Bring back</button></div>`,
      )
      .join('');
  }
  function pref(f) {
    mark();
    S.prefs = JSON.parse(JSON.stringify(S.prefs || {}));
    f(S.prefs);
    S.pt = Date.now();
    persist();
    draw();
  }
  const start = new Set();
  const starter = () =>
    ($('starter').innerHTML = kinds()
      .map(([c, n]) => `<button data-s="${c}" aria-pressed="${start.has(c)}">${n}</button>`)
      .join(''));
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('open' in d) {
      const on = !open.has(d.open);
      on ? open.add(d.open) : open.delete(d.open);
      b.setAttribute('aria-expanded', on);
      b.closest('.ev').querySelector('.more').hidden = !on;
      if (on) lookUp(b.closest('.ev').dataset.id);
    } else if ('yes' in d) rate(d.yes, 'yes', null, d.when);
    else if ('no' in d) rate(d.no, 'no', d.why, d.when);
    else if ('ask' in d) {
      asking = d.ask || null;
      draw();
    } else if ('r' in d) rate(d.id, d.r || null);
    else if ('f' in d) {
      if (d.f !== filter) mark();
      filter = d.f;
      shown = 12;
      draw();
    } else if ('k' in d) {
      if (d.k !== only) mark();
      only = d.k;
      asking = null;
      draw();
    } else if ('go' in d) {
      mark();
      moving = true;
      filter = d.go;
      shown = 12;
      $('q').value = '';
      $('when').value = '';
      draw();
      location.hash = 'browse';
      route();
    } else if ('s' in d) {
      start.has(d.s) ? start.delete(d.s) : start.add(d.s);
      starter();
    } else if ('c' in d)
      pref((p) => {
        p.cats = { ...p.cats, [d.c]: d.v || null };
      });
    else if ('area' in d)
      pref((p) => {
        const o = new Set(p.off || []);
        o.has(d.area) ? o.delete(d.area) : o.add(d.area);
        p.off = [...o];
      });
  });
  $('starterdone').onclick = () => {
    pref((p) => {
      p.cats = {};
      start.forEach((c) => (p.cats[c] = 'love'));
      // One choice means looking for that, so open its full list.
      only = start.size === 1 ? [...start][0] : '';
      if (only && !E.list(evs, S, ...week(), only).length) only = '';
    });
    location.hash = 'picks';
  };
  $('max').onchange = (e) =>
    pref((p) => {
      p.max = +e.target.value || null;
    });
  $('early').onclick = () =>
    pref((p) => {
      p.early = !p.early;
    });
  $('reset').onclick = () => {
    mark();
    const old = S;
    S = { fb: {}, prefs: {}, pt: Date.now(), reset: Date.now() };
    start.clear();
    starter();
    persist();
    draw();
    toast('Ratings and settings cleared', () => {
      const t = Date.now() + 1;
      S = {
        ...old,
        reset: S.reset,
        pt: t,
        fb: Object.fromEntries(Object.entries(old.fb).map(([k, f]) => [k, { ...f, t }])),
      };
      persist();
      draw();
    });
  };
  $('prev').onclick = () => {
    mark();
    wk--;
    asking = null;
    draw();
  };
  $('next').onclick = () => {
    mark();
    wk++;
    asking = null;
    draw();
  };
  $('more').onclick = () => {
    shown += 12;
    browse();
  };
  const tiles = () =>
    ($('tiles').innerHTML = kinds()
      .map(([c, n]) => `<button class="${c}" data-go="${c}">${ic(c)}${n}</button>`)
      .join(''));
  $('q').oninput = () => {
    shown = 12;
    if (filter && $('q').value.trim()) {
      filter = '';
      draw();
    } else browse();
  };
  $('when').onchange = () => {
    shown = 12;
    browse();
  };
  let loadedOnce = false;
  const TABS = ['home', 'picks', 'my-list', 'browse', 'tastes'];
  function route() {
    const h = first ? '' : location.hash.slice(1),
      to = TABS.includes(h) ? h : 'home';
    if (to !== tab && !moving && loadedOnce) mark();
    moving = false;
    if (loadedOnce && to === tab) return;
    loadedOnce = true;
    tab = to;
    asking = null;
    document.querySelectorAll('[data-tab]').forEach((x) => (x.hidden = x.dataset.tab !== tab));
    document
      .querySelectorAll('nav a')
      .forEach((x) =>
        x.dataset.t === tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'),
      );
    draw();
    scrollTo(0, 0);
  }
  // Tabs switch here rather than by the browser, so they work inside any frame.
  document.addEventListener('click', (ev) => {
    const l = ev.target.closest('a[href^="#"]');
    if (!l) return;
    ev.preventDefault();
    const t = l.getAttribute('href').slice(1);
    if (location.hash.slice(1) === t) scrollTo(0, 0);
    else {
      location.hash = t;
      route();
    }
  });
  addEventListener('hashchange', route);
  $('back').onclick = () => step(past, ahead);
  $('fwd').onclick = () => step(ahead, past);
  $('load').onclick = async () => {
    const b = $('load');
    if (b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true');
    const ok = await load(true);
    b.removeAttribute('aria-busy');
    toast(ok ? 'Everything is up to date' : 'Could not reload. Check your connection.', null);
  };

  // A personal link such as ?for=Sam&from=Alex adds a short note to the home page.
  const person = (k) =>
    (params.get(k) || '')
      .replace(/[^\p{L} .'-]/gu, '')
      .trim()
      .slice(0, 16);
  function personalize() {
    const to = person('for'),
      from = person('from'),
      title = to.charAt(0).toUpperCase() + to.slice(1);
    if (to) {
      $('name').textContent = `${title}'s week out`;
      document.title = `${title}'s week out`;
      $('note').hidden = !from;
      $('note-to').textContent = `I love you ${to}!`;
      $('note-from').textContent = from;
    }
    const word = [...(to && to.length < 5 ? `${to}'S` : 'LOCAL').toUpperCase()],
      gap = 128 / word.length;
    $('blade').innerHTML = word
      .map(
        (c, i) =>
          `<text x="400" y="${Math.round(52 + gap * (i + 0.55))}" font-size="${word.length > 5 ? 23 : word.length > 4 ? 27 : 31}">${esc(c)}</text>`,
      )
      .join('');
  }
  personalize();

  // Colors: a choice made here wins, then one named in the link.
  // Otherwise the general version is maize and blue, and personal links are pink.
  const COLORS = {
    michigan: ['Maize and blue', 'linear-gradient(90deg, #ffcb05 50%, #00274c 50%)'],
    pink: ['Pink and red', 'linear-gradient(90deg, #ff8fb3 50%, #c91f3f 50%)'],
    periwinkle: ['Periwinkle', '#8c90ea'],
  };
  let color = params.get('color');
  try {
    color = localStorage.getItem('weekout:color') || color;
  } catch {}
  function paint() {
    if (!Object.hasOwn(COLORS, color || '')) color = params.has('for') ? 'pink' : 'michigan';
    document.documentElement.dataset.color = color;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement)
      .getPropertyValue('--red')
      .trim();
    $('colors').innerHTML = Object.entries(COLORS)
      .map(
        ([k, [name, dot]]) =>
          `<button data-color="${k}" style="--dot:${dot}" aria-pressed="${k === color}">${name}</button>`,
      )
      .join('');
  }
  $('colors').onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    color = b.dataset.color;
    try {
      localStorage.setItem('weekout:color', color);
    } catch {}
    paint();
  };
  paint();

  // Events come from this site; places come from Places. Either one can fail without losing the other.
  async function getEvents() {
    if (!eventsOnly && Places.miles(here.lat, here.lon, HOME.lat, HOME.lon) > 12) {
      checked = '';
      return [];
    }
    const r = await fetch('events.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    checked = j.checked;
    return (j.events || []).filter((e) => e && e.id && Array.isArray(e.tags) && (e.run || e.dates?.length));
  }
  async function getPlaces(fresh) {
    if (eventsOnly) return [];
    const key = `${here.lat.toFixed(2)},${here.lon.toFixed(2)}`;
    try {
      const c = JSON.parse(localStorage.getItem(FOUND));
      if (!fresh && c?.v === 3 && c.key === key && Date.now() - c.t < 14 * 864e5) return c.list;
    } catch {}
    const list = await Places.near(here);
    try {
      localStorage.setItem(FOUND, JSON.stringify({ v: 3, key, t: Date.now(), list }));
    } catch {}
    return list;
  }
  let turn = 0;
  async function load(fresh) {
    const mine = ++turn,
      jobs = [getEvents(), getPlaces(fresh)],
      parts = [[], []];
    const show = () => {
      if (mine !== turn) return;
      evs = parts.flat();
      loaded = true;
      document.querySelectorAll('.checked').forEach((x) => {
        x.textContent = checked
          ? `Events last checked ${fmt(E.day(checked), { month: 'long', day: 'numeric', year: 'numeric' })}.`
          : '';
      });
      starter();
      tiles();
      draw();
    };
    // Show events as soon as they arrive, then add the places.
    const done = await Promise.allSettled(
      jobs.map((job, i) =>
        job.then((list) => {
          parts[i] = list;
          if (list.length) show();
        }),
      ),
    );
    if (mine !== turn) return true;
    const ok = done.every((d) => d.status === 'fulfilled');
    if (parts.flat().length || ok) {
      show();
      if (!parts.flat().length) nothing('Nothing found around here', 'Try a bigger town nearby.');
    } else nothing('This did not load', 'Check your connection, then tap Reload.');
    return ok;
  }
  function nothing(title, text) {
    $('wkcount').textContent = title;
    $('mq2').textContent = 'Try again';
    $('picks-list').innerHTML = $('nextup').innerHTML = $('all').innerHTML = empty(title, text);
  }

  // The first visit asks for a town, so nobody lands on a place they don't care about.
  function askFirst(on) {
    first = on;
    document.documentElement.toggleAttribute('data-first', on);
    $('where-title').textContent = on ? 'Where do you want to go out?' : 'Where to?';
    $('where-text').hidden = on;
    // While asking, stay on Home whatever tab the link names. Afterwards, go to that tab.
    loadedOnce = false;
    route();
    if (!on) return;
    $('greet').textContent = 'Five things to do near you, every week.';
    $('mq1').textContent = 'Where to?';
    $('mq2').textContent = 'Pick a town';
    $('tries').lastElementChild.innerHTML = TRY.map(
      (t, i) => `<button data-try="${i}">${esc(t.label)}</button>`,
    ).join('');
  }
  $('tries').onclick = (ev) => {
    const b = ev.target.closest('button');
    if (b) goTo(TRY[b.dataset.try]);
  };

  async function goTo(town) {
    here = town;
    if (first) {
      askFirst(false);
    }
    try {
      localStorage.setItem(AREA, JSON.stringify(town));
    } catch {}
    $('towns').innerHTML = '';
    $('town').value = '';
    filter = only = '';
    wk = 0;
    past = [];
    ahead = [];
    bar();
    evs = [];
    loaded = false;
    $('mq2').textContent = 'Looking around';
    $('wkcount').textContent = 'Finding your picks';
    $('picks-list').innerHTML =
      $('nextup').innerHTML =
      $('all').innerHTML =
        empty('Looking around', 'This takes a few seconds.');
    draw();
    const ok = await load();
    if (here === town)
      toast(ok ? `Showing ${town.label}` : 'Some of it did not load. Tap Reload to try again.', null);
  }
  async function search(text) {
    const say = (t) => ($('towns').innerHTML = `<p class="soft">${esc(t)}</p>`);
    if (!text) return say('Type a town or zip code first.');
    say('Searching');
    try {
      const found = await Places.findTown(text);
      if (!found.length) return say('No town by that name. Check the spelling, or try a bigger town nearby.');
      if (found.length === 1 || text.includes(',')) return await goTo(found[0]);
      $('towns').innerHTML = '<p><b>Which one?</b></p><div class="row"></div>';
      for (const t of found) {
        const b = document.createElement('button');
        b.textContent = t.label;
        b.onclick = () => goTo(t);
        $('towns').lastChild.append(b);
      }
    } catch {
      say('The town search did not answer. Try again in a minute.');
    }
  }
  $('where').hidden = $('sources').hidden = eventsOnly;
  $('whereform').onsubmit = (ev) => {
    ev.preventDefault();
    search($('town').value.trim());
  };
  $('locate').onclick = () => {
    const say = (t) => ($('towns').innerHTML = `<p class="soft">${t}</p>`);
    if (!navigator.geolocation) return say('This browser cannot share a location. Type your town instead.');
    say('Waiting for your location');
    // Rounded to about half a mile, which is close enough for this.
    const round = (x) => Math.round(x * 100) / 100;
    navigator.geolocation.getCurrentPosition(
      (p) =>
        goTo({
          name: 'you',
          label: 'Near you',
          lat: round(p.coords.latitude),
          lon: round(p.coords.longitude),
        }),
      () => say('Your location was not shared. Type your town instead.'),
      { timeout: 10000, maximumAge: 6e5 },
    );
  };
  let known = eventsOnly;
  if (!eventsOnly) {
    try {
      const a = JSON.parse(localStorage.getItem(AREA));
      if (a && isFinite(a.lat) && isFinite(a.lon) && a.name && a.label) {
        here = a;
        known = true;
      }
    } catch {}
  }
  starter();
  tiles();
  route();
  const asked = (params.get('area') || '').trim().slice(0, 60);
  const usual = () => (known ? load() : askFirst(true));
  if (asked)
    Places.findTown(asked).then(
      (t) => (t.length ? goTo(t[0]) : usual()),
      () => usual(),
    );
  else usual();
}
