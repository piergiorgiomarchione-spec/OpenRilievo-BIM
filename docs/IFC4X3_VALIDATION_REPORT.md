# Report Validazione Schema IFC4X3_ADD2 — OpenRilievo BIM v1.45_26

- **Data verifica:** 2026-12-05
- **Standard verificato:** ISO 10303-21 (STEP) — Schema `IFC4X3_ADD2` (ViewDefinition `[ReferenceView]`)
- **Validatore automatico:** `scripts/validate-ifc.py`
- **Esito complessivo:** **PASS (0 errori di schema, 0 riferimenti pendenti, 0 GlobalId non conformi)**

## Correzioni di Conformità IFC4X3_ADD2 applicate in v1.45_26

1. **`IfcFurniture` (9 attributi):** sostituito `IFCFURNISHINGELEMENT` a 9 attributi (non ammesso da EXPRESS IFC4X3_ADD2) con `IFCFURNITURE(..., .NOTDEFINED.)` conforme.
2. **`IfcRailing` (`.BALUSTRADE.`):** i parapetti balcone (`wallType === "parapet"`) vengono ora esportati come `IFCRAILING` invece di `IFCWALL`.
3. **`IfcDistributionElement` vs sottoclassi concrete:** conteggio attributi differenziato (`8` attributi per `IFCDISTRIBUTIONELEMENT`, `9` attributi con `PredefinedType` per sottoclassi MEP/Antincendio).
4. **Gerarchia Multi-Piano (`IfcBuildingStorey`):** tutti i piani dell'edificio vengono esportati con `IFCLOCALPLACEMENT` a quota Z reale e aggregati via `IFCRELAGGREGATES` sotto `IFCBUILDING`.
5. **Trasmittanze termiche:** aggiunti `ThermalTransmittance` (`IFCTHERMALTRANSMITTANCEMEASURE`) in `Pset_WallCommon` e `Pset_WindowCommon`.

## Esito Test Multi-Piano (2 piani: PT + P1)

| Metrica | Valore Verificato |
| :--- | :--- |
| Entità STEP totali | `88` |
| Riferimenti `#N` risolti | `77` (`0` pendenti) |
| GlobalId 22-char base64 verificati | `34` (`0` invalidi) |
| `IFCBUILDINGSTOREY` | `2` |
| `IFCWALL` / `IFCRAILING` / `IFCSPACE` | `2` / `2` / `2` |
| `IFCDOOR` / `IFCWINDOW` / `IFCFURNITURE` | `2` / `2` / `2` |
| Errori di schema EXPRESS | **`0`** |
