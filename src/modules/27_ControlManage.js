const ControlManage = (() => {
  const EXPERT_THERMAL_UI_ENABLED = false;

  function computeQuantitySheet(opts = {}) {
    const st = ProjectStore.state;
    const dedThr = (opts.deductionThreshold !== undefined) ? Number(opts.deductionThreshold) : 0;
    const wasteFloorPct = Number.isFinite(Number(opts.wasteFloorPct)) ? Number(opts.wasteFloorPct) : 10;
    const wastePaintPct = Number.isFinite(Number(opts.wastePaintPct)) ? Number(opts.wastePaintPct) : 0;
    const wasteSkirtPct = Number.isFinite(Number(opts.wasteSkirtPct)) ? Number(opts.wasteSkirtPct) : 5;
    const vatPct = Number.isFinite(Number(opts.vatPct)) ? Number(opts.vatPct) : 0;
    const excludedRoomIds = new Set(opts.excludedRoomIds || []);
    const selectedCats = opts.categories || { pavimenti: true, pittura: true, battiscopa: true, rivestimenti: false, infissi: false };
    const unitPrices = opts.unitPrices || {};

    const rooms = (st.rooms || []).filter(r => !excludedRoomIds.has(r.id) && !Utils.isRoomExternal(r));
    let floorNet = 0, ceilNet = 0, volNet = 0, perimTot = 0;
    const roomRows = rooms.map(rm => {
      const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);
      const hInfo = Utils.getRoomEffectiveHeight(rm, st.roomHeight);
      floorNet += m.netArea;
      ceilNet += m.netArea;
      volNet += m.netArea * hInfo.hm;
      perimTot += m.perim;
      return {
        id: rm.id, code: rm.code, use: rm.use,
        netArea: +m.netArea.toFixed(2), perim: +m.perim.toFixed(2),
        h: +hInfo.hm.toFixed(2), vol: +(m.netArea * hInfo.hm).toFixed(2),
        origin: rm.origin || (st.isDemo ? "demo" : "manual"),
        verifiedState: rm.verifiedState || (st.isDemo ? "demo" : "to_verify")
      };
    });

    let wallGross = 0, wallDeduct = 0, wallNet = 0, doorWidthSum = 0, openingCount = 0;
    const wallDetails = [];
    // Una faccia per lato del vano incluso. Una sola unità per infisso fisico.
    // Project the covered portions onto the room edge and merge adjoining walls.
    const unsupported=[];
    function coveredLength(a,len,ux,uy){
      const parts=[];
      for(const w of st.walls||[]){
        if(w.wallType==="parapet")continue;
        const v=Utils.wallVec(w),off=Utils.getWallOffsets(w);
        if(Math.abs(v.ux*ux+v.uy*uy)<.995)continue;
        const near=(x,y)=>{const n=(a.x-x)*v.nx+(a.y-y)*v.ny;return [0,off.dIn,off.dOut,off.dMid].some(q=>Math.abs(n-q)<=.03)};
        if(!near(w.x1,w.y1)||!near(w.x2,w.y2))continue;
        const p=(w.x1-a.x)*ux+(w.y1-a.y)*uy,q=(w.x2-a.x)*ux+(w.y2-a.y)*uy;
        const lo=Math.max(0,Math.min(p,q)),hi=Math.min(len,Math.max(p,q));
        if(hi>lo)parts.push([lo,hi]);
      }
      let end=0,sum=0;
      for(const [lo,hi] of parts.sort((p,q)=>p[0]-q[0])){sum+=Math.max(0,hi-Math.max(lo,end));end=Math.max(end,hi)}
      return Math.min(sum,len);
    }
    const seen = new Set(), hosts = new Map((st.walls||[]).map(w=>[w.id,w]));
    const hits = [];
    for(const o of st.openings||[]){
      const w=hosts.get(o.hostWallId);
      if(!w || w.wallType==="parapet")continue;
      const v=Utils.wallVec(w), d=Utils.getWallOffsets(w);
      const t=Number(o.distanceFromStart||0)+o.width/2;
      hits.push({o,w,v,d,x:w.x1+t*v.ux,y:w.y1+t*v.uy});
    }
    for(const rm of rooms){
      const poly=rm.poly||[], h=Utils.getRoomEffectiveHeight(rm,st.roomHeight).hm;
      const counted=new Set();
      for(let i=0;i<poly.length;i++){
        const a=poly[i], b=poly[(i+1)%poly.length], len=Utils.dist2D(a,b);
        if(len<1e-6)continue;
        const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len;
        const covered=coveredLength(a,len,ux,uy),gap=len-covered;
        if(gap>1e-5)unsupported.push({room:rm.code||rm.id,side:i+1,length:+gap.toFixed(4)});
        const included=opts.onlyObserved?covered:len;
        if(opts.onlyObserved)perimTot-=gap;
        if(included<1e-6)continue;
        let deduct=0;
        for(const {o,w,v,d,x,y} of hits){
          if(counted.has(o)||Math.abs(v.ux*ux+v.uy*uy)<.995)continue;
          const t=(x-a.x)*ux+(y-a.y)*uy;
          const n=(a.x-x)*v.nx+(a.y-y)*v.ny;
          if(t<-.001||t>len+.001||Math.min(Math.abs(n),Math.abs(n-d.dIn),Math.abs(n-d.dOut),Math.abs(n-d.dMid))>.03)continue;
          counted.add(o);seen.add(o);
          const area=(o.width||0)*Math.min(o.height||0,Math.max(0,h-(o.zElevation||0)));
          if(area>=dedThr-1e-9)deduct+=area;
          if(["door","french_door","aperture"].includes(o.kind))doorWidthSum+=o.width||0;
        }
        const gross=included*h,net=Math.max(0,gross-deduct);
        wallGross+=gross;wallDeduct+=gross-net;wallNet+=net;
        wallDetails.push({wallCode:(rm.code||rm.id)+" · lato "+(i+1),roomId:rm.id,faces:1,
          len:+included.toFixed(2),h:+h.toFixed(2),gross:+gross.toFixed(2),deduct:+(gross-net).toFixed(2),
          net:+net.toFixed(2),origin:gap>.00001&&!opts.onlyObserved?"Stima da perimetro":(rm.origin||"parete")});
      }
    }
    openingCount=seen.size;
    const unassigned=excludedRoomIds.size?[]:(st.openings||[]).filter(o=>!seen.has(o)).map(o=>o.code||o.id);
    const status=unsupported.length?(opts.onlyObserved?"Esclusi ":"Stima da perimetro inclusa per ")+unsupported.reduce((n,x)=>n+x.length,0).toFixed(2)+" m senza parete associata ("+unsupported.slice(0,5).map(x=>x.room+" lato "+x.side).join(", ")+(unsupported.length>5?"…":"")+"). ":"";
    const notice=status+(unassigned.length?"Aperture senza lato di vano interno, fuori computo — "+unassigned.join(", ")+". ":"");
    const skirtingNet = Math.max(0, +(perimTot - doorWidthSum).toFixed(2));
    const lines = [];
    const addLine = (key, label, unit, netQ, wastePct, formula, originNote) => {
      const commQ = +(netQ * (1 + wastePct / 100)).toFixed(2);
      const up = Number(unitPrices[key]) > 0 ? +Number(unitPrices[key]).toFixed(2) : null;
      const taxable = up !== null ? +(commQ * up).toFixed(2) : null;
      const total = taxable !== null ? +(taxable * (1 + vatPct / 100)).toFixed(2) : null;
      lines.push({ key, label, unit, netQty: +netQ.toFixed(2), wastePct, commercialQty: commQ, formula, originNote, unitPrice: up, taxable, vatPct, total });
    };
    if (selectedCats.pavimenti) addLine("pavimenti", "Pavimentazione interna", "m²", floorNet, wasteFloorPct, `Σ S_netta vani = ${floorNet.toFixed(2)} m² (+${wasteFloorPct}% sfrido)`, "Da geometria vani");
    if (selectedCats.pittura) {
      addLine("pittura_pareti", "Tinteggiatura pareti (faccia netta)", "m²", wallNet, wastePaintPct, `Σ (L×H − aperture ≥ ${dedThr.toFixed(2)} m²) per lato incluso = ${wallNet.toFixed(2)} m²`, "Lati dei vani inclusi, altezza media, senza imbotti");
      addLine("pittura_soffitti", "Tinteggiatura soffitti", "m²", ceilNet, wastePaintPct, `Σ S_soffitto = ${ceilNet.toFixed(2)} m²`, "Da geometria vani");
    }
    if (selectedCats.battiscopa) addLine("battiscopa", "Battiscopa / zoccolino", "m", skirtingNet, wasteSkirtPct, `Perimetro ${perimTot.toFixed(2)} − luce porte ${doorWidthSum.toFixed(2)} = ${skirtingNet.toFixed(2)} m`, "Escluse solo soglie porte/varchi");
    if (selectedCats.rivestimenti) {
      const bathWalls = roomRows.filter(r => /bagn|cucin/i.test(r.use || "")).reduce((s, r) => s + r.perim * Math.min(r.h, 2.20), 0);
      addLine("rivestimenti", "Rivestimento pareti bagno/cucina (h ≤ 2,20 m)", "m²", bathWalls, wasteFloorPct, `Perimetro bagni/cucine × 2,20 m (verifica aperture sul posto)`, "Stima da perimetro vani umidi");
    }
    if (selectedCats.infissi) {
      addLine("infissi", "Fornitura / sostituzione infissi censiti", "cad", openingCount, 0, `${openingCount} aperture associate ai vani inclusi`, "Da elenco aperture 2D/3D");
    }

    return {
      projectName: st.name || "Rilievo",
      version: "v__OR_VERSION__",
      dateIso: new Date().toISOString().slice(0, 10),
      deductionThreshold: dedThr,
      vatPct,
      summary: {
        floorNet: +floorNet.toFixed(2),
        floorCommercial: +(floorNet * (1 + wasteFloorPct / 100)).toFixed(2),
        ceilNet: +ceilNet.toFixed(2),
        volNet: +volNet.toFixed(2),
        wallGross: +wallGross.toFixed(2),
        wallDeduct: +wallDeduct.toFixed(2),
        wallNet: +wallNet.toFixed(2),
        skirtingNet: +skirtingNet.toFixed(2),
        openingCount
      },
      rooms: roomRows,
      walls: wallDetails,
      lines,
      notice, unassigned, unsupported,
      disclaimer: notice+"Le quantità sono calcolate dal rilievo locale: verificare sempre le misure sul posto prima di confermare ordini o lavorazioni. Il confronto tra offerte di 3 imprese è distinto dalla stima del tempo risparmiato con l'app."
    };
  }

  function buildThreeOffersCSV(sheet) {
    const sc = Security.csvSafeCell;
    const rows = [
      ["OpenRilievo BIM v__OR_VERSION__ — Controllo e Gestione Lavori (Scheda identica per 3 imprese / offerte)"],
      ["Progetto", sheet.projectName, "Data", sheet.dateIso, "Soglia detrazione aperture (m²)", sheet.deductionThreshold.toFixed(2), "IVA scelta (%)", sheet.vatPct],
      ["Avvertenza", sheet.disclaimer],
      [],
      ["Voce", "U.M.", "Q.ta Netta", "Sfrido %", "Q.ta Commerciale", "Formula / Origine",
       "Impresa 1 Prezzo Unit.", "Impresa 1 Imponibile", "Impresa 1 Tot. IVA incl.",
       "Impresa 2 Prezzo Unit.", "Impresa 2 Imponibile", "Impresa 2 Tot. IVA incl.",
       "Impresa 3 Prezzo Unit.", "Impresa 3 Imponibile", "Impresa 3 Tot. IVA incl.",
       "Note ed esclusioni"]
    ];
    for (const ln of sheet.lines) {
      rows.push([
        ln.label, ln.unit, ln.netQty.toFixed(2), ln.wastePct, ln.commercialQty.toFixed(2), `${ln.formula} [${ln.originNote}]`,
        ln.unitPrice !== null ? ln.unitPrice.toFixed(2) : "", ln.taxable !== null ? ln.taxable.toFixed(2) : "", ln.total !== null ? ln.total.toFixed(2) : "",
        "", "", "",
        "", "", "",
        "Esclusi imbotti e lavorazioni non misurate"
      ]);
    }
    return rows.map(r => r.map(sc).join(";")).join("\r\n");
  }

  function printThreeOffersPDF(sheet) {
    const E = Security.escHtml;
    const mkOfferTable = (idx) => `
      <div class="offer-box">
        <h3>Scheda Identica — Impresa / Offerta ${idx} (Ragione sociale: __________________________)</h3>
        <table>
          <thead><tr><th>Voce</th><th>U.M.</th><th>Netta</th><th>Sfrido</th><th>Comm.le</th><th>Formula / Origine</th><th>Prezzo Unit. (€)</th><th>Imponibile (€)</th><th>IVA ${sheet.vatPct}% / Tot.</th><th>Note / Esclusioni</th></tr></thead>
          <tbody>
            ${sheet.lines.map(l => `<tr><td><b>${E(l.label)}</b></td><td>${E(l.unit)}</td><td>${l.netQty.toFixed(2)}</td><td>${l.wastePct}%</td><td><b>${l.commercialQty.toFixed(2)}</b></td><td><small>${E(l.formula)}<br><i>${E(l.originNote)}</i></small></td><td>${l.unitPrice !== null && idx === 1 ? l.unitPrice.toFixed(2) : "_______"}</td><td>${l.taxable !== null && idx === 1 ? l.taxable.toFixed(2) : "_______"}</td><td>${l.total !== null && idx === 1 ? l.total.toFixed(2) : "_______"}</td><td>Escl. imbotti</td></tr>`).join("")}
          </tbody>
        </table>
      </div>`;
    const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Controllo e Gestione Lavori — ${E(sheet.projectName)}</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;font-size:11px;color:#0f172a;margin:16px}h1{font-size:16px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:6px 0 14px}th,td{border:1px solid #cbd5e1;padding:5px;text-align:left}th{background:#f1f5f9;font-size:10px}.offer-box{page-break-inside:avoid;margin-bottom:14px}.warn{background:#fef3c7;border:1px solid #f59e0b;padding:7px;border-radius:6px;margin:8px 0}</style></head><body>
      <h1>Controllo e Gestione Lavori (Cittadini &amp; Imprese) — ${E(sheet.projectName)}</h1>
      <div>Versione app: <b>${E(sheet.version)}</b> · Data: <b>${E(sheet.dateIso)}</b> · Soglia detrazione aperture: <b>${sheet.deductionThreshold.toFixed(2)} m²</b> · Pavimento netto: <b>${sheet.summary.floorNet} m²</b> · Pareti nette: <b>${sheet.summary.wallNet} m²</b> · Battiscopa: <b>${sheet.summary.skirtingNet} m</b></div>
      <div class="warn">⚠️ ${E(sheet.disclaimer)}</div>
      ${mkOfferTable(1)}${mkOfferTable(2)}${mkOfferTable(3)}
      </body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 300); }
    else Utils.toast("⚠️ Consenti i popup per stampare le 3 schede PDF.");
  }

  function downloadThreeOffersCSV(opts) {
    const sheet = computeQuantitySheet(opts);
    const csv = buildThreeOffersCSV(sheet);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = Security.sanitizeFileName(sheet.projectName, "Rilievo") + "_Controllo_Gestione_3Imprese.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    Utils.toast("✅ CSV identico per 3 imprese scaricato!");
  }

  function runSiteChecklist() {
    const st = ProjectStore.state;
    const items = [];
    for (const rm of (st.rooms || [])) {
      if (Utils.isRoomExternal(rm)) continue;
      if (rm.heightVerified !== "measured") {
        items.push({
          cat: "height", severity: "warn", targetType: "room", targetId: rm.id,
          code: rm.code, title: `${rm.code} (${rm.use}): altezza ${Number(rm.height || st.roomHeight).toFixed(2)} m non confermata`,
          detail: "Stato: predefinito / da verificare. Verifica la quota reale con metro o laser.",
          omissionNote: rm.omissionNote || ""
        });
      }
      if (!rm.hasPhoto360) {
        items.push({
          cat: "photo", severity: "info", targetType: "room", targetId: rm.id,
          code: rm.code, title: `${rm.code} (${rm.use}): foto 360° / documentazione visiva mancante`,
          detail: "Facoltativa per archivio; consigliata prima di lasciare l'immobile.",
          omissionNote: rm.photoOmissionNote || ""
        });
      }
    }
    for (const op of (st.openings || [])) {
      if (op.verifiedState !== "measured") {
        items.push({
          cat: "opening", severity: "warn", targetType: "opening", targetId: op.id,
          code: op.code, title: `Infisso ${op.code} (${op.width}×${op.height} m): misure da verificare`,
          detail: "Controlla larghezza, altezza, parapetto e parte apribile/fissa.",
          omissionNote: op.omissionNote || ""
        });
      }
    }
    for (const w of (st.walls || [])) {
      if (w.wallType !== "parapet" && (w.thicknessKnown === false || w.thicknessSource === "assumed")) {
        items.push({
          cat: "wall_thick", severity: "info", targetType: "wall", targetId: w.id,
          code: w.wallCode || w.id, title: `Parete ${w.wallCode || ""}: spessore ${Math.round((w.thickness||0.3)*100)} cm presunto`,
          detail: "Spessore non osservato direttamente (verificare su mazzetta porta/finestra).",
          omissionNote: w.omissionNote || ""
        });
      }
    }
    for(const el of st.electrical||[]){
      if(el.inVoid)items.push({cat:"coincident",severity:"warn",targetType:"electrical",targetId:el.id,
        code:el.label||el.id,title:`Elementi coincidenti: ${el.label||"Impianto"} · ${el.voidOpeningCode||"apertura"}`,
        detail:"Gli ingombri dell'impianto e dell'apertura si sovrappongono. Controlla posizione e quota."});
    }
    return {
      version: "v__OR_VERSION__",
      projectName: st.name || "Rilievo",
      checkedAt: new Date().toISOString(),
      totalOpen: items.length,
      counts: {
        height: items.filter(i => i.cat === "height").length,
        opening: items.filter(i => i.cat === "opening").length,
        photo: items.filter(i => i.cat === "photo").length,
        wall_thick: items.filter(i => i.cat === "wall_thick").length,
        coincident: items.filter(i => i.cat === "coincident").length
      },
      items
    };
  }

  function openSiteChecklist() {
    const rep = runSiteChecklist(), E = Security.escHtml;
    const modal = document.getElementById("modalSiteCheck");
    const box = document.getElementById("scCheckList");
    const sum = document.getElementById("scCheckSummary");
    if (!modal || !box || !sum) return;
    sum.innerHTML = `<b>${rep.totalOpen} controlli aperti</b> · Altezze: ${rep.counts.height} · Infissi: ${rep.counts.opening} · Foto: ${rep.counts.photo} · Spessori: ${rep.counts.wall_thick} · Coincidenze: ${rep.counts.coincident}`;
    box.innerHTML = rep.items.length ? rep.items.map((it) => `
      <div class="layer-row" style="align-items:flex-start;flex-direction:column;gap:4px;">
        <div style="display:flex;justify-content:space-between;width:100%;align-items:center;gap:6px;">
          <b style="font-size:11px;color:${it.severity === "warn" ? "#fde68a" : "#bae6fd"};">${it.severity === "warn" ? "⚠️" : "ℹ️"} ${E(it.title)}</b>
          <button class="btn sm primary" data-issue-type="${Security.safeId(it.targetType)}" data-issue-id="${Security.safeId(it.targetId)}">Vai →</button>
        </div>
        <div style="font-size:10px;color:#94a3b8;">${E(it.detail)}</div>
      </div>`).join("") : `<div style="padding:10px;color:#86efac;font-weight:700;">✅ Nessuna verifica aperta su altezze, infissi e foto!</div>`;
    box.querySelectorAll("[data-issue-id]").forEach(b=>b.addEventListener("click",()=>jumpToIssue(b.dataset.issueType,b.dataset.issueId)));
    modal.classList.add("open");
  }

  function jumpToIssue(type, id) {
    if (typeof UI !== "undefined") UI.closeModals();
    ProjectStore.setSelected({ type, id }, true);
    if (typeof Plan2D !== "undefined") Plan2D.render();
    Utils.toast("🎯 Elemento selezionato: verifica o conferma i dati nell'Inspector.");
  }

  function exportSiteChecklistJSON() {
    const rep = runSiteChecklist();
    const blob = new Blob([JSON.stringify(rep, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = Security.sanitizeFileName(rep.projectName, "Rilievo") + "_v__OR_VERSION___Controllo_Sopralluogo.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    Utils.toast("✅ Riepilogo locale Controllo Sopralluogo esportato!");
  }

  function startGuidedRoom4x3() {
    if (typeof UI !== "undefined" && UI.setAppMode) UI.setAppMode("basic", { persist: false, notify: false, closeLauncher: true });
    ProjectStore.enterEphemeralSandbox("Stanza Guidata 4x3 (Temporanea)");
    if (ProjectStore.state.layers) ProjectStore.state.layers.ABACHI_2D = false;
    const bAb = (typeof document !== "undefined") ? document.getElementById("btnAbaco2D") : null;
    if (bAb) bAb.classList.remove("active");
    ProjectStore.addRoomWithSharedWalls(
      [{ x: 0, y: 0 }, { x: 4.0, y: 0 }, { x: 4.0, y: 3.0 }, { x: 0, y: 3.0 }],
      { rNum: 1, code: "VANO 01", use: "Stanza 1", mat: "parquet", H: 2.70 }
    );
    ProjectStore.emit("guided_4x3");
    if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
    if (typeof VoiceCmd !== "undefined" && VoiceCmd.toggleBar) {
      VoiceCmd.toggleBar(true);
      const ci = document.getElementById("cmdInput");
      if (ci) ci.value = "Aggiungi finestra 120x150 su parete 1.2";
    }
    Utils.toast("🏠 Stanza 4×3 m (12 m²) pronta! Premi ▶ per aggiungere la finestra o modifica il comando.", 4200);
  }

  function computeRadiatorEN442(spec = {}) {
    const tm = Number(spec.tMandata), tr = Number(spec.tRitorno), ta = Number(spec.tAmbiente);
    if (!Number.isFinite(tm) || !Number.isFinite(tr) || !Number.isFinite(ta)) {
      return { ok: false, status: "ND", outputW: null, reason: "Temperature mandata/ritorno/ambiente mancanti" };
    }
    const dT = ((tm + tr) / 2) - ta;
    if (dT < 10 || dT > 70) {
      return { ok: false, status: "ND", outputW: null, dT: +dT.toFixed(2), reason: "ΔT fuori intervallo supportato (10–70 K): nessuna estrapolazione" };
    }
    const qRef = Number(spec.qRefW), dTRef = Number(spec.dTRef || 50), nExp = Number(spec.exponent || 1.30);
    if (!Number.isFinite(qRef) || qRef <= 0) {
      return {
        ok: true, status: "typological_range", outputW: null, dT: +dT.toFixed(2),
        rangeW: spec.elements ? [Math.round(spec.elements * 55 * Math.pow(dT / 50, 1.3)), Math.round(spec.elements * 130 * Math.pow(dT / 50, 1.3))] : null,
        reason: "Scheda costruttore mancante: intervallo tipologico indicativo (ND per calcolo esatto)"
      };
    }
    const scope = spec.ratingScope === "whole_body" ? "whole_body" : "per_element";
    const els = Math.max(1, Math.round(Number(spec.elements) || 1));
    const baseTotalQ = scope === "per_element" ? (qRef * els) : qRef;
    const coverFactor = spec.hasCover ? 0.85 : 1.0;
    const outputW = +(baseTotalQ * Math.pow(dT / dTRef, nExp) * coverFactor).toFixed(1);
    return {
      ok: true, status: "datasheet", outputW, dT: +dT.toFixed(2), dTRef, nExp,
      scope, elements: els, convention: "EN 442 ΔT=(Tm+Tr)/2−Ta"
    };
  }

  function evaluateMultisplitCapacity(outdoorMaxW, indoorUnits = [], loadType = "total") {
    const valid = (indoorUnits || []).filter(u => u && Number(u.ratedW) > 0);
    const sumIndoorW = valid.reduce((s, u) => s + Number(u.ratedW), 0);
    const cappedTotalW = (Number(outdoorMaxW) > 0) ? Math.min(sumIndoorW, Number(outdoorMaxW)) : sumIndoorW;
    const sensibleMismatch = (loadType === "sensible_only") && valid.some(u => u.ratingType !== "sensible");
    return {
      sumIndoorW: +sumIndoorW.toFixed(1),
      outdoorMaxW: Number(outdoorMaxW) || null,
      effectiveAvailableW: +cappedTotalW.toFixed(1),
      isCappedByOutdoor: Number(outdoorMaxW) > 0 && sumIndoorW > Number(outdoorMaxW),
      sensibleMismatch,
      warning: sensibleMismatch ? "⚠️ Non confrontare una resa totale con un carico solo sensibile!" : ""
    };
  }

  function simulateLowerSupplyTemp(roomsWithRadiators = [], newTm = 55, newTr = 45, tAmb = 20) {
    const results = [];
    for (const r of (roomsWithRadiators || [])) {
      const loadW = Number(r.designLoadW);
      let availW = 0, hasND = false;
      for (const rad of (r.radiators || [])) {
        const res = computeRadiatorEN442({ ...rad, tMandata: newTm, tRitorno: newTr, tAmbiente: tAmb });
        if (res.outputW === null) hasND = true;
        else availW += res.outputW;
      }
      if (hasND || !Number.isFinite(loadW) || loadW <= 0) {
        results.push({ room: r.code, status: "ND", availW: hasND ? null : +availW.toFixed(1), loadW: Number.isFinite(loadW) ? loadW : null, marginW: null, marginPct: null });
      } else {
        const marginW = +(availW - loadW).toFixed(1);
        const marginPct = +((marginW / loadW) * 100).toFixed(1);
        results.push({ room: r.code, status: marginW < 0 ? "insufficient" : "sufficient", availW: +availW.toFixed(1), loadW, marginW, marginPct });
      }
    }
    return {
      tMandata: newTm, tRitorno: newTr, tAmbiente: tAmb,
      insufficientRooms: results.filter(x => x.status === "insufficient").map(x => x.room),
      results,
      disclaimer: "Simulazione preliminare: non modifica gli impianti e non promette risparmio energetico. Valutazione riservata al termotecnico."
    };
  }

  function computeWorkSavingsCase(c = {}) {
    const parseOptNum = (v) => {
      if (v === undefined || v === null || String(v).trim() === "") return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : NaN;
    };
    const rate = parseOptNum(c.hourlyRate);
    const avoided = parseOptNum(c.avoidedExpenses);
    const added = parseOptNum(c.addedExpenses);
    const isSimulated = !!c.isSimulated;
    const source = isSimulated ? "Simulazione" : (c.source || "non_specificata");
    const sameScopeQuality = (c.sameScopeQuality === undefined) ? true : !!c.sameScopeQuality;

    if ((rate !== null && (!Number.isFinite(rate) || rate < 0)) ||
        (avoided !== null && (!Number.isFinite(avoided) || avoided < 0)) ||
        (added !== null && (!Number.isFinite(added) || added < 0))) {
      return { ok: false, error: "negative_or_invalid_input", source, isSimulated, sameScopeQuality, sumHab: null, sumApp: null, hoursFreed: null, reductionPct: "ND", capacityEur: null, expenseBalanceEur: null, isWorse: false, phaseIssues: [] };
    }

    let hHabitual = null, hApp = null;
    const phaseIssues = [];
    const includedPhases = [];
    const excludedPhases = [];

    if (c.phases && typeof c.phases === "object") {
      const phaseDefs = [
        ["campo", "Campo"],
        ["ufficio", "Viaggio+Ufficio"],
        ["controlli", "Correzioni/Controlli"]
      ];
      let sumH = 0, sumA = 0;
      for (const [key, label] of phaseDefs) {
        const ph = c.phases[key] || {};
        if (ph.excluded) {
          excludedPhases.push(label);
          continue;
        }
        const vh = parseOptNum(ph.habitual);
        const va = parseOptNum(ph.app);
        if ((vh !== null && (!Number.isFinite(vh) || vh < 0)) || (va !== null && (!Number.isFinite(va) || va < 0))) {
          return { ok: false, error: "negative_or_invalid_input", source, isSimulated, sameScopeQuality, sumHab: null, sumApp: null, hoursFreed: null, reductionPct: "ND", capacityEur: null, expenseBalanceEur: null, isWorse: false, phaseIssues: [`${label}: valore negativo o non numerico`] };
        }
        if (vh === null && va === null) {
          phaseIssues.push(`${label}: inserire entrambe le durate (anche 0) oppure escludere la fase da entrambi i metodi`);
        } else if (vh === null || va === null) {
          phaseIssues.push(`${label}: confronto incoerente (presente solo in ${vh !== null ? "abituale" : "OpenRilievo"}; inserire 0 esplicito o escludere da entrambi)`);
        } else {
          includedPhases.push(label);
          sumH += vh;
          sumA += va;
        }
      }
      if (!phaseIssues.length && includedPhases.length > 0) {
        hHabitual = +sumH.toFixed(3);
        hApp = +sumA.toFixed(3);
      } else if (!includedPhases.length && !phaseIssues.length) {
        phaseIssues.push("Nessuna fase inclusa nel confronto (tutte escluse)");
      }
    } else {
      hHabitual = parseOptNum(c.habitualHours);
      hApp = parseOptNum(c.appHours);
      if ((hHabitual !== null && (!Number.isFinite(hHabitual) || hHabitual < 0)) ||
          (hApp !== null && (!Number.isFinite(hApp) || hApp < 0))) {
        return { ok: false, error: "negative_or_invalid_input", source, isSimulated, sameScopeQuality, sumHab: null, sumApp: null, hoursFreed: null, reductionPct: "ND", capacityEur: null, expenseBalanceEur: null, isWorse: false, phaseIssues: [] };
      }
    }

    const coherentTimes = (hHabitual !== null && hApp !== null && phaseIssues.length === 0 && sameScopeQuality);
    const hoursFreed = coherentTimes ? +(hHabitual - hApp).toFixed(3) : null;
    const reductionPct = (coherentTimes && hHabitual > 0) ? +((hoursFreed / hHabitual) * 100).toFixed(2) : "ND";
    const capacityEur = (coherentTimes && rate !== null && rate > 0) ? +(hoursFreed * rate).toFixed(2) : null;
    const expenseBalanceEur = (avoided !== null && added !== null && sameScopeQuality) ? +(avoided - added).toFixed(2) : null;
    const reason = !sameScopeQuality
      ? "scope_quality_unconfirmed"
      : (phaseIssues.length ? "incoherent_phases" : ((hHabitual === null || hApp === null) ? "missing_method_time" : null));

    return {
      ok: coherentTimes || (expenseBalanceEur !== null && !phaseIssues.length),
      reason,
      comparisonScope: "single_case",
      source, isSimulated, sameScopeQuality,
      includedPhases, excludedPhases, phaseIssues,
      sumHab: coherentTimes ? hHabitual : null,
      sumApp: coherentTimes ? hApp : null,
      hoursFreed, reductionPct, capacityEur, expenseBalanceEur,
      isWorse: coherentTimes && hoursFreed < 0
    };
  }

  function openControlManageModal() {
    const m = document.getElementById("modalControlManage");
    if (!m) { if (typeof UI !== "undefined" && UI.openMisuraCasa) UI.openMisuraCasa(); return; }
    renderControlManageModal();
    m.classList.add("open");
  }

  function getModalOpts() {
    const dedEl = document.getElementById("cmDedThr"), wfEl = document.getElementById("cmWasteFloor"),
          wpEl = document.getElementById("cmWastePaint"), vatEl = document.getElementById("cmVatPct");
    const cats = {
      pavimenti: document.getElementById("cmCatPav")?.checked !== false,
      pittura: document.getElementById("cmCatPit")?.checked !== false,
      battiscopa: document.getElementById("cmCatBat")?.checked !== false,
      rivestimenti: !!document.getElementById("cmCatRiv")?.checked,
      infissi: !!document.getElementById("cmCatInf")?.checked
    };
    const excludedRoomIds = [];
    document.querySelectorAll(".cm-room-chk").forEach(el => { if (!el.checked) excludedRoomIds.push(el.dataset.rmid); });
    return {
      deductionThreshold: dedEl ? parseFloat(dedEl.value) : 0,
      wasteFloorPct: wfEl ? parseFloat(wfEl.value) : 10,
      wastePaintPct: wpEl ? parseFloat(wpEl.value) : 0,
      vatPct: vatEl ? parseFloat(vatEl.value) : 10,
      onlyObserved: !!document.getElementById("cmOnlyWalls")?.checked, categories: cats, excludedRoomIds
    };
  }

  function renderControlManageModal() {
    const st = ProjectStore.state, E = Security.escHtml;
    const rmBox = document.getElementById("cmRoomsList");
    if (rmBox && (!rmBox.dataset.builtFor || rmBox.dataset.builtFor !== JSON.stringify([st.projectId,st.activeFloorId,(st.rooms||[]).map(r=>[r.id,r.code,r.use,Utils.isRoomExternal(r)])]))) {
      const intRms = (st.rooms || []).filter(r => !Utils.isRoomExternal(r));
      rmBox.innerHTML = intRms.length ? intRms.map((r, ri) => { const cid = `cmRmChk_${ri}`; return `<span class="dxf-layer-chip"><input type="checkbox" id="${cid}" class="cm-room-chk" data-rmid="${E(r.id)}" aria-label="Includi ${E(r.code)} ${E(r.use)}" checked><label for="${cid}">${E(r.code)} (${E(r.use)})</label></span>`; }).join("") : "<span style='font-size:10px;color:#94a3b8;'>Nessun vano interno presente.</span>";
      rmBox.querySelectorAll(".cm-room-chk").forEach(c=>c.addEventListener("change",()=>renderControlManageModal()));
      rmBox.dataset.builtFor = JSON.stringify([st.projectId,st.activeFloorId,(st.rooms||[]).map(r=>[r.id,r.code,r.use,Utils.isRoomExternal(r)])]);
    }
    const sheet = computeQuantitySheet(getModalOpts());
    const tbl = document.getElementById("cmQtyTbl");
    if (tbl) {
      tbl.innerHTML = (sheet.notice?'<caption style="color:#994800;background:#fff3d4;padding:8px">'+E(sheet.notice)+'</caption>':"") + `<thead><tr><th>Voce</th><th>U.M.</th><th>Netta</th><th>Sfrido</th><th>Comm.le</th><th>Formula / Origine</th></tr></thead><tbody>` +
        sheet.lines.map(l => `<tr><td><b>${E(l.label)}</b></td><td>${E(l.unit)}</td><td>${l.netQty.toFixed(2)}</td><td>${l.wastePct}%</td><td><b>${l.commercialQty.toFixed(2)}</b></td><td><small>${E(l.formula)}<br><i>${E(l.originNote)}</i></small></td></tr>`).join("") +
        `</tbody>`;
    }
  }

  return {
    EXPERT_THERMAL_UI_ENABLED,
    computeQuantitySheet, buildThreeOffersCSV, printThreeOffersPDF, downloadThreeOffersCSV,
    runSiteChecklist, openSiteChecklist, jumpToIssue, exportSiteChecklistJSON,
    startGuidedRoom4x3,
    computeRadiatorEN442, evaluateMultisplitCapacity, simulateLowerSupplyTemp, computeWorkSavingsCase,
    openControlManageModal, renderControlManageModal, getModalOpts
  };
})();
