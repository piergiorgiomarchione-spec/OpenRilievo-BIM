# OpenRilievo BIM — modulo vocale Whisper offline
**DICEMBRE 2026 · componente opzionale, separato dall’HTML CAD/BIM.**

## Uso
1. Estrai il kit `OpenRilievo_Whisper_Offline.zip`: contiene `voice-offline.html`, il pacchetto dati `Whisper_Base_Multilingual_INT8.orvoice` (102.924.643 byte, circa 103 MB), il manifesto SHA-256 e le licenze.
2. Apri `voice-offline.html` in Chrome/Edge. Su PC è verificata l’apertura da file locale (`file://`) senza rete. Puoi collocare il file accanto a `app.html` o all’HTML autonomo OpenRilievo: nella barra Comandi seleziona **Whisper offline**. Il browser apre il companion in una pagina distinta. Dal sito, apri il companion la prima volta con Internet per caricare la pagina; il modello si importa dal file locale. Non avviene alcun download automatico del modello.
3. Seleziona il file `.orvoice` dal dispositivo; il companion verifica gli SHA-256 dei singoli file prima dell’inferenza. Seleziona Italiano o English, registra un comando breve (max 20 s), oppure importa WAV/M4A/MP3/OGG/WEBM. Il microfono può non essere consentito quando Android/iOS apre un HTML tramite un gestore documenti: apri con il browser, oppure importa una registrazione audio locale. Se necessario copia manualmente il testo nella barra Comandi.
4. **Leggi e correggi sempre tutte le cifre, le unità e i codici di parete.** L’output di Whisper è una bozza modificabile, non una misura. Premi «Usa comando» per trasferirlo alla barra CAD; poi conferma con ▶ dopo verifica. Il companion non modifica la geometria. In Modalità PA il riconoscimento cloud resta disabilitato; testo e companion locale restano distinti dal cloud. Nessun dato di progetto è passato al companion.

## Architettura e privacy
OpenAI Whisper Base multilingue, conversione ONNX di `onnx-community/whisper-base`, revisione `27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c`, quantizzazione INT8 (`q8`). Transformers.js 3.7.6 e ONNX Runtime Web 1.22.0-dev.20250409-89f8206ba4, CPU WASM SIMD, un thread, senza WebGPU né server di inferenza. Tutti i pesi e il runtime provengono dal file importato con hash verificati. `allowRemoteModels=false`, `local_files_only=true`; CSP del companion vieta connessioni di rete (ammette esclusivamente URL `blob:` locali), mentre la CSP di app.html rimane invariata. Il modello non si installa nell’HTML principale e non si salva automaticamente nel browser. Ricaricando il companion si seleziona di nuovo il kit. L'HTML del companion è circa 1,18 MB.

Il modello è opzionale perché peso e memoria di esecuzione sono superiori all’app principale. Le prestazioni su smartphone fisico (RAM, durata, batteria, microfono e latenza) non sono state ancora misurate; il browser desktop con rete disabilitata è stato verificato.

## Verifica reale (audio sintetici generati localmente)
Confronto Tiny INT8 e Base INT8 nella stessa pagina `file://`, Chromium offline. Sono stati osservati esclusivamente richieste `file:` e `blob:`. Il modello Base è stato scelto per l’accuratezza comparativamente migliore sul comando italiano e su una seconda voce inglese più naturale; non è garanzia di precisione delle quote.

| Campione | Tiny, output grezzo | Base, output grezzo |
|---|---|---|
| IT: Crea una stanza quattro metri per tre metri (Piper) | `graun'astanza 4mm per 3mm` | `Crea una stanza 4 metri per 3 metri` |
| IT: finestra 140×160 cm, parete 1.1 (Piper) | `aggiungi una fine sta di 150cm per 160cm sulla pariette 1.1` | `aggiunji una finessa di 140 cm per 60 cm sulla parete 1.1` |
| EN: Create a room four by three metres (Flite) | `Create room for by three meters.` | `Create room for by 3 members` |
| EN: Create a room four meters by three meters (Piper naturale) | non provato | `Create room 4 meters by 3 meters.` |

Il caso finestra non è superato: **la quota 160 è diventata 60**. Non correggere automaticamente 60 in 160 (potrebbe essere una misura reale). Il parser rifiuta input ambigui e unità non supportate, ad esempio millimetri erroneamente trascritti, ma non può sapere se un numero valido è stato pronunciato correttamente. Per questo la trascrizione Whisper è sempre una bozza da confermare, senza mutazioni automatiche. I casi IT/EN di parser e Web Speech simulato sono verificati da `tests/audio26.mjs`; i test non costituiscono una misura di accuratezza acustica su S24/iPhone.

## Riproduzione dei file
Da una copia del repository, il comando `python3 scripts/package-whisper-offline.py OUTPUT_DIR` scarica gli asset della revisione fissata, confronta dimensioni e SHA-256 con il manifesto, ricostruisce il companion e crea il kit opzionale (richiede Python 3 e curl; Internet solo per preparare il kit). Non modifica i file del rilievo.

Il sorgente dell’interfaccia companion è `src/VoiceOfflineCompanion.js`, il generatore è `scripts/build-whisper-offline.py`. Per ricostruire il kit, prepara una cartella asset con `REV` contenente la revisione sopra, `model/` con i file elencati nel manifesto (compresi `onnx/encoder_model_quantized.onnx`, `onnx/decoder_model_merged_quantized.onnx`) ottenuti dalla revisione immutabile https://huggingface.co/onnx-community/whisper-base/tree/27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c ; `package/dist/` dal pacchetto npm https://registry.npmjs.org/@huggingface/transformers/-/transformers-3.7.6.tgz . Esegui:

```sh
python3 scripts/build-whisper-offline.py ASSET_DIR OUTPUT_DIR
```

Confronta `MANIFEST_VOICE_SHA256.json` con quello pubblicato e conserva la verifica integrale. Test opzionale dell'inferenza, con Playwright e Chromium installati; indicare un file audio sintetico o autorizzato:

```sh
OR_WHISPER_PACK=/percorso/Whisper_Base_Multilingual_INT8.orvoice OR_WHISPER_AUDIO=/percorso/comando.wav OR_WHISPER_LANG=it node tests/voice-offline.mjs
```

Sorgenti e licenze: OpenAI Whisper (MIT, https://github.com/openai/whisper), Transformers.js (Apache-2.0, https://github.com/huggingface/transformers.js), ONNX Runtime (MIT, https://github.com/microsoft/onnxruntime). Licenze e avvisi inclusi in `docs/whisper-licenses/`.
