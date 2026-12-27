# Versionsverlauf

## 0.3.9 – 2026-12-27
- Scrollbegrenzung am Ende der tatsächlich erkannten Matchkarten: letzte geplante (blau), spielbereite (orange) und laufende (grün) Karten vollständig anzeigen, danach nicht weiter in leeren Raum scrollen.
- Vorrang für laufende Matches; Status meldet erreichte Begrenzung.

## 0.3.8 – 2026-12-27
- Laufende Matches anhand der im Live-Cockpit beobachteten grünen Kopfzeilen vollständiger Matchkarten erkennen; keine bloße Farbheuristik für beliebige Elemente.
- Frühere beendete Spielreihen durch Ausrichten der gesamten laufenden Karten nach oben herausscrollen; keinen pauschalen zusätzlichen oberen Abstand bei der Dokumentansicht.
- Status nennt nun auch ausdrücklich, wenn keine laufenden Matches erkannt wurden.

## 0.3.7 – 2026-12-27
- Eine vorübergehend nicht erkannte Matchleiste oder fehlgeschlagene Datumserkennung stoppt den AutoRefresh nicht mehr, solange das richtige Cockpit bestätigt ist.
- Status nennt ausdrücklich, ob die Automatik weiterläuft und ob der nächste Reload die Matchleiste erneut versucht.
- Sicherheitsstopps bei anderem Turnier, verlassener Seite, abgelaufener Anmeldung und ausgeschöpften Netzwerk-Wiederholungen bleiben erhalten.

## 0.3.6 – 2026-12-27
- Matchleiste nach Reload über mehrere Sekunden auf stabil geschlossen prüfen; höchstens zwei Korrekturen bei eindeutig offenem Zustand.
- Spät erscheinenden oder verschobenen, eindeutig wiedererkannten Schalter berücksichtigen.
- Falls beim Anlernen eine gekoppelte Panel-Breite verfügbar ist, tatsächlichen sichtbaren Bereich statt nur Schalterzustand prüfen.

## 0.3.5 – 2026-12-27
- Matchleiste nach der Scrollautomatik erneut prüfen; bei eindeutig offenem Zustand einmal schließen und ohne zusätzliche Zoomänderung ausrichten.
- Beim Anlernen den offenen und geschlossenen Zustand erfassen; fehlende oder nicht bestätigte Matchleiste im Status sichtbar machen.
- Keine Verkleinerung der gesamten Seite, um responsive Layoutwechsel zu vermeiden.

## 0.3.4 – 2026-12-27
- Zusätzliche Aktualisierungsintervalle: 5, 15 und 30 Minuten in Firefox, Chrome und Edge.
- Standardintervall und bisherige Auswahl bleiben unverändert.

## 0.3.3 – 2026-12-27
- Laufende Matches haben Vorrang vor der Uhrzeit: gesamte Karten am oberen sichtbaren Rand ausrichten, auch bei Verspätungen.
- Gemeinsame vertikale und horizontale Sichtbarkeit prüfen; bei Bedarf lokal und vorübergehend einpassen, sofern lesbar genug.
- Keine Änderung von Turnierdaten oder Browser-Zoom. Vollständigkeit bei nicht erkannter Kartenstruktur oder zu kleinem Fenster ausdrücklich nicht bestätigt.

## 0.3.2 – 2026-12-27
- Drei lokal gespeicherte Scrollmodi nach AutoRefresh: aktuelle Uhrzeit (Standard), aktuelle Position, Seitenanfang.
- Automatische Zeitausrichtung mit Vorrang für erkennbare laufende Spiele und Positions-Fallback bei unklarer Zeitachse.
- Unveränderte Refresh-, Tages- und Netzwerklogik; gemeinsamer Firefox-/Chromium-Quellcode.
- Simulationstests; Praxistest im angemeldeten Cockpit ausstehend.

## 0.3.1 – 2026-12-15
- Gemeinsame Versionsnummer für Firefox, Chrome und Edge.
- Originales TENNILO-Icon in 16, 32, 48 und 128 px; keine Neugestaltung.
- Chromium-ZIP enthält Icons und wird vollständig geprüft.
- Store-Unterlagen und gesonderter Upload für Datenschutzinformation vorbereitet; keine öffentliche Produktseite.
- Unterstützte Browser auf Firefox, Chrome und Edge beschränkt.
- Firefox 0.2.2 signiert und live; Chromium 0.3.0 in Chrome und Edge erfolgreich getestet. Neue Builds und Store-Freigaben ausstehend.

## 0.3.0 – 2026-12-15 (Chromium)
- Manifest V3 mit Service Worker und Alarms; gemeinsame Firefox-Basis.
- Chrome und Edge im Anwender-Praxistest bestätigt.


## 0.2.2 – 2026-12-15
- nuTurnier-Sitzungsübersicht anhand eindeutiger sichtbarer Turnierkennung und Übersicht-Merkmale erkennen.
- Kontext-Hinweise für Übersicht, Cockpit und andere Seiten.
- Popup-Version direkt aus dem Manifest beziehen.
- Erste echte Update-Prüfung von 0.2.1 auf 0.2.2 vorgesehen; Praxistest ausstehend.

## 0.2.1 – 2026-12-15
- HTTPS-Update-Kanal unter www.tennilo.de/tools-updates/updates.json.
- Manuell auslösbarer Workflow für AMO-Signierung (unlisted) und FTPS-Publikation.
- Firefox-Mindestversion 142, um die beiden vorherigen Validator-Warnungen zu adressieren.
- Updates während aktiver Anzeige zurückstellen.
- 0.2.0 vorläufig von Mozilla freigegeben; 0.2.1 Signierung und Live-Test ausstehend.

## 0.2.0 – 2026-12-15
- Vorbereitung auf Mozilla-Signierung im Selbstvertrieb (unlisted).
- Pflichtangabe zur Datenerfassung: keine Datenübertragung durch die Erweiterung.
- Reproduzierbares ZIP-Paket über GitHub Actions; Funktionslogik unverändert.
- Signierung und dauerhafte Installation noch ausstehend.
- Referenz für den ersten erfolgreichen Praxistest von 0.1.4: [Commit](https://github.com/tennis-schiri/tennilo-tools/commit/cdd45c5933342bf9ae38ff350ccbcec1e8624631).

## 0.1.4 – 2026-12-15
- Automatische Wiederverbindung bei Netzwerkproblemen mit fünf begrenzten Wiederholungen.
- Status und nächster Wiederholungszeitpunkt im Add-on.
- Stopp bei abgelaufener Anmeldung, fremdem Turnier oder unbekannten Bedienelementen.
- Zusätzliche Berechtigung webNavigation; keine neue externe Datenübertragung.

## 0.1.3 – 2026-12-15
- Ziel ist immer heute (Europe/Berlin), kein fixierter Starttag.
- Tageswechsel automatisch berücksichtigen.
- Eintägige Turniere und Testansichten vor dem Turnier nicht durch Datumsprüfung blockieren; Status meldet unbekannte oder nicht verfügbare Daten.
- Verbindungsmanagement weiterhin offen.

## 0.1.2 – 2026-12-15
- Gewählten Turniertag beim Start fixieren, nach Reload prüfen und bei unterstützten Datumsauswahlen wiederherstellen.
- Zieldatum und nicht erkannte Tage im Add-on anzeigen.
- 0.1.1 im Praxistest erfolgreich; [Rückfallversion](https://github.com/tennis-schiri/tennilo-tools/commit/4f70016140f013ba04d7b30a57fb6a77289fdebf).

## 0.1.1 – 2026-12-15
- Lokale Speicherung des Intervalls und der angelernten Schaltflächen je Turnier.
- Reset der Anlerndaten; Automatik bleibt nach Neustart bewusst aus.
- Bestehende Herkunftssignaturen beibehalten.

## 0.1.0 – 2026-12-15
- Erste AutoRefresh-Version, vom Anwender erfolgreich getestet.
- Referenz: [0.1.0 Commit](https://github.com/tennis-schiri/tennilo-tools/commit/dcdf026ff5ac3a46ce0d6a60d90c90552028c7cd).
