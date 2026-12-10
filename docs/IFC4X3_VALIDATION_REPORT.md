# Report Validazione buildingSMART — OpenRilievo BIM `v1.0.3`

- **Data validazione ufficiale:** 09/12/2026 23:31–23:32 UTC
- **Servizio utilizzato:** [buildingSMART International Validation Service](https://validate.buildingsmart.org/)
- **Modello validato:** `DEMO_Appartamento_Completo` (8 vani, 22 pareti/parapetti, 13 aperture, pilastro, MEP e arredi)
- **Nota metodologica:** il Validation Service verifica la conformità sintattica, di schema EXPRESS, normativa e di *Industry Practices* del file IFC esportato (non costituisce certificazione commerciale o di idoneità progettuale).

## Tab. 1 — Esiti Ufficiali buildingSMART International (09/12/2026)

| Layer di validazione | `IFC4X3_ADD2` (`r331838529`, 121,8 kB) | `IFC4 Termico` (`r877962310`, 39,4 kB) |
| :--- | :--- | :--- |
| **Esito complessivo** | **Valid (0 errori su tutti i layer)** | **No issues recorded (0 errori, 0 warning)** |
| **Header validation** | 1 warning MVD (`DesignTransferView` → **corretto a `ReferenceView` in `v1.0.3`**) | **Valid** (0 problemi — `ReferenceView_V1.2`) |
| **STEP Syntax** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **IFC Schema (EXPRESS)** | **Valid** (0 errori, 0 warning) | **Valid** (0 errori, 0 warning) |
| **Normative IFC Rules** | **Valid** (0 errori, 0 warning — **25/25 superate**, 56 N/A) | **Valid** (0 errori, 0 warning — **21/21 superate**, 60 N/A) |
| **Industry Practices** | **Valid** (0 errori, 0 warning — **7/7 superate**, 8 N/A) | **Valid** (0 errori, 0 warning — **6/6 superate**, 9 N/A) |

## Tab. 2 — 3 Modelli Completi `IFC4X3_ADD2` inclusi in `examples/` (`v1.0.3`)

| File in `examples/` | Piani (`IfcBuildingStorey`) | Muri / Porte / Finestre | Locali (`IfcSpace`) | Stato `validate-ifc.py` |
| :--- | :--- | :--- | :--- | :--- |
| `Demo_01_Appartamento_Completo_IFC4X3.ifc` | 1 (PT) | 21 muri (+1 parapetto) · 7 porte · 6 finestre | 8 vani (incl. balcone) | **✅ 0 errori (`ReferenceView`)** |
| `Demo_02_Villetta_Bifamiliare_IFC4X3.ifc` | 2 (PT + P1) | 22 muri (+2 parapetti) · 10 porte · 14 finestre | 14 vani (Unità A + B) | **✅ 0 errori (`ReferenceView`)** |
| `Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc` | 4 (PT Garage + P1–P3) | 32 muri (+3 parapetti) · 19 porte · 18 finestre | 23 vani (+ ascensore 4 piani) | **✅ 0 errori (`ReferenceView`)** |
