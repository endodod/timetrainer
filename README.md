# ⏳ TimeTrainer

Picture-based training for **TimeGuessr** (1900–today), made for practising 2v2 ranked with a teammate.

## Modes

| Mode | What you see | What you answer |
|---|---|---|
| 🚗 Cars | Photo of a car model (155 models, 1901–2024, incl. Eastern Bloc, Latin America, India) | Launch year (slider) or model name (4 choices) |
| 👗 Outfits | Thousands of pictures from the Commons *Fashion in 1900 … Fashion in 2025* categories (exact year), or the classic Wikipedia *fashion by decade* set; optional single-decade focus | Year (slider; narrowed to the decade when focusing) |
| 🔤 Languages | Street signs in 54 languages: Spain vs Latin America, Portugal vs Brazil, Nordic, Baltic, Cyrillic, Central/Eastern Europe, East/South/Southeast Asia, Middle East | Language (4 choices from the same family) |
| 🚘 Plates | Current and historic plates for 59 countries | Country (4 choices from the same region) |
| 🥤 Logos | Historic logo files (Coca-Cola, Pepsi, Shell, BP, VW, Apple, Nokia, …) | Years the design was in use (slider) |
| 🏙️ Landmarks | 67 towers, bridges and buildings 1902–2019 (Twin Towers, Burj Khalifa, Shard, Pudong, …) | **Where is it?** Drop a pin on a world map (scored by distance), or year completed (slider) |
| 📷 Photo era | Thousands of photos from the Commons *1955 photographs* / *People in 1955* categories for every year, or the classic Wikipedia decade-article set; optional single-decade focus | Year, from the photo's look alone (slider) |
| 🏛️ Architecture | 130 dated buildings in 16 styles (Art Nouveau → Art Deco → Bauhaus → Stalinist → Brutalism → panel blocks → Postmodern → Deconstructivism → parametric), plus extra pictures per style from Commons | Year built (slider), where it is (map pin), style (4 choices), or date a style picture (slider) |
| 🏠 Houses & streets | Everyday homes in 31 house types across North America, the UK, Western/Northern Europe, the Eastern Bloc and Asia-Pacific (Victorian terraces, Craftsman bungalows, 1930s semis, ranch houses, Khrushchyovkas, McMansions, …) with pictures from each type's Wikipedia article | Years the type was built (slider), house type (4 choices) or region (4 choices) |
| 🪖 Uniforms & helmets | 21 helmets, headgear and camouflage patterns (Pickelhaube → UCP) | Years in use (slider) or name (4 choices) |
| 🌍 Which country? | A plate photo or street signs plus text clues (driving side, currency, web domain, other tells) for 60 countries | Country (4 choices from the same region) |
| 🧩 Newest clue | A scene with 3–4 dated clues (objects, events, cars, landmarks; optionally as photos) | Earliest possible year (slider) |
| 📅 Timeline | 4 pictures (cars, landmarks, or logos of one brand) | Order them oldest → newest |
| 🏆 Gauntlet | Mix of all of the above | — |

* **💡 Why this date?** After every round an explanation box shows what dates this exact picture: its Commons description,
  the decade's tells (photo look, clothes, street, cars, tech, buildings, history) and how the decades before and after look different.
* **Learn galleries:** every mode has a browsable gallery with the tells. Click any picture to open it big with its explanation.
  Outfits and Photo era are browsable year by year (1900–today); Architecture is browsable style by style.
* **Cheat sheets:** every mode has a sheet of its most important tells, grouped into cards (by era, region, brand, …),
  filterable, printable, and downloadable as CSV.
  Everything is also in [`TimeTrainer_Cheatsheets.xlsx`](TimeTrainer_Cheatsheets.xlsx) (one sheet per mode).
* **Era tells:** baseline clues for any photo (photo quality, phones, streetlights, landmarks, events).
* **Map guessing:** place questions (Landmarks, Architecture) are answered by dropping a pin on an OpenStreetMap map
  (Leaflet). Within 25 km scores 1000; the score falls off with distance (~620 at 500 km, ~140 at 2,000 km).
  The Landmarks and Architecture learn pages also show every place on a map.
* **Timer:** optional 60 / 30 / 15 s per round, to practise under ranked pressure.
* **Weak spots:** items you miss come back more often (stored in your browser).
* **Challenge links:** press *Challenge link* and send it to your teammate. You both get the same rounds; compare scores with *Copy result*.

## Run it

It's a static site with no build step. Either open `index.html` directly, or serve the folder:

```bash
cd timetrainer && python3 -m http.server 8000
```

then open <http://localhost:8000>. It also works on GitHub Pages.

Images are loaded live from Wikipedia / Wikimedia Commons the first time you open a mode, then cached in
your browser. If nothing loads, check that an ad/privacy blocker isn't blocking `wikipedia.org`.

## Editing content

All content is in `data/*.json` (`cars`, `outfits`, `languages`, `plates`, `logos`, `landmarks`, `countries`, `clues`, `photos`, `military`, `general`, `architecture`, `eras`, `houses`).
`eras.json` holds the decade-by-decade tells behind the *Why this date?* explanations.
After editing, rebuild the bundle and the Excel file:

```bash
python3 tools/build_data.py
```

```bash
python3 tools/build_xlsx.py
```

Map coordinates for landmarks and buildings (`lat`, `lon`) come from each item's Wikipedia article. After adding items, refresh them with:

```bash
python3 tools/add_coords.py
```

Optional: `python3 tools/build_data.py --fetch` pre-resolves all image URLs into `data/images.json`
so the site doesn't have to look them up in the browser. Wikimedia rate-limits shared cloud IPs, so run it from your own machine.

Unofficial fan project, not affiliated with TimeGuessr. Images belong to their Wikimedia Commons authors; every quiz answer links to the file page with its licence.
