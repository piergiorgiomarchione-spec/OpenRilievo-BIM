# Risultati e Sperimentazioni (Evidenze) — OpenRilievo BIM

- **Data aggiornamento:** 10 dicembre 2026
- **Versione corrente:** `v1.0.3`
- **Stato raccolta evidenze:** **In fase di raccolta** *(coerente con la domanda di partecipazione ai Premi Agenda Digitale 2026)*
- **Provenienza:** progetto open-source autofinanziato a titolo personale (Piergiorgio Marchione, `piergiorgiomarchione@gmail.com`)
- **Confronto con la versione candidata (`v1.29_26`):** nel modulo di candidatura (10/12/2026) è citata `v1.29_26` e l'URL `https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/` (commit/tag immutabile da confermare e collegare a cura dell'autore su GitHub; la home può aggiornarsi nel tempo). Le versioni `v1.0.0 → v1.0.3` hanno introdotto hardening CSP SHA-256, cifratura locale AES-256-GCM, validazione buildingSMART sui campioni IFC4X3/IFC4, rifiniture mobile, correzione strutturale del parser comandi `VoiceCmd` (P0), RAI separato luce/aria, HVAC senza fallback impliciti e percorso *Controllo e gestione lavori* (senza retrodatare alcuna evidenza).

---

## Blocco 1 — Risultati documentati (solo prove reali verificate; zero demo)

> I campi lasciati vuoti (`—`) indicano dati attualmente **in fase di raccolta** secondo il protocollo [`docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md`](./PROTOCOLLO_SPERIMENTAZIONE_PA.md). Nessun dato dimostrativo o simulato viene incluso nelle statistiche. Ogni persona/ente è deduplicato; eventuali lettere personali sono classificate esclusivamente come testimonianze (pubblicate solo se espressamente autorizzate e in forma aggregata non identificabile).

### Tab. 1 — Conteggio separato per categoria di utenti
| Indicatore | Pubblica Amministrazione (PA) | Professionisti | Cittadini / Imprese non tecniche | Note di misura |
| :--- | :---: | :---: | :---: | :--- |
| Persone coinvolte (deduplicate) | — *(in raccolta)* | — *(in raccolta)* | — *(in raccolta)* | Esclusi test interni dell'autore |
| Enti / Studi / Imprese distinti | — | — | — | Conteggio distinto dalle persone |
| Immobili reali rilevati | — | — | — | Codice anonimo per immobile |
| Rilievi completati | — | — | — | Distinti dalle sessioni demo |
| Sessioni demo / prova | — | — | — | Tenute separate dalle prove reali |
| Prove reali comparate (stesso elaborato) | — | — | — | Richiede metodo abituale vs OpenRilievo |
| Secondo impiego spontaneo (riuso) | — | — | — | Verifica adozione oltre il primo test |
| Adozioni formali (atti/delibere) | 0 | 0 | 0 | Dichiarate solo con atto documentato |

### Tab. 2 — Esiti negativi, abbandoni e limiti osservati
| Data | Versione | Contesto / Dispositivo | Esito / Limite riscontrato | Stato correttivo |
| :--- | :--- | :--- | :--- | :--- |
| 10/12/2026 | `v1.0.2` | Audit Chromium su `VoiceCmd.run` (senza microfono) | 9 frasi testuali con articoli (`una parete`, `un divano`), negazioni (`Non modificare...`), decimali parlati (`tre metri e mezzo`, `due metri e settanta`), `sud` vs `su`, `nord` nel disegno muro, `vano 99` inesistente e `4,32` arrotondato a `4,30`. | **Corretto in `v1.0.3`** + regressioni in `tests/run-tests.mjs` `[20/20]`. |
| 10/12/2026 | `v1.0.1` | Smartphone reali (Android + iPhone) | Contesto WebGL perso dopo Galleria Android; falsa rilevazione idrante vicino a fancoil; altezza fancoil ereditata `2,10 m`; freccia 3D troncata; cache SW `cache-first`. | **Corretti in `v1.0.1`–`v1.0.2`** (SW passato a `network-first`). |
| In raccolta | `v1.0.3` | Test con 5 utenti nuovi (obiettivo interno 4/5 autonomi entro 5 min) | Dati non ancora raccolti su persone esterne. | Pianificato; i risultati (inclusi errori e rinunce) verranno pubblicati qui con data reale. |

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
- [**Quanto lavoro si può risparmiare?**](../index.html#quanto-lavoro) (form vuoto di default; esempio simulato solo su clic esplicito)
- [**Ipotesi di estensione**](../index.html#ipotesi-estensione) (con esportazione PDF stampabile che riporta ipotesi e data)
