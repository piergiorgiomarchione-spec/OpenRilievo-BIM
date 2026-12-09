# Stato Tecnico Accessibilità — OpenRilievo BIM v1.58_2026

- **Software:** OpenRilievo BIM `v1.58_2026` (beta / consolidamento esteso)
- **Data aggiornamento:** 2026-12-05
- **Stato dichiarazione:** **Verifica parziale — NON ancora conforme WCAG 2.1 AA.** La conformità completa richiede test manuali su dispositivo reale (tastiera, TalkBack, NVDA, ingrandimento 200%, target touch).

## Tab. 1 — Requisiti controllati automaticamente vs verifiche manuali aperte

| Ambito | Stato | Dettaglio |
| :--- | :--- | :--- |
| Viewport zoom (`1.4.4`) | Controllo statico superato | Assenza di `user-scalable=no` e `maximum-scale=1.0` |
| Modali ARIA (`role="dialog"`, `aria-modal="true"`) | Controllo statico superato | Presente sui 18 modali principali |
| Target touch mobile (`2.5.5` / ergonomia 44–48 px) | **Aperto (v1.49)** | Su mobile 390×844 diversi pulsanti toolbar risultano < 24 px CSS |
| Tastiera, ordine focus, lettori schermo (TalkBack/NVDA) | **Non eseguito** | Richiede collaudo manuale su dispositivo fisico |
| Leggibilità PDF / Fascicolo stampato | **Non eseguito** | Da verificare su stampa reale multi-piano |
