# Catalogo Developers Italia · v1.0.20 · 20 dicembre 2026

Titolarità privata di Piergiorgio Marchione. Software di terzi destinato alla PA. Richiesta [n. 58](https://github.com/italia/catalogo-software/issues/58) indicata come aperta nella verifica del 19 dicembre. Maturità beta. Interfaccia in italiano, presentazione anche in inglese.

Formato major 0. Le chiavi dismesse sono state rimosse e la situazione delle dichiarazioni italiane resta esplicita qui. Nessuna attestazione di conformità GDPR, accessibilità, linee guida di design, interoperabilità nazionale o misure minime di sicurezza. Nessuna integrazione SPID, CIE, pagoPA, IO o ANPR. Nessun codice IPA attribuito. I rapporti nel README hanno gli stessi ID nelle due descrizioni. [Output del parser ufficiale 5.6.0 senza rete](publiccode-1.0.18.json). Il controllo online viene ripetuto dalla CI. Nessun esito di ammissione implicito.

## Verifica v1.0.20

Sul file publiccode.yml di questa versione sono riusciti il controllo locale e il parser ufficiale v5.6.0 in modalità senza rete. Il controllo completo si è fermato alla risoluzione DNS di github.com e openrilievo.it nell’ambiente di prova. Il controllo HTTP separato dei tre URL ha restituito 200 per ciascuno. Il workflow conserva la verifica degli URL in rete. La validazione dei metadati è distinta dall’ammissione al catalogo.

## Archivio del blocco nazionale precedente
```yaml
it:
  countryExtensionVersion: '0.2'
  conforme:
    lineeGuidaDesign: false
    modelloInteroperabilita: false
    gdpr: false
    misureMinimeSicurezza: false
  piattaforme:
    spid: false
    cie: false
    pagopa: false
    io: false
    anpr: false
  riuso:
    codiceIPA: ''
```

## Controlli delle versioni precedenti

# OpenRilievo BIM 1.0.17 · 19 dicembre 2026

Il controllo locale del descrittore e il [parser ufficiale v5.6.0 senza rete](publiccode-1.0.17.json) hanno concluso la verifica con sette avvisi di versione o deprecazione e nessun errore. La verifica con rete resta affidata a GitHub Actions. Lo stato di maturità del software nel catalogo resta beta. Il superamento dei controlli locali non attesta l’inclusione nel catalogo.

## Cronologia

## OpenRilievo BIM 1.0.16 · 19 dicembre 2026

Il numero di distribuzione è 1.0.16. Lo stato di maturità del progetto in publiccode.yml resta beta, come nella configurazione di origine. Gli esiti delle prove sul programma sono nelle [note di versione](v1.0.16.md).

Il controllo locale e il [parser ufficiale v5.6.0 senza rete](publiccode-1.0.16.json) sono terminati con esito positivo. Rimangono sette avvisi di versione o deprecazione. L’esecuzione con rete ha incontrato errori di risoluzione DNS per il repository, il sito e il manuale. Un controllo HTTP separato ha ricevuto risposta 200 per ciascuno dei tre indirizzi. Il controllo completo con rete resta affidato alla procedura di integrazione. I risultati che seguono riguardano le versioni storiche.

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
