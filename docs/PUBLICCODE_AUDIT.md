# Audit Riproducibile `publiccode.yml` (v0.4 — Developers Italia)

- **Data verifica:** 10 dicembre 2026
- **Comando eseguito:** `python3 scripts/validate-publiccode.py publiccode.yml`
- **Codice di uscita:** `0`

## Output effettivo
```json
{
  "ok": true,
  "validator": "scripts/validate-publiccode.py v1.0.3",
  "file": "/tmp/fix_v103/publiccode.yml",
  "checks": [
    "OK publiccodeYmlVersion: 0.4",
    "OK categories (3): ['cad', 'building-management', 'facility-management']",
    "OK intendedAudience.scope (4): ['local-authorities', 'infrastructures', 'environment', 'government']",
    "OK url=https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM landingURL=https://openrilievo.it/",
    "OK softwareVersion: 1.0.3",
    "OK legal.license: EUPL-1.2",
    "OK reachable contact email: piergiorgiomarchione@gmail.com",
    "OK it.riuso.codiceIPA: '' (titolarità privata)",
    "OK availableLanguages: ['it']",
    "OK trasparenza dettatura vocale e validazioni IFC riferite a singoli file campione"
  ],
  "errors": []
}
```

## Note prima della pubblicazione / invio issue
1. Verificare con l'autore la pubblicazione dell'email personale `piergiorgiomarchione@gmail.com` nei metadati pubblici (attualmente usata anche nel modulo di candidatura).
2. Eseguire una controprova su https://publiccode-editor.developers.italia.it/ prima di aprire la issue su GitHub.
3. Non dichiarare l'inclusione nel Catalogo Developers Italia finché non formalmente confermata.
