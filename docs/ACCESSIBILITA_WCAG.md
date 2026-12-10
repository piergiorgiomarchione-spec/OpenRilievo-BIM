# Stato Tecnico Accessibilità — OpenRilievo BIM `v1.0.1`

- **Software:** OpenRilievo BIM `v1.0.1`
- **Data aggiornamento:** 2026-12-10
- **Stato dichiarazione trasparente:** **Controlli automatici superati; audit manuale completo con lettori schermo pianificato per `v1.2.0`.** Il software non dichiara conformità formale WCAG 2.1 AA fino al completamento delle prove con utenti e tecnologie assistive su dispositivi reali (`publiccode.yml: lineeGuidaDesign: false`).

## Tab. 1 — Verifiche automatiche completate vs collaudi manuali aperti

| Ambito WCAG 2.1 | Stato in `v1.0.1` | Dettaglio verificabile |
| :--- | :--- | :--- |
| Etichette campi form (`1.3.1` / `3.3.2` / `4.1.2`) | **✅ Superato (69/69 = 100%)** | Tutti i 69 `<input>`, `<select>` e `<textarea>` in `src/body.html` hanno `<label for="...">` o `aria-label`; i campi dinamici dell'ispettore (`17_UI.js`) generano `id` + `htmlFor` univoci. Verificato automaticamente in CI (`tests/run-tests.mjs [17/17]`). |
| Viewport zoom (`1.4.4`) | **✅ Superato** | Assenza di `user-scalable=no` e `maximum-scale=1.0`. |
| Modali ARIA (`role="dialog"`, `aria-modal="true"`) | **✅ Superato** | Presente su tutti i modali principali; stato `role="status"` su `#toast`. |
| Target touch ergonomici (`2.5.5` / `2.5.8`) | **✅ Migliorato (`>= 44×44 px`)** | Media query `@media (pointer: coarse)` applica `min-height: 44px; min-width: 44px` su toolbar, tab, dock, HUD e campi form touch. |
| Lettori schermo (NVDA, VoiceOver, TalkBack) | **⏳ Aperto (pianificato `v1.2.0`)** | Collaudo manuale con utenti reali e navigazione tastiera su canvas 2D/3D da documentare con verbale dedicato. |
| Leggibilità PDF / Fascicolo PA stampato | **⏳ Aperto** | Da verificare su stampa fisica multi-piano con ingrandimento. |
