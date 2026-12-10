# Kit Sperimentazione Pilota PA (15 Giorni) — OpenRilievo BIM `v1.0.2`

## Obiettivo della Sperimentazione
Dimostrare sul campo, a **costo licenze 0 €** e **zero impatto sull'infrastruttura IT** (nessuna installazione, elaborazione 100% locale con `CSP connect-src 'none'`, hash SHA-256 e cifratura locale AES-256-GCM), la riduzione dei tempi di rilievo speditivo, censimento del patrimonio immobiliare comunale e verifica istruttoria SUE (RAI 1/8, mansarde, involucro) con export nativo **OpenBIM IFC4X3_ADD2** (D.Lgs. 36/2023 e Art. 69 CAD — Licenza EUPL-1.2).

## Campione Consigliato (2 settimane, senza oneri per l'Ente)
1. **5–10 unità immobiliari comunali** (es. alloggi ERP, piccoli uffici, ambulatori, aule scolastiche o immobili oggetto di manutenzione ordinaria).
2. **2 tecnici dell'Ufficio Tecnico / Patrimonio** dotati di normale tablet, smartphone o PC d'ufficio.

## Tab. 1 — Scheda Raccolta KPI Prima / Dopo (Riferimenti 2026)

| Indicatore KPI | Processo Attuale (Carta + CAD 2D) | Con OpenRilievo BIM `v1.0.2` | Delta / Note |
| :--- | :--- | :--- | :--- |
| Costo licenze software per postazione | AutoCAD LT **€ 592/anno** · AutoCAD **€ 2.264/anno** · ZWCAD Std **€ 799** *(listini ufficiali 2026)* | **0 € (EUPL-1.2 · Art. 69 CAD)** | **-100% canoni** |
| Restituzione 2D + modello 3D (~100 m²) | 1–2 h campo + 2–3 h 2D (+ 6–8 h se 3D) *(rif. Topscan Italia)* | Generazione simultanea 2D + 3D + Abachi | *da misurare sul campione* |
| Verifica RAI 1/8 + abaco superfici nette | Calcolo manuale su foglio di calcolo | Automatico live (< 1 min) | *% riduzione* |
| File OpenBIM `IFC4X3_ADD2` protocollabile | Non prodotto dal CAD 2D | Sì (1 tap — validato buildingSMART + SHA-256) | +100% |
| Protezione dati & conformità GDPR | Dipende da cloud/licenze | **0 byte inviati online (`connect-src 'none'`) + cifratura AES-256-GCM** | **GDPR by design (`publiccode.yml: gdpr: true`)** |

## Deliverable Finale del Pilota
- Fascicoli SUE / Patrimonio PA in PDF con impronta **SHA-256** del modello JSON e IFC4X3.
- File `IFC4X3_ADD2` verificati con `scripts/validate-ifc.py` e `IfcOpenShell` (`0 errori`) e aperti in visualizzatore open source (Bonsai / BlenderBIM).
- Breve attestazione (1 pagina) del Dirigente / RUP sui tempi risparmiati, utilizzabile per il catalogo **Developers Italia** (`publiccode.yml`) e per progetti di riuso PA.
