// Finds interesting places near any town, using free services that need no key or account:
// Open-Meteo turns a town name into a location, and Wikipedia lists what is around it.
const Places = (() => {
  const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
  const WIKI = 'https://en.wikipedia.org/w/api.php';
  const BANDS = ['Within 2 miles', '2 to 6 miles', 'Over 6 miles'];
  const STATES = Object.fromEntries(
    'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
      .split('|')
      .map((s) => [s.slice(0, 2), s.slice(3)]),
  );

  function miles(aLat, aLon, bLat, bLon) {
    const r = Math.PI / 180,
      h =
        Math.sin(((bLat - aLat) * r) / 2) ** 2 +
        Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
    return 7918 * Math.asin(Math.sqrt(h));
  }
  const band = (mi) => BANDS[mi < 2 ? 0 : mi < 6 ? 1 : 2];

  // Things that sound like a place to visit but aren't, or that are gone.
  const GONE =
    /\b(former|formerly|defunct|demolished|destroyed|closed|proposed|planned|cancell?ed|abandoned)\b/;
  const NOT =
    /\b(schools?|college|company|team|festival|event|organi[sz]ation|neighbou?rhood|station|residential|residence|apartments?|condominium|shooting|murder|attack|battle|chapter|fraternity|sorority)\b|\b(business|office|industrial|trailer|caravan|car|retail|technology|research|science) park\b/;
  // [kind, what the description says, tags]. The first match wins.
  const KINDS = [
    [
      'fun',
      /\b(zoo|aquarium|amusement park|theme park|water ?park|safari park|carousel|ferris wheel)\b/,
      ['family'],
    ],
    ['museums', /\bart (museum|gallery)\b|\bmuseum of (\w+ )?art\b/, ['museums', 'art']],
    [
      'museums',
      /\b(science|children's|natural history|technology).*museum\b|\bplanetarium\b/,
      ['museums', 'science'],
    ],
    [
      'museums',
      /\b(history|historical|heritage|military|maritime).*museum\b|\bpresidential library\b/,
      ['museums', 'history'],
    ],
    ['museums', /\bmuseum\b|\bgallery\b/, ['museums']],
    ['movies', /\b(movie|film) (theat(er|re)|palace)\b|\bcinema\b/, ['film']],
    [
      'music',
      /\b(music|concert|jazz|blues|folk|rock|entertainment) (venue|club|hall)\b|\bnightclub\b|\bbandshell\b|\bamphitheat(er|re)\b/,
      ['live music'],
    ],
    [
      'music',
      /\bopera house\b|\bperform(ance|ing arts) (venue|cent(er|re))\b|\bauditorium\b/,
      ['performing arts'],
    ],
    ['theater', /\b(theat(er|re)|playhouse)\b/, ['performing arts']],
    [
      'sports',
      /\b(stadium|arena|ballpark|(baseball|football|soccer|cricket|rugby) (park|field|ground)|sports venue|ice rink|racetrack|speedway|race course)\b/,
      ['sports'],
    ],
    ['outdoors', /\b(garden|gardens|arboretum|conservatory)\b/, ['gardens', 'outdoors']],
    ['outdoors', /\b(beach|waterfall|canyon|lake|mountain|trail|greenway|forest)\b/, ['nature', 'outdoors']],
    [
      'outdoors',
      /\b(park|metropark|nature (reserve|preserve|center)|wildlife refuge)\b/,
      ['parks', 'outdoors'],
    ],
    [
      'local',
      /\b((public|farmers'?|covered|food|flea) market|market hall|food hall|marketplace|shopping (mall|street|district))\b/,
      ['shopping'],
    ],
    [
      'landmarks',
      /\b(castle|palace|lighthouse|fort|fortress|historic site|national historic)\b/,
      ['history', 'landmarks'],
    ],
    ['landmarks', /\b(cathedral|basilica|abbey|temple|observatory)\b/, ['architecture', 'landmarks']],
    [
      'landmarks',
      /\b(monument|memorial|mural|sculpture|statue|fountain|landmark|(bell|clock|observation) tower|skyscraper|plaza|public square|town square|bridge)\b/,
      ['landmarks'],
    ],
    ['landmarks', /\b(historic (house|home|mansion)|mansion|estate)\b/, ['history', 'architecture']],
  ];

  // Turns one Wikipedia page into something the picks can use, or null if it isn't a place to go.
  // With `any`, someone asked for this place by name, so keep it even if it is small or hard to sort.
  function toPlace(page, here, any) {
    const c = page.coordinates?.[0],
      full = page.description || '',
      desc = full.toLowerCase(),
      name = page.title.replace(/ \([^)]*\)$/, ''),
      size = page.length || 0;
    if (!c || (!any && size < 2500) || GONE.test(desc)) return null;
    // Only the words before "in", "at" or "of" say what it is: "Art museum | in Ohio".
    const head = desc.startsWith('museum of') ? desc : desc.split(/,| (?:in|at|on|of|by|near|for) /)[0],
      vague = !head || /historic place|^(commercial )?building$/.test(head),
      text = vague ? page.title.toLowerCase() : head;
    if (any && /\b(city|town|village|county|township|state|country|census)\b/.test(text)) return null;
    if (!any && (NOT.test(text) || /\b(residence|chapter house|high school)\b/i.test(page.title)))
      return null;
    let kind = KINDS.find(([, re]) => re.test(text));
    // Some concert halls are only described as a theater, so go by the name.
    if (kind?.[0] === 'theater' && /\b(music|concert|symphony) (hall|center)\b|\bballroom\b/i.test(name))
      kind = ['music', null, ['live music']];
    if (!kind && any) kind = ['local', null, ['your places']];
    if (!kind) return null;
    // Many historic houses are private homes, so keep only the well-documented ones.
    if (
      !any &&
      /historic (house|home)/.test(text) &&
      size < 8000 &&
      !/museum|mansion|farm|estate|hall/i.test(name)
    )
      return null;
    const mi = miles(here.lat, here.lon, c.lat, c.lon);
    return {
      id: 'w' + page.pageid,
      place: true,
      near: here.name === 'you' ? '' : here.name,
      title: name,
      cat: kind[0],
      tags: kind[2],
      area: band(mi),
      venue: mi < 0.2 ? 'Right in town' : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} miles away`,
      blurb: full && !vague ? full.replace(/\.?$/, '.') : 'A local spot with its own Wikipedia page.',
      price: null,
      run: ['2000-01-01', '9999-12-31'],
      // Longer articles usually mean better-known places. Runs from 0 to 1.
      fame: Math.min(1, Math.max(0, Math.log2(size / 2500) / 5)),
      lat: c.lat,
      lon: c.lon,
      url: 'https://en.wikipedia.org/?curid=' + page.pageid,
      buy:
        'https://www.google.com/search?q=' +
        encodeURIComponent(
          `${name} ${here.name} ${/theater|movies|music|sports/.test(kind[0]) ? 'schedule tickets' : 'hours tickets'}`,
        ),
      buyLabel: /theater|movies|music|sports/.test(kind[0]) ? "See what's on" : 'Hours and tickets',
    };
  }
  // Up to 25 of the best known of each kind, without repeats.
  function choose(pages, here) {
    const ids = new Set(),
      count = {};
    return pages
      .map((p) => toPlace(p, here))
      .filter((p) => p && !ids.has(p.id) && ids.add(p.id))
      .sort((a, b) => b.fame - a.fame)
      .filter((p) => (count[p.cat] = (count[p.cat] || 0) + 1) <= 25);
  }

  // "Chicago Coliseum was..." means it is gone. "Rate Field is..." means it is still there.
  const isGone = (sentence) => /\b(is|are|was|were)\b/.exec(sentence || '')?.[1].startsWith('w') || false;

  // Reads the first sentence of each article, 20 at a time, and drops places that are gone.
  async function stillThere(list) {
    const groups = [];
    for (let i = 0; i < list.length; i += 20) groups.push(list.slice(i, i + 20));
    const got = await Promise.allSettled(
      groups.map((g) =>
        json(
          `${WIKI}?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=1&exlimit=20&pageids=${g.map((p) => p.id.slice(1)).join('%7C')}&format=json&formatversion=2&origin=*`,
        ),
      ),
    );
    const gone = new Set();
    for (const g of got)
      for (const p of g.value?.query?.pages || []) if (isGone(p.extract)) gone.add('w' + p.pageid);
    return list.filter((p) => !gone.has(p.id));
  }

  async function json(url) {
    const stop = new AbortController(),
      t = setTimeout(() => stop.abort(), 15000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
  // Wikipedia looks up to 6 miles from a point, so ask from the middle and from four points around it.
  async function near(here) {
    const dLat = 0.075,
      dLon = 0.075 / Math.max(0.2, Math.cos((here.lat * Math.PI) / 180)),
      points = [
        [0, 0],
        [dLat, 0],
        [-dLat, 0],
        [0, dLon],
        [0, -dLon],
      ];
    const got = await Promise.allSettled(
      points.map(([a, b]) =>
        json(
          `${WIKI}?action=query&generator=geosearch&ggscoord=${(here.lat + a).toFixed(4)}%7C${(here.lon + b).toFixed(4)}&ggsradius=10000&ggslimit=500&prop=description%7Ccoordinates%7Cinfo&colimit=500&format=json&formatversion=2&origin=*`,
        ),
      ),
    );
    const good = got.filter((g) => g.status === 'fulfilled');
    if (!good.length) throw new Error('No answer from Wikipedia');
    return stillThere(
      choose(
        good.flatMap((g) => g.value.query?.pages || []),
        here,
      ),
    );
  }

  // Turns map-style hours, "Mo-Fr 09:00-17:00; Su off", into plain words. Returns '' if it is too complicated.
  function sayHours(text) {
    if (!text || text.length > 160 || /["[\]|#]|week|easter|\+/i.test(text)) return '';
    if (/^24\/7$/.test(text.trim())) return 'Open 24 hours';
    const DAY = {
      Mo: 'Mon',
      Tu: 'Tue',
      We: 'Wed',
      Th: 'Thu',
      Fr: 'Fri',
      Sa: 'Sat',
      Su: 'Sun',
      PH: 'holidays',
      SH: 'school breaks',
    };
    const clock = (h, m) =>
      h % 24 === 0 && m === '00'
        ? 'midnight'
        : `${h % 12 || 12}${m === '00' ? '' : ':' + m} ${h % 24 < 12 ? 'am' : 'pm'}`;
    const out = text
      .split(';')
      .map((part) =>
        part
          .trim()
          .replace(/\s*-\s*/g, ' to ')
          .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => clock(+h, m))
          .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b/g, (d) => DAY[d])
          .replace(/\b(off|closed)\b/g, 'closed')
          .replace(/\s*,\s*/g, ', '),
      )
      .filter(Boolean)
      .join('; ');
    return out.charAt(0).toUpperCase() + out.slice(1);
  }
  const words = (x) =>
    x
      .normalize('NFD')
      .replace(/[\u0300-\u036f'\u2019.]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && w !== 'the' && w !== 'and');
  const named = (title, text) => {
    const has = words(title),
      want = words(text.split(',')[0]);
    return !/^list of/i.test(title) && want.length > 0 && want.every((w) => has.some((h) => h.startsWith(w)));
  };
  // Wikipedia's guess at the right spelling, or '' if it has none.
  async function suggest(text) {
    const j = await json(
      `${WIKI}?action=query&list=search&srsearch=${encodeURIComponent(text)}&srinfo=suggestion&srlimit=1&srprop=&format=json&formatversion=2&origin=*`,
    );
    return j.query?.searchinfo?.suggestion || '';
  }
  // One place by name, such as "Longwood Gardens", nearest first and within a day's drive.
  async function findSpot(text, here) {
    const j = await json(
      `${WIKI}?action=query&generator=search&gsrsearch=${encodeURIComponent(text)}&gsrlimit=15&prop=description%7Ccoordinates%7Cinfo&colimit=50&format=json&formatversion=2&origin=*`,
    );
    // Wikipedia also returns people and lists that only mention the name, so the title has to match.
    return (j.query?.pages || [])
      .filter((p) => named(p.title, text))
      .map((p) => toPlace(p, here, true))
      .filter((p) => p && miles(here.lat, here.lon, p.lat, p.lon) < 250)
      .sort((a, b) => miles(here.lat, here.lon, a.lat, a.lon) - miles(here.lat, here.lon, b.lat, b.lon))
      .slice(0, 5);
  }
  const web = (u) => (/^https?:\/\//.test(u || '') ? u.replace(/^http:/, 'https:') : '');

  // Everything shown under a place when it is opened: a photo and summary from Wikipedia, the official
  // site from Wikidata, and hours from OpenStreetMap. Each part is optional.
  async function details(place) {
    const page = (
      await json(
        `${WIKI}?action=query&pageids=${place.id.slice(1)}&prop=extracts%7Cpageprops%7Cpageimages&exintro=1&explaintext=1&exsentences=3&ppprop=wikibase_item&piprop=thumbnail&pithumbsize=640&pilicense=free&format=json&formatversion=2&origin=*`,
      )
    ).query.pages[0];
    const item = page.pageprops?.wikibase_item || '',
      d = 0.02;
    const [data, map] = await Promise.allSettled([
      item
        ? json(
            `https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${item}&property=P856&format=json&origin=*`,
          )
        : null,
      json(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place.title)}&format=jsonv2&extratags=1&limit=5&bounded=1&viewbox=${place.lon - d},${place.lat + d},${place.lon + d},${place.lat - d}`,
      ),
    ]);
    const sites = (data.value?.claims?.P856 || []).filter((c) => c.rank !== 'deprecated'),
      site = sites.find((c) => c.rank === 'preferred') || sites[0],
      found = Array.isArray(map.value) ? map.value : [],
      // Trust a map entry only if it names the same Wikidata item, or has the same name.
      same = (a, b) => a && b && a.toLowerCase().replace(/\W/g, '') === b.toLowerCase().replace(/\W/g, ''),
      spot =
        found.find((r) => item && r.extratags?.wikidata === item) ||
        found.find((r) => !r.extratags?.wikidata && same(r.name, place.title)),
      tags = spot?.extratags || {};
    return {
      about: (page.extract || '').replace(/\s+/g, ' ').trim(),
      photo: web(page.thumbnail?.source),
      site: web(site?.mainsnak?.datavalue?.value) || web(tags.website || tags['contact:website']),
      hours: sayHours(tags.opening_hours),
      cost: tags.fee === 'no' ? 'Free' : '',
      phone: tags.phone || tags['contact:phone'] || '',
    };
  }

  // "Portland, ME" searches for Portland, then keeps the ones in Maine.
  function narrow(results, rest) {
    const towns = (results || []).filter((r) => /^PPL/.test(r.feature_code || ''));
    if (!rest) return towns;
    const want = (STATES[rest.toUpperCase()] || rest).toLowerCase(),
      hit = towns.filter((r) =>
        [r.admin1, r.country, r.country_code].some((x) => x && x.toLowerCase().startsWith(want)),
      );
    return hit.length ? hit : towns;
  }
  async function findTown(text) {
    const [first, ...more] = text.split(',').map((s) => s.trim()),
      rest = more.filter(Boolean)[0] || '';
    if (first.length < 2) return [];
    const j = await json(`${GEO}?name=${encodeURIComponent(first)}&count=10&language=en&format=json`),
      seen = new Set();
    return narrow(j.results, rest)
      .map((r) => {
        const st = r.country_code === 'US' && Object.keys(STATES).find((k) => STATES[k] === r.admin1);
        return {
          name: r.name,
          label: [r.name, st || r.admin1, r.country_code === 'US' ? '' : r.country]
            .filter(Boolean)
            .join(', '),
          lat: r.latitude,
          lon: r.longitude,
        };
      })
      .filter((t) => !seen.has(t.label) && seen.add(t.label))
      .slice(0, 5);
  }
  return {
    BANDS,
    miles,
    toPlace,
    choose,
    isGone,
    sayHours,
    details,
    findSpot,
    suggest,
    named,
    narrow,
    near,
    findTown,
  };
})();
if (typeof module !== 'undefined') module.exports = Places;
