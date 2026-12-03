#!/usr/bin/env python3
"""Source of data/military.json (Uniforms & helmets). Edit here, then run:

    python3 tools/make_military.py && python3 tools/check_pics.py && python3 tools/build_data.py

Each item: n name, w Wikipedia article (lead picture; optional), k kind, f-t years in standard issue,
army, tell, places [[country, lat, lon], ...] for the map question (nearest counts), r full-score radius
in km, cats Commons categories with more pictures of exactly this item.
"""
import json, os

C = {"Germany": (51.2, 10.4), "United Kingdom": (53.5, -2.0), "France": (46.6, 2.4), "Belgium": (50.6, 4.5), "Italy": (42.8, 12.6),
     "United States": (39.5, -98.5), "Moscow": (55.75, 37.62), "Kyiv": (50.45, 30.52), "Minsk": (53.9, 27.56), "Novosibirsk": (55.03, 82.92),
     "Warsaw": (52.23, 21.01), "Prague": (50.08, 14.43), "Budapest": (47.5, 19.04), "East Berlin": (52.52, 13.40), "Australia": (-25.3, 134.0),
     "New Zealand": (-41.0, 174.0), "Canada": (45.4, -75.7), "Israel": (31.4, 35.0), "South Vietnam": (10.8, 106.7), "Denmark": (56.0, 10.0),
     "Sweden": (62.0, 15.0), "Poland": (52.0, 19.4), "Algeria": (36.7, 3.1), "Toronto": (43.65, -79.38), "Calgary": (51.05, -114.07)}
SOVIET = ["Moscow", "Kyiv", "Minsk", "Novosibirsk"]
WARSAW = SOVIET + ["Warsaw", "Prague", "Budapest", "East Berlin"]
I = []


def m(n, w, k, f, t, army, places, r, tell, cats=None):
    I.append({"n": n, "w": w, "k": k, "f": f, "t": t, "army": army, "tell": tell, "places": [[p, *C[p]] for p in places], "r": r,
              **({"cats": cats} if cats else {})})


H, G, X = "Helmet", "Headgear", "Camouflage"
US = ["United States"]
m("Pickelhaube", "Pickelhaube", H, 1900, 1918, "Germany", ["Germany"], 400, "Spiked leather helmet; replaced in the trenches by the Stahlhelm from 1916", ["Pickelhaube"])
m("Brodie helmet", "Brodie helmet", H, 1915, 1945, "UK, Commonwealth, US (M1917)", ["United Kingdom", "Canada", "Australia", "United States"], 500,
  "Shallow 'soup bowl' with a wide brim: WW1 Tommies, still used in WW2", ["Brodie helmets"])
m("Adrian helmet", "Adrian helmet", H, 1915, 1945, "France, Belgium, Italy and others", ["France", "Belgium", "Italy"], 450,
  "Crest ridge on top, peaks front and back, badge on the front", ["Adrian helmets"])
m("Stahlhelm", "Stahlhelm", H, 1916, 1945, "Germany", ["Germany"], 400, "'Coal scuttle' with a flared neck guard: WW1 (from 1916) and WW2", ["Stahlhelm"])
m("Italian M33 helmet", "M33 helmet", H, 1933, 1990, "Italy", ["Italy"], 450, "Rounded Italian helmet with a short neck flare and three rivets on the side", ["Elmetto M33"])
m("SSh-40", "SSh-40", H, 1940, 1990, "Soviet Union, Warsaw Pact", WARSAW, 600, "Round Soviet steel helmet with a small rim, used for 50 years", ["SSh-40"])
m("M1 helmet", "M1 helmet", H, 1941, 1985, "United States, NATO allies", US, 1500, "Round steel pot, often with net or cloth cover: WW2, Korea, Vietnam", ["M1 helmets"])
m("Mk III helmet", "Mk III helmet", H, 1944, 1985, "United Kingdom, Commonwealth", ["United Kingdom", "Canada", "Australia"], 500,
  "'Turtle' helmet that covers the sides of the head, from D-Day 1944", ["Mk III Helmet"])
m("SSh-68", "SSh-68", H, 1968, 2010, "Soviet Union, Russia", SOVIET, 800, "Soviet helmet with a steeper, flared rim; Afghanistan 1979–89 and Chechnya", ["SSh-68"])
m("OR-201 (Israel)", "OR-201", H, 1976, 2010, "Israel", ["Israel"], 150, "Rounded Israeli helmet, usually with a 'mitznefet' cloth cover like a chef's hat", ["OR-201"])
m("PASGT helmet", "Personnel Armor System for Ground Troops", H, 1983, 2005, "United States", US, 1500,
  "Kevlar 'Fritz' with a lip over the ears and neck: Grenada to early Iraq", ["Personnel Armor System for Ground Troops (US military)"])
m("Advanced Combat Helmet", "Advanced Combat Helmet", H, 2003, None, "United States", US, 1500,
  "Smaller cut, no brim, night-vision mount on the front", ["Advanced Combat Helmet"])
m("Slouch hat", "Slouch hat", G, 1900, None, "Australia, New Zealand", ["Australia", "New Zealand"], 1500,
  "Wide-brim felt hat with one side pinned up: Australian troops since the Boer War", ["Slouch hat"])
m("Budenovka", "Budenovka", G, 1919, 1940, "Red Army", SOVIET, 800, "Pointed cloth helmet with a big red star: Russian Civil War and 1920s–30s",
  ["People wearing budenovka hat", "Budenovkas"])
m("Ushanka", "Ushanka", G, 1940, None, "Soviet Union, Russia", SOVIET, 800, "Fur hat with ear flaps, often with a red-star badge: Soviet army from 1940", ["Ushankas"])
m("Boonie hat", "Boonie hat", G, 1967, None, "United States and many others", US, 1500, "Soft wide-brim jungle hat, first in Vietnam", ["Boonie hats"])
m("Splittertarnmuster", "Splittertarnmuster", X, 1931, 1945, "Germany", ["Germany"], 400,
  "Sharp-edged 'splinter' shapes with rain streaks: Wehrmacht smocks and tent sheets", ["Splittertarn"])
m("Lizard camouflage", "Lizard (camouflage)", X, 1951, 1962, "France", ["France", "Algeria"], 450,
  "Horizontal brush strokes in green and brown: French paratroopers in Indochina and Algeria", ["Lizard camouflage"])
m("Tigerstripe", "Tigerstripe", X, 1962, 1975, "South Vietnam, US special forces", ["South Vietnam"], 400,
  "Horizontal black brush strokes on green and brown", ["Tigerstripe camouflage"])
m("ERDL pattern", "ERDL pattern", X, 1967, 1981, "United States", US, 1500, "Green and brown leaf shapes with black branches: late Vietnam", ["ERDL pattern"])
m("DPM", "Disruptive Pattern Material", X, 1966, 2011, "United Kingdom and Commonwealth", ["United Kingdom"], 400,
  "British brush-stroke woodland camo, replaced by MTP around 2010", ["Disruptive Pattern Material"])
m("Six-colour 'chocolate chip' desert", "Desert Battle Dress Uniform", X, 1982, 1995, "United States", US, 1500,
  "Sand with brown blobs and black-and-white 'chips': Gulf War 1991", ["Desert Battle Dress Uniform"])
m("Three-colour desert (DCU)", "Desert Camouflage Uniform", X, 1992, 2008, "United States", US, 1500,
  "Plain sand, tan and brown: Somalia, Afghanistan 2001, Iraq 2003", ["Desert Camouflage Uniform"])
m("Flecktarn", "Flecktarn", X, 1990, None, "Germany, Denmark", ["Germany", "Denmark"], 400, "Dense small dots of green, brown and black", ["Flecktarn"])
m("M90 (Sweden)", "M90 (camouflage)", X, 1990, None, "Sweden", ["Sweden"], 500, "Angular green, black and light-green 'splinters' on a pale background", ["M90 camouflage"])
m("Wz. 93 Pantera (Poland)", "Wz. 93 Pantera", X, 1993, None, "Poland", ["Poland"], 350, "Polish woodland with brown, green and black blotches and thin twigs", ["Wz. 93 Pantera"])
m("CADPAT (Canada)", "CADPAT", X, 2002, None, "Canada", ["Canada", "Toronto", "Calgary"], 1000, "The first digital pixel camouflage, green and black", ["CADPAT"])
m("MARPAT", "MARPAT", X, 2002, None, "US Marines", US, 1500, "Pixelated digital woodland or desert with a small eagle-globe-anchor", ["MARPAT"])
m("MultiCam", "MultiCam", X, 2010, None, "US Army (as OCP from 2015), UK (MTP), Australia", ["United States", "United Kingdom", "Australia"], 1000,
  "Soft blended tan, green and brown: designed in 2002, but in photos it means 2010+ (US troops in Afghanistan from 2010, US Army standard as OCP from 2015)", ["MultiCam"])
m("UCP (US Army digital)", "Universal Camouflage Pattern", X, 2004, 2019, "United States", US, 1500,
  "Grey-green pixels: US Army in Iraq/Afghanistan 2005–2014", ["Universal Camouflage Pattern"])
m("EMR 'Digital Flora' (Russia)", None, X, 2008, None, "Russia", SOVIET, 800, "Russian pixel camouflage in green, brown and black", ["EMR camouflage"])

DATA = {
    "title": "Uniforms & helmets",
    "about": "Soldiers date a photo almost to the war and place it to the army: helmet shapes changed with each conflict and camouflage patterns changed every 10–20 years. Years are when the item was standard issue; reservists and other armies often kept them longer.",
    "kinds": [H, G, X],
    "items": I,
}

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "military.json")
    with open(out, "w", encoding="utf-8") as f:
        f.write('{\n "title": %s,\n "about": %s,\n "kinds": %s,\n "items": [\n' % tuple(json.dumps(DATA[k], ensure_ascii=False) for k in ("title", "about", "kinds")))
        f.write(",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in I))
        f.write("\n ]\n}\n")
    print(f"wrote {out}: {len(I)} items")
