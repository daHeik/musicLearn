# Musik – Arbeitsregeln

Deutsche Lern-App (statische PWA ohne Build und Paketmanager) für Musik, 5. Klasse Realschule Bayern.
Schwerpunkt: Noten lernen, spielerisch und mit Zuhören. Aufbau, Spiele, Adminbereich und Synchronisation
stammen aus dem Nachbarprojekt `Sachunterricht`. Betrieb nur im Heimnetz auf dem Raspberry Pi unter `/musiclearn/`.

## Spielekern

Alle 20 Spiele liegen in `arcade/` und sind erzeugte Kopien aus `../arcade-core`. Dort ändern, dann
`python3 ../arcade-core/sync.py .` ausführen; nie in `arcade/` von Hand editieren.

## Belohnung

10 Minuten Lernen = 3 Minuten Spiel (`trainer.js`: `learnSeconds`, `config.rewardEvery` = Minuten,
`reward.learnedSeconds`; im Sync-Dienst zählt die Spalte `correct` Lernsekunden). Keine Gratis-Spiele:
`app.js` setzt den Gewinn der Leckerbude auf 0, Demos nur auf localhost.

## Inhalte

- Fragen, Merkhilfen und Themen: `content.js`. Vorlage sind die Heftseiten in `Bilder/` (privat, nie ausliefern).
- Fragen-IDs sind Speicherschlüssel des Lernstands: vorhandene IDs nicht umbenennen.
- Deutsche Tonnamen: h statt b.
- Lieder nur, wenn sie gemeinfrei sind.

## Versionierung und Speicher

Bei jeder ausgelieferten Änderung die Kennung `?v=ml-N` in `index.html`, `app.js`, `sw.js`, `manifest.json`,
den Cache-Namen `musiclearn-vN` und die sichtbare `Version N` erhöhen. Speicherschlüssel
(`musiklearn_v1`, `musiklearn_sync_v1`) nicht ändern: die App teilt sich die Herkunft mit den anderen Lern-Apps.

## Prüfen

```sh
for f in tests/*.test.js; do node "$f" || exit 1; done
python3 tests/sync-server.test.py
python3 ../arcade-core/sync.py --check .
```

## Dokumentation

Bei Änderungen `README.md` anpassen, HTML neu erzeugen und prüfen:

```sh
python3 -m venv /private/tmp/project-docs-venv
/private/tmp/project-docs-venv/bin/python -m pip install -r scripts/requirements-docs.txt
/private/tmp/project-docs-venv/bin/python scripts/build_docs.py
/private/tmp/project-docs-venv/bin/python scripts/build_docs.py --check
```

## Git

Lokales Repository ohne Remote. `Bilder/` (private Schulfotos) bleibt per `.gitignore` draußen. Je Version ein Commit, Titel wie `Version 2: …`.
