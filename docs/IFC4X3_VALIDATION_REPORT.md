# Appartamento 1.0.17 e verifica 1.0.18

[Rapporti e conteggi](../candidatura.html#rapporti). Standard e Termico senza avvisi, Esteso con un avviso MVD nell’intestazione. Il campo File Date dei primi due IFC4X3 indica il 5 dicembre 2025, data del modello dimostrativo. La generazione dei PDF è del 19 dicembre 2026. Non si presume identità tra binari esportati separatamente. Per la 1.0.18 si documentano i soli [controlli locali](v1.0.18.md).

# Verifiche IFC · OpenRilievo BIM v1.0.15

## Esportazioni locali del 17 dicembre 2026

Il test `tests/ifc13.mjs` ha esportato la demo dalla v1.0.15. IfcOpenShell 0.9.0.post1 ha eseguito la validazione con regole EXPRESS e generato la geometria dei prodotti dotati di rappresentazione. Nessuna segnalazione del validatore. Il conteggio esclude i prodotti privi di rappresentazione e non misura la fedeltà all’originale o la compatibilità con uno specifico programma.

| Modello | Geometrie generate / richieste |
|---|---:|
| [IFC4X3](ifc/v1.0.15/DEMO_Appartamento_Completo_v1.0.15_IFC4X3.ifc) | 105/105 |
| [IFC4X3_Esteso](ifc/v1.0.15/DEMO_Appartamento_Completo_v1.0.15_IFC4X3_Esteso.ifc) | 105/105 |
| [IFC4_Termico](ifc/v1.0.15/DEMO_Appartamento_Completo_v1.0.15_IFC4_Termico.ifc) | 49/49 |

Per un destinatario che richiede Reference View usare il primo file. Il modello Esteso non dichiara quella vista. Un importatore che filtra per MVD potrebbe rifiutarlo o tralasciare alcuni oggetti. Verificare l’importazione nel programma di destinazione.

## Campioni v1.0.13 · verifica esterna


Report del buildingSMART Validation Service del 15 dicembre 2026 sulla demo Appartamento completo.

| Campione | Errori | Avvisi | Regole normative superate | Prassi superate | Report | Modello |
|---|---:|---:|---:|---:|---|---|
| IFC4X3 · Reference View | 0 | 0 | 25 | 8 | [PDF r273856499](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3.ifc) |
| IFC4 Termico | 0 | 0 | 21 | 6 | [PDF r819980280](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4_Termico.ifc) |
| IFC4X3 Esteso | 0 | 1 | 25 | 7 | [PDF r366104061](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso-validation-report.pdf) | [IFC](ifc/v1.0.13/DEMO_Appartamento_Completo_v1.0.13_IFC4X3_Esteso.ifc) |

IFC430 è superata nel Reference View. L’unico avviso dell’Esteso riguarda l’assenza di una definizione di vista del modello (MVD) nell’intestazione. IFC430 non si applica all’Esteso. La verifica riguarda i file indicati e non certifica il software.

## Archivio storico · v1.0.8 RC2

- **Nota metodologica e dichiarazioni `ReferenceView`:** i file `IFC4X3_ADD2` dichiarano nell'header STEP `ViewDefinition [ReferenceView]` e i file `IFC4 Termico` dichiarano `ViewDefinition [ReferenceView_V1.2]`. Nel modello completo `IFC4X3_ADD2` vengono mantenute intenzionalmente entità solide e termiche (`IfcExtrudedAreaSolid`, `IfcRectangleProfileDef`, `IfcMaterialLayerSetUsage`, `IfcRelSpaceBoundary`) per l'interoperabilità con strumenti BIM/energetici: ciò può produrre un warning informativo MVD (`IFC430`) sul servizio di validazione buildingSMART. Le verifiche descritte in questa pagina sono controlli tecnici su singoli file campione sintetici e **non costituiscono certificazione software né attestazione formale di conformità MVD**.

## Tab. 1 — Esiti Storici buildingSMART Validation Service (riferiti ai soli campioni `v1.0.3`, 10/12/2026)

| Layer di verifica | `DEMO_Appartamento_Completo_v1.0.3_IFC4X3.ifc` (`r372554954`) | `DEMO_Appartamento_Completo_v1.0.3_IFC4_Termico.ifc` (`r918678735`) |
| :--- | :--- | :--- |
| **Esito complessivo** | 0 errori (1 warning MVD `IFC430`) | No issues recorded (0 errori, 0 warning) |
| **Header / STEP / Schema** | Valid (0 errori) | Valid (0 errori) |
| **Normative IFC Rules** | Valid (**25/25 superate**, 56 N/A) | Valid (**21/21 superate**, 60 N/A) |
| **Industry Practices** | 7 regole superate + 1 warning `IFC430` | Valid (**6/6 superate**, 9 N/A) |

## Tab. 2 — Campioni Storici `v1.0.0` (conservati in `examples/` con link immutati)

| File in `examples/` | Versione originale | Conteggi effettivi (`IfcSpace` / `IfcWall` / `IfcRailing` / `IfcDoor` / `IfcWindow`) | SHA-256 |
| :--- | :---: | :--- | :--- |
| `Demo_01_Appartamento_Completo_IFC4X3.ifc` | `v1.0.0` (storico) | `8` vani · `21` muri · `1` parapetto · `7` porte · `6` finestre · `2` solai | `a0d6c9571ee420ae439d3b86af61b21e1eb95b9937af9093fae201209f33fb7d` |
| `Demo_02_Villetta_Bifamiliare_IFC4X3.ifc` | `v1.0.0` (storico) | `14` vani · `22` muri · `2` parapetti · `10` porte · `14` finestre · `3` solai | `5347b9eb79cecdf6e1816bb8ce39ffb2e07999b414f23de24aa3fd758f48e2db` |
| `Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc` | `v1.0.0` (storico) | `23` vani · `32` muri · `3` parapetti · `19` porte · `18` finestre · `5` solai | `0db3489bbb4b3b3e799fdf5b2ed9f0a6349b139eb157de1ccf1ef4ac8700bd99` |

## Tab. 3 — Nuovi Campioni Sintetici `v1.0.8 RC2` (dati fittizi, 12/12/2026)

| File in `examples/` | Schema | Conteggi ricalcolati | Verifica locale `validate-ifc.py` | SHA-256 |
| :--- | :---: | :--- | :---: | :--- |
| `Demo_RC2_Appartamento_v1.0.8_IFC4X3.ifc` | `IFC4X3_ADD2` | `8` `IfcSpace` · `21` `IfcWall` · `1` `IfcRailing` · `7` `IfcDoor` · `6` `IfcWindow` · `15` `IfcSlab` | **OK (0 errori)** *(buildingSMART/IfcOpenShell da rieseguire su RC2)* | `71af7614bb89bc99b4054bf3355b38c9801daf3788c1368a37b69a62a2f3a299` |
| `Demo_RC2_Appartamento_v1.0.8_IFC4_Termico.ifc` | `IFC4` | `8` `IfcSpace` · `21` `IfcWall` · `1` `IfcDoor` · `6` `IfcWindow` | *(IfcOpenShell EXPRESS / buildingSMART da rieseguire su RC2)* | `bc69ca4ddfd357266b3009db61791b3c6232033e2d3314811fbb7b465c673397` |
