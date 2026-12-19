const ORToolGroups=(()=>{
// I gruppi sono dati. Ogni strumento ha ID, nome breve, nome esteso, tasto, suggerimento.
const sets = [
 {id:'pointer',name:'Selezione e vista',items:[
 ['select','Selez.','Seleziona','V','Tocca un oggetto per selezionarlo. Con un doppio tocco apri le proprietà.'],
 ['zoomIn','Zoom +','Ingrandisci','+','Avvicina la vista del disegno.'],
 ['zoomOut','Zoom −','Riduci','−','Allontana la vista del disegno.'],
 ['fit','Centra','Centra tutto','C','Inquadra tutto il piano.'],
 ['snap','Agganci','Agganci magnetici','','Attiva o disattiva gli agganci alle pareti.']]},
 {id:'space',name:'Vani',items:[
 ['room','Vano','Vano con misure','N','Inserisci larghezza, profondità e altezza.'],
 ['rect','Rettang.','Disegna vano','R','Indica due angoli opposti sulla pianta.'],
 ['triangle','Diagonali','Fuori squadro','','Ricava la geometria usando lati e diagonali.'],
 ['close','Chiudi','Chiudi vano','','Cerca gli estremi liberi per completare un vano.']]},
 {id:'wall',name:'Muri',items:[
 ['wall','Muro','Muro singolo','M','Indica inizio e fine. Lo spessore iniziale è 30 cm.'],
 ['partition','Tramezzo','Tramezzo da 10 cm','T','Tocca due punti per tracciare un divisorio.'],
 ['chain','Catena','Muri concatenati','K','Indica i vertici in sequenza e conferma per finire.'],
 ['arc','Arco','Muro ad arco','A','Indica i due estremi, poi un punto sulla curva.'],
 ['boundary','Confine','Muro di confine','','Traccia un muro condiviso sul filo di confine.']]},
 {id:'access',name:'Aperture',items:[
 ['door','Porta','Porta interna','P','Tocca un tratto libero di muro per una porta da 80 cm.'],
 ['window','Finestra','Finestra','F','Inserisci una finestra ad anta singola da 80 cm.'],
 ['french','P. finestra','Portafinestra','','Tocca una parete per una portafinestra da 90 cm.'],
 ['tilt','Box','Basculante','','Indica una parete con almeno 2,50 m liberi.'],
 ['windows','Infissi','Catalogo infissi','','Scegli tipo di apertura e dimensioni dal catalogo.']]},
 {id:'things',name:'Arredi',items:[
 ['furniture','Arredi','Catalogo arredi','','Scegli un arredo dal catalogo.'],
 ['sofa','Divano','Divano a due posti','D','Indica il centro del divano sul pavimento.'],
 ['table','Tavolo','Tavolo','B','Indica un punto libero nel vano.']]},
 {id:'systems',name:'Impianti',items:[
 ['mep','Impianti','Catalogo impianti','','Apri i terminali e i componenti impiantistici.'],
 ['rad','Radiat.','Radiatore','H','Tocca un tratto libero della parete.'],
 ['fire','Sicurezza','Antincendio','','Apri il catalogo antincendio.']]}
];
const extras=[
 ['pdf','PDF','Carica PDF catastale','','Apri una planimetria come sfondo.'],
 ['structures','Strutture','Scale e strutture','','Apri scale, ascensori, pilastri e parapetti.'],
 ['fire','Sicurezza','Antincendio','','Apri il catalogo antincendio.'],
 ['ortho','Orto','Vincolo ortogonale','','Attiva o disattiva il tracciamento ortogonale.'],
 ['survey','Verifiche','Strumenti e verifiche','','Verifica vani e collegamenti.'],
 ['join','Unisci','Unisci pareti','','Scegli le pareti da unire.'],
 ['thermal','IFC','IFC spaziale','','Mostra i volumi degli ambienti.'],
 ['photo','Mesh','Mesh fotografica','','Attiva la superficie fotografica.'],
 ['bases','Basi','Basi dei muri','','Mostra le basi.'],
 ['save','Salva','Salva rilievo','','Salva sul dispositivo.'],
 ['calculate','Calcola','Calcola casa','','Apri il calcolo di pitture e pavimenti.'],
 ['guide','Guida','Guida alla barra','?','Rivedi la guida ai comandi.']
];
const tools=Object.fromEntries([...sets.flatMap(g=>g.items),...extras].map(([id,short,title,key,hint])=>[id,{id,short,title,key,hint}]));
const shapes={
 select:'M5 3 19 13 12 14 9 21Z M12 14l5 6',
 zoomIn:'M17 17l5 5M6 10h8m-4-4v8M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 zoomOut:'M17 17l5 5M6 10h8M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 snap:'M5 4v9a7 7 0 1 0 14 0V4h-5v9a2 2 0 1 1-4 0V4ZM6 9h3m6 0h3',
 room:'M9 20H3V4h18v16h-5M9 20v-6a6 6 0 0 1 6 6M9 4v5h5m5 1h2',
 rect:'M7 4h10M4 7v10M7 20h10m3-3V7M2 2h4v4H2zm16 0h4v4h-4zM2 18h4v4H2zm16 0h4v4h-4z',
 triangle:'M3 20V4l18 3-4 13ZM3 20 21 7m-13 9 2 2m4-8 2 2',
 close:'M21 5H3v15h18v-5m0-7v1m0 3v1M8 11l3 3 5-6',
 wall:'M2 6h20v12H2ZM2 12h20M8 6v6m8-6v6m-4 0v6',
 partition:'M3 8h18v8H3ZM7 8v8m5-8v8m5-8v8',
 chain:'M6 19H4v-7m0-4V5h13m2 2v10M2 8h4v4H2zm15-5h4v4h-4zm0 14h4v4h-4zM7 19h6',
 arc:'M3 18A12 12 0 0 1 21 6M7 19A8 8 0 0 1 19 10M3 18l4 1M21 6l-2 4',
 boundary:'M3 6h18v5H3zM2 16h4m4 0h1m4 0h7',
 door:'M3 20h18M5 20V4h14v16M5 4l10 3v13M12 13h.35',
 window:'M3 4h18v16H3ZM12 4v16M7 11 9 9m6 3 3-3M2 21h20',
 french:'M3 21V3h18v18M12 3v18M3 17h18M9 12v2m6-2v2',
 tilt:'M3 21V4h18v17M6 7h12M6 11h12M6 15h12M9 19h6',
 windows:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
 sofa:'M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M6 15v-3a2 2 0 0 0-4 0v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v3ZM12 5v9M5 19v2m14-2v2',
 table:'M2 8h20v4H2zM5 12v8m14-8v8M8 7V4h8v3',
 rad:'M4 5h16v13H4ZM8 5v13m4-13v13m4-13v13M1 7h3m16 9h3M7 18v2m10-2v2',
 furniture:'M4 3h16v16H4zm8 0v16M9 10v3m6-3v3M6 19v2m12-2v2',
 mep:'M14 2 4 14h7l-1 8 10-12h-7Z',
 back:'M8 5 3 10l5 5M3 10h10q7 0 7 8',
 again:'m16 5 5 5-5 5m5-5H11q-7 0-7 8',
 guide:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9.3 9a2.8 2.8 0 1 1 4.1 2.45q-1.4.7-1.4 2.25M12 17h.1',
 more:'M5 12h.3m6.6 0h.3m6.6 0h.3',
 plan:'M3 3h18v18H3zM3 11h5m4 0h9M14 3v8m0 6v4',
 cube:'M12 2 22 7.5v10L12 23 2 17.5v-10ZM2 7.5 12 13l10-5.5M12 13v10',
 schedule:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
 layers:'M2 7 12 2l10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 marks:'M3 6v12M21 6v12M3 12h18M7 9l-3 3 3 3m10-6 3 3-3 3',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 info:'M5 2h10l4 4v16H5zM9 9h6M9 13h6M9 17h3',
 csv:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
 hide:'m6 9 6 6 6-6',open:'m6 15 6-6 6 6',x:'M6 6l12 12M6 18 18 6',
 four:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3zm11 0h7v7h-7Z',
 tick:'m4 12 5 5L20 6',forward:'M5 12h14M13 6l6 6-6 6',prev:'M19 12H5M11 6l-6 6 6 6',
 hold:'M8 13V6a1.65 1.65 0 0 1 3.3 0v5m0-2a1.6 1.6 0 0 1 3.2 0v2m0-1a1.6 1.6 0 0 1 3.2 0v2m0 0a1.6 1.6 0 0 1 3.2 0v3q0 6-5 7h-4q-3 0-5-3l-4-5q1-3 5-1M4 8A6 6 0 0 1 15 4'
};
shapes.all=shapes.layers;shapes.style=shapes.layers;shapes.undoall=shapes.select;
function icon(id){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(id==='more'?3.6:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[id]+'"/></svg>'}

Object.assign(shapes,{pdf:shapes.info,structures:shapes.cube,fire:shapes.mep,ortho:shapes.rect,survey:shapes.schedule,join:shapes.wall,thermal:shapes.cube,photo:shapes.layers,bases:shapes.wall,save:'M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-8h9v8',calculate:shapes.schedule});
return {sets,tools,icon};
})();
