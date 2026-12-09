# Politica di Sicurezza — OpenRilievo BIM

## Versioni supportate
- `v1.62_2026` (beta / consolidamento esteso): supportata per segnalazioni di sicurezza.
- `v1.46_26` e precedenti: archiviate come riferimento storico.

## Modello di sicurezza e limiti noti
- **Esecuzione locale:** la pagina impone `Content-Security-Policy` con `connect-src 'none'`, `object-src 'none'` e `base-uri 'none'`.
- **Riconoscimento vocale (Web Speech API):** disabilitato per impostazione predefinita; richiede consenso esplicito di sessione perché il browser potrebbe utilizzare servizi remoti esterni alla CSP.
- **Archiviazione locale:** IndexedDB memorizza i rilievi in chiaro sul dispositivo locale; non inserire dati personali o planimetrie riservate su dispositivi condivisi senza cifratura di sistema/archivio protetto (pianificato per v1.49).
- **Nessuna certificazione automatica:** i test automatici verificano invarianti specifici e non sostituiscono un audit di sicurezza completo.

## Segnalazione riservata di vulnerabilità
Non aprire issue pubbliche per vulnerabilità di sicurezza. Contattare il responsabile di manutenzione (P. Marchione) tramite canale privato sul repository o email indicata in `publiccode.yml`, allegando passi riproducibili su dati sintetici.
