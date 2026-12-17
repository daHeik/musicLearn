# Musik – Noten lernen (5. Klasse)

| | |
|---|---|
| Stand | Version 9 (`ml-9`): Hai angeln ist schwerer (4 statt 3 Tipps je Sekunde); getippter Text landet nicht mehr im Widerrufen-Speicher von iPadOS, damit beim Schütteln möglichst kein Dialog erscheint. Version 7 (`ml-7`): Lernzeit sowie richtige und falsche Antworten des Tages in der Statistik, je Aufgabe höchstens 20 Sekunden; Noten- und Pausennamen auch in Kurzform; Quellen und Lizenzen, eigenständige Spiele „Käsejagd“, „Wolkenhüpfer“ und „Meteorflug“ |
| Letzte Änderung | 17.12.2026 |
| Betrieb | GitHub Pages (<https://daheik.github.io/musicLearn/>, ohne Geräte-Abgleich) oder Webserver im Heimnetz unter `/musiclearn/` |

## Kurz gesagt

Eine Lern-App für Musik in der 5. Klasse Realschule Bayern. Im Mittelpunkt steht das Noten-Lernen:
Notenformen, Takte und Notenlesen, spielerisch und mit viel Zuhören. Jedes Thema kann man **lernen**
(anschauen und anhören), per **Multiple Choice** oder durch **Schreiben** üben. 10 Minuten Lernen schalten
3 Minuten Spielen frei (zwanzig Spiele aus dem gemeinsamen Kern). Aufbau, Adminbereich und Geräteabgleich entsprechen der
App Sachunterricht.

Grenzen: nur im Heimnetz über `http` (kein Offline-Cache), Lernstände liegen im jeweiligen Browser, die
Töne sind Aufnahmen eines Flügels, das Metronom-Ticken zum Vorzählen ist nachgebildet.

## Themen

| Thema | Inhalt | Besonderes |
|---|---|---|
| Grundbegriffe | Grundschlag/Metrum, Takt, Taktstrich, Rhythmus | Grundschlag hören |
| Notenformen | ganze bis Achtelnote, Teile der Note, Notenbaum | Rhythmen erkennen |
| Pausen | die vier Pausenzeichen und ihre Werte | |
| Wir füllen Takte | Zählen „1 + 2 + 3 + 4 +“, 4/4, 3/4, 2/4 | Takt mit Noten auffüllen |
| Die Notenzeile | Linien, Zwischenräume, Violinschlüssel, Hilfslinie | |
| Noten lesen | c′ (unter den Linien) bis c′′ (3. Zwischenraum) | aus vier Noten die richtige antippen |
| Notenwörter | Wörter wie Dach oder Hefe aus Noten lesen | |
| Am Klavier | Noten lesen und auf Tasten spielen | Anfänge bekannter Kinderlieder |
| Ohren auf! | höher/tiefer, Richtung, Lieder erkennen | Echo-Spiel, Rhythmus-Detektiv |
| Dynamik | pp bis ff, crescendo, decrescendo | laut und leise hören |

Vorlage sind die Heftseiten „Die Dynamik“, „Wir füllen Takte“ und „Grundbegriffe der Notenlehre“.
Darüber hinaus ergänzt (nicht auf diesen Seiten): Notenlesen im Violinschlüssel, Notenzeile, Pausenzeichen,
3/4- und 2/4-Takt, Klavier und Höraufgaben. Nicht gewünschte Themen lassen sich im Adminbereich abwählen.

## Bedienung

1. Namen und Spielfigur wählen.
2. Auf der Startseite ein Thema antippen: **1. Lernen**, **2. Auswählen** oder **3. Schreiben**.
3. Höraufgaben: **▶ Anhören** so oft antippen wie nötig. Vorher die Lautstärke aufdrehen.
4. Rhythmus-Aufgaben zählen mit vier Klicks vor.

Bei Noten- und Pausennamen genügt die Kurzform („halb“, „Halbe“, „1/2“, „halbe Note“), Groß- und Kleinschreibung
ist dort egal.

**Lernzeit:** Die Statistik zeigt für den heutigen Tag die Lernzeit aus Üben und Testen sowie die richtigen und
falschen Antworten. Gezählt werden nur beantwortete
Aufgaben, je höchstens 20 Sekunden ab dem Erscheinen; eine falsche Antwort unter 3 Sekunden und „Überspringen“ im
Test zählen nicht. Dieselbe Zeit zählt für die Spiele.

Eine Runde hat höchstens so viele Fragen wie eingestellt (Standard 10). Gleich formulierte Fragen kommen darin
höchstens zweimal vor (beim Notenlesen, Klavier, Notenwörtern und Takte-Füllen viermal); hat ein Thema wenig
verschiedene Aufgaben, wird die Runde automatisch kürzer.

Klavier-, Takt- und Antippaufgaben sehen in allen Modi gleich aus. Nach einer Antwort geht es mit **Weiter**
oder einem Tipp auf eine freie Stelle weiter. Außerdem gibt es **Runde starten**, **Schwierige Fragen** und
**Probe** (nur Fragen, die man schreiben kann).

Tonnamen zählen groß und klein, mit oder ohne Strich (`g`, `G`, `g'`). Es gilt die deutsche Schreibweise mit
**h** statt b.

Der Adminbereich (Zahnrad) ist anfangs mit der PIN `6969` geschützt; dort ändern. Sicherung, Profile und
Geräteabgleich funktionieren wie bei Sachunterricht.

## Lernen und Spielen

**10 Minuten Lernzeit ergeben 1 Spiel, ein Spiel dauert höchstens 3 Minuten** (bis zu 3 Versuche). Wer nach den
3 Minuten weiterspielen will, braucht ein weiteres Spiel. Die Minuten lassen sich im Adminbereich ändern.

Als Lernzeit zählt:

- beim Üben und im Test die Zeit vom Erscheinen der Frage bis zur Antwort, höchstens 20 s je Aufgabe,
- nichts, wenn eine falsche Antwort in unter 3 s kam (Raten durch Antippen) oder die Frage übersprungen wurde.

Nicht gezählt werden die Seiten „Lernen“ und das Anschauen der Lösung. Echte 10 Minuten in der App
ergeben deshalb weniger als 10 gezählte Minuten. Die Startseite zeigt, wie viele Minuten noch fehlen.

Anders als in den anderen Apps gibt es hier **keine Gratis-Spiele**: Die Leckerbude zahlt keinen Tagesgewinn,
und `?demo=…` funktioniert nur beim Entwickeln am eigenen Rechner (localhost).

## Technik

Vanilla JavaScript, HTML, CSS, SVG; kein Framework, kein Build.

| Datei | Aufgabe |
|---|---|
| `content.js` | 10 Themen, 196 Fragen, Merkhilfen |
| `notes.js` | Notenschrift als SVG: Schlüssel, Noten, Pausen, Taktraster, Dynamik |
| `sound.js` | Hörbeispiele mit Web Audio und Klavieraufnahmen; hält den Tonkanal und baut ihn neu auf, wenn iOS ihn stillgelegt hat (nach Hintergrund, Sperre, Anruf) |
| `quellen.html` | Quellen, Lizenzen und Datenschutzhinweis |
| `sounds/` | fünf Klavieraufnahmen mit Lizenzhinweis |
| `art.js` | Symbole |
| `views.js` | Bilder, Klaviertasten, Lernseiten, Schreibkorrektur |
| `trainer.js` | Bewertung, Rundenplanung, Lernstände |
| `app.js` | Bildschirme, Ablauf, Admin, Spiele |
| `arcade/` | erzeugte Kopie des Spielekerns |
| `sync.js`, `server/` | Geräteabgleich |

Fragetypen: `text`, `list`, `order`, `tap`, `fill` (Takt füllen; mit `exact` Rhythmusdiktat) und `play`
(Tasten in richtiger Reihenfolge). Die Fragen-ID ist der Schlüssel des Lernstands und bleibt unverändert.

Speicher im Browser: `musiklearn_v1`, `musiklearn_sync_v1`, `musiklearn_before_sync_*`.

## Betrieb

| Was | Wo auf dem Pi |
|---|---|
| App-Releases | `/var/www/musiclearn/releases/`, aktiv über `current` |
| Apache | `/etc/apache2/conf-available/musiclearn.conf` |
| Dienst | `musiclearn-sync.service` auf Port 8771, Programm in `/opt/musiclearn-sync/` |
| Datenbank | `/var/lib/musiclearn-sync/sync.sqlite3` |
| Tagessicherung | `musiclearn-sync-backup.timer` |

Der Projektordner heißt `music-learn`, der Pfad auf dem Pi `musiclearn`.

### Installation und Update

```sh
COPYFILE_DISABLE=1 tar -czf /tmp/musiclearn.tar.gz --no-xattrs --exclude=.DS_Store \
  *.html *.js *.css *.json *.svg *.png LICENSE arcade sounds
ssh pi@raspberrypi.local 'mkdir -p /tmp/musiclearn-neu'
scp /tmp/musiclearn.tar.gz deploy/* server/*.py pi@raspberrypi.local:/tmp/musiclearn-neu/
```

Danach auf dem Pi, `NAME` z. B. `v1-20261216`:

```sh
cd /tmp/musiclearn-neu
sudo -n sh install_sync.sh sync_server.py musiclearn-sync.service backup_sync.py \
  musiclearn-sync-backup.service musiclearn-sync-backup.timer
sudo -n sh install.sh musiclearn.tar.gz apache-musiclearn.conf NAME
```

`install.sh` rollt bei einem Fehler auf den vorherigen Stand zurück. Vor einem Update die Kennungen erhöhen
(siehe `AGENTS.md`). Danach ist die App unter `http://raspberrypi.local/musiclearn/` erreichbar.

## Entwicklung und Prüfung

```sh
python3 scripts/serve_local.py --port 8333 --sync-db /tmp/music-test.sqlite3
# http://127.0.0.1:8333/index.html
for f in tests/*.test.js; do node "$f" || exit 1; done
python3 tests/sync-server.test.py
python3 ../arcade-core/sync.py --check .
```

### Prüfstand und offene Punkte

- Tests laufen durch; alle 196 Fragen wurden in Chrome (ohne Fenster) über die Oberfläche richtig beantwortet,
  im Auswahl- und im Schreibmodus, in Handybreite.
- Bildschirme in Handy- und iPad-Größe per Bildschirmfoto geprüft.
- Nicht geprüft: echtes iPad/iPhone, Safari, **wie die Töne klingen**, die Spiele einzeln, Koppeln zweier Geräte.

## Lizenz und Herkunft

MIT-Lizenz ([LICENSE](LICENSE)) für den Programmcode. Die Melodien der Kinderlieder sind gemeinfrei.
Klavieraufnahmen: Salamander Grand Piano von Alexander Holm, CC BY 3.0 ([Hinweis](sounds/LIZENZ.txt)).

## Dokumentationspflege

`README.md` ist die Quelle. HTML mit `scripts/build_docs.py` erzeugen (siehe `AGENTS.md`).
