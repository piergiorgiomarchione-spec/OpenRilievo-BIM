# Guida Migrazione e Rollback — OpenRilievo BIM v1.58_2026 (Beta)

## 1. Prima dell'aggiornamento (da v1.54_26 a v1.58_2026)
1. Apri la `v1.54_26` ed esporta un backup `.json` di ciascun rilievo attivo (`⬇ Esporta → 📦 Backup (.JSON)`).
2. Annota eventuali stanze con foto 360°; dalla `v1.58_2026` è disponibile **`📷 Backup Portabile + Foto (.JSON)`** con impronta SHA-256 per ciascuna immagine.

## 2. Procedura di aggiornamento
1. Sostituisci `index.html` (vetrina), `app.html` (app stabile), `sw.js`, `manifest.webmanifest`, `src/` e `OpenRilievo_BIM_v1.58_2026.html` (rimuovendo `OpenRilievo_BIM_v1.54_26.html`).
2. Al primo avvio IndexedDB aggiorna lo schema a **v3** (aggiunta non distruttiva di `project_revisions`) e riconcilia automaticamente `IndexedDB` e `localStorage` scegliendo la revisione più recente.
3. I record media legacy (`projId__roomId`) restano leggibili senza cancellazioni automatiche.

## 3. Procedura di Rollback (ritorno a v1.54_26 senza perdita dati)
1. Esporta prima un **`📦 Backup Emergenza (.JSON)`** (indipendente da IFC/gbXML/DXF).
2. Ripristina i file di `OpenRilievo_BIM_v1.54_26.zip`.
3. Reimporta il `.json`: i nuovi campi (`modelAuthor`, `thermalBoundary`, `thicknessSource`, `servedFloorIds`) sono retro-compatibili.

## 4. Qualifica Beta
La `v1.58_2026` mantiene la qualifica **`beta`** fino al completamento delle prove su dispositivo fisico (Samsung S24 Ultra), dei 1.000 cicli reali Playwright, dei controlli IfcOpenShell/ezdxf/XSD 6.01 in CI e della verifica su `validate.buildingsmart.org`.
