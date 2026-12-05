# Linee Guida per Contribuire — OpenRilievo BIM

1. **Architettura modulare -> file singolo:** modificare sempre i moduli in `src/` (mai editare direttamente `index.html` a mano), quindi compilare con `node scripts/build-singlefile.mjs`.
2. **Test obbligatori prima di ogni PR:** eseguire `node tests/run-tests.mjs` e, se disponibile localmente, lo script diagnostico Playwright + IfcOpenShell (`express_rules=True`).
3. **Privacy nei test:** usare esclusivamente dati sintetici o edifici fittizi. Non committare mai rilievi reali, foto di sedi operative o dati personali.
4. **Licenze:** il codice è rilasciato sotto **EUPL-1.2**; la documentazione sotto **CC BY-SA 4.0**. Mantenere l'attribuzione all'autore originale (*P. Marchione*).
