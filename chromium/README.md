# TENNILO Tools — Chromium 0.3.0 (interner Test)
Firefox bleibt auf seiner eigenen freigegebenen Version. Die Chromium-Testfassung verwendet den aktuellen Firefox-Quellcode mit einem reproduzierbaren Manifest-V3-Build und einem Adapter für Chrome-APIs. Kein Umbau der Firefox-Dateien, kein öffentlicher Store-Eintrag.

## Installation
1. [Chromium test package](https://github.com/tennis-schiri/tennilo-tools/actions/workflows/chromium-package.yml) auf main starten.
2. Artefakt **tennilo-tools-chromium** herunterladen, äußere ZIP und die darin enthaltene Chromium-ZIP entpacken.
3. In Chrome chrome://extensions öffnen, Entwicklermodus einschalten, **Entpackte Erweiterung laden** wählen und den Ordner mit manifest.json auswählen. Edge: edge://extensions. Brave: brave://extensions. Vivaldi: vivaldi://extensions. Opera: opera://extensions (Unterstützung im jeweiligen Browser prüfen).
4. Symbol im Erweiterungsmenü anheften, regulär bei nuTurnier anmelden, Cockpit öffnen und wie in Firefox Automatik starten. Der ausgewählte Ordner muss erhalten bleiben.

## Unterschiede
- Manifest V3 Service Worker, kein künstliches Offenhalten des Workers. Browser-Alarme ab 30 Sekunden, Intervalle 30/60/120 Sekunden; Netzwerk-Wiederholungen 30/30/40/60/120 Sekunden.
- Aktive Anzeige wird im flüchtigen Erweiterungs-Sitzungsspeicher gesichert. Nach normalem Worker-Schlaf kann derselbe Tab weiterlaufen; nach Browser-Neustart, Extension-Update oder unerwartetem Abbruch mitten im Reload muss die Automatik neu gestartet werden. Ein anderer Tab oder ein anderes Turnier wird nicht übernommen.
- Alarme sind keine Echtzeit-Timer; Energiesparen, Standby und Browserlast können sie verzögern. Aktive Turnieranzeige mit ausgeschaltetem Standby testen.
- Einstellungen und angelernte Schalter werden lokal pro Browser gespeichert, nicht synchronisiert. Die Session enthält nur den Anzeigezustand inklusive der Cockpit-Navigationsadresse; keine Speicherung von Zugangsdaten/Matchdaten, keine Übermittlung an eigene Dienste.
- Minimale Chromium-Basis: Chrome 120, andere Chromium-Derivate einzeln testen.
- Entwicklermodus ist nur für interne Tests, noch keine Store-Signierung oder automatischen Store-Updates. Bei einem neuen ZIP die Dateien im gleichen Ordner ersetzen und in der Erweiterungsverwaltung neu laden. Keine Unternehmensrichtlinien oder Sicherheitseinstellungen umgehen.
- Für reguläre Chrome/Edge-Installationen und automatische Updates müssen die entsprechenden Store-Entwicklerkonten und nicht gelisteten bzw. ausgeblendeten Einträge separat eingerichtet werden. Safari ist eine gesonderte Apple-Portierung, noch nicht enthalten.
- Status: Quellcode, Build-Workflow und Simulationstests vorhanden. Reale Browser- und nuTurnier-Tests ausstehend.

Die Build-Transformation prüft die erwarteten Quelltextstellen; wenn sich Firefox-Code ändert, schlägt der Chromium-Build bei nicht mehr passendem Adapter absichtlich fehl.
