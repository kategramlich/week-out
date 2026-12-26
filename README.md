# Week Out

A web app that picks five things to do near you each week and learns from what you like. Search any town to get museums, parks, landmarks, theaters, music venues and more. Around Bethesda, MD, it also lists dated events such as concerts, plays and college basketball, reaching to Washington, DC, Northern Virginia, Baltimore, Annapolis and Frederick.

**Live site:** https://kategramlich.github.io/week-out/

<p>
  <img src="docs/start.png" width="250" alt="First screen, asking where you want to go out">
  <img src="docs/picks.png" width="250" alt="Picks grouped by day, with one event open">
  <img src="docs/search.png" width="250" alt="Browse tab showing Maryland basketball games for the search umd">
</p>

## What it does

- **Any town:** it asks where you want to go out first. Search by city or zip code, or use your location.
- **Picks:** five ideas a week, grouped by day, with links to tickets and directions. Filter by topic or area, or pick any single day
- **My list:** everything you said yes to, with a calendar link for events that have a set time
- **Browse:** search and filters. Nicknames like "umd" and "les mis" work, and so do some small typos.
- **Add or explore:** search a town, a place or a topic such as jazz, then keep it or just look for now
- **Typos:** searches with a spelling mistake are corrected
- **Feedback:** a form on Home, and Report a mistake under every event, open a GitHub issue
- **Tastes:** favorite kinds of events, price limit, places to include and late shows
- **Back and Redo:** undo or repeat any tap, including ratings and settings
- **Works like an app:** can be added to a phone's home screen, in maize and blue, pink and red, or periwinkle

## Where the ideas come from

| Source | Used for |
| --- | --- |
| [Wikipedia](https://www.mediawiki.org/wiki/API:Geosearch) | Places within about 12 miles, with a short description of each |
| [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) | Turning a town name or zip code into a location |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access) | A place's official website, looked up when you open it |
| [OpenStreetMap](https://nominatim.org/release-docs/latest/api/Search/) | A place's hours and phone, looked up when you open it |
| `events.json` | Dated events around Bethesda, DC, Northern Virginia, Baltimore, Annapolis and Frederick |

Wikipedia lists everything with a location, including schools, train stations and towns. `places.js` reads each short description to keep only places you would visit, sort them by kind and drop ones that have closed. For example, "Art museum in Ohio" is kept and "Former movie theater" is not. It also reads the first sentence of each article, since "was an arena" usually means it is gone.

Places are open every week, so they are shuffled by week to keep the picks fresh. Better-known places, judged by article length, come up more often. This sorting isn't perfect, so check hours before you go.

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

Each event gets a score from those points. The app then picks one event at a time and lowers the score of anything similar to what it already picked, so the week has some variety. A kind you mark as "Love" always gets a share of the week, and the rest stays varied. To look for something specific, tap a kind on Picks to list all of it for that week. After three ratings, it tries to save one spot for a kind of event you have rated least, so the picks don't get stuck on one type.

## Design choices

- **No server, accounts or keys.** Everything runs in the browser using free public services, so there is nothing to sign up for and no personal data to store.
- **One part can fail without the rest.** If Wikipedia doesn't answer, events still show, and the other way around. Results are saved for two weeks to avoid repeat requests.
- **Simple scoring instead of a trained model.** One person gives only a few ratings a week. A point system works from the first tap and can explain itself, such as "Because you liked Cult of Love."
- **The reason for a "no" matters.** A show that is too far away shouldn't count against theater, so each reason changes only what it's about.
- **Picking is separate from the page.** `engine.js` never touches the page, so it can be tested on its own.
- **Listings are just data.** `events.json` can be updated without changing any code, and a script checks it for mistakes.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page content and icons |
| `styles.css` | Styles and the three color themes |
| `app.js` | Tabs, lists, search, undo and saving |
| `engine.js` | Scoring and picking, with no page code |
| `spelling.js` | Typo correction, with no page code |
| `places.js` | Town search and finding places nearby |
| `events.json` | The event listings for the Bethesda area |
| `manifest.json`, `icon.png` | Home screen name and icon |
| `scripts/check-events.js` | Checks the listings for mistakes |
| `test/` | Tests for the picks, places and listings |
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
  "about": "Two or three plain sentences shown when the event is opened.",
  "hours": "Doors open at 6:30 pm.",
  "cost": "$40 to $75, fees included",
  "tips": "Free parking.",
  "url": "https://example.com/show",
  "buy": "https://example.com/tickets"
}
```

- `cat` is `theater`, `movies`, `sports`, `music` or `local`.
- Use `"run": ["2027-01-10", "2027-02-01"]` in place of `dates` for something open many days.
- `price` can be `null`. `buy`, `hours`, `cost` and `tips` can be left out. `about` is required.
- `since` is the date an event was added. It shows "New this week" for about a week.
- Tag stand-up, improv and sketch shows `live comedy`, so a search for comedy finds them and not plays or movies.
- A `run` can have `closed`, a list of weekdays with no shows, from 0 for Sunday to 6 for Saturday.

## Personal links

Add names to the link to give it to someone with a short note on the home page. Add `area` to choose the town and `color` to choose the look (`michigan`, `pink` or `periwinkle`):

```
https://kategramlich.github.io/week-out/?for=Sam&from=Alex&area=Chicago&color=periwinkle
```

The app remembers a personal link, so an icon added to a home screen keeps the note.

## Privacy

There are no accounts and no tracking code. Ratings are saved only in your browser. Searching a town sends its name to Open-Meteo and its location to Wikipedia. If you use your own location, it is rounded to about half a mile first. Opening a place sends its name to Wikidata and OpenStreetMap to find its website and hours. Fonts load from Google Fonts.

Event times and prices can change, so check the venue's site before going.

## License

The code is under the [MIT License](LICENSE). Place descriptions come from Wikipedia and are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Town search uses Open-Meteo, with data from GeoNames. Hours come from OpenStreetMap, © OpenStreetMap contributors, under the [ODbL](https://www.openstreetmap.org/copyright).

Built with help from [Claude](https://claude.com).
