#!/usr/bin/env python3
"""Source of data/hair.json (the Haircuts mode). Edit here, then run:

    python3 tools/make_hair.py && python3 tools/build_data.py

Each style: n name, w Wikipedia article, k kind, f-t the years it was in fashion (any year in the range
scores full; t None = still), also a second [from, to] fashion wave, tell, cats Commons categories.

Pictures: many Commons photos of retro styles are recent shots of vintage fans, so the quiz only uses
category photos whose own date (photo metadata or file name) falls within 3 years of the style's era.
leads: Wikipedia articles whose lead picture was checked to be a photo of the style from its era, with
roughly the year it was taken (the style's own article, or a famous wearer). Other lead pictures are not used.
Styles whose Commons photos turned out to be almost all modern (big '80s hair, curtains, ducktail,
slicked-back hair) are left out until period photos are found for them.
"""
import json, os

I = []


def h(n, w, k, f, t, tell, cats, lead=False, leadYear=None, also=None, more=()):
    x = {"n": n, "w": w, "k": k, "f": f, "t": t, "tell": tell, "cats": cats}
    leads = ([[w, leadYear]] if lead else []) + [list(m) for m in more]
    if leads:
        x["leads"] = leads
    if also:
        x["also"] = also
    I.append(x)


W, M, E, B = "Women", "Men", "Everyone", "Beards & moustaches"
# ---------------------------------------------------------------- women
h("Gibson Girl updo", "Gibson Girl", W, 1900, 1914,
  "Hair piled high and full all round the head into a soft bun, often under a huge hat: Edwardian", ["Gibson Girl"])
h("Marcel waves", "Marcelling", W, 1920, 1935,
  "Deep, regular waves set with a hot iron, close to the head; flapper and early talkie stars", ["Marceled hair"])
h("Flapper bob", "Bob cut", W, 1922, 1932,
  "Short chin-length bob, often with a straight fringe or slicked to the cheek: 1920s flappers", ["Bob haircut"], lead=True, leadYear=1927)
h("Eton crop", "Eton crop", W, 1925, 1930,
  "Very short, boyish, slicked flat with a side parting: the most daring late-1920s cut", ["Eton crop haircut"], lead=True, leadYear=1926)
h("Finger waves", "Finger wave", W, 1923, 1937,
  "Flat S-shaped waves pressed along the head, often with a short bob", ["Finger waves"], lead=True, leadYear=1928)
h("Victory rolls", "Victory rolls", W, 1940, 1950,
  "Big rolls of hair over the forehead and at the sides, the rest in curls: WW2 era", ["Victory rolls"], lead=True, leadYear=1943)
h("Pageboy", "Pageboy", W, 1940, 1960,
  "Straight, shoulder-length hair with the ends curled under in one smooth line", ["Pageboy haircut"])
h("Beehive", "Beehive (hairstyle)", W, 1960, 1968,
  "Tall, rounded, back-combed dome of hair piled on top of the head", ["Beehive hairstyle"], lead=True, leadYear=1964)
h("Bouffant", "Bouffant", W, 1958, 1968,
  "Teased, puffed-out volume all round with a smooth surface (Jackie Kennedy)", ["Bouffant"])
h("The flip", "Bouffant", W, 1960, 1967,
  "Shoulder-length hair with the ends flipped up and out, often with a headband", ["Flip hairdos"])
h("Pixie cut", "Pixie cut", W, 1953, 1968,
  "Very short cropped cut with short fringe (Audrey Hepburn, Twiggy); came back in the 2010s", ["Pixie cut"], also=[2012, 2016])
h("Farrah flick (feathered hair)", "Feathered hair", W, 1974, 1984,
  "Layered hair brushed back from the face in wings (Farrah Fawcett)", ["Feathered hair"], lead=True, leadYear=1977)
h("Butterfly cut", "Butterfly haircut", W, 2021, None,
  "Long hair with many face-framing layers and curtain bangs, blown out: TikTok era", [], lead=True, leadYear=2023)
# ---------------------------------------------------------------- men
h("Undercut", "Undercut (hairstyle)", M, 1915, 1945,
  "Sides and back shaved or very short, long slicked top: interwar and WW2 men, and again the 2010s 'Peaky Blinders' cut",
  ["Undercut"], also=[2010, 2019])
h("Conk", "Conk", M, 1925, 1965,
  "Chemically straightened, glossy hair set in waves or a pompadour: African-American men, jazz to doo-wop", ["Conk (hairstyle)"])
h("Flattop", "Flattop", M, 1950, 1965,
  "Crew cut with a perfectly flat, level top: 1950s American men, soldiers, athletes", ["Flattop"])
h("Pompadour", "Pompadour (hairstyle)", M, 1953, 1962,
  "Hair swept up high off the forehead and back, greased: Elvis and rock 'n' roll", ["Pompadour"],
  more=[("Elvis Presley", 1957)])
h("Beatles mop-top", "Mop-top", M, 1963, 1967,
  "Collar-length, straight fringe over the eyebrows, covering the ears", ["Moptop"], lead=True, leadYear=1964)
h("Jheri curl", "Jheri curl", M, 1979, 1990,
  "Loose, glossy, wet-look curls (Michael Jackson's Thriller, early rappers)", ["Jheri curl"], lead=True, leadYear=1987)
h("Hi-top fade", "Hi-top fade", M, 1986, 1993,
  "Tall flat-topped block of hair on top with faded sides: late-80s hip hop", ["Hi-top fade"])
h("Mullet", "Mullet (haircut)", M, 1980, 1993,
  "Short at the front and sides, long at the back", ["Mullets"])
h("Frosted tips", "Frosted tips", M, 1997, 2005,
  "Short spiky hair with bleached tips (Lance Bass, Guy Fieri)", [], lead=True, leadYear=2001)
h("Man bun", "Bun (hairstyle)", M, 2012, 2018,
  "Long hair tied up in a bun on top or the back of the head, often with a beard", ["Men with buns"])
# ---------------------------------------------------------------- everyone
h("Afro", "Afro", E, 1966, 1979,
  "Big, rounded natural curls: Black Power, soul and disco era", ["Afro"],
  more=[("Angela Davis", 1974), ("The Jackson 5", 1972)])
h("Shag", "Shag (haircut)", E, 1970, 1980,
  "Choppy layers, fuller at the crown, thinner at the ends", ["Shag"], lead=True, leadYear=1972)
h("Punk mohawk", "Mohawk hairstyle", E, 1977, 1990,
  "Shaved sides with a strip of hair standing up in the middle, often dyed", ["Mohawk hairstyle"],
  more=[("Wendy O. Williams", 1979)])
h("Liberty spikes", "Liberty spikes", E, 1977, 1990,
  "Hair glued into separate tall spikes all over the head: punk", ["Liberty spikes"], lead=True, leadYear=1986)
# ---------------------------------------------------------------- beards & moustaches
h("Handlebar moustache", "Handlebar moustache", B, 1900, 1914,
  "Long waxed moustache curled up at the ends: before WW1, and again with 2010s hipsters", ["Handlebar moustaches"],
  lead=True, leadYear=1893, also=[2010, None])
h("Toothbrush moustache", "Toothbrush moustache", B, 1910, 1945,
  "Small square moustache under the nose only; vanished after Hitler", ["Toothbrush moustaches"], lead=True, leadYear=1915)
h("Pencil moustache", "Pencil moustache", B, 1930, 1955,
  "Very thin line of moustache along the lip: Hollywood stars (Clark Gable, Errol Flynn)", ["Pencil moustaches"],
  more=[("Clark Gable", 1945), ("Errol Flynn", 1936)])
h("Big sideburns", "Sideburns", B, 1968, 1978,
  "Long, wide sideburns down to the jaw, often with a moustache: late 60s and 70s", ["Sideburns"],
  more=[("Burt Reynolds", 1970)])
h("Goatee", "Goatee", B, 1993, 2005,
  "Chin beard (often with a moustache) on an otherwise shaved face: 90s and 2000s", ["Goatees"])

DATA = {
    "title": "Haircuts",
    "about": "Hair dates people in a photo: each style had a few peak years. Years are when the style was in fashion; people keep a cut for years after it peaks and older people keep the style of their youth, so date a photo by the newest style on the youngest people.",
    "kinds": [W, M, E, B],
    "items": I,
}

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "hair.json")
    with open(out, "w", encoding="utf-8") as f:
        f.write('{\n "title": %s,\n "about": %s,\n "kinds": %s,\n "items": [\n' % tuple(json.dumps(DATA[k], ensure_ascii=False) for k in ("title", "about", "kinds")))
        f.write(",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in I))
        f.write("\n ]\n}\n")
    print(f"wrote {out}: {len(I)} styles")
