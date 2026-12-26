# Comandi tecnici di rilievo · v1.0.28 · DICEMBRE 2026

Il vocabolario CAD è locale: interpreta sia i comandi **digitati**, sia il testo riconosciuto dal browser o dal companion Whisper. L'interpretazione semantica è distinta dalla trascrizione acustica: non viene cambiato il modello Whisper Base multilingue INT8 e non è dimostrato un nuovo tasso di accuratezza della voce.

## Italiano (esempi verificati in Chromium offline)

| Operazione | Comando |
|---|---|
| Vano con due quote | Realizza locale larghezza quattro metri e profondità tre metri |
| Destinazione | Mi disegni una camera da letto quattro metri per tre metri |
| Cucina come vano | Crea cucina 4x3 |
| Vano adiacente con muro comune | Aggiungi vano attiguo alla parete uno punto uno profondità due metri |
| Tramezzo | Disegna muro divisorio lungo tre metri e venti centimetri nord |
| Muratura esterna | Rileva muratura perimetrale 345 centimetri est |
| Lunghezza e spessore totale | Disegna parete divisoria lungo 4 metri spessore 12 centimetri |
| Spessore esistente | Spessore parete 1.1 0,25 |
| Porta di ingresso | Posiziona portoncino blindato larghezza 90 centimetri altezza 210 centimetri su parete numero uno punto uno distanza sx 50 centimetri |
| Finestra con davanzale | Inserisci finestra a ribalta larga 80 centimetri alta 70 centimetri sulla parete codice uno punto due quota davanzale 140 centimetri |
| Porta scorrevole | Aggiungi porta a scrigno 90x210 su parete 1.1 75 cm da destra |
| Modifica apertura | Modifica P1 larghezza 100 cm |
| Arredo nel vano | Inserisci tavolo tondo in vano 1 |
| Quadro elettrico | Posiziona centralino elettrico 12 moduli sulla parete 1.1 |
| Radiatore | Aggiungi radiatore in ghisa 10 elementi su parete 1.2 |
| Fancoil | Installa ventilconvettore 3,5 kW su parete 1.3 |
| Split | Aggiungi split dodici mila BTU su parete 1.4 |
| Presa | Inserisci presa di corrente 504 su parete 1.1 distanza sx 60 cm quota 30 cm |
| Caldaia | Aggiungi caldaia 28 kW su parete 1.4 |

Specificare l'unità di misura per le quote non standard. Le distanze sx/dx sono riferite ai due estremi della parete secondo il suo verso; per gli impianti la distanza è riferita al centro dell'elemento. Una parete esistente va indicata con il codice del piano attivo. I tipi e gli ingombri degli oggetti provengono dal catalogo, se non si specificano misure supportate.

## English

| Operation | Command |
|---|---|
| Room dimensions | Sketch bedroom width four metres and depth three metres |
| Patio door | Add patio door width 90 centimetres and height 210 centimetres on wall 1 point 1 |
| Outlet | Install a power socket on wall one point two |
| Distribution board | Place a consumer unit with twelve modules on wall one point three |
| Radiator | Add radiator with ten sections on wall one point four |
| Adjacent room | Add room two metres deep on wall one point two |
| Wall code with suffix | Add emergency light on wall one point twelve letter a |

## Controlli

- Una quota incompleta, un riferimento inesistente/ambiguo o un comando con numeri in conflitto non modifica la geometria. Non viene scelto arbitrariamente il primo muro. Anche misure fuori intervallo, richieste multiple, dimensioni di arredo non supportate e collocazioni fuori parete vengono rifiutate.
- Un'apertura aggiunta senza quote esplicite rimane predefinita/da verificare; larghezza e altezza digitate o confermate con ▶ vengono registrate come misure. La dettatura browser eseguita automaticamente conserva lo stato da verificare.
- La trascrizione Whisper resta modificabile e viene trasferita alla barra; nessuna modifica automatica. Se una cifra è riconosciuta erroneamente ma rimane plausibile, il parser non può dedurre quella pronunciata: controllarla prima di eseguire.
- Non sono stati verificati latenza, microfono fisico o accuratezza di trascrizione su Android. Il modulo Whisper resta invariato; il test `tests/voice28.mjs` controlla sintassi tecnica, esiti geometrici, conflitti e rete disabilitata su viewport desktop/mobile, non un tasso ASR su registrazioni reali.
