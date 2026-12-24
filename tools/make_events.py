#!/usr/bin/env python3
"""Writes data/events.json: famous, much-photographed events for the Events mode.

Picked for TimeGuessr: events with lots of photos taken on the day (crowds, ruins, ceremonies,
fan zones), so a round's picture can come straight from one of them. Each event has its year (or
years), where it happened, the Wikipedia article and Commons categories to take pictures from,
and what to look for in a photo.

    python3 tools/make_events.py && python3 tools/build_data.py
    python3 tools/check_pics.py --cats "Hindenburg disaster"   # check a Commons category exists
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (name, Wikipedia article, Commons categories, from, to, place, lat, lon, km radius, region, kind, what to look for)
E = [
    # 1900s-1910s
    ("San Francisco earthquake and fire", "1906 San Francisco earthquake", ["San Francisco earthquake of 1906"], 1906, 1906, "San Francisco", 37.77, -122.42, 30, "North America", "Disaster",
     "Collapsed wooden houses, smoke over Market Street, tent camps in parks, horse carts among ruins."),
    ("Messina earthquake", "1908 Messina earthquake", ["1908 Messina earthquake"], 1908, 1908, "Messina, Sicily", 38.19, 15.55, 40, "Europe", "Disaster",
     "Rubble-filled streets of a Sicilian port town, sailors and soldiers digging, long dresses and bowler hats."),
    ("Titanic sets sail", "Titanic", ["Titanic (ship, 1912)"], 1912, 1912, "Southampton / Belfast", 50.9, -1.4, 60, "Europe", "Disaster",
     "Four-funnelled liner at the quay or in the Belfast shipyard; crowds in boaters and long coats.", [["Belfast", 54.6, -5.92]]),
    ("Assassination in Sarajevo", "Assassination of Archduke Franz Ferdinand", ["Sarajevo assassination", "Aftermath of the Sarajevo assassination"], 1914, 1914, "Sarajevo", 43.86, 18.43, 20, "Europe", "Politics",
     "Open touring car with plumed helmets, the Latin Bridge, Austro-Hungarian officers."),
    ("Trench warfare on the Western Front", "Western Front (World War I)", ["Western Front theatre of World War I", "World War I trench warfare"], 1914, 1918, "Northern France & Flanders", 50.3, 2.8, 150, "Europe", "War",
     "Mud, sandbagged trenches, Brodie and Adrian helmets (from 1915–16), shattered trees, horses hauling guns."),
    ("Easter Rising", "Easter Rising", ["Easter Rising"], 1916, 1916, "Dublin", 53.35, -6.26, 20, "Europe", "War",
     "Burnt-out shells of Sackville (O'Connell) Street, British soldiers with barricades, GPO ruins."),
    ("Russian Revolution", "Russian Revolution", ["Russian Revolution of 1917", "February Revolution (Russia)", "October Revolution"], 1917, 1917, "Petrograd (St Petersburg)", 59.94, 30.31, 30, "Europe", "Politics",
     "Crowds with red banners on the Nevsky Prospect, soldiers in greatcoats and papakha hats, armoured cars."),
    ("Spanish flu pandemic", "Spanish flu", ["Spanish flu"], 1918, 1919, "United States", 39.0, -95.0, 1500, "North America", "Disaster",
     "Gauze masks on police, nurses and streetcar conductors; emergency hospital wards with rows of cots.", [["London", 51.5, -0.12], ["Paris", 48.86, 2.35]]),
    ("Armistice Day celebrations", "Armistice of 11 November 1918", ["Armistice Day 1918", "World War I Armistice"], 1918, 1918, "Paris / London / New York", 48.86, 2.35, 50, "Europe", "Celebration",
     "Jubilant crowds in the street, soldiers in uniform among civilians, flags of the Allies.", [["London", 51.5, -0.12], ["New York City", 40.73, -73.99]]),
    # 1920s
    ("March on Rome", "March on Rome", ["March on Rome"], 1922, 1922, "Rome", 41.9, 12.5, 30, "Europe", "Politics",
     "Blackshirts in fezzes and black shirts marching, Mussolini in a bowler or uniform."),
    ("Great Kantō earthquake", "1923 Great Kantō earthquake", ["1923 Great Kantō earthquake"], 1923, 1923, "Tokyo & Yokohama", 35.6, 139.65, 50, "Asia", "Disaster",
     "Flattened wooden city with a few Western-style brick buildings standing, people in kimono among ruins."),
    ("Lindbergh flies the Atlantic", "Spirit of St. Louis", ["Spirit of St. Louis", "Charles Lindbergh"], 1927, 1927, "New York / Paris", 40.73, -73.6, 60, "North America", "Celebration",
     "Single-engine silver monoplane, huge crowds at Le Bourget, ticker-tape parade in New York.", [["Paris (Le Bourget)", 48.96, 2.44]]),
    ("Wall Street Crash", "Wall Street crash of 1929", ["Wall Street Crash of 1929"], 1929, 1929, "New York City", 40.71, -74.01, 15, "North America", "Politics",
     "Crowds of men in fedoras and overcoats packed outside the Stock Exchange on Wall Street."),
    # 1930s
    ("Gandhi's Salt March", "Salt March", ["Salt March"], 1930, 1930, "Gujarat, India", 21.6, 72.8, 200, "Asia", "Protest",
     "Gandhi with a staff leading men in white khadi caps and dhotis along a dusty road, salt pans at Dandi."),
    ("Dust Bowl", "Dust Bowl", ["Dust Bowl"], 1934, 1936, "Great Plains, USA", 36.5, -101.5, 450, "North America", "Disaster",
     "Black dust clouds over farmhouses, half-buried fences and tractors, farm families in overalls (FSA photos)."),
    ("Berlin Olympics", "1936 Summer Olympics", ["1936 Summer Olympics"], 1936, 1936, "Berlin", 52.51, 13.24, 20, "Europe", "Sport",
     "Huge stone Olympiastadion, swastika flags beside Olympic rings, athletes in wool vests, Jesse Owens."),
    ("Spanish Civil War", "Spanish Civil War", ["Spanish Civil War"], 1936, 1939, "Spain", 40.3, -3.7, 400, "Europe", "War",
     "Militias in overalls with rifles, barricades of paving stones, bombed Madrid and Guernica, refugees with carts."),
    ("Hindenburg disaster", "Hindenburg disaster", ["Hindenburg disaster"], 1937, 1937, "Lakehurst, New Jersey", 40.03, -74.32, 20, "North America", "Disaster",
     "The huge zeppelin bursting into flames as it came in to its mooring mast; burnt skeleton frame on the airfield."),
    ("Kristallnacht", "Kristallnacht", ["Kristallnacht"], 1938, 1938, "Germany & Austria", 51.0, 10.5, 400, "Europe", "Politics",
     "Smashed Jewish shop windows, burning synagogues, onlookers in hats and long coats."),
    ("New York World's Fair", "1939 New York World's Fair", ["1939 New York World's Fair"], 1939, 1940, "New York City (Queens)", 40.75, -73.84, 15, "North America", "Celebration",
     "White Trylon spire and Perisphere ball, streamlined pavilions, visitors in suits and hats."),
    # 1940s
    ("Dunkirk evacuation", "Dunkirk evacuation", ["Operation Dynamo", "Battle of Dunkirk"], 1940, 1940, "Dunkirk", 51.04, 2.37, 30, "Europe", "War",
     "Long lines of British soldiers on the beach and mole, small boats, burning port in the background."),
    ("The Blitz", "The Blitz", ["The Blitz"], 1940, 1941, "London", 51.51, -0.12, 30, "Europe", "War",
     "Bombed terraced streets, St Paul's dome in smoke, people sheltering on Underground platforms, ARP helmets."),
    ("Attack on Pearl Harbor", "Attack on Pearl Harbor", ["Pearl Harbor attack"], 1941, 1941, "Pearl Harbor, Hawaii", 21.36, -157.95, 20, "North America", "War",
     "Burning battleships in a harbour, black smoke columns, sailors in white uniforms."),
    ("D-Day landings", "Normandy landings", ["Omaha Beach, 1944-06-06", "D-Day", "Photographs taken on 1944-06-06"], 1944, 1944, "Normandy", 49.35, -0.75, 60, "Europe", "War",
     "Landing craft, GIs in M1 helmets wading ashore, beach obstacles, barrage balloons over Omaha beach."),
    ("Bombing of Dresden", "Bombing of Dresden in World War II", ["Bombing of Dresden in World War II", "Ruin of the Frauenkirche, Dresden"], 1945, 1945, "Dresden", 51.05, 13.74, 20, "Europe", "War",
     "A burnt-out baroque city of empty facades, rubble women clearing bricks, statues looking over ruins."),
    ("Hiroshima and Nagasaki", "Atomic bombings of Hiroshima and Nagasaki", ["Atomic bombings of Hiroshima and Nagasaki", "Atomic bombing of Hiroshima"], 1945, 1945, "Hiroshima", 34.39, 132.45, 20, "Asia", "War",
     "Flattened city with a few concrete shells (the Genbaku Dome), mushroom cloud, burnt trees.", [["Nagasaki", 32.75, 129.88]]),
    ("Victory celebrations (V-E and V-J Day)", "Victory in Europe Day", ["VE Day", "V-J Day"], 1945, 1945, "London / New York", 51.5, -0.12, 30, "Europe", "Celebration",
     "Packed crowds and sailors in white caps, women in 1940s dresses with victory rolls, flags everywhere.", [["New York City", 40.76, -73.99]]),
    ("Partition of India", "Partition of India", ["Partition of India"], 1947, 1947, "Punjab", 31.0, 74.5, 250, "Asia", "Politics",
     "Overloaded refugee trains with people on the roofs, bullock carts on dusty roads, camps."),
    ("Berlin Airlift", "Berlin Blockade", ["Berlin Blockade", "Berlin Airlift"], 1948, 1949, "Berlin (Tempelhof)", 52.47, 13.4, 20, "Europe", "Politics",
     "C-47 and C-54 planes swooping low over bombed apartment blocks, children watching on rubble heaps."),
    ("London Olympics (Austerity Games)", "1948 Summer Olympics", ["1948 Summer Olympics"], 1948, 1948, "London (Wembley)", 51.56, -0.28, 20, "Europe", "Sport",
     "Old Wembley's twin towers, cinder track, spectators in post-war coats and trilbies, mostly black-and-white photos."),
    # 1950s
    ("Korean War", "Korean War", ["Korean War"], 1950, 1953, "Korea", 37.6, 127.0, 300, "Asia", "War",
     "Snowy hills, US soldiers in pile caps and parkas, refugees with A-frame back carriers, Jeeps."),
    ("Coronation of Elizabeth II", "Coronation of Elizabeth II", ["Coronation of Elizabeth II"], 1953, 1953, "London", 51.5, -0.13, 20, "Europe", "Celebration",
     "Gold State Coach on the Mall, bunting on terraced streets, street parties, first colour newsreels."),
    ("East German uprising", "East German uprising of 1953", ["Uprising of 1953 in the German Democratic Republic"], 1953, 1953, "East Berlin", 52.52, 13.39, 20, "Europe", "Protest",
     "Soviet T-34 tanks on Leipziger Straße, young men throwing stones, workers in flat caps."),
    ("Hungarian Revolution", "Hungarian Revolution of 1956", ["Hungarian Revolution of 1956"], 1956, 1956, "Budapest", 47.5, 19.05, 20, "Europe", "War",
     "Flags with the communist emblem cut out, burnt-out Soviet tanks, toppled Stalin statue, young fighters with rifles."),
    ("Montgomery bus boycott", "Montgomery bus boycott", ["Montgomery Bus Boycott"], 1955, 1956, "Montgomery, Alabama", 32.38, -86.3, 20, "North America", "Protest",
     "Rosa Parks being fingerprinted, rounded 1950s city buses, people walking to work."),
    ("Expo 58", "Expo 58", ["Expo 1958"], 1958, 1958, "Brussels", 50.89, 4.34, 15, "Europe", "Celebration",
     "The brand-new Atomium, futuristic pavilions, visitors in 1950s suits and full skirts."),
    ("Cuban Revolution", "Cuban Revolution", ["Cuban Revolution"], 1959, 1959, "Havana", 23.13, -82.38, 30, "Latin America", "Politics",
     "Bearded barbudos in olive fatigues, Castro and Che, crowds among big 1950s American cars."),
    # 1960s
    ("Building the Berlin Wall", "Berlin Wall", ["Berlin Wall in 1961"], 1961, 1961, "Berlin", 52.51, 13.38, 15, "Europe", "Politics",
     "Breeze-block wall and barbed wire across a street, East German soldiers, West Berliners watching from platforms."),
    ("March on Washington", "March on Washington for Jobs and Freedom", ["March on Washington for Jobs and Freedom"], 1963, 1963, "Washington, D.C.", 38.89, -77.04, 15, "North America", "Protest",
     "Huge crowd around the Reflecting Pool, placards, men in white shirts and ties, Martin Luther King."),
    ("Kennedy assassination", "Assassination of John F. Kennedy", ["Assassination of John F. Kennedy"], 1963, 1963, "Dallas", 32.78, -96.81, 15, "North America", "Politics",
     "Open blue Lincoln limousine, Jackie in a pink suit and pillbox hat, Dealey Plaza and the Book Depository."),
    ("Tokyo Olympics", "1964 Summer Olympics", ["1964 Summer Olympics"], 1964, 1964, "Tokyo", 35.68, 139.71, 20, "Asia", "Sport",
     "New expressways and the Shinkansen, Kenzo Tange's swooping Yoyogi gymnasium, early colour photos."),
    ("Florence flood", "1966 flood of the Arno", ["1966 flood of Florence"], 1966, 1966, "Florence", 43.77, 11.26, 15, "Europe", "Disaster",
     "Mud-filled streets, Fiat 500s piled up, 'mud angels' rescuing books, Ponte Vecchio in brown water."),
    ("World Cup final at Wembley", "1966 FIFA World Cup final", ["Final of the 1966 FIFA World Cup", "1966 FIFA World Cup"], 1966, 1966, "London (Wembley)", 51.56, -0.28, 20, "Europe", "Sport",
     "Bobby Moore lifting the Jules Rimet trophy, red English shirts, men in suits and ties on the terraces."),
    ("Expo 67", "Expo 67", ["Expo 1967"], 1967, 1967, "Montreal", 45.51, -73.53, 15, "North America", "Celebration",
     "Buckminster Fuller's geodesic dome, Habitat 67 stacked boxes, monorail, mod 1960s fashion."),
    ("May 68 in Paris", "May 68", ["May 1968 protests in France"], 1968, 1968, "Paris", 48.85, 2.34, 15, "Europe", "Protest",
     "Students and CRS riot police in the Latin Quarter, overturned Citroëns, cobblestone barricades, posters."),
    ("Warsaw Pact invasion of Czechoslovakia", "Warsaw Pact invasion of Czechoslovakia", ["Warsaw Pact invasion of Czechoslovakia"], 1968, 1968, "Prague", 50.08, 14.43, 20, "Europe", "Politics",
     "Soviet tanks on Wenceslas Square surrounded by young Czechs arguing with soldiers, Škoda cars, flags."),
    ("Mexico City Olympics", "1968 Summer Olympics", ["1968 Summer Olympics"], 1968, 1968, "Mexico City", 19.43, -99.13, 20, "Latin America", "Sport",
     "Op-art 'Mexico 68' graphics, the Black Power salute on the podium, Bob Beamon's long jump."),
    ("Apollo 11", "Apollo 11", ["Apollo 11"], 1969, 1969, "Kennedy Space Center, Florida", 28.57, -80.65, 40, "North America", "Space",
     "Saturn V launch, crowds with binoculars on Florida beaches, families gathered round TV sets, astronauts on the Moon."),
    ("Woodstock", "Woodstock", ["Woodstock Music Festival"], 1969, 1969, "Bethel, New York", 41.7, -74.88, 30, "North America", "Celebration",
     "Sea of long-haired hippies in a muddy field, VW buses, fringed jackets, tie-dye and headbands."),
    # 1970s
    ("Munich Olympics", "1972 Summer Olympics", ["1972 Summer Olympics"], 1972, 1972, "Munich", 48.17, 11.55, 15, "Europe", "Sport",
     "Tent-like transparent roof of the Olympiastadion, pastel 'Otl Aicher' signs, the hostage-crisis balcony."),
    ("Car-free Sundays (oil crisis)", "1973 oil crisis", ["Car-Free Sundays in the Netherlands in 1973", "1973 oil crisis"], 1973, 1973, "Netherlands / West Germany", 52.1, 5.1, 300, "Europe", "Politics",
     "Empty motorways with cyclists, pedestrians and horses on the Autobahn, queues at petrol stations."),
    ("Carnation Revolution", "Carnation Revolution", ["Revolução dos Cravos"], 1974, 1974, "Lisbon", 38.72, -9.14, 15, "Europe", "Politics",
     "Soldiers with red carnations in rifle barrels, crowds on tanks, Lisbon trams and old Fiat/VW cars."),
    ("Fall of Saigon", "Fall of Saigon", ["Fall of Saigon"], 1975, 1975, "Saigon (Ho Chi Minh City)", 10.78, 106.7, 20, "Asia", "War",
     "Helicopters on rooftops, a tank crashing the Independence Palace gates, crowds at the US embassy."),
    ("Montreal Olympics", "1976 Summer Olympics", ["1976 Summer Olympics"], 1976, 1976, "Montreal", 45.56, -73.55, 15, "North America", "Sport",
     "Unfinished concrete stadium with a stump of a tower, Nadia Comăneci, 1970s colour film tones."),
    ("Iranian Revolution", "Iranian Revolution", ["Iranian Revolution"], 1978, 1979, "Tehran", 35.69, 51.39, 30, "Middle East & Africa", "Politics",
     "Huge marches with Khomeini portraits, women in black chadors, men with sideburns and flared trousers."),
    # 1980s
    ("Mount St. Helens eruption", "1980 eruption of Mount St. Helens", ["1980 eruption of Mount St. Helens"], 1980, 1980, "Washington State", 46.19, -122.19, 40, "North America", "Disaster",
     "Ash column over a decapitated volcano, flattened forests, ash-covered cars and towns."),
    ("Solidarity strikes in Gdańsk", "Solidarity (Polish trade union)", ["Gdańsk Shipyard Strike of 1980", "August 1980 strikes in Poland"], 1980, 1980, "Gdańsk", 54.37, 18.65, 15, "Europe", "Protest",
     "Shipyard gate with flowers and pictures of the Pope, Lech Wałęsa with a moustache, Fiat 126p cars."),
    ("Wedding of Charles and Diana", "Wedding of Prince Charles and Lady Diana Spencer", ["Wedding of Charles, Prince of Wales, and Lady Diana Spencer"], 1981, 1981, "London", 51.51, -0.1, 15, "Europe", "Celebration",
     "Huge puffy wedding dress, St Paul's Cathedral, Union Jacks, crowds with 1980s perms."),
    ("Los Angeles Olympics", "1984 Summer Olympics", ["1984 Summer Olympics"], 1984, 1984, "Los Angeles", 34.01, -118.29, 30, "North America", "Sport",
     "Pastel 'stars in motion' graphics, Coliseum with the Olympic torch, jetpack at the opening ceremony."),
    ("Chernobyl disaster", "Chernobyl disaster", ["Chernobyl disaster"], 1986, 1986, "Pripyat, Ukraine", 51.39, 30.1, 30, "Europe", "Disaster",
     "Wrecked reactor building, abandoned Soviet panel blocks and a Ferris wheel, workers in protective suits."),
    ("Seoul Olympics", "1988 Summer Olympics", ["1988 Summer Olympics"], 1988, 1988, "Seoul", 37.51, 127.07, 20, "Asia", "Sport",
     "Hodori tiger mascot, a brand-new Seoul of high-rise apartment blocks, Ben Johnson's 100 m."),
    ("Tiananmen Square protests", "1989 Tiananmen Square protests and massacre", ["Tiananmen Square protests of 1989"], 1989, 1989, "Beijing", 39.9, 116.39, 15, "Asia", "Protest",
     "Students with headbands and bicycles, the 'Goddess of Democracy', a man in front of a column of tanks."),
    ("Fall of the Berlin Wall", "Fall of the Berlin Wall", ["Fall and demolition of the Berlin Wall"], 1989, 1989, "Berlin", 52.52, 13.38, 15, "Europe", "Celebration",
     "People dancing on a graffiti-covered wall at the Brandenburg Gate, hammers and chisels, Trabants crossing."),
    ("Velvet Revolution", "Velvet Revolution", ["Velvet Revolution"], 1989, 1989, "Prague", 50.08, 14.43, 20, "Europe", "Protest",
     "Wenceslas Square packed in winter coats, jangling keys, Havel on a balcony, Škoda and Lada cars."),
    # 1990s
    ("German reunification", "German reunification", ["German reunification"], 1990, 1990, "Berlin", 52.52, 13.38, 15, "Europe", "Celebration",
     "Black-red-gold flags at the Reichstag and Brandenburg Gate, fireworks, Trabants and Golfs together."),
    ("Kuwaiti oil fires", "Kuwaiti oil fires", ["Kuwaiti oil fires", "Gulf War"], 1991, 1991, "Kuwait", 29.3, 47.7, 150, "Middle East & Africa", "War",
     "Black smoke columns over the desert, burnt-out vehicles on the Highway of Death, desert camo uniforms."),
    ("Soviet coup attempt", "1991 Soviet coup attempt", ["1991 coup d'état attempt in the Soviet Union"], 1991, 1991, "Moscow", 55.75, 37.62, 20, "Europe", "Politics",
     "Tanks outside the White House parliament, Yeltsin on a tank, barricades of trolleybuses, Russian tricolours."),
    ("Barcelona Olympics", "1992 Summer Olympics", ["1992 Summer Olympics"], 1992, 1992, "Barcelona", 41.36, 2.15, 15, "Europe", "Sport",
     "Montjuïc diving platform over the city, Cobi mascot, the US 'Dream Team', early-90s neon sportswear."),
    ("Los Angeles riots", "1992 Los Angeles riots", ["1992 Los Angeles riots"], 1992, 1992, "Los Angeles", 34.0, -118.3, 30, "North America", "Protest",
     "Burning strip malls, National Guard Humvees, boxy 1980s American cars, baggy clothes."),
    ("Siege of Sarajevo", "Siege of Sarajevo", ["Siege of Sarajevo"], 1992, 1996, "Sarajevo", 43.86, 18.41, 15, "Europe", "War",
     "Shell-pocked tower blocks, 'Sniper Alley', UN white armoured vehicles, people carrying water canisters."),
    ("Kobe earthquake", "Great Hanshin earthquake", ["1995 Great Hanshin-Awaji earthquake"], 1995, 1995, "Kobe", 34.69, 135.19, 20, "Asia", "Disaster",
     "Toppled elevated Hanshin Expressway, collapsed tiled-roof houses, fires in a dense Japanese city."),
    ("Hong Kong handover", "Transfer of sovereignty over Hong Kong", ["Transfer of sovereignty over Hong Kong"], 1997, 1997, "Hong Kong", 22.28, 114.17, 15, "Asia", "Politics",
     "Rainy harbourfront ceremony, Union Jack lowered, PLA trucks crossing the border, fireworks over Victoria Harbour."),
    # 2000s
    ("Sydney Olympics", "2000 Summer Olympics", ["2000 Summer Olympics"], 2000, 2000, "Sydney", -33.85, 151.07, 25, "Oceania", "Sport",
     "Fireworks on the Harbour Bridge, Olympic rings, Cathy Freeman's hooded bodysuit."),
    ("September 11 attacks", "September 11 attacks", ["September 11 attacks"], 2001, 2001, "New York City", 40.71, -74.01, 15, "North America", "Disaster",
     "Smoke from the Twin Towers, dust-covered people in Lower Manhattan, firefighters at Ground Zero."),
    ("Iraq War: fall of Baghdad", "Battle of Baghdad (2003)", ["Firdos Square statue destruction", "Iraq War"], 2003, 2003, "Baghdad", 33.31, 44.42, 20, "Middle East & Africa", "War",
     "Toppling the Saddam statue on Firdos Square, US Humvees and desert-tan uniforms, early digital photos."),
    ("Indian Ocean tsunami", "2004 Indian Ocean earthquake and tsunami", ["Rescue and recovery effort after the 2004 Indian Ocean tsunami", "2004 Indian Ocean tsunami"], 2004, 2004, "Banda Aceh / Thai coast", 5.55, 95.32, 60, "Asia", "Disaster",
     "Debris fields of palm trunks and boats inland, tourists and locals in shorts, flattened coastal towns.", [["Khao Lak, Thailand", 8.64, 98.25], ["Sri Lanka coast", 7.0, 81.8]]),
    ("Hurricane Katrina", "Hurricane Katrina", ["Hurricane Katrina"], 2005, 2005, "New Orleans", 29.95, -90.07, 30, "North America", "Disaster",
     "Flooded streets up to the roofs, people on rooftops, the Superdome, National Guard boats."),
    ("World Cup in Germany", "2006 FIFA World Cup", ["2006 FIFA World Cup"], 2006, 2006, "Berlin / Germany", 52.52, 13.37, 300, "Europe", "Sport",
     "Fan miles in front of big screens, face paint and flags everywhere, 2000s football shirts, compact cameras."),
    ("Beijing Olympics", "2008 Summer Olympics", ["2008 Summer Olympics"], 2008, 2008, "Beijing", 40.0, 116.39, 20, "Asia", "Sport",
     "Bird's Nest stadium and Water Cube, Fuwa mascots, smoggy skies, Usain Bolt."),
    ("Obama's inauguration", "First inauguration of Barack Obama", ["Barack Obama 2009 presidential inauguration"], 2009, 2009, "Washington, D.C.", 38.89, -77.02, 15, "North America", "Politics",
     "Huge winter crowd on the National Mall waving flags, people photographing with point-and-shoots and flip phones."),
    # 2010s
    ("Haiti earthquake", "2010 Haiti earthquake", ["2010 Haiti earthquake"], 2010, 2010, "Port-au-Prince", 18.54, -72.34, 20, "Latin America", "Disaster",
     "Collapsed concrete buildings and the National Palace, tent camps, UN blue helmets."),
    ("Eyjafjallajökull eruption", "2010 eruptions of Eyjafjallajökull", ["2010 eruption series in the Eyjafjallajökull volcanic system", "Air travel disruption after the Eyjafjöll 2010 eruption"], 2010, 2010, "Southern Iceland", 63.63, -19.62, 50, "Europe", "Disaster",
     "Ash plume over a glacier, ash-covered farms; elsewhere stranded passengers sleeping in airports."),
    ("Tōhoku tsunami", "2011 Tōhoku earthquake and tsunami", ["2011 Tōhoku earthquake damage", "2011 Tōhoku earthquake relief by the JSDF"], 2011, 2011, "Northeast Japan", 38.3, 141.1, 150, "Asia", "Disaster",
     "Ships washed into towns, kei cars piled in debris, flattened coastal neighbourhoods, workers in hazmat suits."),
    ("Arab Spring in Tahrir Square", "2011 Egyptian revolution", ["Demonstrations and protests relating to the Egyptian Revolution of 2011 in Tahrir Square", "Egyptian Revolution of 2011"], 2011, 2011, "Cairo", 30.04, 31.24, 15, "Middle East & Africa", "Protest",
     "Packed Tahrir Square with Egyptian flags, people filming with smartphones, army tanks with protesters on them."),
    ("London Olympics", "2012 Summer Olympics", ["2012 Summer Olympics"], 2012, 2012, "London", 51.54, -0.01, 20, "Europe", "Sport",
     "Magenta 2012 logo and wayfinding, the red ArcelorMittal Orbit tower, Usain Bolt, smartphones in the stands."),
    ("Euromaidan", "Euromaidan", ["Euromaidan"], 2013, 2014, "Kyiv", 50.45, 30.52, 15, "Europe", "Protest",
     "Barricades of tyres and snow, smoke and tents on Independence Square, protesters in helmets and EU/Ukraine flags."),
    ("World Cup in Brazil", "2014 FIFA World Cup", ["2014 FIFA World Cup"], 2014, 2014, "Brazil", -22.91, -43.23, 800, "Latin America", "Sport",
     "Yellow shirts, fan fests on Copacabana beach, new stadiums like the Maracanã revamp, selfie sticks."),
    ("Rio Olympics", "2016 Summer Olympics", ["2016 Summer Olympics"], 2016, 2016, "Rio de Janeiro", -22.97, -43.4, 25, "Latin America", "Sport",
     "Green-yellow Rio 2016 branding, Copacabana beach volleyball, smartphones everywhere."),
    ("Notre-Dame fire", "Notre-Dame de Paris fire", ["2019 Notre-Dame de Paris fire"], 2019, 2019, "Paris", 48.85, 2.35, 10, "Europe", "Disaster",
     "The spire burning and falling, crowds on the Seine quays filming on phones, scaffolding on the roof before and after."),
    ("Hong Kong protests", "2019–2020 Hong Kong protests", ["Demonstrations against extradition bill in Hong Kong, 2019"], 2019, 2020, "Hong Kong", 22.3, 114.17, 15, "Asia", "Protest",
     "Black-clad protesters with yellow helmets, umbrellas and gas masks, Lennon walls of sticky notes."),
    # 2020s
    ("COVID-19 lockdowns", "COVID-19 lockdowns", ["COVID-19 pandemic"], 2020, 2021, "Worldwide (Wuhan, Italy, New York…)", 30.59, 114.3, 50, "Asia", "Disaster",
     "Face masks on everyone, empty city streets, floor stickers for distancing, plexiglass screens, testing tents.", [["Lombardy", 45.47, 9.19], ["New York City", 40.73, -73.99], ["London", 51.5, -0.12]]),
    ("George Floyd protests", "George Floyd protests", ["George Floyd protests"], 2020, 2020, "Minneapolis", 44.95, -93.26, 20, "North America", "Protest",
     "Black Lives Matter signs, masked crowds (COVID), burnt police precinct, murals of George Floyd.", [["Washington, D.C.", 38.9, -77.03], ["New York City", 40.73, -73.99]]),
    ("Capitol attack", "January 6 United States Capitol attack", ["2021 storming of the United States Capitol"], 2021, 2021, "Washington, D.C.", 38.89, -77.01, 10, "North America", "Politics",
     "Crowds with Trump flags and red MAGA caps on the Capitol steps, winter jackets, phones filming everything."),
    ("Russian invasion of Ukraine", "Russian invasion of Ukraine", ["2022 Russian invasion of Ukraine"], 2022, 2022, "Kyiv / Ukraine", 50.45, 30.52, 400, "Europe", "War",
     "Destroyed tanks and apartment blocks, refugees with trolley cases at train stations, blue-and-yellow flags."),
    ("Funeral of Elizabeth II", "Death and state funeral of Elizabeth II", ["Funeral of Elizabeth II", "Death of Elizabeth II"], 2022, 2022, "London", 51.5, -0.13, 15, "Europe", "Politics",
     "Gun carriage and the Mall lined with crowds, the miles-long queue along the Thames, black clothes, flowers."),
    ("Turkey–Syria earthquake", "2023 Turkey–Syria earthquakes", ["2023 Kahramanmaraş earthquakes", "Damage of the 2023 Kahramanmaraş earthquakes"], 2023, 2023, "Southern Turkey", 37.0, 37.0, 200, "Middle East & Africa", "Disaster",
     "Pancaked concrete apartment blocks, rescuers in orange and hard hats, snow and tents."),
]

REGIONS = ["Europe", "North America", "Latin America", "Asia", "Middle East & Africa", "Oceania"]
KINDS = ["War", "Disaster", "Politics", "Protest", "Celebration", "Sport", "Space"]


def main():
    items = []
    for row in E:
        n, w, cats, f, t, place, lat, lon, r, g, k, tell = row[:12]
        more = row[12] if len(row) > 12 else []
        assert g in REGIONS and k in KINDS, n
        x = {"n": n, "w": w, "cats": cats, "f": f, "t": t, "place": [place, lat, lon], "r": r, "g": g, "k": k, "tell": tell}
        if more:
            x["places"] = [[place, lat, lon]] + more
        items.append(x)
    items.sort(key=lambda x: (x["f"], x["n"]))
    out = {
        "title": "Events",
        "about": "Famous, much-photographed events from 1900 to today. Photos taken on the day are common in TimeGuessr: "
                 "recognising the event gives you the exact year and the city at once. Only pictures dated to the event's own "
                 "years are used, so memorials and anniversary photos don't teach the wrong year.",
        "regions": REGIONS, "kinds": KINDS, "items": items,
    }
    with open(os.path.join(ROOT, "data", "events.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print(f"events.json: {len(items)} events")


if __name__ == "__main__":
    main()
