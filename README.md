# TENNILO Tools — 0.1.0

Interner Firefox-Prototyp für die Turnierleitung. Öffentliches Quellrepository, keine Produktveröffentlichung, keine offizielle Verbindung zu nu oder anderen Plattformen.

## Installation (temporär)
1. Repository über Code → Download ZIP laden und entpacken.
2. Firefox: `about:debugging#/runtime/this-firefox` öffnen, **Temporäres Add-on laden** wählen und die Datei `manifest.json` im entpackten Ordner auswählen.
3. Das Add-on über das Erweiterungen-Menü öffnen. Nach einem Firefox-Neustart erneut laden.

## Einrichtung am Anzeige-Laptop
1. Regulär anmelden, Turnierübersicht öffnen.
2. Im Add-on **Cockpit-Schalter anlernen** wählen. Innerhalb von 30 Sekunden den tatsächlichen Cockpit-Schalter oben rechts einmal anklicken.
3. Im Cockpit bei offener rechter Matchleiste **Matchleiste anlernen** wählen und den echten Einklapp-Schalter einmal anklicken.
4. Gewünschten Tag auswählen und im Add-on **Automatik starten**. Standard: 30 Sekunden.
5. Mit **Automatik stoppen** beenden. **Jetzt aktualisieren** löst einen sofortigen Durchlauf aus.

Die Einstellungen gelten nur für diesen Tab und diese Firefox-Sitzung. Kein Zugangsdatenzugriff, keine Speicherung von Matchdaten, keine externen Requests. Reload und Wiederöffnung nutzen die normale angemeldete Browser-Sitzung. Kein automatischer Login und keine Bearbeitung von Spielterminen. Unbekannte Seiten, abweichende Turnier-ID und nicht erkannte Schalter führen zum Stopp. Der erkannte Turniertag wird verglichen, noch nicht automatisch wieder ausgewählt. Wenn die Matchleiste ohne aria-expanded bereits geschlossen ist, kann der Prototyp vorsichtshalber stoppen. Die Zeitangabe bestätigt das erneute Laden, nicht die Aktualität der Serverdaten.

## Teststatus
Noch nicht in der echten nuTurnier-Sitzung getestet. Die Schalter müssen vor Ort angelernt werden. DOM-Strukturen und Redirect-Verhalten können Anpassungen erfordern. Zuerst mit dem zweiten Laptop und ohne Änderungen an der Turnierplanung testen.

## Rechte
Alle Rechte vorbehalten. Keine Open-Source-Lizenz. Interne Entwicklungsfassung.
