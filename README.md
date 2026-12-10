# OpenRilievo BIM (`v1.0.2`)

👉 **[Apri il sito ufficiale `openrilievo.it`](https://openrilievo.it/)** · **[▶ Avvia subito l'App (`app.html`)](https://openrilievo.it/app.html)** · **[📖 Manuale Operativo](https://openrilievo.it/docs/manuale.html)** · **[🗺️ Roadmap](ROADMAP.md)**

**Nata per semplificare: semplice da usare e professionale.** Web App OpenBIM & CAD **100% locale** (file singolo HTML + PWA): **nessun dato lascia il dispositivo, nessun abbonamento e nessuna AI**.

- **Autore:** P. Marchione (aperta a co-manutentori ed Enti partner PA — vedi [`ROADMAP.md`](ROADMAP.md))
- **Licenza codice:** [EUPL-1.2](LICENSE) (conforme art. 69 CAD / AgID) · **Documentazione:** CC BY-SA 4.0
- **Tre Modalità:** **BASIC Mode** (Misura Casa) · **EXPERT Mode** (Tecnico CAD / OpenBIM) · **~~EMERGENZA (Schede AeDES)~~** *(Coming Soon in `v1.1`)*
- **Validazione buildingSMART International (09/12/2026):** vedi [Report Validazione IFC](docs/IFC4X3_VALIDATION_REPORT.md).
  - **`IFC4X3_ADD2` (`r331838529`, 121,8 kB):** **0 errori** su STEP Syntax, IFC Schema, **25/25 Normative IFC Rules** e **7/7 Industry Practices** (MVD corretto a `ReferenceView` in `v1.0.2`).
  - **`IFC4 Termico` (`r877962310`, 39,4 kB):** **No issues recorded** (**0 errori e 0 warning** su Header, STEP, Schema, **21/21 Normative Rules** e **6/6 Industry Practices**).
- **3 Modelli IFC4X3 completi inclusi in `examples/`:** Appartamento Completo (8 vani), Villetta Bifamiliare (2 piani PT+P1), Palazzina 4 Piani con Garage al PT e Ascensore.
- **Sicurezza & Privacy:** `CSP connect-src 'none'`, hash SHA-256 sugli script inline, cifratura locale opzionale **AES-256-GCM** (`.orsec.json`), 69/69 campi form etichettati WCAG.

## Build, Test Bloccanti e Cattura Showcase Playwright
```bash
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
python3 scripts/validate-ifc.py examples/Demo_01_Appartamento_Completo_IFC4X3.ifc
python3 scripts/validate-gbxml-xsd.py examples/Demo_01_Appartamento_gbXML_601.xml
python3 scripts/validate-ifcopenshell-ezdxf.py --strict examples/Demo_01_Appartamento_Completo_IFC4X3.ifc examples/Demo_02_Villetta_Bifamiliare_IFC4X3.ifc examples/Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc
node scripts/capture-manual.mjs
```
