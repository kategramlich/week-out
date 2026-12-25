# Mom's week out

A web app I made for my mom. Each week it picks five things to do around Bethesda, MD: theater, movies, basketball, live music and local events. She gives each one a thumbs up or down, and the next picks change to match.

**Live site:** https://kategramlich.github.io/moms-week-out/

<p>
  <img src="docs/home.png" width="250" alt="Home page with an illustrated movie theater and this week's dates on the marquee">
  <img src="docs/picks.png" width="250" alt="Picks grouped by day, with one event open">
  <img src="docs/search.png" width="250" alt="Browse tab showing Maryland basketball games for the search umd">
</p>

## What it does

- **Picks:** five ideas a week, grouped by day, with links to tickets and directions
- **My list:** everything she said yes to, with a calendar link for events that have a set time
- **Browse:** search and filters. Nicknames like "umd" and "les mis" work, and so do some small typos.
- **Tastes:** favorite kinds of events, price limit, places to include and late shows
- **Back and Forward:** undo or redo any tap, including ratings and settings

## How the picks work

Every answer adds or subtracts points in `engine.js`:

| Answer | What changes |
| --- | --- |
| I'd go, or loved it | More of that kind of event, its tags, its area and its time of day |
| Not my kind of thing | Less of that kind of event and its tags |
| Too far | Less of that area only |
| Bad time | Less of that time of day |
| Too expensive | Fewer tickets of $40 and up |
| Just busy | Nothing. The event is only hidden. |

Each event gets a score from those points. The app then picks one event at a time and lowers the score of anything similar to what it already picked, so the week has some variety. After three ratings, it tries to save one spot for a kind of event she has rated least.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: layout, styles and tabs |
| `engine.js` | Scoring and picking, with no page code |
| `events.json` | The event listings |
| `manifest.json`, `icon.png` | Home screen name and icon |
| `scripts/check-events.js` | Checks the listings for mistakes |
| `test/engine.test.js` | Tests for the picks |

It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

## Run it

```sh
npm start        # runs a local server at http://localhost:8000
npm test         # tests the picks and the listings
npm run check    # checks events.json only
```

You need Python 3 for the local server and Node 18 or later for the tests.

## Add an event

Add an entry to `events.json`, then run `npm run check`.

```json
{
  "id": "example-show",
  "title": "Example Show",
  "cat": "music",
  "area": "Wolf Trap",
  "venue": "The Barns at Wolf Trap",
  "dates": ["2027-01-15T20:00"],
  "price": 40,
  "tags": ["jazz", "intimate venue"],
  "blurb": "One plain sentence about it.",
  "url": "https://example.com/show",
  "buy": "https://example.com/tickets"
}
```

- `cat` is `theater`, `movies`, `sports`, `music` or `local`.
- Use `"run": ["2027-01-10", "2027-02-01"]` in place of `dates` for something open many days.
- `price` can be `null`. `buy` can be left out.

## Privacy

There are no accounts and no tracking code. On this site, ratings are saved only in the browser on her phone. Fonts load from Google Fonts.

Event times and prices can change, so check the venue's site before going.

Built with help from [Claude](https://claude.com).
