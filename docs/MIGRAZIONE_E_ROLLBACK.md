# Guida Migrazione e Rollback — OpenRilievo BIM `v1.0.9`

## 1. Migrazione dalla serie beta (`v1.58`–`v1.62`) alla release stabile `v1.0.9`
1. Prima dell'aggiornamento esporta un backup `.json` (o cifrato `.orsec.json` una volta su `v1.0.9`) di ciascun rilievo attivo.
2. Sostituisci `index.html`, `app.html`, `sw.js`, `manifest.webmanifest`, `src/`, `examples/`, `docs/` e `OpenRilievo_BIM_v1.0.14.html` (rimuovendo il precedente file OpenRilievo_BIM_v1.0.12.html dalla root).
3. Lo schema dati resta `1.8.0`: tutti i progetti salvati in IndexedDB e tutti i backup `.json` precedenti sono **100% compatibili** senza perdita di dati né di `GlobalId`.

## 2. Procedura di Rollback
1. Esporta un **`📦 Backup Emergenza (.JSON)`** (indipendente da IFC/gbXML/DXF).
2. Ripristina i file della versione precedente dal tag Git / archivio ZIP.
3. Reimporta il `.json`: la struttura è retro-compatibile.

## 3. Stabilità `v1.0.9`
Con `v1.0.9` termina la fase beta: lo stato in `publiccode.yml` passa a **`stable`**, i modelli IFC4X3 di esempio sono completi (Appartamento, Villetta bifamiliare, Palazzina 4 piani) e la CI applica controlli bloccanti su build, test numerici, IfcOpenShell, ezdxf, gbXML e Playwright.
