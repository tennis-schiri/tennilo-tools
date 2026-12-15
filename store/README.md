# TENNILO Tools — Store-Unterlagen (interne Verteilung)
Nur Firefox, Chrome und Edge. Kein öffentlicher Store-Eintrag, keine Produktankündigung.

## Konten und Upload
- [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole): einmalige kostenpflichtige Entwicklerregistrierung, Konto und ggf. Identität bestätigen. Sichtbarkeit **Nicht gelistet / Unlisted** (Link allein kein Zugangsschutz); alternativ **Private** für ausdrücklich zugelassene Tester.
- [Microsoft Partner Center](https://partner.microsoft.com/dashboard): Edge-Erweiterungsprogramm registrieren; gemäß Microsoft keine Registrierungsgebühr. Sichtbarkeit **Hidden / Ausgeblendet**.
- In beiden Stores dasselbe **innere** Chromium-ZIP aus dem Workflow-Artefakt hochladen. Firefox-XPI ist dafür nicht geeignet. Kein selbst erzeugter CRX.
- Icon: tennilo-128.png aus dem separaten Store-Assets-Artefakt. Für die Screenshots eine echte 1280 × 800 Aufnahme der Erweiterung ohne persönliche Daten, reale Matchdaten, interne URLs oder Sitzungskennungen verwenden; falls Testansicht, klar kennzeichnen. Store-Formular kann weitere grafische Assets verlangen. Keine erfundenen produktiven Turnierdaten oder offiziellen nu-Logos.
- Datenschutzinformation: nach tatsächlicher Veröffentlichung https://www.tennilo.de/tools-updates/privacy.html eintragen. Separate Veröffentlichung mit Workflow [Privacy upload](https://github.com/tennis-schiri/tennilo-tools/actions/workflows/tools-privacy-upload.yml). Vor Einreichung Angaben zum Verantwortlichen anhand des Impressums und Datenpraxis kontrollieren.
- Review und Freigabe durch Store erforderlich. Keine automatische Einreichung eingerichtet. Nach erster Freigabe Store-IDs und API-Möglichkeiten prüfen; Schlüssel ausschließlich in GitHub Secrets.

## Listing
**Name:** TENNILO Tools

**Kurzbeschreibung:** Automatische Aktualisierung der Turniercockpit-Anzeige in nuTurnier.

**Beschreibung:** TENNILO Tools ist eine unabhängige Browser-Erweiterung für die interne Turnierleitung. Sie aktualisiert auf ausdrücklichen Start einen ausgewählten Turniercockpit-Tab, versucht die Anzeige desselben Turniers und den heutigen Tag wiederherzustellen und unterstützt die Wiederverbindung nach vorübergehenden Netzwerkproblemen. Aktualisierungsintervalle und angelerntes Anzeigeverhalten bleiben lokal im Browser. Keine automatische Anmeldung, keine Änderung von Spielterminen, Ergebnissen oder Turnierdaten. Keine offizielle Erweiterung von nuTurnier oder Verbindung zum Anbieter. Die Nutzung setzt einen berechtigten Turnierveranstalterzugang voraus.

**Kategorie:** Produktivität (bzw. passende Kategorie im Store).

## Privacy and permission justifications (English, ready for reviewer)
Single purpose: Refresh a user-selected, already authenticated nuTurnier tournament cockpit display and restore its display controls for tournament officials.

- tabs: identify the user-selected display tab, verify it still belongs to the intended tournament and reload or restore that tab only.
- storage: store the selected refresh interval and learned display-control locators locally; Chromium session storage preserves the active display state across service-worker suspension.
- webNavigation: detect network failures during an active refresh and trigger limited recovery, not monitor unrelated browsing.
- alarms: schedule Chromium refreshes and bounded retries when its background service worker is inactive.
- https://tende-apps.liga.nu/*: identify authorized tournament pages, read visible display date and controls, and restore the same cockpit view. No other websites are accessed by content scripts.
- Remote code: no. All executable code is packaged with the extension; the browser handles regular store updates.
- Data handling: selected tab/navigation URL, visible tournament identifier, date and display-control labels/selectors are processed locally solely for the display feature. Preferences and learned locators persist locally; active Chromium state resides in session storage. No analytics, no collection or transmission to the developer, no advertising or sale, no synchronization. Review store data-category questions according to their exact wording; do not claim no local data processing.
- Certification notes: A legitimate nuTurnier organizer account is needed to exercise real cockpit functions. No production credentials are supplied. Without an authorized test account, reviewers can verify popup, version and disabled-state behavior; full functional review requires authorized access. No account is created or bypassed.

## References
- https://developer.chrome.com/docs/webstore/register
- https://developer.chrome.com/docs/webstore/cws-dashboard-distribution
- https://developer.chrome.com/docs/webstore/cws-dashboard-listing
- https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension
