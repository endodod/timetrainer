/* TimeTrainer: English / German interface. The English text is the key; a missing German entry falls back to English.
 * The language is picked in the header (stored in the browser); the first visit follows the browser's language.
 * Translated: the interface, mode names and descriptions, questions, results, the Timeline and Map pages.
 * The clue texts in data/*.json carry their German version themselves (tell / tell_de, about / about_de, "de" per decade in eras.json). Names: countries, languages and places below, events, flags and haircuts as n_de in the data. Not translated: names of buildings and devices, picture captions. */
window.I18N = (function () {
  'use strict';
  let lang = 'en';
  try { lang = localStorage.getItem('tt_lang') || ((navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en'); } catch (e) { }
  if (lang !== 'de') lang = 'en';

  const DE = {
    // header, footer
    'Train': 'Training', 'Cheat sheets': 'Spickzettel', 'Progress': 'Fortschritt', 'Timeline': 'Zeitstrahl', 'Map': 'Karte',
    'unofficial fan training tool, not affiliated with TimeGuessr.': 'inoffizielles Fan-Trainingstool, nicht mit TimeGuessr verbunden.',
    'Sources of the menu and cheat-sheet pictures': 'Quellen der Menü- und Spickzettel-Bilder',
    'Pictures load live from Wikimedia Commons, the Library of Congress and Europeana photo archives (click a picture\'s credit for its source and licence). Maps © OpenStreetMap contributors; cheat-sheet map: Natural Earth.':
      'Bilder werden live von Wikimedia Commons, der Library of Congress und Europeana-Fotoarchiven geladen (Klick auf die Bildquelle zeigt Herkunft und Lizenz). Karten © OpenStreetMap-Mitwirkende; Spickzettel-Karte: Natural Earth.',
    'Many Full round photos come from': 'Viele Fotos der Ganzen Runde stammen von',
    'Others are free photos from': 'Weitere sind freie Fotos von',
    '(CC BY-SA 3.0, donor named at each photo).': '(CC BY-SA 3.0, Spender steht bei jedem Foto).',
    'They load directly from PastVu, keep its watermark and link to their PastVu page. The rights stay with their owners.':
      'Sie werden direkt von PastVu geladen, behalten das Wasserzeichen und verlinken auf ihre PastVu-Seite. Die Rechte bleiben bei den Inhabern.',
    'Language': 'Sprache',
    // home
    'Training ground for TimeGuessr': 'Trainingsplatz für TimeGuessr',
    'Read any photo for <em>when</em> and <em>where</em>.': 'Lies jedes Foto: <em>wann</em> und <em>wo</em>.',
    'Picture-first drills for the tells that win rounds: buildings and streets, cars, trams and buses, clothes, landmarks, signs, plates and flags. Every round ends with a <b>💡 Why this date?</b> breakdown, and the pictures you miss come back more often.':
      'Bildübungen für die Merkmale, die Runden gewinnen: Gebäude und Straßen, Autos, Straßenbahnen und Busse, Kleidung, Wahrzeichen, Schilder, Kennzeichen und Flaggen. Jede Runde endet mit einer <b>💡 Warum dieses Jahr?</b>-Erklärung, und Bilder, die du verfehlst, kommen öfter wieder.',
    '🌍 Full round ▶': '🌍 Ganze Runde ▶', 'Date buildings': 'Gebäude datieren', '📍 Pin landmarks': '📍 Wahrzeichen verorten',
    'Playing 2v2? Open a mode, press <b>Challenge link</b> and send it: you both get the same rounds.':
      'Ihr spielt 2v2? Modus öffnen, <b>Challenge-Link</b> drücken und schicken: ihr bekommt beide dieselben Runden.',
    'rounds played': 'Runden gespielt', 'average points': 'Punkte im Schnitt', 'spot on': 'Volltreffer', 'games finished': 'Spiele beendet', 'Progress →': 'Fortschritt →',
    '{n} rounds': '{n} Runden', 'Not played yet': 'Noch nicht gespielt',
    '📅 Timeline: cars, hair, clothes & military by decade': '📅 Zeitstrahl: Autos, Frisuren, Kleidung & Militär nach Jahrzehnt',
    '🏙️ Places: tell look-alike cities apart': '🏙️ Orte: ähnliche Städte unterscheiden', 'Places': 'Orte', '🏙️ Places': '🏙️ Orte', 'Facts': 'Fakten', '💡 Facts': '💡 Fakten',
    'How to tell them apart': 'So unterscheidest du sie', 'Filter… (e.g. trams, tiles, left)': 'Filtern… (z. B. Straßenbahn, Fliesen, Linksverkehr)',
    '🗺️ Map: flags, domains & languages': '🗺️ Karte: Flaggen, Domains & Sprachen',
    'Everything': 'Alles',
    // missed-photos pile
    '📌 {n} missed photo to replay': '📌 {n} verpasstes Foto zum Wiederholen', '📌 {n} missed photos to replay': '📌 {n} verpasste Fotos zum Wiederholen',
    'The Full round and Era mix photos you got wrong. Get one right and it leaves the pile.': 'Die Fotos aus Ganze Runde und Epochen-Mix, die du falsch hattest. Richtig beantwortet verlässt eins den Stapel.',
    'Replay ▶': 'Wiederholen ▶',
    // mode page
    'Photos': 'Fotos', 'Question': 'Frage', 'Focus': 'Fokus', 'Rounds': 'Runden', 'Timer': 'Timer', 'All': 'Alle', 'Off': 'Aus',
    'Start ▶': 'Start ▶', '🔗 Challenge link': '🔗 Challenge-Link',
    'Your pile': 'Dein Stapel', 'Empty the pile': 'Stapel leeren', 'Your pile is empty': 'Dein Stapel ist leer',
    'Photos you score badly on in Full round or Era mix land here.': 'Fotos, bei denen du in Ganze Runde oder Epochen-Mix schlecht abschneidest, landen hier.',
    'Replay the ones you got wrong ▶': 'Die falschen nochmal spielen ▶',
    'Your record': 'Deine Bilanz', 'avg': 'Ø', '{n} rounds · {p}% spot on': '{n} Runden · {p}% Volltreffer', 'Weak spots: ': 'Schwachstellen: ',
    'Study': 'Lernen', '🖼️ Learn gallery': '🖼️ Lerngalerie', 'Every picture with its tells': 'Jedes Bild mit seinen Merkmalen',
    '📋 Cheat sheet': '📋 Spickzettel', 'Tell similar languages apart': 'Ähnliche Sprachen unterscheiden', 'Decade by decade: cars, clothes, buildings…': 'Jahrzehnt für Jahrzehnt: Autos, Kleidung, Gebäude…',
    '🏠 Everyday buildings': '🏠 Alltagsgebäude', 'Homes, apartments and streets by region': 'Häuser, Wohnungen und Straßen nach Region',
    'Remove every photo from your missed-photos pile?': 'Alle Fotos aus deinem Stapel entfernen?',
    'Challenge link copied: send it to your teammate': 'Challenge-Link kopiert: schick ihn deinem Teamkollegen',
    'Copied to clipboard': 'In die Zwischenablage kopiert', 'Copied': 'Kopiert',
    // play
    'Developing the next picture…': 'Das nächste Bild wird entwickelt…', "Couldn't load pictures": 'Bilder konnten nicht geladen werden',
    'The picture archives (Wikimedia Commons, Library of Congress, Europeana) are not answering right now (busy or rate-limited). Wait a minute and try again.':
      'Die Bildarchive (Wikimedia Commons, Library of Congress, Europeana) antworten gerade nicht (ausgelastet oder begrenzt). Warte eine Minute und versuche es erneut.',
    'No usable picture was found for these settings.': 'Für diese Einstellungen wurde kein brauchbares Bild gefunden.',
    'If it keeps happening, check your connection or whether an ad/privacy blocker blocks wikimedia.org, loc.gov or europeana.eu.':
      'Wenn das öfter passiert, prüfe deine Verbindung oder ob ein Werbe-/Privatsphäre-Blocker wikimedia.org, loc.gov oder europeana.eu blockiert.',
    'Try again': 'Nochmal versuchen', 'Back': 'Zurück', 'Home': 'Start',
    'Round {r}': 'Runde {r}', 'pts': 'Pkt', 'challenge': 'Challenge',
    'drag the scale': 'Skala ziehen', 'Lock in': 'Festlegen', 'drag the scale · drop a pin': 'Skala ziehen · Pin setzen',
    '📍 Tap the map to drop your pin': '📍 Tippe auf die Karte, um deinen Pin zu setzen',
    'The map could not load (is cdnjs or the map tile server blocked?).': 'Die Karte konnte nicht laden (sind cdnjs oder der Kartenserver blockiert?).',
    'Pick another question type for this mode.': 'Wähle einen anderen Fragetyp für diesen Modus.',
    'No pin yet': 'Noch kein Pin', 'Guess': 'Raten', 'e.g. Norwegian, Thai…': 'z. B. Norwegisch, Thai…',
    'Tap an answer': 'Tippe eine Antwort', ' · or press ': ' · oder drücke ',
    '📍 Pin dropped · drag it to adjust': '📍 Pin gesetzt · zum Anpassen ziehen',
    'Picture {i} of {n}': 'Bild {i} von {n}', 'Tap outside the picture to go back.': 'Tippe neben das Bild, um zurückzugehen.',
    'Spot on: <b>{v}</b>': 'Volltreffer: <b>{v}</b>', 'You said <b>{v}</b>, {n} year off': 'Du sagtest <b>{v}</b>, {n} Jahr daneben', 'You said <b>{v}</b>, {n} years off': 'Du sagtest <b>{v}</b>, {n} Jahre daneben',
    'No pin dropped': 'Kein Pin gesetzt', 'Spot on: <b>{d}</b> from {p}': 'Volltreffer: <b>{d}</b> entfernt ({p})', '<b>{d}</b> from {p}': '<b>{d}</b> entfernt ({p})',
    ', {n} off': ', {n} daneben', ', spot on': ', Volltreffer', ' (in the country)': ' (im Land)', 'no pin': 'kein Pin', 'under 1 km': 'unter 1 km',
    'Correct!': 'Richtig!', 'No answer': 'Keine Antwort', 'Not quite': 'Nicht ganz', "⏱ Time's up. ": '⏱ Zeit um. ',
    'How to tell:': 'Daran erkennst du es:', 'Why? See the answer ↓': 'Warum? Zur Antwort ↓', 'Results': 'Ergebnis', 'Next': 'Weiter', 'The answer': 'Die Antwort', 'Quit game': 'Spiel beenden',
    'Nothing to replay': 'Nichts zu wiederholen',
    // questions
    'When was this model launched?': 'Wann kam dieses Modell auf den Markt?', 'Which year is this outfit from?': 'Aus welchem Jahr ist dieses Outfit?',
    'Which language is this? Type it': 'Welche Sprache ist das? Tippe sie ein', 'Which language is this?': 'Welche Sprache ist das?',
    'Where is this plate from? Pin the country': 'Woher ist dieses Kennzeichen? Markiere das Land', 'Which country is this plate from?': 'Aus welchem Land ist dieses Kennzeichen?',
    'Where is this?': 'Wo ist das?', 'When was this completed?': 'Wann wurde das fertiggestellt?', 'Where is this building?': 'Wo steht dieses Gebäude?',
    'Which country did this person lead or come from?': 'Welches Land hat diese Person regiert oder woher stammt sie?',
    'When was this person in power (or at their most famous)?': 'Wann war diese Person an der Macht (oder am berühmtesten)?', 'Who is this?': 'Wer ist das?',
    'Where did this happen? Pin it on the map': 'Wo ist das passiert? Markiere es auf der Karte', 'When was this?': 'Wann war das?', 'Which event is this?': 'Welches Ereignis ist das?',
    'When did this first come out?': 'Wann kam das zuerst heraus?', 'What is this?': 'Was ist das?',
    'Look for:': 'Achte auf:', 'Why it dates:': 'Warum es datiert:', 'Don\'t confuse:': 'Nicht verwechseln:', 'This picture:': 'Dieses Bild:',
    'Unique:': 'Nur hier:', 'Giveaways:': 'Typische Wörter:', 'vs. others:': 'Im Vergleich:', 'Now:': 'Heute:',
    'When was this haircut in fashion?': 'Wann war diese Frisur in Mode?', 'What is this haircut called?': 'Wie heißt diese Frisur?',
    'Which country is this website from? Pin it on the map': 'Aus welchem Land ist diese Website? Markiere es auf der Karte',
    'Which country does this web address point to?': 'Auf welches Land verweist diese Webadresse?',
    'When was this flag in use?': 'Wann war diese Flagge in Gebrauch?', 'Whose flag was this?': 'Wessen Flagge war das?',
    'Where is this flag flown? Pin the country': 'Wo weht diese Flagge? Markiere das Land', 'Whose flag is this?': 'Wessen Flagge ist das?',
    'Which year is this photo from?': 'Aus welchem Jahr ist dieses Foto?', 'Which year are these photos from?': 'Aus welchem Jahr sind diese Fotos?',
    'When and where was this photo taken?': 'Wann und wo wurde dieses Foto aufgenommen?',
    'All four photos are from the same year. Which year?': 'Alle vier Fotos stammen aus demselben Jahr. Aus welchem?',
    'Which country is this road from? Pin it on the map': 'In welchem Land ist diese Straße? Markiere es auf der Karte', 'Which country is this from?': 'Aus welchem Land ist das?', 'Wikipedia fashion articles': 'Wikipedia-Modeartikel',
    'Where are houses like this?': 'Wo auf der Welt stehen solche Häuser?', 'Where are buildings like this?': 'Wo auf der Welt stehen solche Gebäude?', 'Where are streets like this?': 'Wo auf der Welt gibt es solche Straßen?',
    'Finish': 'Beenden', 'Finish and see the results': 'Beenden und Ergebnis zeigen', 'Click a round to see its picture and explanation again.': 'Klicke auf eine Runde, um Bild und Erklärung nochmal zu sehen.',
    'no images': 'keine Bilder', 'today': 'heute', 'Bigger map': 'Größere Karte', 'Smaller map': 'Kleinere Karte',
    // results
    'of {n}': 'von {n}', '{s} of {n} spot on · {p}% of the maximum': '{s} von {n} Volltreffer · {p}% vom Maximum',
    'Play again ▶': 'Nochmal spielen ▶', 'Copy result': 'Ergebnis kopieren', 'Settings': 'Einstellungen', 'Cheat sheet': 'Spickzettel',
    'Ranked-ready': 'Bereit für Ranked', 'Solid round': 'Solide Runde', 'Getting there': 'Wird schon', 'Keep training': 'Weiter trainieren',
    // stats
    'Your training': 'Dein Training', 'Train ▶': 'Trainieren ▶', 'Weak spots': 'Schwachstellen', '(come up more often)': '(kommen öfter dran)',
    'No weak spots right now.': 'Gerade keine Schwachstellen.', 'No rounds played yet.': 'Noch keine Runden gespielt.', 'Start training ▶': 'Training starten ▶',
    'Recent games': 'Letzte Spiele', 'Reset progress': 'Fortschritt zurücksetzen', 'Clear image cache ({n})': 'Bild-Cache leeren ({n})',
    'Reset all progress, including your missed-photos pile?': 'Gesamten Fortschritt zurücksetzen, einschließlich des Stapels verpasster Fotos?', 'Image cache cleared': 'Bild-Cache geleert',
    // sheets, learn
    'Learn gallery': 'Lerngalerie', 'Print': 'Drucken', 'Nothing matches.': 'Keine Treffer.', 'Filter…': 'Filtern…',
    // filters
    'Famous': 'Berühmt', 'Faces and landmarks that give away the year and the place': 'Gesichter und Wahrzeichen, die Jahr und Ort verraten', 'Get the year from clothes, hair, gadgets and the whole picture': 'Das Jahr aus Kleidung, Haaren, Geräten und dem ganzen Bild lesen',
    '💡 Facts: roads, plates, flags & more': '💡 Fakten: Straßen, Kennzeichen, Flaggen & mehr',
    'Script': 'Schrift', 'Give-away letters': 'Verräterische Buchstaben', 'Example words': 'Beispielwörter', 'On signs': 'Auf Schildern', 'No example words for this language yet.': 'Für diese Sprache gibt es noch keine Beispielwörter.',
    'Must know (Stalin, Churchill, JFK…)': 'Muss man kennen (Stalin, Churchill, JFK…)', 'US presidents': 'US-Präsidenten', 'Must know (D-Day, Berlin Wall, 9/11…)': 'Muss man kennen (D-Day, Mauer, 9/11…)',
    'Must know': 'Muss man kennen', 'The tells that come up in almost every round': 'Hinweise, die in fast jeder Runde vorkommen', 'People': 'Menschen', 'Faces, clothes and hair date a photo to a few years': 'Gesichter, Kleidung und Haare datieren ein Foto auf wenige Jahre',
    'Places': 'Orte', 'Pin the country and the city': 'Land und Stadt finden', 'Dating': 'Datieren', 'Get the year from the whole picture': 'Das Jahr aus dem ganzen Bild lesen', 'The real thing': 'Wie im echten Spiel',
    '⭐ Must-know people': '⭐ Wichtige Personen', '⭐ Must-know events': '⭐ Wichtige Ereignisse', 'Click and drag a strand to move through time.': 'Einen Strang anklicken und ziehen, um durch die Zeit zu gehen.',
    '🚩 Report picture': '🚩 Bild melden', '🚩 Reported': '🚩 Gemeldet', 'Send report': 'Meldung senden', 'Cancel': 'Abbrechen', 'Which picture?': 'Welches Bild?', 'All of them': 'Alle',
    "Doesn't fit this game mode": 'Passt nicht zu diesem Modus', "Doesn't show what it should": 'Zeigt nicht, was es soll', 'Wrong year': 'Falsches Jahr', 'Wrong location': 'Falscher Ort', 'Something else': 'Etwas anderes',
    'Details (optional)': 'Details (optional)', 'e.g. the photo is from 1975, not 1962': 'z. B. das Foto ist von 1975, nicht 1962',
    'Tell us what is wrong. The picture is hidden for you right away, and a GitHub issue opens with the details filled in so it can be fixed for everyone.': 'Was stimmt nicht? Das Bild wird für dich sofort ausgeblendet, und ein vorausgefülltes GitHub-Issue öffnet sich, damit es für alle korrigiert werden kann.',
    "Thanks! The picture won't come up again for you.": 'Danke! Das Bild kommt bei dir nicht mehr vor.',
    'Names in English. Click for local names': 'Namen auf Englisch. Klicken für Landessprache', 'Local names. Click for English names': 'Namen in Landessprache. Klicken für Englisch',
    'All decades': 'Alle Jahrzehnte', 'All eras': 'Alle Epochen', 'All events': 'Alle Ereignisse', 'All gadgets': 'Alle Geräte', 'All styles': 'Alle Frisuren',
    'All vehicles': 'Alle Fahrzeuge', 'Everyone': 'Alle', 'Everything': 'Alles', 'Whole world': 'Ganze Welt', '2000–today': '2000–heute',
    'Europe': 'Europa', 'Americas': 'Amerika', 'Asia & Oceania': 'Asien & Ozeanien', 'Africa & Middle East': 'Afrika & Naher Osten', 'Asia': 'Asien', 'Africa': 'Afrika',
    'North America': 'Nordamerika', 'Latin America': 'Lateinamerika', 'Oceania': 'Ozeanien', 'Middle East': 'Naher Osten', 'Women': 'Frauen', 'Men': 'Männer', 'Beards & moustaches': 'Bärte & Schnurrbärte',
    // timeline
    'Quick glance': 'Auf einen Blick', 'Classic example per decade': 'Klassisches Beispiel pro Jahrzehnt',
    'Delay by region': 'Verzögerung nach Region', 'years behind the trend (estimate)': 'Jahre hinter dem Trend (Schätzung)',
    'Rough estimate: how many years a look reaches the street later than where it started. In a photo, the newest thing you see still gives the earliest possible year.':
      'Grobe Schätzung: wie viele Jahre ein Look später auf der Straße ankommt als dort, wo er begann. Im Foto gibt das Neueste, das du siehst, trotzdem das frühestmögliche Jahr.',
    'Uniform': 'Uniform', 'Helmet': 'Helm', 'Rifle': 'Gewehr', 'Truck': 'Lkw', 'Beard': 'Bart', "Women's clothes": 'Frauenkleidung', "Men's clothes": 'Männerkleidung', "Women's accessory": 'Frauen-Accessoire', "Men's accessory": 'Männer-Accessoire', 'Scroll over a strand to move through time.': 'Scrolle über einem Strahl, um durch die Zeit zu wandern.',
    'Old': 'Früher', 'Today': 'Heute', 'Click a picture to see it big.': 'Klicke ein Bild, um es groß zu sehen.',
    '👗 Clothes': '👗 Kleidung', '🚗 Cars': '🚗 Autos', '👗 Clothes: decade by decade': '👗 Kleidung: Jahrzehnt für Jahrzehnt', '🚗 Cars: decade by decade': '🚗 Autos: Jahrzehnt für Jahrzehnt', '📱 Technology': '📱 Technik', '📱 Technology: decade by decade': '📱 Technik: Jahrzehnt für Jahrzehnt', 'More devices from these years': 'Weitere Geräte aus diesen Jahren', 'Tap a decade for pictures and details.': 'Tippe auf ein Jahrzehnt für Bilder und Details.', 'Every decade in detail': 'Jedes Jahrzehnt im Detail', 'Decade': 'Jahrzehnt', 'Back to the table': 'Zurück zur Tabelle', 'More detail ▶': 'Mehr Details ▶', 'More cars from these years': 'Weitere Autos aus diesen Jahren',
    '📅 Timeline': '📅 Zeitstrahl', '🗺️ Map': '🗺️ Karte',
    'Jump to': 'Springe zu', 'Show all three': 'Alle drei zeigen',
    // map
    'Flags, domain endings and languages of {n} countries. Search by country, domain ending or language; markers on the map are coloured by main language.':
      'Flaggen, Domainendungen und Sprachen von {n} Ländern. Suche nach Land, Domainendung oder Sprache; die Markierungen auf der Karte sind nach Hauptsprache eingefärbt.',
    'Search: country, .de, Spanish…': 'Suche: Land, .de, Spanisch…', 'Show on map': 'Auf der Karte zeigen',
    'Languages shared by several countries': 'Sprachen, die mehrere Länder teilen', 'only in one country here': 'hier nur in einem Land',
    'Main language': 'Hauptsprache', 'Domain': 'Domain', 'Flag': 'Flagge', 'Country': 'Land', 'Languages': 'Sprachen',
    'Flags, domain endings and languages of {n} countries. Search by country, domain ending or language.': 'Flaggen, Domainendungen und Sprachen von {n} Ländern. Suche nach Land, Domainendung oder Sprache.',
    'Flags in the country': 'Flaggen im Land', 'Countries by language': 'Länder nach Sprache', 'Loading the map…': 'Karte wird geladen…',
    'Every language spoken in two or more countries has its own colour; countries with several of them are striped. Grey: a language of only one country. Click a language to show every country where it is spoken.': 'Jede Sprache, die in mindestens zwei Ländern gesprochen wird, hat ihre eigene Farbe; Länder mit mehreren davon sind gestreift. Grau: Sprache nur eines Landes. Klicke eine Sprache, um alle Länder zu zeigen, in denen sie gesprochen wird.',
    'only in one country': 'nur in einem Land', 'Map data': 'Kartendaten',
    'Every country is filled with its flag; small ones show a little flag that grows as you zoom in. Search a country to fly to it, or click one for details.': 'Jedes Land ist mit seiner Flagge gefüllt; kleine Länder zeigen eine kleine Flagge, die beim Hineinzoomen wächst. Suche ein Land, um hinzufliegen, oder klicke eines für Details an.',
    '{n} countries': '{n} Länder', 'Clear': 'Löschen', 'Marker colour = main language. Click a language to show only its countries.':
      'Markierungsfarbe = Hauptsprache. Klicke eine Sprache, um nur ihre Länder zu zeigen.',
    // explanations after a round, learn galleries, focus menus
    '{d}s': '{d}er', 'Right language, but which variant? It\'s <b>{l}</b>': 'Richtige Sprache, aber welche Variante? Es ist <b>{l}</b>', 'Close: {l} is in the same family': 'Knapp: {l} gehört zur selben Familie',
    'Not {l}': 'Nicht {l}', '"{l}" isn\'t it': '„{l}“ ist es nicht', ' and ': ' und ', ' and again ': ' und wieder ', ' or ': ' oder ', 'When it was introduced:': 'Als es eingeführt wurde:', '{d}s instead?': 'Oder doch {d}er?',
    'Why {y}?': 'Warum {y}?', 'Learn the {d}s': 'So erkennst du die {d}er', 'Telling it apart from the neighbours': 'Unterschied zu den Nachbarjahrzehnten', 'built': 'gebaut',
    'A photo showing it can\'t be older than {y}.': 'Ein Foto davon kann nicht älter sein als {y}.', 'This type was built {r}.': 'Dieser Typ wurde {r} gebaut.', 'mainly built': 'hauptsächlich gebaut',
    'In a street photo these buildings mean {y} or later; they stand for a century, so check cars and people for the real year.': 'Auf einem Straßenfoto heißen diese Gebäude {y} oder später; sie stehen ein Jahrhundert lang, achte für das genaue Jahr also auf Autos und Menschen.',
    'Peak of this building type:': 'Blütezeit dieses Gebäudetyps:',
    'Recognise the event and you have the year and the city in one go. Crowds, uniforms, cars and banners around it confirm the date.': 'Wer das Ereignis erkennt, hat Jahr und Stadt auf einmal. Menschenmengen, Uniformen, Autos und Transparente bestätigen das Datum.',
    'The world in {y}:': 'Die Welt im Jahr {y}:', 'The world then:': 'Die Welt damals:', 'Its time:': 'Die Zeit dazu:', 'Their time:': 'Die Zeit der Person:', 'Domain ending': 'Domainendung', 'flag in use': 'Flagge in Gebrauch',
    'In a photo this flag means {r}.': 'Auf einem Foto heißt diese Flagge {r}.', '{y} or earlier': '{y} oder früher', '📍 where the photo was taken': '📍 Aufnahmeort',
    'no exact spot on file: a pin within {n} km of the centre counts as spot on': 'kein genauer Ort bekannt: ein Pin im Umkreis von {n} km um die Mitte zählt als Volltreffer',
    'Scored like TimeGuessr: the year is worth 5,000 (about 4,500 at 4 years off, 2,500 at 12, 1,000 at 24) and the place 5,000 (about 4,600 at 100 km, 3,000 at 1,000 km, 1,750 at 2,000 km).': 'Punkte wie bei TimeGuessr: Das Jahr zählt 5.000 (etwa 4.500 bei 4 Jahren daneben, 2.500 bei 12, 1.000 bei 24) und der Ort 5.000 (etwa 4.600 bei 100 km, 3.000 bei 1.000 km, 1.750 bei 2.000 km).',
    'all four pictures': 'alle vier Bilder', '📌 Last time you said <b>{y}</b>': '📌 Letztes Mal sagtest du <b>{y}</b>', ' ({n} off)': ' ({n} daneben)', ', {d} away': ', {d} entfernt', ' · missed {n} times': ' · {n}-mal verpasst',
    'In a street photo this car means the picture is from {y} or later; cars stay on the road for decades.': 'Auf einem Straßenfoto heißt dieses Auto: Das Bild ist von {y} oder später; Autos fahren jahrzehntelang.',
    ' (typed)': ' (getippt)', 'image year': 'Bild von', ' (where)': ' (wo)', ' (when)': ' (wann)', ' (year)': ' (Jahr)', ' (ending)': ' (Endung)',
    'Completed {y}, destroyed {g}. Once you know the place, the landmark also dates the photo: {y} or later and before {g}.': 'Fertiggestellt {y}, zerstört {g}. Kennst du den Ort, datiert das Wahrzeichen auch das Foto: {y} oder später und vor {g}.',
    'Completed {y}. Once you know the place, the landmark also dates the photo: {y} or later.': 'Fertiggestellt {y}. Kennst du den Ort, datiert das Wahrzeichen auch das Foto: {y} oder später.',
    'completed {y}, destroyed {g}': 'fertiggestellt {y}, zerstört {g}', 'completed {y}': 'fertiggestellt {y}',
    'In a photo it sets the floor: the picture is from {y} or later and from before {g}.': 'Auf einem Foto ist es die Untergrenze: Das Bild ist von {y} oder später und von vor {g}.',
    'In a photo it sets the floor: the picture is from {y} or later.': 'Auf einem Foto ist es die Untergrenze: Das Bild ist von {y} oder später.',
    'Look out for cranes: a half-built tower dates the photo to the construction years.': 'Achte auf Kräne: Ein halbfertiger Turm datiert das Foto auf die Bauzeit.',
    'A photo of them in public, or their portrait on a wall, usually means {r} in {p}.': 'Ein Foto der Person in der Öffentlichkeit oder ihr Porträt an einer Wand heißt meist: {r}, {p}.', 'first on sale': 'im Verkauf ab',
    'in fashion': 'in Mode',
    'People keep a haircut for years after it peaks, and older people keep the styles of their youth: date a photo by the newest hairstyle in it, on the youngest people.': 'Viele behalten eine Frisur noch Jahre nach ihrem Höhepunkt, und Ältere behalten den Stil ihrer Jugend: Datiere ein Foto nach der neuesten Frisur bei den jüngsten Menschen.',
    'Website ending for': 'Domainendung für', '{c} flag': 'Flagge: {c}', ' · {n} in the pile)': ' · {n} im Stapel)', 'no image': 'kein Bild',
    'No pictures found (Wikimedia may be busy; try again later).': 'Keine Bilder gefunden (Wikimedia ist vielleicht überlastet; versuche es später nochmal).', 'Show all {n} ▾': 'Alle {n} zeigen ▾',
    'Every picture below is filed under its exact year on Wikimedia Commons. Click one for the explanation.': 'Jedes Bild hier ist auf Wikimedia Commons unter seinem genauen Jahr einsortiert. Klicke eins für die Erklärung.',
    'Loading {y}…': '{y} wird geladen…', 'Loading…': 'Wird geladen…', 'Every place in this mode. Tap a dot for its name.': 'Alle Orte dieses Modus. Tippe auf einen Punkt für den Namen.', 'Car gallery': 'Autogalerie',
    'Sorted by launch year. Hover or tap a card for the tell.': 'Nach Erscheinungsjahr sortiert. Zeige oder tippe auf eine Karte für das Merkmal.', 'Landmarks': 'Wahrzeichen',
    'A photo showing it is from {y} or later and before {g}.': 'Ein Foto davon ist von {y} oder später und von vor {g}.', 'A photo showing it is from {y} or later.': 'Ein Foto davon ist von {y} oder später.',
    'Click any picture for the explanation.': 'Klicke ein Bild für die Erklärung.', 'Events': 'Ereignisse', 'Tech & gadgets': 'Technik & Geräte', 'Domain endings': 'Domainendungen', 'also': 'auch', 'Flags': 'Flaggen',
    'Old flags': 'Alte Flaggen', 'Old flags that date a photo': 'Alte Flaggen, die ein Foto datieren', 'Haircuts': 'Frisuren', 'Fashion year by year': 'Mode Jahr für Jahr', 'Famous buildings by style': 'Berühmte Gebäude nach Stil',
    'Everyday buildings': 'Alltagsgebäude', 'More {s} from Wikimedia Commons': 'Mehr von Wikimedia Commons: {s}', 'Road signs & traffic by country': 'Verkehrsschilder & Straßen nach Land',
    'Plates by country': 'Kennzeichen nach Land', 'Languages & scripts': 'Sprachen & Schriften', '🏛️ Famous buildings & styles': '🏛️ Berühmte Gebäude & Stile',
    '🏠 Everyday homes, apartments & streets': '🏠 Häuser, Wohnungen & Straßen im Alltag', '📷 Photo': '📷 Foto', '🧍 People & clothes': '🧍 Menschen & Kleidung', '🛣️ Street': '🛣️ Straße', '📱 Tech': '📱 Technik',
    '🏛️ Buildings': '🏛️ Gebäude', '📜 History': '📜 Geschichte',
    'No Full round photos in your pile right now. Photos you score badly on in Full round land here.': 'Gerade sind keine Fotos aus Ganze Runde in deinem Stapel. Fotos, bei denen du dort schlecht abschneidest, landen hier.',
    'No Era mix photos in your pile right now. Photos you score badly on in Era mix land here.': 'Gerade sind keine Fotos aus Epochen-Mix in deinem Stapel. Fotos, bei denen du dort schlecht abschneidest, landen hier.',
    'Play a Full round ▶': 'Ganze Runde spielen ▶', 'Play Era mix ▶': 'Epochen-Mix spielen ▶', 'Middle East & Africa': 'Naher Osten & Afrika', 'UK & Ireland': 'Großbritannien & Irland',
    'Western & Northern Europe': 'West- & Nordeuropa', 'Southern Europe': 'Südeuropa', 'Eastern Bloc': 'Ostblock', 'South Asia': 'Südasien', 'East Asia': 'Ostasien', 'Southeast Asia': 'Südostasien',
    'Spanish / Portuguese (Spain vs Latin America, Portugal vs Brazil)': 'Spanisch / Portugiesisch (Spanien vs. Lateinamerika, Portugal vs. Brasilien)', 'Romance languages': 'Romanische Sprachen', 'Nordic': 'Nordisch',
    'Baltic & Finnic': 'Baltisch & Finnisch', 'Cyrillic & Greek': 'Kyrillisch & Griechisch', 'Central & Eastern Europe (Latin script)': 'Mittel- & Osteuropa (lateinische Schrift)', 'Middle East & Caucasus': 'Naher Osten & Kaukasus',
    'Leader': 'Politik', 'Leaders': 'Staats- und Regierungschefs', 'Royal': 'Königshaus', 'Revolutionary': 'Revolution', 'Revolutionaries': 'Revolutionäre', 'Icon': 'Ikone', 'Icons': 'Ikonen', 'War': 'Krieg',
    'Disaster': 'Katastrophe', 'Politics': 'Politik', 'Celebration': 'Feier', 'Space': 'Raumfahrt', 'Phones': 'Telefone', 'Cameras': 'Kameras', 'Sound & video': 'Ton & Video', 'Computers & games': 'Computer & Spiele',
    'Street & everyday': 'Straße & Alltag', '1900–1945 styles': 'Stile 1900–1945', '1945–1980 styles': 'Stile 1945–1980', '1980–today styles': 'Stile 1980–heute', 'Beaux-Arts & early skyscrapers': 'Beaux-Arts & frühe Wolkenkratzer',
    'Art Nouveau / Jugendstil': 'Jugendstil / Art nouveau', 'Expressionism & Amsterdam School': 'Expressionismus & Amsterdamer Schule', 'Art Deco': 'Art déco', 'Bauhaus & early Modernism': 'Bauhaus & frühe Moderne',
    'Streamline Moderne': 'Stromlinien-Moderne', 'Totalitarian classicism': 'Totalitärer Klassizismus', 'International Style & mid-century modern': 'Internationaler Stil & Nachkriegsmoderne', 'Brutalism': 'Brutalismus',
    'Prefab panel housing': 'Plattenbau', 'High-tech': 'High-Tech-Architektur', 'Postmodernism': 'Postmoderne', 'Deconstructivism': 'Dekonstruktivismus', 'Neo-futurism & parametric': 'Neofuturismus & Parametrismus',
    'Supertalls & green architecture': 'Superwolkenkratzer & grüne Architektur', 'Latin': 'Lateinisch', 'Cyrillic': 'Kyrillisch', 'Cyrillic (Latin being introduced)': 'Kyrillisch (Umstellung auf Lateinisch läuft)',
    'Greek': 'Griechisch', 'Hanzi (simplified)': 'Hanzi (vereinfacht)', 'Hanzi (traditional)': 'Hanzi (traditionell)', 'Myanmar': 'Birmanisch', 'Bengali': 'Bengalisch', 'Sinhala': 'Singhalesisch',
    'Arabic (Nastaliq)': 'Arabisch (Nastaliq)', 'Arabic': 'Arabisch', 'Arabic (Persian)': 'Arabisch (persisch)', 'Hebrew': 'Hebräisch', 'Georgian (Mkhedruli)': 'Georgisch (Mchedruli)', 'Armenian': 'Armenisch'
  };
  // Mode names, descriptions and question types.
  const MODES_DE = {
    review: { title: 'Verpasste Fotos', blurb: 'Die Fotos aus Ganze Runde und Epochen-Mix, bei denen du schlecht warst. Richtig (oder nah dran) und es verlässt den Stapel; wieder daneben und es kommt öfter.', types: { round: 'Ganze-Runde-Fotos (Jahr + Ort)', era: 'Epochen-Mix-Fotos (nur Jahr)' } },
    round: { title: 'Ganze Runde', blurb: 'Das echte Spiel: ein Alltagsfoto von irgendwo auf der Welt, 1900 bis heute. Jedes Foto wurde vorher geprüft: Es enthält Hinweise auf Jahr und Ort. Fotos bis 2000 stammen meist von PastVu (pastvu.com) und Fortepan (fortepan.hu), spätere von Wikimedia Commons. Rate das Jahr UND setze einen Pin, gewertet wie bei TimeGuessr (bis zu 5.000 + 5.000 pro Runde).', types: { full: 'Jahr + Ort (TimeGuessr-Wertung)' } },
    cars: { title: 'Autos', blurb: 'Wann kam dieses Modell heraus? In Straßenszenen bestimmt das neueste Auto das frühestmögliche Jahr.', types: { year: 'Baujahr (Schieberegler)' } },
    outfits: { title: 'Outfits', blurb: 'Rate das Jahr anhand von Kleidung, Frisur und Fotostil. Modebilder nach Jahrzehnt.', types: { mix: 'Gemischt: beide Bildsätze', year: 'Genaues Jahr (tausende datierte Commons-Bilder)', articles: 'Klassischer Satz (Wikipedia-Modeartikel)' } },
    languages: { title: 'Sprachen', blurb: 'Lies die Schilder und nenne die Sprache: Spanien vs. Lateinamerika, Portugal vs. Brasilien, Nordisch, Kyrillisch, Osteuropa, Asien…', types: { mix: 'Gemischt: wählen & tippen', lang: 'Welche Sprache? (4 Optionen)', type: 'Sprachnamen tippen (ohne Optionen)' } },
    plates: { title: 'Kennzeichen', blurb: 'Aus welchem Land ist dieses Kennzeichen? Nenne es oder markiere es auf der Karte. Aktuelle und historische Kennzeichen von Wikipedia.', types: { mix: 'Gemischt: Optionen & Karte', country: 'Welches Land? (4 Optionen)', where: 'Woher? (Land auf der Karte markieren)' } },
    landmarks: { title: 'Wahrzeichen', blurb: 'Wo auf der Welt ist das? Setze einen Pin für Türme, Brücken und Skylines oder datiere sie: ein Wahrzeichen bestimmt das frühestmögliche Jahr.', types: { mix: 'Gemischt: Karte & Jahr', where: 'Wo ist das? (auf der Karte markieren)', year: 'Baujahr (Schieberegler)' } },
    architecture: { title: 'Architektur', blurb: 'Wo auf der Welt ist das? Markiere berühmte Gebäude auf der Karte und ordne die Alltagsstraßen im Hintergrund der meisten Runden zu: Reihenhäuser, Mietskasernen, Plattenbauten, Shophouses, Favelas, Vororte, Hochhaussiedlungen…', types: { mix: 'Gemischt: berühmt & Alltag', where: 'Berühmte Gebäude: wo steht es? (Karten-Pin)', everydayregion: 'Alltagshäuser & Straßen: welcher Teil der Welt? (4 Optionen)' } },
    transport: { title: 'Nahverkehr', blurb: 'Straßenbahnen, Busse, U-Bahnen, Züge und Taxis: wann wurde es eingeführt und wo auf der Welt fährt es? Lackierung und Modell verraten Jahr und Stadt.', types: { mix: 'Gemischt: Jahr & Karte', where: 'Wo fährt es? (auf der Karte markieren)', year: 'Wann eingeführt? (Schieberegler)' } },
    traffic: { title: 'Verkehr', blurb: 'Verkehrsschilder, Fahrbahnmarkierungen, Stoppschilder und Ampeln: gelbe oder weiße Mittellinie, ALTO oder PARE, mph oder km/h. Welches Land ist es?', types: { mix: 'Gemischt: Auswahl & Karte', which: 'Welches Land? (4 Antworten)', where: 'Wo ist es? (Land auf der Karte markieren)' } },
    uniforms: { title: 'Uniformen & Helme', blurb: 'Helme, Kopfbedeckungen und Tarnmuster datieren Soldaten auf den Krieg und verraten die Armee: Pickelhaube, Brodie, Stahlhelm, SSh-40, M1, Flecktarn, CADPAT, MultiCam…', types: { mix: 'Gemischt: Jahr & Karte', year: 'Wann in Gebrauch? (Schieberegler)', where: 'Welche Armee? (auf der Karte markieren)' } },
    people: { title: 'Personen', blurb: 'Staatschefs, Royals, Revolutionäre und Ikonen: ein Gesicht auf einem Plakat oder einer Kundgebung datiert ein Foto auf wenige Jahre und verrät das Land. Wer ist es, wann war die Person an der Macht und wo?', types: { mix: 'Gemischt: wer, wann & wo', who: 'Wer ist das? (4 Optionen)', when: 'Wann an der Macht? (Schieberegler)', where: 'Welches Land? (auf der Karte markieren)' } },
    events: { title: 'Ereignisse', blurb: 'Die Hindenburg, der Mauerfall, Woodstock, Olympische Spiele, Erdbeben, Revolutionen: Fotos vom Tag selbst sind häufige Runden. Erkenne das Ereignis und du hast Jahr und Ort zugleich.', types: { mix: 'Gemischt: wann, wo & welches', year: 'Wann war es? (Schieberegler)', where: 'Wo war es? (auf der Karte markieren)', which: 'Welches Ereignis ist das? (4 Optionen)' } },
    tech: { title: 'Technik & Geräte', blurb: 'Telefone, Kameras, Fernseher, Computer und Straßentechnik: ein Gerät im Foto setzt ein festes „nicht vor“-Datum. Wann kam es heraus und was ist es?', types: { mix: 'Gemischt: Jahr & Name', year: 'Wann kam es heraus? (Schieberegler)', name: 'Was ist das? (4 Optionen)' } },
    hair: { title: 'Frisuren', blurb: 'Bubikopf, Victory Rolls, Bienenkorb, Vokuhila, gefärbte Spitzen: Frisuren datieren Menschen im Foto auf wenige Jahre. Wann war diese Frisur in Mode und wie heißt sie? Auch Schnurr- und Vollbärte.', types: { mix: 'Gemischt: Jahr & Name', year: 'Wann in Mode? (Schieberegler)', name: 'Frisur benennen (4 Optionen)' } },
    domains: { title: 'Domainendungen', blurb: 'Eine Webadresse auf Ladenschild, Lieferwagen oder Plakat verrät das Land: .de, .ch, .co.uk, .com.br, .co.jp… Welches Land, wo ist es und wie lautet seine Endung?', types: { mix: 'Gemischt: Land, Karte & Endung', which: 'Welches Land? (4 Optionen)', where: 'Wo ist es? (Land auf der Karte markieren)', tld: 'Wie lautet die Endung? (Land → 4 Endungen)' } },
    flags: { title: 'Flaggen', blurb: 'Flaggen an Gebäuden, Autos und Uniformen: wessen ist sie, wo weht sie, und bei alten Flaggen (Sowjetunion, DDR, USA mit 48 Sternen, Francos Spanien, Zaire…) wann wehte sie?', types: { mix: 'Gemischt: heutige & alte Flaggen', which: 'Wessen Flagge ist das? (4 Optionen)', where: 'Wo weht sie? (auf der Karte markieren)', old: 'Alte Flaggen: wann in Gebrauch? (Zeitskala)', oldwhich: 'Alte Flaggen: wessen war sie? (4 Optionen)' } },
    era: { title: 'Epochen-Mix', blurb: 'Alltagsfotos aus einem Jahr, aus der Library of Congress, europäischen Fotoarchiven (Fortepan, niederländisches Nationalarchiv, Skandinavien, Baltikum, Griechenland… über Europeana) und Wikimedia Commons: Straßen, Menschen, Mode, Ereignisse. Rate das Jahr aus einem Bild oder aus vier zugleich.', types: { mix: 'Gemischt: 1 oder 4 Bilder', one: 'Ein Bild (Zeitskala)', four: 'Vier Bilder aus demselben Jahr (Zeitskala)' } }
  };
  // Language names on the map page.
  const LANG_DE = {
    English: 'Englisch', Welsh: 'Walisisch', Irish: 'Irisch', French: 'Französisch', German: 'Deutsch', Dutch: 'Niederländisch', Luxembourgish: 'Luxemburgisch',
    Italian: 'Italienisch', Romansh: 'Rätoromanisch', Spanish: 'Spanisch', Catalan: 'Katalanisch', Galician: 'Galicisch', Basque: 'Baskisch', Portuguese: 'Portugiesisch',
    Danish: 'Dänisch', Norwegian: 'Norwegisch', Swedish: 'Schwedisch', Finnish: 'Finnisch', Icelandic: 'Isländisch', Estonian: 'Estnisch', Russian: 'Russisch',
    Latvian: 'Lettisch', Lithuanian: 'Litauisch', Polish: 'Polnisch', Czech: 'Tschechisch', Slovak: 'Slowakisch', Hungarian: 'Ungarisch', Slovenian: 'Slowenisch',
    Croatian: 'Kroatisch', Serbian: 'Serbisch', Bosnian: 'Bosnisch', Montenegrin: 'Montenegrinisch', Macedonian: 'Mazedonisch', Albanian: 'Albanisch',
    Romanian: 'Rumänisch', Bulgarian: 'Bulgarisch', Greek: 'Griechisch', Turkish: 'Türkisch', Maltese: 'Maltesisch', Ukrainian: 'Ukrainisch', Belarusian: 'Belarussisch',
    Georgian: 'Georgisch', Quechua: 'Quechua', Aymara: 'Aymara', Guarani: 'Guaraní', Japanese: 'Japanisch', Korean: 'Koreanisch', Chinese: 'Chinesisch', Hindi: 'Hindi',
    Bengali: 'Bengalisch', Tamil: 'Tamil', Telugu: 'Telugu', Thai: 'Thai', Vietnamese: 'Vietnamesisch', Malay: 'Malaiisch', Indonesian: 'Indonesisch', Filipino: 'Filipino',
    Sinhala: 'Singhalesisch', Urdu: 'Urdu', Kazakh: 'Kasachisch', Mongolian: 'Mongolisch', 'Māori': 'Māori', Tuvaluan: 'Tuvaluisch', Zulu: 'Zulu', Xhosa: 'Xhosa',
    Afrikaans: 'Afrikaans', Swahili: 'Swahili', Hausa: 'Hausa', Yoruba: 'Yoruba', Igbo: 'Igbo', Akan: 'Akan', Wolof: 'Wolof', Arabic: 'Arabisch', Berber: 'Berberisch',
    Amharic: 'Amharisch', Kinyarwanda: 'Kinyarwanda', Tswana: 'Setswana', Hebrew: 'Hebräisch', Persian: 'Persisch', Kurdish: 'Kurdisch',
    Kyrgyz: 'Kirgisisch', 'Scottish Gaelic': 'Schottisch-Gälisch', 'Haitian Creole': 'Haitianisch', Malagasy: 'Madagassisch', Bislama: 'Bislama', Lao: 'Laotisch', Khmer: 'Khmer', Burmese: 'Birmanisch', Kannada: 'Kannada', Armenian: 'Armenisch', 'Filipino (Tagalog)': 'Filipino (Tagalog)', 'Persian (Farsi)': 'Persisch (Farsi)',
    'Serbian (Cyrillic)': 'Serbisch (Kyrillisch)', 'Chinese (Simplified)': 'Chinesisch (Vereinfacht)', 'Chinese (Traditional)': 'Chinesisch (Traditionell)', 'Spanish (Spain)': 'Spanisch (Spanien)', 'Spanish (Latin America)': 'Spanisch (Lateinamerika)', 'Portuguese (Portugal)': 'Portugiesisch (Portugal)', 'Portuguese (Brazil)': 'Portugiesisch (Brasilien)'
  };
  // Country names on the map page (anything missing stays English).
  const COUNTRY_DE = {
    'United Kingdom': 'Vereinigtes Königreich', Ireland: 'Irland', France: 'Frankreich', Germany: 'Deutschland', Netherlands: 'Niederlande', Belgium: 'Belgien',
    Luxembourg: 'Luxemburg', Switzerland: 'Schweiz', Austria: 'Österreich', Italy: 'Italien', Spain: 'Spanien', Portugal: 'Portugal', Denmark: 'Dänemark',
    Norway: 'Norwegen', Sweden: 'Schweden', Finland: 'Finnland', Iceland: 'Island', Estonia: 'Estland', Latvia: 'Lettland', Lithuania: 'Litauen', Poland: 'Polen',
    Czechia: 'Tschechien', Slovakia: 'Slowakei', Hungary: 'Ungarn', Slovenia: 'Slowenien', Croatia: 'Kroatien', Serbia: 'Serbien', 'Bosnia and Herzegovina': 'Bosnien und Herzegowina',
    Montenegro: 'Montenegro', 'North Macedonia': 'Nordmazedonien', Albania: 'Albanien', Romania: 'Rumänien', Moldova: 'Moldau', Bulgaria: 'Bulgarien', Greece: 'Griechenland',
    Cyprus: 'Zypern', Malta: 'Malta', Turkey: 'Türkei', Ukraine: 'Ukraine', Belarus: 'Belarus', Russia: 'Russland', Georgia: 'Georgien', 'United States': 'Vereinigte Staaten',
    Canada: 'Kanada', Mexico: 'Mexiko', Guatemala: 'Guatemala', Cuba: 'Kuba', Colombia: 'Kolumbien', Venezuela: 'Venezuela', Ecuador: 'Ecuador', Peru: 'Peru',
    Bolivia: 'Bolivien', Brazil: 'Brasilien', Chile: 'Chile', Argentina: 'Argentinien', Uruguay: 'Uruguay', Paraguay: 'Paraguay', Japan: 'Japan', 'South Korea': 'Südkorea',
    China: 'China', Taiwan: 'Taiwan', 'Hong Kong': 'Hongkong', India: 'Indien', Thailand: 'Thailand', Vietnam: 'Vietnam', Malaysia: 'Malaysia', Singapore: 'Singapur',
    Indonesia: 'Indonesien', Philippines: 'Philippinen', 'Sri Lanka': 'Sri Lanka', Bangladesh: 'Bangladesch', Pakistan: 'Pakistan', Kazakhstan: 'Kasachstan',
    Mongolia: 'Mongolei', Australia: 'Australien', 'New Zealand': 'Neuseeland', Tuvalu: 'Tuvalu', 'South Africa': 'Südafrika', Kenya: 'Kenia', Nigeria: 'Nigeria',
    Ghana: 'Ghana', Senegal: 'Senegal', Morocco: 'Marokko', Tunisia: 'Tunesien', Egypt: 'Ägypten', Ethiopia: 'Äthiopien', Tanzania: 'Tansania', Uganda: 'Uganda',
    Rwanda: 'Ruanda', Botswana: 'Botswana', Namibia: 'Namibia', Israel: 'Israel', Jordan: 'Jordanien', Lebanon: 'Libanon', 'United Arab Emirates': 'Vereinigte Arabische Emirate',
    'Saudi Arabia': 'Saudi-Arabien', Qatar: 'Katar', Iran: 'Iran', Iraq: 'Irak',
    'Vatican City': 'Vatikanstadt', Armenia: 'Armenien', Azerbaijan: 'Aserbaidschan', Jamaica: 'Jamaika', 'Dominican Republic': 'Dominikanische Republik', 'The Bahamas': 'Bahamas', 'Trinidad and Tobago': 'Trinidad und Tobago',
    'Antigua and Barbuda': 'Antigua und Barbuda', 'Saint Kitts and Nevis': 'St. Kitts und Nevis', 'Saint Lucia': 'St. Lucia', 'Saint Vincent and the Grenadines': 'St. Vincent und die Grenadinen', Cambodia: 'Kambodscha', 'East Timor': 'Osttimor', Fiji: 'Fidschi',
    Kyrgyzstan: 'Kirgisistan', Maldives: 'Malediven', 'Marshall Islands': 'Marshallinseln', Micronesia: 'Mikronesien', 'North Korea': 'Nordkorea', 'Papua New Guinea': 'Papua-Neuguinea', 'Solomon Islands': 'Salomonen',
    Tajikistan: 'Tadschikistan', Uzbekistan: 'Usbekistan', Algeria: 'Algerien', Cameroon: 'Kamerun', 'Cape Verde': 'Kap Verde', 'Central African Republic': 'Zentralafrikanische Republik', Chad: 'Tschad',
    Comoros: 'Komoren', 'Democratic Republic of the Congo': 'DR Kongo', Djibouti: 'Dschibuti', 'Equatorial Guinea': 'Äquatorialguinea', Gabon: 'Gabun', 'Ivory Coast': 'Elfenbeinküste', Libya: 'Libyen',
    Madagascar: 'Madagaskar', Mauritania: 'Mauretanien', Mozambique: 'Mosambik', Palestine: 'Palästina', 'Republic of the Congo': 'Republik Kongo', 'São Tomé and Príncipe': 'São Tomé und Príncipe', Seychelles: 'Seychellen',
    'South Sudan': 'Südsudan', Syria: 'Syrien', Yemen: 'Jemen', Zambia: 'Sambia', Zimbabwe: 'Simbabwe'
  };
  // Cities, regions and former countries that have a German name of their own.
  const PLACE_DE = {
    'Czech Republic': 'Tschechien', 'East Germany': 'DDR', 'Soviet Union / Russia': 'Sowjetunion / Russland', 'Soviet Union': 'Sowjetunion', 'former USSR': 'ehemalige Sowjetunion', 'Russian Empire': 'Russisches Reich',
    'Czechoslovakia': 'Tschechoslowakei', 'Yugoslavia': 'Jugoslawien', 'Vatican': 'Vatikan', 'Rome': 'Rom', 'Kyiv': 'Kyjiw', 'Moscow': 'Moskau', 'Warsaw': 'Warschau', 'Kraków': 'Krakau', 'Prague': 'Prag', 'Vienna': 'Wien',
    'Munich': 'München', 'Cologne': 'Köln', 'Copenhagen': 'Kopenhagen', 'Copenhagen–Malmö': 'Kopenhagen–Malmö', 'Brussels': 'Brüssel', 'Antwerp': 'Antwerpen', 'Lisbon': 'Lissabon', 'Athens': 'Athen', 'Bucharest': 'Bukarest',
    'Belgrade': 'Belgrad', 'Milan': 'Mailand', 'Naples': 'Neapel', 'Florence': 'Florenz', 'Sicily': 'Sizilien', 'Lombardy': 'Lombardei', 'Saint Petersburg': 'Sankt Petersburg', 'St Petersburg': 'Sankt Petersburg',
    'Petrograd (St Petersburg)': 'Petrograd (Sankt Petersburg)', 'Gdańsk': 'Danzig', 'Dunkirk': 'Dünkirchen', 'Normandy': 'Normandie', 'East Berlin': 'Ost-Berlin', 'West Berlin': 'West-Berlin', 'Tokyo': 'Tokio', 'Kyoto': 'Kyōto',
    'Beijing': 'Peking', 'Kolkata': 'Kalkutta', 'New Delhi': 'Neu-Delhi', 'Yangon': 'Rangun', 'Tehran': 'Teheran', 'Baghdad': 'Bagdad', 'Damascus': 'Damaskus', 'Cairo': 'Kairo', 'Aswan': 'Assuan', 'Algiers': 'Algier',
    'Marrakech': 'Marrakesch', 'Fez': 'Fès', 'Cape Town': 'Kapstadt', 'Addis Ababa': 'Addis Abeba', 'Jeddah': 'Dschidda', 'Riyadh': 'Riad', 'Mecca': 'Mekka', 'Kuwait City': 'Kuwait-Stadt', 'Havana': 'Havanna',
    'Mexico City': 'Mexiko-Stadt', 'Panama City': 'Panama-Stadt', 'Northern France': 'Nordfrankreich', 'Flanders': 'Flandern', 'Southern Iceland': 'Südisland', 'Northeast Japan': 'Nordost-Japan', 'Southern Turkey': 'Südtürkei',
    'Thai coast': 'Küste Thailands', 'Sri Lanka coast': 'Küste Sri Lankas', 'West Germany': 'Westdeutschland', 'California': 'Kalifornien', 'Worldwide (Wuhan, Italy, New York…)': 'Weltweit (Wuhan, Italien, New York…)'
  };

  // t('Round {r}', { r: 3 }): the German text if there is one, with {name} filled in.
  function t(s, vars) {
    let r = lang === 'de' && DE[s] != null ? DE[s] : s;
    if (vars) r = r.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
    return r;
  }
  // Filter labels: fixed words through the dictionary, plus a few patterns.
  function label(s) {
    if (lang !== 'de') return s;
    if (DE[s] != null) return DE[s];
    let m = /^Focus: (\d{4})s$/.exec(s); if (m) return `Fokus: ${m[1]}er`;
    m = /^Whole century: (.+) only$/.exec(s); if (m) return `Ganzes Jahrhundert: nur ${t(m[1])}`;
    m = /^Everyday: (.+)$/.exec(s); if (m) return `Alltag: ${t(m[1])}`;
    m = /^Style: (.+)$/.exec(s); if (m) return `Stil: ${t(m[1])}`;
    m = /^(.+) \(today's flags\)$/.exec(s); if (m) return `${t(m[1])} (heutige Flaggen)`;
    return s;
  }
  // Questions: fixed ones through the dictionary, the ones built from data by pattern.
  function prompt(s) {
    if (lang !== 'de') return s;
    if (DE[s] != null) return DE[s];
    const P = [[/^What is the domain ending of (.+)\?$/, 'Wie lautet die Domainendung von $1?'], [/^When was this (.+) in use\?$/, 'Wann war das in Gebrauch? ($1)'],
      [/^When was this (.+) introduced\?$/, 'Wann wurde das eingeführt? ($1)'], [/^Where are (.+) like this\?$/, 'Wo auf der Welt gibt es so etwas? ($1)'],
      [/^Where does this (.+) run\?$/, 'Wo fährt das? ($1)'], [/^Which army used this (.+)\?$/, 'Welche Armee nutzte das? ($1)']];
    for (const [re, to] of P) if (re.test(s)) return s.replace(re, to);
    return s;
  }
  function modes(M) {
    if (lang !== 'de') return;
    Object.entries(MODES_DE).forEach(([id, o]) => {
      const m = M[id]; if (!m) return;
      if (o.title) m.title = o.title;
      if (o.blurb) m.blurb = o.blurb;
      if (o.types) m.types.forEach(x => { if (o.types[x.id]) x.label = o.types[x.id]; });
    });
    Object.values(M).forEach(m => (m.filters || []).forEach(f => { f.label = label(f.label); }));
  }
  function set(l) { try { localStorage.setItem('tt_lang', l); } catch (e) { } location.reload(); }
  // Pick the language of a bilingual data field: { en, de } or a plain string.
  const pickL = o => o == null ? '' : typeof o === 'string' ? o : (o[lang] || o.en || '');
  const langName = s => lang === 'de' && LANG_DE[s] ? LANG_DE[s] : s;
  const countryName = s => lang === 'de' ? COUNTRY_DE[s] || PLACE_DE[s] || s : s;
  // A place as the data writes it: "Rome, Italy", "Germany & Austria", "Rome (EUR)". Each part is translated if it has a German name.
  function place(s) {
    if (lang !== 'de' || !s) return s;
    const one = countryName(s); if (one !== s || COUNTRY_DE[s]) return one;
    return s.split(/(, | & | \/ | \()/).map(countryName).join('');
  }
  const locale = lang === 'de' ? 'de-DE' : 'en';
  document.documentElement.lang = lang;
  return { lang, t, label, prompt, modes, set, pick: pickL, langName, countryName, place, locale, LANG_DE };
})();
