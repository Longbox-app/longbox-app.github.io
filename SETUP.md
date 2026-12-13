# Longbox einrichten (am iPad)

Longbox läuft im Browser und wird wie armoire und Lumi auf den Home-Bildschirm gelegt. Das Konto ist dasselbe wie bei armoire und Lumi.

## Teil A: Repo öffentlich machen und GitHub Pages einschalten

GitHub Pages ist für private Repos nur mit einem bezahlten GitHub-Konto möglich. Deshalb das Repo einmal auf öffentlich stellen (wie bei armoire):

1. In Safari github.com öffnen und das Repo **Longbox** aufrufen.
2. Oben auf **Settings** tippen (eventuell erst auf "···" tippen).
3. Ganz nach unten scrollen bis **Danger Zone**.
4. Auf **Change visibility** tippen, dann **Change to public** wählen und bestätigen.
5. Wieder nach oben scrollen und links (bzw. im Menü) auf **Pages** tippen.
6. Bei **Source**: "Deploy from a branch" wählen.
7. Bei **Branch** den Zweig wählen, in dem die App liegt (siehe Nachricht von Claude), Ordner **/ (root)**, dann **Save**.
8. Nach ein bis zwei Minuten steht oben die Adresse, voraussichtlich **https://marv1n120.github.io/Longbox/**.

## Teil B: Tabelle in Supabase anlegen

1. In Safari supabase.com öffnen und das Projekt von armoire aufrufen.
2. Links auf **SQL Editor** tippen.
3. Auf **New query** tippen.
4. Den ganzen Inhalt der Datei `supabase/setup.sql` aus dem Repo kopieren und einfügen.
5. Auf **Run** tippen. Es sollte "Success" erscheinen. armoire und Lumi bleiben unverändert.

## Teil C: Adresse für Bestätigungs-Mails erlauben

1. In Supabase links auf **Authentication**, dann **URL Configuration**.
2. Unter **Redirect URLs** auf **Add URL** tippen.
3. `https://marv1n120.github.io/Longbox/` eintragen und speichern.
4. Die **Site URL** bleibt die von armoire.

## Teil D: Auf den Home-Bildschirm

1. Die Adresse aus Teil A in Safari öffnen.
2. Auf das Teilen-Symbol tippen, dann **Zum Home-Bildschirm**.
3. In Longbox oben links auf "···" tippen und mit dem Konto von armoire anmelden.
