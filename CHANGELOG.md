## v1.0.29 · DICEMBRE 2026

- Semplificazione della selezione pareti e leggibilità delle etichette anche su smartphone.
- Correzione del raccordo nei nodi di pareti con spessori diversi.
- [Note, controlli e limiti](docs/v1.0.29.md).

## v1.0.28 · DICEMBRE 2026

- Rilievo e arredi: flusso di selezione più semplice, avvisi coincidenze, profili di muratura convenzionali e correzioni DEMO.
- Comandi tecnici: interpretazione locale ampliata, conferma delle misure esplicite e rifiuto delle ambiguità.
- [Note, controlli e limiti](docs/v1.0.28.md).

## v1.0.27 · DICEMBRE 2026

- Foto Parete: rilevamento a risoluzione adattiva dei corpi scaldanti, verifica delle cornici, placche e quadri elettrici; proposte incerte da controllare.
- Mantiene la parete condivisa dei vani adiacenti, i comandi IT/EN e il modulo Whisper offline della versione precedente.
- [Note, controlli e limiti](docs/v1.0.27.md).

## v1.0.26 · DICEMBRE 2026

- Vani adiacenti: parete condivisa unica, larghezza adattata alla parete selezionata, anteprima e annullamento.
- Interpretazione dei comandi tecnici IT/EN più robusta; dettatura opzionale Whisper locale separata, con conferma testuale.
- Foto Parete: correzione contorno delle portefinestre, radiatori e placche, riconoscimento automatico al tocco e quote da verificare.
- [Note, controlli e limiti](docs/v1.0.26.md).

## v1.0.25 · 25 dicembre 2026

- Ripristinata la coerenza del manifesto SHA-256, inclusi i documenti di audit.
- Modalità internazionale **beta**: selezione EN, comandi metrici in inglese, dettatura Web Speech `en-GB` quando consentita e supportata; DOCFA disponibile solo nella modalità italiana. L’interfaccia specialistica resta in parte italiana.
- [Note, comandi e limiti](docs/v1.0.25.md).

## v1.0.24 · 21 dicembre 2026

- Controlli sui file salvati, esportazioni IFC e DXF, interazioni, foto e comandi vocali.
- [Note di prova e limiti](docs/v1.0.24.md).

## v1.0.23 · 21 dicembre 2026

- Corretto il test dei download consecutivi. I backup riaperti conservano anche le etichette dei prospetti.
- Migliorate la scheda iniziale sui telefoni piccoli, la selezione delle pareti 3D e la leggibilità delle etichette dei vani.
- Aggiornato il riconoscimento locale delle porte. [Foto LAB](lab.html) mostra 6.300 immagini sintetiche con risultati su 1.120 viste.
- Allineati i fili delle pareti tra pianta, 3D e abachi. Corrette le misure 360° per stanze rettangolari ruotate. Riattivati gli sfondi JPG e PNG.
- Limitate le revisioni e aggiornati la gestione della cache offline e gli abachi CSV e ODS. [Dettagli e limiti](docs/v1.0.23.md).

## v1.0.22 · 21 dicembre 2026

- Seleziona la cucina in 3D. Tocca M1, M2 o un altro modulo per modificarlo. Il più verde aggiunge il pensile, il meno rosso lo rimuove. La cappa segue i fuochi. Ogni cucina può avere un lavello e un piano cottura, ciascuno su una base da 90 cm.
- Seleziona una scala e apri Proprietà con l'ingranaggio. Regola dislivello, alzata richiesta, pedata, larghezza e pianerottoli. Per due rampe a U imposta anche il distacco. Controlla l'alzata effettiva e l'ingombro nel riepilogo. La soletta in 3D ha spessore di 25 cm.
- I letti hanno cuscini arrotondati e una coperta. In Proprietà scegli i comodini a sinistra, a destra o su entrambi i lati.
- Il menu degli arredi ha una fascia dedicata sotto il disegno. La pianta distingue i quadri per numero di moduli, mostra la caldaia con diagonali tratteggiate e ridimensiona i presidi antincendio con lo zoom.
- In 3D sono visibili la porta dell'ascensore e le frecce di caldo e freddo. Il pannello impianti è più semplice.

## v1.0.21 · 21 dicembre 2026

- In Seleziona tocca i muri da raggruppare. Un secondo tocco toglie il muro dal gruppo. Con due muri puoi usare Cim/Raccorda per uno spigolo vivo o una giunzione a T. Come copia la tipologia del primo muro sugli altri. Una guida tratteggiata di 2 m accompagna il trascinamento.
- In Esporta IFC scegli separatamente un campione o un valore U per finestre e porte interne. Le scelte valgono per la sola esportazione.
- Icone delle viste più grandi, simboli diversi per Materiali e Tecnica, destinazione in corsivo. Le proprietà si aprono sopra la barra inferiore su telefono.
- In pianta trovi la scala accanto ad Altri e un riepilogo compatto in alto. Le sigle S, Vol e S.est indicano superficie interna, volume netto e superficie esterna. Tocca il riepilogo per modificare l’altezza.
- Le etichette dei vani e dei muri sono più chiare. Carica file mostra PDF e DXF anche in Basic.
- In 3D scegli Porta, Finestra o Portafinestra e tocca un tratto di parete libero. Con due dita puoi ancora avvicinare il modello prima di scegliere il punto.
- Le distanze A e B sono a metà altezza dell’infisso. Quando il taglio scende sotto la mezzeria, le guide restano appena sotto il taglio. Sul telefono il pannello occupa circa metà della superficie precedente.
- Le quote della parete sono rosse tratteggiate con fondo bianco. I contorni di sezione sono rossi continui e le sommità intere restano antracite.
- In pianta torna il Nord. Nel modello 3D si leggono i metri quadrati e lo stato del rapporto aeroilluminante. Verde indica esito geometrico positivo, rosso sotto soglia e ambra dati da verificare. Nessun pallino per vani esclusi dal calcolo.
- In 3D seleziona un infisso per vedere larghezza, altezza e distanze dai due bordi anche con le etichette spente. Tocca Bordo A o Bordo B per inserire la misura.
- In pianta tocca una quota rossa o usa Quote. Trascina la porta o la finestra lungo il muro.
- Migliorati i materiali, la gestione del Comune, i comandi vocali con il codice parete e l’orientamento della foto.
- Foto Parete usa direttamente Foto Lab JS con il pulsante Rileva Censiti, anche sui prospetti estratti da 360°. Non occorre scegliere un metodo. Il riconoscimento è sperimentale. Controlla tipi e quote prima di confermare. Se l’analisi è parziale compare un avviso.

## v1.0.20 · 20 dicembre 2026

- Due salvataggi ZIP riapribili, con protezione facoltativa. Il completo aggiunge IFC, DXF e abachi.
- Barra più compatta, tema dal cubo, gestione dei piani e guida in 14 passaggi.
- Vani e quote attivi nelle demo 3D, pavimenti automatici e destinazione libera con Altro.
- Esportazione per famiglie, DXF a 1:100 e collegamenti ai report storici.

## v1.0.19 · 20 dicembre 2026

- Motore WebGL 2 con vista multipiano, selezione per etichetta e finiture dei vani.
- Configuratore DXF, standard CAD locale, quantità e planimetrie sperimentali per DOCFA. [Uso e limiti](docs/v1.0.19.md).
- Guida al primo utilizzo, comandi di centratura e aggiornamenti del sito.

## v1.0.18 · 19 dicembre 2026

- Revisione interfaccia. Demo visibili e richiudibili, logo dalla pianta al volume e ritorno, versione sotto il simbolo. Impronte allineate ai file della revisione ce328f8.
- Corretto il salvataggio dei vani complessi e il rientro di vetri e parapetti.
- Strati in IFC, identità e quota dei piani nel Termico. Riscaldamento dichiarato e quantità stimate espliciti.
- Aggiornati i controlli climatici, il manuale su mobile, le etichette e l’avvio offline.
- Riepilogo segnalazioni in sola lettura, publiccode major 0 e collaudo XSD di entrambi i formati.
- Pubblicati i criteri delle prove fotografiche e i PDF di validazione dei campioni 1.0.17. [Dettagli](docs/v1.0.18.md).
- HTML di 4.287.725 byte. Con gzip livello 9 locale, 1.306.545 byte.

## v1.0.17 · 19 dicembre 2026

- Arredi e Impianti hanno due pulsanti indipendenti.
- Computo per vano e per faccia. Corrette le detrazioni per porte condivise.
- Migliorata la lettura dei contorni concavi DXF e la revisione degli infissi.
- Conservazione dei dati geografici, collegamenti in modalità PA e controlli di compilazione.
- Aggiornati i collegamenti alla copia offline e le sequenze di acquisizione del manuale.

## v1.0.16 · 19 dicembre 2026
 
- Barra A a scomparsa, cinque gruppi di strumenti e guida in dieci passaggi.
- Estensione ortogonale di facciata con divisione tra tramezzo interno e ritorno esterno da 30 cm da verificare. Corretto il raccordo della parete 1.4.
- Quote 3D sul filo interno a 20 cm sotto la sommità. Nuovo comando Luce studio per ombre di contatto e materiali.
- Il comando Carica PDF catastale apre la planimetria di riferimento.
- Corretti gli incroci tra le pareti nelle tre demo e le sovrapposizioni di codice e lunghezza in 3D.
- Cambio piano in BASIC, vista 3D multipiano persistente e ascensore senza portata preimpostata.
- DXF del piano attivo o archivio di tutti i livelli. Aggiunto controllo di equivalenza in browser.
- Pulsante Installa, icone per la schermata Home e quattro rotazioni del logo.



- Dati progetto compatti, navigazione dei livelli in 3D e zoom su touchpad.
- Villetta e palazzina ridisegnate. Controllo delle aperture e delle scale, abachi e volumi con terminali.
- Sezione ed esploso della parete esterna, profili mensili e bilancio preliminare della condensa.
- gbXML multipiano in due profili. Vedere [controlli e limiti](docs/v1.0.16.md).

## v1.0.15 · 17 dicembre 2026

- Barre BASIC ed EXPERT allineate, Centra vista, Dati progetto, comandi Comune e Proprietà, scelta guidata delle stratigrafie e spessori grafici rivisti.
- Guida in sei passi con porta e finestra, volumi nelle anteprime delle demo.
- Scheda Patrimonio CSV e ODS su tutti i piani, formazione PA, registro delle correzioni e materiali di sperimentazione.
- Le date dei collaudi e dei report esterni restano riferite ai campioni originali.

## v1.0.14 · 17 dicembre 2026

Le schede Rilievo BASIC e Rilievo EXPERT rispondono alla pressione sull’intera superficie. La schermata iniziale raccoglie tre demo con dati per piano, la guida rapida e i comandi per riprendere i rilievi. Il tour permette di esercitarsi su una copia. La mappa dei componenti include i nuovi test. La pagina AeDES presenta uno studio dimostrativo in sviluppo.

I report esterni rimangono riferiti ai tre campioni v1.0.13 del 15 dicembre 2026.

## v1.0.13 · 15 dicembre 2026

Separazione IFC4X3 ReferenceView e modello esteso, correzioni di salvataggio.

## v1.0.12 · 15 dicembre 2026
 
Muro concatenato, comandi da tastiera, interfaccia notebook, impianti FM, dati sanitari, stratigrafie e controsoffitti. Nuova prova di riapertura desktop12.

## v1.0.11 · 15 dicembre 2026

Pratica guidata, misure nette nei vani adiacenti, revisione territoriale, garage e blocchi DXF. Prove e limiti in docs/VERIFICA.md.

## v1.0.10-rc7 (2026-12-14) — Integrità del rilievo

- Correzioni per unità miste, infissi fuori parete, posizione degli infissi, Annulla e aperture RAI. Prove aggiuntive per i calcolatori PA.
- Importazione delle ante, gestione località non impostata e comuni omonimi. Dati climatici interni uniformati alla tabella comunale, da verificare prima dell'uso professionale.
- Controlli del pacchetto, correzioni guida, moduli e copertine. Le prove e le immagini storiche mantengono la versione originaria.

## v1.0.10-rc6 (2026-12-14) — Comandi vocali e testuali

- Le coppie di misure con asterisco, ×, x o «per» e unità in italiano sono lette prima del numero di vano.
- Le finestre fuori parete vengono segnalate senza sostituire le misure con quelle standard.
- Nuova dettatura con campo pulito e scorrimento alla fine della trascrizione.

## v1.0.10-rc5 (2026-12-13) — Pareti adiacenti e navigazione mobile

- Ridimensionamento ortogonale anche in presenza di pareti suddivise. Preferenza per il lato libero e controllo degli ingombri delle aperture.
- Comandi per il pavimento, intestazioni compatte, nuova planimetria catastale con dati identificativi rimossi.
- I risultati storici del laboratorio restano attribuiti alle versioni provate.

## v1.0.10-rc4 (2026-12-13) — Collaudo indipendente

- Stato beta. Il RAI resta un confronto geometrico. Un infisso interessato senza conferma mantiene l'esito preliminare, anche quando il rapporto supera la soglia. Abachi, riepilogo, proprietà, 3D e relazioni leggono lo stesso stato.
- Catalogo, foto e comandi non costituiscono una misura verificata. Dopo il riscontro sul posto, selezionare l'infisso e impostare Stato misure in Proprietà. Una variazione delle quote o della modalità di apertura invalida la conferma. Ricontrollare anche le vecchie conferme provenienti da versioni precedenti.
- Verifiche aggiuntive con node tests/rai-rc4.mjs e node tests/standard-openings.mjs. Dati del Test Lab conservati con la versione originaria. Nessun risultato del pilota reale è stato anticipato.
- I confronti riguardano il modello geometrico e non attestano conformità. Restano necessari i controlli del tecnico su ambiente, superficie netta, effettiva parte vetrata e apribile, fattori e criteri applicabili.

## v1.0.10-rc3 (2026-12-13) — Candidata combinata RC2 e RC3

- Nuovi infissi con misure standard iniziali, modificabili da Proprietà o con Quote in Foto Parete. I tasti in cm affiancano i campi in metri. Per una porta da 75 cm scrivi 0,75 m. A parità di distanza tra due standard il prospetto preseleziona il minore e permette di scegliere entrambi.
- Le misure standard sono proposte da controllare. Non si applicano ai valori già salvati o digitati esplicitamente. Verifica con node tests/standard-openings.mjs.
- Foto Parete usa lunghezza e altezza del modello. Verifica la selezione degli spigoli con la lente e controlla le dimensioni effettive della parete prima del raddrizzamento.
- Anteprima e JPEG rettificati con interpolazione bilineare fino a 2048 px sul lato maggiore. Riconoscimento automatico separato a risoluzione ridotta per le foto piane.
- Per le porte singole la fascia 60–100 cm rafforza la ricerca degli stipiti. Alcune aperture parziali e fuori fascia richiedono conferma. Dopo il riconoscimento vengono proposte dimensioni nominali per tipo e numero di ante.
- Scegli il tipo, premi Tocca e cerca, poi tocca il centro. Se i bordi sono incerti disegna il riquadro. Usa Quote per correggere la proposta prima di Inserisci. Il centimetro è il passo di visualizzazione, senza garanzia di precisione. Larghezza della luce, telaio e foro murario possono differire.
- Nuove verifiche locali per applique, finestre a due ante, radiatori e ventilconvettori. La pagina Test confronta gli esiti con RC1. Quattro proposte in eccesso in più sui primi mille casi. Le nove GIF documentano prove precedenti.
- Candidata per collaudo. La RC2 è confluita direttamente nella RC3.

## v1.0.10-rc1 (2026-12-13) — Candidata locale

- Proposte per stipiti, ante, applique, radiatori e ventilconvettori. Divani esclusi da Foto Parete.
- Foto 360° con verifica di arredi, luce e finitura prima della conferma. Lo schema precedente resta disponibile a parte.
- Esempi di comandi per pavimenti e richiesta di un vano esplicito in caso di ambiguità.
- Vetrina IT/EN, nove GIF storiche e 1.400 scene sintetiche confrontate. App in italiano.
- Installare separatamente per il collaudo. Nessun aggiornamento automatico della versione pubblicata.

## v1.0.9 (2026-12-12) — Stabilizzazione

- Ripristinato l’avvio di Basic ed Expert. Archivio e Riprendi usano la stessa finestra di selezione.
- Ripristinati i comandi foto parete e la calibrazione immagini. Controllo di integrità delle copie con foto, importazione congiunta di rilievo e allegati, test su due profili indipendenti.
- Nomi IFC coerenti tra download e intestazione del file, supporto Blob nei test Node.
- Versione cache separata, verifiche di avvio e aggiornamento della documentazione.

## v1.0.8 RC2 (2026-12-12) — Candidata Completa (Correzioni RC2 + Vetrina Integrata)

### Correzioni `v1.0.8 RC2` (12 dicembre 2026 — Revisione su 7 blocchi riprodotti in `RC1`)
- **Blocco 1 — Archivio e Riprendi (`src/modules/17_UI.js`, `tests/playwright-e2e.mjs`):** estratta la funzione condivisa asincrona `UI.openProjectModal()`, aggiornato `openArchivePicker()` (Riprendi/Archivio), filtrati demo/temporanei in `renderProjectsList()` con ricerca live e pulsante `Apri` esplicito; aggiornato `playwright-e2e.mjs` per testare selezione `StressTest_c20` con verifica ID/geometria/0 `pageerror`, riga recente diretta, archivio vuoto, due progetti distinti e tour 6 passi.
- **Blocco 2 — Copia ZIP con foto (`src/modules/16_Exporters.js`):** spostati `CRC_TABLE` e `crc32()` a livello di modulo condiviso tra `buildPortableZipBlob` e `buildSimpleZipBlob` (risolto `ReferenceError: crc32 is not defined`) e distinta la gestione di annullamento senza falso successo.
- **Blocco 3 — Listener unificato `inputImportJSON` (`src/modules/17_UI.js`, `src/body.html`):** eliminato il listener duplicato fuori ambito alle righe 1–54; unificato un solo listener dentro `UI` che gestisce `.zip`, `.json`, `.orsec.json`, `.dxf`, `.pdf` e immagini, separando nettamente errori pre-salvataggio, rollback atomico verificato ed eventuali errori di sola UI post-salvataggio.
- **Blocco 4 — Scale multiple PDF (`src/modules/22_CadastralAI.js`, `src/modules/17_UI.js`):** eliminata la precedenza di `explicitScala` che escludeva rapporti senza ripetizione della parola `Scala` (`multi0.pdf`: `Scala 1:100 e 1:200`); aggiunta guardia su `runBgWallsStep1` per sospendere vettorizzazione/quantità fino a calibrazione 2 punti.
- **Blocco 5 — Test Node `20/20` (`src/body.html`, `tests/run-tests.mjs`):** aggiunto `for="chkWpKeepOrig"` alla label della checkbox in `WallPhoto`, incluso `src/modules/26_GuidedTour.js` in `coreFiles` / `__EXPORT` / destrutturazione e aggiunte regressioni su ordine inverso scale, scala ripetuta identica, `crc32` e header IFC.
- **Blocco 6 — Header IFC & Campioni (`src/modules/16_Exporters.js`, `examples/`, `docs/IFC4X3_VALIDATION_REPORT.md`):** introdotte costanti uniche `APP_VERSION_NUM`/`APP_VERSION_TAG` eliminando il residuo `1.0.6` in `FILE_NAME`; identificati i 3 IFC storici `v1.0.0` e aggiunti i nuovi campioni sintetici `Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc` e `Demo_RC2_Appartamento_v1.0.8_IFC4_Termico.ifc`.
- **Blocco 7 — Integrazione Vetrina (`src/landing.html`, `index.html`, `evidenze.html`, `docs/evidenze.md`):** integrati i 4 file aggiornati della vetrina (Hero mobile Soggiorno + *Guida & Micro-Video* in 2ª posizione + *OpenRilievo Test Lab* + nuovo *Chi sono*), uniformate date/esiti e rigenerati CSP `SHA-256` e `MANIFEST_SHA256.json`.

- **PDF DOCFA e Scala Reale (`22_CadastralAI.js`, `12_Plan2D.js`, `src/body.html`):**
  - Rimosso il bug prefisso denominatore (`1:500` non diventa più `1:50`, `1:1000` non diventa `1:100`, `1:2000` non diventa `1:200`); rifiuto esplicito delle scale fuori perimetro e delle scale multiple discordanti con richiesta obbligatoria di calibrazione su due punti.
  - Risolto il bug ingombro immagini nei PDF (es. campioni `289`, `293`, `305`, `309`): `parsePdfTextAndImagePlacement` ora traccia lo stack completo `q/Q/cm`, gli XObject con punto nel nome (`/FormXob.*`), i Form XObject annidati, `/CropBox`/`/MediaBox` e `/Rotate`, eliminando le soglie arbitrarie `>100 pt` e `>0,08 m` che facevano ricadere sulla larghezza del foglio A4 (`20,99 m` / `41,98 m`).
  - Nessuna applicazione silenziosa di `1:200`, nessuna sovrascrittura automatica dell'altezza piano su rilievi già attivi, rifiuto esplicito dei PDF vettoriali puri.
- **Salvataggio, Ripristino Atomico e Allegati Fotografici (`01_Security.js`, `08_MediaStore.js`, `07_ProjectStore.js`, `16_Exporters.js`, `20_WallPhoto.js`, `17_UI.js`):**
  - Risolta l'incoerenza `16 MiB` vs `25 MiB`: JSON puro resta limitato a `16 MiB`, mentre i backup portabili con `mediaBundle` sono ammessi fino a `48 MiB` (`MediaStore` fino a `40 MiB`) senza disattivare i controlli anti-pollution.
  - Nuovo formato **Copia portabile `.ZIP` (dati + foto, senza HTML obbligatorio)** con `manifest.json`, `progetto.json`, `foto/360/*`, `foto/pareti/*`, verifica `SHA-256` per immagine, importatore ZIP con protezione path-traversal e rollback atomico su ripristino fallito.
  - In `WallPhoto`: aggiunti *«Conserva foto raddrizzata»*, *«Esporta JPG»*, originale opzionale con avviso GPS/privacy e conferma alla chiusura senza perdita degli oggetti confermati.
- **Launcher Bianco v3 & Product Tour 6 Passi (`src/body.html`, `src/styles.css`, `17_UI.js`, `26_GuidedTour.js`):**
  - Nuovo launcher bianco fedele a `Avvio_OpenRilievo_v3.html`: `Riprendi rilievo` / `Nuovo` / `Importa`, riquadri Basic ed Expert che preservano il rilievo attivo, `APRI DEMO` e `Stanza guidata` separati, `Guida rapida · 6 passi`, archivio reale cliccabile (`Archivio: N rilievi` + fino a 4 righe `N - PROV - Indirizzo - GG/MM/AAAA` con mascheramento PA), nessun caricamento automatico della demo al primo avvio, `AeDES · Sviluppi futuri` discreto in fondo.
  - Product Tour a 6 passi sulla stanza temporanea 4×3 con supporto tastiera (`Esc`, frecce), zero microfono automatico e suggerimenti contestuali per singola funzione (*«Rivedi suggerimenti»*).
- **Workflow CI & Automazione (`.github/workflows/build-app.yml`, `.github/workflows/build-manual.yml`):**
  - Allineati i gate di coerenza alla `v1.0.8`; consolidato `build-manual.yml` con `--force` sul solo branch dedicato `chore/showcase-media-sync` e gestione sicura PR + CI Artifact.

---

## v1.0.7 (2026-12-12) — Preparazione Pubblicazione Developers Italia, Fix Test 18/20 & Automazione CI Sicura

- **Suite Test Node (`tests/run-tests.mjs` — Test 18/20):** aggiornato il controllo sull'ordine dei pulsanti principali di vista all'ordine reale del markup accessibile (`plan2d -> view3d -> schedules -> photo360 -> btnRenderStyle`), verificando esplicitamente esistenza (`!== -1`) e sequenza senza alterare l'interfaccia.
- **Conformità `publiccode.yml` (Developers Italia — terze parti, titolarità privata):**
  - categorie ridotte alle sole voci ufficiali `cad` e `facility-management`;
  - corretto `intendedAudience.countries` in `IT` maiuscolo e rimosso lo scope deprecato `government`;
  - quotate tutte le stringhe di `features` (inclusa `description.it.features[2]` con `: `), aggiunto `genericName` IT/EN;
  - mantenuti `codiceIPA: ''`, titolarità personale dell'autore e tutti i flag `it.conforme.*` a `false`; preservata `publiccodeYmlVersion: '0.4'` con estensione `it:` (`0.2`) per compatibilità con il Catalogo.
- **Validatore locale & CI (`scripts/validate-publiccode.py`, `scripts/run-publiccode-parser-ci.py`, `.github/workflows/build-app.yml`):** integrato il download del parser ufficiale da `github.com/publiccodeyml/libpubliccode` (`v5.6.0`) con verifica bloccante dell'impronta SHA-256 del binary scaricato e gate automatico di coerenza versioni su app, manifest, README, CHANGELOG, workflow e `publiccode.yml`.
- **Automazione Showcase senza conflitti GitHub Desktop (`.github/workflows/build-manual.yml`):** eliminato il `git push origin HEAD:main`; i media Playwright (`docs/assets/shots` e `docs/assets/videos`) sono ora sempre salvati come CI Artifact (`retention-days: 30`) e proposti su Pull Request dedicata (`chore/showcase-media-sync`).
- **Coerenza versioni `v1.0.7`:** allineati i metadati di versione tra `src/manifest.json`, `OpenRilievo_BIM_v1.0.7.html`, `app.html`, `index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, `CHANGELOG.md`, `publiccode.yml`, `MANIFEST_SHA256.json` e workflow CI (zero modifiche grafiche o funzionali).

---

## v1.0.6 (2026-12-12) — Revisione Pre-Pubblicazione (Voce, Parser Italiano, Targeting Esatto, gbXML 6.01, Reflow 320px, Modalità PA & Media WebM)

- **Voce & Parser (`19_VoiceCmd.js`):** rimossa l'esecuzione di `lastInterim` in `onend`, introdotto `createSpeechSession()`, parser italiano rigoroso (`quattro virgola trentadue metri` → `4,32 m`, `2 m 70 cm` → `2,70 m`) con anteprima non distruttiva su errori e rimozione del ripiego posizionale `rooms[n-1]`.
- **Confronto tempi (`sperimenta-ente.html`, `27_ControlManage.js`):** accoppiamento fase per fase con `0` esplicito o esclusione da entrambi + conferma obbligatoria stesso perimetro/qualità (`ND` su confronti incoerenti) in calcolo, stampa ed export CSV.
- **gbXML 6.01 & Media (`examples/Demo_01_Appartamento_gbXML_601.xml`, `docs/assets/videos/`):** campione rigenerato dai 7 vani reali e 35 superfici reali con `--require-xsd` bloccante in CI; generati e verificati tutti e 7 i video WebM VP8.
- **Accessibilità, Reflow 320px, Offline SW & Modalità PA (`src/body.html`, `src/landing.html`, `sw.js`, `guida-offline.html`, `17_UI.js`):** corretti overflow a 320 px, `.tabs`, 3 gruppi selezione Home, mismatch `aria-label`, `.tbl-wrap` navigabili da tastiera, ripristino focus, precache `guida-offline.html` e **Modalità PA** (zero servizi esterni).

---

## v1.0.5 (2026-12-11) — Riorganizzazione Sito Web (`index.html` & `sperimenta-ente.html`) + Fix CI buildingSMART

- **Fix CI `build-and-strict-verify`:** allineati su `index.html` i report buildingSMART ufficiali del 10/12/2026 (`r372554954` IFC4X3_ADD2 e `r918678735` IFC4 Termico), ripristinando il 100% di superamento della suite `tests/run-tests.mjs` (`20/20`).
- **Hero & Foto interattiva (`index.html`):** esplicitato il messaggio *«Tu le fotografi, l'app le riconosce, te le propone e posiziona»* e aggiornata la didascalia in *«I punti illustrano cosa rileva l'app su ogni parete»*.
- **4 Percorsi d'ingresso (`#percorsi`) & 3 Riquadri affiancati (`#destinatari`):** aggiunti i 4 percorsi (*Prendo le misure · Disegno per…*, *Ho una foto di una parete o una foto 360°*, *Ho un disegno · PDF Catastale o DXF* con scala automatica + export IFC4X3/IFC4 Termico/gbXML/DXF e 17 layer/spessori UNI/CEI preconfigurati, e *Esporta in PDF Abachi & Verifiche*); allineati su 3 colonne affiancate `CITTADINI E IMPRESE`, `UFFICI TECNICI E PA` e `OPENBIM LOCALE`.
- **Confronto costi e tempi (`#confronto-cad`) & Simulatore spostato in `sperimenta-ente.html`:** in Home due tabelle affiancate (*Costi licenze 2026* a sinistra, *Tempi medi rilievo tradizionale vs OpenRilievo* a destra); spostato il calcolatore interattivo `#quanto-lavoro` + `#ipotesi-estensione` dentro `sperimenta-ente.html` con CSP `SHA-256` rigenerata.
- **Database completo 7.904 Comuni italiani (ISTAT + D.P.R. 412/93) & Mappa Zero-Librerie On-Demand (Opzione D):** sostituiti i 107 capoluoghi con tutti i **7.904 Comuni italiani offline** (CAP 5 cifre, Codice Catastale Belfiore, coordinate WGS84, altitudine, Zona Climatica A–F e Gradi Giorno D.P.R. 412/93) con aggancio GPS sul Comune esatto e comandi vocali/testuali su qualsiasi Comune; integrata mappa interattiva zero-librerie **spenta di default** (0 byte esterni finché non clicchi *«🗺️ Attiva Mappa»*) con **Stradale OSM**, **Satellite Esri** e **Catasto Agenzia delle Entrate WMS (CC BY 4.0)**, mantenendo `connect-src 'none'` intatto.
- **Editing intuitivo, Posizione/Clima & nuovo ordine sezioni:** aggiunta sezione dedicata `#editing-clima` (*Misure delle pareti sempre visibili e modificabili* + anteprima *Posizione e dati climatici sito* GPS offline su 107 province); spostato `#foto-parete` subito dopo `#modalita`, `#esempi` come penultimo blocco e `#locale` (*Il rilievo si elabora sul tuo dispositivo*) come blocco finale.

---

## v1.0.4 (2026-12-10) — Hardening Audit Indipendente, Feedback Semiautomatico, Chi sono & Prima Sperimentazione PA

- **Integrità dati aperture & HVAC (`01_Security.js`, `04_BIM_CATALOG.js`, `05_Utils.js`, `17_UI.js`):** conservati in `validateAndSanitizeProjectJSON` (piano attivo e piani secondari `floors[]`) `isFixed`, `openMode` (`battente`/`vasistas`/`scorrevole`/`parziale`/`fisso`/`non_specificato`), `openableRatio`, `glassFactor`, `hasObstacle`, `deepLoggia`, `origin`, `verifiedState`, `powerSource`, `powerUncertaintyPct` e `kwCool`/`kwHeat` `undefined` se mancanti; esposti i controlli espliciti nell'Inspector; i default di catalogo HVAC non sono mai trattati come misure reali.
- **Evidenze economiche rigorose (`src/landing.html`, `27_ControlManage.js`):** tempi mancanti di un metodo → `ND`, costi vuoti → `ND`, ore negative vietate, peggioramenti reali conservati, invalidazione su modifica, badge persistente `FONTE: SIMULAZIONE` (anche in stampa) sull'esempio simulato.
- **Isolamento stanza guidata `?guided=1` (`src/boot.js`, `07_ProjectStore.js`, `17_UI.js`, `27_ControlManage.js`):** eliminato `setTimeout(..., 180)`, avvio deterministico dopo `initDB()`, `ephemeralMode` (`proj_guided_ephemeral`) senza autosalvataggi né conflitti su `proj_demo`; solo `Salva come Nuovo` crea un progetto reale.
- **Segnalazioni dirette (`💬 Segnala`) & triage semiautomatizzato (`25_FeedbackHub.js`, `.github/workflows/feedback-triage.yml`, `.github/ISSUE_TEMPLATE/feedback_utente.yml`):** pulsante rapido nella topbar, cattura screenshot locale + dettatura vocale trascritta (`🎤 Detta nota`), invio esplicito via Email (`piergiorgiomarchione@gmail.com`), GitHub o `.JSON/.PNG` (zero telemetria, `connect-src 'none'`), triage automatico su GitHub con revisione umana.
- **Chi sono, LinkedIn, Agenda Digitale 2026 & Parere PA Comune di Roseto degli Abruzzi (TE):** sezione `#chi-sono` con LinkedIn e contatto confermato; riferimento pulito `URL per Agenda Digitale 2026 https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/ --> OpenRilievo.it`; sintesi anonimizzata (senza nominativi né recapiti) del parere tecnico su 3 immobili ricevuto dall'Ufficio Tecnico del Comune di Roseto degli Abruzzi (TE); report buildingSMART del 10/12/2026 (`r918678735` IFC4 Termico 0 errori/0 warning; `r372554954` IFC4X3_ADD2 0 errori, Header Valid).
- **Suite test `20/20`, WCAG, Mobile 390px & `publiccode.yml`:** `for`/`id` espliciti sui 5 checkbox `cmCat*` e dinamici; `27_ControlManage.js` caricato in `coreFiles`/`__EXPORT`; anti-overflow mobile `.tbl-wrap` + `overflow-wrap: anywhere`; validatore riproducibile `scripts/validate-publiccode.py`.

---

## v1.0.3 (2026-12-10) — Consolidamento A + B + C: P0 VoiceCmd, Controllo e Gestione, RAI/HVAC Rigorosi, Evidenze & Specifica Termotecnica

### Correzioni di verifica indipendente (`v1.0.3` — 10 dicembre 2026)
- **Agenda Digitale 2026 & Parere PA Comune di Roseto degli Abruzzi (TE):** semplificato il riferimento in `URL per Agenda Digitale 2026 https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/ --> OpenRilievo.it` e aggiunta sintesi anonimizzata delle note principali del parere tecnico ricevuto dall'Ufficio Tecnico del Comune di Roseto degli Abruzzi (TE) su 3 immobili (senza nominativi né recapiti personali).
- **Segnalazioni dirette & aggiornamento continuo (`25_FeedbackHub.js`, `src/body.html`, `src/landing.html`, `.github/workflows/feedback-triage.yml`, `.github/ISSUE_TEMPLATE/feedback_utente.yml`):** pulsante rapido `💬 Segnala` nella topbar, acquisizione screenshot locale + dettatura vocale trascritta (`🎤 Detta nota`), invio trasparente via **Email** (`mailto:piergiorgiomarchione@gmail.com`), **GitHub Issue** o pacchetto locale `.JSON/.PNG` (zero telemetria, `connect-src 'none'`), workflow di triage semiautomatico su GitHub (human-in-the-loop) e sezione dedicata in Home.
- **Chi sono, LinkedIn & Report buildingSMART `v1.0.3`:** aggiunta sezione sobria **Chi sono** con email confermata (`piergiorgiomarchione@gmail.com`) e profilo LinkedIn (`https://www.linkedin.com/in/piergiorgiomarchione`); aggiornati i riferimenti ai report ufficiali buildingSMART del 10/12/2026 (`r918678735` IFC4 Termico 0 errori/0 warning; `r372554954` IFC4X3_ADD2 0 errori, Header Valid + nota trasparente sul warning MVD `IFC430`).
- **Integrità dati aperture & HVAC (`01_Security.js`, `04_BIM_CATALOG.js`, `05_Utils.js`, `17_UI.js`):** conservati in `validateAndSanitizeProjectJSON` (sia su piano attivo che sui piani secondari `floors[]`) `isFixed`, `openMode` (`battente`/`vasistas`/`scorrevole`/`parziale`/`fisso`/`non_specificato`), `openableRatio`, `glassFactor`, `hasObstacle`, `deepLoggia`, `origin`, `verifiedState`, `powerSource`, `powerUncertaintyPct` e `kwCool`/`kwHeat` `undefined` se mancanti; esposti i relativi controlli espliciti nell'Inspector; i default di catalogo HVAC non vengono mai trattati come misure reali.
- **Evidenze economiche rigorose (`src/landing.html`, `27_ControlManage.js`):** tempi vuoti di uno dei due metodi restituiscono `ND` (mai `100%`), costi vuoti danno `ND`, vietate ore negative, preservati peggioramenti reali, invalidazione immediata su modifica, e tag persistente **`FONTE: SIMULAZIONE`** (anche in stampa e dopo modifiche) sull'esempio simulato finché non si preme *Svuota*.
- **Isolamento stanza guidata `?guided=1` (`src/boot.js`, `07_ProjectStore.js`, `17_UI.js`, `27_ControlManage.js`):** rimosso il `setTimeout(..., 180)` e avviato deterministicamente dopo `ProjectStore.initDB()`; introdotta `ephemeralMode` (`proj_guided_ephemeral`) che esclude autosalvataggio, `proj_demo` e media reali; solo `Salva come Nuovo` crea un progetto reale in archivio.
- **Suite test `20/20` e WCAG (`src/body.html`, `tests/run-tests.mjs`, `.github/workflows/build-app.yml`):** `for`/`id` espliciti sui 5 checkbox `cmCat*` e sui checkbox dinamici; aggiunto `27_ControlManage.js` a `coreFiles`/`__EXPORT`; `resetClean` deterministico con valori iniziali non di default (`H=2.85`, `Nord=15°`) + test separato `clearAllForNewSurvey`.
- **Responsive 320–390px, media locali & `publiccode.yml`:** wrappate tutte le tabelle in `.tbl-wrap` con `overflow-wrap: anywhere` sulle 5 pagine statiche, aggiunto fallback locale ai media reali in `docs/home/` quando `docs/assets/` non è presente localmente, creato validatore riproducibile `scripts/validate-publiccode.py`, e semplificato il riferimento Agenda Digitale 2026.

### Blocco A — Sito, GitHub, Evidenze e Catalogo PA
- **Testata `README.md` & Riferimento Candidatura:** aggiunti in testa versione (`v1.0.3`), data (`10 dicembre 2026`), link stabili a stanza guidata `4×3`, copia HTML offline, manuale, limiti, test riproducibili, progetto campione IFC4X3, pagina Evidenze e link preservato alla versione candidata Agenda Digitale 2026 (`v1.29_26`, zero evidenze retrodatate).
- **Pagina Evidenze senza JS (`docs/evidenze.md` + `evidenze.html`):** link visibile dalla home *«Risultati e sperimentazioni»*, divisa in 3 blocchi (risultati documentati in raccolta con campi vuoti espliciti e limiti/esiti negativi, pubblico potenziale CNI/IFEL/ISTAT/Inarcassa/Cassa Geometri mai sommati tra gruppi sovrapposti, scenari modificabili).
- **Home `index.html` / `src/landing.html`:** pulsante principale aggiornato in **`Utilizzala, è gratuita →`**, sezione **«Quanto lavoro si può risparmiare?»** (form vuoto, esempio simulato solo su richiesta, tempi peggiorativi preservati), simulatore separato **«Ipotesi di estensione»** con export PDF, e **blocco secondario richiudibile** **«Costo indicativo delle licenze considerate (AutoCAD® / ZWCAD®)»**.
- **Kit «Sperimenta nel tuo ente» + 3 Pagine Indicizzabili + `sitemap.xml`:** `sperimenta-ente.html` con protocollo scaricabile (`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`), scheda CSV (`docs/SCHEDA_RESTITUZIONE_PA.csv`) e contatto verificato `piergiorgiomarchione@gmail.com`; pagine SEO `controllo-gestione-lavori.html` (*«Quanto devo tinteggiare?»*), `rilievo-patrimoniale-comuni.html` e `rilievo-ifc-offline.html`.
- **`publiccode.yml` v0.4 verificato:** contatto raggiungibile, `codiceIPA: ''`, privacy/dettatura e validazioni IFC riferite ai singoli file campione; allegati output audit (`docs/PUBLICCODE_AUDIT.md`) e bozza issue (`docs/ISSUE_CATALOGO_DEVELOPERS_ITALIA.md`, non inviata).

### Blocco B — Correttezza P0, Controllo e Gestione, RAI, HVAC & Sopralluogo (P1/P2)
- **P0 `19_VoiceCmd.js` (9/9 correzioni strutturali):** rimossa la sostituzione cieca di `un/una → 1`, introdotta guardia negazioni (`Non modificare...`), confini di parola per `sud` vs `su`, disambiguazione `Disegna muro 4,50 nord` rispetto a `Imposta nord`, decimali parlati (`tre metri e mezzo`, `due metri e settanta`), misure digitate esatte senza snap forzato (`4,32` resta `4,32`), blocco su vano inesistente (`Altezza vano 99`), preservazione eccezioni altezza locali.
- **Controllo e Gestione Lavori (`27_ControlManage.js`, `#modalControlManage`):** percorso facoltativo per cittadini con dimestichezza digitale e imprese con esclusioni vani, soglia detrazione esplicita, sfrido separato, conteggio 1× per faccia fisica ed esportazione PDF/CSV identica per 3 imprese.
- **RAI rigoroso (`05_Utils.js`, `15_Schedules.js`):** separazione superficie illuminante utile e superficie apribile (vetro fisso = 0 aria, scorrevole = 50%), rimossa ogni tolleranza implicita (sotto soglia di `0,003 m²` = `NO`), nessuna attestazione di agibilità né FLDm.
- **HVAC onesto (`05_Utils.js`, `15_Schedules.js`):** eliminati i fallback impliciti `3,5 kW` e `1,08`; dati mancanti mostrati come `ND`; vietato l'esito `✅ OK` basato sui soli coefficienti volumetrici.
- **P1 & P2:** partenza guidata isolata `4×3` in Basic (`?guided=1`), barra comandi visibile in Basic, e checklist **«Controlla sopralluogo»** (`#modalSiteCheck`) con 3 controlli affidabili ed export JSON locale.

### Blocco C — Specifica, Schema Dati & Test Termotecnici Expert (UI disattivata)
- **`docs/SPEC_TERMOTECNICA_C.md`, `docs/schema_termotecnico_c.json` & motore `ControlManage` (`EXPERT_THERMAL_UI_ENABLED = false`):** formula radiatori EN 442 `Q = Qrif × (ΔT/ΔTrif)^n` (`per_element` vs `whole_body`, limiti 10–70 K, intervallo tipologico se scheda mancante), cap capacità multisplit, alert sensibile/totale e simulazione sola lettura abbassamento temperatura mandata.

## v1.0.2 (2026-12-10) — Rifinitura Smartphone, Foto Parete, DWG→JPG e Freccia 3D
- **Apertura Compatta a Riquadri Quadrati (`src/body.html`, `src/styles.css`):** ridisegnato `#modeLauncher` con due riquadri quadrati centrati (`🏠 Basic — Misura Casa` e `⚙️ Expert — CAD & OpenBIM`) e barra slim **`🚧 AeDES (in corso)`**, completamente leggibile e senza sovrapposizioni su tutti gli smartphone in verticale e orizzontale.
- **Protezione Pavimento & Vani su iPhone (`07_ProjectStore.js`, `12_Plan2D.js`):** richiesta conferma esplicita prima di eliminare un vano (evita la sparizione accidentale di pavimento e m²), inizializzazione sicura delle texture pavimento su iOS Safari e ripristino automatico del vano con un tocco dentro muri chiusi privi di pavimento.
- **Foto Parete: Stop Idranti Falsi & Altezza Fancoil Realistica (`20_WallPhoto.js`):** filtro `CH2` antincendio ristretto al rosso RAL 3000 saturo (ignora legno e oggetti su scrivanie accanto ai fancoil); aggiunta funzione `clampPhysicalBox()` in `changeItemKind()`, disegno manuale e inserimento 3D così il **Fancoil** ha sempre dimensioni realistiche (`0,90×0,55 m`, `z = 0,10 m`, max `0,80 m` — mai 2,10 m!).
- **Importazione JPG da DWG (`22_CadastralAI.js`):** rilevamento automatico della campitura grigia CAD (`hasGrayCadFill`) per preservare sia i muri perimetrali sia i tramezzi interni da 10 cm, auto-scala automatica sui JPG non calibrati basata sullo spessore dei muri esterni (`p85 ≈ 34 cm`), e generazione immediata dei vani/pavimenti già al passo 1.
- **Nome File IFC con Versione (`16_Exporters.js`):** tutti i file IFC esportati (IFC4X3 completo, IFC4 Termico, ZIP, cartella `OpenRilievo/` e intestazione `FILE_NAME`) includono ora sempre il tag versione (`_v1.0.2_IFC4X3.ifc` e `_v1.0.2_IFC4_Termico.ifc`) per riconoscerli immediatamente sul buildingSMART Validation Service.
- **Freccia Ingresso 3D (`14_WebGL3D.js`):** sostituita la forma rettangolare a "T" troncata con una vera freccia 3D con gambo e punta triangolare estrusa ben staccata dal filo muro.

## v1.0.1 (2026-12-10) — Bugfix LTS Mobile 3D, Foto Parete, Menu Muri & Vetrina Potenziata
- **Fix 3D Mobile (`14_WebGL3D.js`, `17_UI.js`):** aggiunto ripristino automatico `webglcontextlost`/`webglcontextrestored` (risolve schermo bianco dopo apertura Galleria su Android), pulizia esplicita degli attributi WebGL (`disableVertexAttribArray`) tra `progTex` e `progLit`, e ridimensionamento garantito con `requestAnimationFrame` al passaggio al tab 3D.
- **Fix Foto Parete (`20_WallPhoto.js`):** risolta anteprima minuscola su smartphone ad alto DPR (ricalcolo automatico `dpr` dentro `render()`), aggiunto rilevatore per **porte interne aperte** (`CH3b`), e filtri severi anti-falsi positivi su termosifoni (richiede lamelle verticali nette e tinta neutra — elimina i falsi su letti/pavimenti) e su placche/interruttori/applique (richiede anello di intonaco uniforme — elimina i falsi su quadri e oggetti su mobili).
- **Fix Errore `⚠️ REGOLA` sulle Porte (`05_Utils.js`):** rimosso il falso errore rosso sulle porte inserite sui muri perimetrali di una stanza singola prima di aggiungere i vani adiacenti.
- **Menu Muri Compatto & Non Sovrapposto (`17_UI.js`, `src/styles.css`):** ridotto a 4 pulsanti essenziali (`📷`, `30↔10`, `⚙`, `🗑`), staccato di 26 px sopra/sotto il muro e vincolato nei margini schermo.
- **Header a 2 Righe Distinte & Ordine Tab (`src/body.html`, `src/styles.css`):** seconda riga `.tabs` visibilmente più chiara (`#1d2c40`) rispetto alla prima (`.topbar` `#0c121c`); nuovo ordine: **`Plan 2D`** · **`Materiali`** · **`3D`** · **`Abachi`** · **`Foto 360`** (tutta a destra).
- **Vetrina `openrilievo.it` (`index.html` = `src/landing.html`) & `manifest.webmanifest`:** titolo *"Tu detti. La stanza e poi l’appartamento prendono forma."*, 5° comando *"Aggiungi vano adiacente su parete 1.4"*, confronto scorrevole **Dalla Foto 360° al 3D (Cucina & Soggiorno)**, foto reale della camera (`examples/DemoCameraReale.jpg`), tempi realistici (3 min vocali / 4 min 360° incl. cavalletto), marchi registrati `®`, calcolatore risparmio e **barra CTA fissa mobile**; allineato `manifest.webmanifest` a `v1.0.1`.

## v1.0.0 (2026-12-10) — Freeze Ufficiale Stabile (OpenRilievo BIM 1.0)
- **Stabilità & Governance:** congelamento ufficiale su **`v1.0.0`** (`publiccode.yml: developmentStatus: stable`, `gdpr: true`) con [`ROADMAP.md`](ROADMAP.md) (ramo LTS `v1.0.x`, `v1.1` Emergenza AeDES, `v1.2` collaudo screen reader) e coerenza totale di tutti i documenti (`SECURITY.md`, `PILOTA_PA_KIT.md`, `MIGRAZIONE_E_ROLLBACK.md`, `ACCESSIBILITA_WCAG.md`, `IFC4X3_VALIDATION_REPORT.md`, `README.md`, `docs/manuale.html`).
- **3 Modelli IFC4X3_ADD2 Completi in `examples/` + MVD `ReferenceView` (0 Warning Header):**
  - `Demo_01_Appartamento_Completo_IFC4X3.ifc` (8 vani, 21 muri + parapetto, 7 porte, 6 finestre, MEP & arredi).
  - `Demo_02_Villetta_Bifamiliare_IFC4X3.ifc` (2 piani PT+P1, Unità A+B, scale, balconi, solai condivisi) + preset interattivo `ProjectStore.loadDemoVilletta()`.
  - `Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc` (4 piani: PT Garage + P1–P3 residenziali + ascensore 4 piani).
  - Aggiornati i report buildingSMART ufficiali del **09/12/2026**: `r331838529` (IFC4X3, 0 errori) e `r877962310` (IFC4 Termico, 0 errori e 0 warning).
- **Sicurezza & Cifratura Locale:** cifratura **AES-256-GCM + PBKDF2-SHA256 (210.000 iterazioni)** per backup `.orsec.json`, hash **SHA-256** automatici nella CSP di `index.html` (zero `'unsafe-inline'` su script) e `app.html` (`script-src-elem`), avviso esplicito sulla dettatura vocale remota.
- **Accessibilità WCAG:** **69/69 (100%)** campi form etichettati programmaticamente (`<label for>` / `aria-label` + campi dinamici ispettore) e target touch `>= 44×44 px` su `@media (pointer: coarse)`.
- **Vetrina & Video Lento:** messaggio *"Nata per semplificare: semplice da usare e professionale"* + *"Elaborazione locale: nessun dato lascia il dispositivo, nessun abbonamento e nessuna AI"*, 3 modalità (**BASIC**, **EXPERT**, **~~EMERGENZA Schede AeDES~~ Coming Soon**), sezione **Confronto Tempi & Costi vs CAD 2D** con fonti ufficiali 2026, video Playwright rallentato con Demo Appartamento, Demo Villetta, Nuovo File e Quote 3D attive.
- **CI Bloccante & Accuratezza Numerica:** rimossi tutti gli `|| true` in `.github/workflows/build-app.yml`, `--strict` in `validate-ifcopenshell-ezdxf.py`, Playwright E2E nel workflow principale e test numerici/WCAG/CSP/AES nel gruppo `[17/17]`.

## v1.62_2026 (2026-12-10) — Nuova Home Luminosa «100% Locale, Senza AI» con Foto Demo & Slider Prima/Dopo + 18 Nuovi Comandi Vocali/CAD
- **Nuova Home Page (`index.html` = `src/landing.html`):** restyling luminoso su fondo bianco caldo con hero *"Tu detti. La stanza prende forma."*, badge e sezione dedicata **"Tutto in LOCALE, senza AI"** (`connect-src 'none'`), 3 percorsi illustrati con le foto demo reali, visualizzatore interattivo su tutte le **6 foto demo** (`DemoFinestraFronte`, `DemoTerrazzoFronte`, `DemoCucinaFronte`, `DemoSoggiornoFronte`, `DemoCucina360`, `DemoSoggiorno360`) con **Confronto Scorrevole Prima/Dopo** e **Modalità Stretch 4 Spigoli**, video Playwright, tabella comandi vocali, galleria `examples/` scaricabile e sezione Tecnici & PA.
- **Pacchetto 18 Nuovi Comandi Vocali / Testuali (`19_VoiceCmd.js`):**
  - Altezze e muri: `Altezza appartamento 3 metri`, `Altezza vano 1 2,40`, `Cambia parete 1.3 a 5,20`, `Spessore parete 1.2 10 cm`, `Filo interno / asse / esterno`.
  - Vani e finiture: `Rinomina vano 1 soggiorno`, `Pavimento vano 1 parquet/ceramica/marmo/cotto`.
  - Arredi e moduli: `Inserisci divano 3 posti / penisola / letto / tavolo / scrivania / sanitari`, `Inserisci cucina 3 metri su parete 1.2`, `Inserisci armadio 4 ante su parete 1.4`.
  - Infissi e HVAC: `Aggiungi cassonetto a F1`, `F1 vetro triplo legno`, `Aggiungi split 12000 btu caldo freddo su parete 1.4`.
  - Controllo, sito e export: `Imposta comune Roma`, `Imposta nord 45 gradi`, `Aggiungi piano superiore`, `Vai al piano terra`, `Apri foto parete 1.2`, `Calcola casa`, `Ruota`, `Specchia`, `Cancella parete 1.2`, `Salva rilievo`, `Esporta IFC / DXF / gbXML / Stampa PDF`.
- **Manuale Operativo (`docs/manuale.html`) & Test Suite (`[16/16]`):** documentati tutti i nuovi comandi vocali e aggiunti test automatici nel gruppo 16.

## v1.61_2026 (2026-12-09) — Vetrina Interattiva Foto Parete/Voce/Esempi, Manuale Enciclopedico, Video Lento Didascalico, Avvio Pulito DEMO & Quote 3D Immediate
- **Sito `openrilievo.it` (`index.html`) riprogettato per Tecnici e Utenti:**
  - Sezione **Foto Parete** interattiva con le foto reali (`DemoFinestraFronte.jpg`, `DemoTerrazzoFronte.jpg`, `DemoCucinaFronte.jpg`, `DemoCucina360.jpg`) e switch visivo tra **Stretch 4 Spigoli (Omografia 1:1)** e **Riconoscimento Automatico Oggetti**.
  - Nuova sezione **🎤 Comandi Vocali & Barra CAD (Speech)** con tabella di esempi pronti per disegnare muri, stanze, infissi, luci e termosifoni.
  - Nuova **Galleria File Esempio (`examples/`)** con anteprime e download diretto di tutte le foto frontali, 360°, catastale anonimo e modelli IFC4X3/gbXML.
- **Manuale Operativo Completo (`docs/manuale.html`):** riscritto da zero in 11 capitoli ricercabili (con barra di ricerca live, tabelle di ogni singolo comando/oggetto, formule RAI/CME/BTU, guida Foto Parete 4Pt, guida Camera 360° e sintassi completa Comandi Vocali).
- **Video Demo Playwright (`scripts/capture-manual.mjs`):** rallentato (2,2–3,2 s per passaggio) con barra didascalica su ogni scena: Catasto → Roma → Vano 3×4 → Quota 2D → 3D con Quote → Foto Parete reale → Comandi Vocali → Foto 360° → Abachi chiari.
- **App Core & Icone Neon:** avvio sempre pulito su DEMO (progetti precedenti protetti e accessibili in 1 clic da `▶ Riprendi` / `🕒 Recenti`); **Quote 3D visibili subito all'apertura** (`showWallLabels = true`); pulsante **`🎤 Voce`** riportato direttamente in Topbar + comando vocale **Muro Singolo** (`"Disegna muro 4,50 est"`); integrati tutti i **19 pittogrammi SVG Neon** di `Kit_Neon_OpenRilievo.zip` nello sprite inline offline.

## v1.60_2026 (2026-12-09) — Workflow Vetrina Reale con Foto Parete & 360°, 3D Bianco, Abachi Chiari, Finestre/Armadio/Cucina Modulari, Verifica BTU/Volume
- **Foto Parete & Foto 360° Potenziate + Demo Reali:** aggiornato il rilevatore di `20_WallPhoto.js` (porte in legno, finestre/porte-finestre con verde/cielo esterno, applique con alone luminoso, prese 503, termosifoni/fancoil, cucine complete) e il motore pixel-based 360° di `13_Viewer360.js` con istruzioni di scatto a centro stanza (`Hcam 1,40–1,60 m`). Inclusi 6 asset reali in `examples/` (`DemoCucina360.jpg`, `DemoSoggiorno360.jpg`, `DemoCucinaFronte.jpg`, `DemoSoggiornoFronte.jpg`, `DemoTerrazzoFronte.jpg`, `DemoFinestraFronte.jpg`) + `DemoCatastoAnonimo.png` usati nel video workflow del sito.
- **3D Bianco, Fili Fissi 3D, Tastiera & Touchpad:** sfondo 3D bianco di default; filo fisso evidenziato in 3D; `2D Terra` attivo solo con catastale/DXF; tasti `Canc`/`Esc`; pinch e pan a 2 dita su touchpad/mouse; quote distanze dai muri in 3D per tutti gli oggetti e in 2D per i pilastri.
- **Abachi Chiari & Verifica Climatizzazione (Tab. 4):** restyling chiaro (bianco/panna/beige/grigio) della scheda Abachi; Split & Fancoil con BTU/h, modalità *Solo Freddo* / *Solo Caldo* / *Caldo+Freddo*, kW raffr./risc., frecce 3D blu/rosse e **Tab. 4 — Verifica BTU/Volume**.
- **Finestre, Armadio, Cucina & Impianti:** ante finestre tratteggiate in 2D, codice `F1,c`, cassonetto *filo muro* / *sporgente*, materiale telaio + vetro singolo/doppio/triplo esportati in `IFC4X3_ADD2` e `IFC4 Termico`; armadio con `+` SX/DX e singole ante `45/60/90 cm`; cucina ortogonale, specchia SX↔DX, larghezza singolo modulo `30/45/60/90 cm`, `+`/`−` pensili 2D/3D; termosifoni 3D differenziati (*Ghisa*/*Acciaio*/*Termoarredo*), Caldaia 50 cm con `C`, Estintore proporzionato.

## v1.59_2026 (2026-12-09) — Motore Fili Fissi, Nuova Interfaccia & Icone SVG, Catalogo Pastello, Misura Casa
- **Motore Fili Fissi (`referenceLine`: `"inner"` | `"center"` | `"outer"`):** contratto geometrico unico `Utils.getWallOffsets(w)` propagato a Plan 2D, WebGL 3D, IFC4X3_ADD2, IFC4 Termico, DXF e OBJ; cambio spessore (`30→40→10 cm`) invariante rispetto alla faccia ancorata; indicatore grafico filo fisso + tacca spessore in 2D; switch rapido `R` / `F`; snap su facce muri, pilastri e ghost piano inferiore; raccordi L/T misti e fix `setWallLengthTopology` ortogonale.
- **Riunificazione automatica muri divisi:** eliminando un muro che aveva diviso una parete (es. `1.3a` + `1.3b`), la parete torna automaticamente unica (`1.3`) preservando tutti gli infissi e impianti ospitati.
- **Nuova UI & Icone SVG inline:** sprite SVG unificato 100% offline; topbar snellita con menu `Altro ⋯` e switch Tema Scuro/Chiaro Cantiere; dock alto contrasto; popover **MURO** con 4 mini-icone (*Singolo*, *Concatenato*, *Arco*, *Disegna Vano*) + pill spessore (`30 cm` / `10 cm` / `Confine`) e filo fisso; separazione dei comandi geometrici nel menu **Strumenti** (*Fuori Squadro*, *Chiudi Vano*, *Chiudi Balcone*, *Micro-Gap*, *Copertura Vani*, *Ghost Piano Inf.*); ripristino di default degli **Abachi 2D** a destra del disegno; ispettore laterale destro su desktop; LOD e anti-sovrapposizione quote 2D.
- **Catalogo Oggetti BIM pastello:** ogni categoria (*Arredi*, *Impianti*, *Sicur.*, *Infissi*, *Strutt.*, *Altro*) dispone di uno sfondo pastello dedicato (es. rosso chiarissimo pastello su *Sicur.*).
- **Modalità Cittadino "Misura Casa" & Vetrina `openrilievo.it`:** calcolatore rapido *Calcola Casa* (superficie calpestabile/commerciale, pittura 2 mani, pavimento +10% sfrido, battiscopa) e nuova sezione in evidenza sulla vetrina per **Foto Parete → Ortogonalizzazione & Riconoscimento Automatico Oggetti**.

# Changelog — OpenRilievo BIM

## v1.58_2026 (2026-12-09) — Pagina Vetrina `openrilievo.it`, Separazione `app.html`, Fix Test 9/12 & Playwright Showcase CI
- **Separazione Vetrina / App (`src/landing.html` → `index.html`, moduli `src/` → `app.html` + `OpenRilievo_BIM_v1.58_2026.html`):**
  - Nuova pagina vetrina `index.html` chiara per utenti non tecnici e PA, 100% offline/zero-cookie (`connect-src 'none'`), con pulsanti diretti **▶ Avvia App Online** (`./app.html`) e **⬇ Scarica File Offline** (`./OpenRilievo_BIM_v1.58_2026.html`), sezione validazione buildingSMART (`r999200887` / `r453077106`) e **showcase interattivo del workflow reale (100% muto)**.
  - Mantenuto l'URL stabile `app.html` per segnalibri e PWA (`manifest.webmanifest` aggiornato a `"start_url": "./app.html"`, `sw.js` con cache isolata per `index.html` e `app.html`) affiancato dalla copia identica versionata `OpenRilievo_BIM_v1.58_2026.html` per il download offline.
- **Playwright + GitHub Actions Showcase (`scripts/capture-manual.mjs` + `.github/workflows/build-manual.yml`):**
  - Aggiornato `scripts/capture-manual.mjs` per aprire `app.html`, gestire la schermata `Basic / Expert`, verificare 0 errori pagina e catturare automaticamente 8 screenshot PNG e 4 video muti WebM (incluso `workflow_showcase.webm` per la vetrina).
  - Incluso il workflow `.github/workflows/build-manual.yml` con esecuzione manuale 1-click (`workflow_dispatch`) o automatica su modifica sorgenti e commit sicuro dei media in `docs/assets/`.
- **Fix definitivo Test `[9/12]` SHA-256 (`src/modules/16_Exporters.js`):**
  - Sincronizzazione preventiva `ProjectStore.getAllFloorsData()` prima della serializzazione JSON in `buildReleaseSnapshot()` e `buildEmergencyJSONPayload()`, garantendo impronte SHA-256 100% identiche fin dalla prima esportazione (GitHub Actions `12/12` verde).
- **Allineamento dominio ufficiale `https://openrilievo.it/`** in `publiccode.yml`, `README.md` e Guida dell'app (`src/body.html`).

## v1.57_2026 (2026-12-08) — Traguardo Validazione buildingSMART (IFC4X3_ADD2 & IFC4)
- **Traguardo buildingSMART International Validation Service integrato nell'app e nella documentazione (`src/body.html`, `docs/IFC4X3_VALIDATION_REPORT.md`, `README.md`, `docs/manuale.html`, `publiccode.yml`):**
  - **`IFC4X3_ADD2`** (report `r999200887`, 08/12/2026 09:30 UTC): **Valid** su tutti i 4 layer principali — **0 errori** su STEP Syntax, IFC Schema EXPRESS, **25/25 Normative IFC Rules** e **7/7 Industry Practices**.
  - **`IFC4 Termico`** (report `r453077106`, 08/12/2026 09:30 UTC): **No issues recorded** (**0 errori e 0 warning** su Header, STEP, Schema, **21/21 Normative Rules** e **6/6 Industry Practices**).
- **Visibilità in interfaccia:** aggiunto riquadro riepilogativo nel modale **Esporta**, nella **Guida Rapida** e nella schermata iniziale **Basic / Expert**.

## v1.56_2026 (2026-12-08) — Validazione buildingSMART IFC4X3_ADD2 + IFC4 (Beta)
- **buildingSMART IFC4X3_ADD2 (`16_Exporters.js`, `04_BIM_CATALOG.js`, `07_ProjectStore.js`):** sostituita l'ultima entità deprecata (`IfcElectricDistributionBoard` -> `IfcDistributionBoard` con `.DISTRIBUTIONBOARD.`, più migrazione automatica trasparente per progetti salvati in precedenza) azzerando tutti gli errori normativi `IFC102` su `validate.buildingsmart.org`.
- **buildingSMART IFC4 Termico:** confermato **0 errori e 0 warning** (`No issues recorded` — 21/21 Normative Rules e 6/6 Industry Practices superati).
- **Validatore locale (`scripts/validate-ifc.py`):** esteso controllo `IFC102` per bloccare `IfcElectricDistributionBoard` in IFC4X3_ADD2.
- **Numerazione:** adottato il nuovo suffisso annuale esteso **`_2026`** (`v1.56_2026`).

## v1.55_26 (2026-12-08) — Stabilizzazione Audit 1.54 (Beta — Interfaccia Basic/Expert preservata)
1. **Salvataggio e concorrenza (`07_ProjectStore.js`, `17_UI.js`):** controllo CAS sulla revisione attesa dentro la transazione `readwrite` IndexedDB con conservazione della copia in conflitto; riconciliazione automatica `IndexedDB` + `localStorage` per revisione più alta al riavvio; storico revisioni recuperabile (`project_revisions` + fallback); isolamento cronologia Undo/Redo e timer per progetto; import JSON in copia di default (16 MB unificato); eliminazione verificata con rilettura.
2. **Riservatezza e media (`08_MediaStore.js`, `09_CV360.js`):** azzeramento immediato dei media 360° al cambio progetto/piano/vano con token anti-race per scartare caricamenti tardivi; salvataggio della sola copia ricodificata priva di EXIF con verifica SHA-256 in rilettura; backup portabile con foto e ripristino verificato; gestione non distruttiva dei record legacy.
3. **Ascensore e backup d'emergenza (`16_Exporters.js`, `07_ProjectStore.js`, `17_UI.js`):** integrata `ascensore.patch` (`allFloors.length`), separati piani presenti e piani serviti (`servedFloorIds`, `Pset_OpenRilievo_Elevator`), aggiunto riordino piani (`reorderFloor`), disaccoppiato `downloadJSON()` da IFC/ZIP/stampe.
4. **Misure al millimetro (`17_UI.js`, `01_Security.js`, `07_ProjectStore.js`, `12_Plan2D.js`):** eliminato `round5cm` sugli input manuali (`QuickRoom` a precisione 1 mm), sincronizzata altezza piano sul primo vano con avviso di discordanza, distinta origine misure (`observed`/`calculated`/`assumed`), spessori convenzionali marcati `thicknessKnown: false`, segnalazione dati geometrici impossibili.
5. **Geometria esatta (`05_Utils.js`, `16_Exporters.js`, `22_CadastralAI.js`, `07_ProjectStore.js`):** rimosso il taglio a 360 celle e il limite 260 m² in `detectRoomsFromExistingWalls`; protette le intercapedini reali (>= 15–18 cm) in `deduplicateParallelWalls`; motore booleano poligonale 2D (PSLG) per solai condivisi e coperture residue (caso arretramento `7,48 m²`); regola parapetti centralizzata (`Utils.getParapetSpec`: vetro/ringhiera 5 cm, muratura 12 cm).
6. **Consegna deterministica e responsabilità autoriali (`16_Exporters.js`):** snapshot congelato per revisione riusato in ZIP, Fascicolo PA e download singoli; `buildIFC4ThermalString` 100% deterministico (8/8 SHA-256); autore del modello (`modelAuthor`/`modelOrg`) separato dallo sviluppatore software.
7. **Energia e gbXML 6.01 (`16_Exporters.js`, `02_SiteClimate.js`, `05_Utils.js`):** CAP reali dei 107 capoluoghi in `<Location><ZipcodeOrPostalCode>`, `<Construction>`/`<Layer>`/`<Material>`/`<WindowType>` su tutte le superfici, rimosso `<SpaceBoundary/>` vuoto e aggiunti `<SpaceBoundary>` con `<PlanarGeometry>` e `<AdjacentSpaceId>`, aggiunte superfici orizzontali (`SlabOnGrade`/`Roof`), `buildingType` configurabile e semantica allineata IFC/gbXML per il muro di confine (`thermalBoundary`).
8. **Riconoscimento catastale (`22_CadastralAI.js`):** template Micro-OCR maiuscole + minuscole (risolve `BAGNO` e maiuscole DOCFA), vocabolario esteso, supporto testo verticale ±90°, confidenza e coda revisione incertezze, preservazione quote senza arrotondamento forzato `r5`.
9. **Rilascio e CI (`.github/workflows/build-app.yml`, `tests/run-tests.mjs`, `tests/playwright-e2e.mjs`, `scripts/`):** rimosso `|| true` dal gate `git diff`, suite Node 24/20 estesa a 12 gruppi con asserzioni su tutti i difetti dell'audit 1.54, script Playwright (`390×844` / `1440×900` + 1.000 cicli), validatori `validate-gbxml-xsd.py` e `validate-ifcopenshell-ezdxf.py`, guida migrazione/rollback e qualifica `beta` mantenuta.

## v1.54_26 (2026-12-06) — Hotfix Critico SyntaxError Avvio HTML (`_docfaOcrTemplates`) & Pulizia
- **Fix critico avvio HTML (`22_CadastralAI.js`):** rinominata la variabile di cache del Micro-OCR DOCFA da `let _ocrTemplates` a `let _docfaOcrTemplates`, risolvendo la collisione con la dichiarazione `let _ocrTemplates` già presente per l'OCR di altezze/scale che causava `SyntaxError: Identifier '_ocrTemplates' has already been declared` al caricamento dello script.
- **Pulizia selettore parapetto (`17_UI.js`):** rimossa la riga duplicata che reimpostava `Plan2D._parRailingType` a `"muratura"` quando si inseriva un parapetto dal catalogo.
- **Pulizia regex vocale (`19_VoiceCmd.js`) e label Confine (`15_Schedules.js`):** corretto il carattere di controllo residuo `\x08` → `\b` nella regex di riconoscimento numero vano e aggiunta l'etichetta `Confine (Altra Prop.)` in Tab. 2.

## v1.53_26 (2026-12-06) — Muro di Confine (Altra Proprietà), Micro-OCR Offline, PF 1/2 Ante, Parapetti 5 cm, Fix P0 Unica & Ascensore
- **Nuovo oggetto `🔴 Muro di Confine` (`wallType: "boundary"`, spessore ignoto / *altra proprietà*):** disegnato in 2D come **mezzo muro** (`15 cm`) con **linea trattopunto rossa in mezzeria** (`#dc2626`, `[12,4,2,4]`), attivo di default su ogni parete con *"Spessore Noto"* disattivo e assegnato automaticamente quando il Micro-OCR o il PDF rilevano *"altra proprietà"*, *"fabbricato condominio"* o *"altra u.i."* sul lato esterno. Disponibile in `#wallPopover`, Catalogo (`Altro → Muro di Confine`), Inspector, Abachi Tab. 2 ed export IFC4X3/DXF.
- **Micro-OCR Pure-JS 100% offline (`22_CadastralAI.js`):** banco template generato a runtime su Canvas 2D (`10×14` sfocato, zero librerie esterne, CSP `connect-src 'none'`) con raggruppamento parole orizzontali e verticali a 90° e matching fuzzy Levenshtein sul vocabolario catastale DOCFA (`balcone`, `bagno`, `wc`, `rip.`, `cucina`, `camera`, `soggiorno`, `ingresso`, `disimp.`, `cortile`, `altra proprietà`, `fabbricato condominio`, `h=2.00/3.00`).
- **Porta-Finestra (`PF1`, `PF2`, ...) a 1 o 2 ante (`12_Plan2D.js`, `22_CadastralAI.js`):** grafica 2D completa con vetrazione + arco di apertura a 1 o 2 ante e sigla progressiva **`PF`**, rilevata automaticamente su tutti gli affacci verso balconi/terrazzi.
- **Parapetti in Vetro o Ringhiera spessi `5 cm` (`0,05 m`):** aggiornati ovunque (Catalogo, micro-menu Stile Parapetto, Inspector, Demo e `Chiudi Balcone`; `Muratura` resta `12 cm`).
- **Fix definitivo P0 unica (`22_CadastralAI.js`):** il rilevatore freccia ingresso seleziona ora **al massimo 1 portone `P0`**, esclusivamente sul lato pianerottolo/esterno vicino alle scale (mai dentro i locali o sui balconi).
- **Fix definitivo ascensori fantasma nelle scale (`22_CadastralAI.js`):** esclusione rigorosa di ogni box sovrapposto a `stairBoxes`, verifica bordi laterali chiusi e interno vuoto (`intDark / intTot <= 0,14`).
- **Chiusura pareti sfalsate e ritorni corti (`05_Utils.js`, `22_CadastralAI.js`):** soglia minima muri connessi abbassata a `0,22 m` + Pass 3 *Short-Step Jog Closer* (raccorda automaticamente spigoli sfalsati come `1.27 ↔ 1.28`).

## v1.52_26 (2026-12-06) — Ascensore Auto-Piani, Divisione/Legame Automatico Muri, Scala Orientata, Portone da Freccia & Aperture Dual-Mode
- **Nuovo oggetto BIM Ascensore (`IfcTransportElement`, `.ELEVATOR.`) collegato automaticamente ai piani:** disponibile nel Catalogo (`Altro → 🛗 Ascensore`) e **rilevato automaticamente dai PDF catastali** (riquadro con croce X). In 2D mostra vano + croce + badge live `ASC · N P`, in 3D si estrude sull'intera altezza dei piani presenti, in Abachi Tab. 3 e in export IFC4X3/DXF aggiorna automaticamente il numero di fermate (`ProjectStore.getAllFloorsData().length`).
- **Divisione automatica intersezioni + legame automatico in trascinamento (`05_Utils.js`, `07_ProjectStore.js`, `12_Plan2D.js`):** `Utils.splitIntersectingWalls()` divide i muri che si incrociano (nodi a X e a T) trasferendo porte/finestre/impianti; `ProjectStore.autoConnectWall()` lega e divide automaticamente un muro quando lo porti o lo disegni dentro/contro un altro muro.
- **Chiusura spigoli L incompleti & stop muri fantasma fuori asse (`22_CadastralAI.js`, `05_Utils.js`):** ripristinato il tetto `0,65 m` con controllo spessore tratti per il ponte doppia-linea (impedisce di fondere scritte come *"CASTELLO SFORZESCO"* in muri fuori asse), abbassata a `0,25 m` la lunghezza minima dei ritorni d'angolo e chiusura mutua spigoli a L fino a `0,65 m` (completa muri come `rip.`).
- **Orientamento corretto vano scala (`22_CadastralAI.js`):** `rotDeg` ora segue l'orientamento reale delle pedate rilevate (`!sb.treadsHoriz`) invece del semplice rapporto `L/P`.
- **Rilevatore aperture Dual-Mode (muri pieni + doppia linea cava PDF) + Regola 90% Freccia → Portone `P0`:** `detectOpeningsOnExistingWalls` distingue automaticamente pareti piene e doppie linee cave catastali (soglia minima `0,58 m`, zero falsi varchi da `30-50 cm`, esclusione vani scala/ascensore) e riconosce le frecce di ingresso sui pianerottoli (`Int.4`/`Int.5`) generando automaticamente il portone `P0`.
- **Destinazioni d'uso DOCFA lette anche in Step 3 (`Rileva Vani`):** `detectRoomsFromExistingWalls` ora abbina i testi catastali (`balcone`, `rip.`, `cucina`, `camera`, `bagno`, `soggiorno`, `disimp.`, `ingresso`) a ogni vano rilevato e riconosce automaticamente i balconi.

## v1.51_26 (2026-12-06) — Precisione Muri, Anti-Muri Paralleli Affiancati, Aperture 9-Punti & Reset Sfondo su Nuovo
- **Regola permanente anti-muri paralleli affiancati (`05_Utils.js`, `07_ProjectStore.js`, `22_CadastralAI.js`, `23_DXFImporter.js`):** aggiunto `Utils.deduplicateParallelWalls()` (soglia distanza faccia-a-faccia `< 0,45 m`) e ponte doppia-linea esteso fino a `1,15 m` (murature storiche cave) per impedire la generazione di due muri paralleli affiancati.
- **Spessori reali senza rigonfiamenti agli incroci (`22_CadastralAI.js`):** sostituito `Math.max(thickPx)` con media pesata + rimisurazione trasversale al **45° percentile sull'80% centrale** di ogni muro (risolve pareti interne gonfiate come `1.7`).
- **Intersezioni a T e L a filo esatto (`05_Utils.js`, `22_CadastralAI.js`):** aggiunto `Utils.trimWallIntersectionsFlush()` dopo lo spostamento dall'asse alla faccia interna così i tramezzi si attestano a filo esatto senza sforare dentro i muri perimetrali; euristiche balconi/parapetti limitate ai soli PDF SISTER (zero falsi parapetti su foto interne).
- **Rilevatore aperture a 9 punti trasversali (`22_CadastralAI.js`):** rimosso il blocco `extPos && extNeg` su involucri non ancora chiusi, aggiunta normalizzazione white-balance `6×5` p92, esclusione simboli colorati e verifica `hasOpeningTWallClash` (23/23 aperture rilevate sulla pianta museale di test).
- **Reset completo sfondo JPG/PDF su `🆕 Nuovo` e `🔄 Demo` (`07_ProjectStore.js`, `12_Plan2D.js`):** `clearAllForNewSurvey()` e `resetDemo()` richiamano `Plan2D.clearBgPlan(true)` azzerando immagine, scala, rotazione, ROI e input file.

## v1.50_26 (2026-12-06) — Fix Lato Simboli Antincendio, White-Balance, Auto-Deskew ±6° & Raddrizza 4 Spigoli
- **Fix definitivo lato simboli antincendio (`22_CadastralAI.js`):** `snapToNearestWall` ora calcola la distanza e il segno dall'**asse centrale del muro** moltiplicando per `wall.innerSide`, eliminando lo scambio di faccia (esterno/interno) sia in 2D sia in 3D.
- **White-balance automatico + filtro parole colorate (`22_CadastralAI.js`):** bilanciamento del bianco sui pixel chiari del foglio prima della soglia RGB/saturazione e rimozione preventiva delle righe di testo colorato (es. *"Sala XVII"*, legende terracotta) prima del matching icone ISO 7010. Rilevamento simboli reso **su richiesta** (`🧯 Simboli` o spunta esplicita) così piante catastali/museali restano pulite.
- **Auto-deskew ±6° & Raddrizza 4 Spigoli (`22_CadastralAI.js`, `12_Plan2D.js`, `src/body.html`, `17_UI.js`):** auto-raddrizzamento automatico delle foto inclinate sul campo (`±6°`, passo `0,5°`) + nuovo strumento interattivo **`📐 4Pt / Raddrizza 4Pt`** con omografia proiettiva 8-DOF offline per appiattire foto scattate di sbieco prima di vettorizzare.
- **Muri pieni e muri sottili grigi senza distorsioni (`22_CadastralAI.js`):** griglia luci `6×5` al 92° percentile (0 celle scurite dai muri spessi), conservazione dei setti murari tra varchi larghi nel filtro componenti connesse, soglia adattiva per doppie linee grigie sottili e **snap strettamente ortogonale per intersezione** (zero muri nati dritti inclinati per sbaglio).

## v1.49_26 (2026-12-06) — Riconoscimento Planimetrie Fotografate, Muri Pieni & Simboli Antincendio
- **Fix crash `Genera Aperture` (`14_WebGL3D.js`, `22_CadastralAI.js`):** implementato `WebGL3D.setOpeningLabels(v)` mancante (eliminato errore `WebGL3D.setOpeningLabels is not a function`).
- **Muri a campitura piena nera e foto sul campo (`22_CadastralAI.js`):** sostituita la soglia locale che svuotava i muri spessi con normalizzazione dell'illuminazione su griglia 16×12; rimosso il taglio automatico `skipCartiglio` sulle foto JPG/PNG (attivo solo sui PDF catastali SISTER) che tagliava i muri perimetrali esterni; esteso il limite spessore muri pieni fino a `1,50 m` (murature storiche/museali); eliminati i falsi muri diagonali creati dalle frecce di esodo curve.
- **Riconoscimento simboli antincendio e impianti (`22_CadastralAI.js`, `17_UI.js`, `src/body.html`):** separazione cromatica dei simboli colorati UNI EN ISO 7010 / D.Lgs. 81/08 dal filtro muri + nuova funzione `detectSymbolsOnBgPlan()` (automatica in Step 1 e richiamabile con `🧯 Simboli`) per rilevare e agganciare ai muri Estintori, Idranti UNI 45, Pulsanti Allarme, Uscite di Emergenza, Cassette Pronto Soccorso e Quadri Elettrici.
- **Giunti muri e UI mobile (`05_Utils.js`, `12_Plan2D.js`):** ristretto `maxMiter` e gli angoli acuti in `computeWallMiter` per eliminare punte triangolari anomale nei nodi a T/L; riposizionato il menu rapido `bgplan` sotto il badge `PLANIMETRIA` per eliminare sovrapposizioni su smartphone.

## v1.48_26 (2026-12-05) — Modalità Avvio Basic / Expert + Consolidamento Esteso completo
- **Schermata di avvio Dual-Mode (`#modeLauncher`):** due riquadri orizzontali ad alta leggibilità che occupano l'intero schermo (`Basic · Rilievo Guidato` in alto, `Expert · Tecnico CAD/OpenBIM` in basso), fascia superiore compatta con stato ultimo backup, `Riprendi`, `Nuovo` e `Importa JSON`, e scelta opzionale `Ricorda la mia scelta` + `Prova la DEMO`.
- **Modalità Basic operativa (`body.mode-basic` + `#basicBottomBar`):** barra inferiore ergonomica con 5 comandi touch ≥ 46 px (`Seleziona`, `Vano`, `Infissi`, `Arredi`, `Salva`), strumenti specialistici nascosti senza alterare gli ID DOM, switch istantaneo `Basic ⇄ Expert` in topbar sullo stesso progetto.
- **Avvio non intrusivo:** il modale località/clima non copre più l'avvio e viene aperto su richiesta o alla creazione di un nuovo rilievo.
- **Include integralmente tutto il Consolidamento Esteso `v1.47_26`** (P0.1 persistenza verificata, P0.2 GUID `$` e validatore rigoroso, P0.3 validazione multipiano, P0.4 HTML esportato pulito, P0.5 geometria micro-gap/balcone/F3/solai interpiano condivisi/regressioni v1.44 U-Uw-Hm, P0.6 EXPRESS `CorrectChangeAction` + `CorrectPredefinedType` + SHA-256 coerenti, P0.7 cache PWA isolata + CI `contents: read` + documentazione riallineata).

## v1.47_26 (2026-12-05) — Consolidamento Esteso (P0.1–P0.7 + Regressioni v1.44)
- **P0.1 Persistenza verificabile (`07_ProjectStore.js`, `08_MediaStore.js`):** scrittura IndexedDB con `await` su `tx.oncomplete` e rilettura di verifica (`get`); gestione esplicita di `onerror`/`onabort`/quota senza mai mostrare false conferme di salvataggio; indicatore stato salvataggio in topbar; isolamento completo della DEMO (`proj_demo`) e `resetDemo` non distruttivo; allegati 360° isolati per progetto/piano/vano con pulizia su eliminazione.
- **P0.2 Identificativi e GUID IFC (`01_Security.js`, `05_Utils.js`, `scripts/validate-ifc.py`):** separazione `safeId` vs `safeIfcGuid` con preservazione del carattere `$` (`^[0-3][0-9A-Za-z_$]{21}$`), generatore crittografico, mappa di riconciliazione `guidMigrationMap`, GUID persistenti per progetto/sito/edificio/piani e controllo rigoroso lunghezza+unicità in `scripts/validate-ifc.py`.
- **P0.3 Validazione multipiano (`01_Security.js`, `07_ProjectStore.js`, `17_UI.js`):** validazione uniforme applicata anche a tutti gli array di `floors[]`, rimosso il ripiego sui dati grezzi in `loadProjectById`, report di importazione `lastImportReport` e migrazione esplicita `dw45`/`dw60` → `dishwasher` con larghezze per modulo.
- **P0.4 Isolamento HTML distribuito (`src/boot.js`, `16_Exporters.js`):** acquisizione dello scheletro HTML pulito prima del boot della UI (`__OPENRILIEVO_CLEAN_HTML__`) e pulizia estesa dei contenitori dinamici per evitare qualsiasi residuo di nomi/progetti locali.
- **P0.5 Geometria e calcoli v1.44 (`05_Utils.js`, `07_ProjectStore.js`, `16_Exporters.js`):** `closeMicroGaps` a nodo comune (zero sovrapposizioni su segmenti collineari), `scanUncoveredRoomRegions` / `createRoomFromUncovered` con inset sulle facce nette (balcone 4,76 m² coerente) e codici vano non duplicati, `validateOpeningRule` corretta per finestre su balcone con parapetto (`F3`), solai interpiano fisici condivisi tra PT e P1 (zero sovrapposizione verticale), ripristino $U$ multistrato (`30/0.72+8/0.04` → `0,39`), $U_w$ EN ISO 10077-1 con cassonetto separato, $H_m$ sottotetto ponderato su `zones` (`2,52 m`).
- **P0.6 Fascicolo e IFC deterministici (`16_Exporters.js`):** fix EXPRESS `IfcOwnerHistory.CorrectChangeAction` (`.NOCHANGE.`) e `IfcFireSuppressionTerminal.CorrectPredefinedType` (`ObjectType` valorizzato per `.USERDEFINED.`); export IFC deterministico per revisione; snapshot unico `buildReleaseSnapshot()` con SHA-256 coerenti tra JSON, IFC, ZIP e Fascicolo PA; aggiunta Tab. 4b infissi $U_w$ nel Fascicolo PA.
- **P0.7 Cache PWA, Suite, CI e Documentazione (`sw.js`, `tests/run-tests.mjs`, `.github/workflows/build-app.yml`, `publiccode.yml`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/`):** pulizia cache limitata al prefisso/scope app; mock Canvas completo + 10 gruppi di test e test negativi; permessi CI ridotti a `contents: read`; dichiarazioni `publiccode.yml`, WCAG e manuale riallineate alle evidenze reali.

## v1.46_26 (2026-12-05)
- Versione di riferimento congelata (vedi archivio originale `OpenRilievo_BIM_v1.46_26.zip`).
