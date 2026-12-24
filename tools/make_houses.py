#!/usr/bin/env python3
"""Update data/houses.json (the everyday-buildings half of Architecture): regions, kinds,
Commons picture categories, and the apartment / street types added on top of the house types.

    python3 tools/make_houses.py && python3 tools/check_pics.py && python3 tools/build_data.py

Each type: id, n name, k kind (House / Apartments / Street), w Wikipedia article (optional),
f-t years it was mainly built, g region, cats Commons categories with more pictures,
feat what to look for, ex why it dates, vs what not to confuse it with.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "data", "houses.json")

REGIONS = ["North America", "Latin America", "UK & Ireland", "Western & Northern Europe", "Southern Europe", "Eastern Bloc",
           "Middle East & Africa", "South Asia", "East Asia", "Southeast Asia", "Oceania"]
REGION_OF = {"queenslander": "Oceania", "federation": "Oceania", "calbungalow": "Oceania", "shikumen": "East Asia", "danchi": "East Asia"}
KIND_OF = {"towerblock": "Apartments", "gruenderzeit": "Apartments", "siedlung": "Apartments", "amsterdamschool": "Apartments",
           "million": "Apartments", "khrushchyovka": "Apartments", "plattenbau": "Apartments", "shikumen": "Street", "danchi": "Apartments",
           "ukterrace": "Street", "poundbury": "Street"}
CATS = json.load(open(os.path.join(ROOT, "tools", "house_cats.json"), encoding="utf-8"))  # id -> verified categories

NEW = [
    # North America
    dict(id="nyctenement", n="Brick tenement walk-up", k="Apartments", f=1880, t=1930, g="North America",
         feat="Five- or six-storey brick blocks with zig-zag fire escapes on the front, decorative cornices, shops at street level; New York, Boston, Chicago",
         ex="Built for immigrant workers before elevators were common; fire escapes were required from 1867, air shafts from 1879, and the 1901 Tenement House Act demanded courtyards, light and toilets. The type stopped by the 1930s.",
         vs="Pre-war apartment houses are taller with lifts and doormen; 1960s blocks are plain with no cornice"),
    dict(id="gardenapt", n="Garden apartments", k="Apartments", w="Garden apartment", f=1935, t=1965, g="North America",
         feat="Two- or three-storey brick blocks set around lawns and courtyards, no shops, separate entrances, parking behind",
         ex="The FHA-financed rental housing of the late 1930s to early 1960s in US suburbs.",
         vs="1970s apartment complexes have wooden siding, balconies and big parking lots in front"),
    dict(id="usprojects", n="Public housing towers ('the projects')", k="Apartments", w="Public housing in the United States", f=1940, t=1975, g="North America",
         feat="Identical red-brick slab or cross-shaped towers in a 'tower in the park' layout, small windows, no ornament",
         ex="US federal public housing boomed after 1937 and especially 1949–1970; many were demolished from the 1990s (Pruitt-Igoe 1972, Cabrini-Green 2011).",
         vs="Private 1960s high-rises have balconies and glass lobbies; post-1990 HOPE VI public housing looks like rowhouses"),
    # Latin America
    dict(id="casachorizo", n="Casa chorizo", k="House", w="Casa chorizo", f=1880, t=1940, g="Latin America",
         feat="Long narrow one-storey house with an Italianate street front, tall shuttered windows and a side patio running back; Buenos Aires, Rosario, Montevideo",
         ex="The Italian-immigrant house of the Argentine boom; built until apartment blocks took over in the 1930s–40s.",
         vs="Colonial houses are older with thick walls and barred windows; 1950s houses are plain brick with flat roofs"),
    dict(id="multifamiliar", n="Modernist housing blocks (Mexico, Brazil, Venezuela)", k="Apartments", f=1947, t=1975, g="Latin America",
         feat="Long slab blocks on pilotis with brise-soleil sun screens, coloured panels and open ground floors; Mexico City multifamiliares, Brasília superquadras, Caracas superbloques",
         ex="Latin America's big modernist housing push followed Le Corbusier from the late 1940s to the 1970s.",
         vs="Favelas are self-built and unplanned; 1990s+ blocks are towers in gated condominiums"),
    dict(id="favela", n="Favela / self-built hillside housing", k="Street", w="Favela", f=1960, t=2026, g="Latin America",
         feat="Dense two-to-five-storey houses of bare red brick and concrete frames, rebar sticking out of the roofs for the next floor, water tanks, tangled wires",
         ex="Favelas existed earlier as wooden shacks; the brick-and-concrete look spread from the 1960s–70s and keeps growing today.",
         vs="Old wooden shacks mean before the 1960s; painted, finished facades come from upgrading programmes of the 2000s"),
    # UK & Ireland
    dict(id="mansionblock", n="Mansion block", k="Apartments", w="Mansion block", f=1880, t=1914, g="UK & Ireland",
         feat="Red brick and white stone bands, four to seven storeys, bay windows, gables and turrets, grand entrances; London's richer districts",
         ex="Victorian and Edwardian luxury flats, the first time the British middle class lived in apartments.",
         vs="1930s blocks are plain brick with metal windows; council blocks have open walkways"),
    # Western & Northern Europe
    dict(id="haussmann", n="Haussmann apartment buildings", k="Street", w="Haussmann's renovation of Paris", f=1853, t=1914, g="Western & Northern Europe",
         feat="Cream limestone facades of identical height along boulevards, wrought-iron balconies on the 2nd and 5th floors, grey zinc mansard roofs",
         ex="Haussmann's rebuilding of Paris (1853–1870) and its copies in French cities until WW1.",
         vs="Art Nouveau buildings have curvy ornament; 1930s Paris blocks are brick with bow windows"),
    dict(id="vinex", n="Dutch Vinex neighbourhood", k="Street", w="Vinex-location", f=1995, t=2015, g="Western & Northern Europe",
         feat="Rows of brick houses with large windows and flat or angled roofs, canals and new trees, everything the same age; edges of Dutch cities",
         ex="A government plan (1995–2015) for new suburbs around every Dutch city.",
         vs="1970s–80s 'cauliflower' neighbourhoods are curvy with dark brick and steep roofs"),
    # Southern Europe
    dict(id="polykatoikia", n="Polykatoikia (Greek apartment block)", k="Apartments", w="Polykatoikia", f=1955, t=1990, g="Southern Europe",
         feat="White concrete frames of five to seven storeys with long continuous balconies, awnings and flat roofs with solar water heaters",
         ex="Built through 'antiparochi' land swaps, they replaced almost all old houses in Athens and Thessaloniki from the 1950s to the 1980s.",
         vs="Pre-war Athens houses are neoclassical; 2000s blocks have glass balustrades and colours"),
    dict(id="inacasa", n="INA-Casa postwar housing (Italy)", k="Apartments", f=1949, t=1963, g="Southern Europe",
         feat="Three-to-eight-storey blocks with pitched tiled roofs, plaster in warm colours, loggias and brick details; neighbourhoods on the edge of Italian cities",
         ex="A state programme that built 350,000 homes between 1949 and 1963.",
         vs="Fascist-era blocks are more monumental; 1970s Italian housing is big concrete slabs"),
    dict(id="costa", n="Costa resort high-rises (Spain)", k="Apartments", w="Benidorm", f=1965, t=2026, g="Southern Europe",
         feat="White and pastel apartment towers with big balconies lined up along a beach; Benidorm, Costa del Sol, Canary Islands",
         ex="Package tourism from the 1960s turned fishing villages into high-rise resorts.",
         vs="Old town houses behind them are two or three storeys with tiled roofs"),
    # Eastern Bloc
    dict(id="stalinka", n="Stalinka (Stalinist apartment building)", k="Apartments", w="Stalinka", f=1935, t=1955, g="Eastern Bloc",
         feat="Massive blocks with neoclassical details: cornices, columns, arches, high ceilings, ochre or yellow plaster; lining main avenues",
         ex="Stalin-era housing for the elite, ended by Khrushchev's 1955 decree against 'architectural excess'.",
         vs="Khrushchyovkas (1956+) are plain five-storey boxes; Tsarist buildings are older with Art Nouveau or eclectic ornament"),
    dict(id="sovietpanel", n="Late Soviet panel towers (Brezhnevka)", k="Apartments", w="Brezhnevka", f=1965, t=1991, g="Eastern Bloc",
         feat="Nine-to-sixteen-storey panel blocks with lifts, loggias and tiled or painted panel joints, set in large microdistricts",
         ex="The Brezhnev-era successor to the five-storey Khrushchyovka, built until the end of the USSR.",
         vs="Khrushchyovkas have five floors and no lift; 2000s Russian towers are monolithic concrete with colourful facades"),
    # Middle East & Africa
    dict(id="telaviv", n="Tel Aviv Bauhaus (White City)", k="Apartments", w="White City (Tel Aviv)", f=1931, t=1948, g="Middle East & Africa",
         feat="White plastered three-storey blocks on pilotis with long curved balconies and strip windows, among trees",
         ex="About 4,000 International Style buildings went up in Tel Aviv in the 1930s and 1940s.",
         vs="Later Israeli 'shikun' blocks are long and plain; 2000s towers are glass"),
    dict(id="gecekondu", n="Gecekondu (Turkish self-built houses)", k="Street", w="Gecekondu", f=1950, t=2000, g="Middle East & Africa",
         feat="One- or two-storey self-built houses of concrete and brick on hillsides, gardens and walls, often unfinished upper floors",
         ex="Migrants to Ankara and Istanbul built them overnight from the 1950s; most were replaced by apartment towers after 2000.",
         vs="Favelas are denser and taller; newer Turkish TOKİ estates are identical high towers"),
    dict(id="dubaimarina", n="Gulf glass-tower district", k="Street", w="Dubai Marina", f=2003, t=2026, g="Middle East & Africa",
         feat="Clusters of brand-new glass and concrete residential towers around a marina or along a beach, palm trees, wide roads",
         ex="Dubai's freehold law of 2002 started the boom; most of these towers were finished 2005–2015.",
         vs="1980s Gulf buildings are low, white and boxy with small windows"),
    # South Asia
    dict(id="chawl", n="Chawl", k="Apartments", w="Chawl", f=1890, t=1950, g="South Asia",
         feat="Three-to-five-storey blocks with long shared open corridors on every floor, one-room homes off them, laundry over the railings; Mumbai",
         ex="Mill-worker housing of colonial Bombay; few were built after independence.",
         vs="Post-1990 Mumbai housing is high-rise towers; Art Deco Marine Drive blocks are curved and ornamented"),
    dict(id="mumbaideco", n="Bombay Art Deco apartment blocks", k="Apartments", w="Art Deco in Mumbai", f=1930, t=1950, g="South Asia",
         feat="Rounded corners, horizontal bands, sunburst motifs and 'eyebrow' sun shades; Marine Drive and Oval Maidan",
         ex="Mumbai has the world's second-largest group of Art Deco buildings, nearly all from 1930–1950.",
         vs="Chawls are plain with open corridors; post-1990 towers are glass and very tall"),
    # East Asia
    dict(id="tonglau", n="Tong lau (Hong Kong tenement)", k="Street", w="Tong lau", f=1880, t=1960, g="East Asia",
         feat="Three-to-six-storey tenements with shops below, deep verandas or balconies over the pavement, shuttered windows",
         ex="Hong Kong's standard building until high-rise public and private estates replaced them in the 1950s–60s.",
         vs="Singapore shophouses are lower with a covered 'five-foot way'; post-1960 buildings are tall towers"),
    dict(id="hkestate", n="Hong Kong public housing estate", k="Apartments", w="Public housing in Hong Kong", f=1954, t=2026, g="East Asia",
         feat="Huge numbered towers around courtyards, cruciform or slab plans, pastel paint, laundry poles out of every window",
         ex="Started after the 1953 Shek Kip Mei fire; standard tower types follow each other (H-shaped 1950s, Harmony 1990s).",
         vs="Private estates are taller glass towers with podiums; tong lau are low and old"),
    dict(id="hanok", n="Urban hanok", k="Street", w="Hanok", f=1920, t=1960, g="East Asia",
         feat="One-storey wooden houses with curved grey tiled roofs packed into alleys, U-shaped around a courtyard; Bukchon in Seoul",
         ex="Developers built dense city hanok for the growing middle class in the 1920s–30s; apartment blocks took over after the 1960s.",
         vs="Traditional rural hanok are larger and freestanding; Japanese machiya have flat street fronts with lattices"),
    dict(id="koreanapt", n="Korean apartment complex ('APT')", k="Apartments", f=1970, t=2026, g="East Asia",
         feat="Rows of identical 15–30-storey slab towers with a big number painted on the side and the builder's brand at the top",
         ex="Apartment complexes became the main Korean home from the 1970s; brand names (Raemian, Xi, Hillstate) appear after 2000.",
         vs="Chinese estates are similar but rarely have the big building numbers; Japanese danchi are lower"),
    # Southeast Asia
    dict(id="shophouse", n="Shophouse (Singapore, Malaysia, Thailand)", k="Street", w="Shophouse", f=1840, t=1960, g="Southeast Asia",
         feat="Two-to-three-storey terraces with a shop below and home above, a covered arcade ('five-foot way'), shuttered windows, pastel paint and ornate plaster",
         ex="Built in styles from early (1840s) to Art Deco (1930s–60s); after 1960 they gave way to tower blocks.",
         vs="Modern concrete shophouses (Thailand, 1960s–90s) are plain grey boxes with roller shutters"),
    dict(id="hdb", n="Singapore HDB flats", k="Apartments", w="Public housing in Singapore", f=1960, t=2026, g="Southeast Asia",
         feat="Numbered concrete slab blocks painted in bright colours, void decks on the ground floor, laundry poles, covered walkways",
         ex="The Housing and Development Board (1960) houses about 80% of Singaporeans; newer blocks are taller with bold colours.",
         vs="Hong Kong estates are denser and older-looking; private condos have pools and glass"),
    dict(id="tubehouse", n="Vietnamese tube house", k="Street", w="Tube house", nolead=True, f=1990, t=2026, g="Southeast Asia",
         feat="Very narrow (3–5 m) and tall concrete houses, each a different height and colour, with balconies and decorative railings",
         ex="Most were built after the 1986 Đổi Mới reforms let families build; the streets look like this from the 1990s on.",
         vs="Old French colonial houses are yellow with green shutters; older tube houses in Hanoi's Old Quarter are low with tiled roofs"),
    # Oceania
    dict(id="ausapts", n="Australian apartment blocks (walk-ups to towers)", k="Apartments", f=1930, t=2026, g="Oceania",
         feat="Red or cream brick walk-up flats of three storeys (1930s Art Deco, 1960s 'six-packs'), later concrete and glass towers with balconies",
         ex="Australians lived in houses until flats spread in Sydney and Melbourne: Art Deco blocks in the 1930s, cheap walk-ups in the 1960s–70s, towers after 2000.",
         vs="Queenslanders, Federation houses and bungalows are single houses; the newest towers have glass balustrades"),
    # extra regions / periods
    dict(id="rigaapts", n="Art Nouveau apartment buildings (Riga, Baltic, Central Europe)", k="Apartments", w="Art Nouveau architecture in Riga", f=1899, t=1914, g="Eastern Bloc",
         feat="Five-to-six-storey city blocks with masks, faces, sculpted women, flowing ornament and vertical bands; Riga's Alberta iela is the showcase",
         ex="A third of central Riga was built in this style in 1899–1914; Budapest, Prague and Lviv have the same boom before WW1.",
         vs="Stalinkas (1935–55) have classical columns and cornices; Gründerzeit blocks are calmer and historicist"),
    dict(id="portenos", n="Buenos Aires apartment blocks", k="Apartments", f=1930, t=1980, g="Latin America",
         feat="Eight-to-fifteen-storey blocks built wall to wall along the street, rationalist or plain modern facades, balconies with railings, French-style older buildings next to them",
         ex="Buenos Aires turned from casas chorizo into a city of apartment blocks between the 1930s and 1970s.",
         vs="Casas chorizo are one storey; newer towers (1990s+) stand alone with glass and amenities"),
    dict(id="southnouveau", n="Liberty / Arte Nova / Modernisme buildings (Italy, Portugal, Spain)", k="Apartments", f=1900, t=1925, g="Southern Europe",
         feat="City buildings with tiles, wrought-iron balconies, flower and plant ornament, curved windows; Lisbon's Avenidas Novas, Milan, Turin, Barcelona",
         ex="Southern Europe's version of Art Nouveau, fashionable between 1900 and the early 1920s.",
         vs="Polykatoikia and INA-Casa blocks (1950s+) are plain concrete; 19th-century buildings are symmetrical and classical"),
    dict(id="eixample", n="Barcelona Eixample blocks", k="Street", w="Eixample", f=1860, t=1930, g="Southern Europe",
         feat="Square city blocks with chamfered corners, five-to-seven-storey stone apartment buildings with iron balconies along wide streets",
         ex="Cerdà's grid (1860) filled up until the 1930s; Modernisme facades from 1890–1915 sit between plainer ones.",
         vs="Later Barcelona blocks (1960s+) are plain brick or concrete with roller blinds"),
    dict(id="chandigarh", n="Indian modernist housing (Chandigarh, government colonies)", k="Apartments", w="Chandigarh", f=1951, t=1985, g="South Asia",
         feat="Exposed brick and raw concrete, deep sun-shading, flat roofs and jali screens; low blocks in green sectors",
         ex="Le Corbusier's Chandigarh (1951+) set the style for Indian government housing and colonies for three decades.",
         vs="Chawls are older with open corridors; post-1990 towers are tall and glassy"),
    dict(id="matchbox", n="Township 'matchbox' houses (South Africa)", k="Street", w="Soweto", f=1948, t=1990, g="Middle East & Africa",
         feat="Rows of tiny identical four-room brick houses with corrugated iron or asbestos roofs, dirt roads, later extended and walled",
         ex="Built by the apartheid government in townships like Soweto from the late 1940s to the 1980s; after 1994 came RDP houses and shacks.",
         vs="RDP houses (1994+) are even smaller, freestanding and unplastered; shacks are corrugated iron"),
    dict(id="westafrica", n="West African walled compound house", k="House", f=1970, t=2026, g="Middle East & Africa",
         feat="Concrete-block houses behind high painted walls and metal gates, flat or hipped iron roofs, water tanks, generators; Lagos, Accra",
         ex="Oil and remittance money from the 1970s on filled West African suburbs with these houses; walls got higher from the 1990s.",
         vs="Colonial-era houses have verandas and wooden shutters; new estates are rows of identical duplexes"),
    dict(id="indiatower", n="Indian high-rise apartment towers", k="Apartments", f=1990, t=2026, g="South Asia",
         feat="20–60-storey residential towers with small balconies and air-conditioners on the facade, often in gated groups with a builder's name; Mumbai, Gurgaon, Bangalore",
         ex="Liberalisation after 1991 started a high-rise housing boom; most towers date from after 2000.",
         vs="Older Indian housing is 3–5 storeys (chawls, Art Deco blocks, government flats)"),
    dict(id="chinaestate", n="Chinese residential tower estate (xiaoqu)", k="Apartments", f=1995, t=2026, g="East Asia",
         feat="Dozens of identical 18–33-storey towers in a gated compound, beige or white tiles, window bars on the lower floors, air-conditioner cages",
         ex="Housing was privatised in 1998; since then most Chinese families moved into these estates.",
         vs="Work-unit blocks of the 1950s–80s are six storeys of grey or red brick; Korean complexes have big numbers on the side"),
    dict(id="japanmansion", n="Japanese 'mansion' apartment block", k="Apartments", f=1970, t=2026, g="East Asia",
         feat="Concrete apartment blocks with tiled facades and open-air corridors and balconies, futon and laundry hanging out, tangled overhead wires in the street",
         ex="Privately built condos ('mansions') spread from the late 1960s; post-2000 ones are taller towers.",
         vs="Danchi are older state estates of identical slabs; wooden houses in the same street are often older"),
]


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    d["title"] = "Everyday buildings"
    d["about"] = ("Ordinary homes, apartment blocks and streets are in the background of most TimeGuessr photos. Every region built a few typical types per era: "
                  "learn their shape, materials and windows, and you can date and place a street even without cars. Years are when the type was mainly built; "
                  "buildings stand for a century, so they set a floor, not a ceiling.")
    d["regions"] = REGIONS
    have = {x["id"] for x in d["items"]}
    items = d["items"] + [x for x in NEW if x["id"] not in have]
    for x in items:
        x["g"] = REGION_OF.get(x["id"], x["g"])
        x["k"] = x.get("k") or KIND_OF.get(x["id"], "House")
        if x["id"] in CATS:
            x["cats"] = CATS[x["id"]]
        assert x["g"] in REGIONS, x
    items.sort(key=lambda x: (REGIONS.index(x["g"]), x["f"]))
    keys = ["id", "n", "k", "w", "f", "t", "g", "nolead", "cats", "feat", "ex", "vs"]
    d["items"] = [{k: x[k] for k in keys if k in x} for x in items]
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{len(items)} building types")


if __name__ == "__main__":
    main()
