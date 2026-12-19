# OpenRilievo BIM · v1.0.16-RC2.1

**19 dicembre 2026 · versione candidata per prove locali.** Base GitHub `piergiorgiomarchione-spec/OpenRilievo-BIM`, ramo main, v1.0.15 R1. Il file di avvio è [app.html](../app.html). Prima di aprire un lavoro reale, esportarne una copia con gli allegati.

## Novità della RC2.1

- **Demo.** Riaprire la demo dal menu Avvio. Le copie di lavoro già salvate mantengono le pareti originali. Nel corridoio dell’appartamento la 1.3 è suddivisa, nel verso del filo di riferimento, in 1.3a, 1.3b e 1.3c da 1,00, 4,20 e 4,40 m. La 8.3 è divisa in due. Su entrambi i livelli della villetta la 1.7 è suddivisa in 1.7a e 1.7b da 3,90 e 2,60 m. La suddivisione interessa anche gli altri nodi delle tre demo. Nella palazzina sei comandi luce si trovavano all’incontro dei tramezzi. Ora sono sul tratto libero a lato della porta del bagno. Il confronto delle 376 posizioni di aperture e oggetti su muro delle tre demo ha rilevato questi soli sei spostamenti.
- **Piani.** In BASIC il selettore in alto è visibile quando ci sono più livelli. Aggiunta e cancellazione restano in Expert. In 3D il comando Tutti i piani mantiene lo stato durante il passaggio da un livello all’altro. Il piano attivo resta quello modificabile. Gli altri appaiono in trasparenza.
- **Leggibilità.** In 3D codice e lunghezza formano un unico pulsante. Le etichette vengono disposte lungo la parete evitando gli altri riquadri. Se manca spazio, ingrandire o selezionare la parete. In pianta lo spazio riservato ai codici si adatta alla loro lunghezza. La portata degli ascensori è stata rimossa dal pannello, dai nuovi preset, dagli abachi e dall’IFC. I vecchi dati numerici di portata restano leggibili in archivio.
- **DXF.** Aprire Expert → Esporta → DXF 2D. Il pulsante Piano attivo include il codice del piano nel nome del file. Con due o più piani si può scegliere ZIP · Tutti i piani. Il comando raccoglie un DXF per livello senza cambiare selezione, piano o inquadratura. L’opzione Tutti i piani del 3D riguarda solo la vista. Anche il pacchetto BIM preesistente continua a includere il solo DXF del piano attivo.
- **Formato CAD.** DXF AC1015 bidimensionale in metri, geometria in scala reale 1:1, layer, blocchi e riferimenti BLOCK/INSERT. La scala di tavola regola la grafica delle annotazioni e dei tratteggi. Le quote sono linee e testi, privi di associatività. Per includere gli abachi accendere Abachi 2D. I sei file esportati con i due ZIP multipiano sono stati confrontati con le esportazioni individuali degli stessi piani e coincidono byte per byte.
- **Installazione.** Dalla schermata iniziale scegliere Installa. Se il browser offre la richiesta nativa, compare la conferma di installazione. Altrimenti si apre la scheda con il link al sito e le istruzioni per iPhone e iPad, Android e notebook. Il file HTML locale rimanda a quanto effettivamente pubblicato sul sito. Lo ZIP con gli allegati permette di trasferire i lavori. Il logo esegue quattro rotazioni dopo il passaggio dalla pianta al solido. La preferenza di sistema per movimento ridotto evita l’animazione automatica.
- **Controlli di installazione.** In Chromium su server di prova locale, manifesto e controllo di installabilità senza errori, riapertura dell’app offline e caricamento della villetta dalla cache. Conferma nativa simulata e istruzioni verificate con profili browser simulati. Installazione su dispositivi fisici e verifica sul sito pubblico da eseguire dopo il rilascio.

## Prova in cinque minuti

1. Aprire una nuova scheda Expert e selezionare **Dati progetto**. Compilare la scheda B. In alternativa, in pianta digitare «Comune di Sulmona» e «Proprietà Rossi Mario». La voce dipende dai servizi disponibili sul dispositivo ed è disabilitata in modalità PA.
2. Dalla schermata iniziale scegliere **Apri demo → Palazzina**. Al piano terra controllare l’androne, l’ascensore, le quattro basculanti e le porte verso le cantine. Il disegno tratteggiato con la X indica l’ingombro interno dell’anta aperta. Per ingrandire fare doppio clic sullo sfondo libero. Il doppio clic su un oggetto apre le proprietà.
3. Entrare in **3D**, scegliere P1 e attivare **Vani** o **Quote** a richiesta. Ogni piano residenziale ha due alloggi speculari di 76,16 m² netti ciascuno, balconi esclusi. A destra sono presenti gli arredi mobili. A sinistra restano le dotazioni fisse e i sanitari. La scala condominiale è a due rampe. Un unico ascensore serve i quattro livelli.
4. Nella villetta controllare le due rimesse laterali al PT e le due camere con letto doppio e armadio al piano superiore. Aprire gli abachi, passare da No a Sì su un vano senza terminale e toccare una parete libera del vano. Il conteggio cambia dopo l’inserimento. Usare **Controllo qualità** per le altre tipologie di riscaldamento. La presenza dei terminali è un criterio di rilievo, da confermare sul posto.
5. In **Expert** fare doppio clic su una parete esterna e aprire **Stratigrafia · U e Glaser**. Toccare uno strato, modificarne spessore, λ, μ o densità, oppure aggiungerne uno. **Esplodi strati** separa i materiali. **Temperatura** e **Glaser** li riaccostano per sovrapporre i profili. **Bilancio** mostra deposito, evaporazione e residuo in g/m². I valori iniziali sono un esempio. Solo **Applica alla parete** con conferma associa lo studio al rilievo, lasciando invariato lo spessore geometrico. Il file di studio JSON e il bilancio CSV servono a documentare le ipotesi.

## Risultati sui campioni

| Campione | Piani | Vani interni | Spazi gbXML | Superfici gbXML | Aperture gbXML | Geometrie IFC elaborate |
|---|---:|---:|---:|---:|---:|---:|
| Appartamento | 1 | 7 | 7 | 39 | 13 | 109 |
| Villetta | 2 | 16 | 18 | 107 | 32 | 282 |
| Palazzina | 4 | 53 | 60 | 328 | 94 | 875 |

Le medie e le aree si calcolano prima dell'arrotondamento per la visualizzazione. La superficie interna della palazzina comprende le parti comuni e i locali di servizio. Gli spazi energetici aggiuntivi rappresentano i vuoti scala e ascensore. Hanno volume analitico e area utile nulla. La superficie utile degli alloggi esclude questi volumi. I balconi non sono zone termiche.

- **Scale delle demo.** Per il dislivello di 3,05 m si usano 18 alzate da 16,94 cm, con 8 pedate per rampa e pianerottolo. Pedata 29 cm nella villetta e 30 cm nella palazzina. Ai livelli successivi della palazzina le 18 alzate su 2,95 m sono da 16,39 cm. Controlli geometrici del prototipo con 2a + p fra 62 e 64 cm, a ≤ 17 cm e p fra 26 e 32 cm.
- **Controlli geometrici.** Su villetta e palazzina sono stati controllati i poligoni, gli ingombri rettangolari principali degli arredi, gli incontri a T, le aperture e gli archi delle porte a battente. I controlli 2D sugli ingombri sono prove locali sui campioni. I progetti dimostrano il rilievo. Accessi dai garage, accessibilità, sicurezza antincendio, impianti e dimensionamenti richiedono un progetto e una verifica dedicati. Gli impianti sono censiti come oggetti e dotazioni, senza reti dimensionate.
- **Superfici e calore.** Per la villetta si ottengono 251,61 m² interni e 590,62 m³ riscaldati. Per la palazzina si ottengono 699,08 m² interni e 1.209,49 m³ riscaldati. I totali del fabbricato rimangono distinti dai dettagli del piano attivo. Il fascicolo SUE / PA rende stampabili i dati raccolti per un’istruttoria. Non presenta una pratica e non assevera la conformità.
- **Prove software.** Venti gruppi della suite Node e controlli aggiuntivi RC2.1. Quindici script browser eseguiti localmente su Chromium, compresi salvataggio, ripristino, abachi, zoom, selezione del piano in 3D e modifica degli strati. Scheda B controllata a 320 × 568, 360 × 640 e 375 × 720 pixel CSS, tastiera chiusa e dimensione testo standard. Le prove con eventi simulati non coprono il touchpad fisico del notebook, la dettatura con microfono o Safari su iPhone. Con tastiera aperta, testo ingrandito o barra del browser è ammesso lo scorrimento.
- **IFC4X3 e DXF.** Controlli locali IfcOpenShell 0.9 con regole EXPRESS e geometrie dei tre IFC di base. Nessun errore nelle 1.266 rappresentazioni elaborate. I sette DXF, uno per ciascun livello delle tre demo, sono stati letti con ezdxf 1.4.5 senza errori o riparazioni. I precedenti rapporti buildingSMART rimangono riferiti ai propri campioni storici.

## Interoperabilità energetica

I file con suffisso RC2 nella [cartella degli esempi](../examples/README.md) sono stati prodotti impostando Sulmona come località di prova. I nomi storici dei file e i relativi rapporti restano separati. Per esportare un rilievo inserire il Comune, verificare il nord e usare **Esporta**.

| Profilo | Verifica locale | Risultato |
|---|---|---|
| gbXML 6.01 | Schema XSD 6.01 con lxml e controlli di riferimenti e aree | 3 campioni superati |
| gbXML 7.03 | Importazione con OpenStudio 3.11.0, GbXMLReverseTranslator | 3 modelli importati, 0 errori e 0 avvisi del traduttore |

Con OpenStudio scegliere **7.03**. Il traduttore segnala la diversa versione quando riceve 6.01 e salta il proprio controllo di schema. Le superfici condivise generano due facce nel modello importato. I conteggi dopo l'importazione sono 50, 150 e 572 facce e 19, 44 e 142 sotto-superfici rispettivamente. Nessuna prova diretta in Edilclima, Termolog, Revit o altri software commerciali. Non è stata eseguita una simulazione energetica completa.

L'esportatore usa vani chiusi, raccordi analitici sui tramezzi e livelli quotati. Il calcolo delle intersezioni fra piani richiede contorni ortogonali e ha un limite di complessità. Un errore di costruzione del gbXML genera una spiegazione nel pacchetto di progetto e lascia disponibili gli altri formati. I valori U e Uw convenzionali e le zone devono essere controllati nel programma di destinazione. Gli strati applicati sono esportati con spessore e conducibilità. Il bilancio di condensa resta un elaborato separato.

## Ipotesi termiche

La parete campione è la ME_01b sud della scuola A. Albonico, [Comune di Rossana, tavola B3, allegato 1, maggio 2017](https://comune.rossana.cn.it/cgi-bin/agc/122212959_Tav%20B3%20-%20Relazione%20specialistica%20L10%20e%20simulazione%20APE.pdf). I valori di temperatura e pressione dell'elaborato sono consultabili separatamente in **Fonti, ipotesi e profilo originale**. Il modello somma cinque strati per 29 cm e calcola U = 1 / (0,13 + Σ sᵢ/λᵢ + 0,04), con s in metri. Si ottiene U = 0,189 W/(m²K), massa superficiale 297,2 kg/m².

Per il bilancio mensile si usano le temperature della tabella superficiale, UR interna 65% e UR esterna mensile. Il Comune scelto per l'immobile non cambia automaticamente il clima dello studio. Inserire le medie appropriate. La pressione di vapore libera varia linearmente rispetto a sᵈ. Alle interfacce bagnate si impone la saturazione, si calcola la differenza dei flussi e si conserva la massa residua. Quando si asciuga un'interfaccia si ricalcolano i flussi per il tempo restante.

Con le ipotesi indicate, il PIR del progetto con μ = 1 restituisce circa 406,94 g/m² di deposito e altrettanta rievaporazione nel ciclo. La variante con μ = 63 dalla [scheda STIFERITE Class SK](https://www.stiferite.com/pdf/Schede_Tecniche/Scheda_tecnica_STIFERITE_CLASS_SK.pdf) restituisce zero deposito in queste condizioni. Si tratta di ricalcoli di prova. Il valore della scheda 2025 non identifica il materiale installato nel 2017. Le verifiche ai soli confini degli strati trascurano il trasporto liquido, il comportamento dinamico e altre cause di umidità. Nessuna dichiarazione di conformità UNI, APE o relazione ex legge 10.

## Riproduzione

Dalla radice del progetto, con le dipendenze disponibili, eseguire i comandi seguenti.

```sh
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
node tests/rc2.mjs
python3 scripts/verify-openstudio.py
python3 scripts/validate-ifcopenshell-ezdxf.py --strict examples/*_RC2_IFC4X3.ifc
python3 scripts/validate-publiccode.py publiccode.yml
python3 scripts/integrity.py --check
```

Per 6.01 scaricare lo [schema ufficiale](https://www.gbxml.org/schema/6-01/GreenBuildingXML_Ver6.01.xsd) ed eseguire per ciascun campione il comando `python3 scripts/validate-gbxml-xsd.py --require-xsd examples/Palazzina_RC2_gbXML_601.xml GreenBuildingXML_Ver6.01.xsd`. Il controllo locale di publiccode.yml ha restituito zero errori. Il parser ufficiale remoto e la CI di GitHub restano da eseguire sul commit effettivo.
