# AGENTS.md — Regole permanenti di Audit e Code Review (OpenRilievo BIM)

Questo documento definisce i vincoli architetturali, di sicurezza, di interoperabilità e di verifica CI che ogni agente o revisore **deve** applicare in modo permanente durante attività di audit, code review e sviluppo su **OpenRilievo BIM**.

---

## 1. Fili Fissi (Geometria muri e compatibilità P1+)
- **Mai** proiettare aperture, arredi, impianti o overlay direttamente su `(w.x1, w.y1)` o assumere offset fissi come `-w.innerSide * w.thickness / 2`.
- Usare **sempre** `Utils.getWallOffsets(w)` (`dIn`, `dMid`, `dOut`) per garantire la piena compatibilità con i piani `P1+` (`referenceLine: "outer"`).

## 2. CSP Strict (Content Security Policy)
- **Vietati** gli attributi inline `onclick=`, `onchange=`, `oninput=` in `src/body.html` e nei moduli JS.
- **Vietati** tag `<script>` iniettati dinamicamente nei popup.
- Usare esclusivamente `addEventListener` e gestione eventi tramite attributi `data-action`.

## 3. Zero dialoghi nativi e zero audio
- **Mai** usare `alert()`, `confirm()`, `prompt()` o `speechSynthesis`.
- Utilizzare sempre `UI.askConfirm()` oppure elementi `<dialog>` gestiti dall'interfaccia applicativa.

## 4. Modalità PA (Pubblica Amministrazione)
- Quando `UI.isPaMode()` è attivo, verificare che siano **bloccati**:
  - mappe esterne;
  - GPS / geolocalizzazione;
  - link esterni;
  - voce cloud.
- Verificare che nomi e indirizzi locali vengano opportunamente **mascherati**.

## 5. Interoperabilità (IFC4X3) ed Excel IT (CSV)
- **IFC4X3**:
  - Usare `IfcDistributionBoard` (**mai** `IfcElectricDistributionBoard`).
  - Usare `IfcOpeningElement` per i varchi liberi.
  - Usare `+nRad` in `IFCMAPCONVERSION`.
- **CSV / Excel IT**:
  - Usare `;` come separatore di campo e `,` come separatore decimale.
  - Proteggere sempre ogni cella esportata con `Security.csvSafeCell` (prevenzione CSV/Formula Injection).

## 6. Sicurezza e robustezza
- Validare i file multimediali tramite `Security.validateMagicBytes`.
- Applicare un **cap di memoria** esplicito a tutte le operazioni di decompressione.
- Proteggere ogni uso di `ORClip` con blocchi `try/catch`.
- Evitare percorsi `/tmp/` o URL `file://` hardcoded all'interno dei test.

## 7. Esclusioni di audit
Salvo richiesta esplicita dell'utente, **ignorare** durante audit e review:
- `app.html`
- `index.html`
- `OpenRilievo_BIM_*.html`
- `src/modules/29_PdfReader.js`

## 8. Vincoli CI e verifica obbligatoria
- Preservare integralmente i contratti verificati dai test in `tests/`, tra cui:
  - `preserveDrawingBuffer` in `webgl2.mjs`;
  - guida a **14 passi**;
  - tour a **8 passi**;
  - `EXPERT_THERMAL_UI_ENABLED === false`.
- Dopo ogni modifica, verificare **sempre** build e suite di test con entrambi i comandi:
  ```bash
  node scripts/build-singlefile.mjs
  node tests/run-tests.mjs
  ```

## 9. Formato del report di audit / code review
- Scrivere il report in **italiano**.
- Ordinare i rilievi per severità decrescente: **Critico**, **Alto**, **Medio**, **Basso**.
- Presentare i rilievi in una tabella numerata (**Tab. 1**) riportando file, funzione, causa radice e fix proposto:

**Tab. 1 — Riepilogo rilievi di audit**

| # | Severità | File | Funzione | Causa radice | Fix proposto |
|---|----------|------|----------|--------------|--------------|
| 1 | Critico | `percorso/file.js` | `nomeFunzione` | Descrizione concisa della causa radice | Intervento correttivo proposto |
