# Aggiornare OpenRilievo BIM alla 1.0.17

1. Prima di aprire un progetto reale in una copia diversa, esporta lo ZIP del rilievo con i suoi allegati. Conservalo fuori dalla cartella del repository.
2. Per l’aggiornamento della 1.0.16 parti dal commit 20f5618. In GitHub Desktop verifica che main sia aggiornato e che non ci siano modifiche locali in attesa.
3. Estrai lo ZIP GitHub in una cartella temporanea. Copia il contenuto nella radice del progetto, dove si trovano app.html e index.html. Unisci le cartelle e sostituisci i file omonimi. Mantieni i file esistenti, i media e la cartella .git.
4. Controlla l’elenco delle modifiche prima di pubblicare. Nessuna eliminazione prevista. Dopo il push verifica l’esito di entrambe le procedure GitHub Actions e il numero di versione all’avvio.
5. Il browser può tenere separati gli archivi locali di percorsi o siti differenti. Per trasferire il lavoro importa la copia con allegati e controlla i dati prima di continuare.

## Tornare alla versione precedente

Esporta prima le nuove lavorazioni. Apri la precedente copia autonoma in una posizione separata e verifica una copia dei rilievi salvati prima del passaggio di versione. La compatibilità all’indietro delle nuove lavorazioni va controllata caso per caso. Per annullare una pubblicazione usa un commit di annullamento senza riscrivere la cronologia.
