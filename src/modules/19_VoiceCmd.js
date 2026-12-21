const VoiceCmd = (() => {
  let recog = null, listening = false, cloudVoiceAllowed = false;
  const SpeechRec = (typeof window !== "undefined") ? (window.SpeechRecognition || window.webkitSpeechRecognition || null) : null;

  const IT_SMALL = {
    "zero": 0, "uno": 1, "un": 1, "una": 1, "due": 2, "tre": 3, "quattro": 4, "cinque": 5,
    "sei": 6, "sette": 7, "otto": 8, "nove": 9, "dieci": 10, "undici": 11, "dodici": 12,
    "tredici": 13, "quattordici": 14, "quindici": 15, "sedici": 16, "diciassette": 17,
    "diciotto": 18, "diciannove": 19
  };
  const IT_TENS = {
    "venti": 20, "trenta": 30, "quaranta": 40, "cinquanta": 50,
    "sessanta": 60, "settanta": 70, "ottanta": 80, "novanta": 90
  };
  const IT_UNITS = { ...IT_SMALL, ...IT_TENS, "cento": 100, "mille": 1000 };

  function parseItalianNumberWord(word) {
    if (!word) return NaN;
    let w = String(word).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!/^[a-z]+$/.test(w)) return NaN;
    if (w === "un" || w === "una") return NaN;
    if (Object.prototype.hasOwnProperty.call(IT_SMALL, w)) return IT_SMALL[w];
    if (Object.prototype.hasOwnProperty.call(IT_TENS, w)) return IT_TENS[w];
    if (w === "cento") return 100;
    if (w === "mille") return 1000;
    let total = 0, rest = w;
    const mMil = rest.match(/^(.*)mila(.*)$/);
    if (mMil) {
      const pre = mMil[1] ? parseItalianNumberWord(mMil[1]) : 1;
      if (!Number.isFinite(pre) || pre < 1) return NaN;
      total += pre * 1000;
      rest = mMil[2];
      if (!rest) return total;
    } else if (rest.startsWith("mille")) {
      total += 1000;
      rest = rest.slice(5);
      if (!rest) return total;
    }
    const mCen = rest.match(/^(.*)cento(.*)$/);
    if (mCen) {
      const pre = mCen[1] ? (mCen[1] === "un" ? 1 : parseItalianNumberWord(mCen[1])) : 1;
      if (!Number.isFinite(pre) || pre < 1 || pre > 9) return NaN;
      total += pre * 100;
      rest = mCen[2];
      if (!rest) return total;
    }
    if (Object.prototype.hasOwnProperty.call(IT_SMALL, rest) && rest !== "un" && rest !== "una") return total + IT_SMALL[rest];
    if (Object.prototype.hasOwnProperty.call(IT_TENS, rest)) return total + IT_TENS[rest];
    for (const [tk, tv] of Object.entries(IT_TENS)) {
      const stem = tk.slice(0, -1);
      if (rest.startsWith(tk)) {
        const u = rest.slice(tk.length);
        if (Object.prototype.hasOwnProperty.call(IT_SMALL, u) && IT_SMALL[u] >= 1 && IT_SMALL[u] <= 9) return total + tv + IT_SMALL[u];
      } else if (rest.startsWith(stem)) {
        const u = rest.slice(stem.length);
        if (u === "uno" || u === "otto") return total + tv + IT_SMALL[u];
      }
    }
    return NaN;
  }

  function parseSpokenNumberToken(tok) {
    if (tok === undefined || tok === null) return NaN;
    const t = String(tok).trim().toLowerCase();
    const wv = parseItalianNumberWord(t);
    if (Number.isFinite(wv)) return wv;
    return parseFloat(t.replace(",", "."));
  }

  function normalizeSpokenItalian(raw) {
    let s = String(raw || "").toLowerCase().trim();
    s = s.replace(/[’'`]/g, "'");
    s = s.replace(/\bparede\b/g,"parete");
    s = s.replace(/\bvirgola\b/g, ",");
    s = s.replace(/\bun\s+(metr[io]|cm|centimetr[io]|battent[ei]|ant[ae])\b/g, "1 $1");
    s = s.replace(/\buna\s+(ant[ae])\b/g, "1 $1");
    s = s.replace(/[a-zàèéìòù]+/g, (tok) => {
      const v = parseItalianNumberWord(tok);
      return Number.isFinite(v) ? String(v) : tok;
    });
    s = s.replace(/(\d)\s+punto\s+(?=\d)/g,"$1.");
    s = s.replace(/(\d)\s*,\s*(\d)/g, "$1,$2");
    s = s.replace(/(\d)\s*\.\s*(\d)/g, "$1.$2");
    s = s.replace(/(\d+)\s*(?:metr[io]|m)?\s+e\s+mezz[oa]\b/g, (_, a) => `${a}.50 m`);
    s = s.replace(/\b(\d+)\s*(?:metr[io]|m)\s*(?:e\s*)?(\d{1,2})\s*(?:cm|centimetr[io])\b/g, (_, a, b) => `${a}.${b.padStart(2, "0")} m`);
    s = s.replace(/\b(\d+)\s*(?:metr[io]|m)\s+e\s+(\d{1,2})\b(?!\s*(?:cm|centimetr[io]|metr[io]|m)\b)/g, (_, a, b) => `${a}.${b.padStart(2, "0")} m`);
    s = s.replace(/\bper\b/g, "x").replace(/[×*∗]/g, "x");
    return s;
  }

  function toMeters(valStr, forceCmThreshold = 25, explicitUnit = "") {
    const n = parseSpokenNumberToken(valStr);
    if (!Number.isFinite(n)) return 0;
    if (explicitUnit === "cm") return +(n / 100).toFixed(3);
    if (explicitUnit === "m") return +n.toFixed(3);
    return n >= forceCmThreshold ? +(n / 100).toFixed(3) : +n.toFixed(3);
  }

  // Extract the pair before interpreting an optional room number.
  function dimensionPair(s, threshold) {
    const m = s.match(/(\d+(?:[.,]\d+)?)\s*(centimetr[io]|cm|metr[io]|m)?\s*x\s*(\d+(?:[.,]\d+)?)\s*(centimetr[io]|cm|metr[io]|m)?\b/);
    if (!m) return null;
    const unit = u => u ? (u.startsWith("c") ? "cm" : "m") : "";
    const a = unit(m[2]), b = unit(m[4]);
    return { text: m[0], width: toMeters(m[1], threshold, a || b), height: toMeters(m[3], threshold, b || a) };
  }

  function showCommand(input, text) {
    if (!input) return;
    input.value = text;
    if (typeof input.setSelectionRange === "function") input.setSelectionRange(text.length, text.length);
    input.scrollLeft = input.scrollWidth;
  }

  function parseStrictMeasure(segment, forceCmThreshold = 25) {
    const seg = String(segment || "").trim();
    if (/\d\s*[,\.]{2,}\s*\d|\d+[,\.]\d+[,\.]\d+/.test(seg)) {
      return { ok: false, reason: "malformed_separator", raw: seg };
    }
    if (/\b\d+\s*(?:metr[io]|m)\s*(?:e\s*)?\d{3,}\s*(?:cm|centimetr[io])?\b/.test(seg)) {
      return { ok: false, reason: "mixed_cm_overflow", raw: seg };
    }
    const matches = [...seg.matchAll(/(\d+(?:[,\.]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?\b/g)];
    if (!matches.length) return { ok: true, found: false, value: null };
    if (matches.length > 1) {
      return { ok: false, reason: "unresolved_numeric_tokens", tokens: matches.map(m => m[0].trim()), raw: seg };
    }
    const m = matches[0];
    const unitRaw = m[2] || "";
    const unit = unitRaw.startsWith("c") ? "cm" : (unitRaw ? "m" : "");
    const afterIdx = m.index + m[0].length;
    if (/^[,\.]/.test(seg.slice(afterIdx).trim()) || (m.index > 0 && /[,\.]$/.test(seg.slice(0, m.index).trim()))) {
      return { ok: false, reason: "dangling_separator", raw: seg };
    }
    const residue = (seg.slice(0, m.index) + " " + seg.slice(afterIdx)).trim();
    if (/\b(mezz[oa]|virgola|punto|cm|centimetr[io]|metr[io])\b/.test(residue)) {
      return { ok: false, reason: "unresolved_unit_or_word", residue, raw: seg };
    }
    const val = toMeters(m[1], forceCmThreshold, unit);
    if (!Number.isFinite(val) || val <= 0) return { ok: false, reason: "non_positive", raw: seg };
    return { ok: true, found: true, value: val, unit, matchedText: m[0].trim() };
  }

  function rejectUnresolvedPreview(rawTxt, detail) {
    const input = (typeof document !== "undefined") ? document.getElementById("cmdInput") : null;
    showCommand(input, rawTxt);
    Utils.toast(`⚠️ Misura incompleta o ambigua («${rawTxt}»): nessuna modifica applicata. Correggi l'anteprima e premi ▶`, 4200);
    return { ok: false, reason: "unresolved_measure", detail, preview: rawTxt };
  }

  function isNegatedCommand(s) {
    return /^(?:non\s+|mai\s+|evita\s+di\s+|senza\s+|annulla\s+modifica\b)/.test(s) ||
           /\bnon\s+(?:modificare|cambiare|disegnare|creare|aggiungere|inserire|eliminare|cancellare|ruotare|spostare|impostare)\b/.test(s);
  }

  function findWallByCode(txt, allowDefault = true) {
    const st = ProjectStore.state;
    const named=Array.from(txt.matchAll(/\b(?:parete|parede|muro|su|sulla|sul)\s+(?:numero\s+)?(\d+)(?:\s*[.,]\s*|\s+)(\d+)([a-z]+|\s+(?:lettera\s+)?[a-z]\b(?!\s*\d+(?![\d.,]*\s*x)))?\b/gi));
    if(named.length>1)return {wall:null,missingCode:"multipla",ambiguous:true,explicit:true};
    const m=named[0];
    if (m) {
      const suffix=(m[3]||"").trim().replace(/^lettera\s+/i,"").toLowerCase();
      const target = m[1]+"."+m[2]+suffix;
      const hits = (st.walls || []).filter(w => String(w.wallCode || "").trim().toLowerCase() === target);
      if (hits.length === 1) return { wall: hits[0], missingCode: null, ambiguous: false, explicit: true };
      if (hits.length > 1) return { wall: null, missingCode: `Parete ${target} ambigua (${hits.length} corrispondenze)`, ambiguous: true, explicit: true };
      return { wall: null, missingCode: target, ambiguous: false, explicit: true };
    }
    const mSingle = txt.match(/(?:parete|muro)\s+(\d+)\b(?!\s*(?:cm|centimetr[io]|metr[io]|m|x)\b)/i);
    if (mSingle && !/(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|il\s+|la\s+)?(?:muro|parete)/.test(txt)) {
      const code = mSingle[1];
      const hits = (st.walls || []).filter(w => String(w.wallCode || "") === code);
      if (hits.length === 1) return { wall: hits[0], missingCode: null, ambiguous: false, explicit: true };
      return { wall: null, missingCode: code, ambiguous: hits.length > 1, explicit: true };
    }
    const sel = ProjectStore.selected;
    if (sel && (sel.type === "wall" || sel.type === "wall_endpoint")) return { wall: ProjectStore.getWallById(sel.id), missingCode: null, ambiguous: false, explicit: false };
    return { wall: allowDefault ? (st.walls[0] || null) : null, missingCode: null, ambiguous: false, explicit: false };
  }

  function findRoomByQuery(s, allowFallback = true) {
    const st = ProjectStore.state;
    const rooms = st.rooms || [];
    const mNum = s.match(/(?:vano|stanza|locale)\s+0*(\d+)\b/);
    if (mNum) {
      const n = parseInt(mNum[1], 10);
      const pad = `VANO ${String(n).padStart(2, "0")}`;
      const matches = rooms.filter(r => {
        const c = String(r.code || "").trim().toUpperCase();
        if (c === pad || c === `VANO ${n}`) return true;
        const mc = c.match(/^VANO\s*0*(\d+)$/);
        return !!(mc && parseInt(mc[1], 10) === n);
      });
      if (matches.length === 1) return { room: matches[0], explicit: true, ambiguous: false, missingLabel: null };
      if (matches.length > 1) return { room: null, explicit: true, ambiguous: true, missingLabel: `Più vani con codice ${pad} presenti: specifica univocamente` };
      return { room: null, explicit: true, ambiguous: false, missingLabel: `Vano ${String(n).padStart(2, "0")} non presente sul piano attivo` };
    }
    const useKeys = ["soggiorno", "cucina", "bagno", "camera", "studio", "disimpegno", "corridoio", "balcone", "ingresso", "ripostiglio", "terrazzo"];
    for (const uk of useKeys) {
      if (new RegExp(`\\b${uk}\\b`).test(s)) {
        const matches = rooms.filter(r => String(r.use || "").toLowerCase().includes(uk));
        if (matches.length === 1) return { room: matches[0], explicit: true, ambiguous: false, missingLabel: null };
        if (matches.length > 1) return { room: null, explicit: true, ambiguous: true, missingLabel: `Più vani "${uk}" presenti: indica il numero (es. Vano 1)` };
        return { room: null, explicit: true, ambiguous: false, missingLabel: `Vano "${uk}" non trovato` };
      }
    }
    if (!allowFallback) return { room: null, explicit: false, ambiguous: false, missingLabel: null };
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") return { room: rooms.find(r => r.id === sel.id) || null, explicit: false, ambiguous: false, missingLabel: null };
    return { room: rooms[rooms.length - 1] || null, explicit: false, ambiguous: false, missingLabel: null };
  }

  function findOpeningByCode(s) {
    const st = ProjectStore.state;
    const m = s.match(/\b(pf|p|f|a)\s*0*(\d+)\b/i);
    if (!m) return { opening: null, explicit: false, missingCode: null, ambiguous: false };
    const code = `${m[1].toUpperCase()}${m[2]}`;
    const hits = (st.openings || []).filter(o => String(o.code || "").toUpperCase() === code);
    if (hits.length === 1) return { opening: hits[0], explicit: true, missingCode: null, ambiguous: false };
    if (hits.length > 1) return { opening: null, explicit: true, missingCode: `Apertura ${code} ambigua (${hits.length} corrispondenze)`, ambiguous: true };
    return { opening: null, explicit: true, missingCode: code, ambiguous: false };
  }

  function getActiveRoomCenter() {
    const st = ProjectStore.state;
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") {
      const sRm = (st.rooms || []).find(r => r.id === sel.id);
      if (sRm) { const m = Utils.polygonMetrics(sRm.poly); return { cx: m.cx, cy: m.cy, rm: sRm }; }
    }
    if (st.rooms && st.rooms.length) {
      const rm = st.rooms[st.rooms.length - 1];
      const m = Utils.polygonMetrics(rm.poly);
      return { cx: m.cx, cy: m.cy, rm };
    }
    return { cx: st.station360.x, cy: st.station360.y, rm: null };
  }

  function run(rawText, opts = {}) {
    const input = (typeof document !== "undefined") ? document.getElementById("cmdInput") : null;
    const txt = (rawText !== undefined ? rawText : (input ? input.value : "")).trim();
    if (!txt) return { ok: false, reason: "empty" };
    showCommand(input, txt);
    const s = normalizeSpokenItalian(txt);
    const owner=txt.match(/^(?:(?:imposta|inserisci|registra)\s+)?propriet(?:à|a[’']?)\s*:?\s+(.+)$/i);
    if(owner){
      const name=owner[1].trim().replace(/[.,]$/,"").trim();
      if(!name||name.length>180){Utils.toast("Controlla il nominativo (massimo 180 caratteri)");return {ok:false,reason:"owner_invalid"}}
      ProjectStore.snapshot();
      const state=ProjectStore.state;
      state.practice={...state.practice,owner:name};
      ProjectStore.emit("practice");Utils.toast("Proprietà salvata nei dati progetto");
      return {ok:true,intent:"owner"};
    }
    if(/contro\s*soffitto/i.test(txt))return Desktop12.voice(s,findRoomByQuery);
    const st = ProjectStore.state;

    if (isNegatedCommand(s)) {
      Utils.toast("ℹ️ Comando negato rilevato: nessuna modifica applicata al rilievo.", 2600);
      return { ok: false, reason: "negated" };
    }

    if(ProjectStore.wallsLocked&&/\b(mur[oi]|tramezz[oi]|pareti|stanza|vano|camera|soggiorno|locale|autorimessa|lunghezza|spessore|altezza appartamento)\b/.test(s)&&!/\b(porta|finestra|presa|luce|pulsante|termosifone|interruttore|seleziona)\b/.test(s)){
      Utils.toast("Muri bloccati. Sblocca prima di modificare la geometria.");return {ok:false,reason:"walls_locked"};
    }
    const catalog=s.match(/^(?:inserisci )?catalogo (\d{1,3})[.!]?$/);
    if(catalog){
      let n=Number(catalog[1]);
      for(const [key,families] of Object.entries(BIM_CATALOG)){
        for(const [i,f] of families.entries()){
          for(const [j,item] of f.variants.entries()){
            if(item.id==="bath170" ? Number(catalog[1])!==88 : --n!==0)continue;
            if((key==="infissi"||((key==="impianti"||key==="antincendio")&&!item.ceiling))&&!st.walls.length){
              Utils.toast("Disegna e seleziona prima la parete.");return {ok:false,reason:"no_wall"};
            }
            if(key==="infissi"){
              const w=findWallByCode("").wall;
              if(!w||item.width>Utils.wallVec(w).len-.1||(item.height+(item.zElevation||0)>w.height)){
                Utils.toast("Controlla le dimensioni della parete.");return {ok:false,reason:"span"};
              }
            }
            UI.insertCatalogVariant(key,i,j);return {ok:true,intent:"catalog",variant:item.id};
          }
        }
      }
      Utils.toast("Numero di catalogo non disponibile.");return {ok:false,reason:"catalog"};
    }
    if (/^(annulla|undo|indietro)\b/.test(s)) { ProjectStore.undo(); return { ok: true, intent: "undo" }; }
    if (/^(ripeti|redo)\b/.test(s)) { ProjectStore.redo(); return { ok: true, intent: "redo" }; }
    if (/(passa|vai|apri|vista).*(3d|studio)/.test(s)) { const b = document.querySelector('[data-tab="view3d"]'); if (b) b.click(); Utils.toast("Vista 3D Studio"); return { ok: true, intent: "tab_3d" }; }
    if (/(passa|vai|apri|vista).*(2d|plan)/.test(s)) { const b = document.querySelector('[data-tab="plan2d"]'); if (b) b.click(); Utils.toast("Vista Plan 2D"); return { ok: true, intent: "tab_2d" }; }
    if (/(passa|vai|apri|vista).*(abach|tabell)/.test(s)) { const b = document.querySelector('[data-tab="schedules"]'); if (b) b.click(); Utils.toast("Vista Abachi"); return { ok: true, intent: "tab_sched" }; }
    if (/(nuovo rilievo|cancella tutto|azzera)/.test(s)) { ProjectStore.clearAllForNewSurvey(); return { ok: true, intent: "new" }; }
    if (/(centra|inquadra)/.test(s)) { if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView(); return { ok: true, intent: "fit" }; }
    if (/(chiudi\s+(?:vano|stanza|muro|perimetro)|ricostruisci\s+muro)/.test(s)) { ProjectStore.previewCloseRoom(); return { ok: true, intent: "close_room" }; }
    if (/(calcola\s+casa|calcola\s+pittura|misura\s+casa|controllo\s+e\s+gestione)/.test(s)) { if (typeof UI !== "undefined" && UI.openMisuraCasa) UI.openMisuraCasa(); return { ok: true, intent: "misura_casa" }; }
    if (/(controlla\s+sopralluogo|prima\s+di\s+lasciare)/.test(s)) { if (typeof ControlManage !== "undefined" && ControlManage.openSiteChecklist) ControlManage.openSiteChecklist(); return { ok: true, intent: "site_check" }; }
    if (/^(salva|salva rilievo|salva progetto)\b/.test(s)) { ProjectStore.saveNow(true); return { ok: true, intent: "save" }; }
    if (/(esporta|scarica).*(ifc\s*termic|termic)/.test(s)) { Exporters.downloadIFC4Thermal(); return { ok: true, intent: "exp_ifc4t" }; }
    if (/(esporta|scarica).*ifc/.test(s)) { Exporters.downloadIFC4X3(); return { ok: true, intent: "exp_ifc4x3" }; }
    if (/(esporta|scarica).*dxf/.test(s)) { Exporters.downloadDXF(); return { ok: true, intent: "exp_dxf" }; }
    if (/(esporta|scarica).*gbxml/.test(s)) { Exporters.downloadGbXML(); return { ok: true, intent: "exp_gbxml" }; }
    if (/(stampa|esporta).*(pdf|tavola)/.test(s)) { Exporters.printPDFSheet(); return { ok: true, intent: "print_pdf" }; }

    if (/(apri|mostra).*foto\s+parete/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (!wRes.wall) { Utils.toast("⚠️ Seleziona o indica una parete (es. Apri foto parete 1.2)"); return { ok: false, reason: "wall_missing" }; }
      if (typeof WallPhoto !== "undefined") WallPhoto.open(wRes.wall.id);
      return { ok: true, intent: "wall_photo" };
    }

    if (/^(ruota|gira)\b/.test(s) && !/\bnord\b/.test(s)) {
      const mDeg = s.match(/(-?\d+)/);
      const deg = mDeg ? parseInt(mDeg[1], 10) : 90;
      ProjectStore.rotateSelectedBy(deg);
      return { ok: true, intent: "rotate" };
    }
    if (/^(specchia|ribalta|inverti)\b/.test(s)) {
      ProjectStore.mirrorSelected();
      return { ok: true, intent: "mirror" };
    }
    if (/^(elimina|cancella|rimuovi)\b/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.explicit && wRes.wall) {
        ProjectStore.setSelected({ type: "wall", id: wRes.wall.id }, false);
        ProjectStore.deleteSelected();
        return { ok: true, intent: "delete_wall" };
      }
      if (ProjectStore.selected) { ProjectStore.deleteSelected(); return { ok: true, intent: "delete_sel" }; }
      Utils.toast("⚠️ Seleziona un elemento o indica una parete (es. Cancella parete 1.2)");
      return { ok: false, reason: "nothing_selected" };
    }

    if (/(imposta|cambia|seleziona)?\s*(comune|citta|città|localita|località)\s+([a-zàèéìòù'\s]{2,})/.test(s)) {
      const mC = s.match(/(?:comune|citta|città|localita|località)\s+(?:di\s+)?([a-zàèéìòù'\s]{2,})/);
      const direct=txt.match(/^(?:(?:imposta|cambia|seleziona)\s+)?comune\s+(?:di\s+)?(.+)$/i);
      const q = direct ? direct[1].trim().replace(/[.,]$/,"").replace(/[()]/g,"") : mC ? mC[1].trim() : "";
      const choices = SiteClimate.matchedComuni(q);
      if (choices.length > 1) {
        Utils.toast("Comune omonimo. Specifica anche la provincia (" + choices.map(c=>c[1]).join(", ") + ").", 4500);
        return {ok:false, reason:"ambiguous_site"};
      }
      const hit = SiteClimate.findComune ? SiteClimate.findComune(q) : null;
      if (!hit) { Utils.toast(`⚠️ Comune "${q}" non trovato nei ${SiteClimate.COMUNI_COUNT || 7894} Comuni italiani offline.`); return { ok: false, reason: "site_missing" }; }
      ProjectStore.snapshot();
      st.site = {
        indirizzo:st.practice?.address||st.site?.indirizzo||"", comune: hit[0], prov: hit[1], cap: hit[13].length===1?hit[2]:"", belfiore: hit[3] || "",
        lat: hit[4], lon: hit[5], alt: hit[6], zona: hit[7], gg: hit[8], tEst: hit[9]
      };
      ProjectStore.emit("voice_site");
      Utils.toast(`📍 Comune impostato: ${hit[0]} (${hit[1]}) • CAP ${st.site.cap} • Zona ${hit[7]} • ${hit[8]??"N/D"} GG • T est. ${hit[9]??"N/D"}`, 2800);
      return { ok: true, intent: "site" };
    }

    const isWallDrawIntent = /(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|il\s+|la\s+)?(muro|parete|tramezzo)/.test(s);
    if (!isWallDrawIntent && /(?:(?:imposta|ruota|metti|orienta|porta)\s+(?:il\s+)?nord\b|^nord\s+(?:a\s+)?(?:\d|est|ovest|sud|alto|basso|destra|sinistra))/.test(s)) {
      let deg = null;
      const mD = s.match(/(\d+(?:[\.,]\d+)?)\s*(?:grad[io]?|°)?/);
      if (mD) deg = ((parseFloat(mD[1].replace(",", ".")) % 360) + 360) % 360;
      else if (/\b(destra|est)\b/.test(s)) deg = 90;
      else if (/\b(basso|giu|giù|sud)\b/.test(s)) deg = 180;
      else if (/\b(sinistra|ovest)\b/.test(s)) deg = 270;
      else if (/\b(alto|su)\b/.test(s)) deg = 0;
      if (deg !== null) {
        ProjectStore.snapshot();
        st.northDeg = Math.round(deg);
        st.northConfirmed = true;
        ProjectStore.emit("voice_north");
        Utils.toast(`🧭 Nord impostato a ${st.northDeg}° (confermato)`);
        return { ok: true, intent: "north", deg: st.northDeg };
      }
    }
    if (/(aggiungi|crea|nuovo)\s+piano(\s+superiore)?/.test(s)) {
      ProjectStore.addFloor();
      return { ok: true, intent: "add_floor" };
    }
    if (/(vai|passa|sposta).*\bpiano\b/.test(s)) {
      const fls = ProjectStore.getAllFloorsData();
      const n=s.match(/\bpiano\s+([+-]?\d+)\b/);
      const idx=/\b(terra|pt)\b/.test(s)?0:n?Number(n[1]):null;
      const code=s.split(/\bpiano\s+/).at(-1).trim().toUpperCase();
      const ordered=fls.slice().sort((a,b)=>a.elevation-b.elevation);
      const ground=ordered.findIndex(f=>Math.abs(f.elevation)<.001);
      const target=fls.find(f=>f.code?.toUpperCase()===code)||
        (idx===null?null:fls.find(f=>f.code?.toUpperCase()===(idx===0?'PT':'P'+idx))||ordered[Math.max(0,ground)+idx]);
      if(target){ProjectStore.switchFloor(target.id);return {ok:true,intent:'switch_floor'}}
      return {ok:false,reason:'floor_not_found'};
    }

    if (/^(?:imposta\s+)?filo\s+(interno|int|asse|centrale|esterno|est)\b/.test(s)) {
      const ref = /asse|central/.test(s) ? "center" : (/estern|\best\b/.test(s) ? "outer" : "inner");
      const lbl = { inner: "Filo Interno", center: "Asse Centrale", outer: "Filo Esterno" }[ref];
      const wRes = findWallByCode(s, false);
      if (wRes.wall) {
        ProjectStore.snapshot();
        ProjectStore.setWallReferenceLine(wRes.wall.id, ref, true);
        ProjectStore.emit("voice_refline");
        Utils.toast(`📏 ${lbl} applicato a parete ${wRes.wall.wallCode || ""}`);
      } else {
        const pill = document.querySelector(`#wpRefPills [data-wref="${ref}"]`);
        if (pill) pill.click();
        Utils.toast(`📏 ${lbl} impostato per i prossimi muri`);
      }
      return { ok: true, intent: "refline" };
    }

    if (/(?:imposta\s+|cambia\s+|porta\s+)?(?:l['’])?altezza\b/.test(s) && !/(porta|finestra|apertura|stanza\s+\d+\s+\d+x|disegna|crea)/.test(s)) {
      const isGlobal = /(appartamento|tutto|piano|soffitto|generale|default)/.test(s);
      const isRoomSpecific = !isGlobal && /(vano|stanza|locale|bagno|soggiorno|cucina|camera|studio|disimpegno|corridoio)/.test(s);
      const sCleanH = s.replace(/(?:vano|stanza|locale)\s+0*\d+\b/g, " ");
      const pmH = parseStrictMeasure(sCleanH, 10);
      if (!pmH.ok) return rejectUnresolvedPreview(txt, pmH.reason);
      if (pmH.found) {
        const H = Utils.clamp(pmH.value, 1.80, 6.00);
        if (isRoomSpecific) {
          const rRes = findRoomByQuery(s, false);
          if (!rRes.room) {
            Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}: nessuna modifica applicata!`, 3200);
            return { ok: false, reason: rRes.ambiguous ? "room_ambiguous" : "room_missing" };
          }
          ProjectStore.setApartmentHeight(H, rRes.room.id);
          rRes.room.heightOverride = true;
          rRes.room.heightOrigin = "voice_text";
          rRes.room.heightVerified = "measured";
          return { ok: true, intent: "room_height", H, roomId: rRes.room.id, changedRooms: 1 };
        }
        const forceAll = /(ovunque|tutti\s+i\s+vani|forza)/.test(s);
        const oldH = st.roomHeight;
        const overridden = (st.rooms || []).filter(r => r.heightOverride && !forceAll).map(r => ({ id: r.id, h: r.height }));
        const targetCount = Math.max(0, (st.rooms || []).length - overridden.length);
        const applyGlobalHeight = () => {
          ProjectStore.setApartmentHeight(H, null);
          let kept = 0;
          for (const ov of overridden) {
            const r = (st.rooms || []).find(x => x.id === ov.id);
            if (r) { r.height = ov.h; kept++; }
          }
          const changedCnt = Math.max(0, (st.rooms || []).length - kept);
          for (const r of (st.rooms || [])) {
            if (!r.heightOverride || forceAll) { r.heightOrigin = "voice_text"; r.heightVerified = "measured"; }
          }
          st.roomHeightOrigin = "voice_text";
          st.roomHeightVerified = "measured";
          if (kept) ProjectStore.emit("voice_height_preserve");
          Utils.toast(`↕ Altezza appartamento ${oldH.toFixed(2)} → ${H.toFixed(2)} m (${changedCnt} locali interessati${kept ? ", " + kept + " eccezioni locali preservate" : ""}) • ↶ Annulla`, 3400);
          return { ok: true, intent: "apt_height", H, changedRooms: changedCnt, totalRooms: (st.rooms || []).length, keptOverrides: kept };
        };
        if ((opts.fromVoice || opts.confirmGlobal) && !opts.confirmed && typeof UI !== "undefined" && typeof UI.askConfirm === "function") {
          const msg = `Modificare l'altezza globale da ${oldH.toFixed(2)} m a ${H.toFixed(2)} m? Locali interessati: ${targetCount} su ${(st.rooms || []).length}${overridden.length ? ` (${overridden.length} eccezioni locali preservate)` : ""}.`;
          UI.askConfirm("↕ Conferma modifica globale", msg, "Applica").then(yes => {
            if (yes) applyGlobalHeight();
            else Utils.toast("ℹ️ Modifica globale annullata: rilievo invariato.", 2400);
          });
          return { ok: false, pendingConfirm: true, intent: "apt_height_confirm", H, affectedRooms: targetCount, totalRooms: (st.rooms || []).length };
        }
        return applyGlobalHeight();
      }
    }

    // «Crea porta parete …» non è un ordine di ridimensionamento.
    const addOpeningIntent=/\b(?:porta(?:[\s-]*finestra)?|finestra|apertura|varco|basculante)\b/.test(s) &&
      !/^(?:cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\b.*\s(?:a|lunghezza|lunga)\s+\d/.test(s);
    if (!addOpeningIntent && /(cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\s+\d+[\.,]\d+|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:lunga|lunghezza|a)\s+\d/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const pmL = parseStrictMeasure(rest, 25);
        if (!pmL.ok) return rejectUnresolvedPreview(txt, pmL.reason);
        if (pmL.found) {
          const newLen = Utils.clamp(pmL.value, 0.25, 60);
          if (!ProjectStore.setWallLengthTopology(wRes.wall.id, newLen)) return {ok:false,reason:"wall_constraints"};
          wRes.wall.dimSource = "observed";
          wRes.wall.verifiedState = "measured";
          ProjectStore.emit("voice_wall_len");
          Utils.toast(`📏 Parete ${wRes.wall.wallCode} ridimensionata a ${newLen.toFixed(2)} m`);
          return { ok: true, intent: "wall_resize", len: newLen };
        }
      }
    }

    if (/spessore\s+(?:parete|muro)|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:tramezzo|interna|esterna|confine)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const w = wRes.wall;
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const mT = rest.match(/(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
        ProjectStore.snapshot();
        if (/tramezzo|interna/.test(s)) { w.wallType = "partition"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.10; }
        else if (/confine/.test(s)) { w.wallType = "boundary"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.15; }
        else if (/esterna/.test(s)) { w.wallType = "external"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.30; }
        else if (mT) { w.thickness = Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2); }
        w.thicknessKnown = true; w.thicknessSource = "observed";
        ProjectStore.syncRoomsFromWalls();
        ProjectStore.emit("voice_wall_thick");
        Utils.toast(`🧱 Parete ${w.wallCode}: spessore ${Math.round(w.thickness * 100)} cm (${w.wallType})`);
        return { ok: true, intent: "wall_thick" };
      }
    }

    if (/(rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]+)|^vano\s+0*\d+\s+(soggiorno|cucina|bagno|camera|studio|disimpegno|corridoio|balcone|ingresso|ripostiglio|terrazzo)\b/.test(s)) {
      const rRes = findRoomByQuery(s, false);
      const mUse = s.match(/(?:rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/) || s.match(/^vano\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/);
      if (!rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if (mUse) {
        const rawU = mUse[1].trim();
        const niceU = rawU[0].toUpperCase() + rawU.slice(1);
        ProjectStore.snapshot();
        if(typeof Workshop!=='undefined')Workshop.changeUse(rRes.room,niceU);
        else rRes.room.use = niceU;
        rRes.room.isExternal = /balcon|terraz|loggi|estern/.test(rawU);
        ProjectStore.emit("voice_room_rename");
        Utils.toast(`🏷️ ${rRes.room.code} rinominato in "${rRes.room.use}"`);
        return { ok: true, intent: "room_rename" };
      }
    }
    if (/\b(paviment[oi]|pavimentazione|pavimenta)\b/.test(s)) {
      const rRes = findRoomByQuery(s, true);
      const mat = /ceram|gres|piastrell/.test(s) ? "ceramica" : (/marm/.test(s) ? "marmo" : (/\bcotto\b|terracotta/.test(s) ? "cotto" : (/parquet|legno/.test(s) ? "parquet" : null)));
      if (rRes.explicit && !rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if(mat && !rRes.explicit && ProjectStore.state.rooms.length>1 && ProjectStore.selected?.type!=="room"){
        Utils.toast("Indica il vano, ad esempio: pavimento in cotto vano 2");return {ok:false,reason:"room_ambiguous"};
      }
      if (rRes.room && mat) {
        ProjectStore.snapshot();
        rRes.room.floorMat = mat; rRes.room.floorManual = true;
        ProjectStore.emit("voice_room_mat");
        Utils.toast(`🎨 Pavimento ${rRes.room.code} impostato su ${Textures.getMaterial(mat).label}`);
        return { ok: true, intent: "room_mat" };
      }
    }

    const opRes = findOpeningByCode(s);
    if (opRes.explicit && /(cassonett|vetro|legno|pvc|allumini|filo\s*muro|sporgent|fisso|scorrev|larg|alt|dimension)/.test(s) && !/(aggiungi|inserisci|crea|disegna)/.test(s)) {
      if (!opRes.opening) {
        Utils.toast(`⚠️ Apertura ${opRes.missingCode} non trovata sul piano attivo: nessuna modifica applicata!`, 3200);
        return { ok: false, reason: opRes.ambiguous ? "opening_ambiguous" : "opening_missing" };
      }
      const op = opRes.opening;
      ProjectStore.snapshot();
      if (/cassonett/.test(s)) {
        op.hasShutterBox = !/rimuovi|togli|senza/.test(s);
        if (/filo\s*muro|incass/.test(s)) op.shutterBoxType = "filo_muro";
        else if (/sporg/.test(s)) op.shutterBoxType = "sporgente";
      }
      if (/legno/.test(s)) op.frameMat = "legno";
      else if (/allumini/.test(s)) op.frameMat = "alluminio";
      else if (/pvc/.test(s)) op.frameMat = "pvc";
      if (/tripl/.test(s)) op.glassType = "triplo";
      else if (/singol/.test(s)) op.glassType = "singolo";
      else if (/doppi/.test(s)) op.glassType = "doppio";
      if (/fisso/.test(s)) { op.isFixed = true; op.openMode = "fisso"; }
      else if (/scorrev/.test(s)) { op.isFixed = false; op.openMode = "scorrevole"; }
      if(op.verifiedState!=="measured")op.verifiedState="to_verify";
      const uw = Utils.estimateOpeningUw(op);
      ProjectStore.emit("voice_win_spec");
      Utils.toast(`🪟 ${op.code}: ${uw.note} (Uw≈${uw.uw.toFixed(2)} W/m²K)`, 2800);
      return { ok: true, intent: "win_spec" };
    }

    if (/(inserisci|aggiungi|metti|crea)\s+(?:un['’]?\s+|una\s+|il\s+|la\s+|lo\s+|1\s+)?(divano|poltrona|letto|tavolo|scrivania|mobile\s*tv|tappeto|pianta|doccia|wc|water|bidet|lavabo|cucina|armadio)\b/.test(s)) {
      const { cx, cy } = getActiveRoomCenter();
      ProjectStore.snapshot();
      let fu = null;
      if (/\bcucina\b/.test(s)) {
        const wRes = findWallByCode(s);
        const w = wRes.wall;
        const mLen = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ").match(/(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
        const L = mLen ? Utils.clamp(toMeters(mLen[1], 25, mLen[2] === "cm" ? "cm" : (mLen[2] ? "m" : "")), 1.20, 6.00) : 2.40;
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "kitchen_fam", variant: "kitchen_poly_60", kind: "kitchen", label: `Cucina ${L.toFixed(2)}m`, modStep: 0.60, x: fx, y: fy, z: 0, L, P: 0.60, H: 0.90, rotDeg, origin: "voice_text" };
        ProjectStore.refreshKitchenLabel(fu);
      } else if (/\barmadio\b/.test(s)) {
        const wRes = findWallByCode(s, false);
        const w = wRes.wall;
        const mAnt = s.match(/(\d+)\s*ant/);
        const nAnt = mAnt ? Utils.clamp(parseInt(mAnt[1], 10), 1, 8) : 4;
        const L = +(nAnt * 0.60).toFixed(2);
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "wardrobe", variant: nAnt <= 1 ? "1a" : (nAnt === 2 ? "2a" : "4a"), kind: "wardrobe", label: `Armadio ${nAnt} Ante (${L.toFixed(2)}m)`, doors: nAnt, doorWidths: Array.from({ length: nAnt }, () => 0.60), doorType: /scorrev/.test(s) ? "scorrevole" : "battente", x: fx, y: fy, z: 0, L, P: 0.60, H: 2.40, rotDeg, origin: "voice_text" };
      } else if (/divano|poltrona/.test(s)) {
        const vId = /poltrona|1\s*post/.test(s) ? "1p" : (/penisol|angol|isol/.test(s) ? "isola" : (/2\s*post/.test(s) ? "2p" : "3p"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "sofa");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "sofa", variant: v.id, kind: "sofa", label: `Divano ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\bletto\b/.test(s)) {
        const vId = /singol/.test(s) ? "single" : (/castell/.test(s) ? "bunk" : "double");
        const fam = BIM_CATALOG.arredi.find(x => x.family === "bed");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "bed", variant: v.id, kind: "bed", label: `Letto ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\btavolo\b/.test(s)) {
        const vId = /tond|circ/.test(s) ? "round_110" : (/quad/.test(s) ? "sq_90" : (/oval/.test(s) ? "oval_180" : "rect_160"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "table");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[3];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: v.id, kind: "table", label: `Tavolo ${v.label}`, hasChairs: true, chairCount: v.chairCount || 4, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/scrivania/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "desk", variant: "desk_140", kind: "desk", label: "Scrivania 140×70", hasChair: true, hasNotebook: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.40, P: 0.70, H: 0.75, rotDeg: 0, origin: "voice_text" };
      } else if (/mobile\s*tv/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "tv_unit", kind: "tv_unit", label: "Mobile TV", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.60, P: 0.45, H: 1.25, rotDeg: 0, origin: "voice_text" };
      } else if (/tappeto/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "rug", kind: "rug", label: "Tappeto", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 2.40, P: 1.60, H: 0.02, rotDeg: 0, origin: "voice_text" };
      } else if (/pianta/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "plant", kind: "plant", label: "Pianta", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.48, P: 0.48, H: 1.38, rotDeg: 0, origin: "voice_text" };
      } else if (/doccia/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", family: "shower", variant: "shower_box", kind: "shower", label: "Doccia Cabina Box", hasCabin: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.90, P: 0.90, H: 2.05, rotDeg: 0, origin: "voice_text" };
      } else if (/\b(wc|water)\b/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", family: "wc", variant: "wc_filo", kind: "wc", label: "W.C. Filo muro", wcType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/bidet/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", family: "bidet", variant: "bidet_filo", kind: "bidet", label: "Bidet Filo muro", bidetType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/lavabo/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", family: "sink", variant: "sink_rect", kind: "sink", label: "Lavabo Rettang.", sinkShape: "rect", sinkPedestal: "semicolonna", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.65, P: 0.48, H: 0.85, rotDeg: 0, origin: "voice_text" };
      }
      if (fu) {
        st.furniture.push(fu);
        ProjectStore.setSelected({ type: "furniture", id: fu.id }, false);
        ProjectStore.emit("voice_furniture");
        Utils.toast(`🛋️ ${fu.label} inserito! • ↶ Annulla`);
        return { ok: true, intent: "furniture", kind: fu.kind };
      }
    }

    if (isWallDrawIntent && !/(porta|finestra|apertura|interruttor|pres|termosifon|quadr|caldai|clima|split|fancoil|estintor|luce)/.test(s)) {
      const pmWall = parseStrictMeasure(s, 25);
      if (!pmWall.ok) return rejectUnresolvedPreview(txt, pmWall.reason);
      const mLen = pmWall.found;
      const len = pmWall.found ? Utils.clamp(pmWall.value, 0.10, 100.0) : 3.00;
      const isInt = /tramezzo|intern/.test(s);
      let dx = 1, dy = 0, dirLbl = "Est";
      if (/\b(sud|giu|giù|basso)\b/.test(s)) { dx = 0; dy = -1; dirLbl = "Sud"; }
      else if (/\b(nord|su|alto)\b/.test(s)) { dx = 0; dy = 1; dirLbl = "Nord"; }
      else if (/\b(ovest|sinistra|sx)\b/.test(s)) { dx = -1; dy = 0; dirLbl = "Ovest"; }
      else if (/\b(est|destra|dx)\b/.test(s)) { dx = 1; dy = 0; dirLbl = "Est"; }
      ProjectStore.snapshot();
      if (st.isDemo) {
        st.isDemo = false; st.name = "Rilievo Vocale";
        st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
      }
      let sx = 0, sy = 0;
      if (st.walls.length) { const lw = st.walls[st.walls.length - 1]; sx = lw.x2; sy = lw.y2; }
      const ex = +(sx + dx * len).toFixed(3), ey = +(sy + dy * len).toFixed(3);
      const pref = Math.max(1, (st.rooms || []).length || 1);
      let idx = 1; while (st.walls.some(o => o.wallCode === `${pref}.${idx}`)) idx++;
      const nw = {
        id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1: sx, y1: sy, x2: ex, y2: ey,
        thickness: isInt ? 0.10 : 0.30, height: st.roomHeight,
        wallType: isInt ? "partition" : "external", thicknessKnown: true,
        thicknessSource: "assumed", dimSource: mLen ? "observed" : "assumed",
        origin: "voice_text", verifiedState: mLen ? "measured" : "default",
        stratigraphy: isInt ? "Tramezzo 10 cm (vocale)" : "Muratura 30 cm (vocale)",
        innerSide: 1, referenceLine: "inner"
      };
      st.walls.push(nw);
      ProjectStore.setSelected({ type: "wall", id: nw.id }, false);
      ProjectStore.emit("voice_wall");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      Utils.toast(`✅ ${isInt ? "Tramezzo" : "Parete"} ${nw.wallCode} (${len.toFixed(2)} m → ${dirLbl}) creata! • ↶ Annulla`, 2800);
      return { ok: true, intent: "draw_wall", len, dir: dirLbl, dx, dy, wallId: nw.id };
    }

    if (/(disegna|crea|aggiungi|nuov[ao])\s+(?:un['’]?\s+|una\s+|il\s+|la\s+)?(stanza|vano|camera|bagno|soggiorno|cucina|locale|garage|autorimessa|corridoio)\b/.test(s)) {
      const mDim = dimensionPair(s, 50);
      if(mDim && [mDim.width,mDim.height].some(x=>x<.3||x>100)){
        Utils.toast("Dimensioni del vano fuori intervallo. Specifica entrambe le unità.");
        return {ok:false,reason:"room_range"};
      }
      const sNoDim = mDim ? s.replace(mDim.text, " ") : s;
      const mRoomNum = sNoDim.match(/(?:stanza|vano|locale)\s+0*(\d+)\b/);
      const rNum = mRoomNum ? parseInt(mRoomNum[1], 10) : (st.isDemo ? 1 : ProjectStore.nextRoomNumber());
      let L = mDim ? Utils.clamp(mDim.width, 0.30, 100) : 4.00;
      let P = mDim ? Utils.clamp(mDim.height, 0.30, 100) : 3.50;
      const mH = sNoDim.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
      const H = mH ? Utils.clamp(toMeters(mH[1], 10, (mH[2] && mH[2].startsWith("c")) ? "cm" : (mH[2] ? "m" : "")), 1.80, 6.00) : st.roomHeight;
      const useMatch = s.match(/\b(soggiorno|camera|bagno|cucina|disimpegno|studio|balcone|ingresso|garage|autorimessa|corridoio)\b/);
      const use = useMatch ? (useMatch[1][0].toUpperCase() + useMatch[1].slice(1)) : `Stanza ${rNum}`;

      const isAdj = /(adiacente|accanto|attaccato|(?:su|sulla|sul|alla|al|a)\s+(?:parete|muro))/.test(s);
      const adjRes = isAdj ? findWallByCode(s,false) : { wall: null, missingCode: null };
      if (adjRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${adjRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      let roomPoly;
      const reject=(reason,message)=>{Utils.toast(message,4500);return {ok:false,reason,message}};
      if(isAdj && (!adjRes.wall || st.isDemo))return reject("wall_required","Indica la parete di una pratica attiva.");
      if (adjRes.wall) {
        const w=adjRes.wall,v=Utils.wallVec(w),outN=-(w.innerSide||1);
        const depth=s.match(/profond(?:o|a|ità|ita)\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*(cm|centimetr[io]|m)?/);
        if(!mDim)L=+v.len.toFixed(3);
        if(depth)P=toMeters(depth[1],Infinity,depth[2]?.startsWith("c")?"cm":"m");
        const offset=Number(opts.offset||0);
        if(!Number.isFinite(offset)||offset<0||(!opts.confirmed&&L+offset>v.len+.001)||P<.30||P>100)
          return reject("span","Verifica il tratto disponibile e la profondità netta.");
        if(w.wallType==="parapet"||w.wallType==="partition"||w.referenceLine && w.referenceLine!=="inner")
          return reject("shared","Parete interna, parapetto o riferimento non interno. Controlla in pianta.");
        if(!opts.confirmed && typeof SurveyFlow!=="undefined" && (rawText===undefined||opts.fromVoice)){
          SurveyFlow.adjacent(w,L,mDim||depth?P:null,txt);
          return {ok:false,reason:"preview"};
        }
        if(!mDim&&!depth&&!opts.confirmed)return reject("depth_required","Quanto è profondo il nuovo vano?");
        if(opts.confirmed){L=opts.span;P=opts.depth;if(!(P>=.30&&P<=100&&L>=.30&&L+offset<=v.len+.001&&opts.id===w.id))return reject("span","Controlla le dimensioni o la parete.");}
        if((offset>0&&offset<.09)||(v.len-L-offset>.001&&v.len-L-offset<.09))return reject("gap","Lascia almeno 9 cm di parete residua.");
        for(const o of st.openings.filter(o=>o.hostWallId===w.id)){
          if([offset,offset+L].some(x=>x>o.distanceFromStart-.001&&x<o.distanceFromStart+o.width+.001))
            return reject("opening","Il limite del nuovo vano interseca un’apertura.");
        }
        const t=w.thicknessKnown?w.thickness:.10;
        const pt=(a,d)=>({x:w.x1+v.ux*a+v.nx*outN*d,y:w.y1+v.uy*a+v.ny*outN*d});
        roomPoly=[pt(offset,0),pt(offset+L,0),pt(offset+L,P+t),pt(offset,P+t)];
        // Clip each existing edge to the open interior of the proposed rectangle.
        function crosses(a,b){
          let low=0,high=1;
          for(const [dx,dy,min,max] of [[v.ux,v.uy,offset,offset+L],[v.nx*outN,v.ny*outN,0,P+t]]){
            const u=(a.x-w.x1)*dx+(a.y-w.y1)*dy,d=(b.x-a.x)*dx+(b.y-a.y)*dy;
            if(Math.abs(d)<1e-8){if(u<=min+.002||u>=max-.002)return false;continue}
            const r=(min+.002-u)/d,q=(max-.002-u)/d;
            low=Math.max(low,Math.min(r,q));high=Math.min(high,Math.max(r,q));
          }
          return high>low;
        }
        const mid=pt(offset+L/2,t+P/2);
        if(st.rooms.some(r=>r.poly&&Utils.pointInPoly(mid.x,mid.y,r.poly))||st.walls.some(b=>b.id!==w.id&&crosses({x:b.x1,y:b.y1},{x:b.x2,y:b.y2})))
          return reject("occupied","Spazio occupato. Verifica gli ingombri o riduci il vano.");
      } else {
        let ox = 0;
        if (!st.isDemo && st.walls.length) ox = Math.max(...st.walls.map(w => Math.max(w.x1, w.x2))) + 0.60;
        roomPoly = [{ x: ox, y: 0 }, { x: ox + L, y: 0 }, { x: ox + L, y: P }, { x: ox, y: P }];
      }
      ProjectStore.snapshot();
      if (st.isDemo) {
        st.isDemo = false; st.name = "Rilievo Vocale";
        st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
      }
      const resR = ProjectStore.addRoomWithSharedWalls(roomPoly, {
        hostId:adjRes.wall?.id,
        rNum, code: `VANO ${String(rNum).padStart(2, "0")}`, use,
        mat: /bagno|cucina|garage|autorimessa|corridoio/.test(use.toLowerCase()) ? "ceramica" : "parquet", H
      });
      if (resR && resR.room) {
        resR.room.origin = "voice_text";
        resR.room.verifiedState = mDim ? "measured" : "default";
        resR.room.heightVerified = mH ? "measured" : "default";
      }
      ProjectStore.emit("voice_room");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      const shTxt = resR && resR.sharedCount ? " (muro condiviso)" : "";
      Utils.toast(`✅ Vano ${rNum} (${use} ${L.toFixed(2)}×${P.toFixed(2)} m, ${(L*P).toFixed(2)} m²)${shTxt}!`, 2800);
      return { ok: true, intent: "draw_room", L, P, H };
    }

    if (/(porta|finestra|portafinestra|porta-finestra|apertura|varco|basculante)/.test(s)) {
      const wRes = findWallByCode(s,false);
      const explicitHint=/\b(?:parete|parede|muro|su|sulla|sul)\b|\d+[.,]\d+[a-z]+\b/.test(s) || /\d+[.,]\d+\s*[.!?]?$/.test(s) && !/(?:alta|altezza|larga|larghezza|parapetto|da terra|da pavimento)\s*\d+[.,]\d+\s*[.!?]?$/.test(s) && !dimensionPair(s,15);
      if (wRes.missingCode || (!wRes.explicit && explicitHint) || /\d+[.,]\d+[a-z]*\s*(?:o|oppure|e)\s*\d+[.,]\d+/.test(s)) {
        const avail=st.walls.map(w=>w.wallCode).filter(Boolean).join(", ");
        Utils.toast("Controlla il codice della parete. Disponibili sul piano "+(avail||"—"),4200);
        return {ok:false, reason:wRes.ambiguous?"wall_ambiguous":"wall_missing"};
      }
      const w=wRes.wall || (st.walls.length===1 ? st.walls[0] : null);
      if(!w){
        Utils.toast("Seleziona un muro o indica la parete nel comando, ad esempio «crea porta su parete 1.2a».",4100);
        return {ok:false,reason:"wall_required"};
      }
      const isPF = /porta[\s-]*finestra/.test(s);
      const isWin = !isPF && /finestra/.test(s);
      const isAp = /apertura|varco/.test(s);
      const kind = isPF ? "french_door" : (isWin ? "window" : (isAp ? "aperture" : "door"));
      const isEntrance = kind === "door" && /ingresso|blindata|entrata/.test(s);
      const isSlide = /scorrevole/.test(s);
      const isVas = /vasistas|ribalta/.test(s);
      const isFixed = /fiss[oa]/.test(s);

      const tilt=kind==="door"&&/basculante/.test(s);
      let width = tilt?2.40:kind === "door" ? (isEntrance ? 0.90 : 0.80) : (kind === "window" ? 1.20 : 1.20);
      let height = tilt?2.20:kind === "door" ? 2.10 : (kind === "window" ? 1.40 : 2.20);
      const mDim = dimensionPair(s, 15);
      const mW = s.match(/(?:larga|larghezza|l)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const mH = s.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const explicitDim = !!(mDim || mW || mH);
      if (mDim) { width = mDim.width; height = mDim.height; }
      if (mW) width = toMeters(mW[1], 15, mW[2] || "");
      if (mH) height = toMeters(mH[1], 15, mH[2] || "");
      const singleLeaf=/\b(?:1|una|un)\s*(?:ant|battent)/.test(s);
      if(!mDim&&!mW && (kind==='window'||kind==='french_door') && (singleLeaf||isVas)) width=kind==='window' ? .80 : .90;
      if(!mDim&&!mH && isVas&&kind==='window') height=.70;
      const mLeaves = s.match(/(\d+)\s*(?:battent|ant)/);
      const leaves = tilt?1:mLeaves ? parseInt(mLeaves[1], 10) : (width >= 1.15 ? 2 : 1);
      if (leaves < 1 || leaves > 6) { Utils.toast("Indica da 1 a 6 ante."); return {ok:false, reason:"leaves_range"}; }
      const mHp = s.match(/(?:parapetto|hp|da terra|da pavimento)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const zElev = kind === "window" ? (mHp ? toMeters(mHp[1], 15, mHp[2] || "") : (isVas ? 1.60 : 1.00)) : 0;

      {
        const wallH = w.height || st.roomHeight, wallL = Utils.wallVec(w).len;
        if (width < 0.40 || height < 0.40 || width > wallL - 0.10 + 1e-6 || (kind!=="window" && zElev + height > wallH - .05 + 1e-6)) {
          Utils.toast("⚠️ Apertura " + width + " × " + height + " m con parapetto " + zElev +
            " m incompatibile con la parete " + wallL.toFixed(2) + " × " + wallH.toFixed(2) + " m. Correggi le misure.", 5800);
          return { ok: false, reason: kind==="window"?"window_outside_wall":kind+"_outside_wall", width, height, zElev };
        }
      }

      const pos = Math.max(0.05, +((Utils.wallVec(w).len - width) / 2).toFixed(2));
      if(st.openings.some(o=>o.hostWallId===w.id &&
        Math.min(pos+width,Number(o.distanceFromStart)+Number(o.width))-Math.max(pos,Number(o.distanceFromStart))>.0001 &&
        Math.min(zElev+height,Number(o.zElevation||0)+Number(o.height||st.roomHeight))-Math.max(zElev,Number(o.zElevation||0))>.0001)){
        Utils.toast("Il centro della parete "+w.wallCode+" è già occupato. Posiziona l’apertura in un tratto libero in pianta.",4500);
        return {ok:false,reason:"opening_overlap"};
      }
      ProjectStore.snapshot();
      const pref = kind === "door" ? "P" : (kind === "french_door" ? "PF" : (kind === "aperture" ? "A" : "F"));
      const cnt = st.openings.filter(o => o.kind === kind).length + 1;
      const dist = pos;
      const op = {
        id: Utils.uid("op"), globalId: Utils.ifcGuid(),
        ifcClass: kind === "door" ? "IfcDoor" : "IfcWindow",
        kind, code: isEntrance ? "P0" : `${pref}${cnt}`, isEntrance,
        hostWallId: w.id, distanceFromStart: dist, width, height, zElevation: zElev,
        side: 1, doorType: tilt?"basculante":isSlide ? "scorrevole" : "battente",
        openMode: tilt?"basculante":isFixed ? "fisso" : (isSlide ? "scorrevole" : (isVas ? "vasistas" : "battente")),
        isFixed, leaves, swingDir: /destra|dx/.test(s) ? "DX" : "SX", swingSense: "spingere",
        hasShutterBox: /cassonett/.test(s),
        origin: "voice_text", verifiedState: explicitDim ? "to_verify" : "default"
      };
      st.openings.push(op);
      ProjectStore.setSelected({ type: "opening", id: op.id }, false);
      ProjectStore.emit("voice_opening");
      if(kind==="window" && zElev+height>(w.height||st.roomHeight)+1e-6) Utils.toast(op.code+" • Altezza oltre la parete. Verifica parapetto e quota.",4800); else Utils.toast(`✅ ${op.code} (${Math.round(width*100)}×${Math.round(height*100)} cm) aggiunta su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "opening", code: op.code };
    }

    if (/(punt[oi]\s+luce|luc[ei]|lampad[ae]|plafonier[ae])/.test(s) && /soffitt/.test(s)) {
      const mCnt = s.match(/(?:aggiungi|inserisci|metti)?\s*(\d+)\s+(?:punt|luc|lamp|plafon)/);
      const count = Utils.clamp(mCnt ? parseInt(mCnt[1], 10) : 1, 1, 12);
      const mDist = s.match(/(?:distanti|distanza|spaziati)\s*(?:di\s*)?(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const spacing = mDist ? toMeters(mDist[1], 10, mDist[2] || "cm") : 1.00;
      const { cx, cy } = getActiveRoomCenter();

      ProjectStore.snapshot();
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE",
          family: "elec_base", variant: "ceiling_light", kind: "ceiling_light",
          layer: "IMPIANTI_LUCE", label: count > 1 ? `Luce Soffitto ${i + 1}` : "Luce Soffitto",
          hostWallId: null, x: +(startX + i * spacing).toFixed(3), y: +cy.toFixed(3), zElevation: st.roomHeight,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_lights");
      Utils.toast(`💡 Aggiunti ${count} punti luce a soffitto (passo ${Math.round(spacing*100)} cm)!`, 2600);
      return { ok: true, intent: "ceiling_lights", count };
    }

    if (/(interruttor|placc|pres|termosifon|radiator|termoarred|quadr|caldai|clima|condizionator|split|fancoil|estintor|idrant|pulsant|luce\s+(?:di\s+)?emerg|applique|punto\s+luce)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      const w = wRes.wall;
      if (!w) { Utils.toast("⚠️ Nessuna parete trovata!"); return { ok: false, reason: "no_wall" }; }
      const mCnt = s.match(/(?:aggiungi|inserisci|metti)\s+(\d+)\s+/);
      const count = Utils.clamp(mCnt ? parseInt(mCnt[1], 10) : 1, 1, 8);
      const len = Utils.wallVec(w).len;
      const step = len / (count + 1);

      let tpl = { ifcClass: "IfcSwitchingDevice", family: "elec_base", variant: "switch", kind: "switch", layer: "IMPIANTI_LUCE", label: "Interruttore", z: 1.10, L: 0.12, H: 0.08 };
      if(/pulsant|luce\s+(?:di\s+)?emerg/.test(s)){
        const key=/pulsant/.test(s)?'pulsante_em':'luce_em';
        const fam=BIM_CATALOG.antincendio.find(a=>a.variants.some(v=>v.id===key));
        const v=fam.variants.find(x=>x.id===key);
        tpl={ifcClass:v.ifcClass||fam.ifcClass,predefinedType:v.predefinedType,kind:key,family:fam.family,variant:key,layer:fam.layer,L:v.L,H:v.H,P:.06,label:v.label,z:v.defaultZ};
      } else if (/pres/.test(s)) {
        const bt = /505/.test(s) ? "505" : (/504/.test(s) ? "504" : (/circ/.test(s) ? "Circolare" : "503"));
        tpl = { ifcClass: "IfcOutlet", predefinedType: "POWEROUTLET", family: "outlets", variant: "outlet_" + bt.toLowerCase(), kind: "outlet", boxType: bt, layer: "IMPIANTI_FM", label: `Presa ${bt}`, z: 0.30, L: 0.12, H: 0.08 };
      } else if (/termosifon|radiator|termoarred/.test(s)) {
        const mEl = s.match(/(\d+)\s*element/);
        const els = mEl ? Utils.clamp(parseInt(mEl[1], 10), 2, 30) : 8;
        const mat = /ghis/.test(s) ? "Ghisa" : (/termoarred/.test(s) ? "Termoarredo" : "Alluminio");
        tpl = { ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: mat.toLowerCase(), kind: "radiator", mat, elements: els, layer: "IMPIANTI_IDRAULICI", label: mat === "Termoarredo" ? "termoarr." : `term.${mat.slice(0,5).toLowerCase()}.`, z: mat === "Termoarredo" ? 1.25 : 0.50, L: mat === "Termoarredo" ? 0.50 : +(els * 0.10).toFixed(2), H: mat === "Termoarredo" ? 1.20 : 0.60 };
      } else if (/quadr/.test(s)) {
        const mM = s.match(/(\d+)\s*modul/);
        const mods = mM ? Utils.clamp(parseInt(mM[1], 10), 3, 48) : 9;
        tpl = { ifcClass: "IfcDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_9", kind: "panel", modules: mods, layer: "IMPIANTI_FM", label: `Quadro ${mods}M`, z: 1.50, L: 0.28, H: 0.18 };
      } else if (/caldai/.test(s)) {
        tpl = { ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: "caldaia", kind: "caldaia", install: /estern/.test(s) ? "Esterna" : "Interna", kw: "24", layer: "IMPIANTI_GAS", label: "Caldaia", z: 1.65, L: 0.44, H: 0.74 };
      } else if (/clima|condizionator|split|fancoil/.test(s)) {
        const isFc = /fancoil/.test(s);
        const mBtu = s.match(/(\d{4,5})\s*btu/);
        const mKw = s.match(/(\d+(?:[\.,]\d+)?)\s*kw/);
        const btu = mBtu ? parseInt(mBtu[1], 10) : (mKw ? Math.round(parseFloat(mKw[1].replace(",", ".")) * 3412) : null);
        const kwC = mKw ? +parseFloat(mKw[1].replace(",", ".")).toFixed(2) : (btu ? +(btu / 3412).toFixed(2) : null);
        const hvacMode = /solo\s*fredd|raffresc/.test(s) ? "cool" : (/solo\s*cald|riscald/.test(s) ? "heat" : "both");
        tpl = {
          ifcClass: "IfcUnitaryEquipment", predefinedType: isFc ? "FANCOIL" : "SPLITSYSTEM",
          family: "hvac", variant: isFc ? "fancoil" : "ac_split", kind: isFc ? "fancoil" : "ac_split",
          layer: "IMPIANTI_IDRAULICI",
          label: isFc ? (btu ? `Fancoil ${Math.round(btu/1000)}k BTU` : "Fancoil") : (btu ? `Split ${Math.round(btu/1000)}k BTU` : "Clima Split"),
          btu: btu || undefined, hvacMode, kwCool: kwC || undefined, kwHeat: (hvacMode !== "cool" && kwC) ? kwC : undefined, kw: kwC ? String(kwC) : "",
          z: isFc ? 0.35 : 2.30, L: isFc ? 0.90 : 0.85, H: isFc ? 0.55 : 0.28,
          powerSource: (mBtu || mKw) ? "measured" : "missing"
        };
      } else if (/estintor/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", extType: "Polvere", kg: 6, radius: 15, layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", z: 0.90, L: 0.22, H: 0.58 };
      } else if (/idrant/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "FIREHYDRANT", family: "fire_hydrant", variant: "idrante_45", kind: "idrante_45", radius: 20, layer: "SICUREZZA_ANTINCENDIO", label: "Idrante UNI 45", z: 1.10, L: 0.55, H: 0.65 };
      } else if (/applique|punto\s+luce/.test(s)) {
        tpl = { ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "wall_sconce", kind: "wall_sconce", layer: "IMPIANTI_LUCE", label: "Punto Luce Parete", z: 2.10, L: 0.14, H: 0.20 };
      }

      ProjectStore.snapshot();
      for (let i = 0; i < count; i++) {
        const dPos = +Utils.clamp(step * (i + 1), 0.20, Math.max(0.20, len - 0.20)).toFixed(2);
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ...tpl,
          hostWallId: w.id, distanceFromStart: dPos, zElevation: tpl.z, side: 1,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_mep");
      Utils.toast(`✅ Aggiunt${count > 1 ? "i " + count : "o"} ${tpl.label} su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "mep", count, kind: tpl.kind };
    }

    Utils.toast("❓ Comando non riconosciuto. Prova: 'Disegna una parete di 4 metri', 'Altezza appartamento 3 metri', 'Disegna stanza 1 4x3' o 'Inserisci un divano'", 3400);
    return { ok: false, reason: "unrecognized" };
  }

  let _micSilenceTimer = null;
  function _setMicVisual(on) {
    ["btnMicToggle", "btnFloatMic", "bbMic"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("listening", !!on);
    });
  }

  function createSpeechSession(sr, opts = {}) {
    const ci = opts.inputEl || ((typeof document !== "undefined") ? document.getElementById("cmdInput") : null);
    let lastInterim = "", committed = false, abortedOrErrored = false, gotAnyEvent = false, lastFinalText = "";
    const clearWatch = () => { if (_micSilenceTimer) { clearTimeout(_micSilenceTimer); _micSilenceTimer = null; } };
    const cancelSession = (reason, toastMsg) => {
      abortedOrErrored = true;
      committed = true;
      clearWatch();
      listening = false;
      _setMicVisual(false);
      if (toastMsg) Utils.toast(toastMsg, 3800);
      if (ci && typeof ci.focus === "function") ci.focus();
      return reason;
    };
    sr.onstart = () => {
      listening = true; committed = false; abortedOrErrored = false; lastInterim = ""; gotAnyEvent = false; lastFinalText = "";
      _setMicVisual(true);
      Utils.toast("🎤 In ascolto: il testo provvisorio è modificabile e viene eseguito solo a conferma finale.", 3200);
      clearWatch();
      _micSilenceTimer = setTimeout(() => {
        if (listening && !gotAnyEvent && !committed) {
          abortedOrErrored = true;
          committed = true;
          try { if (typeof sr.abort === "function") sr.abort(); else if (typeof sr.stop === "function") sr.stop(); } catch (_) {}
          listening = false;
          _setMicVisual(false);
          Utils.toast("ℹ️ Timeout microfono browser: nessuna modifica applicata. Usa la tastiera o correggi il comando.", 4200);
          if (ci && typeof ci.focus === "function") ci.focus();
        }
      }, opts.timeoutMs || 4500);
    };
    sr.onspeechstart = () => { gotAnyEvent = true; clearWatch(); };
    sr.onresult = (e) => {
      if (abortedOrErrored) return;
      gotAnyEvent = true; clearWatch();
      let finalStr = "", interimStr = "";
      const startIdx = (e && Number.isInteger(e.resultIndex)) ? e.resultIndex : 0;
      const results = (e && e.results) ? e.results : [];
      for (let i = startIdx; i < results.length; i++) {
        const res = results[i];
        const txt = res && res[0] ? String(res[0].transcript || "").trim() : "";
        if (!txt) continue;
        if (res.isFinal) finalStr += (finalStr ? " " : "") + txt;
        else interimStr += (interimStr ? " " : "") + txt;
      }
      const live = (finalStr || interimStr).trim();
      if (live) {
        lastInterim = live;
        showCommand(ci, live);
      }
      if (finalStr && !committed && !abortedOrErrored) {
        const cleanFinal = finalStr.trim();
        if (cleanFinal && cleanFinal !== lastFinalText) {
          committed = true;
          lastFinalText = cleanFinal;
          run(cleanFinal, { fromVoice: true, confirmGlobal: opts.confirmGlobal !== false });
        }
      }
    };
    sr.onnomatch = () => {
      cancelSession("nomatch", "🎤 Comando non riconosciuto: testo lasciato modificabile, nessuna modifica applicata.");
    };
    sr.onerror = (e) => {
      const err = e && e.error ? String(e.error) : "errore";
      const msg = (err === "not-allowed" || err === "service-not-allowed")
        ? "🎤 Permesso microfono negato: nessuna modifica applicata. Scrivi il comando o usa il 🎤 della tastiera."
        : (err === "aborted"
          ? "🎤 Dettatura interrotta: testo provvisorio NON eseguito (puoi correggerlo qui sotto)."
          : `🎤 Voce interrotta (${err}): nessuna modifica applicata. Correggi o scrivi nel campo testo.`);
      cancelSession(err, msg);
    };
    sr.onend = () => {
      clearWatch();
      listening = false;
      _setMicVisual(false);
      // NEVER execute lastInterim on onend! Keep provisional text editable in #cmdInput.
      if (!committed && !abortedOrErrored && lastInterim) {
        Utils.toast("ℹ️ Trascrizione provvisoria pronta nel campo testo: controlla e premi ▶ per eseguire.", 3200);
      }
    };
    return {
      getState: () => ({ listening, committed, abortedOrErrored, lastInterim, lastFinalText })
    };
  }

  function toggleMic() {
    toggleBar(true);
    if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) {
      Utils.toast("🏛️ Modalità PA attiva: dettatura vocale cloud disattivata. Usa la barra comandi testuale 100% offline.", 4200);
      const ci = document.getElementById("cmdInput"); if (ci && typeof ci.focus === "function") ci.focus();
      return;
    }
    if (!cloudVoiceAllowed) {
      const m = document.getElementById("modalVoiceConsent");
      if (m) m.classList.add("open");
      return;
    }
    const ci = document.getElementById("cmdInput");
    if (!SpeechRec) {
      Utils.toast("ℹ️ Dettatura browser non supportata su questo dispositivo: scrivi qui o usa il 🎤 della tastiera.", 3600);
      if (ci && typeof ci.focus === "function") ci.focus();
      return;
    }
    if (listening && recog) {
      try { if (typeof recog.abort === "function") recog.abort(); else recog.stop(); } catch (_) {}
      return;
    }
    try {
      recog = new SpeechRec();
      recog.lang = "it-IT";
      recog.continuous = false;
      recog.interimResults = true;
      recog.maxAlternatives = 1;
      createSpeechSession(recog, { inputEl: ci, confirmGlobal: true });
      recog.start();
      showCommand(ci, "");
    } catch (_) {
      Utils.toast("ℹ️ Avvio microfono non disponibile: digita il comando qui sotto.", 3400);
      if (ci && typeof ci.focus === "function") ci.focus();
    }
  }

  function toggleBar(forceOpen) {
    const bar = document.getElementById("cmdBar"), chips = document.getElementById("cmdChips"), topBtn = document.getElementById("btnVoiceBar");
    const open = forceOpen !== undefined ? forceOpen : !(bar && bar.classList.contains("open"));
    if (bar) bar.classList.toggle("open", open);
    if (chips) chips.classList.toggle("open", open);
    if (topBtn) topBtn.classList.toggle("active", open);
    if (typeof Plan2D !== "undefined" && Plan2D.render) Plan2D.render();
    if(open&&typeof SurveyFlow!=="undefined")SurveyFlow.chips();
    if (open) { const ci = document.getElementById("cmdInput"); if (ci && typeof ci.focus === "function") ci.focus(); }
  }

  return {
    run, normalizeSpokenItalian, parseStrictMeasure, isNegatedCommand,
    findRoomByQuery, findWallByCode, findOpeningByCode, createSpeechSession,
    toggleMic, toggleBar,
    disableCloudVoice() { cloudVoiceAllowed = false; if (listening && recog) { try { recog.abort(); } catch (_) {} } },
    enableCloudVoice() {
      if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) {
        Utils.toast("🏛️ Modalità PA attiva: impossibile abilitare voce cloud.", 3400);
        if (typeof UI !== "undefined") UI.closeModals();
        return;
      }
      cloudVoiceAllowed = true;
      if (typeof UI !== "undefined") UI.closeModals();
      toggleMic();
    }
  };
})();
