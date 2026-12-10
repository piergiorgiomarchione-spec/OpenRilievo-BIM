# Politica di Sicurezza — OpenRilievo BIM (`v1.0.2`)

## Versioni supportate
- **`v1.0.2` (Stabile / Freeze LTS):** supportata per segnalazioni di sicurezza e aggiornamenti `v1.0.x`.
- **`v1.46`–`v1.62` (serie beta storica):** archiviate e sostituite da `v1.0.2`.

## Modello di sicurezza implementato in `v1.0.2`
- **Elaborazione 100% locale (`connect-src 'none'`):** nessun dato, rilievo, planimetria o foto viene trasmesso a server esterni o servizi AI.
- **Content-Security-Policy con hash SHA-256:**
  - `index.html` (vetrina pubblica): `script-src 'self' 'sha256-...'` (zero `'unsafe-inline'` sugli script).
  - `app.html` / `OpenRilievo_BIM_v1.0.2.html`: `script-src-elem 'self' 'sha256-...'` calcolato automaticamente in fase di build da `scripts/build-singlefile.mjs` (`object-src 'none'`, `base-uri 'none'`). La migrazione degli attributi `onclick` residui (`script-src-attr`) a event delegation pura è pianificata in `v1.2.0`.
- **Cifratura locale AES-256-GCM (`.orsec.json`):** esportazione e importazione cifrata 100% offline basata su WebCrypto (`AES-256-GCM` + `PBKDF2-SHA256`, 210.000 iterazioni, salt 16 B, IV 12 B e verifica di integrità SHA-256 del plaintext). Per dispositivi condivisi, salvare sempre i rilievi riservati in formato cifrato `.orsec.json` e cancellare i dati del browser a fine sessione.
- **Dettatura vocale (Web Speech API) — Avviso trasparente:** disabilitata di default con modale di consenso esplicito. La **digitazione nella barra comandi è 100% offline e locale**; la dettatura vocale utilizza invece il servizio del browser/sistema operativo, che potrebbe inviare l'audio a server remoti esterni alla CSP.
- **Validazione input e media:** sanitizzazione anti-XSS, blocco prototype-pollution, verifica magic bytes sui file caricati e strip EXIF su canvas.

## Segnalazione riservata di vulnerabilità
Non aprire issue pubbliche per vulnerabilità di sicurezza. Contattare il manutentore (P. Marchione) tramite canale privato sul repository GitHub o email indicata in `publiccode.yml`, allegando passi riproducibili su dati sintetici.
