# Accessibilità · v1.0.18 · 19 dicembre 2026

Verifiche automatiche con Chromium su Linux e axe-core, con autorizzazione dello script di test nel profilo di misura. Nessuna violazione segnalata nelle 26 scansioni della versione corrente, comprese le viste di lavoro. Controllati anche larghezza del manuale e nomi dei comandi. Nel file storico autonomo 1.0.17 rimangono segnalazioni ARIA. La versione corrente si apre da app.html.

Occorre ancora provare l’intero percorso con tastiera, ingrandimento, NVDA, VoiceOver e TalkBack su dispositivi fisici. Le prove automatiche non attestano conformità WCAG. Di seguito si conserva la scheda storica.

## Archivio · Stato Tecnico Accessibilità — OpenRilievo BIM `v1.0.9`

- **Software:** OpenRilievo BIM `v1.0.9` (revisione pre-pubblicazione 2026-12-12)
- **Stato dichiarazione trasparente:** controlli automatici/strutturali aggiornati; **audit manuale con lettori di schermo (NVDA, VoiceOver, TalkBack) e verifica `axe-core` su browser reale ancora da completare prima di qualsiasi dichiarazione formale WCAG 2.1 AA** (`publiccode.yml: lineeGuidaDesign: false`).

## Verifiche applicate nella revisione `v1.0.9`
| Ambito WCAG 2.1 | Stato | Dettaglio |
| :--- | :---: | :--- |
| Etichette controlli form (`1.3.1` / `3.3.2` / `4.1.2`) | **✅ Verificato staticamente (`81/81`)** | Tutti i controlli in `src/body.html` sono associati a `<label for>` o `aria-label`. |
| Corrispondenza etichetta visibile / nome accessibile (`2.5.3`) | **✅ Corretto (0 mismatch)** | Allineati tutti i controlli in `src/body.html` e `src/landing.html` (`.brand`, `Altro`, `Selez.`, `Sicur.`, `Strum.`, `Crea stanza`, `Infissi`, `Voce`, `Catasto`, `Strutt.`, launcher). |
| Semantica `.tabs` e gruppi selezione Home (`4.1.2`) | **✅ Corretto** | Separato `#btnRenderStyle` dal `role="tablist"` dell'app; convertiti i 3 gruppi di selezione della Home a `role="group"` con `aria-pressed="true/false"`. |
| Tabelle scorrevoli da tastiera (`2.1.1`) | **✅ Corretto** | Aggiunto `tabindex="0" role="region"` e `:focus-visible` su tutti i contenitori `.tbl-wrap`. |
| Gestione e ripristino focus (`2.4.3`) | **✅ Corretto** | `openModal`/`closeModals` e il menu mobile `#btnNavMob`/`#mobNavDrawer` spostano il focus all'apertura, supportano `Escape` e ripristinano il focus sul controllo di origine alla chiusura. |
| Reflow 320 px (`1.4.10`) | **✅ Corretto via CSS** | Breakpoint `<= 420 px` e `<= 350 px` su `.hdr-inner`, `.brand`, `.ver-pill`, `.hdr-mob-actions` e `#btnNavMob`. *(Da confermare con screenshot Playwright a 320/360/390/768/1440 px in CI.)* |
| Lettori schermo reali (NVDA, VoiceOver, TalkBack) & `axe-core` live | **⏳ Non eseguito in sandbox** | Da eseguire in CI/browser reale e su dispositivi reali Samsung/iPhone. |
