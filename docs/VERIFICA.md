# Verifica 1.0.18

IFC4 Termico include i livelli del progetto, con le rispettive quote e identità. [Controlli e limiti](v1.0.18.md). I risultati seguenti descrivono le versioni storiche.

# OpenRilievo BIM v1.0.13 · 15 dicembre 2026

## Report buildingSMART del 15 dicembre 2026

| Campione | Errori | Avvisi | Regole normative superate | Prassi superate | Report | Modello |
|---|---:|---:|---:|---:|---|---|
| IFC4X3 · Reference View | 0 | 0 | 25 | 8 | [PDF r273856499](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3.ifc) |
| IFC4 Termico | 0 | 0 | 21 | 6 | [PDF r819980280](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico.ifc) |
| IFC4X3 Esteso | 0 | 1 | 25 | 7 | [PDF r366104061](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso.ifc) |

IFC430 è superata nel Reference View. L’unico avviso dell’Esteso riguarda l’assenza di una definizione di vista del modello (MVD) nell’intestazione. IFC430 non si applica all’Esteso. La verifica riguarda i file indicati e non certifica il software.

## Segnalazione originaria
I due PDF buildingSMART riguardano la demo v1.0.12. Il report r550599185 (IFC4 Termico) indica zero errori e zero avvisi. Il report r4475404 (IFC4X3) indica zero errori, 25 regole normative superate e una regola di prassi IFC430 con quattro esiti. Si vedano le pagine 4–10. La v1.0.12 dichiarava ReferenceView pur utilizzando entità escluse da quel profilo.

## Correzione
- Esporta → IFC4X3_ADD2 · Reference View. La geometria usa prismi chiusi IfcPolygonalFaceSet con orientamento coerente delle facce. Le sezioni circolari vengono approssimate con 64 lati. Il file usa IfcMaterialLayerSet senza IfcMaterialLayerSetUsage e omette IfcRelSpaceBoundary. Anche il file IFC4X3 nel pacchetto completo usa questo profilo.
- Esporta → IFC4X3 · Esteso. Il file mantiene solidi estrusi e relazioni di confine. Non dichiara una MVD standard. Il controllo IFC430 non si applica. Il report r366104061 segnala l’assenza di una MVD. Scegliere questa opzione per conservare i dati estesi.
- Esporta → IFC4 Termico. Rimane il flusso per l’involucro del piano attivo. Confermare il Nord.
- Corretti il ritorno dopo Annulla nella copia ZIP e JSON e la giunzione del tramezzo al perimetro nel corridoio. Accesso a Esporta anche dalla finestra di salvataggio, con versione in testata e nel nome della copia. Aggiornate le azioni nei workflow di compilazione e manuale. Esecuzione remota da verificare.

## Risultati locali sulla nuova demo
I tre download sono stati generati dal browser. IfcOpenShell con regole EXPRESS non ha rilevato errori nei tre file (2384, 2137 e 725 entità rispettivamente). Entrambi gli IFC4X3 hanno 105 prodotti con geometria leggibile, stessi GlobalId e stessi limiti spaziali sui tre assi per ogni prodotto. Questa prova non dimostra l’identità di ogni superficie. Il Termico ha 49 prodotti con geometria. Nel file esteso risultano 105 IfcExtrudedAreaSolid, 82 IfcRectangleProfileDef, 67 IfcRelSpaceBoundary e 7 IfcMaterialLayerSetUsage. Nel file Reference View nessuna corrispondenza fra le classi presenti e le 309 voci lette nella regola IFC430 v3.
https://buildingsmart.github.io/ifc-gherkin-rules/branches/main/features/IFC430_Entities-in-scope-for-IFC-4X3-ReferenceView-MVD.html

Superati i 20 gruppi Node e le prove Chromium ifc13, desktop12, portable, release11 e geometry-rc7. Nel test ifc13 l’annullamento del selettore di file viene simulato. Il tramezzo 8.3 della demo termina con entrambi i vertici a x=0. Restano da verificare altri nodi, browser fisici, importazione nei CAD di destinazione.

## Installazione
Verificare i collegamenti ai PDF dopo la pubblicazione. Per GitHub Desktop sovrascrivere nella cartella v1.0.12 aggiornata, conservare i media e rimuovere soltanto OpenRilievo_BIM_v1.0.12.html dalla radice. Il manifest comprende anche le risorse multimediali già nel repository.

## Controllo dei download
Su server HTTP locale in Chromium, i sei download dalla home e i tre PDF da Esporta coincidono byte per byte con le copie locali. Verificate le sezioni dei report nelle pagine IT e EN a 390 e 1440 pixel. Per consultare i report senza rete estrarre lo ZIP conservando docs/ifc/v1.0.13 accanto all’app. L’HTML singolo non incorpora i PDF.
