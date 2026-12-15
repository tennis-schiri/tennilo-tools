# TENNILO Tools — 0.1.3

Interner Firefox-Prototyp für die Turnierleitung. Öffentliches Quellrepository, keine Produktveröffentlichung, keine offizielle Verbindung zu nu oder anderen Plattformen.

## Installation (temporär)
1. Repository über Code → Download ZIP laden und entpacken.
2. Firefox: `about:debugging#/runtime/this-firefox` öffnen, **Temporäres Add-on laden** wählen und die Datei `manifest.json` im entpackten Ordner auswählen.
3. Das Add-on über das Erweiterungen-Menü öffnen. Nach einem Firefox-Neustart erneut laden.

## Einrichtung am Anzeige-Laptop
1. Regulär anmelden, Turnierübersicht öffnen.
2. Im Add-on **Cockpit-Schalter anlernen** wählen. Innerhalb von 30 Sekunden den tatsächlichen Cockpit-Schalter oben rechts einmal anklicken.
3. Im Cockpit bei offener rechter Matchleiste **Matchleiste anlernen** wählen und den echten Einklapp-Schalter einmal anklicken.
4. Im Add-on **Automatik starten**. Ziel ist immer der aktuelle Kalendertag in Europe/Berlin. Standard: 30 Sekunden.
5. Mit **Automatik stoppen** beenden. **Jetzt aktualisieren** löst einen sofortigen Durchlauf aus.

Das Aktualisierungsintervall und die angelernten Schalter werden lokal im Firefox-Profil gespeichert (Schalter separat je Turnier-ID). Nach erneutem Laden des Add-ons mit derselben ID oder Browserneustart stehen die Daten wieder zur Verfügung, sofern Firefox den lokalen Add-on-Speicher beibehält. Die Automatik startet aus Sicherheitsgründen nicht selbstständig: im gewünschten Anzeige-Tab einmal auf **Automatik starten** klicken. Über **Anlerndaten zurücksetzen** lassen sich die Schalter des geöffneten Turniers löschen. Beim Wechsel auf ein anderes Turnier die Schalter einmal neu anlernen. Keine Übernahme der nur im Arbeitsspeicher gehaltenen Anlerndaten aus 0.1.0. Kein Zugangsdatenzugriff, keine Speicherung von Matchdaten, keine externen Requests. Reload und Wiederöffnung nutzen die normale angemeldete Browser-Sitzung. Kein automatischer Login und keine Bearbeitung von Spielterminen. Unbekannte Seiten, abweichende Turnier-ID und nicht erkannte Schalter führen zum Stopp. Bei jedem Aktualisieren wird der heutige Kalendertag in Europe/Berlin neu berechnet. Ist er in einer eindeutigen Datumsauswahl verfügbar, wird er automatisch gewählt und überprüft. Bei eintägigen Turnieren ohne erkennbare Datumsauswahl bleibt die native Cockpit-Ansicht erhalten. Liegt heute außerhalb des Turniers oder lässt sich das Datum nicht bestätigen, bleibt die Ansicht für Tests vor dem Turnier sichtbar; das Add-on meldet dies ausdrücklich. Es wird kein beliebiger anderer Tag automatisch ausgewählt. Wenn die Matchleiste ohne aria-expanded bereits geschlossen ist, kann der Prototyp vorsichtshalber stoppen. Die Zeitangabe bestätigt das erneute Laden, nicht die Aktualität der Serverdaten.

## Teststatus
0.1.0 und 0.1.1 wurden vom Anwender erfolgreich im echten Cockpit getestet. Die Tagesnavigation in 0.1.3 wurde mit nachgebildeten DOM- und Browser-Schnittstellen geprüft; die reale Datumserkennung steht noch aus. Die Schalter müssen vor Ort angelernt werden. DOM-Strukturen und Redirect-Verhalten können Anpassungen erfordern. Zuerst mit dem zweiten Laptop und ohne Änderungen an der Turnierplanung testen.

## Rechte
Alle Rechte vorbehalten. Keine Open-Source-Lizenz. Interne Entwicklungsfassung.
