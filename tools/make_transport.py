#!/usr/bin/env python3
"""Source of data/transport.json (the Public transport mode). Edit here, then run:

    python3 tools/make_transport.py && python3 tools/build_data.py

Each vehicle: n name, w Wikipedia article (its lead picture is the quiz picture),
k kind, f year introduced (the year answer), t last year in regular service (None = still running),
g region, r radius in km that still scores 1000 on the map, tell, places [[city, lat, lon], ...]
(the map answer is the nearest of these), cats optional Commons categories with more pictures
of exactly this model.
"""
import json, os

C = {  # city coordinates
    "London": (51.507, -0.128), "Manchester": (53.48, -2.24), "Birmingham": (52.49, -1.89), "Glasgow": (55.86, -4.25),
    "Edinburgh": (55.95, -3.19), "Bristol": (51.45, -2.59), "Cardiff": (51.48, -3.18), "Exeter": (50.72, -3.53),
    "Leeds": (53.80, -1.55), "York": (53.96, -1.08), "Newcastle": (54.98, -1.61), "Liverpool": (53.41, -2.98), "Penzance": (50.12, -5.54),
    "Paris": (48.857, 2.352), "Lyon": (45.76, 4.84), "Marseille": (43.30, 5.37), "Bordeaux": (44.84, -0.58), "Montpellier": (43.61, 3.88),
    "Strasbourg": (48.57, 7.75), "Dijon": (47.32, 5.04), "Brussels": (50.85, 4.35), "Amsterdam": (52.37, 4.90), "Rotterdam": (51.92, 4.48),
    "Berlin": (52.52, 13.40), "Hamburg": (53.55, 9.99), "Munich": (48.14, 11.58), "Cologne": (50.94, 6.96), "Frankfurt": (50.11, 8.68),
    "Potsdam": (52.39, 13.06), "Erfurt": (50.98, 11.03), "Dresden": (51.05, 13.74), "Leipzig": (51.34, 12.37),
    "Vienna": (48.21, 16.37), "Basel": (47.56, 7.59), "Bern": (46.95, 7.45), "Zurich": (47.38, 8.54), "Geneva": (46.20, 6.14), "Lausanne": (46.52, 6.63),
    "Stockholm": (59.33, 18.07), "Copenhagen": (55.68, 12.57), "Oslo": (59.91, 10.75), "Helsinki": (60.17, 24.94), "Dublin": (53.35, -6.26),
    "Madrid": (40.42, -3.70), "Barcelona": (41.39, 2.17), "Malaga": (36.72, -4.42), "Zaragoza": (41.65, -0.89), "Lisbon": (38.72, -9.14),
    "Rome": (41.90, 12.50), "Milan": (45.46, 9.19), "Florence": (43.77, 11.26), "Naples": (40.85, 14.27), "Turin": (45.07, 7.69), "Bologna": (44.49, 11.34),
    "Prague": (50.08, 14.43), "Brno": (49.19, 16.61), "Ostrava": (49.82, 18.26), "Bratislava": (48.15, 17.11), "Budapest": (47.50, 19.04),
    "Warsaw": (52.23, 21.01), "Krakow": (50.06, 19.94), "Wroclaw": (51.11, 17.03), "Poznan": (52.41, 16.93), "Gdansk": (54.35, 18.65),
    "Lodz": (51.76, 19.46), "Katowice": (50.26, 19.02), "Zagreb": (45.81, 15.98), "Belgrade": (44.79, 20.45), "Sofia": (42.70, 23.32),
    "Bucharest": (44.43, 26.10), "Moscow": (55.756, 37.617), "St Petersburg": (59.94, 30.31), "Kyiv": (50.45, 30.52), "Kharkiv": (49.99, 36.23),
    "Minsk": (53.90, 27.56), "Riga": (56.95, 24.11), "Tallinn": (59.44, 24.75), "Vilnius": (54.69, 25.28), "Liepaja": (56.51, 21.01),
    "Kaliningrad": (54.71, 20.51), "Tbilisi": (41.72, 44.79), "Yerevan": (40.18, 44.51), "Baku": (40.41, 49.87), "Tashkent": (41.30, 69.24),
    "Almaty": (43.24, 76.89), "Novosibirsk": (55.03, 82.92), "Tver": (56.86, 35.90),
    "New York": (40.71, -74.01), "Philadelphia": (39.95, -75.17), "Boston": (42.36, -71.06), "Washington": (38.90, -77.04),
    "Pittsburgh": (40.44, -79.99), "Chicago": (41.88, -87.63), "San Francisco": (37.77, -122.42), "Los Angeles": (34.05, -118.24),
    "Seattle": (47.61, -122.33), "Denver": (39.74, -104.99), "Dallas": (32.78, -96.80), "Atlanta": (33.75, -84.39), "Kansas City": (39.10, -94.58),
    "Cheyenne": (41.14, -104.82), "Ogden": (41.22, -111.97), "Toronto": (43.65, -79.38), "Montreal": (45.50, -73.57), "Ottawa": (45.42, -75.70),
    "Quebec City": (46.81, -71.21), "Mexico City": (19.43, -99.13), "Bogota": (4.71, -74.07), "Buenos Aires": (-34.60, -58.38),
    "Santiago": (-33.45, -70.67), "Sao Paulo": (-23.55, -46.63), "Rio de Janeiro": (-22.91, -43.17), "Curitiba": (-25.43, -49.27),
    "Tokyo": (35.68, 139.76), "Nagoya": (35.18, 136.91), "Osaka": (34.69, 135.50), "Hiroshima": (34.39, 132.46), "Fukuoka": (33.59, 130.40),
    "Sendai": (38.27, 140.87), "Morioka": (39.70, 141.15), "Aomori": (40.82, 140.74), "Hakodate": (41.77, 140.73),
    "Seoul": (37.57, 126.98), "Busan": (35.18, 129.08), "Daejeon": (36.35, 127.38), "Beijing": (39.90, 116.40), "Shanghai": (31.23, 121.47),
    "Hangzhou": (30.27, 120.16), "Wuhan": (30.59, 114.31), "Guangzhou": (23.13, 113.26), "Xi'an": (34.34, 108.94), "Hong Kong": (22.32, 114.17),
    "Taipei": (25.03, 121.57), "Singapore": (1.35, 103.82), "Manila": (14.60, 120.98), "Cebu": (10.32, 123.89), "Davao": (7.07, 125.61),
    "Bangkok": (13.76, 100.50), "Kuala Lumpur": (3.14, 101.69), "Jakarta": (-6.21, 106.85),
    "Delhi": (28.61, 77.21), "Mumbai": (19.08, 72.88), "Kolkata": (22.57, 88.36), "Chennai": (13.08, 80.27), "Varanasi": (25.32, 82.97),
    "Sydney": (-33.87, 151.21), "Melbourne": (-37.81, 144.96), "Auckland": (-36.85, 174.76),
    "Mecca": (21.42, 39.83), "Medina": (24.47, 39.61), "Jeddah": (21.49, 39.19), "Tangier": (35.76, -5.83), "Casablanca": (33.57, -7.59),
    "Rabat": (34.02, -6.84), "Johannesburg": (-26.20, 28.05), "Pretoria": (-25.75, 28.19), "Cairo": (30.04, 31.24), "Istanbul": (41.01, 28.98),
    "Jerusalem": (31.78, 35.22), "Dubai": (25.20, 55.27), "Tehran": (35.69, 51.39), "Nairobi": (-1.29, 36.82), "Mombasa": (-4.04, 39.67),
}

# Commons categories with more pictures of exactly this model (checked with tools/check_pics.py).
CATS = {
    "PCC streetcar": ["PCC-II streetcars of SEPTA", "PCC streetcars in Philadelphia in the 1970s"],
    "Tatra T3": ["Tatra T3", "Tatra T3 in Prague"], "Tatra KT4": ["Tatra KT4"], "Konstal 105Na": ["Konstal 105Na", "Konstal 105N"],
    "W-class Melbourne tram": ["W class trams", "W-class tram in Melbourne"], "E-class Melbourne tram": ["E class trams"],
    "Siemens Combino": ["Combino"], "Canadian Light Rail Vehicle": ["CLRVs in Toronto", "Canadian Light Rail Vehicles in Toronto"],
    "Alstom Citadis": ["Alstom Citadis"],
    "AEC Routemaster": ["AEC Routemaster"], "New Routemaster": ["New Routemaster"], "Leyland National": ["Leyland National"],
    "Bristol Lodekka": ["Bristol Lodekka"], "GM New Look bus": ["GM New Look buses"], "Ikarus 280": ["Ikarus 280"],
    "LiAZ-677": ["LiAZ-677"], "Mercedes-Benz O305": ["Mercedes-Benz O 305"], "Mercedes-Benz Citaro": ["Mercedes-Benz Citaro"],
    "GAZelle": ["GAZelle"], "Jeepney": ["Jeepneys in Manila", "Jeepneys"], "TransMilenio": ["TransMilenio buses"],
    "Metrobús (Mexico City)": ["Mexico City Metrobús"], "Škoda 9Tr": ["Škoda 9Tr"], "ZiU-9": ["ZiU-9"],
    "R32 (New York City Subway car)": ["R32 (New York City Subway car)"], "R142 (New York City Subway car)": ["R142 (New York City Subway car)"],
    "London Underground 1938 Stock": ["London Underground 1938 Stock"], "London Underground 1996 Stock": ["London Underground 1996 Stock"],
    "London Underground S7 and S8 Stock": ["London Underground S Stock"], "MF 67": ["MF 67"], "MP 89": ["MP 89", "MP 89 CC"],
    "81-717/714": ["81-717/714"], "Tokyo Metro 1000 series": ["Tokyo Metro 1000 series"],
    "Washington Metro rolling stock": ["Washington Metro 7000-Series rolling stock"], "MR-63": ["MR-63"], "MPM-10": ["MPM-10"],
    "Delhi Metro": ["Delhi Metro"],
    "0 Series Shinkansen": ["Shinkansen 0"], "N700 Series Shinkansen": ["Shinkansen N700"], "E5 Series Shinkansen": ["Shinkansen E5"],
    "SNCF TGV Sud-Est": ["TGV PSE"], "SNCF TGV Duplex": ["TGV Duplex"], "ICE 1": ["DBAG Class 401"], "ICE 3": ["DBAG Class 403/406"],
    "British Rail Class 373": ["British Rail Class 373"], "InterCity 125": ["InterCity 125"], "British Rail Class 390": ["British Rail Class 390"],
    "Acela": ["Acela Express"], "EMD F40PH": ["EMD F40PH locomotives"], "EMD F7": ["EMD F7 locomotives"], "PRR GG1": ["PRR GG1 locomotives"],
    "Union Pacific Big Boy": ["Union Pacific Big Boy"], "LNER Class A4": ["LNER Class A4"], "ETR 300": ["FS ETR.300", "TEE Settebello"],
    "Frecciarossa 1000": ["FS ETR.400"], "RENFE Class 103": ["Renfe Class 103"], "CRH380A": ["China Railway CRH380A"],
    "China Railway CR400AF": ["China Railway CR400AF"], "KTX-I": ["KTX-I"], "Vande Bharat Express": ["Vande Bharat Express trains"],
    "Indian locomotive class WDM-2": ["Indian locomotive class WDM2"], "ER2": ["ER2"], "Sapsan": ["Sapsan"], "SBB Re 460": ["SBB Re 460"],
    "Tangara (train)": ["Tangara"], "LRC (train)": ["LRC (train)"], "Al Boraq": ["Al Boraq"], "Gautrain": ["Gautrain"],
    "Austin FX4": ["Austin FX4"], "LEVC TX": ["LEVC TX eCity"], "Checker Marathon": ["Checker Marathon", "Checker taxis"],
    "Hindustan Ambassador": ["Hindustan Ambassador taxis", "Hindustan Ambassador"], "Toyota Comfort": ["Toyota Comfort", "Taxis in Hong Kong"],
    "Toyota JPN Taxi": ["Toyota JPN Taxi"],
    "Rede Integrada de Transporte": ["Rede Integrada de Transporte"], "Dubai Metro": ["Dubai Metro", "Dubai Metro trains"],
    "Matatu": ["Matatus"], "BTS Skytrain": ["BTS Skytrain"],
}

V = []


def v(n, w, k, f, t, g, r, places, tell, cats=None):
    cats = cats or CATS.get(w)
    V.append({"n": n, "w": w, "k": k, "f": f, "t": t, "g": g, "r": r, "tell": tell,
              "places": [[p, *C[p]] for p in places], **({"cats": cats} if cats else {})})


NA, LA, UK, WE, EB, ME, SA, EA, SE, OC = ("North America", "Latin America", "UK & Ireland", "Western Europe", "Eastern Bloc",
                                          "Middle East & Africa", "South Asia", "East Asia", "Southeast Asia", "Oceania")
# ---------------------------------------------------------------- trams
v("PCC streetcar", "PCC streetcar", "Tram", 1936, None, NA, 50, ["San Francisco", "Philadelphia", "Pittsburgh", "Boston", "Toronto", "Chicago"],
  "Streamlined American tram with rounded sloping ends and a single headlight; built 1936–1952, still running on San Francisco's F line")
v("Tatra T3", "Tatra T3", "Tram", 1960, None, EB, 50, ["Prague", "Moscow", "Bratislava", "Riga", "Kyiv", "Ostrava", "Brno", "Kharkiv"],
  "Rounded Czechoslovak tram, usually red and cream; the most-built tram ever (over 13,000), from Prague to the whole USSR")
v("Tatra KT4", "Tatra KT4", "Tram", 1974, None, EB, 50, ["Berlin", "Potsdam", "Erfurt", "Zagreb", "Belgrade", "Tallinn", "Liepaja", "Kaliningrad"],
  "Short boxy articulated Tatra with a flat front, built for narrow East German, Yugoslav and Baltic networks")
v("Konstal 105Na", "Konstal 105Na", "Tram", 1979, None, EB, 50, ["Warsaw", "Krakow", "Wroclaw", "Poznan", "Gdansk", "Lodz", "Katowice"],
  "Square Polish tram with big flat windows, usually run in coupled pairs; on every Polish network from 1979")
v("Melbourne W-class tram", "W-class Melbourne tram", "Tram", 1923, None, OC, 40, ["Melbourne"],
  "Green-and-cream wooden 'drop-centre' tram with open doorways; Melbourne's icon, built 1923–1956")
v("Melbourne E-class tram", "E-class Melbourne tram", "Tram", 2013, None, OC, 40, ["Melbourne"],
  "Long white low-floor tram in Melbourne's green/black livery, 2013+")
v("Siemens Combino", "Siemens Combino", "Tram", 1996, None, WE, 50, ["Amsterdam", "Basel", "Potsdam", "Budapest", "Bern", "Erfurt", "Melbourne"],
  "Modular low-floor tram with short sections; Budapest's yellow Combino Supra on the Grand Boulevard is the world's longest tram")
v("Toronto CLRV streetcar", "Canadian Light Rail Vehicle", "Tram", 1979, 2019, NA, 40, ["Toronto"],
  "Red-and-white Toronto streetcar with a boxy front and single trolley pole, 1979–2019")
v("Alstom Citadis", "Alstom Citadis", "Tram", 2000, None, WE, 60, ["Paris", "Bordeaux", "Montpellier", "Lyon", "Dublin", "Barcelona", "Rotterdam", "Jerusalem", "Dubai"],
  "Sleek French low-floor tram, often with designer liveries (Montpellier's swallows) and grassed track; 2000+")
# ---------------------------------------------------------------- buses
v("AEC Routemaster", "AEC Routemaster", "Bus", 1956, 2005, UK, 40, ["London"],
  "Red half-cab double-decker with an open rear platform and a conductor; London 1956–2005 (heritage routes after)")
v("New Routemaster", "New Routemaster", "Bus", 2012, None, UK, 40, ["London"],
  "London's 'Borismaster': asymmetric glass staircase windows, three doors, 2012+")
v("Leyland National", "Leyland National", "Bus", 1972, None, UK, 200, ["London", "Manchester", "Birmingham", "Glasgow"],
  "Boxy British single-decker with a pod on the roof at the back; everywhere in the UK 1972–1990s")
v("Bristol Lodekka", "Bristol Lodekka", "Bus", 1949, None, UK, 200, ["Bristol", "Cardiff", "Exeter", "Edinburgh"],
  "Low-height half-cab double-decker with a tall radiator grille, usually Tilling red or green; 1949–1968")
v("GM 'New Look' bus", "GM New Look bus", "Bus", 1959, None, NA, 80, ["New York", "Chicago", "Toronto", "Montreal", "Los Angeles", "Philadelphia"],
  "The 'fishbowl': six-piece curved windscreen, ribbed aluminium sides; North American city bus 1959–1980s")
v("Ikarus 280", "Ikarus 280", "Bus", 1973, None, EB, 60, ["Budapest", "Moscow", "Berlin", "Warsaw", "Sofia", "Tbilisi", "Bucharest"],
  "Hungarian articulated 'accordion' bus, usually yellow or red; the Eastern Bloc city bus 1973–2002")
v("LiAZ-677", "LiAZ-677", "Bus", 1967, None, EB, 60, ["Moscow", "St Petersburg", "Kyiv", "Minsk", "Almaty", "Novosibirsk"],
  "Rounded Soviet city bus with a big curved windscreen, yellow or cream; 1967–1994")
v("Mercedes-Benz O305", "Mercedes-Benz O305", "Bus", 1969, None, WE, 300, ["Hamburg", "Munich", "Cologne", "Frankfurt", "Berlin"],
  "Square German 'standard bus' (VöV-Standardbus) with a flat windscreen, often cream; 1969–1987")
v("Mercedes-Benz Citaro", "Mercedes-Benz Citaro", "Bus", 1997, None, WE, 150, ["Berlin", "Hamburg", "London", "Paris", "Rome", "Madrid", "Vienna", "Stockholm"],
  "Europe's default low-floor bus with a sloping, curved windscreen; 1997+")
v("GAZelle marshrutka", "GAZelle", "Bus", 1994, None, EB, 300, ["Moscow", "St Petersburg", "Kyiv", "Novosibirsk", "Almaty"],
  "Small white Russian minibus with a sliding door, the classic 'marshrutka' share taxi; 1994+")
v("Jeepney", "Jeepney", "Bus", 1945, None, SE, 100, ["Manila", "Cebu", "Davao"],
  "Stretched ex-WWII jeep with chrome, horse statues on the bonnet and painted names; the Philippines' bus since 1945")
v("TransMilenio", "TransMilenio", "Bus", 2000, None, LA, 40, ["Bogota"],
  "Red articulated buses on their own lanes with raised glass stations; Bogotá's BRT, 2000+")
v("Metrobús (Mexico City)", "Metrobús (Mexico City)", "Bus", 2005, None, LA, 40, ["Mexico City"],
  "Red articulated BRT buses on Avenida Insurgentes, 2005+")
v("Curitiba BRT (RIT)", "Rede Integrada de Transporte", "Bus", 1974, None, LA, 40, ["Curitiba"],
  "Red, orange or silver bi-articulated buses stopping at glass 'tube' stations; Curitiba's bus rapid transit, the world's first, 1974+")
v("Matatu minibus", "Matatu", "Bus", 1960, None, ME, 200, ["Nairobi", "Mombasa"],
  "Kenyan share-taxi minibus, often covered in graffiti art, slogans and lights, with loud music; since the 1960s")
# ---------------------------------------------------------------- trolleybuses
v("Škoda 9Tr", "Škoda 9Tr", "Trolleybus", 1961, None, EB, 60, ["Brno", "Ostrava", "Kyiv", "Tallinn", "Riga", "Vilnius"],
  "Rounded Czechoslovak trolleybus with a split windscreen, 1961–1982; all over the USSR")
v("ZiU-9 trolleybus", "ZiU-9", "Trolleybus", 1972, None, EB, 60, ["Moscow", "St Petersburg", "Kyiv", "Minsk", "Almaty", "Yerevan"],
  "Boxy Soviet trolleybus with a wide flat windscreen, the most-built trolleybus ever; 1972+")
# ---------------------------------------------------------------- metro
v("NYC Subway R32", "R32 (New York City Subway car)", "Metro", 1964, 2022, NA, 40, ["New York"],
  "Ribbed stainless-steel 'Brightliners', 1964–2022; later NYC cars have smooth sides and LED signs")
v("NYC Subway R142", "R142 (New York City Subway car)", "Metro", 2000, None, NA, 40, ["New York"],
  "Smooth stainless car with a black front and LED route signs on the numbered lines, 2000+")
v("London Underground 1938 Stock", "London Underground 1938 Stock", "Metro", 1938, 1988, UK, 40, ["London"],
  "Rounded red tube train with all equipment under the floor, 1938–1988")
v("London Underground 1996 Stock", "London Underground 1996 Stock", "Metro", 1996, None, UK, 40, ["London"],
  "Jubilee line tube train with a sloping front and red/white/blue livery, 1996+")
v("London Underground S Stock", "London Underground S7 and S8 Stock", "Metro", 2010, None, UK, 40, ["London"],
  "Walk-through air-conditioned sub-surface train (Circle, District, Metropolitan), 2010+")
v("Paris Métro MF 67", "MF 67", "Metro", 1967, None, WE, 40, ["Paris"],
  "Blue-and-white (later white-green) steel-wheeled Paris Métro train, 1967+")
v("Paris Métro MP 89", "MP 89", "Metro", 1997, None, WE, 40, ["Paris"],
  "Rubber-tyred Paris Métro train with a rounded nose, Line 1 then 4 and 14; 1997+")
v("Soviet metro 81-717", "81-717/714", "Metro", 1976, None, EB, 50, ["Moscow", "St Petersburg", "Kyiv", "Kharkiv", "Baku", "Tashkent", "Minsk", "Budapest", "Warsaw"],
  "Blue Soviet metro car with a flat front and two pairs of lights, from Moscow to Tashkent; 1976+")
v("Tokyo Metro 1000 series", "Tokyo Metro 1000 series", "Metro", 2012, None, EA, 40, ["Tokyo"],
  "Yellow retro-styled Ginza line train, 2012+")
v("Washington Metro 7000-series", "Washington Metro rolling stock", "Metro", 2015, None, NA, 40, ["Washington"],
  "Stainless WMATA car with a blue band and black front, 2015+")
v("Montreal Metro MR-63", "MR-63", "Metro", 1966, 2018, NA, 40, ["Montreal"],
  "Blue-and-white rubber-tyred Montreal Métro car, 1966–2018")
v("Montreal Metro Azur (MPM-10)", "MPM-10", "Metro", 2016, None, NA, 40, ["Montreal"],
  "Blue-and-white walk-through rubber-tyred train, 2016+")
v("Delhi Metro", "Delhi Metro", "Metro", 2002, None, SA, 40, ["Delhi"],
  "Stainless trains with coloured line stripes and platform screen doors, 2002+")
v("Dubai Metro", "Dubai Metro", "Metro", 2009, None, ME, 40, ["Dubai"],
  "Driverless blue-and-silver trains on an elevated track with shell-shaped stations, 2009+")
v("Bangkok BTS Skytrain", "BTS Skytrain", "Metro", 1999, None, SE, 40, ["Bangkok"],
  "Elevated trains over Bangkok's main roads, often wrapped in full-body adverts; 1999+")
# ---------------------------------------------------------------- trains
v("Shinkansen 0 Series", "0 Series Shinkansen", "Train", 1964, 2008, EA, 80, ["Tokyo", "Nagoya", "Osaka", "Hiroshima", "Fukuoka"],
  "The first bullet train: white with a blue stripe and a round 'nose cone', 1964–2008")
v("Shinkansen N700 Series", "N700 Series Shinkansen", "Train", 2007, None, EA, 80, ["Tokyo", "Nagoya", "Osaka", "Hiroshima", "Fukuoka"],
  "Duck-billed 'aero double-wing' nose, white with blue stripes; Tokaido Shinkansen 2007+")
v("Shinkansen E5 Series", "E5 Series Shinkansen", "Train", 2011, None, EA, 80, ["Tokyo", "Sendai", "Morioka", "Aomori", "Hakodate"],
  "Green-and-white bullet train with a 15 m long nose, northern Japan 2011+")
v("TGV Sud-Est", "SNCF TGV Sud-Est", "Train", 1981, 2020, WE, 100, ["Paris", "Lyon", "Marseille", "Dijon"],
  "The first TGV: orange livery (later silver-blue), Paris–Lyon 1981–2020")
v("TGV Duplex", "SNCF TGV Duplex", "Train", 1996, None, WE, 100, ["Paris", "Lyon", "Marseille", "Bordeaux", "Strasbourg"],
  "Double-decker TGV, later in inOui grey/purple or Ouigo blue/pink; 1996+")
v("ICE 1", "ICE 1", "Train", 1991, None, WE, 120, ["Hamburg", "Frankfurt", "Munich", "Berlin", "Basel"],
  "White German high-speed train with a red stripe and a hump-roofed dining car, 1991+")
v("ICE 3", "ICE 3", "Train", 2000, None, WE, 120, ["Frankfurt", "Cologne", "Amsterdam", "Brussels", "Munich"],
  "White multiple unit without locomotives, panoramic lounge behind the driver; 2000+")
v("Eurostar (Class 373)", "British Rail Class 373", "Train", 1994, None, UK, 80, ["London", "Paris", "Brussels"],
  "White-and-yellow Channel Tunnel train with a long nose, 1994+ (London Waterloo until 2007, St Pancras after)")
v("InterCity 125", "InterCity 125", "Train", 1976, None, UK, 150, ["London", "Bristol", "Edinburgh", "Penzance", "Leeds"],
  "British diesel high-speed train with a wedge nose and no buffers, 1976+; blue/yellow BR livery until the 1980s")
v("Pendolino (Class 390)", "British Rail Class 390", "Train", 2002, None, UK, 120, ["London", "Birmingham", "Manchester", "Liverpool", "Glasgow"],
  "Tilting Virgin (later Avanti) train on the West Coast Main Line, 2002+")
v("Acela", "Acela", "Train", 2000, None, NA, 80, ["Boston", "New York", "Philadelphia", "Washington"],
  "Amtrak's stainless high-speed train on the Northeast Corridor, 2000+")
v("EMD F40PH", "EMD F40PH", "Train", 1976, None, NA, 600, ["Chicago", "Los Angeles", "New York", "Seattle", "Denver"],
  "Boxy Amtrak/commuter diesel with a flat nose, 1976–1990s; still on many commuter lines")
v("EMD F7", "EMD F7", "Train", 1949, None, NA, 800, ["Chicago", "Los Angeles", "Denver", "Kansas City", "Montreal"],
  "Rounded 'bulldog nose' American streamliner diesel, 1949–1953 build")
v("PRR GG1", "PRR GG1", "Train", 1934, 1983, NA, 80, ["New York", "Philadelphia", "Washington"],
  "Streamlined electric with pinstripes on a Tuscan-red or green body, Pennsylvania Railroad 1934–1983")
v("Union Pacific Big Boy", "Union Pacific Big Boy", "Train", 1941, 1959, NA, 200, ["Cheyenne", "Ogden"],
  "Giant articulated steam locomotive, 1941–1959")
v("LNER Class A4", "LNER Class A4", "Train", 1935, 1966, UK, 150, ["London", "York", "Newcastle", "Edinburgh"],
  "Streamlined wedge-nosed steam locomotive (Mallard), 1935–1966")
v("Settebello (ETR 300)", "ETR 300", "Train", 1953, None, WE, 100, ["Milan", "Rome", "Florence"],
  "Italian luxury train with a panoramic observation lounge in the nose, 1953–1990s")
v("Frecciarossa 1000", "Frecciarossa 1000", "Train", 2015, None, WE, 100, ["Milan", "Rome", "Naples", "Turin", "Bologna"],
  "Red Italian high-speed train, 2015+")
v("AVE Class 103", "RENFE Class 103", "Train", 2007, None, WE, 100, ["Madrid", "Barcelona", "Malaga", "Zaragoza"],
  "Spanish Velaro high-speed train, white with purple, 2007+")
v("CRH380A", "CRH380A", "Train", 2010, None, EA, 200, ["Shanghai", "Beijing", "Hangzhou", "Wuhan", "Guangzhou"],
  "White Chinese high-speed train with a long sharp nose and blue stripe, 2010+")
v("Fuxing CR400AF", "China Railway CR400AF", "Train", 2017, None, EA, 200, ["Beijing", "Shanghai", "Guangzhou", "Wuhan", "Xi'an"],
  "White 'Fuxing' train with a red (or gold) stripe, 2017+")
v("KTX-I", "KTX-I", "Train", 2004, None, EA, 80, ["Seoul", "Busan", "Daejeon"],
  "Korean high-speed train based on the TGV, 2004+")
v("Vande Bharat Express", "Vande Bharat Express", "Train", 2019, None, SA, 200, ["Delhi", "Varanasi", "Mumbai", "Chennai"],
  "Indian semi-high-speed train, first white-blue, then saffron-grey; 2019+")
v("Indian WDM-2 diesel", "Indian locomotive class WDM-2", "Train", 1962, None, SA, 600, ["Delhi", "Mumbai", "Kolkata", "Chennai"],
  "Hood-unit diesel with a short nose, in many regional liveries; India's workhorse 1962–2010s")
v("ER2 elektrichka", "ER2", "Train", 1962, None, EB, 150, ["Moscow", "St Petersburg", "Riga", "Tallinn", "Kyiv"],
  "Green Soviet commuter train ('elektrichka') with a rounded cab, 1962+")
v("Sapsan", "Sapsan", "Train", 2009, None, EB, 100, ["Moscow", "St Petersburg", "Tver"],
  "Russian Velaro high-speed train, white-red; Moscow–St Petersburg 2009+")
v("SBB Re 460", "SBB Re 460", "Train", 1992, None, WE, 80, ["Zurich", "Bern", "Geneva", "Basel", "Lausanne"],
  "Swiss electric locomotive with a rounded nose, red or advertising liveries; 1992+")
v("Sydney Tangara", "Tangara (train)", "Train", 1988, None, OC, 60, ["Sydney"],
  "Stainless double-deck Sydney suburban train with an orange front, 1988+")
v("VIA Rail LRC", "LRC (train)", "Train", 1981, None, NA, 120, ["Montreal", "Toronto", "Ottawa", "Quebec City"],
  "Low, light Canadian intercity train in VIA blue-and-yellow, 1981+")
v("Al Boraq", "Al Boraq", "Train", 2018, None, ME, 120, ["Tangier", "Casablanca", "Rabat"],
  "Moroccan TGV Duplex in grey and red, Africa's first high-speed line; 2018+")
v("Gautrain", "Gautrain", "Train", 2010, None, ME, 60, ["Johannesburg", "Pretoria"],
  "Gold-and-blue South African rapid rail between Johannesburg, Pretoria and the airport; 2010+")
# ---------------------------------------------------------------- taxis
v("Austin FX4 black cab", "Austin FX4", "Taxi", 1958, 1997, UK, 60, ["London"],
  "Upright black London cab with separate wings, 1958–1997")
v("LEVC TX electric cab", "LEVC TX", "Taxi", 2017, None, UK, 60, ["London"],
  "Electric London black cab with a big oval grille and panoramic roof, 2017+")
v("Checker Marathon taxi", "Checker Marathon", "Taxi", 1961, 1982, NA, 60, ["New York"],
  "Boxy yellow New York taxi, 1961–1982 (last one retired 1999)")
v("Hindustan Ambassador taxi", "Hindustan Ambassador", "Taxi", 1958, 2014, SA, 300, ["Kolkata", "Delhi"],
  "Rounded 1950s-shaped Indian car, the yellow Kolkata taxi; built 1958–2014")
v("Toyota Crown Comfort taxi", "Toyota Comfort", "Taxi", 1995, None, EA, 80, ["Tokyo", "Hong Kong"],
  "Boxy Japanese taxi sedan, red in Hong Kong, 1995–2018 build")
v("Toyota JPN Taxi", "Toyota JPN Taxi", "Taxi", 2017, None, EA, 80, ["Tokyo"],
  "Tall dark-indigo Japanese taxi with a sliding door, 2017+")

DATA = {
    "title": "Public transport",
    "about": "Trams, buses, trains, metros and taxis date a street photo (a vehicle can't appear before it was introduced) and they pin down the city: liveries, shapes and models are local. Learn when each was introduced and where it runs.",
    "kinds": ["Tram", "Bus", "Trolleybus", "Metro", "Train", "Taxi"],
    "regions": [NA, LA, UK, WE, EB, ME, SA, EA, SE, OC],
    "items": V,
}

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "transport.json")
    with open(out, "w", encoding="utf-8") as f:
        f.write('{\n "title": %s,\n "about": %s,\n "kinds": %s,\n "regions": %s,\n "items": [\n' % tuple(json.dumps(DATA[k], ensure_ascii=False) for k in ("title", "about", "kinds", "regions")))
        f.write(",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in V))
        f.write("\n ]\n}\n")
    print(f"wrote {out}: {len(V)} vehicles")
