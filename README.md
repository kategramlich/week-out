# Week Out

A web app that picks five local things to do each week around Bethesda, MD, and learns from what you like. It covers theater, movies, college basketball, live music and community events.

**Live site:** https://kategramlich.github.io/moms-week-out/

<p>
  <img src="docs/home.png" width="250" alt="Home page with an illustrated movie theater and this week's dates on the marquee">
  <img src="docs/picks.png" width="250" alt="Picks grouped by day, with one event open">
  <img src="docs/search.png" width="250" alt="Browse tab showing Maryland basketball games for the search umd">
</p>

## What it does

- **Picks:** five ideas a week, grouped by day, with links to tickets and directions
- **My list:** everything you said yes to, with a calendar link for events that have a set time
- **Browse:** search and filters. Nicknames like "umd" and "les mis" work, and so do some small typos.
- **Tastes:** favorite kinds of events, price limit, places to include and late shows
- **Back and Forward:** undo or redo any tap, including ratings and settings
- **Works like an app:** can be added to a phone's home screen, with light and dark themes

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

Each event gets a score from those points. The app then picks one event at a time and lowers the score of anything similar to what it already picked, so the week has some variety. After three ratings, it tries to save one spot for a kind of event you have rated least, so the picks don't get stuck on one type.

## Design choices

- **No server or accounts.** Ratings stay in the browser, so there is nothing to sign up for and no personal data to store.
- **Simple scoring instead of a trained model.** One person gives only a few ratings a week. A point system works from the first tap and can explain itself, such as "Because you liked Cult of Love."
- **The reason for a "no" matters.** A show that is too far away shouldn't count against theater, so each reason changes only what it's about.
- **Picking is separate from the page.** `engine.js` never touches the page, so it can be tested on its own.
- **Listings are just data.** `events.json` can be updated without changing any code, and a script checks it for mistakes.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page content and icons |
| `styles.css` | Styles, including the dark theme |
| `app.js` | Tabs, lists, search, undo and saving |
| `engine.js` | Scoring and picking, with no page code |
| `events.json` | The event listings |
| `manifest.json`, `icon.png` | Home screen name and icon |
| `scripts/check-events.js` | Checks the listings for mistakes |
| `test/engine.test.js` | Tests for the picks and listings |
| `.github/workflows/test.yml` | Runs the tests on every push |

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

## Personal links

Add names to the link to give it to someone with a short note on the home page:

```
https://kategramlich.github.io/moms-week-out/?for=Sam&from=Alex
```

## Privacy

There are no accounts and no tracking code. Ratings are saved only in your browser. Fonts load from Google Fonts.

Event times and prices can change, so check the venue's site before going.

Built with help from [Claude](https://claude.com).
