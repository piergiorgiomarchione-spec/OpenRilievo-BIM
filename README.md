# OpenRilievo BIM — v1.0.27 (DICEMBRE 2026)

[Novità, controlli e limiti della versione 1.0.27](docs/v1.0.27.md). Prima di aprire un rilievo reale, conservarne una copia ZIP con gli allegati.

> **Versione:** `v1.0.27` · **Data:** `DICEMBRE 2026` · **Licenza codice:** `EUPL-1.2` · **Documentazione:** `CC BY-SA 4.0`
> **Architettura:** Geometria e riconoscimento fotografico elaborati nel browser (`CSP connect-src 'none'`, senza invio delle foto a un servizio AI). *Nota trasparente: la digitazione dei comandi è 100% offline; Web Speech può usare il servizio del browser/dispositivo; il pacchetto opzionale Whisper elabora l’audio localmente.*

**English:** https://openrilievo.it/app.html?lang=en enables metric English CAD commands and browser dictation (if supported). DOCFA export is disabled in this mode. Full translation of specialist dialogs and reports is not complete.

### Foto LAB

La [galleria](lab.html) raccoglie 6.300 anteprime sintetiche. Consulta il [registro](docs/test-lab/foto23/immagini.csv) e i [risultati per classe e luce](docs/test-lab/foto23/esiti.csv). Le 1.120 viste di verifica appartengono a 140 ambienti separati dallo sviluppo. Il riconoscimento propone riquadri da correggere o confermare. Le foto di un rilievo restano sul dispositivo.

### Uffici tecnici

[Corso pratico](https://openrilievo.it/sperimenta-ente.html#formazione) · [Prima prova](docs/Prova_30_minuti.pdf) · [Caso da documentare](docs/Caso_comunale.pdf) · [Protocollo proposto](docs/Protocollo_PA.pdf)

In Esporta, Patrimonio CSV e ODS producono un record per vano su tutti i piani. Controllare le associazioni geometriche e le aperture condivise. Il foglio è per uso interno. Nessuna compatibilità di caricamento MEF è dichiarata.

Le mappe online, se attivate, comunicano indirizzo IP e area visualizzata ai fornitori selezionati. Anche la dettatura può usare servizi esterni. Per il lavoro locale usare la copia offline e la modalità PA.

Sviluppo assistito da strumenti di IA e test pubblici. Disegno e calcoli non richiedono servizi di IA generativa. Per le verifiche usa una copia separata della cartella GitHub, che comprende anche i file multimediali.

### Collegamenti rapidi per chi valuta oggi
| Risorsa | Link stabile |
| :--- | :--- |
| **Sito OpenRilievo** | https://openrilievo.it/ |
| **App Web HTTPS (Basic & Expert)** | https://openrilievo.it/app.html |
| **Partenza guidata stanza 4×3 (isolata)** | https://openrilievo.it/app.html?guided=1 |
| **Copia HTML autonoma offline** | [`OpenRilievo_BIM_v1.0.27.html`](./OpenRilievo_BIM_v1.0.27.html) |
| **Risultati e sperimentazioni (Evidenze)** | [`docs/evidenze.md`](./docs/evidenze.md) · [`evidenze.html`](https://openrilievo.it/evidenze.html) |
| **Sperimenta nel tuo ente (Protocollo PA)** | [`sperimenta-ente.html`](https://openrilievo.it/sperimenta-ente.html) · [`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`](./docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md) |
| **Manuale operativo completo** | [`docs/manuale.html`](https://openrilievo.it/docs/manuale.html) |
| **Test automatici riproducibili (`20/20`)** | [`tests/run-tests.mjs`](./tests/run-tests.mjs) · [`tests/playwright-e2e.mjs`](./tests/playwright-e2e.mjs) |
| **Campione storico IFC4X3 (`v1.0.0`)** | [`examples/Demo_01_Appartamento_Completo_IFC4X3.ifc`](./examples/Demo_01_Appartamento_Completo_IFC4X3.ifc) |
| **Campione sintetico RC2 (`v1.0.8`)** | [`examples/Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc`](./examples/Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc) · [`IFC4 Termico`](./examples/Demo_RC2_Appartamento_v1.0.8_IFC4_Termico.ifc) |
| **Specifica tecnica Block C (bozza Expert)** | [`docs/SPEC_TERMOTECNICA_C.md`](./docs/SPEC_TERMOTECNICA_C.md) · [`docs/schema_termotecnico_c.json`](./docs/schema_termotecnico_c.json) |
| **Premi Agenda Digitale 2026** | [Scheda e prove](https://openrilievo.it/candidatura.html) · [Richiesta al Catalogo](https://github.com/italia/catalogo-software/issues/58) |

---

## Voce offline opzionale
La pagina [Whisper offline](voice-offline.html) importa il pacchetto Whisper Base multilingue INT8 separato (circa 103 MB). [Istruzioni, limiti acustici e licenze](docs/WHISPER_OFFLINE.md). Non è necessario per usare OpenRilievo BIM. Controlla sempre la trascrizione prima di eseguire il comando; nessun audio viene trasmesso dal modulo locale. Il pacchetto modello può essere distribuito come asset della release GitHub, separatamente dal repository e dall’HTML autonomo.

## Limiti noti (dichiarazione trasparente)
- **Precisione metrica:** OpenRilievo BIM è uno strumento di rilievo speditivo e modellazione parametrica; non sostituisce rilievi laser scanner TLS per certificazioni millimetriche.
- **Verifiche RAI e climatizzazione:** il confronto RAI separa superficie illuminante utile e superficie apribile senza tolleranze implicite, ma **non** costituisce attestazione di agibilità né calcolo FLDm; i coefficienti volumetrici HVAC sono ipotesi orientative e non sostituiscono il calcolo termotecnico Legge 10 / UNI EN 12831-1.
- **Dettatura vocale:** digitare nella barra comandi funziona 100% offline; l'attivazione di Web Speech (su consenso esplicito) dipende dal browser/sistema operativo e può utilizzare servizi vocali esterni; Whisper opzionale elabora localmente e richiede conferma delle parole e delle misure.
- **Modulo termotecnico avanzato (Block C) e AeDES:** documentati come specifiche/roadmap e **non** attivi come funzioni di produzione.

---

## Build, Test e Validazione Riproducibile
```bash
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
python3 scripts/validate-ifc.py examples/Demo_01_Appartamento_Completo_IFC4X3.ifc
python3 scripts/validate-gbxml-xsd.py examples/Demo_01_Appartamento_gbXML_601.xml
```

### Validazioni esterne dei campioni v1.0.17 · 20 dicembre 2026

Tre esportazioni della demo Appartamento sono state validate con il servizio online di buildingSMART. Gli esiti riguardano i file descritti nei PDF. Gli esempi v1.0.20 hanno verifiche locali distinte. Per l’Esteso la definizione di vista personalizzata non è riconosciuta come MVD standard.

| Campione | Errori | Avvisi | Rapporto |
|---|---:|---|---|
| Standard | 0 | 0 | [PDF r318936743](./docs/ifc/v1.0.17/DEMO_Appartamento_Completo_v1.0.17_IFC4X3-validation-report.pdf) |
| Termico | 0 | 0 | [PDF r411184305](./docs/ifc/v1.0.17/DEMO_Appartamento_Completo_v1.0.17_IFC4_Termico-validation-report.pdf) |
| Esteso | 0 | 1 · intestazione MVD | [PDF r865060524](./docs/ifc/v1.0.17/DEMO_Appartamento_Completo_v1.0.17_IFC4X3_Esteso-validation-report.pdf) |

### Archivio dei report buildingSMART · demo Appartamento completo v1.0.13 · 15 dicembre 2026

| Campione | Errori | Avvisi | Regole normative superate | Prassi superate | Report | Modello |
|---|---:|---:|---:|---:|---|---|
| IFC4X3 · Reference View | 0 | 0 | 25 | 8 | [PDF r273856499](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3-validation-report.pdf) | [IFC](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3.ifc) |
| IFC4 Termico | 0 | 0 | 21 | 6 | [PDF r819980280](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico-validation-report.pdf) | [IFC](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico.ifc) |
| IFC4X3 Esteso | 0 | 1 | 25 | 7 | [PDF r366104061](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso-validation-report.pdf) | [IFC](./docs/ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso.ifc) |

IFC430 è superata nel Reference View. L’unico avviso dell’Esteso riguarda l’assenza di una definizione di vista del modello (MVD) nell’intestazione. IFC430 non si applica all’Esteso. La verifica riguarda i file indicati e non certifica il software.

- Vedi [`docs/IFC4X3_VALIDATION_REPORT.md`](./docs/IFC4X3_VALIDATION_REPORT.md) *(verifica di conformità su singoli file esportati; non costituisce certificazione commerciale)*.

### Prima sperimentazione PA documentata (10/12/2026)
- Una prima sperimentazione qualitativa presso un ufficio tecnico comunale in Abruzzo ha interessato tre immobili con configurazioni planimetriche diverse. Il riscontro suggerisce di proseguire le prove su immobili più complessi per quantificare tempi e costi. Nessuna adozione formale documentata.

## Autore, Contatto e Licenza
- **Autore e referente:** Piergiorgio Marchione — contatto: `piergiorgiomarchione@gmail.com`
- **Licenza software:** [EUPL-1.2](./LICENSE) · **Documentazione:** CC BY-SA 4.0


## Modalità di distribuzione, Flusso Dati e Modalità PA (`v1.0.27`)
- **HTML autonomo (`OpenRilievo_BIM_v1.0.27.html`):** singolo file eseguibile offline senza server né service worker.
- **PWA installata (`https://openrilievo.it/`):** cache locale gestita da `sw.js` con guida minima offline esplicita (`guida-offline.html`) per pagine di documentazione mai aperte prima.
- **Documentazione remota:** accessibile online e messa in cache solo dopo la prima visita.
- **Modalità PA (Zero Esterni):** disattiva mappe online (OSM/Esri/Catasto AdE), voce cloud e link esterni di segnalazione; dettagli completi in [`docs/FLUSSO_DATI.md`](docs/FLUSSO_DATI.md).
- **Validazioni e collaudi:** i rapporti esterni si riferiscono ai campioni v1.0.13 e v1.0.17. Vedi [`docs/CASO_DIMOSTRATIVO_RIPRODUCIBILE.md`](docs/CASO_DIMOSTRATIVO_RIPRODUCIBILE.md), [`docs/PROTOCOLLO_TEST_5_UTENTI.md`](docs/PROTOCOLLO_TEST_5_UTENTI.md) e [`docs/GBXML_SCHEMA_PROVENIENZA.md`](docs/GBXML_SCHEMA_PROVENIENZA.md).
## Progetti ZIP nella v1.0.20

**Salva progetto** include il rilievo modificabile, le foto salvate, gli ultimi sorgenti PDF o immagine e DXF associati nella v1.0.20 e, dalla pianta visibile, un’anteprima. **Salva progetto completo** aggiunge IFC4X3, piante DXF a 1:100 e abachi CSV per piano. Conservare separatamente gli originali. Per riutilizzare i sorgenti come sfondo occorre ricaricarli e controllare la scala.

Usare **Apri progetto** sullo ZIP integro. La password facoltativa protegge il contenuto con AES-GCM e richiede OpenRilievo per riaprirlo. Non è una password del gestore ZIP. Non protegge i dati locali del browser. Conservare la password separatamente. Limiti di importazione di 120 voci e 64 MiB per archivio, fino a 36 MiB prima della protezione. Restano i limiti specifici per modello e foto. Le vecchie copie JSON e ZIP sono ancora leggibili.

## Distribuzione v1.0.27

- [Protocollo, esiti e limiti](docs/VERIFICA.md) e [libreria degli oggetti](catalogo.html).
- La distribuzione completa comprende sorgenti, pagine, immagini e video. Per il solo rilievo si può aprire il file HTML autonomo. La pagina iniziale del sito è index.html.
- PDF.js 4.10.38 di Mozilla, Apache 2.0, incluso per la selezione delle pagine raster e vettoriali. Nessun CDN. Fonte delle anagrafiche di riferimento e delle coordinate comunali: italian-cap-comuni-province 1.2.0, dati Garda Informatica. Licenze in docs.
- Gli esempi e i risultati storici mantengono le versioni di origine. Il RAI è un confronto geometrico da controllare. Clima e temperatura di progetto richiedono riscontro tecnico.
