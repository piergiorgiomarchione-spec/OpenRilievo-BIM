# Report Validazione buildingSMART — OpenRilievo BIM v1.57_2026

- **Data validazione ufficiale:** 08/12/2026 09:30 UTC
- **Servizio utilizzato:** [buildingSMART International Validation Service](https://validate.buildingsmart.org/)
- **Schemi verificati:** `IFC4X3_ADD2` (modello completo) e `IFC4` (involucro termico)
- **Nota metodologica:** come indicato da buildingSMART, il Validation Service verifica la conformità sintattica, di schema EXPRESS, normativa e di *Industry Practices* del file IFC esportato (non costituisce certificazione commerciale o di idoneità progettuale).

## Tab. 1 — Esiti buildingSMART International Validation Service (08/12/2026)

| Layer di validazione | `IFC4X3_ADD2` (`r999200887`) | `IFC4 Termico` (`r453077106`) |
| :--- | :--- | :--- |
| **Esito complessivo** | **Valid (0 errori su tutti i layer)** | **No issues recorded (0 errori, 0 warning)** |
| **Header validation** | Warning (1 solo warning MVD: `DesignTransferView`) | **Valid** (0 problemi) |
| **STEP Syntax** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **IFC Schema (EXPRESS)** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **Normative IFC Rules** | **Valid** (0 errori, 0 warning — **25/25 superate**, 56 N/A) | **Valid** (0 errori, 0 warning — **21/21 superate**, 60 N/A) |
| **Industry Practices** | **Valid** (0 errori, 0 warning — **7/7 superate**, 8 N/A) | **Valid** (0 errori, 0 warning — **6/6 superate**, 9 N/A) |

## Tab. 2 — Correzioni di conformità implementate per il traguardo buildingSMART

| Regola / Controllo | Soluzione implementata in OpenRilievo BIM |
| :--- | :--- |
| **ISO 10303-21 STEP ASCII** | Codifica automatica `\X2\XXXX\X0\` / `\X4\...` in `ifcStr()` per qualsiasi carattere non-ASCII |
| **Header Policy (`Originating System` & `MVD`)** | Formato ufficiale `OpenRilievo - OpenRilievo BIM - 1.57.2026`; `ReferenceView_V1.2` per IFC4 Termico e `DesignTransferView` per IFC4X3_ADD2 (coerente con geometria parametrica estrusa, stratigrafie e `IfcRelSpaceBoundary`) |
| **`IFC102` (Absence of deprecated entities)** | `IfcWall.PredefinedType = .SOLIDWALL.`/`.PARTITIONING.`; `IfcSpace.PredefinedType = .SPACE.` + `Pset_SpaceCommon.IsExternal`; `IfcBuildingStorey.Elevation = $` in IFC4X3; `IfcDistributionBoard` al posto di `IfcElectricDistributionBoard` |
| **`QTY001` (Standard quantities)** | `MethodOfMeasurement = 'BaseQuantities'` su tutti gli `IfcElementQuantity` e `GrossFootPrintArea` conforme |
| **`PSE001` / `PSE002` (Property sets)** | Rimosso il prefisso riservato `Pset_` dai set personalizzati (`OpenRilievo_Boundary`, `OpenRilievo_Elevator`, `OpenRilievo_MEP_Fire`) |
| **`GRF000` / `GRF003` / `GRF004` / `GRF005` (Georeferencing)** | Aggiunti `IfcProjectedCRS` (`EPSG:326xx` UTM WGS84 da coordinate del Comune) e `IfcMapConversion` collegati al contesto 3D |
