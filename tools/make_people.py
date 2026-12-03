#!/usr/bin/env python3
"""Source of data/people.json (the People mode). Edit here, then run:

    python3 tools/make_people.py && python3 tools/check_pics.py && python3 tools/build_data.py

Each person: n name, w Wikipedia article (lead picture), k kind, f-t the years they were in power /
prominent (the year answer: any year in the range scores full), g region, place [country, lat, lon]
for the map question, r km radius scoring full, tell, cats Commons categories with more photos.
"""
import json, os

P = []
COUNTRY = {  # centre point and full-score radius (km) per country
    "United States": (39.5, -98.5, 1500), "United Kingdom": (53.5, -2.0, 400), "France": (46.6, 2.4, 450), "Germany": (51.2, 10.4, 400),
    "East Germany": (52.5, 12.8, 200), "Soviet Union / Russia": (55.75, 37.62, 1200), "Italy": (42.8, 12.6, 450), "Spain": (40.2, -3.7, 450),
    "China": (35.0, 104.0, 1300), "Taiwan": (23.7, 121.0, 150), "Japan": (36.2, 138.3, 600), "India": (22.0, 79.0, 1200),
    "Turkey": (39.0, 35.0, 600), "Yugoslavia": (44.8, 20.5, 400), "Cuba": (21.5, -79.5, 400), "Egypt": (26.8, 30.8, 600),
    "South Africa": (-29.0, 24.0, 800), "Vietnam": (16.0, 107.5, 600), "North Korea": (40.3, 127.5, 200), "Argentina": (-34.6, -64.0, 1000),
    "Chile": (-33.5, -70.7, 600), "Brazil": (-14.2, -51.9, 1500), "Romania": (45.9, 24.9, 350), "Ethiopia": (9.1, 40.5, 600),
    "Iraq": (33.2, 43.7, 400), "Iran": (32.4, 53.7, 700), "Libya": (27.0, 17.0, 700), "Vatican": (41.9, 12.45, 400),
    "Israel": (31.4, 35.0, 150), "Poland": (52.0, 19.4, 350), "Czech Republic": (49.8, 15.5, 250), "Ukraine": (49.0, 31.3, 600),
}
REGION = {"United States": "North America", "Cuba": "Latin America", "Argentina": "Latin America", "Chile": "Latin America", "Brazil": "Latin America",
          "China": "Asia", "Taiwan": "Asia", "Japan": "Asia", "India": "Asia", "Vietnam": "Asia", "North Korea": "Asia",
          "Turkey": "Middle East & Africa", "Egypt": "Middle East & Africa", "South Africa": "Middle East & Africa", "Ethiopia": "Middle East & Africa",
          "Iraq": "Middle East & Africa", "Iran": "Middle East & Africa", "Libya": "Middle East & Africa", "Israel": "Middle East & Africa"}


# Commons files people under other names (category redirects), checked with tools/check_pics.py.
CAT_NAME = {"Franklin D. Roosevelt": "Franklin Delano Roosevelt", "Dwight D. Eisenhower": "Dwight Eisenhower",
            "Martin Luther King Jr.": "Martin Luther King, Jr.", "George V": "George V of the United Kingdom",
            "George VI": "George VI of the United Kingdom", "Elizabeth II": "Elizabeth II of the United Kingdom",
            "Charles III": "Charles III of the United Kingdom", "Wilhelm II, German Emperor": "Wilhelm II of Germany",
            "Juan Carlos I": "Juan Carlos I of Spain", "Hirohito": "Emperor Shōwa", "Mahatma Gandhi": "Mohandas K. Gandhi",
            "Kim Il Sung": "Kim Il-sung", "Kim Jong Un": "Kim Jong-un", "Haile Selassie": "Haile Selassie I of Ethiopia",
            "Muammar Gaddafi": "Muammar al-Gaddafi", "Juan Perón": "Juan Domingo Perón", "Pope John Paul II": "Ioannes Paulus II",
            "Pope Francis": "Franciscus"}


def p(n, w, k, f, t, country, tell, cats=None, also=None, more=None):
    """also: a second [from, to] time in power (to None = still); more: other countries that also count on the map."""
    lat, lon, r = COUNTRY[country]
    x = {"n": n, "w": w, "k": k, "f": f, "t": t, "g": REGION.get(country, "Europe"), "place": [country, lat, lon], "r": r,
         "tell": tell, "cats": cats if cats is not None else [CAT_NAME.get(w, w)]}
    if also:
        x["also"] = also
    if more:
        x["places"] = [[c, *COUNTRY[c][:2]] for c in [country] + more]
    P.append(x)


L, R, V, I = "Leader", "Royal", "Revolutionary", "Icon"
US, UK, FR, DE, SU = "United States", "United Kingdom", "France", "Germany", "Soviet Union / Russia"
# ---------------------------------------------------------------- United States
p("Theodore Roosevelt", "Theodore Roosevelt", L, 1901, 1909, US, "Round glasses, big moustache and teeth; 'Teddy'")
p("Woodrow Wilson", "Woodrow Wilson", L, 1913, 1921, US, "Long thin face, pince-nez glasses; WW1 president")
p("Franklin D. Roosevelt", "Franklin D. Roosevelt", L, 1933, 1945, US, "Cigarette holder, pince-nez, open car or wheelchair hidden; New Deal and WW2")
p("Harry S. Truman", "Harry S. Truman", L, 1945, 1953, US, "Round glasses, double-breasted suit, bow tie")
p("Dwight D. Eisenhower", "Dwight D. Eisenhower", L, 1953, 1961, US, "Bald general with a wide grin; 'I like Ike' badges (also WW2 commander 1942–45)")
p("John F. Kennedy", "John F. Kennedy", L, 1961, 1963, US, "Young, thick brown hair, slim suit; with Jackie Kennedy in pillbox hats")
p("Lyndon B. Johnson", "Lyndon B. Johnson", L, 1963, 1969, US, "Tall Texan with big ears and a long face")
p("Richard Nixon", "Richard Nixon", L, 1969, 1974, US, "Jowly face, receding dark hair, V-for-victory arms")
p("Jimmy Carter", "Jimmy Carter", L, 1977, 1981, US, "Big toothy smile, sandy hair")
p("Ronald Reagan", "Ronald Reagan", L, 1981, 1989, US, "Dark pomaded hair, ruddy cheeks, ex-actor smile (also actor from the 1930s)")
p("George H. W. Bush", "George H. W. Bush", L, 1989, 1993, US, "Tall, thin, grey hair, Gulf War president")
p("Bill Clinton", "Bill Clinton", L, 1993, 2001, US, "Grey-white hair, big nose, saxophone")
p("George W. Bush", "George W. Bush", L, 2001, 2009, US, "Short grey hair, squint, 9/11 and Iraq War")
p("Barack Obama", "Barack Obama", L, 2009, 2017, US, "Short hair going grey, big ears, 'Hope' posters")
p("Donald Trump", "Donald Trump", L, 2017, 2021, US, "Blond swept hair, red tie, red MAGA caps; president 2017–2021 and again from 2025", also=[2025, None])
p("Joe Biden", "Joe Biden", L, 2021, 2025, US, "White hair, aviator sunglasses (vice-president 2009–2017)")
p("Martin Luther King Jr.", "Martin Luther King Jr.", V, 1955, 1968, US, "Civil-rights leader with a thin moustache, at marches and pulpits")
p("Elvis Presley", "Elvis Presley", I, 1954, 1977, US, "Black quiff and sideburns; later white jumpsuits")
p("Marilyn Monroe", "Marilyn Monroe", I, 1946, 1962, US, "Platinum curls, beauty mark, red lips")
p("Muhammad Ali", "Muhammad Ali", I, 1960, 1981, US, "Boxer, champion 1964–1979, Olympic gold 1960")
# ---------------------------------------------------------------- United Kingdom
p("George V", "George V", R, 1910, 1936, UK, "Full beard, naval uniform")
p("George VI", "George VI", R, 1936, 1952, UK, "Thin face, WW2 uniforms, with Queen Elizabeth (the Queen Mother)")
p("Elizabeth II", "Elizabeth II", R, 1952, 2022, UK, "Young queen with tiara in the 1950s; later colourful hats and coats")
p("Charles III", "Charles III", R, 2022, 2026, UK, "King since 2022 (prince with big ears for decades before)")
p("Winston Churchill", "Winston Churchill", L, 1940, 1955, UK, "Bald, bulldog face, cigar, V sign, bow tie")
p("Clement Attlee", "Clement Attlee", L, 1945, 1951, UK, "Bald with a small moustache, pipe")
p("Harold Macmillan", "Harold Macmillan", L, 1957, 1963, UK, "Droopy moustache, tired eyes, 'Supermac'")
p("Margaret Thatcher", "Margaret Thatcher", L, 1979, 1990, UK, "Helmet of blonde hair, pearls and handbag")
p("Tony Blair", "Tony Blair", L, 1997, 2007, UK, "Wide grin, receding hair, New Labour")
p("The Beatles", "The Beatles", I, 1962, 1970, UK, "Mop-top haircuts and collarless suits early, beards and hippie clothes late")
p("Charlie Chaplin", "Charlie Chaplin", I, 1914, 1952, US, "Toothbrush moustache, bowler hat, cane (the Tramp); born in London, but his films and most photos of him are from Hollywood", more=[UK])
# ---------------------------------------------------------------- France, Germany, Italy, Spain
p("Charles de Gaulle", "Charles de Gaulle", L, 1958, 1969, FR, "Very tall, big nose, kepi or dark suit (Free French leader 1940–46 too)")
p("François Mitterrand", "François Mitterrand", L, 1981, 1995, FR, "Bald crown, scarf and hat")
p("Jacques Chirac", "Jacques Chirac", L, 1995, 2007, FR, "Tall, slicked-back hair, big smile")
p("Emmanuel Macron", "Emmanuel Macron", L, 2017, 2026, FR, "Young, short dark hair, slim navy suits")
p("Wilhelm II", "Wilhelm II, German Emperor", R, 1900, 1918, DE, "Upturned 'Kaiser' moustache, spiked helmet")
p("Adolf Hitler", "Adolf Hitler", L, 1933, 1945, DE, "Toothbrush moustache, side parting, brown uniform")
p("Konrad Adenauer", "Konrad Adenauer", L, 1949, 1963, DE, "Old man with a narrow, lined face; first West German chancellor")
p("Willy Brandt", "Willy Brandt", L, 1969, 1974, DE, "Wavy hair, kneeling in Warsaw 1970")
p("Helmut Kohl", "Helmut Kohl", L, 1982, 1998, DE, "Very large, big glasses; reunification 1990")
p("Angela Merkel", "Angela Merkel", L, 2005, 2021, DE, "Blonde bob, coloured blazers, hands in a 'rhombus'")
p("Erich Honecker", "Erich Honecker", L, 1971, 1989, "East Germany", "Thin-rimmed glasses, grey suit; East German leader")
p("Benito Mussolini", "Benito Mussolini", L, 1922, 1943, "Italy", "Bald head, jutting chin, black shirt")
p("Silvio Berlusconi", "Silvio Berlusconi", L, 1994, 2011, "Italy", "Tanned with a big smile, dark hair")
p("Francisco Franco", "Francisco Franco", L, 1939, 1975, "Spain", "Short, moustache, military uniform")
p("Juan Carlos I", "Juan Carlos I", R, 1975, 2014, "Spain", "Tall king, dark then white hair")
# ---------------------------------------------------------------- Soviet Union / Russia and Eastern Europe
p("Vladimir Lenin", "Vladimir Lenin", V, 1917, 1924, SU, "Bald, goatee, cap; on posters and statues for decades after")
p("Joseph Stalin", "Joseph Stalin", L, 1924, 1953, SU, "Thick moustache, swept-back hair, plain tunic")
p("Nikita Khrushchev", "Nikita Khrushchev", L, 1953, 1964, SU, "Bald and round, gap teeth, wide grin")
p("Leonid Brezhnev", "Leonid Brezhnev", L, 1964, 1982, SU, "Very bushy eyebrows, chest full of medals")
p("Mikhail Gorbachev", "Mikhail Gorbachev", L, 1985, 1991, SU, "Birthmark on his bald head")
p("Boris Yeltsin", "Boris Yeltsin", L, 1991, 1999, SU, "White hair, big frame, on a tank in 1991")
p("Vladimir Putin", "Vladimir Putin", L, 2000, 2026, SU, "Short thinning hair, blue eyes, often bare-chested PR photos")
p("Josip Broz Tito", "Josip Broz Tito", L, 1945, 1980, "Yugoslavia", "White marshal's uniform, sunglasses, cigar")
p("Nicolae Ceaușescu", "Nicolae Ceaușescu", L, 1965, 1989, "Romania", "Thin, curly hair, astrakhan hat, with wife Elena")
p("Lech Wałęsa", "Lech Wałęsa", V, 1980, 1995, "Poland", "Big moustache, Solidarity badge")
p("Václav Havel", "Václav Havel", L, 1989, 2003, "Czech Republic", "Playwright president with a bushy moustache")
p("Volodymyr Zelenskyy", "Volodymyr Zelenskyy", L, 2019, 2026, "Ukraine", "Clean-shaven in suits until 2022, then beard and olive T-shirts")
# ---------------------------------------------------------------- Asia
p("Sun Yat-sen", "Sun Yat-sen", V, 1912, 1925, "China", "Moustache, Sun Yat-sen suit; founding father of the Republic of China")
p("Chiang Kai-shek", "Chiang Kai-shek", L, 1928, 1975, "China", "Bald head, military uniform; mainland China until 1949, then Taiwan", more=["Taiwan"])
p("Mao Zedong", "Mao Zedong", L, 1949, 1976, "China", "Round face, high forehead, grey Mao suit; portrait over Tiananmen")
p("Deng Xiaoping", "Deng Xiaoping", L, 1978, 1992, "China", "Very short, Mao suit, opened China to the world")
p("Xi Jinping", "Xi Jinping", L, 2012, 2026, "China", "Broad face, dark side-parted hair, dark suit")
p("Hirohito", "Hirohito", R, 1926, 1989, "Japan", "Round glasses, small moustache; on a white horse in uniform before 1945")
p("Mahatma Gandhi", "Mahatma Gandhi", V, 1915, 1948, "India", "Bald, round glasses, white homespun cloth, walking stick")
p("Jawaharlal Nehru", "Jawaharlal Nehru", L, 1947, 1964, "India", "White Gandhi cap, rose on his Nehru jacket")
p("Indira Gandhi", "Indira Gandhi", L, 1966, 1984, "India", "Sari and a white streak in her dark hair")
p("Narendra Modi", "Narendra Modi", L, 2014, 2026, "India", "White beard, rimless glasses, Modi jacket")
p("Ho Chi Minh", "Ho Chi Minh", V, 1945, 1969, "Vietnam", "Thin white goatee, simple khaki clothes")
p("Kim Il Sung", "Kim Il Sung", L, 1948, 1994, "North Korea", "Round face, later a big growth on his neck; giant portraits")
p("Kim Jong Un", "Kim Jong Un", L, 2011, 2026, "North Korea", "Shaved sides, high-top haircut, black Mao suit")
# ---------------------------------------------------------------- Middle East, Africa, Latin America, religion
p("Mustafa Kemal Atatürk", "Mustafa Kemal Atatürk", L, 1923, 1938, "Turkey", "Sharp blue eyes, swept-back hair, astrakhan kalpak; portraits everywhere in Turkey")
p("Recep Tayyip Erdoğan", "Recep Tayyip Erdoğan", L, 2003, 2026, "Turkey", "Moustache, receding hair; Turkish leader since 2003")
p("Gamal Abdel Nasser", "Gamal Abdel Nasser", L, 1954, 1970, "Egypt", "Big smile, swept-back grey hair, strong jaw")
p("Haile Selassie", "Haile Selassie", R, 1930, 1974, "Ethiopia", "Small emperor with a full beard, medals and cape")
p("Nelson Mandela", "Nelson Mandela", L, 1990, 1999, "South Africa", "Grey hair, colourful 'Madiba' shirts; freed 1990, president 1994–99")
p("David Ben-Gurion", "David Ben-Gurion", L, 1948, 1963, "Israel", "Bald top with wild white hair at the sides")
p("Golda Meir", "Golda Meir", L, 1969, 1974, "Israel", "Grey hair in a bun, heavy face, cigarette")
p("Ruhollah Khomeini", "Ruhollah Khomeini", L, 1979, 1989, "Iran", "White beard, black turban, stern look")
p("Saddam Hussein", "Saddam Hussein", L, 1979, 2003, "Iraq", "Thick black moustache, beret or suit; huge murals")
p("Muammar Gaddafi", "Muammar Gaddafi", L, 1969, 2011, "Libya", "Curly hair, sunglasses, colourful robes and uniforms")
p("Fidel Castro", "Fidel Castro", V, 1959, 2008, "Cuba", "Beard, olive fatigues and cap, cigar")
p("Che Guevara", "Che Guevara", V, 1956, 1967, "Cuba", "Beret with a star, long hair and beard; the famous 1960 portrait")
p("Juan Perón", "Juan Perón", L, 1946, 1974, "Argentina", "Slick black hair, big smile, uniform; in power 1946–55 and 1973–74")
p("Eva Perón", "Eva Perón", I, 1946, 1952, "Argentina", "Blonde hair in a bun, glamorous dresses ('Evita')")
p("Augusto Pinochet", "Augusto Pinochet", L, 1973, 1990, "Chile", "Dark glasses, cap and cape, grey moustache")
p("Getúlio Vargas", "Getúlio Vargas", L, 1930, 1954, "Brazil", "Short and round with a smile and cigar")
p("Luiz Inácio Lula da Silva", "Luiz Inácio Lula da Silva", L, 2003, 2010, "Brazil", "Grey beard, missing finger; president 2003–2010 and again from 2023", also=[2023, None])
p("Pope John Paul II", "Pope John Paul II", L, 1978, 2005, "Vatican", "White cassock, kissing the ground; 'popemobile' from 1981")
p("Pope Francis", "Pope Francis", L, 2013, 2025, "Vatican", "Simple white cassock, glasses, warm smile")

DATA = {
    "title": "People",
    "about": "A face in a photo can date it to a few years and pin the country: leaders on posters, portraits on walls, royals at events, stars on billboards. Years are when the person was in power or at their most famous; portraits and statues of them often stay up longer.",
    "kinds": [L, R, V, I],
    "regions": ["Europe", "North America", "Latin America", "Asia", "Middle East & Africa"],
    "items": P,
}

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "people.json")
    with open(out, "w", encoding="utf-8") as f:
        f.write('{\n "title": %s,\n "about": %s,\n "kinds": %s,\n "regions": %s,\n "items": [\n' % tuple(json.dumps(DATA[k], ensure_ascii=False) for k in ("title", "about", "kinds", "regions")))
        f.write(",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in P))
        f.write("\n ]\n}\n")
    print(f"wrote {out}: {len(P)} people")
