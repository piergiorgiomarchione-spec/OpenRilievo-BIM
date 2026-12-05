# OpenRilievo BIM (`v1.46_26`)

**Web App OpenBIM & CAD 100% offline (PWA installabile + file singolo HTML)** per il rilievo speditivo in campo, la verifica normativa italiana e la modellazione aperta **IFC4X3_ADD2**, **IFC4 Termico**, **gbXML** e **DXF AC1015**.

- **Web App live (PWA installabile):** https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/
- **Manuale operativo:** https://piergiorgiomarchione-spec.github.io/OpenRilievo-BIM/docs/manuale.html
- **Licenza software:** [EUPL-1.2](LICENSE) (conforme art. 69 CAD / AgID — Catalogo del Riuso `publiccode.yml`)
- **Licenza documentazione:** CC BY-SA 4.0
- **Autore:** P. Marchione

## Perché OpenRilievo BIM
- **Zero server, zero cloud, zero installazione IT:** architettura client-side con Content-Security-Policy blindata (`connect-src 'none'`), funzionante sia come **PWA installabile offline** da HTTPS sia come **singolo file HTML** (`index.html`).
- **Standard OpenBIM completo (`IFC4X3_ADD2`):** gerarchia multi-piano (`IfcBuildingStorey`), muri stratificati (`IfcMaterialLayerSet` + `IfcMaterialLayerSetUsage`), solai e coperture (`IfcSlab`), confini spaziali BIM-to-BEM (`IfcRelSpaceBoundary`), classificazione italiana **UNI 8290-1** (`IfcClassification`), quantità base `Qto_*` e `ThermalTransmittance` ($U$ / $U_w$).
- **Specifico per la normativa tecnica italiana:**
  - Verifica **RAI 1/8** e **altezze medie mansarde $H_m$** (D.M. 5/7/1975);
  - Database offline **107 capoluoghi italiani** (Zona Climatica A–F, Gradi Giorno, D.P.R. 412/93 e D.P.R. 74/2013);
  - Vettorializzazione offline planimetrie catastali **SISTER / DOCFA** (CCITT G4, Flate, JPEG);
  - **Fascicolo SUE / Patrimonio PA** stampabile PDF con doppia attestazione crittografica **SHA-256** (modello JSON + IFC4X3).
- **Trasparenza sulle funzionalità sperimentali:** il modulo *Simulazione Guidata Walk-Through* è una demo didattica/guidata per browser (i browser web standard non espongono mesh LiDAR grezze senza app nativa).

## Struttura del Repository & Build Modulare
Il sorgente è organizzato in `src/` (`27` moduli JavaScript + HTML + CSS) e compilato in un unico file `index.html` identico byte-per-byte:

```bash
# Ricompila index.html e OpenRilievo_BIM_v1.46_26.html da src/
node scripts/build-singlefile.mjs

# Esegui la suite completa di test automatici (sintassi, build, WCAG, CSP, IFC4X3 end-to-end)
node tests/run-tests.mjs

# Valida un file IFC4X3_ADD2 esportato
python3 scripts/validate-ifc.py percorso/modello.ifc
```

## Documentazione e Riuso PA
- `publiccode.yml` — Metadati per il Catalogo del Riuso Developers Italia (art. 69 CAD)
- `docs/IFC4X3_VALIDATION_REPORT.md` — Report validazione STEP / EXPRESS `IFC4X3_ADD2`
- `docs/ACCESSIBILITA_WCAG.md` — Verifica tecnica WCAG 2.1 AA (Legge Stanca)
- `docs/PILOTA_PA_KIT.md` — Kit sperimentazione pilota 15 giorni per Uffici Tecnici e Comuni
