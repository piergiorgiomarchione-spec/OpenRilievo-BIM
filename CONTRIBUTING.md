# Linee Guida per Contribuire — OpenRilievo BIM (`v1.0.10-rc7`)

1. **Architettura modulare → build deterministica con hash CSP:** modificare sempre i sorgenti in `src/` (mai editare a mano `index.html` o `app.html`), quindi eseguire `node scripts/build-singlefile.mjs`.
2. **Gate CI bloccanti prima di ogni PR:** devono passare con exit code 0: `node tests/run-tests.mjs` (20/20 gruppi incl. test numerici e WCAG), `scripts/validate-ifc.py`, `scripts/validate-gbxml-xsd.py`, `scripts/validate-ifcopenshell-ezdxf.py --strict` e Playwright E2E.
3. **Privacy nei test e negli esempi:** usare esclusivamente dati sintetici o edifici fittizi. Non committare mai planimetrie catastali con dati personali, codici fiscali, nominativi o indirizzi reali.
4. **Licenze e Co-Manutenzione:** codice **EUPL-1.2**, documentazione **CC BY-SA 4.0**. Vedi [`ROADMAP.md`](ROADMAP.md) per unirti come co-manutentore o ente pilota PA.
