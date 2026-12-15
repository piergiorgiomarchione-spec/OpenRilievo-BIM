# OpenRilievo BIM v1.0.12 · Prova locale del 15 dicembre 2026

## Da provare sul notebook

1. Aprire il file HTML con un progetto nuovo in Expert. Dati pratica riapre il modulo. Guida comandi ripropone gli esempi. La guida si apre alla prima conferma dei dati nel browser.
2. Scegliere Muro concatenato. Cliccare il punto iniziale, puntare la direzione e digitare direttamente 3,50 senza muovere il mouse verso la barra. Invio inserisce il tratto e continua. Puntare un’altra direzione, digitare 2,15 e premere Fine. Devono restare due tratti. Se non è stata digitata una nuova misura, Fine chiude senza fissare il tratto provvisorio.
3. Nella demo il corridoio è il vano 08. Il quadro all’ingresso consente di allegare una foto nelle proprietà. La foto è inclusa anche nel JSON. Controllare le sovrapposizioni di simboli e quote a diversi zoom. Controllo qualità in Expert permette di indicare se i vani privi di terminali sono riscaldati da un altro sistema.
4. Attivare Impianto FM in Expert e modificare una presa. Schuko occupa due posti. Controllare la composizione prima di confermare. Passare alla vista Materiali per i tramezzi. Dopo un cambio di spessore verificare sempre le misure nette.
5. Provare «Controsoffitto a lastre quota 2,40 vano 1», «Controsoffitto pieno quota 2,50 vano 1», «Togli controsoffitto vano 1». Attivare Controsoffitti in 3D. La quota è riferita al pavimento. Le lastre sono schematiche. Il volume del vano continua a usare l’altezza originaria.
6. Verificare piatto doccia, soglie, radiatori, caldaia, armadio e cucina in una copia di un caso reale. Il punto RAI usa gli esiti calcolati dall’app. In assenza di esito positivo o negativo il punto non compare.

## Risultati locali

- Node, 20 gruppi superati. Chromium con Playwright, suite geometry-rc7, resize-rc5, voice-rc6, reliability-rc7, standard-openings, portable, rai-rc4, release11 e desktop12 superate durante la lavorazione. Dopo la rifinitura di centratura e colore luci sono stati ripetuti i test Node, desktop12 e playwright-e2e --smoke. Quest’ultimo ha completato 20 salvataggi e una rilettura dopo ricarica. La prova estesa da 1000 cicli è stata interrotta per timeout, non convalidata.
- Desktop12 a 1440 × 800 verifica le lunghezze 3,50 e 2,15 m, l’uscita dalla catena, la riapertura JSON con foto di prova, placca 505, controsoffitto, stratigrafia, stato riscaldamento e acqua calda della doccia. La voce è provata tramite il testo riconosciuto, senza microfono fisico.
- IfcOpenShell con EXPRESS su una demo IFC4X3 con controsoffitto, 2142 entità, nessun errore. ezdxf su una demo AC1015, 841 entità nello spazio modello, nessun errore o riparazione. I dati dei sanitari sono proprietà OpenRilievo_MEP personalizzate. Non sono state create reti, porte IFC o un IfcCovering separato.
- I controlli per file riguardano integrità e struttura. Restano da verificare su hardware reale Edge, smartphone, GPS, dettatura, resa grafica dei particolari e interoperabilità nei CAD di destinazione.

## Installazione con GitHub Desktop

Provare prima l’HTML. Usare lo ZIP soltanto sopra la cartella aggiornata della v1.0.11 con i media già presenti. Conservare .git e tutte le risorse grafiche. Rimuovere dalla radice solo OpenRilievo_BIM_v1.0.11.html. Controllare le modifiche, inclusi i due nuovi sorgenti e la cartella .github. Prima del push verificare il manifest nella copia completa con python scripts/integrity.py --check dopo aver aggiunto i nuovi file all’indice Git. La consegna locale non cambia il sito.
