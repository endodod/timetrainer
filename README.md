# ⏳ TimeTrainer

Picture-based training for **TimeGuessr** (1900–today), made for practising 2v2 ranked with a teammate.

## Modes

| Mode | What you see | What you answer |
|---|---|---|
| 🌍 Full round | One everyday photo that was looked at first and has clues for both its year and its place (`data/checked.json`), 1900 to last year. Photos up to 2000 come mostly from PastVu, later ones from Wikimedia Commons (see [Growing the Full round](#growing-the-full-round)) | **Year and place**, like a real TimeGuessr round: drag the time scale and drop a pin. Scored like TimeGuessr, up to 5,000 + 5,000 per round (5 rounds = 50,000). Geotagged photos are scored to the exact spot; US photos to their city (big cities) or state; otherwise anywhere in the country counts as the right place |
| 🚗 Cars | Photo of a car model (169 everyday models, 1901–2024, incl. Eastern Bloc, Latin America, India) | Launch year (slider) |
| 👗 Outfits | Thousands of pictures from the Commons *Fashion in 1900 … Fashion in 2025* categories (exact year), or the classic Wikipedia *fashion by decade* set; optional era focus (1900–1945, 1945–1980, 1980–2000, 2000–today) | Year (slider; narrowed to the decade when focusing), from the exact-year set, the classic set or both mixed (default) |
| 🔤 Languages | Street signs in 54 languages: Spain vs Latin America, Portugal vs Brazil, Nordic, Baltic, Cyrillic, Central/Eastern Europe, East/South/Southeast Asia, Middle East | Mixed (default), language (4 choices from the same family), or **type the language name**: right variant 1000, right language but wrong variant (e.g. Spain vs Latin America) 700, same family 250; aliases and small typos accepted |
| 🚘 Plates | Current and historic plates for 60 countries | Mixed (default), country (4 choices from the same region), or **where is it from?** (pin the country on the map; anywhere in the country counts) |
| 🏙️ Landmarks | 67 towers, bridges and buildings 1902–2019 (Twin Towers, Burj Khalifa, Shard, Pudong, …) | Mixed (default), **where is it?** Drop a pin on a world map (scored by distance), or year completed (slider) |
| 🏛️ Architecture | **Everyday homes, apartment blocks and streets**: about 60 building types across 11 world regions (North & Latin America, UK, Western/Northern & Southern Europe, Eastern Bloc, Middle East & Africa, South, East & Southeast Asia, Oceania), with pictures from each type's Wikipedia article and Commons categories. Plus 96 famous buildings in 16 styles, picked from city skylines and streets rather than architect showpiece villas (Art Nouveau → Art Deco → Bauhaus → Brutalism → Postmodern → parametric) | **Where is it?** only: famous buildings on the map (pin), everyday types by part of the world (4 choices), or both mixed (default) |
| 🧑‍💼 People | 90 leaders, royals, revolutionaries and icons (Churchill, Stalin, Mao, JFK, de Gaulle, Gandhi, Castro, Thatcher, Mandela, Elvis, …) | **Who is this?** (4 choices), when they were in power (slider), or which country (map pin). Focus: *Must know* (Stalin, Churchill, JFK, Gandhi…), *US presidents*, or by kind |
| 📰 Events | 96 famous, much-photographed events 1906–2023: the Hindenburg, San Francisco 1906, the Blitz, D-Day, the Coronation, the Berlin Wall going up and coming down, Woodstock, Apollo 11, Olympic Games, earthquakes, revolutions, 9/11, COVID lockdowns (`tools/make_events.py`) | **When was it?** (time scale), **where?** (map pin) or **which event is this?** (4 choices). Only Commons photos dated to the event's own years are used, so memorials and anniversaries don't teach the wrong year |
| 📱 Tech & gadgets | 122 phones, cameras, sound & video, computers & consoles and street tech (Model 500 phone, Brownie, Volksempfänger, Walkman, VHS, Commodore 64, iPhone, ATM, QR code, e-scooters…) | When it first came out (time scale) or what it is (4 choices) |
| 💇 Haircuts | 32 hairstyles, moustaches and beards (Gibson Girl updo, flapper bob, finger waves, victory rolls, beehive, Beatles mop-top, afro, Farrah flick, punk mohawk, Jheri curl, mullet, frosted tips, man bun, handlebar and pencil moustaches…). Only photos dated to the style's own era are used, because most Commons photos of retro styles are modern shots of vintage fans | When it was in fashion (time scale; styles that came back, like the undercut, score in both eras) or its name (4 choices) |
| 🌐 Domain endings | Web addresses on shop signs, vans, posters and banners for 95 countries, incl. second-level endings (.co.uk, .com.br, .co.jp, .com.au…) and traps (.co, .me, .tv) | Which country (4 choices), where it is (map pin), or the ending of a given country (4 choices). No network needed: the signs are drawn in the page |
| 🚦 Traffic | Road signs, markings, stop signs and traffic lights from 39 countries' *Road signs in …* Wikipedia articles (`data/traffic.json`) | Which country (4 choices from the same region) or where (map pin); the answer explains the country's tells (yellow vs white centre lines, ALTO/PARE/ARRÊT, mph, horizontal lights…) |
| 🏳️ Flags | Today's flags of all 193 UN members plus Vatican City, Palestine, Kosovo, Taiwan and Hong Kong, and 32 old flags that date a photo (Soviet Union, DDR, Yugoslavia, 48-star USA, Canada's Red Ensign, Franco's Spain, Zaire, Rhodesia, the Shah's Iran, British Hong Kong…) | Whose flag (4 choices), where it is flown (map pin), and for old flags when it was in use (time scale) or whose it was |
| 🎞️ Era mix | Everyday photos from one year, from the Library of Congress, about 70 European photo archives via Europeana, and Wikimedia Commons (*Fashion in YEAR* and *YEAR in COUNTRY* categories) | The year (time scale), from one picture or from four pictures of the same year at once |

* **TimeGuessr scoring (Full round):** TimeGuessr doesn't publish its formulas. The site uses the curves a fan project fitted to in-game results
  for the rules since October 2026 ([sjlarimer/TimeGuessr](https://github.com/sjlarimer/TimeGuessr)): year `5000 / (1 + (yearsOff / 12)²)`
  (4,500 at 4 years off, 2,500 at 12), place `5000 · exp(−(km/6000)^0.62 − (km/3000)^1.5)` (4,600 at 100 km, 3,000 at 1,000 km). Close, not exact.
* **💡 Why this date?** After every round an explanation box shows what dates this exact picture: its Commons description,
  the decade's tells (photo look, clothes, street, cars, tech, buildings, history) and how the decades before and after look different.
* **Learn galleries:** every mode has a browsable gallery with the tells. Click any picture to open it big with its explanation. Checked pictures come first, so a gallery is not empty while Wikipedia is busy.
  Outfits are browsable year by year (1900–today); Architecture has a famous-buildings page by style and an everyday-buildings page by region.
* **Cheat sheets** (all picture-based):
  * *📅 Timeline (Zeitstrahl):* one strand each for cars, hairstyles, clothes and the military (helmet, uniform, main rifle and truck),
    with 2–4 pictures stacked per decade (1900s → 2020s) and a short note. Click and drag a strand to move through time; the chapters (cars, hair, clothes, military) sit in a third header bar. Each strand ends with an estimate of how
    many years late a look reaches other regions (e.g. cars +10–20 years in the Eastern Bloc).
  * *👗 Clothes* and *🚗 Cars:* one table with a row per decade, then every decade to fold out in detail (who wears what, body shapes, lights, bumpers, colours,
    typical cars by country and what to confuse it with), with the timeline's pictures and every model from the car gallery.
  * *📱 Technology:* the same kind of table for phones, TV and music, cameras and photos, and street and office technology, with its own
    pictures (`items` of each decade in `data/sheets.json`) and every device of the Tech & gadgets mode.
  * *🗺️ Map (Karte):* flags, domain endings and languages of 198 countries on a zoomable map, with a searchable list
    (Enter flies to the country). Two modes: each country filled with its flag, or each country coloured by language (a language
    spoken in several countries has the same colour everywhere; click a language to colour every country where it is spoken).
    The whole map, names included, is printed into one picture per zoom level by `js/printmap.js`, so zooming never redraws layers.
    Outlines, lakes and cities come from Natural Earth (public domain) and live in `data/world.js` (rebuild with `python3 tools/make_world.py`).
  * *🏙️ Places (Orte):* how to tell look-alike cities apart (Western/Central Europe, Nordic capitals, Southern Europe & Turkey,
    Eastern Europe, Asia, English-speaking cities from London and New York to Sydney and Quebec), each with a photo from today
    and one from the 1950s/60s.
* **English / Deutsch:** switch the language in the header (the first visit follows the browser's language). The interface, modes,
  questions, results and all cheat sheets are translated; the long round explanations from the data files are still English.
* **Map guessing:** place questions (Landmarks, Architecture, People, Events, Plates) are answered by dropping a pin on an OpenStreetMap map
  (Leaflet). Within 25 km scores 1000 (for vehicles, armies and people it is a radius that fits the country); the score then falls off with
  distance (~620 at 500 km, ~140 at 2,000 km). The Landmarks and Architecture learn pages show every place on a map.
* **Fast rounds:** the next round (question and picture) is prepared while you play the current one, galleries use small
  standard-size thumbnails, and lookups are cached in your browser.
* **Home page:** Full round on top, then the modes by category: ⭐ Must know (cars, flags, languages, events), 🧑 People (people, outfits, haircuts), 📍 Places, 📅 Dating.
* **Map labels:** every pin map has a 🌐 button to switch between local names (OpenStreetMap) and English names (Esri street map). Your choice is remembered.
* **Zoom:** in a Full round, zoom into the photo with the mouse wheel, a pinch or the +/− buttons, and drag to look around.
* **🚩 Report picture:** after any round, report a picture that doesn't fit the mode, doesn't show the item, or has a wrong year or place. It is hidden for you at once
  (not in challenge games) and a pre-filled GitHub issue with the label `report` opens, to be reviewed in the repository's Issues tab.
  To resolve one, add the picture to `data/blocked.json` and rebuild the bundle: it then disappears for everyone, in every mode.
* **Timer:** optional 60 / 30 / 15 s per round, to practise under ranked pressure.
* **Weak spots:** items you miss come back more often (stored in your browser).
* **📌 Missed photos:** every Full round or Era mix photo you score badly on (under 6,000 of 10,000, or 4+ years off in Era mix) goes
  into a pile in your browser. The home page shows it and the *Missed photos* mode replays it, with what you answered last time.
  A good answer (8,000+, or within a year) takes a photo out of the pile; another miss makes it come back more often.
* **Challenge links:** press *Challenge link* and send it to your teammate. You both get the same rounds; compare scores with *Copy result*.
  Challenge games play only checked pictures, because live lookups can differ from one browser to the next.
* **Endless games (∞)** end with *Finish*. On the results page, click a round to see its picture and explanation again.
* **Bigger map:** the ⤢ button on the map (Esc or ⤢ again to close).

## Run it

It's a static site with no build step. Either open `index.html` directly, or serve the folder:

```bash
cd timetrainer && python3 -m http.server 8000
```

then open <http://localhost:8000>. It also works on GitHub Pages.

The pictures that are always the same (home page and mode covers, cheat sheets, flags and most learn-gallery cards) are stored in
[`img/fixed/`](img/fixed/) and appear at once; author, licence and source of each are in [`CREDITS.md`](img/fixed/CREDITS.md).
The quiz pictures are loaded live from Wikipedia / Wikimedia Commons, the Library of Congress and Europeana the first time you open a mode, then cached in
your browser. If nothing loads, check that an ad/privacy blocker isn't blocking `wikipedia.org`, `loc.gov` or `europeana.eu`.

## Photo sources

🎞️ Era mix uses photos that were taken in that year, from free archives that need no sign-up and allow requests from the
browser:

| Source | What it has | How it's used |
|---|---|---|
| [Library of Congress](https://www.loc.gov/photos/) (`loc.gov` JSON API) | Thousands of dated photos per year, mostly American: Detroit Publishing, Bain News, Harris & Ewing, FSA/OWI, NY World-Telegram, U.S. News & World Report, Carol Highsmith (1980s–2020s)… Each photo carries its state and city | Only photographs dated to the exact year, at least 600 px (drawings, posters, documents and rights-restricted items are skipped). The 1,024 px version is shown |
| [Europeana](https://www.europeana.eu/) (Search API) | Millions of photos from European archives and museums | Only about 70 hand-picked photo archives (Fortepan, the Dutch National Archives, Finnish Heritage Agency, Swedish, Norwegian, Danish, Estonian, Greek, Hungarian, Polish, Spanish, Austrian local collections…), only records typed as photographs, only records dated to one exact year, and titles that point to postcards, drawings, aerial views, film stills or museum objects are skipped. Strongest for 1900–1990 |
| [Wikimedia Commons](https://commons.wikimedia.org/) | *YEAR in COUNTRY* and *Fashion in YEAR* categories | Fills in the rest of the world, recent years, and takes over when an archive has nothing for a year. When Commons is busy or rate-limited, the two archives above carry on alone |

Speed: Europeana pictures come from Europeana's own thumbnail server (fast, always https, 400 px) and are swapped for a
sharper 1,200–1,600 px copy in the background where the archive serves one reliably (Norwegian DigitaltMuseum,
Vorarlberg, Fortepan). The next round, picture included, is prepared while you play the current one, and the
per-year archive counts are cached in your browser for 30 days.

The Europeana Search API uses its public demo key (`api2demo`) out of the box. If the site gets a lot of use, get a free
personal key at <https://pro.europeana.eu/page/get-api> and set it in `js/sources.js` (or, for one browser,
`localStorage.setItem('tt_eu_key', 'YOUR_KEY')`). Archives are listed in `EU_ARCHIVES` in `js/sources.js`.

## Growing the Full round

Every picture mode has a baseline of 50 or more pictures that were looked at one by one (`data/checked.json`; flags use fixed
files). Items with a checked picture come up more often and use only those; the rest is still looked up live. To add more:

```
python3 tools/collect_checked.py /tmp/pics cars        # numbered contact sheets (--cats: from the Commons categories)
python3 tools/add_checked.py /tmp/pics cars 1,4,7-12   # keep these and rebuild the bundle
```

Wrong pictures go into `data/blocked.json`.

After an answer the site says how to tell the year and the place in that very picture. These texts are in `data/why/<mode>.json`
(same mode names as in `data/checked.json`), one line per picture: `"<link, file or src of the picture>": ["English", "German"]`.
Write them only after looking at the picture, and only about what it shows. `python3 tools/build_data.py` turns them into the
`.js` files the page loads.
`python3 tools/why_pics.py sheets round 60` makes large sheets of the pictures that have no text yet, and `add` takes the texts over. `recheck round 60` makes the same sheets for texts that were not yet compared a second time, and `fix` takes the corrections over (`tools/why_checked.txt` remembers what was compared).

Full rounds only play checked photos. `tools/round_pics.py` finds candidates where the collection is thinnest (region and
decade), puts 20 on a sheet with their answers, and remembers what was kept or rejected, so no photo is looked at twice:

```bash
python3 tools/round_pics.py status              # checked photos per region and decade
python3 tools/round_pics.py collect 72          # new batch in tools/.cache/round/bNNN/ (stops after 90 seconds)
python3 tools/round_pics.py collect 72 --free   # only freely licensed photos, also for the years up to 2000
python3 tools/round_pics.py keep b001 2,5,9-12  # keep these, reject the rest, rebuild the bundle
```

Keep a photo only if it is sharp, shows something that dates it (cars, clothes, shops, street furniture) and something that
places it (signs, plates, architecture, a landmark), and doesn't print its own year or place as a caption.

[PastVu](https://pastvu.com) photos have no open licence. The site loads them straight from PastVu (never copy one into the
repo), leaves the watermark on, credits each one with a link to its PastVu page and names PastVu in the footer. To take one
out, delete its line from `data/checked.json` and rebuild the bundle; `round_pics.py drop PastVu` takes them all out.

Photos from 2001 on come from Wikimedia Commons. `round_pics.py` finds them through [QLever](https://qlever.dev/wikimedia-commons), a public
copy of the photo data, and looks at those that are also on Flickr there, because Wikimedia itself allows few lookups. The site still
shows the Wikimedia address.
[Fortepan](https://fortepan.hu/en/) photos are free (CC BY-SA 3.0) and need the credit "FORTEPAN / donor", which `round_pics.py` fills in.
They reach to about 1990 and are strongest for Europe; `collect --free` uses them for the years up to 2000.
For 1900 to 1930, `collect --free` also searches the [Library of Congress](https://www.loc.gov/photos/) and old photos that city archives
put on Flickr. Many of those have a printed caption that names the city, so only about one in seven can be kept.

## Editing content

All content is in `data/*.json` (`cars`, `outfits`, `languages`, `plates`, `landmarks`, `military`, `general`, `architecture`, `eras`, `houses`, `transport`, `timeline`, `places`, …).
**Look:** `css/style.css` starts with the colours and typefaces. Fonts are in `fonts/` (Archivo for text, DSEG7 for the orange date-stamp years; both under the SIL Open Font License), so nothing loads from Google. Emoji in the texts and data are icon names: `js/icons.js` draws each one as a line icon ([Lucide](https://lucide.dev), ISC licence); a new emoji needs an entry there or it shows as a plain emoji. The film strip on the home page is the `FILM` list in `js/app.js`. `img/share.jpg` is the preview picture for shared links.

Interface text and its German translation are in `js/i18n.js`; clue texts in the mode files carry their German version next to them (`tell` / `tell_de`, also `feat`, `ex`, `vs`, `now`, `ftell`, `dtell`, `uniq`, and `about`; the data check asks for both). Names of events, old flags, haircuts and building types have an `n_de`, each decade in `eras.json` a `de` block, and countries, cities and languages are translated by `I.countryName`, `I.place` and `I.langName` in `js/i18n.js`; `timeline.json`, `places.json`, `facts.json` and `sheets.json` (the Clothes, Cars and Technology cheat sheets; the pictures of the first two come from the timeline and the car gallery) hold their text in both languages (`en`, `de`), and each country in `countries.json` lists its languages (`langs`, main language first).
`houses.json` (everyday buildings), `transport.json`, `military.json`, `people.json` and `hair.json` are generated by `tools/make_houses.py`, `make_transport.py`, `make_military.py`, `make_people.py` and `make_hair.py`: edit those scripts, then run them.
`python3 tools/check_pics.py` counts the pictures behind every building type, vehicle, uniform and person (and shows which regions and decades are covered); it reads the normal Wikipedia/Commons pages, so it works where the API is rate-limited.
`eras.json` holds the decade-by-decade tells behind the *Why this date?* explanations.
After editing, check the data, then rebuild the bundle:

```bash
python3 tools/check_data.py
```


```bash
python3 tools/build_data.py
```

After adding or changing a cheat-sheet picture, cover, flag or learn-gallery item, copy the new pictures into `img/fixed/`
(needs Pillow; until then the new picture simply loads live):

```bash
python3 tools/fetch_images.py --sheet
```

It also updates `data/local.js` (which picture has a copy), `img/fixed/sources.json` and `CREDITS.md`, removes copies no longer used, and with
`--sheet` writes contact sheets to `tools/.cache/` to look through. Wikimedia limits how fast it answers, so a full run takes a while; it can be
stopped and started again.

Map coordinates for landmarks and buildings (`lat`, `lon`) come from each item's Wikipedia article. After adding items, refresh them with:

```bash
python3 tools/add_coords.py
```

### Checks

| Check | What it catches | When it runs |
|---|---|---|
| `python3 tools/check_data.py` | Broken JSON, missing fields, impossible years (ends before it starts), bad coordinates, duplicate answers, links between files (a building's style, a plate's country…), a stale `data/bundle.js` | Every push ([`check.yml`](.github/workflows/check.yml)) and before every deploy |
| `node tools/smoke.js` | JavaScript errors: opens every page with the network off, plays Languages and Domain endings to the end, replays a missed photo, checks the German pages. `node tools/smoke.js 'German\|keys'` runs only the checks whose name matches | Every push |
| `python3 tools/check_data.py --online` | Wikipedia articles that were renamed or deleted, missing Commons categories and flag files, dead cover pictures, the Library of Congress or Europeana not answering | Weekly ([`links.yml`](.github/workflows/links.yml)); GitHub emails you when it fails |

The smoke test needs Playwright once: `npm install --no-save playwright && npx playwright install chromium`.

Optional: `python3 tools/build_data.py --fetch` pre-resolves all image URLs into `data/images.json`
so the site doesn't have to look them up in the browser. Wikimedia rate-limits shared cloud IPs, so run it from your own machine.

Unofficial fan project, not affiliated with TimeGuessr. Images belong to their authors and archives (Wikimedia Commons, Library of Congress, the archives behind Europeana); every quiz answer links to the picture's catalogue page with its licence.
