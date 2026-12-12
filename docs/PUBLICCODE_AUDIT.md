# Audit Riproducibile `publiccode.yml` (v0.4 — Developers Italia)

- **Data verifica:** 10 dicembre 2026
- **Comando eseguito:** `python3 scripts/validate-publiccode.py publiccode.yml`
- **Codice di uscita:** `0`
- **Contatto pubblico confermato dall'autore:** `piergiorgiomarchione@gmail.com` · LinkedIn: https://www.linkedin.com/in/piergiorgiomarchione

## Output effettivo
```json
{
  "ok": true,
  "validator": "scripts/validate-publiccode.py v1.0.6",
  "file": "/tmp/fix_v103_2/publiccode.yml",
  "checks": [
    "OK publiccodeYmlVersion: 0.4",
    "OK categories (3): ['cad', 'building-management', 'facility-management']",
    "OK intendedAudience.scope (4): ['local-authorities', 'infrastructures', 'environment', 'government']",
    "OK url=https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM landingURL=https://openrilievo.it/",
    "OK softwareVersion: 1.0.6",
    "OK legal.license: EUPL-1.2",
    "OK reachable contact email: piergiorgiomarchione@gmail.com",
    "OK it.riuso.codiceIPA: '' (titolarità privata)",
    "OK availableLanguages: ['it']",
    "OK trasparenza dettatura vocale e validazioni IFC riferite a singoli file campione"
  ],
  "errors": []
}
```

## Note operative
1. L'indirizzo email personale `piergiorgiomarchione@gmail.com` è stato confermato esplicitamente dall'autore come contatto pubblico del progetto.
2. Controprova consigliata su https://publiccode-editor.developers.italia.it/ prima di aprire la issue nel catalogo.
3. Non dichiarare l'inclusione nel Catalogo Developers Italia finché non formalmente confermata.


## Aggiornamento Audit `v1.0.6` (2026-12-12)
- Rimossa categoria non standard `building-management` da `publiccode.yml` e da `VALID_CATS` in `scripts/validate-publiccode.py`, sostituita con `property-management`.
- Irrigidito `scripts/validate-publiccode.py` per bloccare elementi YAML strutturati laddove lo schema attende stringhe scalari.
- Integrato `italia/publiccode-parser-go v5.6.0 (Docker / Go build da tag v5.6.0)` nella CI (`.github/workflows/build-app.yml`).
- Rimosso l'obbligo CI di dichiarare `it.conforme.gdpr: true` (impostato a `false` in `publiccode.yml`).
- Report buildingSMART (`r918678735`, `r372554954`) mantenuti esplicitamente riferiti ai soli file campione `v1.0.3`.
