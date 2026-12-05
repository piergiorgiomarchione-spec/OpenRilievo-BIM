# Verifica Tecnica Accessibilità WCAG 2.1 AA (Legge 4/2004 — Legge Stanca)

- **Software:** OpenRilievo BIM `v1.46_26`
- **Data verifica:** 2026-12-05
- **Ambito:** Interfaccia web HTML/CSS/ARIA (topbar, tab di navigazione, dock strumenti, ispettore parametrico, 18 modali, tabelle abachi).

## Requisiti WCAG 2.1 AA verificati automaticamente in CI (`tests/run-tests.mjs`)

| Criterio WCAG 2.1 | Stato | Evidenza tecnica in `v1.46_26` |
| :--- | :--- | :--- |
| **1.4.3 Contrasto (Minimo ≥ 4,5:1)** | Conforme | Testo principale `#e6edf7` su `#131a24`: **14,84:1**; testo secondario `#a5b8d0` su `#131a24`: **8,63:1** e su `#1c2635`: **7,52:1**; accento `#38bdf8` su `#131a24`: **8,16:1**. |
| **1.4.4 Ridimensionamento testo / Zoom** | Conforme | Rimosso `user-scalable=no` e `maximum-scale=1.0` dal `<meta name="viewport">` (pinch-zoom pagina abilitato; gesture CAD isolate sul solo `<canvas>` via `touch-action: none`). |
| **2.1.1 / 2.4.7 Tastiera & Focus visibile** | Conforme | Stile `:focus-visible` ad alto contrasto (`2px solid #38bdf8`) su tutti i controlli interattivi; chiusura modali e popover con tasto `Escape`. |
| **4.1.2 Nome, Ruolo, Valore (ARIA)** | Conforme | `role="tablist"` / `role="tab"` / `aria-selected` sulle viste principali; `role="status" aria-live="polite"` sulle notifiche toast; `role="dialog" aria-modal="true"` su **18/18** finestre modali; `aria-label` su **100%** dei pulsanti solo-icona. |

> **Nota di trasparenza:** l'area grafica interattiva 2D/3D (Canvas/WebGL) è per sua natura uno strumento di disegno CAD visuale; tutte le metriche, le verifiche RAI 1/8, i comandi rapidi (barra comandi testuali) e gli abachi sono comunque accessibili in forma tabellare/testuale nella vista **Abachi** e nella barra comandi.
