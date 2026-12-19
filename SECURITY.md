# Politica di Sicurezza — OpenRilievo BIM (`v1.0.17`)

## Versioni supportate
- **`v1.0.17`** versione in collaudo. La v1.0.9 è conservata come riferimento storico.
- **`v1.46`–`v1.62` (serie beta storica):** archiviate e sostituite da `v1.0.9`.

## Modello di sicurezza implementato in `v1.0.17`

Il decoder JPEG2000 di PDF.js usa WebAssembly incorporato nel file. La direttiva CSP script-src ammette wasm-unsafe-eval per la compilazione WebAssembly. La compilazione dinamica di JavaScript tramite eval resta disabilitata.
- **Elaborazione locale del rilievo**. Attivando le mappe online, il browser comunica indirizzo IP e area visualizzata ai fornitori cartografici selezionati. Il progetto resta sul dispositivo.
- **Content-Security-Policy con hash SHA-256:**
  - `index.html` (vetrina pubblica): `script-src 'self' 'sha256-...'` (zero `'unsafe-inline'` sugli script).
  - `app.html` / `OpenRilievo_BIM_v1.0.17.html`: `script-src-elem 'self' 'sha256-...'` calcolato automaticamente in fase di build da `scripts/build-singlefile.mjs` (`object-src 'none'`, `base-uri 'none'`). La migrazione degli attributi `onclick` residui (`script-src-attr`) a event delegation pura è pianificata in `v1.2.0`.
- **Cifratura locale AES-256-GCM (`.orsec.json`):** esportazione e importazione cifrata 100% offline basata su WebCrypto (`AES-256-GCM` + `PBKDF2-SHA256`, 210.000 iterazioni, salt 16 B, IV 12 B e verifica di integrità SHA-256 del plaintext). Per dispositivi condivisi, salvare sempre i rilievi riservati in formato cifrato `.orsec.json` e cancellare i dati del browser a fine sessione.
- **Dettatura vocale (Web Speech API) — Avviso trasparente:** disabilitata di default con modale di consenso esplicito. La **digitazione nella barra comandi è 100% offline e locale**; la dettatura vocale utilizza invece il servizio del browser/sistema operativo, che potrebbe inviare l'audio a server remoti esterni alla CSP.
- **Validazione input e media:** sanitizzazione anti-XSS, blocco prototype-pollution, verifica magic bytes sui file caricati e strip EXIF su canvas.

## Segnalazione riservata di vulnerabilità
Non aprire issue pubbliche per vulnerabilità di sicurezza. Contattare il manutentore (P. Marchione) tramite canale privato sul repository GitHub o email indicata in `publiccode.yml`, allegando passi riproducibili su dati sintetici.
