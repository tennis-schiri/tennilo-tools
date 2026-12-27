# TENNILO Tools — 0.3.5

Interner Prototyp für die Turnierleitung. Offiziell unterstützte Testbrowser: Firefox, Chrome und Edge. Gemeinsame Version aus manifest.json. Öffentliches Quellrepository, keine Produktveröffentlichung, keine offizielle Verbindung zu nu oder anderen Plattformen.

## Installation (temporär)
1. [Firefox package](https://github.com/tennis-schiri/tennilo-tools/actions/workflows/firefox-package.yml) starten und das unsignierte ZIP aus dem Artefakt entpacken. Alternativ lokal `python -m pip install "Pillow>=12,<13"` und `python scripts/prepare_icons.py` im Repository ausführen.
2. Firefox: `about:debugging#/runtime/this-firefox` öffnen, **Temporäres Add-on laden** wählen und die Datei `manifest.json` im entpackten Ordner auswählen.
3. Das Add-on über das Erweiterungen-Menü öffnen. Nach einem Firefox-Neustart erneut laden.

Chrome und Edge: [Chromium-Installation](chromium/README.md) und [Store-Einreichung](store/README.md). Andere Browser werden nicht aktiv unterstützt.

## Einrichtung am Anzeige-Laptop
1. Regulär anmelden, Turnierübersicht öffnen.
2. Im Add-on **Cockpit-Schalter anlernen** wählen. Innerhalb von 30 Sekunden den tatsächlichen Cockpit-Schalter oben rechts einmal anklicken.
3. Im Cockpit bei offener rechter Matchleiste **Matchleiste anlernen** wählen und den echten Einklapp-Schalter einmal anklicken. Kurz warten, bis der offene und geschlossene Zustand angelernt wurden.
4. Unter **Nach Aktualisierung** den gewünschten Scrollmodus wählen (bei gestoppter Automatik): **Aktuelle Uhrzeit** (Standard) priorisiert die vollständigen Karten eindeutig als laufend gekennzeichneter Spiele unabhängig von der Uhrzeit. Sind keine laufenden Matches erkennbar, dient die Berliner Uhrzeit als Ziel. Passen die laufenden Karten nicht gemeinsam ins Fenster, versucht die Erweiterung eine vorübergehende Verkleinerung nur des inneren Spielplanbereichs (bis 60 %); falls dies nicht gelingt, meldet sie die nicht bestätigte Sichtbarkeit. Ist die Zeitachse nicht eindeutig oder heute nicht verfügbar, bleibt die vorherige Scrollposition erhalten, soweit möglich. **Aktuelle Position** stellt die Position vor dem Reload wieder her; **Seitenanfang** setzt sie zurück. Die Auswahl wird lokal im Browser gespeichert.
5. Im Add-on **Automatik starten**. Ziel ist immer der aktuelle Kalendertag in Europe/Berlin. Standard: 30 Sekunden; wählbar sind 15, 30, 60 und 120 Sekunden sowie 5, 15 und 30 Minuten (Chromium ab 30 Sekunden).
6. Mit **Automatik stoppen** beenden. **Jetzt aktualisieren** löst einen sofortigen Durchlauf aus.

Das Aktualisierungsintervall, der Scrollmodus und die angelernten Schalter werden lokal im Firefox-Profil gespeichert (Schalter separat je Turnier-ID). Nach erneutem Laden des Add-ons mit derselben ID oder Browserneustart stehen die Daten wieder zur Verfügung, sofern Firefox den lokalen Add-on-Speicher beibehält. Die Automatik startet aus Sicherheitsgründen nicht selbstständig: im gewünschten Anzeige-Tab einmal auf **Automatik starten** klicken. Über **Anlerndaten zurücksetzen** lassen sich die Schalter des geöffneten Turniers löschen. Beim Wechsel auf ein anderes Turnier die Schalter einmal neu anlernen. Keine Übernahme der nur im Arbeitsspeicher gehaltenen Anlerndaten aus 0.1.0. Kein Zugangsdatenzugriff, keine Speicherung von Matchdaten, keine externen Requests. Reload und Wiederöffnung nutzen die normale angemeldete Browser-Sitzung. Kein automatischer Login und keine Bearbeitung von Spielterminen. Unbekannte Seiten, abweichende Turnier-ID und nicht erkannte Schalter führen zum Stopp. Bei jedem Aktualisieren wird der heutige Kalendertag in Europe/Berlin neu berechnet. Ist er in einer eindeutigen Datumsauswahl verfügbar, wird er automatisch gewählt und überprüft. Bei eintägigen Turnieren ohne erkennbare Datumsauswahl bleibt die native Cockpit-Ansicht erhalten. Liegt heute außerhalb des Turniers oder lässt sich das Datum nicht bestätigen, bleibt die Ansicht für Tests vor dem Turnier sichtbar; das Add-on meldet dies ausdrücklich. Es wird kein beliebiger anderer Tag automatisch ausgewählt. Die eingeklappte Matchleiste wird nach der Scrollautomatik überprüft und bei eindeutig erkanntem offenen Zustand einmal erneut eingeklappt. Ältere Anlerndaten ohne eindeutigen Zustandswechsel müssen ggf. erneut angelernt werden. Die Statuszeile meldet die bestätigte Schließung oder fehlende Anlerndaten. Die Zeitangabe bestätigt das erneute Laden, nicht die Aktualität der Serverdaten. Bei Netzwerkfehlern, Offline-Zustand und Ladezeitüberschreitungen auf demselben Turnier erfolgen bis zu fünf automatische Wiederholungen nach 10, 20, 40, 60 und 120 Sekunden. Eine erfolgreiche Wiederverbindung setzt den Zähler zurück. Bei abgelaufener Anmeldung, fremden Seiten, anderer Turnier-ID oder nicht erkannten Bedienelementen stoppt die Automatik; es erfolgt kein automatischer Login. Für die Erkennung von Browser-Netzwerkfehlern ist die zusätzliche Firefox-Berechtigung webNavigation erforderlich. Nach dem letzten erfolglosen Versuch muss die Automatik manuell neu gestartet werden.

## Dauerhafte Installation und automatische Updates
0.2.0 wurde bei Mozilla vorläufig freigegeben (AMO-ID 3167548). Für automatische Updates muss 0.2.1 einmal manuell als signierte XPI installiert werden. Add-on-ID bleibt tools@tennilo.de. Mindestversion: Firefox Desktop 142. Android wird nicht angeboten.

### Einmalige Einrichtung
- Mozilla [API credentials](https://addons.mozilla.org/developers/addon/api/key/) erstellen; JWT issuer und JWT secret als Repository-Secrets AMO_JWT_ISSUER und AMO_JWT_SECRET hinterlegen.
- FTP_HOST (Hostname ohne Protokoll/Port), FTP_USER, FTP_PASSWORD als Repository-Secrets hinterlegen. FTP-Startverzeichnis muss das Webroot der TENNILO-Website sein (wie beim vorhandenen Website-Deploy). Das Skript arbeitet nur im Unterordner tools-updates. Nach Möglichkeit dafür einen separat eingeschränkten FTP-Zugang mit diesem Verzeichnislayout verwenden. Niemals Schlüssel im Quellcode, Chat oder Workflow-Inputs speichern.
- Workflow [Firefox sign and publish update](https://github.com/tennis-schiri/tennilo-tools/actions/workflows/firefox-sign-update.yml) auf main manuell auslösen.
- Workflow signiert unlisted bei AMO, prüft Paket-ID und Version, stellt die signierte XPI als Artefakt bereit und lädt XPI und Update-Manifest per FTPS hoch. Kein automatischer Upload bei Push.
- Nach erfolgreichem Lauf die signierte XPI aus dem Artefakt entpacken und in Firefox über about:addons → Zahnrad → Add-on aus Datei installieren. Alternativ die XPI aus dem AMO Developer Hub herunterladen.
- Bei künftigen Versionen genügt nach Versionsanhebung der gleiche Workflow. Firefox sucht bei aktivierten Add-on-Updates unter https://www.tennilo.de/tools-updates/updates.json nach höheren Versionen. Während AutoRefresh aktiv ist, wird ein Update zurückgestellt, bis die Automatik manuell gestoppt oder Firefox neu gestartet wird.

### Betrieb
- Der Webordner und die signierten Dateien sind öffentlich per HTTPS erreichbar, aber nicht auf einer Produktseite verlinkt; kein Zugriffsschutz. GitHub-Artefakte im öffentlichen Repository sind ebenfalls nicht vertraulich.
- Das Skript veröffentlicht das Manifest zuletzt, nach erfolgreicher HTTPS-Prüfung der XPI. Bestehende neuere Versionen oder abweichende Pakete derselben Version werden nicht überschrieben.
- Wenn sign erfolgreich war, aber publish fehlschlägt, nur fehlgeschlagene Jobs erneut ausführen. Falls Mozilla signiert hat, der Signierjob aber abbricht, XPI im Developer Hub prüfen; nicht dieselbe Version erneut einreichen. Bei Bedarf manuelle Wiederherstellung per FTPS.
- Der Workflow **Firefox package** bleibt für unsignierte lokale Testpakete erhalten.

## Datenschutz und Review
Die Erweiterung sendet keine erhobenen Daten an eigene oder fremde Dienste. Ausschließlich normale Navigation im bereits angemeldeten Turniercockpit; Intervall und angelernte Schaltflächen bleiben lokal im Firefox-Profil. Kein Login-Automatismus, keine Zugangsdatenverarbeitung, keine Änderung von Turnierdaten. Für den vollständigen Praxistest ist ein berechtigter nuTurnier-Veranstalterzugang nötig. Keine persönlichen Zugangsdaten in öffentliche Review-Hinweise schreiben.

## Teststatus
0.1.0 und 0.1.1 wurden vom Anwender erfolgreich im echten Cockpit getestet. 0.1.4 wurde vom Anwender im ersten Praxistest bestätigt; die realen Grenzfälle der Datumserkennung und Wiederverbindung sind nicht vollständig geprüft. 0.2.0 wurde von Mozilla vorläufig freigegeben. 0.2.1 ergänzt den Update-Kanal. 0.2.1 und 0.2.2 wurden automatisch signiert und per FTPS veröffentlicht. Chrome und Edge 0.3.0 wurden vom Anwender im Praxistest bestätigt. Automatische Firefox-Installation der Folgeversion und Store-Updates in Chrome und Edge müssen noch bestätigt werden. Die Schalter müssen vor Ort angelernt werden. DOM-Strukturen und Redirect-Verhalten können Anpassungen erfordern. Zuerst mit dem zweiten Laptop und ohne Änderungen an der Turnierplanung testen.

## Rechte
Alle Rechte vorbehalten. Keine Open-Source-Lizenz. Interne Entwicklungsfassung.
