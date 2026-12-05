# Changelog — OpenRilievo BIM

## v1.46_26 (2026-12-05)
- **OpenBIM IFC4X3_ADD2 completo:** aggiunti solai e coperture (`IfcSlab` `.FLOOR.`/`.ROOF.` con `Qto_SlabBaseQuantities` e `Pset_SlabCommon`), stratigrafie reali (`IfcMaterialLayerSet` + `IfcMaterialLayer` + `IfcMaterialLayerSetUsage`), confini spaziali 1° livello (`IfcRelSpaceBoundary`) e classificazione tecnologica italiana **UNI 8290-1** (`IfcClassification` + `IfcClassificationReference` + `IfcRelAssociatesClassification`).
- **Accessibilità WCAG 2.1 AA:** rimosso `user-scalable=no` / `maximum-scale=1.0` dal viewport (SC 1.4.4), aggiunti `aria-label` su tutti i 58 pulsanti icona, `role="dialog" aria-modal="true"` su tutti i 18 modali e redatto `docs/ACCESSIBILITA_WCAG.md`.
- **PWA installabile offline:** aggiunti `manifest.webmanifest`, `sw.js` (Service Worker cache-first stesso origin) e `icons/icon.svg` mantenendo CSP `connect-src 'none'`.
- **Governance & Test automatici:** aggiunti `LICENSE` (EUPL-1.2), `README.md`, `CHANGELOG.md` e suite automatica `tests/run-tests.mjs` integrata in GitHub Actions (inclusa validazione STEP reale su export IFC4X3 della DEMO).
- **Trasparenza UI:** esplicitato il ruolo puramente dimostrativo della simulazione Walk-Through nel titolo modale e nel README.

## v1.45_26 (2026-12-05)
- Gestione **Multi-Piano (`IfcBuildingStorey`)** in 2D, 3D WebGL, Abachi (Tab. 0) ed export `IFC4X3_ADD2`.
- Aggiunto **Fascicolo SUE / Patrimonio PA** PDF con doppia impronta SHA-256 (JSON + IFC4X3).
- Aggiunto `publiccode.yml` (Developers Italia / AgID art. 69 CAD) e kit pilota PA (`docs/PILOTA_PA_KIT.md`).
- Sorgenti modulari in `src/` con builder `scripts/build-singlefile.mjs` e validatore `scripts/validate-ifc.py`.

## v1.44_26
- Hardening sicurezza CSP `connect-src 'none'`, rilevatore micro-gap (<25 cm), Chiudi Balcone 1-tap, verifica copertura vani, mansarde $H_m$, stima trasmittanze $U$/$U_w$, cucina con colonne frigo/forno e lavastoviglie, filtro anti-rumore catastale.
