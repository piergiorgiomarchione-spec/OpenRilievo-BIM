# OpenRilievo BIM (`v1.48_26` — Consolidamento Esteso)

**Web App OpenBIM & CAD 100% offline (file singolo HTML + PWA)** per il rilievo edilizio speditivo, la restituzione 2D/3D, gli abachi e l'esportazione aperta **IFC4X3_ADD2**, **IFC4 Termico**, **gbXML** e **DXF AC1015**.

- **Autore:** P. Marchione
- **Licenza codice:** [EUPL-1.2](LICENSE) (conforme art. 69 CAD / AgID)
- **Licenza documentazione:** CC BY-SA 4.0
- **Stato:** Beta / Consolidamento esteso (non ancora certificato buildingSMART né auditato manualmente WCAG 2.1 AA su dispositivo fisico).

## Build e Test locali riproducibili
```bash
node scripts/build-singlefile.mjs
node tests/run-tests.mjs
```
Per la verifica IFC indipendente con regole EXPRESS (richiede Python + `playwright` + `ifcopenshell` + `lark`):
```bash
python3 scripts/validate-ifc.py <modello.ifc>
```

## Aggiornamento e Rollback senza perdita dati
1. Prima dell'aggiornamento esportare un backup `.json` di ciascun rilievo.
2. Sostituire `index.html`, `sw.js` e `manifest.webmanifest` (oppure aprire `OpenRilievo_BIM_v1.48_26.html`).
3. Per effettuare rollback alla `v1.46_26`, ripristinare i file della v1.46 e, se necessario, reimportare il backup `.json` esportato prima dell'aggiornamento.
