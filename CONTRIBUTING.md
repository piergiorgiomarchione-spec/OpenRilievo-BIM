# Linee Guida per Contribuire — OpenRilievo BIM

1. **Architettura modulare -> vetrina + app single-file:** modificare sempre i sorgenti in `src/` (`src/landing.html` per la vetrina, `src/modules/` e `src/body.html` per l'app — mai editare direttamente `index.html` o `app.html` a mano), quindi compilare con `node scripts/build-singlefile.mjs`.
2. **Test obbligatori prima di ogni PR:** eseguire `node tests/run-tests.mjs`, `python3 scripts/validate-ifc.py` e, in CI o localmente, `node scripts/capture-manual.mjs` (Playwright headless, zero audio).
3. **Privacy nei test:** usare esclusivamente dati sintetici o edifici fittizi. Non committare mai rilievi reali, foto di sedi operative o dati personali.
4. **Licenze:** il codice è rilasciato sotto **EUPL-1.2**; la documentazione sotto **CC BY-SA 4.0**. Mantenere l'attribuzione all'autore originale (*P. Marchione*).
