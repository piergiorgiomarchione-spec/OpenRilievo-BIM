# Report Validazione buildingSMART — OpenRilievo BIM `v1.0.3`

- **Data validazione ufficiale:** 10/12/2026 17:19 UTC *(precedente run v1.62 del 09/12/2026: `r331838529` e `r877962310`)*
- **Servizio utilizzato:** [buildingSMART International Validation Service](https://validate.buildingsmart.org/)
- **File campione validati:** `DEMO_Appartamento_Completo_v1.0.3_IFC4X3.ifc` e `DEMO_Appartamento_Completo_v1.0.3_IFC4_Termico.ifc` (8 vani, 22 pareti/parapetti, 13 aperture, pilastro, MEP e arredi)
- **Nota metodologica:** il Validation Service verifica la conformità del singolo file IFC esportato rispetto a sintassi STEP, schema EXPRESS, regole normative e *Industry Practices* (non costituisce certificazione commerciale del prodotto o di idoneità progettuale).

## Tab. 1 — Esiti Ufficiali buildingSMART International (`v1.0.3`, 10/12/2026)

| Layer di validazione | `IFC4X3_ADD2` (`r372554954`, 121,79 kB) | `IFC4 Termico` (`r918678735`, 39,41 kB) |
| :--- | :--- | :--- |
| **Esito complessivo** | **0 errori su tutti i layer** *(1 warning MVD `IFC430`)* | **No issues recorded (0 errori, 0 warning)** |
| **Header validation** | **Valid** (0 problemi — MVD `ReferenceView`) | **Valid** (0 problemi — MVD `ReferenceView_V1.2`) |
| **STEP Syntax** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **IFC Schema (EXPRESS)** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **Normative IFC Rules** | **Valid** (0 errori, 0 warning — **25/25 superate**, 56 N/A) | **Valid** (0 errori, 0 warning — **21/21 superate**, 60 N/A) |
| **Industry Practices** | **0 errori** — **7 regole superate** + 1 warning `IFC430` *(vedi nota sotto)* | **Valid** (0 errori, 0 warning — **6/6 superate**, 9 N/A) |

> **Nota tecnica sul warning `IFC430` (`r372554954`):** dichiarando l'MVD ufficiale `ReferenceView` in `IFC4X3_ADD2`, il validatore risolve il warning sull'header (`Header validation: Valid`) e attiva la regola informativa `IFC430`, che segnala 4 entità parametriche/termiche (`IfcExtrudedAreaSolid`, `IfcRectangleProfileDef`, `IfcMaterialLayerSetUsage`, `IfcRelSpaceBoundary`) come esterne al solo sottoinsieme tessellato di ReferenceView. Tali entità sono mantenute intenzionalmente per preservare geometria solida editabile e confini termici nei software BIM/energetici (Bonsai/BlenderBIM, Revit, Archicad, Edilclima).

## Tab. 2 — 3 Modelli Completi `IFC4X3_ADD2` inclusi in `examples/` (`v1.0.3`)

| File in `examples/` | Piani (`IfcBuildingStorey`) | Muri / Porte / Finestre | Locali (`IfcSpace`) | Stato `validate-ifc.py` |
| :--- | :--- | :--- | :--- | :--- |
| `Demo_01_Appartamento_Completo_IFC4X3.ifc` | 1 (PT) | 21 muri (+1 parapetto) · 7 porte · 6 finestre | 8 vani (incl. balcone) | **✅ 0 errori (`ReferenceView`)** |
| `Demo_02_Villetta_Bifamiliare_IFC4X3.ifc` | 2 (PT + P1) | 22 muri (+2 parapetti) · 10 porte · 14 finestre | 14 vani (Unità A + B) | **✅ 0 errori (`ReferenceView`)** |
| `Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc` | 4 (PT Garage + P1–P3) | 32 muri (+3 parapetti) · 19 porte · 18 finestre | 23 vani (+ ascensore 4 piani) | **✅ 0 errori (`ReferenceView`)** |
