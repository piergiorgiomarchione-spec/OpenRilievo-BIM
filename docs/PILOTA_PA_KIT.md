# Kit Sperimentazione Pilota PA (15 Giorni) — OpenRilievo BIM v1.46_26

## Obiettivo della Sperimentazione
Dimostrare sul campo, a **costo licenze 0 €** e **zero impatto sull'infrastruttura IT** (nessuna installazione, funzionamento 100% offline con `CSP connect-src 'none'`), la riduzione dei tempi di rilievo speditivo, censimento del patrimonio immobiliare comunale e verifica istruttoria SUE (RAI 1/8, mansarde, involucro) con export nativo **OpenBIM IFC4X3_ADD2** (D.Lgs. 36/2023 e Art. 69 CAD — Licenza EUPL-1.2).

## Campione Consigliato (2 settimane, senza oneri per l'Ente)
1. **5–10 unità immobiliari comunali** (es. alloggi ERP, piccoli uffici, ambulatori, aule scolastiche o immobili oggetto di manutenzione ordinaria).
2. **2 tecnici dell'Ufficio Tecnico / Patrimonio** dotati di normale tablet o smartphone (o PC d'ufficio con planimetrie catastali SISTER/DOCFA già disponibili).

## Scheda Raccolta KPI Prima / Dopo (per candidatura Forum PA)

| Indicatore KPI | Processo Attuale (Carta + CAD) | Con OpenRilievo BIM v1.46_26 | Delta Misurato |
| :--- | :--- | :--- | :--- |
| Tempo medio rilievo + restituzione 2D/3D per unità (min) | *da compilare* | *da compilare* | *% riduzione* |
| Tempo verifica RAI 1/8 + abaco superfici nette (min) | *da compilare* | Automatico live (< 1 min) | *% riduzione* |
| Disponibilità file OpenBIM `IFC4X3_ADD2` protocollabile (SHA-256) | No | Sì (1 tap — Fascicolo PA) | +100% |
| Costo licenze software per postazione (€/anno) | *da compilare* | **0 € (EUPL-1.2 Art. 69 CAD)** | -100% |
| Dati sensibili / planimetrie trasmessi a cloud esterni | Dipende dal tool | **0 byte (`connect-src 'none'`)** | Conformità GDPR |

## Deliverable Finale del Pilota
- Fascicoli SUE / Patrimonio PA in PDF con impronta **SHA-256** del modello JSON e IFC4X3.
- File `IFC4X3_ADD2` verificati con `scripts/validate-ifc.py` (`0 errori di schema`) e aperti in visualizzatore open source (Bonsai / BlenderBIM).
- Breve attestazione (1 pagina) del Dirigente / RUP sui tempi risparmiati, utilizzabile per la candidatura al **Premio Forum PA** e per la pubblicazione sul catalogo **Developers Italia** (`publiccode.yml`).
