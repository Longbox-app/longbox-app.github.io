# Longbox – Comics, Filme, Serien (Projektkontext für Claude Code)

Besitzer: Marvin. Sprache der App und aller Antworten: Deutsch. Keine Emojis. Mobile-first PWA (iPhone, Home-Bildschirm). Marvin arbeitet nur am iPad: jeden Schritt, den er selbst machen muss, einzeln und einfach erklären. Ausgerichtet auf deutsche Ausgaben (ISBN).

## Technik
- `index.html` (HTML, CSS, Vanilla JS, kein Build), `katalog.js` (eigener Katalog: Reihen `SER`, Figuren `CH`, Filme/Serien `FILM`, Verlage `PUB`, Linien `LINE`, Welten `WORLD`), `config.js` (`LONGBOX_CONFIG`: Supabase-URL und publishable Key von armoire, Impressum `legal`), `manifest.json`, `sw.js` (bei jeder Veröffentlichung `VERSION` hochzählen, jetzt `longbox-v7`; `katalog.js` lädt er immer zuerst aus dem Netz, eine reine Katalog-Änderung braucht keine neue Version), `icon.svg` + PNGs (per Playwright aus icon.svg gerendert), `vendor/supabase.js` (2.120.0 UMD), `vendor/barcode/` (zxing-Ponyfill aus Lumi, MIT), `fonts/` (Anton, Archivo 400/500/700, OFL), `supabase/setup.sql`, `SETUP.md` (Anleitung für Marvin).
- Zustand `S` in IndexedDB (db "longbox", store "kv", key "state"), Sync-Meta `M` unter "sync". `fixS()` ergänzt Felder. `render()` = try/catch um `render0()` mit Fehlerkarte.
- UI: Event-Delegation `data-a`/`data-v`, Handler-Map `H`. Tabs `U.tab`: samm (Sammlung), stap (Lesestapel), film, ent (Entdecken), wun (Wünsche). Unteransichten als Stapel `U.st` ({k, id}), Ansichten in `VIEWS` (ser, cm, kat, ch, fl, wl, wnew, add, cat, form, scan, menu, legal, fnew). Zurück = `back()`.
- Nie zwei globale Funktionen gleichen Namens (Lehre aus armoire). Cloud-Funktionen heißen `c…` (`cSync`, `cDirty`, `cloudInit`).

## Design
Mix aus Entwurf A (Rasterdruck) und C (Kiosk), Design-Board Artifact FoARJ37W8yaN7dHvrgxxTp ("A + C · Mix"). Weiß, Sand #f4f2ec, Tinte #14161c, Rot #e23b2e, Gelb #ffd400. Überschriften Anton in Großbuchstaben, Text Archivo. Dicke schwarze Rahmen, harte Versatzschatten (`.sh`), Rasterpunkte (`.ht`, `.hr`). Cover ohne Foto werden gezeichnet (`cov`: Farbe aus Hash des Namens `COVC`, Schriftgröße nach längstem Wort). Leiste unten mit Gelb für den aktiven Reiter.

## Daten
- `S.c[id]` Comic: s (Katalog-Reihe) oder sn (eigener Reihenname), n (Band), t (Titel der Ausgabe), pub, au, fmt (`FMT`: heft, pb, hc, omni, sonder, abs), lang, var (Variante), cond (`COND`), price, bought (YYYY-MM), verlag (deutscher Herausgeber), st (`STL`: u ungelesen, r lese ich, d gelesen, x abgebrochen), stars 0 bis 5, readAt, note, isbn, img (URL von Google Books/Open Library oder data-URL vom eigenen Foto, `shrink` 480 px JPEG), lent {to, at}, added.
- `S.m[film-id]` {st: seen|want, stars, own (dvd, bd, 4k, dig, steel), at}. `S.of` eigene Filme {id 'own-…', n, t, d, u}. `S.w` Wunschliste [{id, s|sn, n, date, note, link, got, at}]. `S.set` {shelf (Regal-Ansicht an), view list|shelf}.
- Reihen-Erkennung `serMatch` (Name und Aliasnamen, längster Treffer), Band `volOf` ("Bd. 1", "Band 1", "#1", Zahl am Ende).

## Funktionen (Stand 13.12.2026)
- Scannen: Kamera mit BarcodeDetector bzw. zxing (wie Lumi), Foto vom Barcode, Nummer eintippen. ISBN-10 wird zu 13 (`isbn13`). `lookIsbn`: Google Books, dann Open Library (Cover-Ergänzung). Kein ISBN-Barcode (US-Heft): Hinweis, selbst eintragen. Doppelt gescannt öffnet den vorhandenen Comic.
- Comic-Seite wie im Entwurf: Status, Sterne (Sterne setzen ungelesen auf gelesen), Deine Reihe (Fortschritt, Lücken, nächster Band, Wunschliste), Könnte dir gefallen, Auf dem Bildschirm, Ausgabe-Details, Verliehen als kleiner Link (`lend`, `lback`), "Alles zu <Figur>", kleiner Link "<Reihe> als Figur finden" (Google Shopping).
- Reihe (`ser`): alle Bände, "Habe ich" trägt den nächsten Band mit einem Tipp ein (`quick`), Wunschliste (`wquick`). Wunsch wird beim Eintragen abgehakt (`doneWish`).
- Vorschläge `recs(seedSer, seedFilms)`: gleiche Linie (3), gemeinsame Figuren (1,5 je Figur), gleiche Autoren (1,1), Verlag (0,15), Film-Vorlagen (2,6 abnehmend), Figuren aus Filmen (0,6); Gewicht aus Sternen `wOf` (5 = 2, 4 = 1,5, 3 = 0,6, 1 bis 2 = −0,8, ohne = 0,8). Grund wird angezeigt ("Gleiche Linie wie …", "Vorlage zu …"). `nextUp`: Lücke oder nächster Band je Reihe (nicht bei abgeschlossenen `f:'1'`, abgebrochenen oder schlecht bewerteten).
- Lesestapel: Lese ich gerade, dann je Reihe der niedrigste ungelesene Band ("danach noch n Bände"), Anfangen/Fertig.
- Filme: Reiter Marvel/DC/Andere/Bald/Meine, Fortschritt je Welt, MCU nach Erscheinen oder nach Handlung (`o`), Gesehen-Haken, Countdown für kommende, Merken, eigene Einträge, Filmseite mit Wertung, "In deiner Sammlung" (Blu-ray usw.), "Die Vorlage" und "Wenn dir das gefällt".
- Entdecken: Nächste Bände, Könnte dir gefallen, "Weil du <Lieblingsfilm> magst", Bald (Wünsche mit Termin, gemerkte Filme), Wo fange ich an (Figuren-Seiten `ch` mit Einstiegsreihenfolge aus `CH`).
- Wunschliste mit Termin (Countdown), Link, "Gekauft: in die Sammlung" (`wbuy`).
- Sammlung: Suche, Verlag-Chips, Liste oder Regal (Buchrücken nach Format, Schalter im Menü).
- Konto wie Lumi (Reiter Anmelden/Neues Konto), Abgleich über Tabelle `longbox_records` (Schlüssel `c/<id>`, `m/<film>`, `f/<eigener Film>`, `w`, `set`), spätere Änderung gewinnt, erster Abgleich: Cloud gewinnt, Kontowechsel mit Rückfrage. Fehlt die Tabelle: Hinweis auf setup.sql. Datenexport JSON. Datenschutzseite.

## Star Wars und Neu angekündigt (13.12.2026)
- Verlag `starwars` (Comics und Romane, Format `buch` = "Roman / Buch", Linien `roman`, `highrepublic`), Welt `sw` im Filme-Reiter "Star Wars" (nach Erscheinen oder nach Handlung). Ghost Rider, X-Men (2028), Black Panther 3 im Katalog.
- Filmeinträge haben `a` (seit wann im Katalog, für "Neu angekündigt") und `m` (nur Monat sicher: Anzeige "Februar 2028", Countdown zeigt Monat). `K.STAND` = Datum der letzten Aktualisierung, steht in der App.
- "Neu angekündigt" (`newsList`, `newsHTML`): Einträge mit `a` in den letzten 60 Tagen, noch nicht erschienen, in Entdecken und unter Filme › Bald. Begründung je nach Stärke: "Du hast <Vorlage>", "Du magst <Figur>", "Passt zu deinen Filmen", "Du sammelst <Verlag>".

## Termine aktualisieren (alle zwei Wochen, geplante Aufgabe)
Marvin will, dass die Termine aktuell bleiben. Eine geplante Aufgabe startet am 1. und 15. jedes Monats eine neue Sitzung. Ablauf:
1. Websuche (gründlich) nach neuen Ankündigungen und Verschiebungen: Marvel Studios (Kino und Disney+), Sony-Marvel, DC Studios und Warner (auch The Batman), Lucasfilm/Star Wars, weitere Comic-Verfilmungen (Image, Dark Horse, Boom, Prime Video, Netflix). Mehrere aktuelle Quellen vergleichen; offizielle Mitteilungen gehen vor.
2. In `katalog.js` unter `F`: Termine korrigieren. Widersprechen sich die Quellen oder ist nur der Monat bekannt, Datum auf den Monatsersten und Merkmal `'m'`. Neue Filme/Serien mit Datum anlegen, Feld 9 (`a`) = heutiges Datum, passende Figuren und Comic-Vorlagen eintragen (fehlt eine bekannte Vorlage, als Reihe in `S` ergänzen, deutsche Titel wenn üblich). ids nie ändern. Abgesagtes nur entfernen, wenn offiziell bestätigt. Projekte ohne jedes Datum nicht aufnehmen.
3. Bewertungen: In `katalog.js` `R` (Film-id → [Rotten Tomatoes %, Metacritic], 0 = unbekannt, Serien erste Staffel) Werte für neu erschienene Filme/Serien ergänzen und auffällige Änderungen übernehmen. Spiele `GM`: neu erschienene Comic-/Superhelden-/Star-Wars-Spiele mit Metacritic-Wertung aufnehmen (nur mit Wertung), Figuren und passende Filme eintragen. `STAND` und `RSTAND` auf das heutige Datum setzen.
4. Prüfen: alle Vorlagen-ids existieren (Prüfzeile wie in der Sitzung vom 13.12.), `node e2e/app.js` ohne Fehler (Termintests anpassen, wenn sich ein geprüfter Termin wirklich geändert hat).
5. Commit und Push auf den Branch, den GitHub Pages ausliefert (`claude/festive-galileo-u8yxt4`). Ohne Änderung nichts committen.

## Scan, Karten, Spiele (13.12.2026)
- Scan: Google Books ohne Schlüssel lieferte 429 (weltweites Kontingent), daher fand Marvin nichts. Jetzt parallel DNB SRU, lobid, Google Books, Open Library (`ISRC`, `dnbTitle`), Cover über portal.dnb.de. Gefunden = sofort eingetragen mit Hinweis und Rückgängig; nicht gefunden = Formular mit Reihen-Vorschlägen (`fSugg`) und fester Speichern-Leiste (`.sbar`). Kamera-Fehler: Knopf "Kamera neu starten". CORS von DNB/lobid nicht live geprüft.
- Scan, zweite Runde (13.12.2026): Marvin fand weiter nichts. Jetzt: Ist die Nationalbibliothek direkt nicht erreichbar (vermutlich CORS), fragt die App die Edge Function `isbn` (`supabase/functions/isbn/index.ts`, Verify JWT aus, nur feste Adressen, liefert Rohdaten von DNB, lobid, Google, Open Library; App wertet sie mit denselben Parsern aus, `isbnSrv`). Nicht gefunden: Hinweis nennt gelesene Nummer und jede Datenbank (gefunden / kennt sie nicht / nicht erreichbar, `LASTLOOK`, `lookInfo`). US-Hefte: Verlag aus dem UPC (`UPCP`, `upcPub`: Marvel 75960, DC 76194, Image 70985, Dark Horse 76156, BOOM! 84416), Sprache Englisch. "Gekauft im" ist weg (Marvin), Preis bleibt freiwillig.
- Cover fotografieren (13.12.2026, Marvin fand per Barcode weiter nichts; ob er die Funktion `isbn` eingerichtet hat, war offen): Knopf im Scanner (`#scc`) und im Formular (`#cimg`, solange keine Reihe gewählt). `coverPhoto` → Foto als Cover, Texterkennung (`coverRead`: ganzes Bild, oberes 40 %, unten, unterer Rand dreifach vergrößert) → `coverGuess`: Reihenname mit höchstens einem Lesefehler je Wort (`lev1`, Stoppwörter `CSTOP`), Autoren und Klammernamen als Zusatz, Band aus #/Band/Vol/Nr. Steht ein fremder Katalog-Autor auf dem Cover, nur Vorschlag (`sure`). Weitere Treffer als Chips (`U.cvAlt`). ISBN 9783741/9783833/9783957 → Herausgeber Panini. Test e2e/cover.js (gezeichnete, schiefe, unscharfe Cover).
- Karten-Reiter (`kart`, 6. Reiter, Comics bleiben Hauptsache): Magic (Scryfall), Yu-Gi-Oh! (YGOPRODeck), Pokémon (TCGdex). Kamera oder Foto, Texterkennung Tesseract auf dem Gerät (`vendor/ocr`, Cache `longbox-ocr-1`), `kParse` liest Name, Set-Code, Nummer, 1. Auflage. Karten in `S.k` (Sync `k/`), Anzahl, Zustand, Sprache, Grading, Kaufpreis, Marktwert (Cardmarket über die APIs). Ansichten kart, kc, kscan, kres, kform.
- Bewertungen: `K.R` (RT, Metacritic) auf der Filmseite (`ratingHTML`) und kurz in Filmlisten (`rtShort`). Kein kostenloser Zugang zu RT/Metacritic, daher statisch, Stand `K.RSTAND`.
- Spiele: `K.GAME` (34, Metacritic `mc`, Figuren, Filme, Welt). `gRecs` (Film gemocht 3, gleiche Figur 1,4, Comic-Figur 0,9, Welt ab 2,5 Punkten, mal (mc/80)^4), Entdecken "Spiele für dich" (ohne Daten: beste Spiele), Filmseite "Spiele dazu", Figur-Seite, Spielseite `gm` mit Will ich spielen/Gespielt/Nichts für mich (`S.gm`, Sync `g/`).
- Design-Runde 2 auf dem Board (Seite r2): Klar, Holo, Manga, Kiosk70 je hell/dunkel, Marvin wählt noch.
- Tests: `e2e/scan.js` (18), `e2e/karten.js` (35, echte Texterkennung auf gezeichneten Karten), `e2e/spiele.js` (24).

## Noch offen (von Marvin gewünscht)
Leseordnungen für Events zum Abhaken, Autoren folgen, Streaming-Anbieter ("Wo läuft das?", bräuchte TMDB-Schlüssel), Abzeichen, Jahresrückblick wie Spotify Wrapped, Teilen. Erscheinungstermine von Panini automatisch (keine offene Schnittstelle bekannt; bisher von Hand in der Wunschliste).

## Tests
`node e2e/app.js` (82 Prüfungen, auch Star Wars und Neu angekündigt: Scan, Erkennung, Reihe, Vorschläge, Filme, Lesestapel, Wunschliste, Katalog, Regal, Bearbeiten, Abgleich zweier Geräte, alle Knöpfe, 320/390 px, keine JS-Fehler). Dateien über `e2e/srv.js` (Playwright-route, Google Books/Open Library und Supabase nachgebaut, `e2e/mock-supabase.js` aus Lumi). SQL geprüft gegen Postgres 16 mit nachgebautem auth (fremde user_id wird überschrieben, anderer Nutzer sieht nichts, anon gesperrt). Gegen echtes Google Books, echte Kamera und echtes Supabase noch nicht getestet.
- Filmtermine in der Zukunft stammen aus dem Wissensstand von Mitte 2026 und können sich verschoben haben.

## Hosting (13.12.2026)
Repo `Longbox-app/longbox-app.github.io` (GitHub-Organisation Longbox-app, gehört Marvin; vorher Marv1n120/Longbox). Adresse https://longbox-app.github.io (ohne Marvins Namen). GitHub Pages aus Branch `claude/festive-galileo-u8yxt4`, Ordner root. Konto und Daten unverändert im Supabase-Projekt von armoire. In Supabase muss https://longbox-app.github.io/ unter Redirect URLs stehen. Termin-Aufgabe trig_01XyDFJv8CRkCn5sFRdvgVYg zeigt auf das neue Repo.
