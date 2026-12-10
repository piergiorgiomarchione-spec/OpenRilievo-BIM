# Specifica Tecnica Modulo Termotecnico Expert (Block C) — Bozza da verificare

- **Stato attivazione UI:** **DISATTIVATO (`ControlManage.EXPERT_THERMAL_UI_ENABLED = false`)** — attivazione in interfaccia subordinata a verifica indipendente di un termotecnico abilitato.
- **Scopo:** definire struttura dati, formule deterministiche, limiti di validità e casi di collaudo per radiatori (EN 442), fancoil/split/multisplit, generatori e simulazione abbassamento mandata. **Nessuna dichiarazione di conformità automatica.**

## 1. Radiatori (rif. EN 442 — verificare edizione applicabile)
- Campi: locale, tipologia, materiale, colonne/pannelli, altezza corpo distinta dalla quota su pavimento, profondità, interasse, elementi, marca, modello, collegamento, copritermo, `qRefW`, `ratingScope` (`per_element` | `whole_body`), `dTRef`, esponente `n`, fonte scheda.
- Formula: `Q = Q_rif_tot * (ΔT / ΔT_rif)^n`, con convenzione `ΔT = (Tm + Tr)/2 - Ta` (documentata).
- Moltiplica per `elements` solo se `ratingScope === "per_element"`. Senza scheda restituisce intervallo tipologico motivato o `ND`. Rifiuta estrapolazioni fuori `10..70 K`.

## 2. Fancoil, Split e Multisplit
- Distingue caldo/freddo, portata, velocità, umidità, sensibile vs totale. Limita sempre la resa combinata delle unità interne alla capacità massima dell'unità esterna (`Math.min(sumIndoorW, outdoorMaxW)`). Non confronta una resa totale con un carico solo sensibile.

## 3. Caldaie e Generatori (rif. UNI EN 12831-1 — verificare edizione applicabile)
- Potenza utile min/max, modulazione, circuiti/zone, ACS separata e contemporaneità. Confronta terminali con carichi di vano e generatore con carico simultaneo servito senza doppio conteggio. Rischio cicli brevi valutato solo con dati documentati.

## 4. Simulazione «Quali stanze avrebbero resa insufficiente abbassando la mandata?»
- Sola lettura (`ControlManage.simulateLowerSupplyTemp`): restituisce margine/deficit in W e %, senza modificare impianti né promettere risparmio energetico.
