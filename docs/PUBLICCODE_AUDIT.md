# Candidata 1.0.16-RC2.1 · 19 dicembre 2026

Il file publiccode.yml indica lo stato beta. Per i risultati del controllo locale della RC2.1 consultare [il nuovo rapporto](RC2.md). I file JSON sotto riportano esclusivamente la verifica storica della 1.0.15. Il parser ufficiale va rieseguito nella CI della nuova versione.

## publiccode.yml · verifica del 17 dicembre 2026

OpenRilievo BIM 1.0.15 conserva la dichiarazione di schema 0.4. Il parser ufficiale v5.6.0 interpreta il documento come v0.8. Il controllo locale ha esito positivo. La verifica di rete integrata resta aperta.

| Controllo | Esito |
|---|---|
| `python3 scripts/validate-publiccode.py publiccode.yml` | [JSON del progetto](publiccode-locale.json) senza errori |
| `publiccode-parser -no-network -path . -json publiccode.yml` | [JSON ufficiale](publiccode-parser.json), uscita 0, sette avvisi |
| `python3 scripts/run-publiccode-parser-ci.py publiccode.yml` | Binario verificato con due riferimenti SHA-256. Tre errori di risoluzione DNS nel parser. |
| Richieste HTTPS separate | HTTP 200 per repository GitHub, https://openrilievo.it/ e https://openrilievo.it/docs/manuale.html |

Il parser suggerisce la versione di schema '0' e segnala sei chiavi deprecate, genericName in italiano e inglese, legal.repoOwner, legal.authorsFile, it e it.conforme. Pianificare la migrazione insieme all’aggiornamento del validatore locale e ripetere il controllo di rete. Il file YAML rimane quello del rilascio.

La lingua operativa dichiarata è l’italiano. Le descrizioni e le guide in inglese non dimostrano una traduzione completa dell’app. I flag nazionali a false non attestano conformità. Questi test non certificano l’inserimento in catalogo.

I [rapporti IFC](IFC4X3_VALIDATION_REPORT.md) distinguono i controlli locali dal servizio buildingSMART. Il modello Esteso v1.0.13 omette la definizione MVD in intestazione. L’avviso riguarda la vista dichiarata e non dimostra un errore geometrico.

## Output del parser ufficiale senza rete

```json
[
    {
        "file": "publiccode.yml",
        "key": "publiccodeYmlVersion",
        "description": "v0.4 is not the latest version, use '0'. Parsing this file as v0.8.",
        "line": 2,
        "column": 1,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "description.it.genericName",
        "description": "This key is DEPRECATED and will be removed in v1. It's safe to drop it",
        "line": 26,
        "column": 5,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "description.en.genericName",
        "description": "This key is DEPRECATED and will be removed in v1. It's safe to drop it",
        "line": 46,
        "column": 5,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "legal.repoOwner",
        "description": "This key is DEPRECATED and will be removed in v1. Use 'organisation.name' instead",
        "line": 63,
        "column": 3,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "legal.authorsFile",
        "description": "This key is DEPRECATED and will be removed in v1. It's safe to drop it",
        "line": 64,
        "column": 3,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "it",
        "description": "This key is DEPRECATED and will be removed in v1. Migrate its keys as their warnings say, then drop it",
        "line": 74,
        "column": 1,
        "type": "warning"
    },
    {
        "file": "publiccode.yml",
        "key": "it.conforme",
        "description": "This key is DEPRECATED and will be removed in v1. It's safe to drop it",
        "line": 76,
        "column": 3,
        "type": "warning"
    }
]

```
