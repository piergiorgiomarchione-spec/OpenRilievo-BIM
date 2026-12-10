# OpenRilievo BIM — v1.0.3 (10 dicembre 2026)

> **Versione corrente:** `v1.0.3` · **Data:** `10 dicembre 2026` · **Licenza codice:** `EUPL-1.2` · **Documentazione:** `CC BY-SA 4.0`
> **Architettura:** Elaborazione 100% locale nel browser (`CSP connect-src 'none'`, zero cloud, zero AI). *Nota trasparente: la digitazione dei comandi è 100% offline; la dettatura vocale usa il servizio del browser/dispositivo.*

### Collegamenti rapidi per chi valuta oggi
| Risorsa | Link stabile |
| :--- | :--- |
| **App Web HTTPS (Basic & Expert)** | https://openrilievo.it/app.html |
| **Partenza guidata stanza 4×3 (isolata)** | https://openrilievo.it/app.html?guided=1 |
| **Copia HTML autonoma offline** | [`OpenRilievo_BIM_v1.0.3.html`](./OpenRilievo_BIM_v1.0.3.html) |
| **Risultati e sperimentazioni (Evidenze)** | [`docs/evidenze.md`](./docs/evidenze.md) · [`evidenze.html`](https://openrilievo.it/evidenze.html) |
| **Sperimenta nel tuo ente (Protocollo PA)** | [`sperimenta-ente.html`](https://openrilievo.it/sperimenta-ente.html) · [`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`](./docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md) |
| **Manuale operativo completo** | [`docs/manuale.html`](https://openrilievo.it/docs/manuale.html) |
| **Test automatici riproducibili (`20/20`)** | [`tests/run-tests.mjs`](./tests/run-tests.mjs) · [`tests/playwright-e2e.mjs`](./tests/playwright-e2e.mjs) |
| **Progetto campione IFC4X3_ADD2** | [`examples/Demo_01_Appartamento_Completo_IFC4X3.ifc`](./examples/Demo_01_Appartamento_Completo_IFC4X3.ifc) |
| **Specifica tecnica Block C (bozza Expert)** | [`docs/SPEC_TERMOTECNICA_C.md`](./docs/SPEC_TERMOTECNICA_C.md) · [`docs/schema_termotecnico_c.json`](./docs/schema_termotecnico_c.json) |
| **Riferimento candidatura Agenda Digitale 2026** | Versione alla candidatura: **`v1.29_26`** (10/12/2026) · URL indicato nel modulo: https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/ · Repo: https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM *(cronologia preservata, nessuna evidenza retrodatata)* |

---

## Limiti noti (dichiarazione trasparente)
- **Precisione metrica:** OpenRilievo BIM è uno strumento di rilievo speditivo e modellazione parametrica; non sostituisce rilievi laser scanner TLS per certificazioni millimetriche.
- **Verifiche RAI e climatizzazione:** il confronto RAI separa superficie illuminante utile e superficie apribile senza tolleranze implicite, ma **non** costituisce attestazione di agibilità né calcolo FLDm; i coefficienti volumetrici HVAC sono ipotesi orientative e non sostituiscono il calcolo termotecnico Legge 10 / UNI EN 12831-1.
- **Dettatura vocale:** digitare nella barra comandi funziona 100% offline; l'attivazione del microfono (su consenso esplicito) dipende dal browser/sistema operativo e può utilizzare servizi vocali esterni.
- **Modulo termotecnico avanzato (Block C) e AeDES:** documentati come specifiche/roadmap e **non** attivi come funzioni di produzione.

---

## Build, Test e Validazione Riproducibile
```bash
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
python3 scripts/validate-ifc.py examples/Demo_01_Appartamento_Completo_IFC4X3.ifc
python3 scripts/validate-gbxml-xsd.py examples/Demo_01_Appartamento_gbXML_601.xml
```

### Validazione OpenBIM buildingSMART (riferita a singoli file campione)
- **`IFC4X3_ADD2`** (report `r331838529`, 09/12/2026 su `DEMO_Appartamento_Completo_IFC4X3`): 0 errori (STEP, Schema EXPRESS, 25/25 Normative Rules, 7/7 Industry Practices).
- **`IFC4 Termico`** (report `r877962310`, 09/12/2026 su `DEMO_Appartamento_Completo_IFC4_Termico`): 0 errori, 0 warning (Header, STEP, Schema, 21/21 Normative Rules, 6/6 Industry Practices).
- Vedi [`docs/IFC4X3_VALIDATION_REPORT.md`](./docs/IFC4X3_VALIDATION_REPORT.md) *(verifica di conformità su singoli file esportati; non costituisce certificazione commerciale)*.

## Autore, Contatto e Licenza
- **Autore e referente:** Piergiorgio Marchione — contatto: `piergiorgiomarchione@gmail.com`
- **Licenza software:** [EUPL-1.2](./LICENSE) · **Documentazione:** CC BY-SA 4.0
