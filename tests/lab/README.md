# Ripetere il Test Lab

Lavora in una copia temporanea di questa cartella, con Playwright per Node e Chromium installati. Per usare un Chromium di sistema imposta CHROME al percorso del binario. Servono Bash, Python, Pillow e NumPy. In questa esecuzione Pillow 13.0.0 e NumPy 2.3.5. I JPEG possono variare con le librerie. Confronta gli hash nel CSV prima di dichiarare equivalenti due esecuzioni.

Imposta APP al percorso assoluto di app.html e EXAMPLES alla cartella examples del pacchetto.

```bash
python generate.py
python extra.py
bash batch.sh "$APP" inputs finalall
bash batch.sh "$APP" extra finalex
mkdir -p demos
cp "$EXAMPLES"/Demo*Fronte.jpg demos/
cp demos.json demos/cases.json
node assisted.mjs "$APP" demos assist
node corners.mjs "$APP" demos variations
cp terrace.json demos/cases.json
node run.mjs "$APP" demos terrace
```

Verifica la presenza di 1000 e 400 ID distinti negli output JSONL. Il CSV in docs/test-lab/benchmark-rc3.csv registra anche la precedente RC1. La chiave è il gruppo di immagini e l'ID. Per ogni categoria e scena conta il minimo tra numero atteso e proposto, le eccedenze a parte. Escludi sofa dal prospetto. Per le ante controlla anche il suffisso della proposta. Le 250 immagini panoramiche valutano solo il prospetto estratto. La serie extra comprende 240 prove mirate e 160 difficili dal numero 240. Il test assistito usa il vano 4 × 4 con altezza impostata a 2,70 m. Gli spigoli sono definiti in coordinate normalizzate. Il test di sensibilità sposta entrambi i bordi orizzontalmente di 0, +1%, −1%, +2,5%, −2,5% della larghezza per lato. Non si conosce la larghezza vera della porta demo.

La generazione è procedurale. Queste famiglie sono state usate anche per tarare il software. Non sono una validazione indipendente.

Nella rigenerazione RC3 con misure standard, le quote delle aperture in geometry_text sono proposte nominali. Il test assisted.mjs verifica 90 × 210 cm, la modifica a 75 cm e la conferma dopo il secondo rilevamento. Il test standard-openings.mjs nella cartella superiore controlla anche il salvataggio e la riapertura. I file spigoli-stime-rc3.jsonl e spigoli-rc3.jsonl conservano rispettivamente il confronto precedente e le proposte standard.
