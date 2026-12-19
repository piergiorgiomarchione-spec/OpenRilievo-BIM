# Revisione 1.0.18

Usare src/manifest.json per identificare la versione e tutti i 35 moduli. Testare i casi limite con node tests/audit-118.mjs. Leggere i file esportati con programmi indipendenti prima di descrivere la portata del controllo. Non attribuire i rapporti di una versione ai file prodotti da un’altra.

# OpenRilievo BIM · Istruzioni per gli aggiornamenti
Parti da main verificando commit e manifest. Preserva rilievi salvati, dominio, media, licenza e modalità locale. Modifica i sorgenti e ricostruisci con node scripts/build-singlefile.mjs. Mantieni IT/EN, le viste Tecnica e Materiali, la procedura facoltativa dati pratica, la geometria netta dei vani adiacenti e l'avviso sulle finestre oltre muro. Il PDF catastale richiede scala verificata e griglia di 5 cm facoltativa, separata dai rilievi manuali. Verifica annullamento, export, riapertura e microfono. Esegui node tests/run-tests.mjs e le suite Chromium indicate in VERIFICA.md. Ripristina i media temporanei delle prove. Aggiorna il manifest con python scripts/integrity.py, controllalo con --check e usa python scripts/check-files.py ../verifica.csv. Distingui sempre evidenze sintetiche, reali e funzionalità sperimentali. Consegna HTML autonomo, ZIP senza media, verifica per file e istruzioni aggiornate. Pubblica solo con autorizzazione, evitando di sovrascrivere cambi concorrenti. Verifica il commit remoto e il sito.

## v1.0.12
Esegui anche node tests/desktop12.mjs. Mantieni i numeri del catalogo 1–87 e vasca 88, il salvataggio di boardPhoto, heatSurvey, frutti, buildUp, hcs, ceilingType, cold, hot e drain. Verifica che il click su Fine senza digitazione scarti la sola anteprima e dopo Invio non aggiunga muri. Controlla la leggibilità con misure reali al 100% e 125%, inclusi centratura, quote e abachi. Verifica a mano i casi nel rapporto prima di una pubblicazione.

## v1.0.13
Mantenere separati IFC4X3 ReferenceView, IFC4X3 Esteso e IFC4 Termico. Verificare sempre i file prodotti dai pulsanti con node tests/ifc13.mjs (IFC_DEMO_DIR indica la cartella di uscita esistente). Usare IfcOpenShell EXPRESS e confrontare GlobalId e geometrie fra viste. Per IFC430 verificare la lista ufficiale aggiornata. Non indicare validazione esterna senza il report corrispondente alla singola esportazione.

Conservare i tre PDF originali e i campioni IFC della demo v1.0.13 in docs/ifc/v1.0.13. Non attribuire i risultati a versioni successive. Verificare anche i download nelle pagine IT ed EN, in Esporta e nella guida. L’Esteso conserva un avviso di intestazione MVD.

## v1.0.15

Eseguire anche node tests/launcher-tour.mjs. Conservare le schede interamente premibili, il rispetto del movimento ridotto, le tre demo con riepiloghi per piano e la guida contestuale. Verificare che il tour non alteri il rilievo corrente. Prima di ogni rilascio confrontare i file del sito con main, aggiornare i riferimenti di versione, ricostruire gli HTML e rigenerare il manifesto. Conservare la versione originale dei report esterni.
