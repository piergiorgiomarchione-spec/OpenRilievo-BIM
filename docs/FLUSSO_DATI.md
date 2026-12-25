# Flusso Dati, Modalità di Distribuzione e Modalità PA — OpenRilievo BIM `v1.0.18`

## 1. Tre modalità di distribuzione (distinte)
1. **HTML autonomo (`OpenRilievo_BIM_v1.0.18.html`):** singolo file eseguibile localmente senza server e senza service worker. Tutti i progetti risiedono in IndexedDB locale del browser; nessun aggiornamento automatico.
2. **PWA installata (`https://openrilievo.it/` + `sw.js`):** mette in cache `index.html`, `app.html`, `candidatura.html`, `catalogo.html`, `guida-strumenti.html`, `guida-offline.html`, `manifest.webmanifest` e le quattro icone. Per un documento non memorizzato la guida di emergenza risponde con HTTP 503. Quando si è offline e si apre una pagina di documentazione mai visitata prima, il service worker mostra esplicitamente `guida-offline.html` (stato offline chiaro + guida minima), senza reindirizzare silenziosamente alla Home.
3. **Documentazione remota (`docs/manuale.html`, `evidenze.html`, `sperimenta-ente.html`, ecc.):** accessibile online e memorizzata in cache solo dopo la prima visita; offline non è garantita se mai aperta prima.

## 2. Flusso dati e servizi esterni opzionali (non usare la sola CSP come prova)
- **Elaborazione rilievo 2D/3D, 7.894 Comuni italiani, calcoli RAI/U/Uw/quantità, export IFC4X3/gbXML/DXF/PDF/JSON cifrato AES-256-GCM:** 100% locale sul dispositivo.
- **Servizi esterni opzionali (spenti di default, attivati solo su azione esplicita dell'utente):**
  - *Mappe territoriali on-demand (OSM / Esri Satellite / Catasto AdE WMS):* se l'utente preme «Attiva Mappa» dopo l'informativa preventiva, il browser richiede tessere immagine ai server terzi, trasmettendo loro indirizzo IP e riquadro geografico visualizzato (mai il file di rilievo).
  - *Dettatura vocale (Web Speech API):* disattivata di default; se attivata su consenso esplicito, il browser può inviare l'audio al servizio vocale del sistema/browser.
  - *Segnalazioni esterne:* l'invio via `mailto:` o l'apertura di una Issue su GitHub avvengono solo se l'utente clicca esplicitamente il relativo pulsante.
- **Whisper offline opzionale:** pagina separata; importa un pacchetto locale, elabora audio sul dispositivo senza connessione esterna, trasferisce soltanto la trascrizione da confermare nell’app. Non modifica da sola il progetto.
- **🏛️ Modalità PA (Zero Esterni):** attivabile dal Launcher o dal menu «Altro». Disabilita via codice mappe online, dettatura vocale cloud e link di segnalazione esterni, consentendo esclusivamente il lavoro 100% locale e l'esportazione di file locali.
- **GDPR (`publiccode.yml`):** il campo `it.conforme.gdpr` è lasciato a `false` fino a verifica documentata con il titolare del trattamento dell'ente adottante.

## Dati di pratica
La proprietà è facoltativa. Il salvataggio e le copie JSON possono contenere nominativo e indirizzo. Per prove o assistenza creare una pratica anonima. Nella pratica guidata l'indirizzo viene separato localmente dal Comune. La dettatura, se autorizzata, può inviare l'audio al servizio del sistema. Con l'attivazione esplicita, la cartografia comunica IP e inquadratura ai fornitori. Le pagine PDF sono lette nel dispositivo.

## Foto del quadro
La foto JPEG o PNG viene ridimensionata a massimo 1200 pixel sul lato lungo e ricodificata in JPEG nel browser. Il campo boardPhoto è incorporato nel progetto, anche nelle copie JSON. Prima di condividere rimuovere le immagini con dati identificativi. Le copie già create conservano la foto.
