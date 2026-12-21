const Schedules = (() => {
  let cmeThreshold = 1.00;
  let raiRatioGlobal = 8; // 8 (1/8 D.M. 5/7/75), 10 (1/10), 12 (1/12)
  let glassFactor = 1.0;  // 1.0 = Foro muro 100%, 0.85 = Vetro netto 85%
  function setCmeThreshold(v) { cmeThreshold = parseFloat(v) || 0; render(); ProjectStore.emit("cme"); }
  function setRaiRatio(v) { raiRatioGlobal = [8, 10, 12].includes(parseInt(v, 10)) ? parseInt(v, 10) : 8; render(); ProjectStore.emit("rai"); }
  function setGlassFactor(v) { glassFactor = parseFloat(v) === 0.85 ? 0.85 : 1.0; render(); ProjectStore.emit("rai"); }

  if(typeof document!=="undefined"&&document.addEventListener)document.addEventListener("click",async ev=>{
    const button=ev.target.closest?.("button.heatReview");
    if(!button)return;
    const room=ProjectStore.state.rooms.find(r=>r.id===button.dataset.review);
    if(room&&await UI.askConfirm("Volume riscaldato","Includere il vano nel volume riscaldato usando il terminale presente?")&&ProjectStore.state.rooms.includes(room)){
      ProjectStore.snapshot();delete room.heatSurvey;ProjectStore.emit("p");render();
    }
  });
  if(typeof document!=="undefined")document.addEventListener?.("change",e=>{
    const el=e.target.closest?.("select[data-schedule]");
    if(el)({rai:setRaiRatio,glass:setGlassFactor,cme:setCmeThreshold})[el.dataset.schedule]?.(el.value);
  });
  // Stima geometrica. Escludi solo la porzione in contatto con un vano riscaldato del piano contiguo.
  function heatedContact(st,levels){
    const ordered=levels.slice().sort((a,b)=>a.elevation-b.elevation);
    const i=ordered.findIndex(f=>f.id===st.activeFloorId);
    if(i<0||levels.length<2)return 0;
    let contact=0;
    for(const adj of [ordered[i-1],ordered[i+1]]){
      if(!adj)continue;
      const lo=adj.elevation<ordered[i].elevation?adj:ordered[i];
      if(Math.abs(Math.abs(adj.elevation-ordered[i].elevation)-(lo.height||2.7))>.65)continue;
      for(const r of st.rooms||[]){
        if(!VillaTools.heated(r,st)||!r.poly?.length)continue;
        const net=Utils.computeRoomNetArea(r,st.walls,st.columns).netArea;
        let area=0;
        for(const other of adj.rooms||[]){
          if(!VillaTools.heated(other,adj)||!other.poly?.length)continue;
          const limit=Utils.computeRoomNetArea(other,adj.walls,adj.columns).netArea;
          const parts=Utils.polygonBoolean2D(r.poly,[other.poly],"intersection");
          area+=Math.min(net,limit,parts.reduce((s,p)=>s+Utils.polygonMetrics(p).area,0));
        }
        contact+=Math.min(area,net);
      }
    }
    return contact;
  }
  function computeData(st = ProjectStore.state) {
    const rooms = (st.rooms || []).map(rm => {
      const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);
      const isExt = Utils.isRoomExternal(rm);
      const hInfo = Utils.getRoomEffectiveHeight(rm, st.roomHeight);
      const h = hInfo.hm;
      const rai = Utils.computeRoomRAI(rm, st.walls, st.openings, st.rooms, raiRatioGlobal, glassFactor);
      const hvac = Utils.computeRoomHVAC(rm, st.walls, st.electrical, st.site || {}, st.columns || []);
      return {
        id: rm.id, code: rm.code, use: rm.use, isExt,
        mat: (rm.floorMat === "altro" && rm.floorMatCustom) ? rm.floorMatCustom : Textures.getMaterial(rm.floorMat).label,
        grossFloor: m.grossArea, floor: m.netArea, deductFloor: m.deductedArea,
        ceil: isExt ? 0 : m.netArea, perim: m.perim, h, isAttic: hInfo.isAttic, atticNote: hInfo.note, atticOk: hInfo.dmOk,
        vol: isExt ? 0 : +(m.netArea * h).toFixed(2),
        rai, hvac
      };
    });
    const walls = st.walls.map((w, i) => {
      const v = Utils.wallVec(w), len = v.len;
      const g = len * w.height;
      const wOps = st.openings.filter(o => o.hostWallId === w.id);
      const d = wOps.reduce((s, o) => {
        const a = o.width * o.height;
        return s + (a >= cmeThreshold - 1e-6 ? a : 0);
      }, 0);
      const net1 = Math.max(0, g - d);
      const isPart = w.wallType === "partition", isPar = w.wallType === "parapet";
      const faces = isPart ? 2 : 1;
      const exp = w.wallType === "external" ? Utils.cardinalFromNormal(-v.nx * w.innerSide, -v.ny * w.innerSide, st.northDeg || 0).code : "Int.";
      const uInfo = Utils.estimateWallUValue(w);
      return {
        name: w.wallCode ? `Parete ${w.wallCode}` : `Parete ${i + 1}`,
        type: w.wallType==="boundary"?"Confine":isPar ? "Parapetto" : (isPart ? "Tramezzo (2 facce)" : "Esterno (1 faccia int.)"),
        isPart, isExtWall: w.wallType === "external", exp, faces, len, h: w.height, g, d, net: net1, netCME: net1 * faces,
        uVal: uInfo.u, uNote: uInfo.note
      };
    });
    const totInt = rooms.filter(r => !r.isExt).reduce((s, x) => s + x.floor, 0);
    const totExt = rooms.filter(r => r.isExt).reduce((s, x) => s + x.floor, 0);
    const totV = rooms.reduce((s, x) => s + (x.isExt?0:x.floor*x.h), 0);
    // Indicative thermal dispersing envelope surface: external walls + floor + ceiling
    const extWallArea = walls.filter(w => w.isExtWall).reduce((s, x) => s + x.g, 0);
    const heatedV=rooms.reduce((s,x,i)=>s+(VillaTools.heated(st.rooms[i],st)?x.floor*x.h:0),0);
    const contact=heatedContact(st,st.floors||[]);
    const sDisp = +(extWallArea + totInt * 2 - contact).toFixed(2);
    const svRatio = totV > 0.1 ? +(sDisp / totV).toFixed(2) : 0;
    const raiRisk=rooms.filter(r=>r.rai.status==="pending"&&(!r.rai.illuminatingOk||!r.rai.openableOk)).length;
    const raiPending=rooms.filter(r=>r.rai.status==="pending").length;
    const raiOk=rooms.filter(r=>r.rai.status==="ok").length;
    const raiKoCount = rooms.filter(r => r.rai.status === "ko").length;
    return {
      rooms, walls, cmeThreshold, raiRatioGlobal, glassFactor,
      totG: walls.reduce((s, x) => s + x.g, 0),
      totD: walls.reduce((s, x) => s + x.d, 0),
      totN: walls.reduce((s, x) => s + x.net, 0),
      totNCME: walls.reduce((s, x) => s + x.netCME, 0),
      totP: walls.reduce((s, x) => s + x.len, 0),
      totF: totInt, totExt, totV, heatedV, sDisp, svRatio, raiKoCount, raiRisk, raiPending, raiOk
    };
  }
  function render() {
    const d = computeData(), st = ProjectStore.state, site = st.site || {};
    const E = Security.escHtml;
    document.getElementById("schedKPI").innerHTML = VillaTools.numbers(d,st); document.getElementById("pickSched").value=st.activeFloorId;
    const cardMS = document.getElementById("cardMultiStorey");
    const tblMS = document.getElementById("tblStoreys");
    const allFl = ProjectStore.getAllFloorsData ? ProjectStore.getAllFloorsData() : [];
    if (cardMS && tblMS) {
      if (allFl.length > 1) {
        cardMS.style.display = "block";
        let sumInt = 0, sumExt = 0, sumVol = 0, sumWalls = 0;
        const flRows = allFl.map(fl => {
          const isAct = fl.id === st.activeFloorId;
          let fInt = 0, fExt = 0, fVol = 0;
          for (const rm of (fl.rooms || [])) {
            const m = Utils.computeRoomNetArea(rm, fl.walls || [], fl.columns || []);
            const isExt = Utils.isRoomExternal(rm);
            const hEff = Utils.getRoomEffectiveHeight(rm, fl.height || st.roomHeight);
            if (isExt) fExt += m.netArea;
            else { fInt += m.netArea; if(VillaTools.heated(rm,fl))fVol += m.netArea * hEff.hm; }
          }
          sumInt += fInt; sumExt += fExt; sumVol += fVol; sumWalls += (fl.walls || []).filter(w=>w.wallType!=="parapet").length;
          return `<tr style="${isAct ? 'background:rgba(56,189,248,0.12);' : ''}"><td><b>${E(fl.code)}</b> ${isAct ? '<span class="rai-badge rai-ok">Attivo</span>' : ''}</td><td>${E(fl.name)}</td><td>${fl.elevation >= 0 ? "+" : ""}${(fl.elevation||0).toFixed(2)} m</td><td>${(fl.height||2.7).toFixed(2)} m</td><td><b>${fInt.toFixed(2)} m²</b></td><td>${fExt.toFixed(2)} m²</td><td><b>${fVol.toFixed(2)} m³</b></td><td>${(fl.walls||[]).filter(w=>w.wallType!=="parapet").length}</td></tr>`;
        }).join("");
        tblMS.innerHTML = `<thead><tr><th>Cod.</th><th>Piano (IfcBuildingStorey)</th><th>Quota</th><th>H</th><th>Int. Netto</th><th>Esterni</th><th>Vol. riscaldato</th><th>Pareti</th></tr></thead><tbody>${flRows}<tr class="tot-row"><td colspan="4">TOTALE EDIFICIO (${allFl.length} PIANI)</td><td>${sumInt.toFixed(2)} m²</td><td>${sumExt.toFixed(2)} m²</td><td>${sumVol.toFixed(2)} m³</td><td>${sumWalls}</td></tr></tbody>`;
      } else {
        cardMS.style.display = "none";
      }
    }
    const rCtrl = document.getElementById("tblRoomsControls");
    if (rCtrl) rCtrl.innerHTML = `
      <span>¹ Sì = terminale o sistema dichiarato. No = nessun terminale rilevato, da verificare. Seleziona Sì per posizionarlo in pianta.</span><span>Verifica RAI (D.M. 5/7/75)</span>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        <select data-schedule="rai" aria-label="Soglia del rapporto aeroilluminante">
          <option value="8" ${raiRatioGlobal===8?'selected':''}>Soglia 1/8 (D.M. 5/7/75)</option>
          <option value="10" ${raiRatioGlobal===10?'selected':''}>Soglia 1/10 (Sottotetti/Loc.)</option>
          <option value="12" ${raiRatioGlobal===12?'selected':''}>Soglia 1/12 (Montani &gt;1000m)</option>
        </select>
        <select data-schedule="glass" aria-label="Quota di vetro netto">
          <option value="1" ${glassFactor===1?'selected':''}>Foro Muro 100%</option>
          <option value="0.85" ${glassFactor===0.85?'selected':''}>Vetro Netto 85%</option>
        </select>
      </div>`;
    document.getElementById("tblRooms").innerHTML = `
      <thead><tr><th>Vano</th><th>Destinazione</th><th>Riscaldato¹</th><th>Pavimento</th><th>Netta (m²)</th><th>H (m)</th><th>Vol. (m³)</th><th>Luce / Aria (m²)</th><th>Confronto Geom. RAI (no agibilità)</th></tr></thead><tbody>` +
      d.rooms.map((r,ix) => {
        const heat=st.rooms[ix].heatSurvey==="no"&&VillaTools.hasHeatTerminal(st.rooms[ix],st)?'<button type="button" class="heatReview" data-review="'+Security.escAttr(r.id)+'">No · terminale presente</button>':r.isExt?"—":VillaTools.heated(st.rooms[ix],st)?'<b class="heatYes">Sì</b>':'<select data-heat="'+ix+'" aria-label="Inserisci terminale"><option value="no">No</option><option value="yes">Sì · inserisci</option></select>';
        const cls = r.rai.status==="pending"?"rai-pending":r.rai.status === "ok" ? "rai-ok" : (r.rai.status === "ko" ? "rai-ko" : "rai-na");
        const noteParts = [r.rai.minAreaNote, r.isAttic ? r.atticNote : ""].filter(Boolean);
        const note = noteParts.length ? `<div style="font-size:9px;color:${r.isAttic && !r.atticOk ? '#f59e0b' : '#94a3b8'};">${E(noteParts.join(" • "))}</div>` : "";
        const hCell = r.isExt ? "—" : (r.isAttic ? `<b>Hm ${r.h.toFixed(2)}</b>` : r.h.toFixed(2));
        return `<tr><td><b>${E(r.code)}</b></td><td>${E(r.use)}${note}</td><td>${heat}</td><td>${E(r.mat)}</td><td><b>${r.floor.toFixed(2)}</b></td><td>${hCell}</td><td>${r.isExt?'0.00':'<b>'+r.vol.toFixed(2)+'</b>'}</td><td>${r.rai.illuminatingArea.toFixed(2)} / ${r.rai.openableArea.toFixed(2)}</td><td><span class="rai-badge ${cls}">${E(r.rai.label)}</span></td></tr>`;
      }).join("") +
      `<tr class="tot-row"><td colspan="4">TOTALE INTERNO NETTO · Riscaldato ${d.heatedV.toFixed(2)} m³ (Esterni: ${d.totExt.toFixed(2)} m²)</td><td>${d.totF.toFixed(2)} m²</td><td>—</td><td>${d.totV.toFixed(2)} m³</td><td colspan="2">Nord: ${Math.round(st.northDeg||0)}° • ${E(site.comune||"")} (${E(site.prov||"")})</td></tr></tbody>`;

    const wCtrl = document.getElementById("tblWallsControls");
    if (wCtrl) wCtrl.innerHTML = `
      <span>Regola detrazione CME:</span>
      <select data-schedule="cme" aria-label="Soglia di detrazione del computo">
        <option value="0" ${cmeThreshold===0?'selected':''}>A vuoto (detrai tutti gli infissi)</option>
        <option value="1" ${cmeThreshold===1?'selected':''}>Vuoto per pieno &lt; 1,00 m² (Standard CME)</option>
        <option value="1.5" ${cmeThreshold===1.5?'selected':''}>Vuoto per pieno &lt; 1,50 m²</option>
      </select>`;
    document.getElementById("tblWalls").innerHTML = `
      <thead><tr><th>Parete</th><th>Tipo</th><th>Esp.</th><th>L (m)</th><th>H (m)</th><th>U (W/m²K)</th><th>Lorda 1F</th><th>Detraz.</th><th>Sup. CME</th></tr></thead><tbody>` +
      d.walls.map(w=>`<tr><td>${E(w.name)}</td><td>${E(w.type)}</td><td><b>${E(w.exp)}</b></td><td>${w.len.toFixed(2)}</td><td>${w.h.toFixed(2)}</td><td>${w.uVal > 0 ? w.uVal.toFixed(2) : "—"}</td><td>${w.g.toFixed(2)}</td><td>-${w.d.toFixed(2)}</td><td><b>${w.netCME.toFixed(2)}</b></td></tr>`).join("") +
      `<tr class="tot-row"><td colspan="3">TOTALE PARETI</td><td>${d.totP.toFixed(2)}</td><td>—</td><td>—</td><td>${d.totG.toFixed(2)}</td><td>-${d.totD.toFixed(2)}</td><td>${d.totNCME.toFixed(2)} m²</td></tr></tbody>`;
    const tblM = document.getElementById("tblMEP");
    if (tblM) {
      const els = ProjectStore.state.electrical || [];
      tblM.innerHTML = `<thead><tr><th>Elemento</th><th>Classe IFC4X3</th><th>Layer</th><th>Quota H (m)</th><th>Dettagli (Moduli / Elementi / kW)</th></tr></thead><tbody>` +
        els.map(e => {
          const hModeLbl = e.hvacMode === "cool" ? "Solo Freddo" : (e.hvacMode === "heat" ? "Solo Caldo" : (e.hvacMode === "both" ? "Caldo+Freddo" : null));
          const det = [e.modules?`${e.modules} Moduli`:null, e.elements?`${e.mat||"Alu"} — ${e.elements} el.`:null, e.btu?`${e.btu} BTU/h`:null, hModeLbl, e.kwCool?`Raffr. ${e.kwCool} kW`:null, e.kwHeat?`Risc. ${e.kwHeat} kW`:null, e.install?e.install:null, e.liters?`${e.liters} L`:null, (!e.btu && e.kw)?`${e.kw} kW`:null, e.radius?`R=${e.radius}m`:null].filter(Boolean).join(" • ") || "—";
          return `<tr><td><b>${E(e.label)}</b></td><td>${E(e.ifcClass||"IfcDistributionElement")}</td><td>${E(e.layer||"IMPIANTI")}</td><td>${(e.zElevation||0).toFixed(2)}</td><td>${E(det)}</td></tr>`;
        }).join("") +
        (ProjectStore.state.stairs || []).filter(sr => sr.kind === "elevator").map(sr => {
          const nFl = sr.servedFloorIds?.length || (sr.autoFloors!==false?ProjectStore.getAllFloorsData().length:sr.floorsCount||1);
          const det = `${nFl} ${nFl === 1 ? "piano" : "piani"}${sr.autoFloors !== false ? " (Auto)" : ""} • ${sr.L.toFixed(2)}×${sr.P.toFixed(2)} m`;
          return `<tr><td><b>🛗 ${E(sr.label)}</b></td><td>IfcTransportElement (.ELEVATOR.)</td><td>TRASPORTO_VERTICALE</td><td>0.00</td><td>${E(det)}</td></tr>`;
        }).join("") + `</tbody>`;
    }
    const tblH = document.getElementById("tblHVAC");
    if (tblH && !site.zona) {
      tblH.innerHTML = "<tbody><tr><td>Imposta la località per le stime di riscaldamento e raffrescamento.</td></tr></tbody>";
    } else if (tblH) {
      const intRooms = d.rooms.filter(r => !r.isExt);
      const fmtKw = (kw, btu, suffix) => (kw === null || kw === undefined) ? "ND" : `${kw.toFixed(2)} ${suffix} (${btu} BTU/h)`;
      const rowsH = intRooms.map(r => {
        const hv = r.hvac;
        const cls = hv.status === "ko" ? "rai-ko" : "rai-na";
        const instCool = fmtKw(hv.instKwCool, hv.instBtuCool, "kW_f");
        const instHeat = fmtKw(hv.instKwHeat, hv.instBtuHeat, "kW_t");
        return `<tr><td><b>${E(r.code)}</b> (${E(r.use)})</td><td>${hv.vol.toFixed(2)} m³</td><td>${hv.reqKwCool.toFixed(2)} kW_f (${hv.reqBtuCool} BTU/h)</td><td>${hv.reqKwHeat.toFixed(2)} kW_t</td><td>Raffr: ${E(instCool)}<br>Risc: ${E(instHeat)}</td><td><span class="rai-badge ${cls}">${E(hv.label)}</span></td></tr>`;
      }).join("");
      const totReqKwC=intRooms.reduce((s,r)=>s+r.hvac.reqKwCool,0);
      const totReqBtu = intRooms.reduce((s, r) => s + r.hvac.reqBtuCool, 0);
      const totReqKwH = intRooms.reduce((s, r) => s + r.hvac.reqKwHeat, 0);
      const knownCool = intRooms.filter(r => r.hvac.instKwCool !== null).reduce((s, r) => s + r.hvac.instKwCool, 0);
      const knownHeat = intRooms.filter(r => r.hvac.instKwHeat !== null).reduce((s, r) => s + r.hvac.instKwHeat, 0);
      const anyCool = intRooms.some(r => r.hvac.instKwCool !== null);
      const anyHeat = intRooms.some(r => r.hvac.instKwHeat !== null);
      tblH.innerHTML = `<thead><tr><th>Vano</th><th>Vol. Netto</th><th>Ipotesi Vol. Raffr.</th><th>Ipotesi Vol. Risc. (Z.${E(site.zona||"ND")})</th><th>Potenza Dichiarata (kW_f / kW_t)</th><th>Esito Orientativo (no L.10)</th></tr></thead><tbody>${rowsH}<tr class="tot-row"><td>TOTALE ABITAZIONE</td><td>${d.totV.toFixed(2)} m³</td><td>${totReqKwC.toFixed(2)} kW_f (${totReqBtu} BTU/h)</td><td>${totReqKwH.toFixed(2)} kW_t</td><td>Raffr: ${anyCool ? knownCool.toFixed(2) + " kW_f" : "ND"} · Risc: ${anyHeat ? knownHeat.toFixed(2) + " kW_t" : "ND"}</td><td>Ipotesi orientativa (verifica termotecnica richiesta)</td></tr></tbody>`;
    }
  }
  function buildCSVString() {
    const state=ProjectStore.state, site=state.site||{},rows=[];
    const levels=ProjectStore.getAllFloorsData().map(f=>f.id===state.activeFloorId?{...f,...state,id:f.id}:f);
    const num=x=>typeof x==="number"?String(x).replace(".",","):x;
    for(const f of levels){
    const st={...state,...f,floors:levels,activeFloorId:f.id,roomHeight:f.height||state.roomHeight};
    const d=computeData(st);
    rows.push(["Piano",f.code||f.id,f.name||""],
      ["Comune","Provincia","Zona_Climatica","Gradi_Giorno","T_Est_C","Nord_Deg","S_Disp_stimata_mq","Rapporto_SV_indicativo","Volume_riscaldato_mc"],
      [site.comune||"", site.prov||"", site.zona||"", site.gg||"", site.tEst??"", Math.round(st.northDeg||0), d.sDisp.toFixed(2).replace(".",","), d.svRatio.toFixed(2).replace(".",","),d.heatedV.toFixed(2).replace(".",",")],
      [],
      ["Vano","Destinazione","Ambito","Materiale","Sup_Lorda_mq","Sup_Netta_mq","Perimetro_m","Altezza_m","Vol_Netto_mc","Riscaldato","Vol_Netto_Risc_mc","S_Illuminante_mq","S_Apribile_mq","Soglia_RAI","Esito_RAI"],
      ...d.rooms.map((r,j)=>[r.code,r.use,r.isExt?"Esterno":"Interno",r.mat,r.grossFloor.toFixed(2).replace(".",","),r.floor.toFixed(2).replace(".",","),r.perim.toFixed(2).replace(".",","),r.isExt?"0":r.h.toFixed(2).replace(".",","),r.vol.toFixed(2).replace(".",","),r.isExt?"":VillaTools.heated(st.rooms[j],st)?"Si":"No",(VillaTools.heated(st.rooms[j],st)?r.vol:0).toFixed(2).replace(".",","),(r.rai.illuminatingArea??0).toFixed(2).replace(".",","),(r.rai.openableArea??0).toFixed(2).replace(".",","),`1/${r.rai.ratio}`,r.rai.label]),
      [],
      ["Parete","Tipo","Esposizione","L_m","H_m","U_W_m2K","Lorda_1F_mq","Detraz_CME_mq","Netta_1F_mq","Sup_Intonaco_CME_mq"],
      ...d.walls.map(w=>[w.name,w.type,w.exp,w.len.toFixed(2).replace(".",","),w.h.toFixed(2).replace(".",","),w.uVal>0?w.uVal.toFixed(2).replace(".",","):"",w.g.toFixed(2).replace(".",","),w.d.toFixed(2).replace(".",","),w.net.toFixed(2).replace(".",","),w.netCME.toFixed(2).replace(".",",")]),
    []);
    }
    return "\uFEFF" + rows.map(r => r.map(v=>Security.csvSafeCell(num(v))).join(";")).join("\r\n");
  }
  function exportCSV() {
    const csv = buildCSVString();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = Security.sanitizeFileName(`${ProjectStore.state.name}_abachi_RAI_CME.csv`, "abachi.csv");
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    Utils.toast("CSV CME + RAI (protetto anti-formula) scaricato!");
  }
  function buildInDrawingTables(st = ProjectStore.state) {
    const u = st.unit;
    if (!st.walls.length) return { tables: [], x0: 6.5, yTop: 4.5 };
    let maxX = -1e9, maxY = -1e9;
    for (const w of st.walls) { maxX = Math.max(maxX, w.x1, w.x2); maxY = Math.max(maxY, w.y1, w.y2); }
    const x0 = +(maxX + 1.85).toFixed(2), yTop = +(maxY - 0.05).toFixed(2);
    const ops = st.openings || [];
    const opRows = ops.map(op => [
      (op.hasShutterBox && (op.kind==="window"||op.kind==="french_door")) ? `${op.code},c` : op.code,
      op.kind === "door" ? "Porta" : (op.kind === "window" ? "Finestra" : (op.kind === "french_door" ? "Porta-Fin." : "Apertura")),
      `${Utils.fmtDim(op.width, u)}x${Utils.fmtDim(op.height, u)}`,
      op.kind === "window" ? `Hp=${Utils.fmtDim(op.zElevation, u)}` : (op.swingDir || "—")
    ]);
    if (!opRows.length) opRows.push(["—", "Nessun infisso", "—", "—"]);
    const els = st.electrical || [];
    const rads = els.filter(e => e.kind === "radiator");
    const totElem = rads.reduce((s, r) => s + (parseInt(r.elements, 10) || 8), 0);
    const radRows = rads.map((r, i) => [
      `T${i + 1}`,
      r.mat || "Alluminio",
      `${r.elements || 8} el.`,
      `H=${Utils.fmtDim(r.zElevation || 0.5, u)}`
    ]);
    radRows.push(["TOT", `${rads.length} termosif.`, `${totElem} el.`, "—"]);
    const nPrese = els.filter(e => e.kind === "outlet").length;
    const nPlacche = els.filter(e => e.kind === "switch").length;
    const nPulsEm = els.filter(e => e.kind === "pulsante_em").length;
    const nLuci = els.filter(e => e.kind === "ceiling_light" || e.kind === "wall_sconce" || e.kind === "wall_sconce_ext" || e.kind === "luce_em").length;
    const nQuadri = els.filter(e => e.kind === "panel").length;
    const nFire = els.filter(e => e.layer === "SICUREZZA_ANTINCENDIO").length;
    const mepRows = [
      ["Prese FM", String(nPrese)],
      ["Interruttori / Placche", String(nPlacche)],
      ["Pulsanti Emergenza", String(nPulsEm)],
      ["Punti Luce / Emergenza", String(nLuci)],
      ["Quadri Elettrici", String(nQuadri)],
      ["Presidi Antincendio Tot.", String(nFire)]
    ];
    return {
      x0, yTop,
      tables: [
        { title: "TAB. 1 - ABACO INFISSI", cols: [0.75, 1.65, 1.55, 1.45], headers: ["COD", "TIPO", `L x H (${u})`, "NOTE"], rows: opRows },
        { title: "TAB. 2 - ABACO TERMOSIFONI", cols: [0.75, 1.95, 1.35, 1.35], headers: ["ID", "TIPOLOGIA", "ELEMENTI", "QUOTA"], rows: radRows },
        { title: "TAB. 3 - PRESE E IMPIANTI", cols: [4.15, 1.25], headers: ["COMPONENTE", "Q.TA"], rows: mepRows }
      ]
    };
  }
  function assetRows(){
    const s=ProjectStore.state;
    const rows=[["Versione","Comune","Piano","Vano","Destinazione","Ambito","Netto m²","Altezza media m","Volume interno m³","Porte","Finestre","Porte finestre","Altre aperture","RAI indicativo","Soglia","Illuminante m²","Apribile m²","Impianti rilevati","Dettaglio impianti","ID vano"]];
    for(const level of ProjectStore.getAllFloorsData()){
      const f=level.id===s.activeFloorId?s:level;
      const walls=f.walls||[],rooms=f.rooms||[],ops=f.openings||[];
      const hosted=(el,isOpening)=>{
        const w=walls.find(w=>w.id===el.hostWallId);
        if(!w)return el.hostWallId?null:el;
        const v=Utils.wallVec(w),d=(el.distanceFromStart||0)+(isOpening?el.width/2:0);
        const off=isOpening?Utils.getWallOffsets(w).dIn:Utils.getWallMountedOffset(w,el.side,.10);
        return {x:w.x1+v.ux*d+v.nx*off,y:w.y1+v.uy*d+v.ny*off};
      };
      for(const r of rooms){
        const poly=r.poly||[],ext=Utils.isRoomExternal(r);
        const net=Utils.computeRoomNetArea(r,walls,f.columns||[]).netArea;
        const h=Utils.getRoomEffectiveHeight(r,level.height||s.roomHeight).hm;
        const rai=Utils.computeRoomRAI(r,walls,ops,rooms,raiRatioGlobal,glassFactor);
        const openings=ops.filter(o=>{
          const p=hosted(o,true);
          return p&&poly.some((a,i)=>{const b=poly[(i+1)%poly.length];return Utils.projectPointOnSegment(p.x,p.y,a.x,a.y,b.x,b.y).dist<.14});
        });
        const counts=["door","window","french_door"].map(k=>openings.filter(o=>o.kind===k).length);
        const plant=(f.electrical||[]).filter(e=>{const p=hosted(e,false);return p&&Utils.pointInPoly(p.x,p.y,poly)});
        const detail=new Map();
        for(const e of plant){const k=e.kind||"altro";detail.set(k,(detail.get(k)||0)+1)}
        const num=v=>Number.isFinite(v)?+v.toFixed(2):"";
        rows.push([Exporters.APP_VERSION_TAG,s.site?.comune||"",level.code||level.name||level.id,r.code,r.use,ext?"Esterno":"Interno",num(net),ext?"":num(h),ext?"":num(net*h),...counts,openings.length-counts.reduce((a,b)=>a+b),rai.label,ext?"":"1/"+rai.ratio,ext?"":num(rai.illuminatingArea),ext?"":num(rai.openableArea),plant.length,[...detail].map(([k,n])=>k+" × "+n).join(", "),r.globalId||r.id]);
      }
    }
    return rows;
  }
  function exportAssets(fmt){
    const rows=assetRows();
    if(rows.length===1)return Utils.toast("Crea un vano prima di esportare la scheda.");
    let blob;
    if(fmt==="CSV"){
      const csv=rows.map(row=>row.map(v=>Security.csvSafeCell(typeof v==="number"?String(v).replace(".",","):String(v??""))).join(";")).join("\r\n");
      blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"});
    }else{
      const xml=v=>String(v??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
      const mime="application/vnd.oasis.opendocument.spreadsheet",ns="urn:oasis:names:tc:opendocument:xmlns:";
      const prolog='<?xml version="1.0" encoding="UTF-8"?>';
      const manifest=prolog+'<manifest:manifest xmlns:manifest="'+ns+'manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="'+mime+'"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>';
      const content=prolog+'<office:document-content office:version="1.2" xmlns:office="'+ns+'office:1.0" xmlns:table="'+ns+'table:1.0" xmlns:text="'+ns+'text:1.0" xmlns:style="'+ns+'style:1.0"><office:automatic-styles><style:style style:name="column" style:family="table-column"><style:table-column-properties style:column-width="4.3cm"/></style:style></office:automatic-styles><office:body><office:spreadsheet><table:table table:name="Patrimonio"><table:table-column table:style-name="column" table:number-columns-repeated="'+rows[0].length+'"/>'+rows.map(row=>'<table:table-row>'+row.map(v=>'<table:table-cell office:value-type="'+(typeof v==="number"?'float" office:value="'+v:'string')+'"><text:p>'+xml(v)+'</text:p></table:table-cell>').join("")+'</table:table-row>').join("")+'</table:table></office:spreadsheet></office:body></office:document-content>';
      blob=new Blob([Exporters.buildPortableZipBlob([{name:"mimetype",content:mime},{name:"content.xml",content},{name:"META-INF/manifest.xml",content:manifest}])],{type:mime});
    }
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=Security.sanitizeFileName((ProjectStore.state.name||"OpenRilievo")+"_Patrimonio."+fmt.toLowerCase(),"Patrimonio."+fmt.toLowerCase());a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    Utils.toast("Scheda per vano. Verifica le associazioni geometriche e le aperture condivise.");
  }

  return { assetRows,exportAssets,computeData, render, buildCSVString, exportCSV, buildInDrawingTables, setCmeThreshold, setRaiRatio, setGlassFactor, getRaiRatio: () => raiRatioGlobal, getGlassFactor: () => glassFactor };
})();

