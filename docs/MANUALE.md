# OpenRilievo BIM — Manuale Utente

- **Versione corrente:** v1.0.18
- **Autore:** P. Marchione
- **Licenza:** EUPL-1.2 (Software) / CC BY-SA 4.0 (Documentazione)

## 1. Avvio e barra degli strumenti

Scegli Basic o Expert, apri un rilievo dall’archivio oppure seleziona direttamente Appartamento, Villetta o Palazzina. Le tre anteprime sono visibili all’avvio. Usa **Chiudi demo** per nasconderle e **Apri demo** per rivederle. La prima guida presenta dieci comandi. Puoi interromperla e rivederla da **Altri → Guida alla barra**.

La barra in basso raggruppa selezione, vani, muri, aperture, **Arredi** e **Impianti**. Il tocco breve usa il comando visibile. Tieni premuto per 350 ms o fai clic destro. Rilascia sul comando oppure selezionalo con un secondo tocco. La nuova icona rimane nel gruppo. Da tastiera usa le frecce, Invio ed Esc. La freccia laterale riduce la barra. **Strumenti** la riapre.

In **3D**, scegli **Luce studio** per osservare ombre e materiali. Le quote sono sul filo interno, 20 cm sotto la sommità. Vedi anche [estensioni e quote](v1.0.16.md) e [controlli della 1.0.18](v1.0.18.md).

## 2. Rilievo da zero, Vano Rapido e Fuori Squadro
- **Nuovo:** azzera il foglio e parte dall'origine `(0,0,0)`.
- **Vano Rapido:** genera una stanza inserendo larghezza, profondità e altezza.
- **Fuori Sq.:** ricostruisce pareti oblique mediante lati e diagonale.

## 3. Ricalco da PDF Catastale e DXF
Tocca **PDF/Sfondo** (o **+DXF**), calibra con **Calibra 2Pt** e segui i passaggi: **Genera Muri** → **Genera Aperture** → **Rileva Vani**.

## 4. Esportazione OpenBIM e CAD
Dal menu **Esporta** puoi scaricare **IFC4X3**, **IFC4 Termico**, **gbXML**, **DXF**, **Tavola PDF**, **CSV** e **OBJ** in modalità 100% offline.

## Nuova pratica e pareti condivise
Seleziona Basic oppure Expert. Parla o digita il Comune. Puoi saltare o riaprire Pratica dalla barra dei comandi. Per la prova disegna una stanza 4×3, poi digita «aggiungi vano su parete 1.2». Controlla il tratto e imposta la profondità netta. Conferma o annulla. Per un PDF catastale attiva la scelta pagina, seleziona la tavola e calibra su due punti. Verifica una seconda distanza. I codici «Catalogo 1» e seguenti richiamano le varianti elencate nella libreria. Per la basculante seleziona una parete larga almeno 2,50 m e alta almeno 2,25 m.

## Dati climatici e pareti

Su 7.894 righe del catalogo locale, 8 non riportano i gradi giorno e 77 non riportano la temperatura esterna di progetto. I gruppi possono sovrapporsi. Un campo assente resta da verificare. Controllare anche ogni stima su base provinciale. Per integrare il dato indicare il riferimento, la data e il motivo della scelta e verificare il valore alla riapertura. [Fonti dei due esempi di parete](FONTI_TERMICHE.md).
