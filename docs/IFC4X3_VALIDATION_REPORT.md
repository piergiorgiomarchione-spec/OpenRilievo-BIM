# Report Validazione Schema IFC4X3_ADD2 — OpenRilievo BIM v1.46_26

- **Data verifica:** 2026-12-05
- **Standard verificato:** ISO 10303-21 (STEP) — Schema `IFC4X3_ADD2` (ViewDefinition `[ReferenceView]`)
- **Validatore automatico:** `scripts/validate-ifc.py` + `tests/run-tests.mjs`
- **Template EXPRESS verificati nel generatore JS:** `124` su `124` (`0` errori di schema)
- **Esito complessivo:** **PASS (0 errori EXPRESS, 0 riferimenti pendenti, 0 GlobalId non conformi, 0 doppi assegnamenti materiale)**

## Completezza Semantica OpenBIM introdotta in `v1.46_26`

1. **Solai & Coperture (`IfcSlab`):** solaio di pavimento (`.FLOOR.`, 25 cm) sotto ogni `IfcSpace` e copertura/solaio superiore (`.ROOF.` / `.FLOOR.`) con `Qto_SlabBaseQuantities` e `Pset_SlabCommon` (`IsExternal`, `ThermalTransmittance`).
2. **Stratigrafie Multi-Strato (`IfcMaterialLayerSet` + `IfcMaterialLayer` + `IfcMaterialLayerSetUsage`):** stratigrafie reali per muri esterni (intonaco int. + muratura + intonaco est.), tramezzi interni (intonaco + laterizio + intonaco) e solai (pavimento + massetto + solaio latero-cementizio).
3. **Confini Spaziali BIM-to-BEM (`IfcRelSpaceBoundary`):** collegamento 1° livello tra ogni `IfcSpace` e i relativi `IfcWall`, `IfcSlab`, `IfcWindow` e `IfcDoor` (`.PHYSICAL.`, `.INTERNAL.` / `.EXTERNAL.`).
4. **Classificazione Tecnologica Italiana (`IfcClassification` UNI 8290-1):** assegnazione automatica tramite `IfcClassificationReference` + `IfcRelAssociatesClassification` (`1.2.1` Strutture, `2.1.1` Chiusure verticali opache, `2.1.2` Infissi esterni, `2.2.1` Solai pavimento, `2.3.1` Coperture, `3.1.1` Tramezzi, `4.1.1`/`4.2.1` Impianti MEP/Sanitari, `5.1.1` Antincendio, `6.1.1` Arredi).
5. **Multi-Piano (`IfcBuildingStorey`) & Trasmittanze (`ThermalTransmittance`):** su `Pset_WallCommon`, `Pset_SlabCommon`, `Pset_WindowCommon`, `Pset_DoorCommon`.

> **Nota operativa:** prima della candidatura a un bando PA, si raccomanda di allegare anche il report HTML scaricato dal *buildingSMART Validation Service* online (`validate.buildingsmart.org`) su un file `.ifc` esportato dalla DEMO o da un rilievo pilota reale.
