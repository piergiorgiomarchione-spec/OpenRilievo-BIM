## Priorità dopo la 1.0.18

Consolidare acquisizione, salvataggio, ripristino e scambio dei dati. Si cercano co-manutentori per accessibilità e formati aperti e uffici disponibili alla prova comparativa. Documentare separatamente prove sintetiche, test con persone e adozioni. Nessuna scadenza esterna o adozione presunta.

# Roadmap & Politica di Stabilità — OpenRilievo BIM (`v1.0.0`)

Con la release **`v1.0.0`** OpenRilievo BIM congela l'architettura core, i formati dati (`schemaVersion 1.8.0`) e gli esportatori OpenBIM dopo il ciclo rapido di consolidamento beta (`v1.46`–`v1.62`).

## Politica di Rilascio (`SemVer`)
- **Ramo stabile `v1.0.x` (LTS):** esclusivamente correzioni di bug, sicurezza e regressioni (nessuna rottura di compatibilità o stravolgimento dell'interfaccia).
- **Rilasci minori (`v1.1`, `v1.2`):** pianificati con cadenza trimestrale, documentati prima in issue/PR pubbliche e accompagnati da test automatici bloccanti.

## Tab. 1 — Piano Evolutivo

| Versione | Stato | Obiettivi principali |
| :--- | :--- | :--- |
| **`v1.0.0`** | **Rilasciata (Freeze)** | Interfaccia duale BASIC / EXPERT, elaborazione 100% locale senza abbonamenti né AI, cifratura locale AES-256-GCM, CSP con hash SHA-256, 69/69 campi etichettati WCAG, 3 modelli IFC4X3 completi, validazione buildingSMART (09/12/2026) e CI bloccante (IfcOpenShell, ezdxf, gbXML, Playwright, test numerici). |
| **`v1.1.0`** | Pianificata (Q1–Q2 2027) | **Modalità EMERGENZA (Schede AeDES)** per rilievo rapido agibilità post-sisma offline, esportazione fascicolo Protezione Civile, supporto nativo per ulteriori profili climatici comunali. |
| **`v1.2.0`** | Pianificata (Q3 2027) | **Audit completo accessibilità WCAG 2.1 AA** con collaudo manuale certificato su lettori schermo (NVDA, VoiceOver, TalkBack), rimozione residua di `script-src-attr 'unsafe-inline'` in `app.html` (event delegation pura) e internazionalizzazione EN/FR/DE. |

## Governance, Co-Manutentori & Enti Partner PA
OpenRilievo BIM è rilasciato con licenza **EUPL-1.2** per favorire il riuso pubblico (art. 69 CAD). Il progetto è **aperto a co-manutentori** (sviluppatori WebGL/OpenBIM, tecnici edilizi, esperti WCAG) e a **Comuni, Ordini Professionali o Enti Pubblici** interessati a una sperimentazione pilota di 15 giorni a costo zero (vedi [`docs/PILOTA_PA_KIT.md`](docs/PILOTA_PA_KIT.md)).
