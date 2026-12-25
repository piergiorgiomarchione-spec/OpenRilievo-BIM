# Verifica mirata del riconoscimento Foto Parete — DICEMBRE 2026

Tre fotografie reali (uso privato) più la schermata che documentava il difetto, non una quarta immagine indipendente. I test sono stati eseguiti dall'interfaccia utente: apertura Foto Parete, caricamento JPG, posizionamento degli spigoli, rettifica, «Rileva Censiti», tocco assistito e tocco diretto. Chromium su viewport da 390 e 1200 px. Non sono state inviate immagini a servizi esterni; non sono incluse nel pacchetto pubblico.

Il riferimento è l'identificazione visiva degli elementi appartenenti alla singola parete rettificata. Non si conoscono dimensioni in sito (la parete di prova A da 6,00 m presenta inoltre l'avviso sulle proporzioni); le quote sottostanti sono **esclusivamente stime della proiezione**, non misure reali o validate.

| Prova anonima | Elementi attesi sul prospetto selezionato | v1.0.25 (prima) | Rilevamento aggiornato |
|---|---|---|---|
| A, serramento vetrato a pavimento | Porta-finestra due ante, presa bassa | Porta-finestra 2,00×2,40 ma riquadro spostato e incompleto; presa | Porta-finestra due ante riquadro esteso alla cornice intera, 2,35×2,04, presa |
| B, varco interno e impianti | Porta interna aperta, radiatore, interruttore, presa | Solo porta 1,03×2,55, parziale | Porta 1,05×2,13, parziale; radiatore 0,78×0,88, parziale; interruttore e presa |
| C, prospetto bagno | Finestra con davanzale, radiatore sottostante | Nessuno dei due; erronea cucina | Finestra 0,79×1,11, una anta; radiatore 0,42×0,43; nessuna cucina |

Sui soli otto oggetti di queste tre pareti: prima 3/8 corretti per tipo, un falso positivo; dopo 8/8 corretti per tipo, nessun falso positivo. La classificazione del tipo di apertura (vasistas/battente) della finestra, il materiale del radiatore, il numero di moduli elettrici e l'effettiva precisione dimensionale restano da verificare. Gli elementi presenti sulle pareti adiacenti e gli arredi fuori piano (WC, bidet, vasca) non sono conteggiati come bersagli del singolo prospetto. La parziale sovrapposizione di arredi e radiatori limita le stime geometriche.

Confronto visivo del contorno della porta-finestra A nel prospetto normalizzato: riferimento approssimativo x 0,52–0,91, y 0,24–0,98; prima x 0,58–0,91, y 0,11–1,00; dopo x 0,52–0,91, y 0,24–1,00. IoU stimata indicativamente 0,72 → oltre 0,90; non è una misura calibrata. Prima, inoltre, un semplice tocco sul vetro produceva automaticamente una porta interna standard 0,80×2,10. Dopo, tanto il semplice tocco quanto «Tocca e cerca» in modalità Automatico propongono la porta-finestra intera con due ante. La selezione manuale esplicita di «Porta Interna» conserva la possibilità di inserire il proprio riquadro.

Correzioni generali: contorno da architrave, fianchi, luce del vetro e davanzale; discriminazione di montante centrale e ante; profilo delle lamelle del radiatore su più fasce; contrasto su quattro lati delle placche elettriche; conservazione delle stime senza arrotondamento arbitrario della cornice e marcatura da verificare. Nessuna modifica automatica del progetto prima di «Inserisci su Parete».

Regressione riproducibile, senza fotografie personali: `CHROME=/percorso/chromium node tests/photo26.mjs` (oppure senza variabile CHROME con Chromium Playwright). Sei scene sintetiche e due viewport: parete vuota, porta-finestra, finestra e radiatore, nicchia/oggetto scuro, anta piena con maniglia, placche. Verifica anche tocco assistito e scelta manuale. Un'anta piena sintetica non riconosciuta come porta non è stata conteggiata come riconoscimento corretto; il test impedisce invece la falsa classe vetrata o elettrica. Nessuna generalizzazione statistica a tutte le foto è implicata dal test mirato; elaborazione solo locale.

## Confronto sintetico aggiuntivo
Sul sottoinsieme di 60 pareti (170 oggetti, confronto per classe, non geometria) del generatore del laboratorio: 146 veri positivi, 24 omissioni e 11 falsi positivi prima; 152, 18 e 9 dopo. Precisione 93,0% → 94,4%, richiamo 85,9% → 89,4%. Radiatori 25/29 → 29/29, prese 28/30 → 30/30, false proposte cucina 2 → 0. I falsi positivi residui (7 radiatori e 2 porte) richiedono ulteriori verifiche; non è una misura di precisione reale su tutti gli immobili.
