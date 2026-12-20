# Risultati e Sperimentazioni (Evidenze) — OpenRilievo BIM

- **Data aggiornamento:** 20 dicembre 2026
- **Versione corrente:** `v1.0.20`
- **Stato raccolta evidenze:** **In fase di raccolta** *(coerente con la domanda di partecipazione ai Premi Agenda Digitale 2026)*
- **Provenienza:** progetto open-source autofinanziato a titolo personale (Piergiorgio Marchione, `piergiorgiomarchione@gmail.com`)
- **URL per Agenda Digitale 2026:** https://openrilievo.it/

## Controlli tecnici del 20 dicembre 2026

Le 20 sezioni di test automatici e i 22 script per Chromium includono prove sul configuratore CAD a 390 e 1280 pixel. Il confronto delle 1.400 scene sintetiche con il riferimento RC3 ha riprodotto le stesse classificazioni e annotazioni geometriche. Sono prove di regressione su un insieme noto. L’accuratezza su nuovi rilievi e il risparmio di tempo sul campo richiedono misure indipendenti.

La lettura con ezdxf di 40 esportazioni, incluse più scale e ripetizioni, ha dato zero errori e zero riparazioni. I campioni DXF per DOCFA rimangono sperimentali. Gli esempi gbXML 7.03 delle tre demo sono stati importati in OpenStudio 3.11.0 senza errori o avvisi del traduttore. [Istruzioni e limiti](v1.0.20.md).

---
 
## Verifiche della v1.0.18 · 19 dicembre 2026

[Scheda per chi valuta](../candidatura.html) e [metodi](v1.0.18.md). Una prova qualitativa, tre immobili, zero adozioni formali documentate. Tempi e test con persone esterne ancora in raccolta. Le misure sintetiche e gli esiti IFC non sono indicatori di adozione.

## Verifiche della v1.0.15 · 17 dicembre 2026

La suite Node ha completato 20 gruppi. In Chromium 131 la prova di persistenza ha eseguito 1.000 riletture e 16 ricaricamenti. Le copie con 0, 2 e 8 allegati si sono riaperte. Su finestre da 390 e 1440 pixel il modulo Segnala ha scaricato il JSON locale. Nessuna segnalazione è stata spedita.

I [tre IFC nuovi](IFC4X3_VALIDATION_REPORT.md) sono stati controllati localmente. I PDF buildingSMART del 15 dicembre riguardano la v1.0.13. I risultati storici su foto e sfondi restano attribuiti alle rispettive versioni. Nessuno di questi conteggi rappresenta una percentuale di successo su immobili reali.


## Blocco 1 — Risultati documentati (solo prove reali verificate; zero demo)

> I campi lasciati vuoti (`—`) indicano dati attualmente **in fase di raccolta** secondo il protocollo [`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`](./PROTOCOLLO_SPERIMENTAZIONE_PA.md). Nessun dato dimostrativo o simulato viene incluso nelle statistiche. Ogni persona/ente è deduplicato; eventuali lettere personali sono classificate esclusivamente come testimonianze (pubblicate solo se espressamente autorizzate e in forma aggregata non identificabile).

### Tab. 1 — Conteggio separato per categoria di utenti
| Indicatore | Pubblica Amministrazione (PA) | Professionisti | Cittadini / Imprese non tecniche | Note di misura |
| :--- | :---: | :---: | :---: | :--- |
| Persone coinvolte (deduplicate) | — *(in raccolta)* | — *(in raccolta)* | — *(in raccolta)* | Esclusi test interni dell'autore |
| Enti / Studi / Imprese distinti | **1** | — | — | Ufficio tecnico comunale in Abruzzo (prova qualitativa) |
| Immobili reali provati | **3** | — | — | 3 immobili con differenti configurazioni planimetriche (sperimentazione qualitativa PA) |
| Rilievi completati | — | — | — | Distinti dalle sessioni demo |
| Sessioni demo / prova | — | — | — | Tenute separate dalle prove reali |
| Prove reali comparate (stesso elaborato) | — | — | — | Richiede metodo abituale vs OpenRilievo |
| Secondo impiego spontaneo (riuso) | — | — | — | Verifica adozione oltre il primo test |
| Adozioni formali (atti/delibere) | 0 | 0 | 0 | Dichiarate solo con atto documentato |


### Parere tecnico di sperimentazione — Ufficio tecnico comunale in Abruzzo (10 dicembre 2026)
> Sintesi delle note principali del parere tecnico ricevuto dall'Ufficio Tecnico (Servizi Tecnici), senza nominativi o recapiti personali. Valutazione qualitativa: non costituisce atto di adozione formale né misura cronometrata.

- **Prova effettuata:** sperimentazione su **3 immobili** con differenti configurazioni planimetriche rispetto alle modalità operative tradizionali.
- **Restituzione diretta in sopralluogo:** riduzione sensibile del lavoro successivo di trascrizione e restituzione grafica; individuazione sul posto di incongruenze o dati mancanti, riducendo ulteriori sopralluoghi integrativi.
- **Funzionalità apprezzate:** uso su dispositivi mobili comuni, funzionamento offline, modello 3D immediato, calcolo automatico di superfici e volumi e integrazione tra elementi edilizi e impiantistici.
- **Valore economico e organizzativo per la PA:** strumento gratuito e open source senza costi di licenza su dispositivi già in dotazione, utile in particolare per i Comuni di minori dimensioni per gestire internamente rilievi professionali senza ricorrere a soluzioni improvvisate o a professionisti esterni per attività esperibili in sede.
- **Ambiti applicativi:** censimento e digitalizzazione del patrimonio immobiliare pubblico e, con pratica e formazione, gestione manutenzioni, ricognizione impianti e basi informative per progettazione e gestione.
- **Esito:** valutazione complessivamente molto positiva, con intenzione di proseguire la sperimentazione su ulteriori immobili più complessi per quantificare puntualmente tempi, costi e qualità.

### Tab. 2 — Esiti negativi, abbandoni e limiti osservati
| Data | Versione | Contesto / Dispositivo | Esito / Limite riscontrato | Stato correttivo |
| :--- | :--- | :--- | :--- | :--- |
| 10/12/2026 | `v1.0.2` | Audit Chromium su `VoiceCmd.run` (senza microfono) | 9 frasi testuali con articoli (`una parete`, `un divano`), negazioni (`Non modificare...`), decimali parlati (`tre metri e mezzo`, `due metri e settanta`), `sud` vs `su`, `nord` nel disegno muro, `vano 99` inesistente e `4,32` arrotondato a `4,30`. | **Corretto in `v1.0.3`** + regressioni in `tests/run-tests.mjs` `[20/20]`. |
| 10/12/2026 | `v1.0.1` | Smartphone reali (Android + iPhone) | Contesto WebGL perso dopo Galleria Android; falsa rilevazione idrante vicino a fancoil; altezza fancoil ereditata `2,10 m`; freccia 3D troncata; cache SW `cache-first`. | **Corretti in `v1.0.1`–`v1.0.2`** (SW passato a `network-first`). |
| In raccolta | `v1.0.15` | Test con 5 utenti nuovi (obiettivo interno 4/5 autonomi entro 5 min) | Dati non ancora raccolti su persone esterne. | Pianificato; i risultati (inclusi errori e rinunce) verranno pubblicati qui con data reale. |

---

## Blocco 2 — Pubblico potenziale (dati di contesto nazionali, NON attribuiti al prodotto)

> **Avvertenza metodologica:** i numeri seguenti descrivono esclusivamente il **contesto statistico italiano** da fonti istituzionali pubbliche. **Non** sono utenti di OpenRilievo BIM e **non vanno mai sommati tra loro** perché diversi gruppi sono parzialmente sovrapposti (es. ingegneri PA iscritti anche all'albo). **Non esiste una percentuale nazionale nota** sulla quota di cittadini o imprese in grado di preparare autonomamente un computo/preventivo da rilievo.

| Fonte ufficiale | Dato di contesto | Ambito / Note |
| :--- | :--- | :--- |
| **CNI** (2026) | ~**35.000** ingegneri operanti nella PA (di ogni disciplina) | [cni.it](https://www.cni.it/media-ing/news/294-2026/5270-cni-al-lavoro-per-la-formazione-degli-ingegneri-della-pa) — include tutte le discipline, non solo edilizia. |
| **Fondazione IFEL** (ed. 2026, §1.5) | **15,4%** dell'impegno del personale comunale nel 2024 nell'area pianificazione urbanistica ed edilizia | [fondazioneifel.it](https://www.fondazioneifel.it/documenti-e-pubblicazioni/item/12091-il-personale-dei-comuni-italiani-edizione-2026) — stima calcolata su ore lavorate. |
| **ISTAT** (al 21/02/2026) | **7.894** Comuni italiani | [istat.it](https://www.istat.it/wp-content/uploads/2026/02/Novita-2026-2017-26febbraio2026.pdf) — dato anagrafico Comuni. |
| **Inarcassa** (Bilancio Consuntivo 2025, p. 24) | **253.017** ingegneri e **159.769** architetti iscritti agli albi | [inarcassa.it](https://www.inarcassa.it/sites/default/files/legacy/documents/2026-04/BC%202025_definitivo.pdf#page=24) — iscritti agli albi (sovrapposti in parte ad altri gruppi). |
| **Cassa Geometri** (Bilancio Consuntivo 2025, p. 31) | **71.395** iscritti alla Cassa | [cassageometri.it](https://www.cassageometri.it/documents/20142/75659/Bilancio%2Bconsuntivo%2B2025.pdf/ab5c5b85-81fa-f956-2c5a-dac995eef11e#page=31) — iscritti attivi alla Cassa. |

---

## Blocco 3 — Scenari modificabili (separati dai risultati documentati)
- [**Quanto lavoro si può risparmiare?**](../sperimenta-ente.html#quanto-lavoro) (form vuoto di default; esempio simulato solo su clic esplicito)
- [**Ipotesi di estensione**](../sperimenta-ente.html#ipotesi-estensione) (con esportazione PDF stampabile che riporta ipotesi e data)


---

# OpenRilievo Test Lab

## Prima che tu lo provi, lo mettiamo alla prova noi.

Costruiamo stanze di cui conosciamo già le misure. Le trasformiamo in disegni DXF e planimetrie PDF, cambiamo scala, rotazione e formato. Poi confrontiamo quello che legge OpenRilievo con quello che abbiamo disegnato.

Quando qualcosa non torna, conserviamo il file che ha fatto emergere il problema. Così possiamo ripetere la stessa prova dopo ogni correzione.

**Guarda come lo testiamo**　·　**Prova la stanza 4 × 3**

### Un esempio dal laboratorio

La scala stampata su un PDF può essere corretta, ma l’immagine della pianta può occupare solo una parte del foglio. Per questo controlliamo anche le dimensioni. Prima di usare le quantità, confronta sempre una distanza sulla pianta con una misura nota.

### Archivio delle prove su DXF e PDF

12 dicembre 2026 · OpenRilievo BIM 1.0.7 · Chromium su Linux · Dati sintetici

- 216 disegni DXF rettangolari. I controlli su lunghezze, numero di pareti e vani hanno dato il risultato previsto.
- 72 PDF di prova. 24 letture di immagini e metadati corrette, 24 rifiuti previsti per documenti solo vettoriali, 24 letture da correggere per scale fuori dal perimetro scelto.
- 32 controlli aggiuntivi su PDF a 1:100 e 1:200. È emerso un problema nel calcolo dell’ingombro dell’immagine. Quattro verifiche attraverso il caricamento del file lo hanno confermato.

Le prove automatiche verificano comportamenti specifici. Le prove sul campo con le persone ci aiutano a capire dove il programma è difficile da usare. I risultati si riferiscono alla versione indicata. Non attestano precisione professionale, compatibilità con tutti i dispositivi o approvazione da parte di enti.

**Aiutaci con un caso che manca** — Descrivi il passaggio, il risultato atteso e quello ottenuto. Evita di pubblicare planimetrie reali, indirizzi, dati personali o immagini riservate. Quando possibile riproduci il problema con un esempio fittizio.


> **Prove locali del 12 dicembre 2026** — Su Chromium in ambiente Linux la versione 1.0.9 ha restituito gli esiti attesi in 320 casi sintetici (216 DXF e 104 PDF), inclusi i rifiuti previsti. Verificate anche le dimensioni di quattro sfondi PDF e la riapertura di copie ZIP con 0, 2 e 8 foto. Il campione non misura l’affidabilità generale su immobili o telefoni reali. I campioni IFC della 1.0.8 RC2 rimangono riferimenti storici.
