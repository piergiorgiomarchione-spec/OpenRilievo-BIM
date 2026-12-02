# OpenRilievo BIM — Rilievo Speditivo e Modellazione OpenBIM IFC4X3

[![Versione](https://img.shields.io/badge/versione-v1.29__26-0ea5e9.svg)](https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/)
[![Licenza Codice](https://img.shields.io/badge/licenza-EUPL--1.2-22c55e.svg)](https://joinup.ec.europa.eu/collection/eupl/eupl-text-eupl-12)
[![Licenza Docs](https://img.shields.io/badge/documentazione-CC%20BY--SA%204.0-64748b.svg)](https://creativecommons.org/licenses/by-sa/4.0/deed.it)
[![Standard](https://img.shields.io/badge/openBIM-IFC4X3__ADD2-38bdf8.svg)](https://technical.buildingsmart.org/standards/ifc/)
[![Privacy](https://img.shields.io/badge/privacy-100%25%20Offline%20%7C%20CSP%20connect--src%20none-16a34a.svg)](#sicurezza-privacy-e-conformità-cad)

### 👉 [Apri subito OpenRilievo BIM Online (Web App HTTPS gratuita)](https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/)

**OpenRilievo BIM** è una piattaforma web open-source, gratuita e **100% offline** (un singolo file HTML5 senza dipendenze esterne né server cloud) progettata per cittadini, tecnici, studi professionali e piccoli uffici della Pubblica Amministrazione. Consente di passare in pochi minuti dal rilievo speditivo, da planimetrie catastali PDF SISTER/DOCFA, file DXF o foto 360°/parete a un modello 2D/3D parametrico esportabile nei principali formati aperti **openBIM (`IFC4X3_ADD2`, `IFC4 Termico`, `gbXML`)** e **CAD (`DXF`)**.

---

## Funzionalità Principali

* **Planimetria 2D + Studio 3D WebGL in tempo reale:** doppia vista tecnica CAD (layer e spessori UNI/CEI) e vista materiali, sfondo 3D Bianco/Nero, quote interattive modificabili con un clic in 2D e in 3D, snap magnetico, polar tracking F10 e arrotondamento modulare `,0 / ,5 cm`.
* **Importazione Catastale & CAD 100% Offline:**
  * Decodifica locale di **planimetrie catastali PDF (SISTER/DOCFA — CCITT Group 4, Flate, JPEG)** e immagini JPG/PNG con calibrazione a scala (`1:200`, `1:100`, `2 Punti`), riconoscimento automatico di altezza/scala, muri, varchi e balconi.
  * Importatore **DXF (Spazio Modello)** con revisione interattiva dei varchi (Porta / Finestra / Porta-Finestra / Varco) e foglio 2D di riferimento a terra nel 3D.
* **Rilievo Avanzato:**
  * **Triangolazione Fuori Squadro** da 4 lati + diagonale (`d₁₃` / `d₂₄`) o 2 muri + diagonale.
  * **Modulo Foto 360°** con livellamento orizzonte, ricostruzione geometria vano ed estrazione prospetto parete.
  * **Raddrizzamento Foto Parete** per posizionare infissi e impianti in scala reale.
  * **Comandi rapidi CAD & Dettatura** (barra testuale 100% offline; microfono Web Speech disattivato di default con consenso esplicito).
* **Catalogo BIM Gerarchico (IFC4X3):** muri esterni/tramezzi, parapetti con micro-menu dinamico a figure (*Muratura / Ringhiera / Vetro*), infissi, pilastri/colonne, vani scala, arredi (inclusa *Scrivania* con sedia e notebook), impianti elettrici/termici/idraulici/gas e dispositivi **Sicurezza Antincendio** con raggio di copertura `15 m / 20 m`.
* **Verifiche Normative & Abachi Live:**
  * **Verifica Aeroilluminante RAI** (*D.M. 5/7/1975*, soglie `1/8`, `1/10`, `1/12`, superficie foro 100% o vetro 85%).
  * **Dati Climatici Locali (107 capoluoghi italiani offline)** con Zona Climatica, Gradi Giorno (*D.P.R. 412/93*) ed esposizione solare da Nord di progetto.
  * Abachi tabellari live in-drawing e in scheda dedicata (`Tab. 1` Vani/RAI, `Tab. 2` Pareti, `Tab. 3` Impianti & Sicurezza).
* **Esportazione Formati Aperti:**
  * `IFC4X3_ADD2` (modello completo compatibile con **Bonsai / BlenderBIM**, Revit, Archicad)
  * `IFC4 Termico` (involucro e volumi `IfcSpace`) e **`gbXML`** (calcolo energetico)
  * `DXF` con blocchi nominati (`BLOCK/INSERT`), layer UNI/CEI e tabelle nel disegno
  * `Tavola PDF`, `PNG HD`, `OBJ 3D`, `CSV`, `JSON` e archivio ordinato in cartella `OpenRilievo/01_...`

---

## Guida Rapida (4 Passi)

1. **Apri l'app:** clicca su [https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/](https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/) da PC, Android o iPhone (funziona anche scaricando `index.html` e aprendolo offline).
2. **Inizia un rilievo:** tocca **`🆕 Nuovo`** per partire da zero, **`⚡ Vano Rapido`** per generare vani da misure `L×P×H`, **`📐 Fuori Sq.`** per rilievi con diagonali, oppure **`🗺️ PDF/Sfondo`** / **`📐 +DXF`** per importare una planimetria esistente.
3. **Completa e verifica:** inserisci infissi, arredi, impianti e sicurezza dalla barra laterale sinistra; passa a **`🧊 3D`** per controllare volumi e `IFC Spaziale`, e a **`📊 Abachi`** per superfici nette, volumi e verifica RAI.
4. **Esporta e archivia:** usa **`⬇ Esporta`** per scaricare `IFC4X3`, `DXF`, `gbXML`, `Tavola PDF` o pacchetto `.ZIP` con manifest `SHA-256`; usa **`🕒 Recenti`** e **`💾`** per gestire i progetti locali e salvarli in `OpenRilievo/01_...`.

---

## Sicurezza, Privacy e Conformità CAD

* **Architettura Privacy-by-Design (Zero Cloud):** l'intestazione `Content-Security-Policy` impone **`connect-src 'none'`**, `object-src 'none'` e `base-uri 'none'`. Il browser blocca a livello nativo qualsiasi trasmissione di rete verso server esterni: planimetrie, PDF catastali e foto restano esclusivamente sul dispositivo dell'utente.
* **Sanitizzazione attiva & Integrità:** validazione e sanitizzazione automatica di progetti JSON/IndexedDB/localStorage (anti-XSS, anti-Prototype Pollution, anti-CSV Injection, verifica magic-bytes media, rimozione metadati EXIF) e verifica crittografica **`SHA-256`**.
* **Conformità artt. 68–69 D.Lgs. 82/2005 (CAD) e Linee Guida AgID:** codice aperto senza *vendor lock-in*, formati standard interoperabili e libero riuso per le Pubbliche Amministrazioni.

**Integrità build corrente (`index.html` — `v1.29_26`):**
* **SHA-256:** `ae9cdc68a08f24baad9fe4c84ba4b77ef8a8f50549b4050648a3c68d89299f84`

---

## Segnalazioni, Feedback e Evoluzione

Usa il pulsante **`💬 Feedback`** direttamente dentro l'app (con acquisizione schermata e controllo sicurezza locale) oppure apri una [nuova Issue con etichetta `feedback-utente`](https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM/issues/new?labels=feedback-utente). Le proposte valide vengono raccolte dal workflow automatico [`.github/workflows/feedback_pipeline_12h.yml`](.github/workflows/feedback_pipeline_12h.yml) ogni 12 ore, sottoposte a controlli di sicurezza/QA e trasformate in Pull Request sottoposte alla **validazione finale dell'autore** prima della pubblicazione.

---

## Licenza e Autore

* **Codice sorgente:** rilasciato da **P. Marchione** sotto **European Union Public Licence v. 1.2 (`EUPL-1.2`)** — licenza open-source approvata da Commissione Europea, OSI e raccomandata dalle Linee Guida AgID (copyleft forte, inclusa distribuzione SaaS).
* **Documentazione e guide:** rilasciate sotto **Creative Commons Attribuzione - Condividi allo stesso modo 4.0 Internazionale (`CC BY-SA 4.0`)**.
* **Disclaimer:** strumento di supporto al rilievo e alla modellazione; la verifica metrica, strutturale e normativa resta a carico del professionista abilitato.
