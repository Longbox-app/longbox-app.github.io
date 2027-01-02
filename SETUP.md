# Longbox einrichten (am iPad)

Longbox läuft im Browser und wird wie armoire und Lumi auf den Home-Bildschirm gelegt. Das Konto ist dasselbe wie bei armoire und Lumi.

## Teil A: Repo öffentlich machen und GitHub Pages einschalten

GitHub Pages ist für private Repos nur mit einem bezahlten GitHub-Konto möglich. Deshalb das Repo einmal auf öffentlich stellen (wie bei armoire):

1. In Safari https://github.com/Longbox-app/longbox-app.github.io öffnen.
2. Oben auf **Settings** tippen (eventuell erst auf "···" tippen).
3. Ganz nach unten scrollen bis **Danger Zone**.
4. Auf **Change visibility** tippen, dann **Change to public** wählen und bestätigen.
5. Wieder nach oben scrollen und links (bzw. im Menü) auf **Pages** tippen.
6. Bei **Source**: "Deploy from a branch" wählen.
7. Bei **Branch** den Zweig **claude/festive-galileo-u8yxt4** wählen, Ordner **/ (root)**, dann **Save**.
8. Nach ein bis zwei Minuten steht oben die Adresse, **https://longbox-app.github.io/**.

## Teil B: Tabelle in Supabase anlegen

1. In Safari supabase.com öffnen und das Projekt von armoire aufrufen.
2. Links auf **SQL Editor** tippen.
3. Auf **New query** tippen.
4. Den ganzen Inhalt der Datei `supabase/setup.sql` aus dem Repo kopieren und einfügen.
5. Auf **Run** tippen. Es sollte "Success" erscheinen. armoire und Lumi bleiben unverändert.

## Teil C: Adresse für Bestätigungs-Mails erlauben

1. In Supabase links auf **Authentication**, dann **URL Configuration**.
2. Unter **Redirect URLs** auf **Add URL** tippen.
3. `https://longbox-app.github.io/` eintragen und speichern.
4. Die **Site URL** bleibt die von armoire.

## Teil D: Auf den Home-Bildschirm

1. Die Adresse aus Teil A in Safari öffnen.
2. Auf das Teilen-Symbol tippen, dann **Zum Home-Bildschirm**.
3. In Longbox oben links auf "···" tippen und mit dem Konto von armoire anmelden.


## Teil E: Verbesserungs-Vorschläge und "Beliebt" (neu seit 02.01.2027)

Einmal nötig, damit Vorschläge aus der App bei dir ankommen und "Beliebt" nach allen Nutzern sortiert. Es ist derselbe Ablauf wie in Teil B.

1. In Safari supabase.com öffnen und das Projekt von armoire aufrufen.
2. Links auf **SQL Editor** tippen.
3. Auf **New query** tippen.
4. Den ganzen Inhalt der Datei `supabase/setup.sql` aus dem Repo kopieren und einfügen (die Datei ist neuer als beim letzten Mal).
5. Auf **Run** tippen. Es sollte "Success" erscheinen. Vorhandene Daten bleiben erhalten.

Danach siehst du in Longbox unter **···** (Menü) den Knopf **Alle Vorschläge ansehen**, weil du in armoire als Admin eingetragen bist. Alle anderen sehen nur **Verbesserung vorschlagen**.

## Zusatz: Comic-Suche über den Server (Funktion "isbn")

Damit das Scannen sicher Daten findet, fragt Longbox die Buchdatenbanken notfalls über deinen Supabase-Server ab.

1. Öffne supabase.com, melde dich an und öffne dein Projekt (dasselbe wie bei armoire).
2. Links im Menü: **Edge Functions**.
3. Oben rechts: **Deploy a new function**, dann **Via Editor**.
4. Name ganz oben: `isbn` (klein, genau so).
5. Den ganzen Text im Editor löschen und den Inhalt der Datei `supabase/functions/isbn/index.ts` aus dem Repo einfügen.
6. Auf **Deploy function** tippen und warten, bis es fertig ist.
7. In der Funktion auf **Details** (oder Einstellungen) gehen und **Verify JWT** ausschalten, dann speichern.

Hast du die Funktion schon früher eingerichtet: Sie hat am 14.12.2026 die Cover-Suche für deutsche Bände dazubekommen. Öffne sie unter **Edge Functions** › `isbn` › **Code**, lösche den Text, füge den neuen Inhalt der Datei ein und tippe auf **Deploy**.
