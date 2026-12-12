# Protocollo di Collaudo con 5 Utenti Nuovi — OpenRilievo BIM `v1.0.9`

> **Regola metodologica:** i test con persone reali **non sono sostituibili** da test browser/Playwright. Questa scheda va compilata sul campo con 5 utenti nuovi che non hanno mai usato OpenRilievo BIM; nessun risultato fittizio viene inserito prima delle prove effettive.

## Soglia interna di accettazione
- **Autonomia:** almeno **4 utenti su 5** completano il compito base entro **5 minuti** senza intervento del facilitatore.
- **Integrità metrica:** **0 misure errate accettate silenziosamente** (es. comandi ambigui/incompleti o codici inesistenti devono lasciare il progetto invariato con anteprima modificabile).

## Compito standard (max 5 minuti, Modalità Basic)
1. Aprire l'app in Modalità Basic e cliccare **«Crea stanza»** (`4,00 × 3,00 m`, `H = 2,70 m`).
2. Cliccare **«Aggiungi apertura»** e inserire una porta (`0,80 × 2,10 m`) e una finestra (`1,20 × 1,50 m`).
3. Provare un comando testuale/dettato con misura mista (es. `Disegna una parete di 2 m 70 cm`) e un errore intenzionale (`Altezza vano 99 2,40`).
4. Cliccare **«Controlla quantità»** e verificare i `12,00 m²` netti e `13,20 m²` pavimento (+10%).

## Tabella raccolta esiti (da compilare durante le prove reali)
| Utente | Dispositivo / Browser | Completato autonomamente ≤ 5 min? | Tempo (mm:ss) | Misure errate accettate silenziosamente | Difficoltà / Note osservate |
| :---: | :--- | :---: | :---: | :---: | :--- |
| U1 | `___` | `[ ] Sì  [ ] No` | `___` | `___` | `___` |
| U2 | `___` | `[ ] Sì  [ ] No` | `___` | `___` | `___` |
| U3 | `___` | `[ ] Sì  [ ] No` | `___` | `___` | `___` |
| U4 | `___` | `[ ] Sì  [ ] No` | `___` | `___` | `___` |
| U5 | `___` | `[ ] Sì  [ ] No` | `___` | `___` | `___` |

- **Stato attuale (2026-12-12):** **Non ancora eseguito** (in attesa di sessioni reali su Samsung Android, iPhone iOS e desktop).
