# OpenRilievo BIM (`v1.62_2026`)

👉 **[Apri il sito ufficiale `openrilievo.it`](https://openrilievo.it/)** · **[▶ Avvia subito l'App (`app.html`)](https://openrilievo.it/app.html)** · **[📖 Manuale Operativo](https://openrilievo.it/docs/manuale.html)**

**Web App OpenBIM & CAD 100% offline (file singolo HTML + PWA)** per il rilievo edilizio speditivo, la restituzione 2D/3D, gli abachi e l'esportazione aperta **IFC4X3_ADD2**, **IFC4 Termico**, **gbXML** e **DXF AC1015**.

- **Autore:** P. Marchione
- **Licenza codice:** [EUPL-1.2](LICENSE) (conforme art. 69 CAD / AgID)
- **Licenza documentazione:** CC BY-SA 4.0
- **Traguardo OpenBIM (08/12/2026):** esportazioni validate sul [buildingSMART International Validation Service](https://validate.buildingsmart.org/) — vedi [Report Validazione IFC](docs/IFC4X3_VALIDATION_REPORT.md).
  - **`IFC4X3_ADD2` (`r999200887`):** **Valid** su STEP Syntax, IFC Schema, **25/25 Normative IFC Rules** e **7/7 Industry Practices** (**0 errori**).
  - **`IFC4 Termico` (`r453077106`):** **No issues recorded** (**0 errori e 0 warning** su Header, STEP, Schema, **21/21 Normative Rules** e **6/6 Industry Practices**).
- **Architettura file pubblicati:**
  - `index.html` — Pagina vetrina leggibile per utenti non tecnici e PA (compilata da `src/landing.html`, zero cookie, workflow dinamico muto generato da Playwright CI).
  - `app.html` — Indirizzo web stabile dell'applicazione (usato anche come `start_url` della PWA).
  - `OpenRilievo_BIM_v1.62_2026.html` — Copia identica byte-per-byte di `app.html` con numero di versione nel nome, per il download offline immediato.

## Build, Test e Cattura Showcase Playwright
```bash
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
node scripts/capture-manual.mjs
```
Per la verifica IFC statica locale (inclusi controlli STEP ASCII, Header Policy, `IFC102`, `QTY001`, `PSE001`, `GRF003`):
```bash
python3 scripts/validate-ifc.py <modello.ifc>
```

## Aggiornamento e Rollback senza perdita dati
1. Prima dell'aggiornamento esportare un backup `.json` di ciascun rilievo.
2. Sostituire `index.html`, `app.html`, `OpenRilievo_BIM_v1.62_2026.html`, `sw.js` e `manifest.webmanifest`.
3. Per effettuare rollback a una versione precedente, ripristinare i file relativi e reimportare il backup `.json`.
