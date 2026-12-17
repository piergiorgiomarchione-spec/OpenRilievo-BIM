# Specifica Tecnica Modulo Termotecnico Expert (Block C) — Specifica sperimentale v1.0.15

- **Stato attivazione UI:** **DISATTIVATO (`ControlManage.EXPERT_THERMAL_UI_ENABLED = false`)** — attivazione in interfaccia subordinata a verifica indipendente di un termotecnico abilitato.
- **Scopo:** definire struttura dati, formule deterministiche, limiti di validità e casi di collaudo per radiatori (EN 442), fancoil/split/multisplit, generatori e simulazione abbassamento mandata. **Nessuna dichiarazione di conformità automatica.**

## 1. Radiatori (rif. UNI EN 442-1:2015 e UNI EN 442-2:2015)
- Campi: locale, tipologia, materiale, colonne/pannelli, altezza corpo distinta dalla quota su pavimento, profondità, interasse, elementi, marca, modello, collegamento, copritermo, `qRefW`, `ratingScope` (`per_element` | `whole_body`), `dTRef`, esponente `n`, fonte scheda.
- Formula: `Q = Q_rif_tot * (ΔT / ΔT_rif)^n`, con convenzione `ΔT = (Tm + Tr)/2 - Ta` (documentata).
- Moltiplica per `elements` solo se `ratingScope === "per_element"`. Senza scheda restituisce intervallo tipologico motivato o `ND`. Rifiuta estrapolazioni fuori `10..70 K`.

## 2. Fancoil, Split e Multisplit
- Distingue caldo/freddo, portata, velocità, umidità, sensibile vs totale. Limita sempre la resa combinata delle unità interne alla capacità massima dell'unità esterna (`Math.min(sumIndoorW, outdoorMaxW)`). Non confronta una resa totale con un carico solo sensibile.

## 3. Caldaie e Generatori (rif. UNI EN 12831-1:2018, carico termico di progetto)
- Potenza utile min/max, modulazione, circuiti/zone, ACS separata e contemporaneità. Confronta terminali con carichi di vano e generatore con carico simultaneo servito senza doppio conteggio. Rischio cicli brevi valutato solo con dati documentati.

## 4. Simulazione «Quali stanze avrebbero resa insufficiente abbassando la mandata?»
- Sola lettura (`ControlManage.simulateLowerSupplyTemp`): restituisce margine/deficit in W e %, senza modificare impianti né promettere risparmio energetico.

## 5. Limiti della simulazione

Il codice usa la media aritmetica. L’intervallo 10–70 K è un filtro interno e da solo non garantisce l’attendibilità del calcolo. Servono condizioni compatibili con le curve del produttore e portate documentate. In riscaldamento controllare Tm > Tr > Ta. A salti elevati rispetto alla sovratemperatura, confrontare con la differenza logaritmica (Tm−Tr)/ln[(Tm−Ta)/(Tr−Ta)]. Impiegare la stessa convenzione anche per il riferimento e verificare l’esponente con il produttore.

A 45/35/20 °C le due differenze valgono 20,00 e 19,58 K. A 45/25/20 °C valgono 15,00 e 12,43 K. Lo scarto aumenta pur mantenendo la stessa mandata. Non ricavare una soglia normativa da questi esempi. In assenza di una curva valida per il regime richiesto sospendere il giudizio sul dimensionamento.

Il codice sperimentale non blocca tutte le combinazioni fisicamente incoerenti. Usa valori predefiniti per l’esponente e la correzione per copritermo. Senza capacità esterna positiva restituisce la somma delle unità interne, che non è una capacità garantita. Prima dell’attivazione occorrono controlli su questi ingressi e verifica indipendente. Le funzioni per i generatori sono requisiti di progetto.

## 6. Casi riproducibili

Eseguire `node tests/revisione15.mjs` dalla radice con Playwright e Chromium. Per i radiatori si assumono ΔT di riferimento 50 K, n = 1,30 e nessun copritermo.

| Caso | Ingresso | Risultato atteso e riscontrato |
|---|---|---|
| Elementi | 10 × 100 W, 75/65/20 °C | 1.000 W |
| Corpo intero | 1.000 W, 10 elementi, 75/65/20 °C | 1.000 W, senza nuova moltiplicazione |
| Multisplit | 3.500 + 2.500 W, esterna 5.000 W | 5.000 W totali |
| Mandata ridotta | Primo caso a 45/35/20 °C, carico 500 W | 1.000 × (20/50)^1,30 = 303,9 W. Margine −196,1 W (−39,2%) |
| Fuori intervallo | 30/25/20 °C, ΔT 7,5 K | ND |

Schede UNI consultate il 17 dicembre 2026 per identificare le edizioni, senza attestazione di conformità del calcolo.

- [UNI EN 442-1:2015](https://store.uni.com/uni-en-442-1-2015)
- [UNI EN 442-2:2015](https://store.uni.com/uni-en-442-2-2015)
- [UNI EN 12831-1:2018](https://store.uni.com/uni-en-12831-1-2018)
