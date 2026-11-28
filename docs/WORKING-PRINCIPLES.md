# FocusForge – Working Principles (Flow Preservation)

## Stil & Ansatz
- **Minimalistisch aber nicht limitierend**: Weniger ist mehr, aber nie so wenig, dass es einschränkt.
- **Fragen statt annehmen**: Wenn unsicher, kurze Frage stellen. Nicht blind drauflosbauen.
- **Kreativ im Rahmen**: Kreativität innerhalb der Struktur, nicht außerhalb.
- **Umsetzung ohne Übertreibung**: "Mehr als ein Tagebuch" → "Tagebuch: Dankbarkeit, Wins, Sessions und freie Gedanken."
- **Keine Marketingfallen**: Bedingungsloses Geben gegen Gewohnheit. Kein Lead-Gen, kein Gating.
- **Passiv, nicht pushy**: Features anbieten, nicht aufdrängen. Support anfragen, nicht verkaufen.

## Architektur
- Vanilla JS, keine Build-Schritte, PWA, offline-fähig
- GitHub Pages (statisch) → kein Backend, kein Server
- LocalStorage für Daten, optional Cloud-Sync später (Supabase)
- Jede View ist eine Funktion in views.js, registriert in Views-Objekt
- i18n: DE/EN, Keys in i18n.js
- SW-Cache: Version bump bei jedem Deploy

## Großpunkte (Reihenfolge)
1. Mindset & Dankbarkeit (Großpunkt 2 – zuerst)
2. Prokrastination & Produktivität (Großpunkt 1 – zweitens)
3. Gesundheit (Großpunkt 3 – drittens, freigeschaltet nach Journey)
4. Gateway Experience (Monroe/Hemi-Sync)
5. Schattenarbeit (Jung)
6. Wahre Alchemie (Transmutation)

## Prinzipien für neue Features
- Immer fragen: "Dient das der Gewohnheitsbildung?"
- Immer fragen: "Ist das minimalistisch genug?"
- Immer fragen: "Kann der User es überspringen?"
- Keine Pflichtfelder im Onboarding (außer Name)
- Keine Gating (Features freischalten durch Nutzung, nicht durch Zahlung)
- Disclaimer bei Selbsttests (keine medizinische Beratung)
- Passiv bei Monetarisierung (anbieten, nicht verkaufen)

## Dateistruktur
- index.html: Struktur, Nav, Dropdown
- css/styles.css: Styling (Dark/Light, responsive)
- js/i18n.js: Übersetzungen
- js/store.js: LocalStorage State
- js/methods.js: 20 Methoden (18 + Shadow + Alchemy)
- js/audio.js: Web Audio (SFX + Ambient)
- js/confetti.js: Confetti-Animation
- js/views.js: Alle Views (onboarding, home, methods, tasks, focus, insights, settings, mindset, diary, health, gateway, shadow, alchemy, selftests)
- js/app.js: Router, Init, Dropdown, Nav-Locking
- sw.js: Service Worker (Cache-Version bumpen!)
- docs/: Theoretische Strukturen (punkt2, punkt3)

## Wichtige Patterns
- `const st = Store.get()` am Anfang jeder View
- `html()` für Rendering, `applyI18n()` danach
- `toast()` für Feedback
- `AudioFX.click/success/chime()` für Sound
- `Confetti.burst()` für Erfolge
- `Store.update(s => {...})` für State-Änderungen
- `recalcLevel(s)` nach XP-Änderungen
- Error-Boundary in navigate() fängt Fehler ab

## Was NICHT zu tun ist
- Keine Accounts/Pflicht-Login
- Keine Push-Benachrichtigungen ohne Opt-in
- Keine Gamification, die zum Selbstzweck wird
- Keine "mehr als..."-Übertreibungen in UI-Texten
- Keine Features, die den User überfordern
- Keine Hardcoded-Strings in der UI (i18n nutzen, außer bei neuen Features wo Keys fehlen)

## Kontaktaufnahme (geplant)
- Passiv: "Unterstützung anfragen" Button in Settings/Mindset
- Konfigurierbar: E-Mail, WhatsApp, Calendly-Link
- User konfiguriert in Settings, Besucher sehen Buttons
- Kein Backend nötig (mailto:, wa.me, Calendly-Embed)
- Optional: "Ich möchte Unterstützung"-Flag lokal speichern