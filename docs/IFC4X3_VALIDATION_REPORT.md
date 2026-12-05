# Report Validazione IFC4X3_ADD2 — OpenRilievo BIM v1.48_26

- **Data aggiornamento:** 2026-12-05
- **Schema target:** ISO 10303-21 (STEP) — `IFC4X3_ADD2` (`ViewDefinition [ReferenceView]`)
- **Stato:** **Consolidamento esteso pronto per collaudo esterno con IfcOpenShell (`express_rules=True`) e buildingSMART Validation Service.**

## Tab. 1 — Interventi applicati in `v1.48_26` rispetto all'audit `v1.46_26`

| Difetto rilevato in `v1.46_26` | Correzione applicata in `v1.48_26` | Verifica richiesta in ambiente locale/CI |
| :--- | :--- | :--- |
| `IfcOwnerHistory.CorrectChangeAction` (`.ADDED.` con `LastModifiedDate=$`) | Impostato `.NOCHANGE.` su `IFCOWNERHISTORY` (sia IFC4X3 sia IFC4 Termico) | Eseguire `ifcopenshell.validate(..., express_rules=True)` + `validate.buildingsmart.org` |
| `IfcFireSuppressionTerminal.CorrectPredefinedType` (`.USERDEFINED.` senza `ObjectType`) | Valorizzato `ObjectType` per tutte le entità `.USERDEFINED.` (es. `FIRE_EXTINGUISHER_POLVERE`) | Eseguire `ifcopenshell.validate(..., express_rules=True)` |
| Corruzione GlobalId contenenti `$` (`safeId`) e bypass lunghezze ≠ 22 | Separato `safeIfcGuid` (`^[0-3][0-9A-Za-z_$]{21}$`) + controllo lunghezza/unicità su tutti gli `IfcRoot` in `scripts/validate-ifc.py` | Eseguire 10 cicli salva/riapri/cambia piano/esporta |
| Intersezione verticale di 20 cm tra solai PT e P1 | Solaio interpiano fisico condiviso (`IfcSlab .FLOOR.`) con doppia `IfcRelSpaceBoundary` e nessuna duplicazione volumi | Verificare quote Z delle mesh in IfcOpenShell e Bonsai |
| Hash IFC non deterministico tra due export consecutivi | Timestamp da `state.updatedAt` + GUID persistenti e deterministici per revisione | Verificare SHA-256 identico su due export consecutivi |
