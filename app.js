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
    'Washington, DC',
    'Northern Virginia',
    'Baltimore',
    'Annapolis',
    'Frederick',
  ];
  // Farther areas show up on their own when someone searches a town near them.
  const AT = {
    Baltimore: [39.29, -76.61],
    Annapolis: [38.98, -76.49],
    Frederick: [39.41, -77.41],
    'Northern Virginia': [38.85, -77.2],
  };
  const LAST = 90; // how many days ahead a single day can be
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const MINE = 'Places you added',
    ADDED = 'weekout:added';
  let S = { fb: {}, prefs: {}, pt: 0, reset: 0 },
    evs = [],
    wk = 0,
    filter = '',
    only = '', // the kind chosen on Picks, or '' for a mix
    spot = '', // the area chosen on Picks, or '' for everywhere
    one = null, // days from today when looking at a single day, or null for a week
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
    if (one !== null) {
      const d = E.key(E.add(today(), one));
      return [d, d];
    }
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
    'The National Theatre': 'The National Theatre, 1321 Pennsylvania Ave NW, Washington, DC 20004',
    'Harman Hall': 'Harman Hall, 610 F St NW, Washington, DC 20004',
    "Ford's Theatre": "Ford's Theatre, 511 10th St NW, Washington, DC 20004",
    'DC Improv': 'DC Improv, 1140 Connecticut Ave NW, Washington, DC 20036',
    'DAR Constitution Hall': 'DAR Constitution Hall, 1776 D St NW, Washington, DC 20006',
    'Maryland Hall': 'Maryland Hall, 801 Chase St, Annapolis, MD 21401',
    'Studio Theatre': 'Studio Theatre, 1501 14th St NW, Washington, DC 20005',
    'Warner Theatre': 'Warner Theatre, 513 13th St NW, Washington, DC 20004',
    'Keegan Theatre': 'Keegan Theatre, 1742 Church St NW, Washington, DC 20036',
    'Arena Stage': 'Arena Stage, 1101 6th St SW, Washington, DC 20024',
    'Capital One Arena': 'Capital One Arena, 601 F St NW, Washington, DC 20004',
    'Blues Alley': 'Blues Alley, 1073 Wisconsin Ave NW, Washington, DC 20007',
    '9:30 Club': '9:30 Club, 815 V St NW, Washington, DC 20001',
    'Lincoln Theatre': 'Lincoln Theatre, 1215 U St NW, Washington, DC 20009',
    'The Anthem': 'The Anthem, 901 Wharf St SW, Washington, DC 20024',
    'Signature Theatre': 'Signature Theatre, 4200 Campbell Ave, Arlington, VA 22206',
    'Capital One Hall': 'Capital One Hall, 7750 Capital One Tower Rd, Tysons, VA 22102',
    'Center for the Arts at George Mason University':
      'Center for the Arts, 4400 University Dr, Fairfax, VA 22030',
    'The Birchmere': 'The Birchmere, 3701 Mount Vernon Ave, Alexandria, VA 22305',
    'Hippodrome Theatre': 'Hippodrome Theatre, 12 N Eutaw St, Baltimore, MD 21201',
    'The Lyric Baltimore': 'The Lyric Baltimore, 140 W Mount Royal Ave, Baltimore, MD 21201',
    'Rams Head On Stage': 'Rams Head On Stage, 33 West St, Annapolis, MD 21401',
    'Weinberg Center for the Arts': 'Weinberg Center for the Arts, 20 W Patrick St, Frederick, MD 21701',
    'Pike & Rose': 'Pike & Rose, 11580 Old Georgetown Rd, North Bethesda, MD 20852',
  };
  const TOWN = {
    'Downtown Bethesda': 'Bethesda, MD',
    'Pike & Rose': 'North Bethesda, MD',
    'Wolf Trap': 'Vienna, VA',
    'Washington, DC': 'Washington, DC',
    'Northern Virginia': 'VA',
  };
  const dir = (e) =>
    e.place && !e.custom
      ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}">Directions</a>`
      : /see listing|tba/i.test(e.venue)
        ? ''
        : `<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.custom ? e.title : PLACE[e.venue] || e.venue + ', ' + (TOWN[e.area] || e.area + ', MD'))}">Directions</a>`;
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
      waiting = e.place && !e.custom && !d.t,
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
      e.custom
        ? ''
        : e.place
          ? fact('Hours', waiting ? 'Looking them up' : hours || 'Not listed. Check the site or call first.')
          : fact('When', [when, hours].filter(Boolean).join('<br>') || 'See the ticket page for times.')
    }${fact('Cost', esc(e.cost || d.cost || (e.price != null ? `From $${e.price}` : '')) || (e.place ? '' : e.buy ? 'Not listed. See the ticket page.' : ''))}${fact('Where', where)}${fact('Phone', esc(d.phone || ''))}${fact('Tips', esc(e.tips || ''))}</dl>${
      e.place && !e.custom && !waiting
        ? `<p class="src">${d.photo ? 'Text and photo' : 'Text'}: <a href="${link(e.url)}">Wikipedia</a>.${d.hours || d.phone ? ' Hours and phone: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, and may be out of date.' : ''}</p>`
        : ''
    }`;
  }
  const short = (x) => long(x).replace(/^(\w{3})\w*, (\w{3})\w*/, (_, day, month) => `${day}, ${month}`);
  const links = (e) =>
    `<div class="lk">${buy(e)}${dir(e)}${!e.place && e.url && e.url !== e.buy ? `<a href="${link(e.url)}">Website</a>` : ''}</div>${e.custom ? '' : `<button class="report" data-wrong="${esc(e.title)}">Report a mistake</button>`}`;
  const looking = new Set();
  async function lookUp(id) {
    const e = evs.find((x) => x.id === id) || S.fb[id]?.s?.e;
    if (!e?.place || e.custom || looking.has(id) || Date.now() - (DETAILS[id]?.t || 0) < 14 * 864e5) return;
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
  const now = () => ({ S: { ...S, fb: { ...S.fb } }, tab, wk, filter, only, spot, one });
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
    spot = v.spot;
    one = v.one;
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
      why:
        p.why || (e.since && e.since <= tk() && e.since > E.key(E.add(today(), -8)) ? 'New this week' : ''),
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
  // Areas with something in them, in a fixed order, then any the person added.
  const areas = () => {
    const has = new Set(evs.map((e) => e.area)),
      known = [...AREAS, ...Places.BANDS];
    return [...known.filter((x) => has.has(x)), ...[...has].filter((x) => !known.includes(x)).sort()];
  };
  const options = (list, on) =>
    ['', ...list]
      .map(
        (x) => `<option value="${esc(x)}"${x === on ? ' selected' : ''}>${esc(x || 'Everywhere')}</option>`,
      )
      .join('');
  function draw() {
    const n = today();
    E.now =
      tk() + 'T' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
    const [a, b] = week(),
      h = n.getHours();
    $('greet').textContent =
      `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}! Here's ${eventsOnly ? "what's on" : 'what to do'} around ${eventsOnly ? 'Bethesda, DC and nearby' : here.name}.`;
    $('where-now').textContent = here.label;
    $('wkname').textContent = wk === 0 ? 'This week' : wk === 1 ? 'Next week' : 'Week of';
    $('wkdates').textContent = one === null ? range(a, b) : fmt(E.day(a), { month: 'long', day: 'numeric' });
    if (one !== null)
      $('wkname').textContent =
        one === 0 ? 'Today' : one === 1 ? 'Tomorrow' : fmt(E.day(a), { weekday: 'long' });
    $('prev').disabled = !(one ?? wk);
    $('next').disabled = one === null ? wk >= 8 : one >= LAST;
    $('prev').setAttribute('aria-label', one === null ? 'Previous week' : 'Previous day');
    $('next').setAttribute('aria-label', one === null ? 'Next week' : 'Next day');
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
    const spots = areas();
    if (spot && !spots.includes(spot)) spot = '';
    const mine = added.topics
        .filter((x) => !spot || match(evs, x.name).some((e) => e.area === spot))
        .map((x) => ['t:' + x.name, cap(x.name)]),
      topics = [
        ...mine,
        ...kinds().filter(([c]) => !spot || evs.some((e) => e.area === spot && cc(e.cat) === c)),
      ];
    if (only && !topics.some(([c]) => c === only)) only = '';
    const listing = only || spot,
      own = only.startsWith('t:') && only.slice(2),
      pool = own ? match(evs, own) : evs,
      cat = own ? '' : only,
      // Lean toward topics and places that were added on purpose.
      boost = new Set([...added.spots, ...added.topics.flatMap((x) => match(evs, x.name))].map((x) => x.id)),
      St = { ...S, boost };
    let P = listing ? E.list(pool, S, a, b, cat, spot) : E.picks(evs, St, a, b, one === null ? 5 : 10);
    // Never a dead end: when nothing fits, show what is coming up next.
    const later = !P.length;
    if (later)
      P = E.list(pool, S, E.key(E.add(E.day(b), 1)), '9999', cat, spot)
        .filter((p) => !p.e.place)
        .slice(0, 6);
    const m = E.monday(n),
      W = wk === 0 && one === null && !listing && !later ? P : E.picks(evs, St, tk(), E.key(E.add(m, 6))),
      end = E.key(E.add(m, 6));
    $('mq1').textContent = range(tk(), end);
    $('mq2').textContent = W.length
      ? `${W.length} pick${W.length > 1 ? 's' : ''} for you`
      : 'Look at next week';
    const what = [only && (own ? cap(own) : CATS[only]), spot].filter(Boolean).join(' in ');
    $('wkcount').textContent = !P.length
      ? 'No picks left'
      : later
        ? 'Coming up next'
        : listing
          ? `${what}: ${P.length}`
          : `${P.length} pick${P.length > 1 ? 's' : ''} for you`;
    $('few').hidden = !later || !P.length;
    $('few').textContent =
      `${listing ? `No ${[only ? own || CATS[only].toLowerCase() : 'events', spot].filter(Boolean).join(' in ')}` : 'Nothing left'} ${one === null ? 'this week' : 'that day'}. Here is what's coming up next.`;
    $('whole').setAttribute('aria-pressed', one === null);
    $('byday').setAttribute('aria-pressed', one === 0);
    $('dayname').textContent = one ? fmt(E.day(a), { month: 'short', day: 'numeric' }) : 'Pick a day';
    $('day').parentNode.classList.toggle('on', !!one);
    $('day').min = tk();
    $('day').max = E.key(E.add(today(), LAST));
    $('day').value = one ? a : '';
    $('spot').innerHTML = options(spots, spot);
    $('kind').innerHTML = [['', 'Mix'], ...topics]
      .map(([k, t]) => `<button data-k="${k}" aria-pressed="${only === k}">${t}</button>`)
      .join('');
    $('picks-tip').textContent = listing
      ? 'Everything that matches. Tap Mix or choose Everywhere to see more.'
      : one === null
        ? 'A mix for the week. Choose a topic, an area or a day to narrow it down.'
        : 'A mix of what you can do that day.';
    $('picks-list').innerHTML =
      days(
        P.map((p) => [p.when?.slice(0, 10) || (p.e.run[0] > a ? p.e.run[0] : ''), item(p, 'p')]).sort(
          (x, y) => ((x[0] || '9') < (y[0] || '9') ? -1 : (x[0] || '9') > (y[0] || '9') ? 1 : 0),
        ),
        one === null ? 'Any day this week' : 'Open that day',
      ) ||
      empty(
        'Nothing left that fits',
        'Try the next week with the arrow above, or allow more in your tastes.',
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
    'Washington, DC': 'dc washington district of columbia downtown georgetown wharf',
    'Northern Virginia': 'va virginia nova arlington alexandria fairfax tysons mclean',
    Baltimore: 'maryland md',
    Annapolis: 'maryland md',
    Frederick: 'maryland md',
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
  const SKIP = ['the', 'a', 'an', 'at', 'in', 'of', 'and', 'vs', 'to', 'for'];
  // Asking for comedy means comedians on a stage, not funny plays or movies.
  const COMEDY = /^(comedy|comedies|comedian|comedians|comic|comics|standup|stand|up|improv)$/;
  const FILLER = /^(live|show|shows|event|events|night|nights|ticket|tickets|club|clubs)$/;
  const isComedy = (q) => {
    const w = plain(q)
      .split(' ')
      .filter((x) => x && !SKIP.includes(x) && !FILLER.test(x));
    return w.length > 0 && w.every((x) => COMEDY.test(x)) && w.join(' ') !== 'up' && w.join(' ') !== 'stand';
  };
  function match(list, q) {
    if (isComedy(q)) return list.filter((e) => e.tags.includes('live comedy'));
    const all = plain(q).split(' ').filter(Boolean),
      w = all.filter((x) => !SKIP.includes(x)),
      // "Jazz shows" should find jazz, but a search for only "live" still works.
      core = w.filter((x) => !FILLER.test(x)),
      ws = core.length ? core : w.length ? w : all;
    if (!ws.length) return list;
    return list.filter((e) => {
      const h = hay(e);
      return ws.every((x) => h.includes(' ' + x));
    });
  }
  // Every word in the listings, plus common ones people search for.
  let vocab = null,
    vocabFor = null;
  function lexicon() {
    if (vocabFor === evs) return vocab;
    vocab = new Map();
    vocabFor = evs;
    const learn = (text, n) => {
      for (const w of plain(text).split(' ')) if (w.length > 3) vocab.set(w, (vocab.get(w) || 0) + n);
    };
    learn('comedy comedian improv standup concert concerts jazz opera ballet symphony musical theater', 20);
    learn([...AREAS, ...Object.keys(COVERED)].join(' '), 20);
    learn([...Object.values(CATS), ...Object.values(ALSO)].join(' '), 5);
    for (const e of evs) learn([e.title, e.venue, ...e.tags].join(' '), 2);
    for (const e of evs) learn(e.blurb, 1);
    return vocab;
  }
  const fixed = (q) => {
    const w = plain(q).split(' ').filter(Boolean);
    return Spelling.fix(w, lexicon()).join(' ');
  };
  // Results for what was typed or, when there are none, for the corrected spelling.
  function find(list, q) {
    const hit = match(list, q);
    if (hit.length || !q) return { hit, as: '' };
    const as = fixed(q);
    // Correct it only if that finds something somewhere, so filters can still come up empty.
    if (as === plain(q).trim() || !match(evs, as).length) return { hit, as: '' };
    return { hit: match(list, as), as };
  }
  function browse() {
    if (!loaded) return;
    const q = $('q').value.trim(),
      w = $('when').value,
      near = areas().includes($('inarea').value) ? $('inarea').value : '',
      n = today(),
      m = E.monday(n);
    let from = tk(),
      to = '9999';
    $('inarea').innerHTML = options(areas(), near);
    if (w === 'day') to = from;
    else if (w === 'wkend') {
      const f = E.key(E.add(m, 4));
      from = f > from ? f : from;
      to = E.key(E.add(m, 6));
    } else if (w) to = E.key(E.add(n, +w));
    const { hit, as } = find(
      evs.filter(
        (e) =>
          (!filter || cc(e.cat) === filter) &&
          (!near || e.area === near) &&
          (q || (S.fb[e.id]?.v !== 'no' && S.fb[e.id]?.v !== 'bad')),
      ),
      q,
    );
    const A = hit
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
    const n1 = `${A.length} ${eventsOnly ? 'event' : 'thing'}${A.length === 1 ? '' : 's'}${eventsOnly ? '' : ' to do'}`;
    $('found').innerHTML = as ? `Showing results for <b>${esc(as)}</b>. ${n1}` : n1;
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
    $('areas').innerHTML = areas()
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
      $('inarea').value = '';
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
    one === null ? wk-- : one--;
    asking = null;
    draw();
  };
  $('next').onclick = () => {
    mark();
    one === null ? wk++ : one++;
    asking = null;
    draw();
  };
  const setDay = (n) => {
    if (n === one) return;
    mark();
    one = n;
    if (n === null) wk = 0;
    asking = null;
    draw();
  };
  $('whole').onclick = () => setDay(null);
  $('byday').onclick = () => setDay(0);
  // The real date box sits on top of the button, so a tap opens the phone's own calendar.
  $('day').onclick = () => {
    try {
      $('day').showPicker();
    } catch {}
  };
  $('day').onchange = () => {
    if (!$('day').value) return draw();
    const n = Math.round((E.day($('day').value) - E.day(tk())) / 864e5);
    if (n >= 0 && n <= LAST) setDay(n);
    else draw();
  };
  $('spot').onchange = () => {
    mark();
    spot = $('spot').value;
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
    recheck(800);
    if (filter && $('q').value.trim()) {
      filter = '';
      draw();
    } else browse();
  };
  $('when').onchange = $('inarea').onchange = () => {
    shown = 12;
    recheck(0);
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
  $('howto').onclick = () => {
    $('guide').showModal();
    $('guide').scrollTop = 0;
  };
  $('guide-close').onclick = () => $('guide').close();
  // A tap outside the box closes it too.
  $('guide').onclick = (ev) => ev.target === $('guide') && $('guide').close();
  $('fwd').onclick = () => step(ahead, past);
  $('load').onclick = async () => {
    const b = $('load');
    if (b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true');
    const ok = await load(true);
    b.removeAttribute('aria-busy');
    toast(ok ? 'Updated just now' : 'Could not reload. Check your connection.', null);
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
  // When this device last got the newest list, shown at the bottom of every tab and under Browse.
  let freshAt = 0,
    lastList = '';
  const updated = () => {
    if (!freshAt) return '';
    if (Date.now() - freshAt < 9e4) return 'Updated just now';
    const t = new Date(freshAt),
      day = E.key(t) === tk() ? '' : `${fmt(t, { month: 'short', day: 'numeric' })}, `;
    return `Updated ${day}${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`;
  };
  function stamp() {
    const added = checked
      ? ` Newest events added ${fmt(E.day(checked), { month: 'long', day: 'numeric' })}.`
      : '';
    document
      .querySelectorAll('.checked')
      .forEach((x) => (x.textContent = freshAt ? `${updated()}.${added}` : ''));
    $('fresh').textContent = updated();
  }
  setInterval(stamp, 3e4);
  // Searching also looks for a newer list. It only redraws if something changed.
  let soon;
  function recheck(wait) {
    clearTimeout(soon);
    soon = setTimeout(async () => {
      try {
        const res = await fetch('events.json', { cache: 'no-cache' });
        if (!res.ok) return;
        const text = await res.text();
        freshAt = Date.now();
        if (lastList && text !== lastList) await load();
        else stamp();
      } catch {
        // Offline: keep the old time, since nothing was updated.
      }
    }, wait);
  }
  async function getEvents() {
    const from = (at) => Places.miles(here.lat, here.lon, at[0], at[1]),
      all = eventsOnly || from([HOME.lat, HOME.lon]) < 12,
      some = Object.keys(AT).filter((x) => from(AT[x]) < 15);
    if (!all && !some.length) {
      checked = '';
      freshAt = Date.now();
      return [];
    }
    const r = await fetch('events.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    lastList = await r.text();
    const j = JSON.parse(lastList);
    freshAt = Date.now();
    checked = j.checked;
    return (j.events || []).filter(
      (e) =>
        e && e.id && Array.isArray(e.tags) && (e.run || e.dates?.length) && (all || some.includes(e.area)),
    );
  }
  // Places near one town, remembered on this device for two weeks.
  async function around(town, fresh) {
    const key = `${town.lat.toFixed(2)},${town.lon.toFixed(2)}`;
    let kept = {};
    try {
      const c = JSON.parse(localStorage.getItem(FOUND));
      if (c?.v === 4) kept = c.sets;
      if (!fresh && kept[key] && Date.now() - kept[key].t < 14 * 864e5) return kept[key].list;
    } catch {}
    const list = await Places.near(town);
    try {
      // Read again, since another town may have been saved in the meantime.
      const c = JSON.parse(localStorage.getItem(FOUND));
      if (c?.v === 4) kept = c.sets;
      kept[key] = { t: Date.now(), list };
      const sets = Object.fromEntries(
        Object.entries(kept)
          .sort((a, b) => b[1].t - a[1].t)
          .slice(0, 8),
      );
      localStorage.setItem(FOUND, JSON.stringify({ v: 4, sets }));
    } catch {}
    return list;
  }
  // Towns and single places the person added on top of the usual area.
  let added = { towns: [], spots: [], topics: [] };
  try {
    const a = JSON.parse(localStorage.getItem(ADDED));
    if (Array.isArray(a?.towns) && Array.isArray(a?.spots)) added = { topics: [], ...a };
  } catch {}
  // Words that name somewhere already covered, so they are a place and not a topic.
  const COVERED = {
    bethesda: 'Downtown Bethesda',
    dc: 'Washington, DC',
    washington: 'Washington, DC',
    'washington dc': 'Washington, DC',
    georgetown: 'Washington, DC',
    virginia: 'Northern Virginia',
    va: 'Northern Virginia',
    nova: 'Northern Virginia',
    arlington: 'Northern Virginia',
    alexandria: 'Northern Virginia',
    fairfax: 'Northern Virginia',
    tysons: 'Northern Virginia',
    vienna: 'Wolf Trap',
    ...Object.fromEntries(AREAS.map((a) => [plain(a).trim(), a])),
  };
  const covered = (text) => {
    const full = plain(text).trim();
    return COVERED[full] || COVERED[plain(text.split(',')[0]).trim()] || '';
  };
  // An added town joins its area when there is one, so Annapolis is not listed twice.
  const areaOf = (t) =>
    AREAS.includes(t.name) ? t.name : t.name === 'Washington' ? 'Washington, DC' : t.label;
  // Earlier versions could save a place as a topic, or comedy under several names.
  const topicName = (x) => {
    if (isComedy(x)) return 'live comedy';
    const w = x.toLowerCase().split(/\s+/),
      core = w.filter((y) => !FILLER.test(y));
    return (core.length && core[0] !== 'music' ? core : w).join(' ');
  };
  added.topics = added.topics
    .map((x) => ({ ...x, name: topicName(x.name) }))
    .filter(
      (x, i, all) =>
        !covered(x.name) &&
        !added.towns.some((t) => plain(t.name) === plain(x.name) || plain(t.label) === plain(x.name)) &&
        all.findIndex((y) => y.name === x.name) === i,
    );
  // On an events-only page, museums and parks go under Local fun, so adding a place never adds a tab.
  const fold = (p) =>
    eventsOnly && ['museums', 'outdoors', 'landmarks'].includes(p.cat) ? { ...p, cat: 'local' } : p;
  const townPlaces = async (t, fresh) =>
    (await around(t, fresh)).map(fold).map((p) => ({
      ...p,
      area: areaOf(t),
      near: t.name,
      venue: p.venue === 'Right in town' ? `In ${t.name}` : p.venue.replace('away', `from ${t.name}`),
    }));
  let turn = 0;
  async function load(fresh) {
    const mine = ++turn,
      jobs = [
        getEvents(),
        eventsOnly ? [] : around(here, fresh),
        added.spots.map(fold),
        ...added.towns.map((t) => townPlaces(t, fresh)),
      ].map((x) => Promise.resolve(x)),
      parts = jobs.map(() => []);
    const show = () => {
      if (mine !== turn) return;
      // A place can come from two towns, so keep the first.
      const ids = new Set();
      evs = parts.flat().filter((e) => !ids.has(e.id) && ids.add(e.id));
      loaded = true;
      stamp();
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
    filter = only = spot = '';
    one = null;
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
      let found = await Places.findTown(text);
      if (!found.length) {
        const as = await Places.suggest(text).catch(() => '');
        if (as) found = await Places.findTown(as);
        // Always ask before using a corrected town.
        if (found.length === 1) found = [found[0], null];
      }
      if (!found.length) return say('No town by that name. Check the spelling, or try a bigger town nearby.');
      if (found.length === 1 || (text.includes(',') && found[1] !== null)) return await goTo(found[0]);
      $('towns').innerHTML =
        `<p><b>${found[1] === null ? 'Did you mean this one?' : 'Which one?'}</b></p><div class="row"></div>`;
      for (const t of found.filter(Boolean)) {
        const b = document.createElement('button');
        b.textContent = t.label;
        b.onclick = () => goTo(t);
        $('towns').lastChild.append(b);
      }
    } catch {
      say('The town search did not answer. Try again in a minute.');
    }
  }
  // Adding a town, one place or a topic. "Just look" keeps it only until the app is closed.
  function saveAdded() {
    const keep = (list) => list.filter((x) => !x.brief);
    try {
      localStorage.setItem(
        ADDED,
        JSON.stringify({ towns: keep(added.towns), spots: keep(added.spots), topics: keep(added.topics) }),
      );
    } catch {}
    $('found-add').innerHTML = '';
    $('addtext').value = '';
    drawAdded();
  }
  const KINDS = {
    towns: (x) => x.label,
    spots: (x) => x.title,
    topics: (x) => cap(x.name),
  };
  function drawAdded() {
    const all = Object.keys(KINDS).flatMap((k) => added[k].map((x) => [k, x]));
    $('added').hidden = !all.length;
    $('added').innerHTML = '<p><b>Added</b></p>';
    for (const [k, x] of all) {
      const name = KINDS[k](x),
        row = document.createElement('div');
      row.className = 'addrow';
      row.innerHTML = `<span>${esc(name)}${x.brief ? '<small>Just for now</small>' : ''}</span>${x.brief ? '<button>Keep</button>' : ''}<button aria-label="Remove ${esc(name)}">Remove</button>`;
      if (x.brief)
        row.children[1].onclick = () => {
          delete x.brief;
          saveAdded();
          toast(`${name} added`, null);
        };
      row.lastChild.onclick = () => {
        added[k] = added[k].filter((y) => y !== x);
        saveAdded();
        toast(`${name} removed`, null);
        k === 'topics' ? draw() : load();
      };
      $('added').append(row);
    }
  }
  async function add(k, x, brief) {
    const same = added[k].find((y) => KINDS[k](y) === KINDS[k](x));
    if (same && !brief) delete same.brief;
    if (!same) added[k].push(brief ? { ...x, brief: true } : x);
    saveAdded();
    const name = KINDS[k](x);
    toast(k === 'towns' ? `Loading ${name}` : brief ? `Showing ${name} for now` : `${name} added`, null);
    if (k !== 'topics') await load();
    if (brief) {
      // Go straight to it, for the week.
      mark();
      moving = true;
      only = k === 'topics' ? 't:' + x.name : '';
      spot = k === 'topics' ? '' : k === 'towns' ? areaOf(x) : MINE;
      one = null;
      wk = 0;
      location.hash = 'picks';
      route();
    } else draw();
    if (k === 'towns')
      toast(
        evs.some((e) => e.place && e.area === areaOf(x))
          ? brief
            ? `Showing ${name} for now`
            : `${name} added`
          : `Nothing loaded for ${name}. Tap Reload to try again.`,
        null,
      );
  }
  async function findToAdd(text, typed = '') {
    const box = $('found-add'),
      say = (t) => (box.innerHTML = `<p class="soft">${esc(t)}</p>`);
    if (!text) return say('Type a town, a place or a topic first.');
    say('Searching');
    const [towns, spots] = (
      await Promise.allSettled([Places.findTown(text), Places.findSpot(text, here)])
    ).map((x) => x.value || []);
    // A wrong spelling: switch to the right one if nothing matched, or offer it if something did.
    if (!typed) {
      const near = fixed(text),
        better = near !== plain(text).trim() && (covered(near) || match(evs, near).length) ? near : '',
        nothing = !towns.length && !spots.length && !covered(text) && !match(evs, text).length;
      if (nothing) {
        const as = better || (await Places.suggest(text).catch(() => ''));
        if (as && plain(as) !== plain(text)) return findToAdd(as, text);
      }
      box.innerHTML = '';
      if (
        !nothing &&
        better &&
        !match(evs, text).length &&
        !covered(text) &&
        (covered(better) || isComedy(better))
      ) {
        box.innerHTML = `<p>Did you mean <button class="mean">${esc(cap(better))}</button>?</p>`;
        box.querySelector('.mean').onclick = () => {
          $('addtext').value = cap(better);
          findToAdd(better, text);
        };
      }
    } else box.innerHTML = `<p class="soft">Showing results for <b>${esc(text)}</b>.</p>`;
    const group = (title, k, list) => {
      if (!list.length) return;
      box.insertAdjacentHTML('beforeend', `<p><b>${title}</b></p>`);
      for (const [label, note, x] of list) {
        const row = document.createElement('div');
        row.className = 'addrow';
        row.innerHTML = `<span>${esc(label)}<small>${esc(note)}</small></span><button aria-label="Just look at ${esc(label)}">Just look</button><button class="go" aria-label="Add ${esc(label)}">Add</button>`;
        row.children[1].onclick = () => add(k, x, true);
        row.lastChild.onclick = () => add(k, x, false);
        box.append(row);
      }
    };
    const name = topicName(text),
      here1 = covered(text),
      isTown = towns.some((t) => plain(t.name) === plain(text.split(',')[0])),
      // If it is also the name of a town, only call it a topic when events are tagged with it.
      about = isTown ? evs.filter((e) => e.tags.some((t) => plain(t) === plain(name))) : match(evs, name),
      n = here1 ? 0 : about.length;
    group('Topic', 'topics', n ? [[cap(name), `${n} thing${n === 1 ? '' : 's'} to do`, { name }]] : []);
    if (here1) {
      box.insertAdjacentHTML(
        'beforeend',
        `<p><b>Already included</b></p><div class="addrow"><span>${esc(here1)}<small>Its events are in your picks</small></span><button>See it</button></div>`,
      );
      box.lastChild.lastChild.onclick = () => {
        mark();
        moving = true;
        only = '';
        spot = here1;
        one = null;
        wk = 0;
        location.hash = 'picks';
        route();
      };
    }
    group(
      'Whole town',
      'towns',
      towns.slice(0, 4).map((t) => [t.label, 'Museums, parks, theaters and more', t]),
    );
    group(
      'One place',
      'spots',
      spots.map((p) => [p.title, p.venue, { ...p, area: MINE }]),
    );
    // For anything too small to be found, such as a favorite cafe.
    group('Not there?', 'spots', [
      [
        typed || text,
        'Save it by name',
        {
          id: 'c' + (typed || text).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          place: true,
          custom: true,
          title: typed || text,
          cat: 'local',
          tags: ['your places'],
          area: MINE,
          venue: 'Added by you',
          blurb: 'A place you added.',
          price: null,
          run: ['2000-01-01', '9999-12-31'],
          fame: 0.5,
          url: '',
          buy: 'https://www.google.com/search?q=' + encodeURIComponent((typed || text) + ' hours'),
          buyLabel: 'Look it up',
        },
      ],
    ]);
  }
  // Feedback. A personal page opens a text message to the person who sent it, and the public page opens a
  // GitHub issue. Either way it is written here first, and nothing is sent until the person sends it.
  const REPO = 'https://github.com/kategramlich/week-out';
  const owner = (eventsOnly && (params.get('from') || '').trim().slice(0, 30)) || '';
  const KIND = {
    bug: ['Problem', 'What happened, and what did you expect?', 'bug'],
    change: ['Change', 'What would you change, and why?', 'enhancement'],
    idea: ['New idea', 'What would you like it to do?', 'enhancement'],
  };
  let kindOf = 'bug';
  function feedback() {
    $('fbkinds').innerHTML = Object.entries(KIND)
      .map(([k, [t]]) => `<button type="button" data-fb="${k}" aria-pressed="${k === kindOf}">${t}</button>`)
      .join('');
    $('fbtext').placeholder = KIND[kindOf][1];
  }
  const note = () => `${KIND[kindOf][0]}: ${$('fbtext').value.trim()}`;
  $('fbkinds').onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    kindOf = b.dataset.fb;
    feedback();
  };
  $('fbsend').textContent = eventsOnly ? `Text it${owner ? ' to ' + owner : ''}` : 'Send on GitHub';
  $('fbhow').textContent = eventsOnly
    ? `This opens a text message with your note in it. Choose ${owner || 'who to send it to'} and tap send.`
    : 'This opens GitHub, where you need a free account and anyone can read it. Leave out private details.';
  const written = () => {
    if ($('fbtext').value.trim()) return true;
    $('fbtext').focus();
    toast('Write a few words first', null);
    return false;
  };
  $('fbform').onsubmit = (ev) => {
    ev.preventDefault();
    if (!written()) return;
    if (eventsOnly) {
      location.href = 'sms:?&body=' + encodeURIComponent(`Week Out. ${note()}`);
      return;
    }
    const text = $('fbtext').value.trim(),
      q = new URLSearchParams({
        title: `${KIND[kindOf][0]}: ${text.split('\n')[0].slice(0, 60)}`,
        body: text + (kindOf === 'bug' ? `\n\nBrowser: ${navigator.userAgent}` : ''),
        labels: KIND[kindOf][2],
      });
    window.open(`${REPO}/issues/new?${q}`, '_blank', 'noopener');
  };
  $('fbcopy').onclick = async () => {
    if (!written()) return;
    try {
      await navigator.clipboard.writeText(note());
      toast('Copied. Paste it into any message.', null);
    } catch {
      $('fbtext').select();
      toast('Press and hold the text to copy it', null);
    }
  };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-wrong], [data-tofb]');
    if (!b) return;
    if ($('guide').open) $('guide').close();
    if (b.dataset.wrong) {
      kindOf = 'bug';
      $('fbtext').value = `${b.dataset.wrong}: `;
    }
    feedback();
    if (tab !== 'home') {
      location.hash = 'home';
      route();
    }
    setTimeout(() => {
      $('feedback').scrollIntoView({ block: 'start' });
      $('fbtext').focus({ preventScroll: true });
    }, 60);
  });
  feedback();
  $('addform').onsubmit = (ev) => {
    ev.preventDefault();
    recheck(0);
    findToAdd($('addtext').value.trim().slice(0, 60));
  };
  drawAdded();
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
