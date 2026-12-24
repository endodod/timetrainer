# Handoff: 50 checked pictures per mode (delete this file before pushing to main)

Finished (offline checks and smoke test pass; origin/main up to b951288 is merged in):
- `data/checked.json` holds the checked pictures per mode. It is still empty: **no picture has been looked at yet**.
- `js/app.js`: modes with items prefer their checked pictures and pick those items 4 times as often. Full round,
  Era mix (one-picture rounds only) and Outfits use a checked picture in about 70% of rounds. Pictures in
  `data/blocked.json` are skipped. Tried with made-up entries in every mode, not with real ones.
- `tools/collect_pics.js`: `collect <mode> [n]` makes numbered contact sheets, `accept <mode> 1,4,7-12` keeps
  pictures and rebuilds the bundle. `tools/check_data.py` checks the file.

Not finished:
- `collect` has never run with network access, so try it small first (e.g. `collect cars 4`).
- Collect, look at and accept about 50 for: cars, outfits, plates, landmarks, architecture + houses (together the
  Architecture mode), people, events, tech, hair, traffic, round, era. The user asked for multiple agents for this.
  `accept` rewrites one shared file, so run it from one place, not from several agents at once.
- `collect` takes at most 2 pictures per item and question key; modes with few items may need PER_ITEM raised.
- Flags use fixed files from countries.json and flags.json, which `collect` doesn't cover: check them separately.
- Languages and Domain endings show generated text signs, no photos.
- Add bad pictures to `data/blocked.json`. Then merge main, rebuild the bundle, test, and push to main.
