# OpenRilievo BIM — v1.0.10-rc7 (14 dicembre 2026)

> **Candidata beta:** `v1.0.10-rc7` · **Data:** `14 dicembre 2026` · **Licenza codice:** `EUPL-1.2` · **Documentazione:** `CC BY-SA 4.0`
> **Architettura:** Geometria e riconoscimento fotografico elaborati nel browser (`CSP connect-src 'none'`, senza invio delle foto a un servizio AI). *Nota trasparente: la digitazione dei comandi è 100% offline; la dettatura vocale usa il servizio del browser/dispositivo.*

### Collegamenti rapidi per chi valuta oggi
| Risorsa | Link stabile |
| :--- | :--- |
| **Sito OpenRilievo** | https://openrilievo.it/ |
| **App Web HTTPS (Basic & Expert)** | https://openrilievo.it/app.html |
| **Partenza guidata stanza 4×3 (isolata)** | https://openrilievo.it/app.html?guided=1 |
| **Copia HTML autonoma offline** | [`OpenRilievo_BIM_v1.0.10-rc7.html`](./OpenRilievo_BIM_v1.0.10-rc7.html) |
| **Risultati e sperimentazioni (Evidenze)** | [`docs/evidenze.md`](./docs/evidenze.md) · [`evidenze.html`](https://openrilievo.it/evidenze.html) |
| **Sperimenta nel tuo ente (Protocollo PA)** | [`sperimenta-ente.html`](https://openrilievo.it/sperimenta-ente.html) · [`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`](./docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md) |
| **Manuale operativo completo** | [`docs/manuale.html`](https://openrilievo.it/docs/manuale.html) |
| **Test automatici riproducibili (`20/20`)** | [`tests/run-tests.mjs`](./tests/run-tests.mjs) · [`tests/playwright-e2e.mjs`](./tests/playwright-e2e.mjs) |
| **Campione storico IFC4X3 (`v1.0.0`)** | [`examples/Demo_01_Appartamento_Completo_IFC4X3.ifc`](./examples/Demo_01_Appartamento_Completo_IFC4X3.ifc) |
| **Campione sintetico RC2 (`v1.0.8`)** | [`examples/Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc`](./examples/Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc) · [`IFC4 Termico`](./examples/Demo_RC2_Appartamento_v1.0.8_IFC4_Termico.ifc) |
| **Specifica tecnica Block C (bozza Expert)** | [`docs/SPEC_TERMOTECNICA_C.md`](./docs/SPEC_TERMOTECNICA_C.md) · [`docs/schema_termotecnico_c.json`](./docs/schema_termotecnico_c.json) |
| **URL per Agenda Digitale 2026** | URL per Agenda Digitale 2026 https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/ → [OpenRilievo.it](https://openrilievo.it/) |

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
- **`IFC4X3_ADD2`** (report `r372554954`, 10/12/2026 su `DEMO_Appartamento_Completo_v1.0.3_IFC4X3`): 0 errori (STEP, Schema EXPRESS, 25/25 Normative Rules, 7/7 Industry Practices).
- **`IFC4 Termico`** (report `r918678735`, 10/12/2026 su `DEMO_Appartamento_Completo_v1.0.3_IFC4_Termico`): 0 errori, 0 warning (Header, STEP, Schema, 21/21 Normative Rules, 6/6 Industry Practices).
- Vedi [`docs/IFC4X3_VALIDATION_REPORT.md`](./docs/IFC4X3_VALIDATION_REPORT.md) *(verifica di conformità su singoli file esportati; non costituisce certificazione commerciale)*.

### Prima sperimentazione PA documentata (10/12/2026)
- Una prima sperimentazione qualitativa presso un ufficio tecnico comunale in Abruzzo ha interessato tre immobili con configurazioni planimetriche diverse. Il riscontro suggerisce di proseguire le prove su immobili più complessi per quantificare tempi e costi. Nessuna adozione formale documentata.

## Autore, Contatto e Licenza
- **Autore e referente:** Piergiorgio Marchione — contatto: `piergiorgiomarchione@gmail.com`
- **Licenza software:** [EUPL-1.2](./LICENSE) · **Documentazione:** CC BY-SA 4.0


## Modalità di distribuzione, Flusso Dati e Modalità PA (`v1.0.10-rc7`)
- **HTML autonomo (`OpenRilievo_BIM_v1.0.10-rc7.html`):** singolo file eseguibile offline senza server né service worker.
- **PWA installata (`https://openrilievo.it/`):** cache locale gestita da `sw.js` con guida minima offline esplicita (`guida-offline.html`) per pagine di documentazione mai aperte prima.
- **Documentazione remota:** accessibile online e messa in cache solo dopo la prima visita.
- **Modalità PA (Zero Esterni):** disattiva mappe online (OSM/Esri/Catasto AdE), voce cloud e link esterni di segnalazione; dettagli completi in [`docs/FLUSSO_DATI.md`](docs/FLUSSO_DATI.md).
- **Validazioni e collaudi:** i report buildingSMART (`r918678735`, `r372554954`) si riferiscono esclusivamente ai singoli file campione della `v1.0.3`. Vedi [`docs/CASO_DIMOSTRATIVO_RIPRODUCIBILE.md`](docs/CASO_DIMOSTRATIVO_RIPRODUCIBILE.md), [`docs/PROTOCOLLO_TEST_5_UTENTI.md`](docs/PROTOCOLLO_TEST_5_UTENTI.md) e [`docs/GBXML_SCHEMA_PROVENIENZA.md`](docs/GBXML_SCHEMA_PROVENIENZA.md).
## v1.0.10-rc7 (2026-12-14) — Verifica importazione, località e integrità del pacchetto

## v1.0.10-rc6 (2026-12-14) — Misure dettate e numerazione automatica dei vani

## v1.0.10-rc5 (2026-12-13) — Pareti adiacenti e navigazione mobile

- Correzione del ridimensionamento dei vani adiacenti. Test automatico con pareti 2.2 e 3.3, pavimento e importazione del PDF catastale.

## v1.0.10-rc4 (2026-12-13) — Collaudo indipendente

- Stato beta. Il RAI resta un confronto geometrico. Un infisso interessato senza conferma mantiene l'esito preliminare, anche quando il rapporto supera la soglia. Abachi, riepilogo, proprietà, 3D e relazioni leggono lo stesso stato.
- Catalogo, foto e comandi non costituiscono una misura verificata. Dopo il riscontro sul posto, selezionare l'infisso e impostare Stato misure in Proprietà. Una variazione delle quote o della modalità di apertura invalida la conferma. Ricontrollare anche le vecchie conferme provenienti da versioni precedenti.
- Verifiche aggiuntive con node tests/rai-rc4.mjs e node tests/standard-openings.mjs. Dati del Test Lab conservati con la versione originaria. Nessun risultato del pilota reale è stato anticipato.
- I confronti riguardano il modello geometrico e non attestano conformità. Restano necessari i controlli del tecnico su ambiente, superficie netta, effettiva parte vetrata e apribile, fattori e criteri applicabili.



### Mappe e verifiche

Le mappe sono facoltative. Se le attivi, il browser comunica l’indirizzo IP e l’area geografica visualizzata ai fornitori selezionati (OpenStreetMap, Esri o Catasto AdE). Il progetto non viene inviato ai fornitori delle mappe.

Sono in corso verifiche indipendenti per confermare tempi, precisione e usabilità in condizioni reali. [Versione di riferimento e collaudo](./candidatura.html)
