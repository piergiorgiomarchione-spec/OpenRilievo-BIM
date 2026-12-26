const UI = (() => {
  let activeTab = "plan2d", activeCat = "arredi";
  let bootReady = false;
  const SNAP_MODES = [90, 45, 15, 0];

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".view-pane").forEach(p => p.classList.toggle("active", p.id === "pane-" + tab));
    requestAnimationFrame(() => {
      if (tab === "plan2d") Plan2D.resize();
      if (tab === "photo360") Viewer360.resize();
      if (tab === "view3d") { WebGL3D.resize(); WebGL3D.rebuildScene(); WebGL3D.resetCamera(); requestAnimationFrame(() => WebGL3D.resize()); }
      if (tab === "schedules") Schedules.render();
      positionMiniMenu();
    });
  }
  let _lastFocusedBeforeModal = null;
  const openModal = id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (document.activeElement && document.activeElement !== document.body && !el.contains(document.activeElement)) {
      _lastFocusedBeforeModal = document.activeElement;
    }
    el.classList.add("open");
    const foc = el.querySelector('button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]');
    if (foc && typeof foc.focus === "function") setTimeout(() => { try { foc.focus(); } catch (_) {} }, 20);
  };
  const closeModals = () => {
    FeedbackHub.stopDictation();
    document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
    const prev = _lastFocusedBeforeModal;
    _lastFocusedBeforeModal = null;
    if (prev && typeof prev.focus === "function" && document.contains(prev)) {
      try { prev.focus(); } catch (_) {}
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if(e.defaultPrevented||document.querySelector("dialog[open]"))return;
        e.preventDefault();
        if (_cdResolve) return _closeCompactDialog(null);
        const open=id=>document.getElementById(id)?.classList.contains("open");
        if(open("modalWallPhoto"))return WallPhoto.close();
        if(open("modalScanner"))return WalkScanner.close();
        if(document.querySelector(".modal-backdrop.open"))return closeModals();
        if(open("wallDrawHud"))return Plan2D.stopWallDraw();
        if(document.querySelector("#morePopover.open,#wallPopover.open,#toolsPopover.open,#dockFlyout.open,#recentPopover.open,#objStyleMenu.open,#parapetFigureMenu.open")){
          closeMorePopover();closeWallPopover();closeToolsPopover();closeFlyout();closeParapetMenu();closeObjectStyleMenu();closeRecentPopover();return;
        }
        if(ProjectStore.selected)ProjectStore.setSelected(null,false);
      }
    });
  }

  // COMPACT CUSTOM DIALOGS (Replaces ALL native window.prompt / window.confirm -> ZERO "Questa pagina dice"!)
  let _cdResolve = null;
  function _closeCompactDialog(val) {
    const dlg = document.getElementById("modalCompactDialog");
    if (dlg) dlg.classList.remove("open");
    const r = _cdResolve; _cdResolve = null;
    if (r) r(val);
  }
  function _openCompactDialog({ title, message = "", fields = [], okLabel = "✓ OK", danger = false, cancelLabel = "Annulla" }) {
    return new Promise(resolve => {
      if (_cdResolve) _closeCompactDialog(null);
      _cdResolve = resolve;
      const dlg = document.getElementById("modalCompactDialog");
      const tEl = document.getElementById("cdTitle"), mEl = document.getElementById("cdMsg"), fEl = document.getElementById("cdFields");
      const okBtn = document.getElementById("btnCdOk");
      tEl.textContent = title || "Modifica";
      mEl.textContent = message || "";
      mEl.style.display = message ? "block" : "none";
      fEl.textContent = "";
      fEl.className = fields.length === 2 ? "dual" : "";
      fEl.style.display = fields.length ? "grid" : "none";
      const inputs = fields.map(cfg => {
        const wrap = document.createElement("div"); wrap.className = "field";
        if (cfg.label) { const lb = document.createElement("label"); lb.textContent = cfg.label; wrap.appendChild(lb); }
        const inp = document.createElement("input");
        inp.type = cfg.inputMode === "password" ? "password" : "text";
        inp.inputMode = inp.type === "password" ? "text" : cfg.inputMode || "decimal";
        inp.autocomplete = "off";
        inp.value = cfg.value !== undefined ? String(cfg.value) : "";
        inp.addEventListener("keydown", e => {
          if (e.key === "Enter") { e.preventDefault(); okBtn.click(); }
          else if (e.key === "Escape") { e.preventDefault(); _closeCompactDialog(null); }
        });
        wrap.appendChild(inp); fEl.appendChild(wrap);
        return inp;
      });
      document.getElementById("btnCdCancel").textContent = cancelLabel;
      okBtn.textContent = okLabel;
      okBtn.className = danger ? "btn sm danger" : "btn sm primary";
      okBtn.style.background = danger ? "" : "#16a34a";
      okBtn.style.borderColor = danger ? "" : "#22c55e";
      okBtn.onclick = () => {
        if (!inputs.length) _closeCompactDialog(true);
        else if (inputs.length === 1) _closeCompactDialog(inputs[0].value);
        else _closeCompactDialog(inputs.map(i => i.value));
      };
      document.getElementById("btnCdCancel").onclick = () => _closeCompactDialog(inputs.length ? null : false);
      document.getElementById("btnCdClose").onclick = () => _closeCompactDialog(null);
      dlg.onclick = (e) => { if (e.target === dlg) _closeCompactDialog(null); };
      dlg.classList.add("open");
      if (inputs[0]) setTimeout(() => { inputs[0].focus(); inputs[0].select(); }, 30);
    });
  }
  function askInput(title, label, value = "", inputMode = "decimal") {
    return _openCompactDialog({ title, fields: [{ label, value, inputMode }], okLabel: "✓ Conferma" });
  }
  function askDualInput(title, label1, value1, label2, value2) {
    return _openCompactDialog({ title, fields: [{ label: label1, value: value1, inputMode: "decimal" }, { label: label2, value: value2, inputMode: "decimal" }], okLabel: "✓ Conferma" });
  }
  function askConfirm(title, message, okLabel = "✓ Conferma", danger = false, cancelLabel = "Annulla") {
    return _openCompactDialog({ title, message, fields: [], okLabel, danger, cancelLabel });
  }
  const closeWallPopover = () => { const el = document.getElementById("wallPopover"); if (el) el.classList.remove("open"); };
  const closeToolsPopover = () => { const el = document.getElementById("toolsPopover"); if (el) el.classList.remove("open"); };
  const closeMorePopover = () => { const el = document.getElementById("morePopover"); if (el) el.classList.remove("open"); };

  // SEMANTIC MINI-MENU: Only shows context-compatible buttons for the selected object!
  function syncWallJoinHud() {
    const hud = document.getElementById("wallJoinHud");
    const lbl = document.getElementById("wjLbl");
    const btn = document.getElementById("btnWjJoin");
    const bj3 = document.getElementById("btnJoinWalls3D");
    const bs3 = document.getElementById("btnSelect3D");
    const on = ProjectStore.multiWallMode && (activeTab === "plan2d" || activeTab === "view3d");
    const cnt = ProjectStore.selectedWallIds.size;
    if (hud) hud.classList.toggle("open", on && (cnt<1 || ProjectStore.joinPickMode));
    if (bj3) bj3.classList.toggle("active", ProjectStore.multiWallMode);
    if (bs3) bs3.classList.toggle("active", !ProjectStore.multiWallMode && !(document.getElementById("btnDrawWall3D") && document.getElementById("btnDrawWall3D").classList.contains("active")));
    if (on && lbl && btn) {
      if (ProjectStore.joinPickMode && cnt === 1) { lbl.textContent = "🔗 Tocca il 2° muro da collegare"; btn.disabled = true; }
      else if (cnt === 0) { lbl.textContent = "🧱 Tocca il 1° muro da collegare"; btn.disabled = true; }
      else if (cnt === 1) { lbl.textContent = "🧱 1 muro — Tocca il 2° muro"; btn.disabled = true; }
      else if (cnt === 2) { lbl.textContent = "🧱 2 muri selezionati"; btn.disabled = false; }
      else { lbl.textContent = `🧱 ${cnt} muri (selezionane 2 per Collega)`; btn.disabled = true; }
    }
  }
  function positionMiniMenu() {
    const lock=document.getElementById("furnLock28");
    if(lock)lock.hidden=!(ProjectStore.furnitureMode&&["plan2d","view3d"].includes(activeTab));
    syncWallJoinHud();
    const mm = document.getElementById("miniMenu"), sel = ProjectStore.selected, obj = ProjectStore.getSelectedObj();
    const dock12=["furniture","stair","electrical","column"].includes(sel?.type);
    mm.classList.toggle("dock12",dock12);
    document.getElementById("fitKitchen").hidden=obj?.kind!=="kitchen";
    if (!sel || sel.type === "north" || !obj || (activeTab !== "plan2d" && activeTab !== "view3d")) { mm.classList.remove("open"); return; }
    const pos=dock12?{x:0,y:0}:(activeTab==="plan2d"?Plan2D.getSelectedScreenPos():WebGL3D.getSelectedScreenPos())||(sel.type==="wall"&&ProjectStore.selectedWallIds.size>1?{x:0,y:0}:null);
    if(!pos && !(sel.type==="wall"&&ProjectStore.selectedWallIds.size>1)){mm.classList.remove("open");return}
    const ws = document.getElementById("workspace").getBoundingClientRect();
    document.getElementById("mmMeasures5").hidden=!(sel.type==="opening"&&activeTab==="plan2d");
    mm.classList.toggle("forOpening",sel.type==="opening");
    const panel6=document.getElementById("opPanel6");
    const wall6=activeTab==="view3d"&&sel.type==="opening"&&ProjectStore.getWallById(obj.hostWallId);
    panel6.hidden=!wall6;mm.classList.toggle("opFocus6",!!wall6);
    if(wall6){
      const span=Utils.getWallClearSpan(wall6,ProjectStore.state.walls),u=ProjectStore.state.unit;
      const fmt=n=>String(Utils.fmtDim(n,u)).replace(".",",")+" "+u;
      const a=obj.distanceFromStart-span.startTrim,b=span.clearLen-a-obj.width;
      const put=(id,t)=>{const el=document.getElementById(id);if(el.textContent!==t)el.textContent=t;};
      put("opSummary6",[obj.code,wall6.wallCode?"Parete "+wall6.wallCode:"","H "+fmt(obj.height),obj.zElevation>.001?"Soglia "+fmt(obj.zElevation):""].filter(Boolean).join(" · "));
      put("distStart6",fmt(a));put("distWide6",fmt(obj.width));put("distEnd6",fmt(b));
    }
    const isTopTight = pos.y < 105;
    mm.style.transform = isTopTight ? "translate(-50%, 26px)" : "translate(-50%, calc(-100% - 26px))";
    mm.style.left = Utils.clamp(pos.x, 112, Math.max(112, ws.width - 112)) + "px";
    mm.style.top = Utils.clamp(pos.y, 48, Math.max(80, ws.height - 56)) + "px";

    if(activeTab==="plan2d"&&sel.type==="room"){
      mm.style.top="0px";mm.style.left="62px";
      mm.style.transform="translate(-50%, 52px)";
    }
    const isBgSel = sel.type === "bgplan";
    const isNorthSel = sel.type === "north";
    const canRot = (!isBgSel && (isNorthSel || sel.type === "furniture" || sel.type === "column" || sel.type === "stair" || (sel.type === "opening" && obj.kind === "door" && obj.doorType!=="basculante")));
    const canMir = (!isBgSel && (isNorthSel || sel.type === "furniture" || sel.type === "stair" || (sel.type === "opening" && obj.kind !== "window" && obj.doorType!=="basculante")));
    const isWallSel = (sel.type === "wall" || sel.type === "wall_endpoint");
    const isParSel = isWallSel && obj && obj.wallType === "parapet";
    const objStyles = (!isBgSel && !isParSel) ? getObjectStyleOptions(sel, obj) : null;

    const mnBtn = document.getElementById("mmMoveNorth");
    if (mnBtn) {
      mnBtn.style.display = isNorthSel ? "inline-flex" : "none";
      mnBtn.classList.toggle("active", !!(typeof Plan2D !== "undefined" && Plan2D.northPinMove));
    }
    const bgCal = document.getElementById("mmBgCalib");
    const bgWal = document.getElementById("mmBgWalls");
    const bgOpn = document.getElementById("mmBgOpenings");
    const bgRms = document.getElementById("mmBgRooms");
    const bgRec = document.getElementById("mmBgRectify"); if (bgRec) bgRec.style.display = isBgSel ? "inline-flex" : "none";
    if (bgCal) bgCal.style.display = isBgSel ? "inline-flex" : "none";
    if (bgWal) bgWal.style.display = isBgSel ? "inline-flex" : "none";
    if (bgOpn) bgOpn.style.display = (isBgSel && ProjectStore.state.walls.length > 0) ? "inline-flex" : "none";
    const bgSym = document.getElementById("mmBgSymbols"); if (bgSym) bgSym.style.display = isBgSel ? "inline-flex" : "none";
    if (bgRms) bgRms.style.display = (isBgSel && ProjectStore.state.walls.length >= 3) ? "inline-flex" : "none";

    const psBtn = document.getElementById("mmParapetStyle");
    if (psBtn) {
      const hasSt = !isBgSel && (isParSel || !!(objStyles && objStyles.items.length > 1));
      psBtn.style.display = hasSt ? "inline-flex" : "none";
      psBtn.title = isParSel ? "Scegli Stile Parapetto a figure (Muratura / Ringhiera / Vetro)" : "Scegli Stile / Modello rapido a figure";
    }
    // Compact wall menu (v1.0.1): keep only 4 essential non-cluttering icons (Foto, 30<->10, Prop, Del);
    // show Multi/Collega only when multiWallMode is active (Filo Fisso & 90° remain in ⚙ Proprietà / Strum.!)
    const rfBtn = document.getElementById("mmWallRefLine");
    if (rfBtn) rfBtn.style.display = "none";
    const wtBtn = document.getElementById("mmWallType");
    if (wtBtn) {
      wtBtn.style.display = (isWallSel && !isParSel) ? "inline-flex" : "none";
      if(isWallSel&&!isParSel){
        const cm=+(obj.thickness*100).toFixed(1),key=ProjectStore.wallPreset(obj);
        const group=Array.from(ProjectStore.selectedWallIds).map(ProjectStore.getWallById).filter(Boolean);
        const mixed=group.length>1&&group.some(w=>w.wallType!==obj.wallType);
        const title=(ProjectStore.wallPresets.find(([k])=>k===key)?.[1]||"Parete")+" · "+cm+" cm"+(obj.thicknessKnown===false?" (stimato)":"")+" · modifica spessore nelle proprietà";
        wtBtn.title=title;
        if(wtBtn.dataset.wall!==obj.id+":"+key+":"+mixed){
          wtBtn.dataset.wall=obj.id+":"+key+":"+mixed;
          wtBtn.replaceChildren(...(mixed?[new Option("Tipi diversi","")]:[]),...ProjectStore.wallPresets.map(([k,t])=>new Option(t,k)));
          if(mixed)wtBtn.options[0].disabled=true;
        }
        wtBtn.value=mixed?"":key;
      }
    }
    const ids10=Array.from(ProjectStore.selectedWallIds),group10=isWallSel&&ids10.length>1;
    mm.classList.toggle("wallGroup10",group10);
    const like10=document.getElementById("mmLike10");
    if(like10){
      const src=group10&&ProjectStore.getWallById(ids10[0]);
      const enabled=group10&&ids10.every(id=>ProjectStore.getWallById(id)?.wallType!=="parapet");
      like10.style.display=enabled?"inline-flex":"none";
      like10.textContent="Come "+(src?.wallCode||"primo");
      if(group10&&wtBtn&&!enabled)wtBtn.style.display="none";
    }
    const mwBtn = document.getElementById("mmMultiWall");
    if (mwBtn) {
      mwBtn.title="Riduci la selezione a un muro";mwBtn.setAttribute?.("aria-label","Riduci la selezione a un muro");mwBtn.style.display = (group10) ? "inline-flex" : "none";
      mwBtn.classList.toggle("active", ProjectStore.multiWallMode && !ProjectStore.joinPickMode);
      mwBtn.textContent = `🧱×${ProjectStore.selectedWallIds.size}`;
    }
    const jBtn = document.getElementById("mmJoinWalls");
    if (jBtn) {
      jBtn.title="Raccorda a spigolo vivo o unisci a T";jBtn.style.display = (group10&&ids10.length===2) ? "inline-flex" : "none";
      jBtn.classList.toggle("active", !!ProjectStore.joinPickMode);
    }
    const sqBtn = document.getElementById("mmStraight90");
    if (sqBtn) sqBtn.style.display = "none";
    const wpBtn = document.getElementById("mmWallPhoto");
    if (wpBtn) wpBtn.style.display = isWallSel ? "inline-flex" : "none";
    document.getElementById("mmRot").style.display = canRot ? "inline-flex" : "none";
    document.getElementById("mmMirror").style.display = canMir ? "inline-flex" : "none";
    document.getElementById("mmProps").style.display = isNorthSel ? "none" : "inline-flex";
    document.getElementById("mmDel").style.display = isNorthSel ? "none" : "inline-flex";
    mm.classList.add("open");
    if(sel.type==="opening"){
      // Distanzia il menu dal serramento e dalla sua catena di quote.
      const pane=activeTab==="plan2d"?Plan2D.canvas:WebGL3D.canvas;
      const r=pane.getBoundingClientRect(),bw=mm.offsetWidth,bh=mm.offsetHeight;
      const host=ProjectStore.getWallById(obj.hostWallId),p=ProjectStore.getHostedWorld(obj);
      const mid=activeTab==="plan2d"?Plan2D.worldToScreen(p.x,p.y):pos;
      const vertical=activeTab==="plan2d"&&host&&Math.abs(host.y2-host.y1)>Math.abs(host.x2-host.x1);
      const x=vertical?(mid.x<r.width/2?r.width-bw-10:10):(r.width-bw)/2;
      const actions=document.getElementById("floatingUndoRedo")?.getBoundingClientRect();
      const bottom=Math.min(r.height-10,actions?.height?actions.top-r.top-8:r.height-60);
      const bar6=wall6&&document.getElementById("bar3DControls")?.getBoundingClientRect();
      const top6=bar6&&bar6.height?Math.max(4,bar6.bottom-r.top+6):55;
      const y=mid.y<(wall6?(top6+bottom)/2:r.height/2)?bottom-bh:top6;
      mm.style.transform="none";
      mm.style.left=Math.round(r.left-ws.left+Utils.clamp(x,4,Math.max(4,r.width-bw-4)))+"px";
      mm.style.top=Math.round(r.top-ws.top+Utils.clamp(y,4,Math.max(4,r.height-bh-4)))+"px";
    }
  }

  const catSlideMode = { door: "battente", french_door: "battente", wardrobe: "battente" };

  function tileSVG(key, mode) {
    const sc = 'stroke="#7dd3fc" stroke-width="1.4" fill="none"';
    const sf = 'stroke="#38bdf8" stroke-width="1.2" fill="rgba(56,189,248,0.18)"';
    const M = {
      sofa_2p: `<rect x="3" y="6" width="26" height="14" rx="2" ${sf}/><line x1="16" y1="6" x2="16" y2="20" ${sc}/><rect x="3" y="6" width="26" height="4" ${sc}/>`,
      sofa_3p: `<rect x="2" y="6" width="28" height="14" rx="2" ${sf}/><line x1="11" y1="6" x2="11" y2="20" ${sc}/><line x1="21" y1="6" x2="21" y2="20" ${sc}/><rect x="2" y="6" width="28" height="4" ${sc}/>`,
      sofa_pen: `<path d="M2 6h28v16h-9v-7H2z" ${sf}/><line x1="11" y1="6" x2="11" y2="15" ${sc}/><line x1="21" y1="6" x2="21" y2="15" ${sc}/>`,
      sofa_1p: `<rect x="8" y="6" width="16" height="14" rx="3" ${sf}/><rect x="8" y="6" width="16" height="4" ${sc}/>`,
      tbl_sq: `<rect x="8" y="4" width="16" height="16" rx="1.5" ${sf}/>`,
      tbl_rd: `<circle cx="16" cy="12" r="8" ${sf}/>`,
      tbl_ov: `<ellipse cx="16" cy="12" rx="12" ry="6.5" ${sf}/>`,
      tbl_rc: `<rect x="3" y="6" width="26" height="12" rx="1.5" ${sf}/>`,
      bed_1: `<rect x="8" y="3" width="16" height="18" rx="2" ${sf}/><rect x="11" y="5" width="10" height="4" rx="1" ${sc}/>`,
      bed_2: `<rect x="4" y="3" width="24" height="18" rx="2" ${sf}/><rect x="6" y="5" width="8" height="4" rx="1" ${sc}/><rect x="18" y="5" width="8" height="4" rx="1" ${sc}/>`,
      bed_bunk: `<rect x="7" y="3" width="16" height="18" rx="1.5" ${sf}/><line x1="25" y1="5" x2="25" y2="19" ${sc}/><line x1="23" y1="8" x2="27" y2="8" ${sc}/><line x1="23" y1="12" x2="27" y2="12" ${sc}/><line x1="23" y1="16" x2="27" y2="16" ${sc}/>`,
      ward_1: mode==="scorrevole" ? `<rect x="8" y="5" width="16" height="14" ${sf}/><line x1="9" y1="17" x2="23" y2="17" stroke="#fbbf24" stroke-width="2"/>` : `<rect x="8" y="5" width="16" height="14" ${sf}/><line x1="8" y1="5" x2="24" y2="19" ${sc}/><line x1="24" y1="5" x2="8" y2="19" ${sc}/>`,
      ward_2: mode==="scorrevole" ? `<rect x="4" y="5" width="24" height="14" ${sf}/><line x1="6" y1="16" x2="17" y2="16" stroke="#fbbf24" stroke-width="1.8"/><line x1="15" y1="18" x2="26" y2="18" stroke="#fbbf24" stroke-width="1.8"/>` : `<rect x="4" y="5" width="24" height="14" ${sf}/><line x1="16" y1="5" x2="16" y2="19" ${sc}/><line x1="4" y1="5" x2="16" y2="19" ${sc}/><line x1="16" y1="5" x2="28" y2="19" ${sc}/>`,
      ward_lin: mode==="scorrevole" ? `<rect x="2" y="6" width="28" height="12" ${sf}/><line x1="4" y1="15" x2="16" y2="15" stroke="#fbbf24" stroke-width="1.8"/><line x1="14" y1="17" x2="28" y2="17" stroke="#fbbf24" stroke-width="1.8"/>` : `<rect x="2" y="6" width="28" height="12" ${sf}/><line x1="9" y1="6" x2="9" y2="18" ${sc}/><line x1="16" y1="6" x2="16" y2="18" ${sc}/><line x1="23" y1="6" x2="23" y2="18" ${sc}/>`,
      desk_120: `<rect x="4" y="4" width="24" height="11" rx="1.5" ${sf}/><rect x="11" y="6" width="8" height="6" rx="0.8" fill="#0f172a" stroke="#7dd3fc" stroke-width="1"/><rect x="12" y="16" width="8" height="5" rx="2" ${sc}/>`,
      desk_corner:'<path d="M3 3H29V21H20V12H3Z" stroke="#408899" fill="#b5dedc"/><rect x="7" y="13" width="8" height="6" rx="2" fill="#68999e"/>',
      desk_140: `<rect x="3" y="4" width="26" height="11" rx="1.5" ${sf}/><rect x="10" y="6" width="9" height="6" rx="0.8" fill="#0f172a" stroke="#7dd3fc" stroke-width="1"/><line x1="23" y1="4" x2="23" y2="15" ${sc}/><rect x="11" y="16" width="9" height="5" rx="2" ${sc}/>`,
      desk_160: `<rect x="2" y="4" width="28" height="11" rx="1.5" ${sf}/><rect x="9" y="6" width="10" height="6" rx="0.8" fill="#0f172a" stroke="#7dd3fc" stroke-width="1"/><line x1="24" y1="4" x2="24" y2="15" ${sc}/><rect x="11" y="16" width="10" height="5" rx="2" ${sc}/>`,
      tv_rc: `<rect x="3" y="7" width="26" height="11" rx="1.5" ${sf}/><line x1="6" y1="12" x2="26" y2="12" stroke="#f8fafc" stroke-width="2"/>`,
      wc_cas: `<rect x="9" y="2" width="14" height="5" rx="1" ${sf}/><ellipse cx="16" cy="14" rx="6" ry="7" ${sf}/>`,
      wc_filo: `<path d="M10 4h12v10a6 6 0 0 1-12 0z" ${sf}/><ellipse cx="16" cy="13" rx="3.5" ry="4" ${sc}/>`,
      wc_sosp: `<path d="M10 5h12v9a6 6 0 0 1-12 0z" ${sf}/><line x1="10" y1="7" x2="22" y2="7" stroke="#fbbf24" stroke-dasharray="2,2" stroke-width="1.2"/>`,
      bid_filo: `<path d="M10 4h12v10a6 6 0 0 1-12 0z" ${sf}/><circle cx="16" cy="7" r="1.4" fill="#38bdf8"/>`,
      bid_sosp: `<path d="M10 5h12v9a6 6 0 0 1-12 0z" ${sf}/><circle cx="16" cy="8" r="1.4" fill="#38bdf8"/><line x1="10" y1="5" x2="22" y2="5" stroke="#fbbf24" stroke-dasharray="2,2"/>`,
      sink_rc: `<rect x="5" y="5" width="22" height="14" rx="2" ${sf}/><rect x="8" y="8" width="16" height="8" rx="1" ${sc}/><circle cx="16" cy="6.5" r="1.1" fill="#38bdf8"/>`,
      sink_rd:'<rect x="3" y="3" width="26" height="18" rx="6" stroke="#438595" fill="#e2f2f5"/><rect x="7" y="7" width="18" height="11" rx="4" fill="#84b2ba"/><path d="M16 3V10" stroke="#475763" stroke-width="2"/>',
      rug: `<rect x="3" y="5" width="26" height="14" rx="1.5" ${sf}/><rect x="6" y="8" width="20" height="8" ${sc} stroke-dasharray="2,2"/><line x1="1" y1="7" x2="3" y2="7" ${sc}/><line x1="1" y1="12" x2="3" y2="12" ${sc}/><line x1="1" y1="17" x2="3" y2="17" ${sc}/><line x1="29" y1="7" x2="31" y2="7" ${sc}/><line x1="29" y1="12" x2="31" y2="12" ${sc}/><line x1="29" y1="17" x2="31" y2="17" ${sc}/>`,
      kitchen: `<rect x="2" y="6" width="28" height="12" ${sf}/><line x1="11" y1="6" x2="11" y2="18" ${sc}/><line x1="21" y1="6" x2="21" y2="18" ${sc}/><rect x="13" y="8" width="6" height="8" rx="1" ${sc}/><circle cx="24" cy="10" r="1.2" fill="#38bdf8"/><circle cx="27.5" cy="10" r="1.2" fill="#38bdf8"/><circle cx="24" cy="14" r="1.2" fill="#38bdf8"/><circle cx="27.5" cy="14" r="1.2" fill="#38bdf8"/>`,
      plant: `<circle cx="16" cy="12" r="8" fill="rgba(34,197,94,0.22)" stroke="#4ade80" stroke-width="1.2"/><path d="M16 4v16M8 12h16M10.5 6.5l11 11M21.5 6.5l-11 11" stroke="#4ade80" stroke-width="1.3"/>`,
      win_vas: `<rect x="5" y="5" width="22" height="14" ${sf}/><polyline points="5,19 16,6 27,19" stroke="#7dd3fc" stroke-width="1.3" stroke-dasharray="3,2" fill="none"/>`,
      par_m: `<rect x="3" y="8" width="26" height="8" fill="rgba(148,163,184,0.45)" stroke="#e2e8f0" stroke-width="1.4"/>`,
      par_r: `<line x1="3" y1="8" x2="29" y2="8" stroke="#e2e8f0" stroke-width="1.8"/><line x1="3" y1="16" x2="29" y2="16" stroke="#e2e8f0" stroke-width="1.4"/><line x1="8" y1="8" x2="8" y2="16" ${sc}/><line x1="16" y1="8" x2="16" y2="16" ${sc}/><line x1="24" y1="8" x2="24" y2="16" ${sc}/>`,
      par_v: `<rect x="3" y="8" width="26" height="8" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.5"/><line x1="10" y1="15" x2="15" y2="9" stroke="#bae6fd" stroke-width="1.1"/><line x1="18" y1="15" x2="23" y2="9" stroke="#bae6fd" stroke-width="1.1"/>`,
      st_1r: `<rect x="3" y="7" width="26" height="10" ${sf}/><line x1="8" y1="7" x2="8" y2="17" ${sc}/><line x1="13" y1="7" x2="13" y2="17" ${sc}/><line x1="18" y1="7" x2="18" y2="17" ${sc}/><line x1="23" y1="7" x2="23" y2="17" ${sc}/><path d="M5 12h20m-3-2.5l3 2.5-3 2.5" stroke="#fff" stroke-width="1.2" fill="none"/>`,
      st_2u: `<rect x="3" y="4" width="26" height="16" ${sf}/><line x1="3" y1="12" x2="21" y2="12" ${sc}/><line x1="21" y1="4" x2="21" y2="20" ${sc}/><line x1="9" y1="4" x2="9" y2="20" ${sc}/><line x1="15" y1="4" x2="15" y2="20" ${sc}/><path d="M5 16h19V8H6" stroke="#fff" stroke-width="1.2" fill="none"/>`,
      st_2l: `<polygon points="3,13 19,13 19,4 29,4 29,20 3,20" ${sf}/><line x1="9" y1="13" x2="9" y2="20" ${sc}/><line x1="15" y1="13" x2="15" y2="20" ${sc}/><line x1="19" y1="9" x2="29" y2="9" ${sc}/><path d="M5 16.5h19V6" stroke="#fff" stroke-width="1.2" fill="none"/>`,
      el_asc: `<rect x="5" y="3" width="22" height="18" ${sf}/><line x1="5" y1="3" x2="27" y2="21" ${sc}/><line x1="27" y1="3" x2="5" y2="21" ${sc}/><line x1="10" y1="3" x2="22" y2="3" stroke="#38bdf8" stroke-width="2.6"/>`,
      w_bnd: `<rect x="3" y="8" width="26" height="8" fill="rgba(148,163,184,0.4)"/><line x1="3" y1="16" x2="29" y2="16" stroke="#e2e8f0" stroke-width="1.6"/><line x1="3" y1="8" x2="29" y2="8" stroke="#ef4444" stroke-width="2.0" stroke-dasharray="6,2,1.5,2"/>`,
      shw_box: `<rect x="6" y="3" width="20" height="18" ${sf}/><line x1="6" y1="3" x2="26" y2="21" ${sc}/><line x1="26" y1="3" x2="6" y2="21" ${sc}/><polyline points="6,21 26,21 26,3" stroke="#38bdf8" stroke-width="2.6" fill="none"/>`,
      bath: `<rect x="2" y="5" width="28" height="14" rx="4" ${sf}/><rect x="4" y="7" width="24" height="10" rx="4" ${sc}/><circle cx="8" cy="12" r="1.5" ${sc}/>`,
      shw_tray: `<rect x="6" y="3" width="20" height="18" ${sf}/><line x1="6" y1="3" x2="26" y2="21" ${sc}/><line x1="26" y1="3" x2="6" y2="21" ${sc}/>`,
      dr_70: mode==="scorrevole" ? `<line x1="4" y1="12" x2="28" y2="12" stroke="#94a3b8" stroke-dasharray="3,2"/><line x1="10" y1="12" x2="26" y2="12" stroke="#fbbf24" stroke-width="3"/>` : `<line x1="7" y1="20" x2="7" y2="5" stroke="#fbbf24" stroke-width="2"/><path d="M7 5 A15 15 0 0 1 22 20" ${sc} stroke-dasharray="3,2"/>`,
      tilt: '<rect x="3" y="3" width="26" height="18" stroke="#38bdf8" fill="none"/><path d="M3 7H29 M3 11H29 M3 15H29 M13 18H19" stroke="#7dd3fc"/>',
      dr_80: mode==="scorrevole" ? `<line x1="3" y1="12" x2="29" y2="12" stroke="#94a3b8" stroke-dasharray="3,2"/><line x1="9" y1="12" x2="27" y2="12" stroke="#fbbf24" stroke-width="3"/>` : `<line x1="6" y1="20" x2="6" y2="4" stroke="#fbbf24" stroke-width="2"/><path d="M6 4 A16 16 0 0 1 22 20" ${sc} stroke-dasharray="3,2"/>`,
      dr_90: mode==="scorrevole" ? `<line x1="2" y1="12" x2="30" y2="12" stroke="#94a3b8" stroke-dasharray="3,2"/><line x1="8" y1="12" x2="28" y2="12" stroke="#fbbf24" stroke-width="3"/>` : `<line x1="5" y1="20" x2="5" y2="3" stroke="#fbbf24" stroke-width="2"/><path d="M5 3 A17 17 0 0 1 22 20" ${sc} stroke-dasharray="3,2"/>`,
      win_1: `<rect x="7" y="4" width="18" height="16" ${sf}/><line x1="16" y1="4" x2="16" y2="20" ${sc}/>`,
      win_2: `<rect x="4" y="4" width="24" height="16" ${sf}/><line x1="16" y1="4" x2="16" y2="20" ${sc}/><line x1="10" y1="4" x2="10" y2="20" stroke="#7dd3fc" stroke-width="0.8"/><line x1="22" y1="4" x2="22" y2="20" stroke="#7dd3fc" stroke-width="0.8"/>`,
      pf_1: mode==="scorrevole" ? `<rect x="7" y="3" width="18" height="18" ${sf}/><line x1="9" y1="12" x2="23" y2="12" stroke="#fbbf24" stroke-width="2"/>` : `<rect x="7" y="3" width="18" height="18" ${sf}/><line x1="7" y1="3" x2="25" y2="21" ${sc}/>`,
      pf_2: mode==="scorrevole" ? `<rect x="4" y="3" width="24" height="18" ${sf}/><line x1="6" y1="10" x2="18" y2="10" stroke="#fbbf24" stroke-width="1.8"/><line x1="14" y1="14" x2="26" y2="14" stroke="#fbbf24" stroke-width="1.8"/>` : `<rect x="4" y="3" width="24" height="18" ${sf}/><line x1="16" y1="3" x2="16" y2="21" ${sc}/>`,
      ap_rc: `<path d="M6 21V4h20v17" ${sc} stroke-dasharray="3,2"/>`,
      ap_ar: `<path d="M6 21V12a10 10 0 0 1 20 0v9" ${sc} stroke-dasharray="3,2"/>`,
      q_3: `<rect x="8" y="6" width="16" height="12" rx="1.5" ${sf}/><line x1="8" y1="12" x2="24" y2="12" ${sc}/>`,
      q_6: `<rect x="5" y="5" width="22" height="14" rx="1.5" ${sf}/><line x1="5" y1="12" x2="27" y2="12" ${sc}/><line x1="16" y1="5" x2="16" y2="19" ${sc}/>`,
      q_9: `<rect x="3" y="4" width="26" height="16" rx="1.5" ${sf}/><line x1="3" y1="12" x2="29" y2="12" ${sc}/><line x1="12" y1="4" x2="12" y2="20" ${sc}/><line x1="20" y1="4" x2="20" y2="20" ${sc}/>`,
      rad_gh: `<rect x="6" y="5" width="20" height="14" rx="1" ${sf}/><line x1="11" y1="5" x2="11" y2="19" ${sc}/><line x1="16" y1="5" x2="16" y2="19" ${sc}/><line x1="21" y1="5" x2="21" y2="19" ${sc}/>`,
      rad_al: `<rect x="4" y="6" width="24" height="12" rx="1" ${sf}/><line x1="8" y1="6" x2="8" y2="18" ${sc}/><line x1="12" y1="6" x2="12" y2="18" ${sc}/><line x1="16" y1="6" x2="16" y2="18" ${sc}/><line x1="20" y1="6" x2="20" y2="18" ${sc}/><line x1="24" y1="6" x2="24" y2="18" ${sc}/>`,
      rad_ot: `<rect x="6" y="6" width="20" height="12" rx="2" ${sf}/>`,
      rad_ta: `<line x1="9" y1="3" x2="9" y2="21" ${sc}/><line x1="23" y1="3" x2="23" y2="21" ${sc}/><line x1="9" y1="7" x2="23" y2="7" ${sc}/><line x1="9" y1="12" x2="23" y2="12" ${sc}/><line x1="9" y1="17" x2="23" y2="17" ${sc}/>`,
      ac_sp: `<rect x="3" y="6" width="26" height="10" rx="2" ${sf}/><line x1="6" y1="13" x2="26" y2="13" ${sc}/>`,
      ac_fc: `<rect x="5" y="5" width="22" height="14" rx="2" ${sf}/><line x1="8" y1="8" x2="24" y2="8" ${sc}/>`,
      boil_auto: `<rect x="8" y="3" width="16" height="18" rx="2" ${sf}/><path d="M16 7c2.4 2.5 3.4 4.2 3.4 5.8a3.4 3.4 0 0 1-6.8 0c0-1.6 1-3.3 3.4-5.8z" fill="#f97316" stroke="#fde047" stroke-width="0.9"/><line x1="12" y1="21" x2="12" y2="23.5" ${sc}/><line x1="20" y1="21" x2="20" y2="23.5" ${sc}/>`,
      sb_el: `<rect x="10" y="3" width="12" height="18" rx="5.5" fill="rgba(56,189,248,0.22)" stroke="#7dd3fc" stroke-width="1.4"/><path d="M13 10q3-2 6 0t-6 4 6 2" fill="none" stroke="#facc15" stroke-width="1.5"/>`,
      sb_pdc: `<rect x="4" y="4" width="14" height="16" rx="2" ${sf}/><circle cx="11" cy="12" r="4.5" fill="none" stroke="#38bdf8" stroke-width="1.2"/><path d="M11 8v8M7 12h8" stroke="#bae6fd" stroke-width="1.1"/><rect x="20" y="4" width="8" height="16" rx="3.5" fill="rgba(74,222,128,0.22)" stroke="#4ade80" stroke-width="1.2"/>`,
      gas_v: `<polygon points="5,6 16,12 5,18" fill="#facc15" stroke="#000" stroke-width="1.4"/><polygon points="27,6 16,12 27,18" fill="#facc15" stroke="#000" stroke-width="1.4"/><circle cx="16" cy="12" r="2.8" fill="#facc15" stroke="#000" stroke-width="1.2"/>`,
      lt_w: `<line x1="5" y1="5" x2="5" y2="19" stroke="#cbd5e1" stroke-width="1.5"/><line x1="5" y1="12" x2="13" y2="12" stroke="#facc15" stroke-width="1.5"/><circle cx="19" cy="12" r="5.5" fill="rgba(250,204,21,0.26)" stroke="#facc15" stroke-width="1.5"/><line x1="15.3" y1="8.3" x2="22.7" y2="15.7" stroke="#facc15" stroke-width="1.5"/><line x1="22.7" y1="8.3" x2="15.3" y2="15.7" stroke="#facc15" stroke-width="1.5"/>`,
      lt_w_ext: `<line x1="5" y1="5" x2="5" y2="19" stroke="#cbd5e1" stroke-width="1.5"/><line x1="5" y1="12" x2="13" y2="12" stroke="#facc15" stroke-width="1.5"/><circle cx="19" cy="12" r="5.5" fill="rgba(250,204,21,0.42)" stroke="#facc15" stroke-width="1.6" stroke-dasharray="3,1.5"/><line x1="15.3" y1="8.3" x2="22.7" y2="15.7" stroke="#facc15" stroke-width="1.5"/><line x1="22.7" y1="8.3" x2="15.3" y2="15.7" stroke="#facc15" stroke-width="1.5"/>`,
      lt_c: `<circle cx="16" cy="12" r="7" fill="rgba(250,204,21,0.28)" stroke="#facc15" stroke-width="1.5"/><line x1="11.2" y1="7.2" x2="20.8" y2="16.8" stroke="#facc15" stroke-width="1.6"/><line x1="20.8" y1="7.2" x2="11.2" y2="16.8" stroke="#facc15" stroke-width="1.6"/>`,
      sw_1: `<circle cx="13" cy="15" r="4" ${sf}/><line x1="16" y1="12" x2="24" y2="4" ${sc}/>`,
      p_503: `<rect x="7" y="7" width="18" height="10" rx="1.5" ${sf}/><circle cx="12" cy="12" r="1.2" fill="#38bdf8"/><circle cx="16" cy="12" r="1.2" fill="#38bdf8"/><circle cx="20" cy="12" r="1.2" fill="#38bdf8"/>`,
      p_504: `<rect x="5" y="7" width="22" height="10" rx="1.5" ${sf}/><line x1="10" y1="7" x2="10" y2="17" ${sc}/><line x1="16" y1="7" x2="16" y2="17" ${sc}/><line x1="22" y1="7" x2="22" y2="17" ${sc}/>`,
      p_505: `<rect x="3" y="7" width="26" height="10" rx="1.5" ${sf}/><line x1="9" y1="7" x2="9" y2="17" ${sc}/><line x1="16" y1="7" x2="16" y2="17" ${sc}/><line x1="23" y1="7" x2="23" y2="17" ${sc}/>`,
      p_circ: `<circle cx="16" cy="12" r="7" ${sf}/><circle cx="13.5" cy="12" r="1.2" fill="#38bdf8"/><circle cx="18.5" cy="12" r="1.2" fill="#38bdf8"/>`,
      col_sq: `<rect x="9" y="5" width="14" height="14" ${sf}/>`,
      col_rd: `<circle cx="16" cy="12" r="7" ${sf}/>`,
      rm_tag: `<rect x="4" y="6" width="24" height="12" rx="3" ${sf}/><line x1="8" y1="12" x2="24" y2="12" ${sc}/>`,
      f_ext: `<rect x="11" y="7" width="10" height="14" rx="3" fill="#dc2626" stroke="#fecaca" stroke-width="1.2"/><rect x="14" y="3" width="4" height="4" fill="#e2e8f0"/><path d="M18 5h5v4" stroke="#f8fafc" stroke-width="1.6" fill="none"/>`,
      f_hyd: `<rect x="5" y="4" width="22" height="16" rx="2" fill="#dc2626" stroke="#fecaca" stroke-width="1.2"/><line x1="9" y1="16" x2="23" y2="8" stroke="#fef08a" stroke-width="2.2"/><text x="16" y="16" fill="#fff" font-size="7" font-weight="800" text-anchor="middle">H45</text>`,
      f_naspo: `<circle cx="16" cy="12" r="8.5" fill="#dc2626" stroke="#fecaca" stroke-width="1.2"/><circle cx="16" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="22,6"/><circle cx="16" cy="12" r="2" fill="#fff"/>`,
      f_btn: `<rect x="8" y="4" width="16" height="16" rx="2" fill="#dc2626" stroke="#fecaca" stroke-width="1.2"/><rect x="11" y="7" width="10" height="10" fill="#fff"/><circle cx="16" cy="12" r="2.4" fill="#0f172a"/>`,
      f_siren: `<polygon points="6,9 16,5 16,19 6,15" fill="#ea580c" stroke="#fed7aa" stroke-width="1.2"/><path d="M19 8a5 5 0 0 1 0 8M22 6a8 8 0 0 1 0 12" stroke="#facc15" stroke-width="1.6" fill="none"/>`,
      f_smk: `<circle cx="16" cy="12" r="8" fill="#f8fafc" stroke="#dc2626" stroke-width="1.6"/><path d="M11 14q2.5-4 5 0t5-2" stroke="#475569" stroke-width="1.3" fill="none"/><circle cx="16" cy="7.5" r="1.6" fill="#dc2626"/>`,
      f_gas: `<polygon points="16,3 25,12 16,21 7,12" fill="#facc15" stroke="#dc2626" stroke-width="1.6"/><text x="16" y="15" fill="#0f172a" font-size="8" font-weight="800" text-anchor="middle">G</text>`,
      f_spk: `<line x1="7" y1="12" x2="25" y2="12" stroke="#38bdf8" stroke-width="2"/><line x1="16" y1="3" x2="16" y2="21" stroke="#38bdf8" stroke-width="2"/><circle cx="16" cy="12" r="3.5" fill="#dc2626" stroke="#fff" stroke-width="1.2"/>`,
      f_exit: `<rect x="4" y="6" width="24" height="12" rx="2" fill="#16a34a" stroke="#bbf7d0" stroke-width="1.2"/><text x="16" y="14.5" fill="#fff" font-size="6.8" font-weight="800" text-anchor="middle">EXIT</text>`,
      f_ps: `<rect x="6" y="5" width="20" height="14" rx="2" fill="#16a34a" stroke="#bbf7d0" stroke-width="1.2"/><rect x="14.5" y="7.5" width="3" height="9" fill="#fff"/><rect x="11.5" y="10.5" width="9" height="3" fill="#fff"/>`
    };
    return `<svg viewBox="0 0 32 24">${M[key] || `<rect x="6" y="5" width="20" height="14" rx="2" ${sf}/>`}</svg>`;
  }

  function setCatSlideMode(famKey, mode) {
    catSlideMode[famKey] = mode;
    renderCatalog(activeCat);
  }

  function renderCatalog(cat) {
    activeCat = cat;
    document.querySelectorAll(".cat-tab").forEach(b => b.classList.toggle("active", b.dataset.cat === cat));
    const grid = document.getElementById("catalogGrid"), vBox = document.getElementById("catalogVariants");
    if (grid) grid.dataset.cat = cat;
    vBox.style.display = "none"; vBox.innerHTML = "";
    const list = BIM_CATALOG[cat] || [];
    const buildRow = (fam, idx) => {
      const curMode = fam.hasSlideToggle ? (catSlideMode[fam.family] || "battente") : null;
      const toggleHtml = fam.hasSlideToggle ? `
        <div class="cat-mode-toggle">
          <button class="${curMode==='battente'?'active':''}" data-or-click="setCatSlideMode" data-p0="${Security.escAttr(String(fam.family))}">Battente</button>
          <button class="${curMode==='scorrevole'?'active':''}" data-or-click="setCatSlideMode2" data-p0="${Security.escAttr(String(fam.family))}">Scorrevole</button>
        </div>` : "";
      const subHtml = fam.sub ? `<div class="cat-row-sub">${fam.sub}</div>` : "";
      const tilesHtml = fam.variants.map((v, vi) => `
        <button class="cat-tile" data-or-click="insertCatalogVariant" data-p0="${Security.escAttr(String(cat))}" data-p1="${Security.escAttr(String(idx))}" data-p2="${Security.escAttr(String(vi))}" title="${fam.name} — ${v.label}">
          ${tileSVG(v.svg, curMode)}
          <span>${v.label}</span>
        </button>`).join("");
      const wideCls = (fam.singleRow4 || fam.variants.length >= 4) ? " row-wide" : "";
      return `
        <div class="cat-row${wideCls}">
          <div class="cat-row-head">
            <div class="cat-row-title">${fam.icon} ${fam.name}</div>
            ${subHtml}${toggleHtml}
          </div>
          <div class="cat-tiles">${tilesHtml}</div>
        </div>`;
    };
    let htmlOut = "", inBath = false;
    list.forEach((fam, idx) => {
      if (fam.group === "bagno" && !inBath) {
        inBath = true;
        htmlOut += `<div class="cat-bath-group"><div class="cat-bath-hdr">🛁 BAGNO — Sanitari &amp; Doccia</div>`;
      } else if (fam.group !== "bagno" && inBath) {
        inBath = false;
        htmlOut += `</div>`;
      }
      htmlOut += buildRow(fam, idx);
    });
    if (inBath) htmlOut += `</div>`;
    grid.innerHTML = htmlOut;
  }
  function selectCatalogFamily(cat, idx) { renderCatalog(cat); }
  function insertCatalogVariant(cat, idx, vi) { insertFromCatalog(cat, BIM_CATALOG[cat][idx], BIM_CATALOG[cat][idx].variants[vi]); }

  function insertFromCatalog(cat, fam, v) {
    if(cat==="arredi")ProjectStore.setFurnitureMode(true);else if(ProjectStore.furnitureMode)ProjectStore.setFurnitureMode(false);
    const st = ProjectStore.state; ProjectStore.snapshot();
    if (cat === "strutture" || cat === "altro") {
      if (fam.family === "boundary_wall") {
        closeModals(); switchTab("plan2d"); Plan2D.setTool("wall-boundary");
        Utils.toast("Muro di confine · limite esterno a tratto e punto", 3000);
        return;
      } else if (fam.family === "parapet") {
        closeModals(); closeFlyout();
        if (activeTab !== "plan2d") switchTab("plan2d");
        Plan2D._parRailingType = v.railingType || "ringhiera";
        Plan2D.setTool("wall-parapet");
        document.getElementById("btnToolWall").classList.add("active");
        document.getElementById("btnToolSelect").classList.remove("active");
        Utils.toast(`⊞ Traccia Parapetto ${v.label} (H=1,00m) lungo il balcone/terrazzo!`, 3000);
        return;
      } else if (fam.family === "elevator") {
        const nFl = ProjectStore.getAllFloorsData().length;
        const elv = {
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcTransportElement", predefinedType: "ELEVATOR",
          kind: "elevator", config: v.config || "elev_4p", label: `Ascensore (${v.label})`,
          x: st.station360.x, y: st.station360.y, z: 0,
          L: v.L || 1.30, P: v.P || 1.40, H: st.roomHeight,
          autoFloors: true, floorsCount: nFl, rotDeg: 0
        };
        if (!st.stairs) st.stairs = [];
        st.stairs.push(elv);
        ProjectStore.setSelected({ type: "stair", id: elv.id }, true);
        Utils.toast(`🛗 Ascensore inserito e collegato automaticamente ai ${nFl} piani!`);
      } else if (fam.family === "stair") {
        const sr = {
          id: Utils.uid("st"), globalId: Utils.ifcGuid(), ifcClass: "IfcStair",
          kind: "stair", config: v.config || "1_rampa", label: "Vano Scala " + v.label,
          x: st.station360.x, y: st.station360.y, z: 0,
          L: v.L || 3.40, P: v.P || 1.10, rampW: v.rampW || 1.05,
          midLandingL: v.midLandingL || 0, endLandingL: v.endLandingL || 1.00,
          H: st.roomHeight, climbDir: "SX", rotDeg: 0
        };
        if (!st.stairs) st.stairs = [];
        const fs=ProjectStore.getAllFloorsData(),here=fs.find(f=>f.id===st.activeFloorId);
        const above=fs.filter(f=>f.elevation>here.elevation).sort((a,b)=>a.elevation-b.elevation)[0];
        if(above)sr.H=above.elevation-here.elevation; VillaTools.fit(sr);
        st.stairs.push(sr);
        ProjectStore.setSelected({ type: "stair", id: sr.id }, true);
      } else {
        const c = { id: Utils.uid("col"), globalId: Utils.ifcGuid(), ifcClass: "IfcColumn", kind: v.id, label: v.id==="column_round"?"Colonna":"Pilastro", x: st.station360.x, y: st.station360.y, z: 0, L: 0.35, P: 0.35, H: st.roomHeight, rotDeg: 0 };
        st.columns.push(c); ProjectStore.setSelected({ type: "column", id: c.id }, false);
      }
    } else if (cat === "infissi") {
      const sel = ProjectStore.selected, wid = (sel && sel.type==="wall") ? sel.id : (st.walls[0] && st.walls[0].id);
      if (!wid) return Utils.toast("Disegna prima un muro!");
      const len = Utils.wallVec(ProjectStore.getWallById(wid)).len, k = fam.family;
      const code = (k==="door"?"P":(k==="window"?"F":(k==="aperture"?"AP":"PF"))) + (st.openings.filter(o=>o.kind===k).length+1);
      if(v.id==="tilt" && (len<2.5||ProjectStore.getWallById(wid).height<2.25))return Utils.toast("Parete insufficiente per la basculante.");
      const dType = v.id==="tilt"?"basculante":fam.hasSlideToggle ? (catSlideMode[k] || "battente") : "battente";
      const opW = v.width || (k==="door"?0.80:1.20), opH = v.height || (k==="window"?1.40:2.10), opZ = v.zElevation !== undefined ? v.zElevation : (k==="window"?1.00:0);
      const obj = { id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: k==="door"?"IfcDoor":(k==="aperture"?"IfcOpeningElement":"IfcWindow"), kind: k, code, hostWallId: wid, distanceFromStart: +Math.max(0.15,(len-opW)/2).toFixed(2), width: opW, height: opH, zElevation: opZ, side: 1, doorType: dType, openMode: v.openMode || "battente", hasShutterBox: false, archStyle: v.archStyle || "rect", swingDir: "SX", swingSense: "spingere", leaves: v.leaves || (k==="door"?1:2), isEntrance: !!v.isEntrance };
      obj.origin="catalog_default";obj.verifiedState="default";st.openings.push(obj); ProjectStore.setSelected({ type: "opening", id: obj.id }, false);
    } else if (cat === "impianti" || cat === "antincendio") {
      const sel = ProjectStore.selected, wid = (sel && sel.type==="wall") ? sel.id : (st.walls[0] && st.walls[0].id);
      const isCeil = !!v.ceiling;
      if (!isCeil && !wid) return Utils.toast("Disegna prima un muro!");
      const len = wid ? Utils.wallVec(ProjectStore.getWallById(wid)).len : 2;
      const kind = v.kind || ((cat === "antincendio" || fam.family === "hvac" || fam.family === "boiler" || fam.family === "elec_base") ? v.id : fam.family);
      const obj = {
        id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: v.ifcClass || fam.ifcClass,
        family: fam.family, variant: v.id, kind, layer: v.layer || fam.layer,
        label: kind==="panel"?"Q.E. "+(v.modules||6)+"mod":v.boxType ? `Presa ${v.boxType}` : (fam.family==="radiator" ? (v.mat==="Alluminio"?"term.allum.":(v.mat==="Ghisa"?"term.ghisa":(v.mat==="Acciaio"?"term.acciaio":(v.mat==="Termoarredo"?"termoarr.":"term.altro")))) : (fam.family==="boiler"&&v.id!=="gas"?"Caldaia":`${fam.name} (${v.label})`)), L: v.L || 0.14, H: v.H || 0.10,
        modules: v.modules, mat: v.mat, elements: v.elements, install: v.install, liters: v.liters, kw: v.kw, radius: v.radius, extType: v.extType, kg: v.kg, boxType: v.boxType, predefinedType: v.predefinedType || fam.predefinedType,
        hostWallId: isCeil ? null : wid, distanceFromStart: +(len * 0.4).toFixed(2),
        x: st.station360.x, y: st.station360.y,
        ipRating: v.ipRating, zElevation: isCeil ? st.roomHeight : (v.defaultZ !== undefined ? v.defaultZ : fam.defaultZ), side: v.side !== undefined ? v.side : 1
      };
      st.electrical.push(obj); ProjectStore.setSelected({ type: "electrical", id: obj.id }, false);
    } else if (cat === "arredi") {
      if (fam.family === "kitchen_fam" || String(v.id).startsWith("kitchen_poly")) {
        closeModals(); closeFlyout();
        if (activeTab !== "plan2d") switchTab("plan2d");
        Plan2D.setTool("draw-kitchen");
        document.getElementById("btnToolSelect").classList.remove("active");
        Utils.toast("Tocca due punti sulla parete. Regola i moduli nelle proprietà.",3400);
        return;
      }
      const kind = fam.family === "other_fu" ? v.id : fam.family;
      const dType = fam.hasSlideToggle ? (catSlideMode[fam.family] || "battente") : undefined;
      // Pick visible viewport center (or room center offset away from label & existing furniture)
      let px = st.station360.x, py = st.station360.y;
      let cW = { x: px, y: py };
      if (activeTab === "plan2d" && st.walls.length) {
        cW = { x: (st.walls.reduce((a,w)=>Math.min(a,w.x1,w.x2),1e9)+st.walls.reduce((a,w)=>Math.max(a,w.x1,w.x2),-1e9))/2 || 2.5,
               y: (st.walls.reduce((a,w)=>Math.min(a,w.y1,w.y2),1e9)+st.walls.reduce((a,w)=>Math.max(a,w.y1,w.y2),-1e9))/2 || 2.0 };
        px = +(cW.x + 0.65).toFixed(2);
        py = +(cW.y - 0.65).toFixed(2);
      }
      // Shift if overlapping another furniture item or room center label
      for (let attempt = 0; attempt < 12; attempt++) {
        const clashFu = st.furniture.some(o => Math.hypot(o.x - px, o.y - py) < 0.85);
        const clashLbl = (st.rooms || []).some(rm => { const m = Utils.polygonMetrics(rm.poly); return Math.hypot(m.cx - px, m.cy - py) < 0.85; });
        if (!clashFu && !clashLbl) break;
        px = +(px + 0.55).toFixed(2);
        if (attempt % 3 === 2) { px = +(cW ? cW.x - 0.8 : 1.5).toFixed(2); py = +(py + 0.55).toFixed(2); }
      }
      const obj = {
        id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: fam.ifcClass,
        family: fam.family, predefinedType:fam.predefinedType, variant: v.id, kind, label: (["desk","other_fu","shower","bath"].includes(fam.family)||v.id==="1p"?v.label:`${fam.name} ${v.label}`),
        x: px, y: py, z: 0, L: v.L, P: v.P, H: v.H,
        doors: v.doors, doorType: dType, wcType: v.wcType, bidetType: v.bidetType,
        sinkShape: v.sinkShape, sinkPedestal: v.sinkPedestal, hasCabin: v.hasCabin, hasChairs: v.hasChairs, chairCount: v.chairCount, hasChair: v.hasChair, hasNotebook: v.hasNotebook, rotDeg: 0
      };
      st.furniture.push(obj); ProjectStore.setSelected({ type: "furniture", id: obj.id }, false);
    }
    closeModals(); closeFlyout(); ProjectStore.emit("add"); Utils.toast("Oggetto BIM inserito!");
  }

  function closeFlyout() { const el = document.getElementById("dockFlyout"); if (el) el.classList.remove("open"); }
  function openDockFlyout(key, btnEl) {
    const fly = document.getElementById("dockFlyout"); if (!fly) return;
    const ws = document.getElementById("workspace").getBoundingClientRect(), br = btnEl ? btnEl.getBoundingClientRect() : null;
    if (window.innerWidth > 900 && br) {
      fly.style.top = Utils.clamp(br.top - ws.top, 8, Math.max(8, ws.height - 120)) + "px";
      fly.style.bottom = "auto";
    } else {
      fly.style.top = "auto";
      fly.style.bottom = "68px";
    }
    let itemsHtml = "";
    if (key === "muro") {
      itemsHtml = `<div class="fly-title"><span>⚡ Disegna Muro</span><button class="btn sm" data-or-click="closeFlyout">✕</button></div>
        <button class="cat-tile" data-or-click="control10"><svg viewBox="0 0 28 28"><use href="#ico-wall-single"/></svg><span>Singolo</span></button>
        <button class="cat-tile" data-or-click="control11"><svg viewBox="0 0 28 28"><use href="#ico-wall-chain"/></svg><span>Concat.</span></button>
        <button class="cat-tile" data-or-click="control12"><svg viewBox="0 0 28 28"><use href="#ico-wall-arc"/></svg><span>Arco</span></button>
        <button class="cat-tile" data-or-click="control13"><svg viewBox="0 0 28 28"><use href="#ico-wall-room"/></svg><span>Vano</span></button>`;
    } else {
      const fams = BIM_CATALOG[key] || [];
      const tiles = [];
      fams.forEach((fam, fi) => {
        const v0 = fam.variants[0];
        tiles.push(`<button class="cat-tile" data-or-click="insertCatalogVariant2" data-p0="${Security.escAttr(String(key))}" data-p1="${Security.escAttr(String(fi))}">${tileSVG(v0.svg, catSlideMode[fam.family])}<span>${fam.name.split(" ")[0]}</span></button>`);
      });
      itemsHtml = `<div class="fly-title"><span>⚡ Rapido (${key.toUpperCase()})</span><button class="btn sm" data-or-click="openCatalog6" data-p0="${Security.escAttr(String(key))}">Tutto ▸</button></div>` + tiles.join("");
    }
    fly.innerHTML = itemsHtml;
    fly.classList.add("open");
  }

  const LW_OPTS = [0.09, 0.13, 0.18, 0.20, 0.25, 0.30, 0.35, 0.50];
  function renderLayersModal() {
    document.getElementById("layersList").innerHTML = LAYERS_DEF.map(l => {
      const on = ProjectStore.isLayerOn(l.id);
      const lw = ProjectStore.getLayerWeightMm(l.id);
      const opts = LW_OPTS.map(v => `<option value="${v}" ${Math.abs(v-lw)<0.005?'selected':''}>${v.toFixed(2)} mm</option>`).join("");
      return `<div class="layer-row"><div><span class="layer-dot" style="background:${l.color}"></span><b>${l.label}</b></div><div style="display:flex;align-items:center;gap:5px;"><select data-or-change="setLayerWeight" data-p0="${Security.escAttr(String(l.id))}" style="background:var(--bg-input);color:#38bdf8;border:1px solid var(--border);border-radius:6px;padding:2px 5px;font-size:10px;font-weight:700;" title="Spessore CAD/2D memorizzato">${opts}</select><button class="btn sm ${on?'active':''}" data-or-click="toggleLayer" data-p0="${Security.escAttr(String(l.id))}">${on?'👁':'🚫'}</button></div></div>`;
    }).join("");
  }
  function toggleLayer(id) { ProjectStore.state.layers[id] = !ProjectStore.isLayerOn(id); renderLayersModal(); ProjectStore.emit("layer"); }
  function setLayerWeight(id, val) {
    const mm = parseFloat(val);
    if (!isNaN(mm) && mm > 0) {
      ProjectStore.snapshot();
      if (!ProjectStore.state.layerWeights) ProjectStore.state.layerWeights = {};
      ProjectStore.state.layerWeights[id] = mm;
      ProjectStore.emit("layer_weight");
      Utils.toast(`Spessore ${id} impostato a ${mm.toFixed(2)} mm`);
    }
  }

  function renderInspector(st, sel) { document.querySelectorAll(".stairHint").forEach(el=>el.remove());
    const panel = document.getElementById("inspector"), title = document.getElementById("inspTitle"), body = document.getElementById("inspBody");
    const obj = ProjectStore.getSelectedObj();
    if (!sel || !obj || !ProjectStore.inspectorOpen) { panel.classList.remove("open"); return; }
    panel.classList.add("open"); body.innerHTML = "";
    let inspFid = 0;
    const addN=(l,v,s,fn,atomic=false)=>{const fid="insp_f_"+(++inspFid);const d=document.createElement("div");d.className="field";const lb=document.createElement("label");lb.htmlFor=fid;lb.textContent=l;const inp=document.createElement("input");inp.id=fid;inp.type="number";inp.step=String(s);inp.value=Number(v).toFixed(s<.01?3:s<1?2:0);let snapped=false;inp.addEventListener("input",e=>{if(atomic)return;const x=parseFloat(e.target.value);if(!isNaN(x)){if(!snapped){ProjectStore.snapshot();snapped=true;}fn(x);ProjectStore.emit("live_input");}});inp.addEventListener("change",e=>{const x=parseFloat(e.target.value);if(!isNaN(x)){if(!snapped&&!atomic)ProjectStore.snapshot();snapped=false;if(fn(x,e)===false&&atomic){inp.value=v;return;}ProjectStore.emit("p");}});d.append(lb,inp);body.appendChild(d);};
    const addT=(l,v,fn)=>{const fid="insp_f_"+(++inspFid);const d=document.createElement("div");d.className="field";const lb=document.createElement("label");lb.htmlFor=fid;lb.textContent=l;const inp=document.createElement("input");inp.id=fid;inp.type="text";inp.value=String(v||"");inp.addEventListener("change",e=>{ProjectStore.snapshot();fn(e.target.value);ProjectStore.emit("p");});d.append(lb,inp);body.appendChild(d);};
    const addS=(l,v,opts,fn)=>{const fid="insp_f_"+(++inspFid);const d=document.createElement("div");d.className="field";const lb=document.createElement("label");lb.htmlFor=fid;lb.textContent=l;const selEl=document.createElement("select");selEl.id=fid;for(const [k,t] of opts){const o=document.createElement("option");o.value=String(k);o.textContent=String(t);if(String(k)==String(v))o.selected=true;selEl.appendChild(o);}selEl.addEventListener("change",e=>{ProjectStore.snapshot();fn(e.target.value);ProjectStore.emit("p");});d.append(lb,selEl);body.appendChild(d);};
    const addC=(l,v,fn)=>{const fid="insp_f_"+(++inspFid);const d=document.createElement("div");d.className="field field-check";const inp=document.createElement("input");inp.id=fid;inp.type="checkbox";inp.checked=!!v;const lb=document.createElement("label");lb.htmlFor=fid;lb.textContent=l;inp.addEventListener("change",e=>{ProjectStore.snapshot();fn(e.target.checked);ProjectStore.emit("p");});d.append(inp,lb);body.appendChild(d);};

    Desktop12.inspector(obj,body,addS,addN);
    if (sel.type === "north") {
      title.textContent = `🧭 Nord di Progetto (${Math.round(st.northDeg||0)}°)`;
      addN("Azimut Nord (°)", st.northDeg || 0, 5, deg => { st.northDeg = ((Math.round(deg)%360)+360)%360; st.northConfirmed = true; });
      const bDiv = document.createElement("div"); bDiv.className = "field"; bDiv.style.gridColumn = "1 / -1";
      bDiv.style.display = "flex"; bDiv.style.flexDirection = "row"; bDiv.style.gap = "6px"; bDiv.style.flexWrap = "wrap";
      const okBtn = document.createElement("button"); okBtn.className = "btn sm primary"; okBtn.textContent = "✓ Conferma Orientamento Nord";
      okBtn.onclick = () => { ProjectStore.snapshot(); st.northConfirmed = true; ProjectStore.emit("north_ok"); Utils.toast("🧭 Nord confermato (" + Math.round(st.northDeg||0) + "°)"); };
      const rstBtn = document.createElement("button"); rstBtn.className = "btn sm"; rstBtn.textContent = "↺ Azimut 0°";
      rstBtn.onclick = () => { ProjectStore.snapshot(); st.northDeg=0; st.northConfirmed=true; ProjectStore.emit("north_rst"); Utils.toast("🧭 Nord a 0°"); };
      bDiv.append(okBtn, rstBtn); body.appendChild(bDiv);
    } else if (sel.type === "room" || sel.type === "room_vertex") {
      const m = Utils.computeRoomNetArea(obj, st.walls, st.columns), isExt = Utils.isRoomExternal(obj);
      const curMat = obj.floorMat==="gres"?"gres":Textures.resolveKey(obj.floorMat || "parquet");
      const rai = Utils.computeRoomRAI(obj, st.walls, st.openings, st.rooms, Schedules.getRaiRatio(), Schedules.getGlassFactor());
      title.textContent = `🏷️ ${obj.code} • S=${m.netArea.toFixed(2)} m²`;
      addT("Codice",obj.code,v=>obj.code=v); addS("Destinazione",obj.use,[...new Set([obj.use,...Workshop.uses,"Altro"])].map(k=>[k,k]),v=>Workshop.changeUse(obj,v));
      if(obj.use==="Altro"||!Workshop.uses.includes(obj.use))addT("Nome personalizzato",obj.use,v=>Workshop.changeUse(obj,v));
      addS("Superficie / Pavimento", curMat, [["gres","Gres"],["ceramica","Ceramica"],["parquet","Parquet"],["marmo","Marmo"],["cotto","Cotto / Esterno"],["altro","Altro"]], v => {obj.floorMat=v;obj.floorManual=true});
      addS("Associazione",obj.floorManual?"manual":"auto",[["auto","Automatica"],["manual","Manuale"]],v=>{obj.floorManual=v==="manual";if(!obj.floorManual)Workshop.changeUse(obj,obj.use)});
      if (curMat === "altro") addT("Specifica Pavimento", obj.floorMatCustom || "", v => obj.floorMatCustom = v);
      addN("Altezza (m)",obj.height,0.05,v=>obj.height=Utils.clamp(v,1.5,6));
      if (!isExt) {
        addC("Sottotetto / Mansarda (Hm)", !!obj.isAttic, v => {
          obj.isAttic = v;
          if (v) { if (obj.hMin === undefined) obj.hMin = 1.80; if (obj.hMax === undefined) obj.hMax = 3.20; obj.height = +((obj.hMin + obj.hMax) / 2).toFixed(2); }
        });
        if (obj.isAttic) {
          addN("H min gronda (m)", obj.hMin !== undefined ? obj.hMin : 1.80, 0.05, v => { obj.hMin = Utils.clamp(v, 0.5, 6); obj.height = +((obj.hMin + (obj.hMax || 3.20)) / 2).toFixed(2); });
          addN("H max colmo (m)", obj.hMax !== undefined ? obj.hMax : 3.20, 0.05, v => { obj.hMax = Utils.clamp(v, obj.hMin || 1.5, 8); obj.height = +(((obj.hMin || 1.80) + obj.hMax) / 2).toFixed(2); });
        }
      }
      addS("Soglia RAI (D.M. 5/7/75)", String(obj.raiRatio||0), [["0",`Globale (1/${Schedules.getRaiRatio()})`],["8","1/8 (Standard)"],["10","1/10 (Locale/Sott.)"],["12","1/12 (Montani >1000m)"]], v => obj.raiRatio = parseInt(v,10));
      addC("Vano Esterno (Terrazzo/Balcone)", isExt, v => obj.isExternal = v);
      const hEff = Utils.getRoomEffectiveHeight(obj, st.roomHeight);
      const raiDiv = document.createElement("div"); raiDiv.className = "field"; raiDiv.style.gridColumn = "1 / -1";
      const cls = rai.status==="pending"?"rai-pending":rai.status === "ok" ? "rai-ok" : (rai.status === "ko" ? "rai-ko" : "rai-na");
      const atticBadge = hEff.isAttic ? `<div class="rai-badge ${hEff.dmOk ? 'rai-ok' : 'rai-ko'}" style="padding:4px 9px;border-radius:8px;margin-bottom:4px;white-space:normal;">📐 <b>Altezza Media Ponderata:</b> Hm = ${hEff.hm.toFixed(2)} m (h<sub>min</sub>=${hEff.hMin.toFixed(2)} • h<sub>max</sub>=${hEff.hMax.toFixed(2)}) — ${Security.escHtml(hEff.note)}</div>` : "";
      const balcBtn = isExt ? `<div style="margin-top:5px;"><button class="btn sm primary" style="background:#0284c7;" data-or-click="closeBalconyParapets" data-p0="${Security.escAttr(String(obj.id))}">⊞ Chiudi Balcone (Genera Parapetti 1-Tap)</button></div>` : "";
      raiDiv.innerHTML = `${atticBadge}<div class="rai-badge ${cls}" style="padding:5px 9px;border-radius:8px;white-space:normal;line-height:1.35;">☀️ <b>Verifica RAI (1/${rai.ratio}):</b> ${Security.escHtml(rai.label)} • S<sub>fin</sub>=${rai.glazedArea.toFixed(2)} m² (min. ${rai.reqArea.toFixed(2)} m²${rai.winCodes.length ? " • " + Security.escHtml(rai.winCodes.join(", ")) : ""})${rai.minAreaNote ? " • " + Security.escHtml(rai.minAreaNote) : ""}</div>${balcBtn}`;
      body.appendChild(raiDiv);
    } else if (sel.type === "wall") {
      const v=Utils.wallVec(obj); title.textContent = `${obj.wallType==="parapet"?"⊞ Parapetto":(obj.wallType==="boundary"?"🔴 Muro di Confine":"▮ Parete")} ${obj.wallCode || ""} • L=${v.len.toFixed(2)}m`;
      addN("Lunghezza (m)",ProjectStore.clearWallLength(obj),0.05,nl=>ProjectStore.setWallLengthTopology(obj.id, nl),true);
      addN(obj.thicknessKnown===false?"Spessore stimato (m) · da verificare":"Spessore totale (m)",obj.thickness,0.001,val=>ProjectStore.editWallThickness(obj,val),true);
      if (obj.wallType !== "parapet") {
        addS("Filo Fisso", obj.referenceLine || "inner", [["inner","Filo Interno (luce netta fissa)"],["center","Asse Centrale"],["outer","Filo Esterno (facciata fissa)"]], val => { ProjectStore.setWallReferenceLine(obj.id, val, true); });
      }
      if (obj.wallType === "boundary" || obj.wallType === "external") {
        addS("Confine Termico", obj.thermalBoundary || (obj.wallType==="boundary"?"unknown":"exterior"), [
          ["exterior","Esterno (aria)"],
          ["ground","Contro terra"],
          ["heated_adjacent","Vano riscaldato adiac."],
          ["unheated_adjacent","Vano non riscaldato"],
          ["unknown","Ignoto (da verificare)"]
        ], val => { obj.thermalBoundary = val; });
      }
      addS("Origine Spessore", obj.thicknessSource || (obj.thicknessKnown ? "observed" : "assumed"), [
        ["observed","Osservata (misurata)"],
        ["calculated","Calcolata"],
        ["assumed","Ipotizzata / Convenz."]
      ], val => { obj.thicknessSource = val; obj.thicknessKnown = (val === "observed"); });
      addN("Altezza (m)",obj.height,0.05,val=>obj.height=Utils.clamp(val,0.5,6));
      if(obj.wallType!=="parapet")addS("Tipologia",obj.wallType,ProjectStore.wallPresets,val=>ProjectStore.applyWallPreset(obj,val));
      if (obj.wallType === "parapet") {
        const pWrap = document.createElement("div"); pWrap.className = "field"; pWrap.style.gridColumn = "1 / -1";
        const lb = document.createElement("label"); lb.textContent = "Stile Parapetto (figure)";
        const row = document.createElement("div"); row.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;";
        const curPt = obj.railingType || "muratura";
        for (const [k, nm, svgK] of [["muratura","Muratura","par_m"],["ringhiera","Ringhiera","par_r"],["vetro","Vetro","par_v"]]) {
          const b = document.createElement("button");
          b.className = "btn sm" + (curPt === k ? " active" : "");
          b.style.cssText = "display:inline-flex;align-items:center;gap:4px;padding:3px 7px;";
          b.innerHTML = `<svg viewBox="0 0 32 24" width="22" height="16">${tileSVG(svgK, "")}</svg><span>${nm}</span>`;
          b.addEventListener("click", () => { ProjectStore.snapshot(); obj.railingType = k; obj.thickness = (k === "muratura" ? 0.12 : 0.05); ProjectStore.emit("parapet_style"); });
          row.appendChild(b);
        }
        pWrap.append(lb, row); body.appendChild(pWrap);
      }
      addS("Lato Spessore", String(obj.innerSide||1), [["1","Esterno (Standard)"],["-1","Invertito (Interno)"]], val => { obj.innerSide = parseInt(val, 10); ProjectStore.syncRoomsFromWalls(); });
      if(obj.wallType!=="parapet"){
        const profile=Utils.wallConstruction(obj);
        // Profile is an advanced material property, not an additional wall type.
        if(document.body.classList.contains("mode-expert")&&["external","partition"].includes(obj.wallType)&&!profile.dry&&!profile.explicitLayers){
          addS("Intonaco per lato",profile.plaster,[[.01,"1 cm"],[.015,"1,5 cm"]],v=>ProjectStore.setWallPlaster(obj,v));
          const detail=document.createElement("small");detail.style.gridColumn="1/-1";
          detail.textContent=profile.brick?`Nucleo: forato ${profile.brick} cm · schema convenzionale`:`Nucleo: ${(profile.core*100).toFixed(1).replace('.',',')} cm · materiale non specificato`;
          body.append(detail);
        }
      }
      addC("Spessore Noto",obj.thicknessKnown,val=>obj.thicknessKnown=val);
      const degW = +(((v.angle * 180 / Math.PI) % 360 + 360) % 360).toFixed(1);
      const uInfo = Utils.estimateWallUValue(obj);
      const uHtml = uInfo.u > 0 ? `<div class="rai-badge rai-na" style="padding:4px 8px;border-radius:7px;margin-bottom:4px;">🌡️ <b>Trasmittanza stimata:</b> U ≈ ${uInfo.u.toFixed(2)} W/m²K (${Security.escHtml(uInfo.note)})</div>` : "";
      const actDiv = document.createElement("div"); actDiv.className = "field"; actDiv.style.gridColumn = "1 / -1";
      actDiv.innerHTML = `${uHtml}<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
        <button class="btn sm" style="border-color:#f59e0b;color:#fde68a;" data-or-click="straightenWall90" data-p0="${Security.escAttr(String(obj.id))}">📐 Raddrizza 90° (att. ${degW}°)</button>
        <button class="btn sm" style="border-color:#38bdf8;color:#e0f2fe;" data-or-click="open4" data-p0="${Security.escAttr(String(obj.id))}">📷 Foto Parete (Prospetto)</button>
        <button class="btn sm" data-or-click="toggleMultiWallMode">🧱 Multi-Muro (${ProjectStore.selectedWallIds.size})</button>
        <button class="btn sm" style="border-color:#22c55e;color:#bbf7d0;" data-or-click="detectWallMicroGaps">🔍 Micro-Gap</button>
      </div>`;
      if(obj.wallType==="external"&&document.body.classList.contains("mode-expert")){
        const b=document.createElement("button");b.id="heatOpen";b.textContent="Stratigrafia · U e Glaser";b.type="button";b.onclick=()=>Envelope.open(obj.id);actDiv.prepend(b)
      }
      body.appendChild(actDiv);
    } else if (sel.type === "opening") {
      const hostW = ProjectStore.getWallById(obj.hostWallId);
      const wLen = hostW ? Utils.wallVec(hostW).len : 4;
      const distDX = Math.max(0, +(wLen - (obj.distanceFromStart + obj.width)).toFixed(3));
      title.textContent = obj.doorType==="basculante"?"Basculante · "+obj.code:`🚪 ${obj.code} (${obj.ifcClass})`;
      addT("Codice",obj.code,v=>obj.code=v);
      addN("Dist. SX (m)",obj.distanceFromStart,0.05,v=>{ obj.distanceFromStart=Utils.clamp(v,0.05,Math.max(0.05,wLen-obj.width-0.05)); });
      addN("Dist. DX (m)",distDX,0.05,v=>{ obj.distanceFromStart=Utils.clamp(wLen-obj.width-v,0.05,Math.max(0.05,wLen-obj.width-0.05)); });
      const source={photo:"Foto parete",catalog_default:"Catalogo",voice_text:"Comando",dxf:"DXF",cadastral:"Planimetria",demo:"Demo",manual:"Manuale"};
      const srcNote=document.createElement("small");
      const pending=obj.verifiedState!=="measured";
      srcNote.textContent="Origine · "+(source[obj.origin]||"Non registrata")+(pending?" · Quote proposte da controllare":" · Quote inserite / controllate");
      srcNote.style.cssText="grid-column:1/-1;overflow-wrap:anywhere;min-width:0";
      body.append(srcNote);
      if(pending){
        const b=document.createElement("button");b.type="button";b.className="btn sm";b.textContent="✓ Quote controllate";b.style.gridColumn="1/-1";
        b.title="Usa solo dopo aver verificato le quote proposte";
        b.addEventListener("click",()=>{ProjectStore.snapshot();ProjectStore.markOpeningDimensions(obj);ProjectStore.emit("p");});body.append(b);
      }
      const nominal=OpeningSizes.options(obj);
      const setDimension=(key,caption,limit)=>{
        addN(caption,obj[key],nominal ? .01 : .05,(v,e)=>{
          if(v<.4||v>limit+.00001){Utils.toast("Quota fuori dai limiti della parete");return false;}
          ProjectStore.snapshot();obj[key]=v;
          if(key==='width')obj.distanceFromStart=Math.min(obj.distanceFromStart,Math.max(.05,wLen-obj.width-.05));
          ProjectStore.markOpeningDimensions(obj,[key],e?.target?.dataset.nominalSelection==="1");
        },true);
        if(nominal){
          const field=body.lastElementChild;
          field.after(OpeningSizes.choices(obj,key,field.querySelector('input'),limit));
        }
      };
      setDimension('width','Larghezza (m)',wLen-.10);
      if(obj.kind==="window" && obj.height+obj.zElevation>(hostW?.height||ProjectStore.state.roomHeight)+1e-6){
const note=document.createElement("p");note.textContent="🔴 Finestra oltre la parete. Controlla altezza e parapetto.";body.append(note);}
      setDimension('height','Altezza (m)',obj.kind==="window"?Math.max(20,obj.height):nominal?(hostW?.height||ProjectStore.state.roomHeight||3)-(obj.zElevation||0):3);
      if (obj.kind==="door" && obj.doorType!=="basculante") {
        addC("Porta di ingresso (≥ 90 cm)", !!obj.isEntrance, v => {
          obj.isEntrance = v;
          if (v && obj.width < 0.90) obj.width = 0.90;
          else if (!v && obj.width === 0.90) obj.width = 0.80;
        });
      }
      if (obj.kind==="french_door") addS("Ante",obj.leaves||2,Array.from({length:6},(_,i)=>[i+1,i===0?"1 Anta":(i+1)+" Ante"]),v=>obj.leaves=Number(v));
      if (obj.kind==="door" && obj.doorType!=="basculante") {
        addS("Apertura", obj.doorType||"battente", [["battente","Battente"],["scorrevole","Scorrevole"],["basculante","Basculante"],["varco","Varco (Apertura libera)"]], v=>{ if (v==="varco") { obj.kind="aperture"; obj.archStyle="rect"; obj.isEntrance=false; } else { obj.doorType=v; } });
      }
      if (obj.kind==="door" && !["basculante","scorrevole"].includes(obj.doorType)) { addS("Verso",obj.swingDir,[["SX","SX"],["DX","DX"]],v=>obj.swingDir=v); addS("Senso",obj.swingSense,[["spingere","A spingere"],["tirare","A tirare"]],v=>obj.swingSense=v); }
      else if (obj.kind==="window"||obj.kind==="french_door") {
        if(obj.kind==="window")addN("Parapetto Hp (m)",obj.zElevation,0.05,v=>obj.zElevation=Utils.clamp(v,0,2.2));
        const curOm = Utils.openingMode(obj);
        addS("Apertura / Apribilità", curOm, [
          ["battente","Battente (100% aprib.)"],
          ["vasistas","Vasistas (Ribalta)"],
          ["scorrevole","Scorrevole (50% aprib.)"],
          ["parziale","Parziale (indica %)"],
          ["fisso","Vetro Fisso (0% aria)"],
          ["non_specificato","Non specificato (ND)"]
        ], v => {
          obj.openMode = v;
          if(obj.kind==="french_door")obj.doorType=v==="scorrevole"?"scorrevole":"battente";
          obj.isFixed = (v === "fisso");
          if (v === "fisso") obj.openableRatio = 0;
          else if (v === "scorrevole") obj.openableRatio = 0.5;
          else if (v === "parziale") { if (obj.openableRatio === undefined || obj.openableRatio === 0 || obj.openableRatio === 1) obj.openableRatio = 0.5; }
          else if (v === "non_specificato") obj.openableRatio = undefined;
          else { obj.openableRatio = 1; if (v === "vasistas") obj.leaves = 1; }
        });
        if (obj.openMode === "parziale") {
          addN("Quota apribile (0–1)", obj.openableRatio !== undefined ? obj.openableRatio : 0.5, 0.05, v => { obj.openableRatio = Utils.clamp(+Number(v).toFixed(2), 0, 1); });
        }

        if (obj.kind==="window"&&obj.openMode !== "vasistas") addS("Ante",obj.leaves||2,Array.from({length:6},(_,i)=>[i+1,i===0?"1 Anta":(i+1)+" Ante"]),v=>obj.leaves=parseInt(v,10));
      }
      if (obj.kind==="window" || obj.kind==="french_door") {
        addS("Materiale Telaio", obj.frameMat || "pvc", [["pvc","PVC (Uf 1.3)"],["legno","Legno (Uf 1.8)"],["alluminio","Alluminio TT (Uf 2.2)"]], v => { obj.frameMat = v; });
        addS("Vetro", obj.glassType || "doppio", [["singolo","Singolo (Ug 5.7)"],["doppio","Doppio (Ug 1.4)"],["triplo","Triplo (Ug 0.8)"]], v => { obj.glassType = v; });
        addC("Cassonetto + Tapparella", !!obj.hasShutterBox, v => { obj.hasShutterBox = v; if (v && !obj.shutterBoxType) obj.shutterBoxType = "sporgente"; });
        if (obj.hasShutterBox) {
          addS("Posizione Cassonetto", obj.shutterBoxType || "sporgente", [["sporgente","Sporgente interno"],["filo_muro","Filo muro (incassato)"]], v => { obj.shutterBoxType = v; });
        }
      }
      else if (obj.kind==="aperture") { addS("Forma",obj.archStyle||"rect",[["rect","Rettangolare"],["arch","Curva / Arco"]],v=>obj.archStyle=v); }
      const uwInfo = Utils.estimateOpeningUw(obj);
      const rVal = Utils.validateOpeningRule(obj, st.walls, st.rooms);
      const opDiagDiv = document.createElement("div"); opDiagDiv.className = "field"; opDiagDiv.style.gridColumn = "1 / -1";
      const uwBadge = uwInfo.uw > 0 ? `<span class="rai-badge ${uwInfo.thermalBridge ? 'rai-ko' : 'rai-na'}" style="margin-right:5px;">🌡️ U<sub>w</sub>≈${uwInfo.uw.toFixed(2)} W/m²K • ${Security.escHtml(uwInfo.note)}</span>` : "";
      const ruleBadge = `<span class="rai-badge ${rVal.ok ? 'rai-ok' : 'rai-ko'}">${Security.escHtml(rVal.msg || "OK")}</span>`;
      opDiagDiv.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;">${uwBadge}${ruleBadge}</div>`;
      body.appendChild(opDiagDiv);
    } else if (sel.type === "electrical") {
      title.textContent = `⚡ ${obj.label} (${obj.ifcClass})`;
      if(obj.inVoid){const warn=document.createElement("small");warn.style.cssText="grid-column:1/-1;color:#f59e0b";warn.setAttribute("role","status");warn.textContent=`⚠️ Elementi coincidenti · ${obj.voidOpeningCode||"apertura"}`;body.append(warn);}
      addT("Etichetta",obj.label,v=>obj.label=v);
      if (obj.kind !== "ceiling_light" && obj.kind !== "ril_fumo" && obj.kind !== "sprinkler") addN("Quota H (m)",obj.zElevation,0.05,v=>obj.zElevation=Utils.clamp(v,0.15,5));
      if (obj.kind === "panel") addN("N° Moduli", obj.modules||6, 1, m => { obj.modules=Utils.clamp(Math.round(m),1,48); obj.L=+(0.08+obj.modules*0.022).toFixed(2); obj.label=`Q.E. ${obj.modules}mod`; });
      if (obj.kind === "radiator") {
        const shortRad = m => m==="Alluminio"?"term.allum.":(m==="Ghisa"?"term.ghisa":(m==="Acciaio"?"term.acciaio":(m==="Termoarredo"?"termoarr.":"term.altro")));
        addS("Tipologia", obj.mat||"Alluminio", [["Alluminio","Alluminio"],["Ghisa","Ghisa"],["Acciaio","Acciaio"],["Termoarredo","Termoarredo Bagno"]], m => { obj.mat=m; obj.label=shortRad(m); });
        addN("N° Elementi (10cm/el.)", obj.elements||8, 1, n => { obj.elements=Utils.clamp(Math.round(n),2,30); if(obj.mat!=="Termoarredo") obj.L=+(obj.elements*0.10).toFixed(2); obj.label=shortRad(obj.mat||"Alluminio"); });
        addN("H elementi (m, opz.)", obj.H||0.60, 0.05, val => { obj.H = Utils.clamp(val, 0.25, 2.20); });
      }
      if (obj.kind === "ac_split" || obj.kind === "fancoil") {
        const curBtu = (obj.btu !== undefined && Number(obj.btu) > 0) ? String(obj.btu) : "";
        addS("Potenza Targa (BTU/h)", curBtu, [
          ["","ND (non rilevata)"],
          ["7000","7.000 BTU/h (~2.05 kW_f)"],["9000","9.000 BTU/h (~2.64 kW_f)"],["12000","12.000 BTU/h (~3.52 kW_f)"],
          ["15000","15.000 BTU/h (~4.40 kW_f)"],["18000","18.000 BTU/h (~5.28 kW_f)"],["24000","24.000 BTU/h (~7.03 kW_f)"],
          ["30000","30.000 BTU/h (~8.79 kW_f)"],["36000","36.000 BTU/h (~10.55 kW_f)"]
        ], v => {
          if (!v) { obj.btu = undefined; obj.kwCool = undefined; obj.kw = ""; obj.powerSource = "missing"; return; }
          const b = parseInt(v, 10);
          obj.btu = b;
          obj.kwCool = +(b / 3412).toFixed(2);
          obj.kw = String(obj.kwCool);
          if (!obj.powerSource || obj.powerSource === "missing" || obj.powerSource === "catalog_default") obj.powerSource = "datasheet";
        });
        addS("Modalità Climatizz.", obj.hvacMode || "both", [["both","🔵🔴 Caldo + Freddo"],["cool","🔵 Solo Freddo"],["heat","🔴 Solo Caldo"]], v => { obj.hvacMode = v; });
        addT("Pot. Raffr. (kW_f / vuoto=ND)", obj.kwCool !== undefined ? String(obj.kwCool) : "", v => {
          const t = String(v || "").trim().replace(",", ".");
          if (!t) { obj.kwCool = undefined; obj.kw = ""; return; }
          const n = parseFloat(t);
          if (Number.isFinite(n) && n >= 0) { obj.kwCool = Utils.clamp(+n.toFixed(2), 0, 50); obj.kw = String(obj.kwCool); if (!obj.powerSource || obj.powerSource === "missing" || obj.powerSource === "catalog_default") obj.powerSource = "measured"; }
        });
        addT("Pot. Risc. (kW_t / vuoto=ND)", obj.kwHeat !== undefined ? String(obj.kwHeat) : "", v => {
          const t = String(v || "").trim().replace(",", ".");
          if (!t) { obj.kwHeat = undefined; return; }
          const n = parseFloat(t);
          if (Number.isFinite(n) && n >= 0) { obj.kwHeat = Utils.clamp(+n.toFixed(2), 0, 50); if (!obj.powerSource || obj.powerSource === "missing" || obj.powerSource === "catalog_default") obj.powerSource = "measured"; }
        });
        addS("Fonte Potenza", obj.powerSource || ((obj.kwCool !== undefined || obj.kwHeat !== undefined) ? "datasheet" : "missing"), [
          ["missing","ND (mancante)"],["catalog_default","Default catalogo (non misurato)"],["estimated","Stimata"],["datasheet","Scheda / Targa"],["measured","Verificata in campo"]
        ], v => { obj.powerSource = v; });
      }
      if (obj.kind === "caldaia_int" || obj.kind === "caldaia_est" || obj.kind === "caldaia") {
        addS("Lato Parete (Auto Int/Est)", String(obj.side||1), [["1","Lato Interno muro"],["-1","Lato Esterno muro"]], v => { obj.side = parseInt(v, 10); });
        addT("Potenza (kW)", obj.kw||"", v => obj.kw=v);
        addC("Scarico fumi a soffitto", !!obj.flueCeiling, v => obj.flueCeiling = v);
      }
      if (obj.kind === "scaldabagno_el" || obj.kind === "scaldaacqua_pdc") {
        addN("Capacità (Litri)", obj.liters||80, 10, v => { obj.liters = Utils.clamp(Math.round(v), 10, 500); });
        addT("Potenza (kW)", obj.kw||"1.5", v => obj.kw=v);
      }
      if (obj.kind === "ext_polv" || obj.kind === "ext_co2") {
        addS("Tipologia Estintore", obj.extType||"Polvere", [["Polvere","Polvere"],["CO2","CO2"],["Schiuma","Schiuma"],["Altro","Altro"]], v => { obj.extType = v; obj.label = `Estintore ${v} ${obj.kg||6} kg`; });
        addN("Quantità (kg)", obj.kg||6, 1, v => { obj.kg = Utils.clamp(Math.round(v), 1, 50); obj.label = `Estintore ${obj.extType||"Polvere"} ${obj.kg} kg`; });
      }
      if (obj.kind === "wall_sconce" || obj.kind === "wall_sconce_ext" || obj.kind === "ceiling_light") {
        addT("Potenza kW (opz.)", obj.kw||"", v => obj.kw=v);
        if (obj.hostWallId) addS("Lato Parete", String(obj.side || 1), [["1","Interno"],["-1","Esterno (Balcone)"]], v => obj.side = parseInt(v, 10));
      }
    } else if (sel.type === "furniture") {
      title.textContent = `🛋️ ${obj.label} (${obj.rotDeg||0}°)`;
      let fam = BIM_CATALOG.arredi.find(f => f.family === obj.family);
      if(fam?.family==="other_fu" && obj.kind==="cabinet_low")
        fam={...fam,variants:[{id:"cabinet_low",label:"Mobile basso",L:obj.L,P:obj.P,H:obj.H},...fam.variants]};
      if (fam && fam.variants.length > 1 && !["desk","sink","shower","kitchen"].includes(obj.kind)) {
        addS("Modello", obj.variant, fam.variants.map(v => [v.id, v.label]), vid => {
          const nv = fam.variants.find(x => x.id === vid);
          if (nv) {
            obj.variant=nv.id;
            obj.kind = (fam.family === "other_fu") ? nv.id : fam.family;
            obj.L=nv.L; obj.P=nv.P; obj.H=nv.H; obj.doors=nv.doors; obj.wcType=nv.wcType; obj.bidetType=nv.bidetType; obj.sinkShape=nv.sinkShape; obj.sinkPedestal=nv.sinkPedestal;
            if(nv.hasCabin!==undefined)obj.hasCabin=nv.hasCabin;
            if(nv.hasChairs!==undefined)obj.hasChairs=nv.hasChairs;
            obj.label = (fam.family === "other_fu") ? nv.label : `${fam.name} ${nv.label}`;
          }
        });
      }
      if (obj.kind === "wardrobe") {
        addS("Tipo Ante", obj.doorType||"battente", [["battente","A Battente"],["scorrevole","Scorrevoli"]], v=>obj.doorType=v);
        const wDoors = ProjectStore.getWardrobeDoors(obj);
        const dIdx = Utils.clamp(typeof obj.activeDoorIdx === "number" ? obj.activeDoorIdx : 0, 0, Math.max(0, wDoors.length - 1));
        addS("Anta Selez.", String(dIdx), wDoors.map((d, i) => [String(i), `Anta ${i+1} (${Math.round(d.width*100)} cm)`]), v => { obj.activeDoorIdx = parseInt(v, 10); });
        const curDW = wDoors[dIdx] ? wDoors[dIdx].width : 0.60;
        const nearestStd = curDW <= 0.52 ? "0.45" : (curDW >= 0.75 ? "0.90" : "0.60");
        addS("Largh. Anta", nearestStd, [["0.45","45 cm"],["0.60","60 cm"],["0.90","90 cm"]], v => { ProjectStore.setWardrobeDoorWidth(obj.id, dIdx, parseFloat(v)); });
        const wActDiv = document.createElement("div"); wActDiv.className = "field"; wActDiv.style.gridColumn = "1 / -1";
        wActDiv.innerHTML = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
          <button class="btn sm" style="border-color:#22c55e;color:#bbf7d0;" data-or-click="addWardrobeDoor" data-p0="${Security.escAttr(String(obj.id))}">+ Anta SX</button>
          <button class="btn sm" style="border-color:#22c55e;color:#bbf7d0;" data-or-click="addWardrobeDoor2" data-p0="${Security.escAttr(String(obj.id))}">+ Anta DX</button>
          ${wDoors.length > 1 ? `<button class="btn sm danger" data-or-click="removeWardrobeDoor" data-p0="${Security.escAttr(String(obj.id))}" data-p1="${Security.escAttr(String(dIdx))}">− Elimina Anta ${dIdx+1}</button>` : ""}
        </div>`;
        body.appendChild(wActDiv);
      }
      if (obj.kind === "kitchen") {
        const kMods = ProjectStore.getKitchenModules(obj);
        const kIdx = Utils.clamp(typeof obj.activeModIdx === "number" ? obj.activeModIdx : 0, 0, Math.max(0, kMods.length - 1));
        addS("Modulo", String(kIdx), kMods.map((m, i) => [String(i), `M${i+1} (${Math.round(m.width*100)}cm)`]), v => { obj.activeModIdx = parseInt(v, 10); });
        const current=kMods[kIdx];
        const allowed=[["base60","Base"],["dishwasher","Lavastoviglie"],["fridge","Frigo"],["oven","Forno"]];
        for(const item of [["sink","Lavello"],["hob","Fuochi + cappa"]])
          if((current.width===.9||current.type===item[0])&&!kMods.some((m,i)=>i!==kIdx&&m.type===item[0]))allowed.push(item);
        addS("Funzione",current.type==="base45"?"base60":current.type,allowed,v=>ProjectStore.setKitchenModuleType(obj.id,kIdx,v));
        const curMW = kMods[kIdx] ? kMods[kIdx].width : 0.60;
        const stdMW = curMW <= 0.37 ? "0.30" : (curMW <= 0.52 ? "0.45" : (curMW >= 0.75 ? "0.90" : "0.60"));
        const fixed=["hob","sink"].includes(current.type)&&current.width===.9;
        addS(fixed?"Per ridurre scegli Base":"Larghezza · fuochi e lavello a 90",stdMW,(fixed?["0.90"]:["0.90","0.60","0.45","0.30"]).map(x=>[x,Math.round(x*100)+" cm"]),v=>ProjectStore.setKitchenModuleWidth(obj.id,kIdx,+v));
        if (current.type!=="hob" && kMods[kIdx].type !== "fridge" && kMods[kIdx].type !== "oven") {
          const hasCab = !!(Array.isArray(obj.wallCabinets) && obj.wallCabinets[kIdx]);
          addC("Pensile sopra modulo", hasCab, () => { ProjectStore.toggleKitchenWallCabinet(obj.id, kIdx); });
        }
        const kActDiv = document.createElement("div"); kActDiv.className = "field"; kActDiv.style.gridColumn = "1 / -1";
        kActDiv.innerHTML = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
          <button class="btn sm" data-or-click="swapKitchenModules" data-p0="${Security.escAttr(String(obj.id))}" data-p1="${Security.escAttr(String(kIdx))}" data-p2="${Security.escAttr(String((kIdx - 1 + kMods.length) % Math.max(1, kMods.length)))}">← SX</button>
          <button class="btn sm" data-or-click="swapKitchenModules" data-p0="${Security.escAttr(String(obj.id))}" data-p1="${Security.escAttr(String(kIdx))}" data-p2="${Security.escAttr(String((kIdx + 1) % Math.max(1, kMods.length)))}">→ DX</button>
          <button class="btn sm" style="border-color:#38bdf8;color:#bae6fd;" data-or-click="snapDishwasherNextToSink" data-p0="${Security.escAttr(String(obj.id))}">🍽️ Lavast. accanto Lavello</button>
          <button class="btn sm" style="border-color:#22c55e;color:#bbf7d0;" data-or-click="fitKitchenToNearestWall" data-p0="${Security.escAttr(String(obj.id))}">↔ Adatta alla parete</button>
        </div>`;
        body.appendChild(kActDiv);
      }
      if (obj.kind === "wc") addS("Tipo W.C.", obj.wcType||"cassetta", [["cassetta","A cassetta"],["filo_muro","Filo muro"],["sospeso","Sospeso"]], v=>obj.wcType=v);
      if (obj.kind === "bidet") addS("Tipo Bidet", obj.bidetType||"filo_muro", [["filo_muro","Filo muro"],["sospeso","Sospeso"]], v=>obj.bidetType=v);
      if (obj.kind === "sink") {
        addS("Forma", obj.sinkShape||"rect", [["rect","Rettangolare"],["round","Stondato"]], v=>{obj.sinkShape=v;obj.label=v==="round"?"Lavabo stondato":"Lavabo rettangolare";obj.variant=v==="round"?"sink_round":"sink_rect"});
        addS("Supporto", obj.sinkPedestal||"semicolonna", [["colonna","Colonna"],["semicolonna","Semicolonna"],["sospeso","Sospeso"]], v=>obj.sinkPedestal=v);
      }
      if (obj.kind === "shower") {
        addC("Cabina Doccia (Box dinamico)", !!obj.hasCabin, v => { obj.hasCabin = v; obj.H = v ? 2.05 : 0.08; obj.variant=v?"shower_box":"shower_tray";obj.label=v?"Box Doccia":"Piatto Doccia"; });
      }
      if (obj.kind === "desk") {
        addC("Sedia Scrivania", obj.hasChair !== false, v => { obj.hasChair = v; });
        addC("Notebook / PC", obj.hasNotebook !== false, v => { obj.hasNotebook = v; });
      }
      if(obj.kind==="bed")addS("Comodini",obj.nightstands||"none",[["none","Nessuno"],["sx","Sinistra"],["dx","Destra"],["both","Entrambi"]],v=>obj.nightstands=v);
      if (obj.kind === "table") {
        const curCh = obj.hasChairs ? Utils.clamp(obj.chairCount !== undefined ? obj.chairCount : 4, 0, 4) : 0;
        addS("Numero Sedie", String(curCh), [["0","0 sedie"],["1","1 sedia"],["2","2 sedie"],["3","3 sedie"],["4","4 sedie"]], v => {
          const n = parseInt(v, 10); obj.chairCount = n; obj.hasChairs = n > 0;
        });
        addS("Accessori Tavola", obj.tableware ? "on" : "off", [["off","OFF (Nessuno)"],["on","ON (Piatti, posate, bicchieri + bottiglia)"]], v => {
          obj.tableware = (v === "on");
        });
      }
      if (obj.kind === "table" && (obj.variant === "round_110" || obj.variant === "coffee_80")) {
        addN("Diametro Ø (m)", obj.L, 0.05, v => { const d = Utils.clamp(v, 0.4, 3.5); obj.L = d; obj.P = d; });
      } else if (obj.kind === "table" && obj.variant === "sq_90") {
        addN("Lato L (m)", obj.L, 0.05, v => { const d = Utils.clamp(v, 0.4, 3.5); obj.L = d; obj.P = d; });
      } else {
        if(obj.kind==="sink")addN("L (m) · 0,40–1,20",obj.L,.01,v=>obj.L=Utils.clamp(v,.4,1.2));
        else if(obj.kind!=="kitchen")addN("L (m)",obj.L,.01,v=>obj.L=Utils.clamp(v,.2,5));
        addN("P (m)",obj.P,0.05,v=>obj.P=Utils.clamp(v,0.2,5));
      }
      addN("H (m)",obj.H,0.05,v=>obj.H=Utils.clamp(v,0.02,5)); addN("Rot (°)",obj.rotDeg||0,5,v=>obj.rotDeg=((v%360)+360)%360);
    } else if (sel.type === "column") {
      title.textContent = `⬛ ${obj.label} (IfcColumn)`;
      addN("L (m)",obj.L,0.05,v=>obj.L=Utils.clamp(v,0.15,2)); addN("P (m)",obj.P,0.05,v=>obj.P=Utils.clamp(v,0.15,2)); addN("H (m)",obj.H,0.05,v=>obj.H=Utils.clamp(v,0.5,6));
    } else if (sel.type === "stair" && obj.kind === "elevator") {
      const allFlList = ProjectStore.getAllFloorsData();
      const bFloors = allFlList.length;
      const curServed = (Array.isArray(obj.servedFloorIds) && obj.servedFloorIds.length)
        ? obj.servedFloorIds.filter(id => allFlList.some(f => f.id === id))
        : (obj.autoFloors !== false ? allFlList.map(f => f.id) : [ProjectStore.state.activeFloorId || allFlList[0].id]);
      const effFl = curServed.length;
      title.textContent = `🛗 ${obj.label} (${effFl}/${bFloors} piani serviti • IfcTransportElement)`;
      addC(`Servi tutti i piani presenti (${bFloors})`, obj.autoFloors !== false, v => {
        obj.autoFloors = v;
        if (v) { obj.servedFloorIds = allFlList.map(f => f.id); obj.floorsCount = bFloors; }
      });
      if (obj.autoFloors === false) {
        addN("N° Fermate Servite", obj.floorsCount || effFl, 1, v => obj.floorsCount = Utils.clamp(Math.round(v), 1, bFloors));
        const sfWrap = document.createElement("div"); sfWrap.className = "field"; sfWrap.style.gridColumn = "1 / -1";
        const lb = document.createElement("label"); lb.textContent = "Piani serviti dall'ascensore";
        const row = document.createElement("div"); row.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;";
        for (const fl of allFlList) {
          const isOn = curServed.includes(fl.id);
          const b = document.createElement("button");
          b.className = "btn sm" + (isOn ? " active" : "");
          b.textContent = `${isOn ? "✓ " : ""}${fl.code || fl.name}`;
          b.addEventListener("click", () => {
            ProjectStore.snapshot();
            const set = new Set(curServed);
            if (set.has(fl.id) && set.size > 1) set.delete(fl.id); else set.add(fl.id);
            obj.servedFloorIds = [...set]; obj.floorsCount = obj.servedFloorIds.length;
            ProjectStore.emit("elev_floors");
          });
          row.appendChild(b);
        }
        sfWrap.append(lb, row); body.appendChild(sfWrap);
      }
      addN("Larghezza Vano L (m)", obj.L, 0.05, v => obj.L = Utils.clamp(v, 0.80, 4.0));
      addN("Profondità Vano P (m)", obj.P, 0.05, v => obj.P = Utils.clamp(v, 0.80, 4.0));

      addN("Rotazione (°)", obj.rotDeg || 0, 15, v => obj.rotDeg = ((v % 360) + 360) % 360);
    } else if (sel.type === "stair") {
      const kin=VillaTools.stairs(obj),nSteps=kin.n;
      title.textContent = obj.label+" · "+nSteps+" alzate · "+(kin.ok?"Passo regolare":"Controlla ingombro");
      addS("Configurazione", obj.config||"1_rampa", [["1_rampa","1 Rampa dritta"],["2_rampe_u","2 Rampe a U"],["2_rampe_l","2 Rampe a L"]], v=>{ obj.config=v; obj.label="Vano Scala "+(v==="1_rampa"?"1 Rampa":(v==="2_rampe_u"?"2 Rampe U":"2 Rampe L")); if(v!=="1_rampa"&&obj.P<2.0)obj.P=2.30; if(v==="1_rampa"){obj.P=obj.rampW;obj.midLandingL=0;}VillaTools.fit(obj); });
      const param12=(label,key,value,lo,hi)=>addN(label,value,.01,v=>{
        ProjectStore.snapshot();obj[key]=Utils.clamp(v,lo,hi);VillaTools.fit(obj)
      },true);
      param12("Dislivello (m)","H",obj.H||st.roomHeight,.8,6);
      param12("Alzata richiesta (cm)","riseGoal12",obj.riseGoal12||kin.a,10,17);
      param12("Pedata (cm)","tread12",obj.tread12||kin.p1,26,32);
      param12("Larghezza rampa (m)","rampW",obj.rampW||1.05,.7,3);
      param12("Profondità pianerottolo (m)","midLandingL",obj.midLandingL||0,0,4);
      if(obj.config==="2_rampe_u")param12("Distanza tra rampe (m)","gap12",obj.gap12??Math.max(0,obj.P-2*obj.rampW),0,4);
      else param12("Pianerottolo finale (m)","endLandingL",obj.endLandingL??1,0,4);
      if(obj.config!=="1_rampa")addS("Svolta salendo", obj.climbDir||"SX", [["SX","A sinistra"],["DX","A destra"]], v => obj.climbDir = v);
      const note=document.createElement("div");note.style.cssText="padding:10px;background:#eff5fa;color:#142d41;margin:8px 0;font-size:13px;border-radius:8px;line-height:1.55";
      note.textContent="Ingombro "+obj.L.toFixed(2)+" × "+obj.P.toFixed(2)+" m · "+kin.n+" alzate da "+kin.a.toFixed(2)+" cm · pedata "+kin.p1.toFixed(1)+(Math.abs(kin.p1-kin.p2)>.02?" / "+kin.p2.toFixed(1):"")+" cm · 2a+p "+(2*kin.a+kin.p1).toFixed(2)+" cm. "+(kin.ok?"":"Rivedi le misure. ")+"Obiettivo 62–64 cm, a ≤ 17, p 26–32 cm. Verificare sempre lo spazio disponibile.";
      const adapt=document.createElement("button");adapt.className="btn";adapt.textContent="Ripristina passo automatico";adapt.style.cssText="margin-top:8px;background:#23527e;color:white";
      adapt.onclick=()=>{ProjectStore.snapshot();delete obj.riseGoal12;delete obj.tread12;VillaTools.fit(obj);ProjectStore.emit("p")};note.appendChild(adapt);title.parentElement.after(note);note.classList.add("stairHint");
      addN("Rotazione (°)", obj.rotDeg||0, 15, v => obj.rotDeg = ((v%360)+360)%360);
    }
  }

  async function openProjectModal(opts = {}) {
    const st = ProjectStore.state || {};
    const elName = document.getElementById("inputProjName");
    const elH = document.getElementById("inputRoomHeight");
    const elAuth = document.getElementById("inputModelAuthor");
    const elOrg = document.getElementById("inputModelOrg");
    const elBt = document.getElementById("inputBuildingType");
    if (elName) elName.value = st.name || "";
    if (elH) elH.value = st.roomHeight;
    if (elAuth) elAuth.value = st.modelAuthor || "";
    if (elOrg) elOrg.value = st.modelOrg || "";
    if (elBt) elBt.value = st.buildingType || "SingleFamily";
    const srch = document.getElementById("inputArchiveSearch");
    if (srch && !srch._bound) {
      srch._bound = true;
      srch.addEventListener("input", () => renderProjectsList(srch.value, opts));
    }
    if (srch && opts.resetSearch !== false) srch.value = "";
    await ProjectStore.refreshProjectList();
    renderProjectsList(srch ? srch.value : "", opts);
    openModal("modalProject");
  }

  let setSiteMapActive;
  function initEvents() {
    document.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => {
      switchTab(b.dataset.tab);
      document.querySelectorAll(".tab-btn").forEach(x => x.setAttribute("aria-selected", x.dataset.tab === b.dataset.tab ? "true" : "false"));
    }));
    const selFl = document.getElementById("selFloor2D");
    if (selFl) selFl.addEventListener("change", e => { if(e.target.value==="__new20"){selFl.value=ProjectStore.state.activeFloorId;ProjectStore.addFloor(true)}else ProjectStore.switchFloor(e.target.value); Plan2D.fitView(); });
    const btnAddFl = document.getElementById("btnAddFloor2D");
    if (btnAddFl) btnAddFl.addEventListener("click", () => { ProjectStore.addFloor(true); Plan2D.fitView(); });
    const btnDelFl = document.getElementById("btnDelFloor2D");
    if (btnDelFl) btnDelFl.addEventListener("click", () => { ProjectStore.deleteCurrentFloor(); });
    const btnAllFl3D = document.getElementById("btnAllFloors3D");
    if (btnAllFl3D) btnAllFl3D.addEventListener("click", () => {
      WebGL3D.showAllFloors3D = !WebGL3D.showAllFloors3D;
      btnAllFl3D.classList.toggle("active", WebGL3D.showAllFloors3D); btnAllFl3D.setAttribute("aria-pressed",String(WebGL3D.showAllFloors3D)); WebGL3D.resetCamera();
      Utils.toast(WebGL3D.showAllFloors3D ? "🏢 Tutti i piani visibili in 3D" : "🏢 Solo piano attivo in 3D");
    });
    document.addEventListener("keydown", e => {
      const inInput = /INPUT|TEXTAREA|SELECT/.test((document.activeElement && document.activeElement.tagName) || "");
      if (inInput) return;
      if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey) {
        if (ProjectStore.selected && ProjectStore.selected.type !== "north" && ProjectStore.selected.type !== "bgplan") {
          e.preventDefault();
          ProjectStore.deleteSelected();
          return;
        }
      }
      if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
        if (document.getElementById("wallDrawHud")?.classList.contains("open")) { Plan2D.cycleDrawRefLine(); }
        else if (ProjectStore.selected && (ProjectStore.selected.type === "wall" || ProjectStore.selected.type === "wall_endpoint")) { ProjectStore.cycleSelectedWallReferenceLine(); }
      } else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && document.getElementById("wallDrawHud")?.classList.contains("open")) {
        Plan2D.flipDrawSide();
      }
    });
    document.querySelectorAll(".cat-tab").forEach(b => b.addEventListener("click", () => {ProjectStore.setFurnitureMode(b.dataset.cat==="arredi");renderCatalog(b.dataset.cat)}));

    document.getElementById("btnToolSelect").addEventListener("click", () => { closeWallPopover(); closeToolsPopover(); Plan2D.setTool("select"); document.getElementById("btnToolSelect").classList.add("active"); document.getElementById("btnToolWall").classList.remove("active"); });
    document.getElementById("btnToolWall").addEventListener("click", () => { closeToolsPopover(); document.getElementById("wallPopover").classList.toggle("open"); });
    document.getElementById("btnToolsMenu")?.addEventListener("click", () => { closeWallPopover(); document.getElementById("toolsPopover").classList.toggle("open"); });
    document.getElementById("btnMoreMenu")?.addEventListener("click", e => { e.stopPropagation(); closeRecentPopover(); document.getElementById("morePopover").classList.toggle("open"); });
    document.getElementById("btnThemeToggle")?.addEventListener("click", () => {
      const isLight = document.body.classList.toggle("theme-light");
      try { localStorage.setItem("openrilievo_theme_v1_59", isLight ? "light" : "dark"); } catch (_) {}
      Utils.toast(isLight ? "☀️ Tema chiaro attivo" : "🌙 Tema scuro attivo");
    });
    const activateWallMode = (modeTool, msg) => {
      closeWallPopover(); closeToolsPopover();
      Plan2D.setTool(modeTool);
      document.getElementById("btnToolWall").classList.add("active");
      document.getElementById("btnToolSelect").classList.remove("active");
      Utils.toast(msg, 2600);
    };
    document.getElementById("btnPickWallSingle")?.addEventListener("click", () => activateWallMode("wall-single", "Disegna Muro Singolo (tasto R = Filo Fisso, F = Inverti lato)"));
    document.getElementById("btnPickWallChain")?.addEventListener("click", () => activateWallMode("wall-chain", "Disegna Muro Concatenato / Poligonale (Esc/✕ per chiudere)"));
    document.getElementById("btnPickWallArc")?.addEventListener("click", () => activateWallMode("wall-arc", "Disegna Muro ad Arco: tocca P1 (inizio), P2 (fine) e P3 (curva)"));
    document.querySelectorAll("#wpTypePills [data-wtype]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#wpTypePills .wp-pill").forEach(x => x.classList.remove("active"));
        btn.classList.add("active");
        Plan2D.setDrawWallType(btn.dataset.wtype);
      });
    });
    document.querySelectorAll("#wpRefPills [data-wref]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#wpRefPills .wp-pill").forEach(x => x.classList.remove("active"));
        btn.classList.add("active");
        Plan2D.setDrawRefLine(btn.dataset.wref);
      });
    });
    document.getElementById("btnWallRefCycle")?.addEventListener("click", () => Plan2D.cycleDrawRefLine());
    document.getElementById("mmWallRefLine")?.addEventListener("click", () => ProjectStore.cycleSelectedWallReferenceLine());
    document.getElementById("btnCloseRoom2D").addEventListener("click", () => { closeToolsPopover(); ProjectStore.previewCloseRoom(); });
    document.getElementById("btnCloseBalcony2D").addEventListener("click", () => { closeToolsPopover(); ProjectStore.closeBalconyParapets(); });
    document.getElementById("btnCheckMicroGaps2D").addEventListener("click", () => {
      closeToolsPopover();
      const diag = ProjectStore.detectWallMicroGaps(0.25, true);
      if (diag && diag.gaps.length) {
        UI.askConfirm("🔧 Chiudi Micro-Gap (<25 cm)", `Trovati ${diag.gaps.length} micro-gap e ${diag.openNodes.length} nodi aperti. Vuoi chiudere automaticamente i micro-gap?`, "Chiudi Gap", false).then(ok => {
          if (ok) ProjectStore.closeMicroGaps(0.25);
        });
      }
    });
    document.getElementById("btnCheckRoomsCov2D").addEventListener("click", () => { closeToolsPopover(); ProjectStore.scanUncoveredRoomRegions(true); });
    document.getElementById("btnToggleGhostLower")?.addEventListener("click", e => {
      ProjectStore.showGhostLowerFloor = !ProjectStore.showGhostLowerFloor;
      e.currentTarget.classList.toggle("active", ProjectStore.showGhostLowerFloor);
      Utils.toast(ProjectStore.showGhostLowerFloor ? "🏢 Filo esterno piano inferiore VISIBILE" : "🏢 Ghost piano inferiore nascosto");
    });
    document.getElementById("btnCloseRoom3D").addEventListener("click", () => { ProjectStore.previewCloseRoom(); });
    document.getElementById("btnDrawWall3D").addEventListener("click", () => { WebGL3D.toggleDrawWall3D(); });
    document.getElementById("cwTypeSel").addEventListener("change", e => {
      const wp = ProjectStore.wallPreview; if (!wp) return;
      const v = e.target.value;
      wp.wallType = v;
      wp.thickness = v === "partition" ? 0.10 : (v === "parapet" ? 0.12 : 0.30);
      wp.height = v === "parapet" ? 1.00 : ProjectStore.state.roomHeight;
      ProjectStore.setWallPreview(wp);
    });
    document.getElementById("btnCwFlip").addEventListener("click", () => {
      const wp = ProjectStore.wallPreview; if (!wp) return;
      wp.innerSide = -(wp.innerSide || 1);
      ProjectStore.setWallPreview(wp);
    });
    document.getElementById("btnCwConfirm").addEventListener("click", () => ProjectStore.commitWallPreview());
    document.getElementById("btnCwCancel").addEventListener("click", () => ProjectStore.setWallPreview(null));
    document.getElementById("btnKdFlip").addEventListener("click", Plan2D.flipDrawSide);
    document.getElementById("btnKdFinish").addEventListener("click", Plan2D.stopWallDraw);
    document.getElementById("btnKdCancel").addEventListener("click", Plan2D.stopWallDraw);
    document.getElementById("btnWallFlipSide").addEventListener("click", Plan2D.flipDrawSide);
    document.getElementById("btnWallCommit").addEventListener("click",Plan2D.finishDrawing);
    document.getElementById("addSegment").addEventListener("click", () => {
      const v = document.getElementById("wallLenInput").value.trim();
      if (v) Plan2D.commitWallByLength(v); else Plan2D.commitGhostWall();
    });
    document.getElementById("btnWallStop").addEventListener("click", Plan2D.stopWallDraw);
    document.getElementById("wallLenInput").addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); Plan2D.commitWallByLength(e.target.value); }
    });

    document.getElementById("btnRenderStyle").addEventListener("click", e => {
      ProjectStore.renderStyle = ProjectStore.renderStyle === "render" ? "cad" : "render";
      const isMat = ProjectStore.renderStyle === "render";
      const btn=e.currentTarget;
      document.getElementById("styleName9").textContent=isMat?"Materiali":"Tecnica";
      const text=isMat?"Materiali attivi. Passa alla vista tecnica":"Vista tecnica. Mostra materiali";
      btn.title=text;btn.setAttribute("aria-label",text);
      btn.setAttribute("aria-pressed",String(isMat));btn.classList.toggle("active",isMat);
      Plan2D.render();
    });
    document.getElementById("btnPassa3D").addEventListener("click", () => switchTab("view3d"));
    document.getElementById("btnPassa2D").addEventListener("click", () => switchTab("plan2d"));
    document.getElementById("btnLockWalls").addEventListener("click", e => {
      if(ProjectStore.furnitureMode){ProjectStore.setFurnitureMode(false);return}
      ProjectStore.wallsLocked = !ProjectStore.wallsLocked;
      e.currentTarget.classList.toggle("locked-on", ProjectStore.wallsLocked);
      e.currentTarget.textContent = ProjectStore.wallsLocked ? "🔒 Muri" : "🔓 Muri";
      Utils.toast(ProjectStore.wallsLocked ? "🔒 Muri BLOCCATI: puoi inserire/spostare arredi, infissi e impianti senza spostare le pareti!" : "🔓 Muri sbloccati");
    });
    document.getElementById("furnLock28").addEventListener("click",()=>ProjectStore.setFurnitureMode(false));
    const openHeightModal = () => {
      const sel = ProjectStore.selected, obj = ProjectStore.getSelectedObj();
      document.getElementById("inputQuickH").value = ((sel && sel.type === "room" && obj && obj.height) ? obj.height : ProjectStore.state.roomHeight).toFixed(2);
      const bRoom = document.getElementById("btnApplyHeightRoom");
      if (bRoom) bRoom.style.display = (sel && sel.type === "room" && obj) ? "inline-flex" : "none";
      openModal("modalHeight");
    };
    document.getElementById("btnQuickHeight").addEventListener("click", openHeightModal);
    document.getElementById("badge2D").addEventListener("click", openHeightModal);
    document.getElementById("badge3D").addEventListener("click", openHeightModal);
    document.getElementById("btnApplyHeightAll").addEventListener("click", () => {
      ProjectStore.setApartmentHeight(parseFloat(document.getElementById("inputQuickH").value) || 2.70, null);
      closeModals();
    });
    document.getElementById("btnApplyHeightRoom").addEventListener("click", () => {
      const sel = ProjectStore.selected;
      ProjectStore.setApartmentHeight(parseFloat(document.getElementById("inputQuickH").value) || 2.70, (sel && sel.type === "room") ? sel.id : null);
      closeModals();
    });
    document.getElementById("mmMultiWall").addEventListener("click", () => ProjectStore.toggleMultiWallMode(false));
    document.getElementById("mmLike10").addEventListener("click",()=>ProjectStore.copyWallType10());
    document.getElementById("mmJoinWalls").addEventListener("click", () => ProjectStore.startJoinPickMode());
    document.getElementById("btnWjJoin").addEventListener("click", () => ProjectStore.joinSelectedWalls());
    document.getElementById("btnWjCancel").addEventListener("click", () => ProjectStore.cancelJoinPickMode());
    document.getElementById("btnSelect3D").addEventListener("click", () => WebGL3D.setSelectMode3D());
    document.getElementById("btnJoinWalls3D").addEventListener("click", () => {
      const bDraw = document.getElementById("btnDrawWall3D");
      if (bDraw && bDraw.classList.contains("active")) WebGL3D.toggleDrawWall3D();
      ProjectStore.startJoinPickMode();
    });
    document.getElementById("mmMoveNorth").addEventListener("click", () => { Plan2D.toggleNorthPinMove(); positionMiniMenu(); });
    const runBgWallsStep1 = async () => {
      if (Plan2D.bgPlan && Plan2D.bgPlan.needsCalibration) {
        Utils.toast("⚠️ Scala non supportata o incerta. Calibra su due punti prima di generare muri o quantità.", 4400);
        return;
      }
      try {
        const chkSym = document.getElementById("chkBgDetectSymbols");
        const res = await CadastralAI.vectorizeFromBgPlan(Plan2D.bgPlan, {
          wallsOnly: true,
          doubleOnly: document.getElementById("chkBgDoubleOnly").checked,
          skipCartiglio: document.getElementById("chkBgSkipCartiglio").checked,
          replaceAll: document.getElementById("chkBgReplaceAll").checked,
          detectSymbols: !!(chkSym && chkSym.checked)
        });
        if(!res)return;
        closeModals();
        ProjectStore.setSelected({ type: "bgplan", id: "bgplan" }, false);
        const stTxt = res.stairs ? `, ${res.stairs} scale` : "";
        const syTxt = res.symbols ? `, ${res.symbols} simboli` : "";
        const hTxt = res.heightM ? ` • H=${Number(res.heightM).toFixed(2)}m` : "";
        const dkNote = (res.autoDeskewDeg && Math.abs(res.autoDeskewDeg) >= 0.5) ? ` • auto-raddrizz. ${res.autoDeskewDeg > 0 ? "+" : ""}${res.autoDeskewDeg}°` : "";
        const scNote = (res.autoRescaledMsg || "") + dkNote;
        Utils.toast(`🧱 Step 1: creati ${res.walls} muri${stTxt}${syTxt}${hTxt}${scNote}. Ora usa 🚪 Genera Aperture o 🧯 Simboli!`, 4800);
      } catch (err) {
        Utils.toast("⚠️ " + (err.message || "Errore rilevamento muri"), 3500);
      }
    };
    const runBgOpeningsStep2 = () => {
      try {
        const res = CadastralAI.detectOpeningsOnExistingWalls(Plan2D.bgPlan, {
          skipCartiglio: document.getElementById("chkBgSkipCartiglio").checked
        });
        closeModals();
        ProjectStore.setSelected({ type: "bgplan", id: "bgplan" }, false);
        Utils.toast(`🚪 Step 2: rilevate ${res.openings} aperture sui muri esistenti! Tocca la pianta → 🏷️ Rileva Vani.`, 4200);
      } catch (err) {
        Utils.toast("⚠️ " + (err.message || "Errore rilevamento aperture"), 3500);
      }
    };
    const runBgRoomsStep3 = () => {
      try {
        const res = CadastralAI.detectRoomsFromExistingWalls();
        ProjectStore.setSelected(null, false);
        Utils.toast(`🏷️ Rilevati ${res.rooms} vani chiusi (${res.totalArea.toFixed(2)} m²)!`, 3600);
      } catch (err) {
        Utils.toast("⚠️ " + (err.message || "Errore rilevamento vani"), 3500);
      }
    };
    document.getElementById("mmBgRectify")?.addEventListener("click", () => Plan2D.startBgRectify());
    document.getElementById("mmBgCalib").addEventListener("click", () => Plan2D.startBgCalibrate());
    document.getElementById("mmBgWalls").addEventListener("click", runBgWallsStep1);
    document.getElementById("mmBgOpenings").addEventListener("click", runBgOpeningsStep2);
    const runBgSymbolsStep = () => {
      try {
        const res = CadastralAI.detectSymbolsOnBgPlan(Plan2D.bgPlan, {});
        closeModals();
        ProjectStore.setSelected({ type: "bgplan", id: "bgplan" }, false);
        if (!res.total) {
          Utils.toast("ℹ️ Nessun nuovo simbolo colorato antincendio/impianti rilevato sulla planimetria.", 3400);
        } else {
          const c = res.counts || {};
          const parts = [];
          if (c.ext) parts.push(`${c.ext} estint.`);
          if (c.hyd) parts.push(`${c.hyd} idranti`);
          if (c.btn) parts.push(`${c.btn} puls.`);
          if (c.exit) parts.push(`${c.exit} uscite`);
          if (c.ps) parts.push(`${c.ps} P.S.`);
          if (c.panel) parts.push(`${c.panel} quadri`);
          Utils.toast(`🧯 Piazzati ${res.total} simboli BIM (${parts.join(", ")})!`, 4200);
        }
      } catch (err) {
        Utils.toast("⚠️ " + (err.message || "Errore rilevamento simboli"), 3500);
      }
    };
    document.getElementById("mmBgSymbols")?.addEventListener("click", runBgSymbolsStep);
    document.getElementById("btnBgDetectSymbolsModal")?.addEventListener("click", runBgSymbolsStep);
    document.getElementById("mmBgRooms").addEventListener("click", runBgRoomsStep3);
    document.getElementById("mmStraight90").addEventListener("click", () => { const sel = ProjectStore.selected; if (sel) ProjectStore.straightenWall90(sel.id); });
    document.getElementById("mmWallPhoto").addEventListener("click", () => { const sel = ProjectStore.selected; if (sel) WallPhoto.open(sel.id); });
    document.getElementById("btnWallMagnet").addEventListener("click", e => { ProjectStore.wallMagnet = !ProjectStore.wallMagnet; e.target.classList.toggle("active", ProjectStore.wallMagnet); Utils.toast(ProjectStore.wallMagnet?"Snap magnetico ATTIVO":"Snap magnetico disattivato"); });
    document.getElementById("btnFireRadius").addEventListener("click", e => { ProjectStore.showFireRadius = !ProjectStore.showFireRadius; e.target.classList.toggle("active", ProjectStore.showFireRadius); Utils.toast(ProjectStore.showFireRadius?"Raggio copertura Antincendio VISIBILE":"Raggio copertura nascosto"); });
    document.getElementById("btnAbaco2D").addEventListener("click", e => { const on = !ProjectStore.isLayerOn("ABACHI_2D"); ProjectStore.state.layers.ABACHI_2D = on; e.currentTarget.classList.toggle("active", on); ProjectStore.emit("layer"); Plan2D.fitView(); Utils.toast(on ? "Abachi Tabellari a destra del Disegno VISIBILI" : "Abachi Tabellari nascosti"); });
    document.getElementById("btnLayersModal").addEventListener("click", () => { renderLayersModal(); openModal("modalLayers"); });
    document.getElementById("btnUnit").addEventListener("click", e => { ProjectStore.state.unit = ProjectStore.state.unit==="m"?"cm":"m"; e.target.textContent = ProjectStore.state.unit; ProjectStore.emit("u"); });
    document.getElementById("btnAngleSnap").addEventListener("click", e => { ProjectStore.angleSnapStep = SNAP_MODES[(SNAP_MODES.indexOf(ProjectStore.angleSnapStep)+1)%SNAP_MODES.length]; e.target.textContent = ProjectStore.angleSnapStep ? `↻ ${ProjectStore.angleSnapStep}°` : "🔓 Libero"; e.target.classList.toggle("active", ProjectStore.angleSnapStep>0); });
    document.getElementById("btnUndo").addEventListener("click", ProjectStore.undo);
    document.getElementById("btnRedo").addEventListener("click", ProjectStore.redo);
            document.getElementById("btnExportModal").addEventListener("click", () => openModal("modalExport"));
    document.getElementById("btnExportCSV").addEventListener("click", Schedules.exportCSV);
    document.getElementById("btnPrintSheet").addEventListener("click", Exporters.printPDFSheet);
    document.getElementById("btnProjectModal").addEventListener("click", () => { openProjectModal({ realOnly: true }); });
    document.getElementById("inputProjName").addEventListener("change", e => { ProjectStore.state.name=e.target.value; ProjectStore.emit("m"); });
    document.getElementById("inputModelAuthor")?.addEventListener("change", e => { ProjectStore.state.modelAuthor=e.target.value.trim(); ProjectStore.emit("m"); });
    document.getElementById("inputModelOrg")?.addEventListener("change", e => { ProjectStore.state.modelOrg=e.target.value.trim(); ProjectStore.emit("m"); });
    document.getElementById("inputBuildingType")?.addEventListener("change", e => { ProjectStore.state.buildingType=e.target.value; ProjectStore.emit("m"); });
    document.getElementById("inputRoomHeight").addEventListener("change", e => { const h=parseFloat(String(e.target.value).replace(",",".")); if(h>=1.8&&h<=6){ProjectStore.state.roomHeight=+h.toFixed(3);ProjectStore.emit("m");} });

    // UNIFIED single change listener for Importa (.zip, .json, .orsec.json, .dxf, .pdf, image)
    document.getElementById("inputImportJSON").addEventListener("change", async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f) return;
      const fname = f.name || "";
      const ftype = f.type || "";

      if (/\.dxf$/i.test(fname) || ftype === "application/dxf") {
        if (typeof DXFImporter !== "undefined" && DXFImporter.open && DXFImporter.handleFile) {
          closeModals();
          DXFImporter.open();
          await DXFImporter.handleFile(f);
        } else {
          Utils.toast("⚠️ Modulo importazione DXF non disponibile.", 3400);
        }
        return;
      }

      if (/\.pdf$/i.test(fname) || ftype === "application/pdf" || ftype.startsWith("image/") || /\.(?:jpe?g|png|webp|bmp)$/i.test(fname)) {
        closeModals();
        await Plan2D.loadBgPlanFile(f);
        openModal("modalBgPlan");
        return;
      }

      const isZip = /\.zip$/i.test(fname) || ftype === "application/zip" || ftype === "application/x-zip-compressed";
      if (isZip) {
        if (f.size > 64 * 1024 * 1024) {
          Utils.toast("❌ Importazione rifiutata prima del salvataggio: archivio ZIP superiore a 64 MiB.", 4000);
          return;
        }
        let ab;
        try {
          ab = await f.arrayBuffer();
        } catch (readErr) {
          Utils.toast("❌ Errore lettura file ZIP (nessun dato modificato): " + (readErr && readErr.message || readErr), 4200);
          return;
        }
        let mode = "copy";
        try {
          ab=await Archive20.unlock(ab);
          if(!ab)return;
          const parsedMap = await Exporters.parsePortableZip(ab);
          if (!parsedMap.has("progetto.json")) throw new Error("Archivio ZIP privo di progetto.json");
          const pTxt = new TextDecoder().decode(parsedMap.get("progetto.json"));
          const preview = Security.validateAndSanitizeProjectJSON(pTxt, { allowPortableMedia: true });
          const realList = getRealSavedProjects();
          const sameExists = preview.projectId !== "proj_demo" && realList.some(p => p.id === preview.projectId);
          if (sameExists) {
            const wantReplace = await askConfirm(
              "📂 Progetto già presente",
              `Esiste già un rilievo con ID "${preview.projectId}". Vuoi SOSTITUIRLO? (Premi Crea copia per importare in COPIA sicura senza sovrascrivere)`,
              "Sostituisci",
              true, "Crea copia"
            );
            if (wantReplace == null) return;
            mode = wantReplace ? "replace" : "copy";
          }
        } catch (preErr) {
          Utils.toast("❌ Archivio ZIP rifiutato prima del salvataggio (nessun dato modificato): " + (preErr && preErr.message || preErr), 4600);
          return;
        }
        let res;
        try {
          res = await Exporters.importPortableZip(ab, { mode });
        } catch (impErr) {
          Utils.toast("❌ Ripristino ZIP fallito — verifica l’archivio prima di riprovare: " + (impErr && impErr.message || impErr), 4800);
          return;
        }
        try {
          Plan2D.fitView();
          closeModals();
          await ProjectStore.refreshProjectList();
          refreshModeLauncherStatus();
        } catch (uiErr) {
          Utils.toast(`⚠️ Copia ZIP salvata (${res.mediaRestored || 0}/${res.mediaExpected || 0} foto), ma aggiornamento vista incompleto: ${uiErr && uiErr.message || uiErr}`, 4800);
          return;
        }
        const partNote = res.mediaPartial ? " (copia parziale)" : res.missingPhotos ? ` (⚠️ ${res.missingPhotos} foto mancanti)` : "";
        Utils.toast(`✅ Copia portabile ZIP ripristinata (${mode === "copy" ? "in copia sicura" : "sostituito"} · ${res.mediaRestored || 0}/${res.mediaExpected || 0} foto verificate SHA-256${partNote})`, 4600);
        return;
      }

      if (f.size > 48 * 1024 * 1024) {
        Utils.toast("❌ File rifiutato prima del salvataggio: dimensione superiore a 48 MiB.", 4000);
        return;
      }
      let rawTxt;
      try {
        rawTxt = await f.text();
      } catch (readErr) {
        Utils.toast("❌ Errore lettura file (nessun dato modificato): " + (readErr && readErr.message || readErr), 4200);
        return;
      }
      let mode = "copy";
      let isEncrypted = false;
      try {
        const probe = JSON.parse(rawTxt);
        isEncrypted = !!(probe && probe.format === "openrilievo-aes256-gcm-v1");
        if (!isEncrypted) {
          const hasMedia = rawTxt.includes('"mediaBundle"') || rawTxt.includes('"wallPhotosBundle"');
          if (!hasMedia && f.size > 16 * 1024 * 1024) throw new Error("File JSON puro superiore al limite di 16 MiB");
          const preview = Security.validateAndSanitizeProjectJSON(rawTxt, { allowPortableMedia: hasMedia });
          const realList = getRealSavedProjects();
          const sameExists = preview.projectId !== "proj_demo" && realList.some(p => p.id === preview.projectId);
          if (sameExists) {
            const wantReplace = await askConfirm(
              "📂 Progetto già presente",
              `Esiste già un rilievo con ID "${preview.projectId}". Vuoi SOSTITUIRLO? (Premi Crea copia per importare in COPIA sicura senza sovrascrivere)`,
              "Sostituisci",
              true, "Crea copia"
            );
            if (wantReplace == null) return;
            mode = wantReplace ? "replace" : "copy";
          }
        }
      } catch (preErr) {
        Utils.toast("❌ File rifiutato prima del salvataggio (nessun dato modificato): " + (preErr && preErr.message || preErr), 4600);
        return;
      }

      let res;
      try {
        res = await ProjectStore.importProjectJSON(rawTxt, { mode });
      } catch (impErr) {
        Utils.toast("❌ Importazione annullata — verifica l’archivio prima di riprovare: " + (impErr && impErr.message || impErr), 4800);
        return;
      }
      try {
        Plan2D.fitView();
        closeModals();
        await ProjectStore.refreshProjectList();
        refreshModeLauncherStatus();
      } catch (uiErr) {
        Utils.toast(`⚠️ Progetto salvato nell'archivio, ma aggiornamento vista incompleto: ${uiErr && uiErr.message || uiErr}`, 4800);
        return;
      }
      const rep = res.report;
      const warnTot = (rep ? (rep.warningsCount + (rep.geometryWarningsCount || 0)) : 0);
      const photoInfo = res.mediaExpected ? ` · Foto ${res.mediaRestored}/${res.mediaExpected}${res.mediaPartial ? " (copia parziale)" : ""}` : "";
      Utils.toast(
        warnTot || (rep && rep.guidMigrationsCount)
          ? `✅ Copia importata (${mode === "copy" ? "in copia" : "sostituito"}${photoInfo}; ${warnTot} avvisi)`
          : `✅ Copia importata (${mode === "copy" ? "in copia sicura" : "sostituito"}${photoInfo})`,
        4200
      );
    });

    document.getElementById("mmWallType").addEventListener("change", e=>ProjectStore.chooseWallPreset(e.target.value));
    document.getElementById("btnFloatUndo").addEventListener("click", ProjectStore.undo);
    document.getElementById("btnFloatRedo").addEventListener("click", ProjectStore.redo);
    document.getElementById("btnFloatMic").addEventListener("click", VoiceCmd.toggleMic);
    document.getElementById("btnEnableCloudVoice").addEventListener("click", () => VoiceCmd.enableCloudVoice());
    document.getElementById("btnWhisperOffline").addEventListener("click",()=>VoiceCmd.openOfflineVoice());
    document.getElementById("btnWhisperChip").addEventListener("click",()=>VoiceCmd.openOfflineVoice());
    document.getElementById("btnPickRectRoom").addEventListener("click", () => { closeWallPopover(); Plan2D.setTool("rect-room"); document.getElementById("btnToolWall").classList.add("active"); document.getElementById("btnToolSelect").classList.remove("active"); Utils.toast("Trascina 2 angoli opposti per creare un Vano Rettangolare (4 pareti esterne)"); });
        document.getElementById("mmRot").addEventListener("click", () => {
      if (ProjectStore.selected && ProjectStore.selected.type === "north") { ProjectStore.rotateSelectedBy(15); return; }
      ProjectStore.rotateSelectedBy(ProjectStore.angleSnapStep || 90);
    });
    document.getElementById("mmMirror").addEventListener("click", () => {
      if (ProjectStore.selected && ProjectStore.selected.type === "north") {
        ProjectStore.snapshot(); ProjectStore.state.northDeg = 0; ProjectStore.state.northConfirmed = true;
        ProjectStore.emit("north_rot"); Utils.toast("🧭 Nord azzerato a 0°"); return;
      }
      ProjectStore.mirrorSelected();
    });
    for(const [id,kind] of [["edgeStart6","op_sx"],["opWide6","op_width"],["edgeEnd6","op_dx"]]){
      document.getElementById(id).addEventListener("click",()=>{
        const sel=ProjectStore.selected;
        if(activeTab==="view3d"&&sel?.type==="opening")editDimByMeta({kind,opId:sel.id,edgeRef:true});
      });
    }
    document.getElementById("mmMeasures5").addEventListener("click",()=>{
      const sel=ProjectStore.selected;
      if(sel?.type==="opening")editDimByMeta({kind:"op_sx",opId:sel.id});
    });
    document.getElementById("mmProps").addEventListener("click", () => {
      const sel = ProjectStore.selected;
      if (sel && sel.type === "bgplan") { Plan2D.syncBgUi(); openModal("modalBgPlan"); return; }
      ProjectStore.inspectorOpen = !ProjectStore.inspectorOpen;
    });
    document.getElementById("mmDel").addEventListener("click", () => {
      if (ProjectStore.selected && ProjectStore.selected.type === "bgplan") { Plan2D.clearBgPlan(); ProjectStore.setSelected(null); return; }
      ProjectStore.deleteSelected();
    });

    document.getElementById("btnOrtho").addEventListener("click", e => { SnapEngine.ortho = !SnapEngine.ortho; e.target.classList.toggle("active", SnapEngine.ortho); });
    document.getElementById("btnSnap").addEventListener("click", e => { SnapEngine.enabled = !SnapEngine.enabled; e.target.classList.toggle("active", SnapEngine.enabled); });
    document.getElementById("btnFit2D").addEventListener("click", Plan2D.fitView);
    document.getElementById("btnModeEqui").addEventListener("click", () => Viewer360.setSubTool("view"));
    document.getElementById("btnModeReconstruct360").addEventListener("click", () => Viewer360.setSubTool("reconstruct"));
    document.getElementById("btnModeOpening360").addEventListener("click", () => Viewer360.setSubTool("opening"));
    document.getElementById("btnModeFurnish360").addEventListener("click", () => Viewer360.setSubTool("furnish"));
    document.getElementById("btnModeOverlay2D").addEventListener("click", e => { Viewer360.setMode("overlay2d"); ["btnModeEqui","btnModeReconstruct360","btnModeOpening360","btnModeFurnish360"].forEach(id=>document.getElementById(id).classList.remove("active")); e.target.classList.add("active"); });
    document.getElementById("btn360CeilingMode").addEventListener("click", Viewer360.toggleCeilingPick);
    document.getElementById("btn360UndoPt").addEventListener("click", Viewer360.undoPt);
    document.getElementById("btn360BuildRoom").addEventListener("click", Viewer360.buildRoomFrom360);
    document.getElementById('layout360').onclick=async()=>{if(await UI.askConfirm('Schema indicativo','Aggiungere lo schema della versione precedente con arredi, luci e possibili aperture in posizioni convenzionali? Controlla ogni elemento prima di usarlo.','Applica schema'))Viewer360.templateLayout()};
    document.getElementById("btn360AutoFurnish").addEventListener("click", () => Viewer360.autoFurnishActiveRoom());
    document.getElementById("btn360ResetPts").addEventListener("click", Viewer360.resetPts);
    document.getElementById("btn360CalibScale").addEventListener("click", Viewer360.calibrateFromKnownSide);
    document.getElementById("btn360ExtractWall").addEventListener("click", Viewer360.extractFacingWallToWallPhoto);
    document.getElementById("inputPitchOff360").addEventListener("input", e => Viewer360.setPitchOffset(e.target.value));
    document.getElementById("lblPitchOff360").addEventListener("click", () => { document.getElementById("inputPitchOff360").value = "0"; Viewer360.setPitchOffset(0); });
    document.getElementById("inputMedia360").addEventListener("change", e => CV360.loadMediaFile(e.target.files[0]));
    // Background Cadastral Floorplan Controls
    document.getElementById("btnBgPlanModal").addEventListener("click", () => { Plan2D.syncBgUi(); openModal("modalBgPlan"); });
    document.getElementById("inputBgPlanFile").addEventListener("change", e => { Plan2D.loadBgPlanFile(e.target.files[0]); e.target.value = ""; });
    document.getElementById("btnBgScale200").addEventListener("click", () => Plan2D.applyCadastralA4Scale(200));
    document.getElementById("btnBgScale100").addEventListener("click", () => Plan2D.applyCadastralA4Scale(100));
    document.getElementById("btnBgScale50")?.addEventListener("click", () => Plan2D.applyCadastralA4Scale(50));
    document.getElementById("btnBgCropRoi").addEventListener("click", Plan2D.startBgCropRoi);
    document.getElementById("btnBgRectify4Pt")?.addEventListener("click", Plan2D.startBgRectify);
    document.getElementById("btnBgRectifyApply")?.addEventListener("click", Plan2D.applyBgPerspectiveRectify);
    document.getElementById("btnBgAutoVectorize").addEventListener("click", runBgWallsStep1);
    document.getElementById("btnBgDetectOpeningsModal").addEventListener("click", runBgOpeningsStep2);
    document.getElementById("btnBgCalibrate2Pt").addEventListener("click", Plan2D.startBgCalibrate);
    document.getElementById("btnBgMoveMode").addEventListener("click", Plan2D.startBgMove);
    document.getElementById("btnBgClear").addEventListener("click", () => Plan2D.clearBgPlan());
    document.getElementById("btnBgCalibCancel").addEventListener("click", Plan2D.stopBgTool);
    document.getElementById("inputBgOpacity").addEventListener("input", e => Plan2D.setBgParam("opacity", Number(e.target.value) / 100));
    document.getElementById("inputBgRot").addEventListener("input", e => Plan2D.setBgParam("rotDeg", Number(e.target.value)));
    document.getElementById("btnBgRot90").addEventListener("click", () => Plan2D.setBgParam("rotDeg", (((Plan2D.bgPlan.rotDeg || 0) + 90 + 180) % 360) - 180));
    document.getElementById("btnBgRot0").addEventListener("click", () => Plan2D.setBgParam("rotDeg", 0));
    document.getElementById("inputBgScale").addEventListener("change", e => { const v = parseFloat(e.target.value); if (v > 0.0001) Plan2D.setBgParam("mPerPx", v); });
    document.getElementById("inputBgHeight").addEventListener("change", e => {
      const v = parseFloat(String(e.target.value).replace(",", "."));
      if (v >= 1.90 && v <= 5.50) {
        const hv = +v.toFixed(2);
        Plan2D.bgPlan.heightM = hv;
        if (Plan2D.bgPlan.ocrMeta) Plan2D.bgPlan.ocrMeta.height = false;
        ProjectStore.state.roomHeight = hv;
        ProjectStore.emit("pdf_height");
        Plan2D.syncBgUi();
      }
    });
    document.getElementById("chkBgVisible").addEventListener("change", e => Plan2D.setBgParam("visible", e.target.checked));
    // Off-Square Triangulation Controls
    document.getElementById("btnTriangulateBar").addEventListener("click", () => Triangulate.open());
    document.getElementById("btnOpenTriangulateWall").addEventListener("click", () => { closeToolsPopover(); Triangulate.open(); });
    document.getElementById("btnWallBases3D").addEventListener("click", e => e.target.classList.toggle("active", WebGL3D.toggleWallBases()));
    document.getElementById("btnPhotoMesh3D").addEventListener("click", e => e.target.classList.toggle("active", WebGL3D.togglePhotoMesh()));
    let pendingNorthAction = null;
    function openNorthAlert(action) {
      pendingNorthAction = action;
      const deg = Math.round(ProjectStore.state.northDeg || 0);
      document.getElementById("naCurrentInfo").textContent = `Nord attuale: ${deg}° (${deg === 0 ? "Alto pagina" : "Personalizzato"})`;
      openModal("modalNorthAlert");
    }
    UI.openNorthAlert = openNorthAlert;
    const toggleIfcSpatial3D = () => {
      if (WebGL3D.thermalMode3D) { WebGL3D.setThermalMode(false); updateDynamicBadges(); Utils.toast("Vista 3D standard ripristinata"); return; }
      if (!ProjectStore.state.northConfirmed) { openNorthAlert("thermal3d"); return; }
      WebGL3D.setThermalMode(true); updateDynamicBadges();
      Utils.toast("🧊 Anteprima IFC Spaziale (IfcSpace + involucro + esposizioni) attiva!", 2600);
    };
    document.getElementById("btnThermal3D").addEventListener("click", toggleIfcSpatial3D);
    document.getElementById("btnIfcSpatial3D").addEventListener("click", toggleIfcSpatial3D);
    document.getElementById("btnBg3D").addEventListener("click", () => {
      const m = WebGL3D.toggleBg3D();
      Utils.toast(m === "light" ? "⬜ Sfondo 3D Bianco attivo" : "⬛ Sfondo 3D Nero attivo");
    });
    document.getElementById("mmParapetStyle").addEventListener("click", () => {
      const sel = ProjectStore.selected, obj = ProjectStore.getSelectedObj();
      if (!sel || !obj) return;
      const pos = activeTab === "plan2d" ? Plan2D.getSelectedScreenPos() : WebGL3D.getSelectedScreenPos();
      const px = pos ? pos.x : 180, py = pos ? pos.y : 180;
      if ((sel.type === "wall" || sel.type === "wall_endpoint") && obj.wallType === "parapet") {
        closeObjectStyleMenu();
        openParapetMenu(sel.id, px, py);
      } else {
        closeParapetMenu();
        openObjectStyleMenu(sel, obj, px, py);
      }
    });
    document.getElementById("btnRecentFiles").addEventListener("click", async (e) => {
      e.stopPropagation();
      const pop = document.getElementById("recentPopover");
      if (pop.classList.contains("open")) { closeRecentPopover(); return; }
      await ProjectStore.refreshProjectList();
      renderRecentFiles();
      pop.classList.add("open");
    });
    document.getElementById("btnFeedbackModal").addEventListener("click", () => {
      closeRecentPopover();
      if (typeof FeedbackHub !== "undefined") FeedbackHub.open();
    });
    document.addEventListener("pointerdown", (e) => {
      const pop = document.getElementById("recentPopover");
      if (pop && pop.classList.contains("open") && !pop.contains(e.target) && e.target.id !== "btnRecentFiles") closeRecentPopover();
      const pfm = document.getElementById("parapetFigureMenu");
      if (pfm && pfm.classList.contains("open") && !pfm.contains(e.target) && e.target.id !== "mmParapetStyle") closeParapetMenu();
      const osm = document.getElementById("objStyleMenu");
      if (osm && osm.classList.contains("open") && !osm.contains(e.target) && e.target.id !== "mmParapetStyle") closeObjectStyleMenu();
      const mp = document.getElementById("morePopover");
      if (mp && mp.classList.contains("open") && !mp.contains(e.target) && !e.target.closest("#btnMoreMenu")) closeMorePopover();
      const tp = document.getElementById("toolsPopover");
      if (tp && tp.classList.contains("open") && !tp.contains(e.target) && !e.target.closest("#btnToolsMenu")) closeToolsPopover();
    });
    document.getElementById("btnGoSetNorth2D").addEventListener("click", () => {
      closeModals(); switchTab("view3d");
      ProjectStore.setSelected({ type: "north", id: "north" }, true);
      Utils.toast("Imposta l’azimut del Nord e conferma.",3200);
    });
    document.getElementById("btnConfirmCurrentNorth").addEventListener("click", () => {
      ProjectStore.snapshot(); ProjectStore.state.northConfirmed = true; ProjectStore.emit("north_confirm");
      const act = pendingNorthAction; pendingNorthAction = null; closeModals();
      if (act === "thermal3d") { WebGL3D.setThermalMode(true); updateDynamicBadges(); Utils.toast("🧊 Volumi IFC / Termico attivati!"); }
      else if (act === "ifc_thermal") Exporters.downloadIFC4Thermal(true);
      else if (act === "gbxml") Exporters.downloadGbXML();
    });

    // SITE CLIMATE / 7.894 COMUNI / GPS / ZERO-LIBRARY ON-DEMAND MAP (OSM + Satellite + Catasto AdE WMS)
    const scMapState = { active: false, layer: "osm", catasto: false, lat: 45.464, lon: 9.190, zoom: 16, tileErrs: 0 };
    const _mercX = (lon) => (lon + 180) / 360;
    const _mercY = (lat) => {
      const r = Utils.clamp(lat, -85, 85) * Math.PI / 180;
      return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
    };
    const _unmercLon = (mx) => mx * 360 - 180;
    const _unmercLat = (my) => Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI;
    const _tileBbox3857 = (tx, ty, z) => {
      const R = 20037508.342789244, n = Math.pow(2, z);
      const minX = (tx / n) * 2 * R - R, maxX = ((tx + 1) / n) * 2 * R - R;
      const maxY = R - (ty / n) * 2 * R, minY = R - ((ty + 1) / n) * 2 * R;
      return `${minX.toFixed(2)},${minY.toFixed(2)},${maxX.toFixed(2)},${maxY.toFixed(2)}`;
    };
    const updateOfflineRadar = (lat, lon, comune, prov) => {
      const rx = Utils.clamp(10 + ((lon - 6.5) / 12.2) * 80, 8, 92);
      const ry = Utils.clamp(98 - ((lat - 35.4) / 11.9) * 88, 8, 102);
      const d = document.getElementById("scRadarDot"), p = document.getElementById("scRadarPulse");
      if (d) { d.setAttribute("cx", rx.toFixed(1)); d.setAttribute("cy", ry.toFixed(1)); }
      if (p) { p.setAttribute("cx", rx.toFixed(1)); p.setAttribute("cy", ry.toFixed(1)); }
      const sum = document.getElementById("scOfflineSummary");
      if (sum) sum.textContent = `📍 ${comune || "Località"} (${prov || ""}) · ${Number(lat).toFixed(4)}° N, ${Number(lon).toFixed(4)}° E`;
    };
    let mapTimer;
    const renderSiteMap = () => {
      clearTimeout(mapTimer);
      if(isPaMode())return;
      const vp = document.getElementById("scMapViewport");
      const baseEl = document.getElementById("scMapBase"), catEl = document.getElementById("scMapCatasto");
      const hudC = document.getElementById("scMapCoordsHud"), hudS = document.getElementById("scMapStatusHud");
      if (hudC) hudC.textContent = `${scMapState.lat.toFixed(5)}, ${scMapState.lon.toFixed(5)} · z${scMapState.zoom}`;
      if (!scMapState.active || !vp || !baseEl || !catEl) return;
      const vw = vp.clientWidth || 480, vh = vp.clientHeight || 228;
      const n = Math.pow(2, scMapState.zoom);
      const cxPx = _mercX(scMapState.lon) * n * 256;
      const cyPx = _mercY(scMapState.lat) * n * 256;
      const leftPx = cxPx - vw / 2, topPx = cyPx - vh / 2;
      const tx0 = Math.floor(leftPx / 256), tx1 = Math.floor((leftPx + vw) / 256);
      const ty0 = Math.floor(topPx / 256), ty1 = Math.floor((topPx + vh) / 256);
      baseEl.textContent = "";
      catEl.textContent = "";
      catEl.style.display = scMapState.catasto ? "block" : "none";
      scMapState.tileErrs = 0;
      const mkImg = (src, dx, dy) => {
        const img = document.createElement("img");
        img.alt = ""; img.draggable = false; img.referrerPolicy = "no-referrer";
        img.style.left = `${Math.round(dx)}px`; img.style.top = `${Math.round(dy)}px`;
        img.onerror = () => {
          scMapState.tileErrs++;
          if (scMapState.tileErrs >= 3 && hudS) {
            hudS.textContent = "⚠️ Offline / rete bloccata: usa 7.894 Comuni & GPS offline";
            hudS.style.borderColor = "#f59e0b"; hudS.style.color = "#fde68a";
          }
        };
        img.src = src;
        return img;
      };
      for (let ty = ty0; ty <= ty1; ty++) {
        if (ty < 0 || ty >= n) continue;
        for (let tx = tx0; tx <= tx1; tx++) {
          const wtx = ((tx % n) + n) % n;
          const dx = tx * 256 - leftPx, dy = ty * 256 - topPx;
          const baseUrl = scMapState.layer === "sat"
            ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${scMapState.zoom}/${ty}/${wtx}`
            : `https://tile.openstreetmap.org/${scMapState.zoom}/${wtx}/${ty}.png`;
          baseEl.appendChild(mkImg(baseUrl, dx, dy));
          if (scMapState.catasto && scMapState.zoom >= 14) {
            const bbox = _tileBbox3857(wtx, ty, scMapState.zoom);
            const wmsUrl = `https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=CP.CadastralParcel,fabbricati,CP.CadastralZoning&STYLES=&CRS=EPSG:3857&BBOX=${bbox}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE`;
            catEl.appendChild(mkImg(wmsUrl, dx, dy));
          }
        }
      }
      if (hudS) {
        hudS.style.borderColor = "#22c55e"; hudS.style.color = "#bbf7d0";
        hudS.textContent = scMapState.catasto
          ? (scMapState.zoom < 15 ? "🔍 Avvicina (z≥15) per vedere particelle Catasto AdE" : "🏛️ Catasto AdE attivo · sposta pin sull'edificio")
          : "Trascina o tocca per mettere il pin sull'edificio";
      }
    };
    setSiteMapActive = (on) => {
      scMapState.active = !!on;
      const offPane = document.getElementById("scMapOfflinePane"), actPane = document.getElementById("scMapActivePane");
      if (offPane) offPane.style.display = scMapState.active ? "none" : "flex";
      if (actPane) actPane.style.display = scMapState.active ? "block" : "none";
      if (!scMapState.active) {
        const b = document.getElementById("scMapBase"), c = document.getElementById("scMapCatasto");
        if (b) b.textContent = "";
        if (c) c.textContent = "";
      } else {
        setTimeout(renderSiteMap, 20);
      }
    };
    const syncMapCoordsToInputs = () => {
      const latEl = document.getElementById("scLat"), lonEl = document.getElementById("scLon");
      if (latEl) latEl.value = scMapState.lat.toFixed(5);
      if (lonEl) lonEl.value = scMapState.lon.toFixed(5);
      updateOfflineRadar(scMapState.lat, scMapState.lon, document.getElementById("scComune")?.value, document.getElementById("scProv")?.value);
    };

    let _scSelectRows = [];
    const fillSiteFields = (s, zoomOpt = null) => {
      document.getElementById("scComune").value = s.comune || "";
      document.getElementById("scProv").value = s.prov || "";
      const capEl = document.getElementById("scCap"), belEl = document.getElementById("scBelfiore");
      if (capEl) capEl.value = s.cap || "";
      if (belEl) belEl.value = s.belfiore || "";
      document.getElementById("scZona").value = s.zona || "";
      document.getElementById("scGG").value = s.gg ?? "";
      document.getElementById("scTest").value = s.tEst ?? "";
      document.getElementById("scSource").value=s.climateNote||"";
      for(const id of ["scTest","scGG","scAlt"])document.getElementById(id).placeholder="Dato assente";
      document.getElementById("scAlt").value = s.alt ?? "";
      const lat = s.lat ?? 42, lon = s.lon ?? 12;
      document.getElementById("scLat").value = s.lat ?? "";
      document.getElementById("scLon").value = s.lon ?? "";
      if(s.comune&&s.tEst==null)document.getElementById("scTest").placeholder="Verifica e inserisci °C";
      document.getElementById("scHeatingInfo").textContent = s.zona ? "Periodo riscaldamento · " + SiteClimate.getHeatingText(s.zona) : "Seleziona un comune e verifica i dati prima del salvataggio.";
      scMapState.lat = lat; scMapState.lon = lon;
      if (zoomOpt) scMapState.zoom = zoomOpt;
      updateOfflineRadar(lat, lon, s.comune, s.prov);
      if (!s.comune) document.getElementById("scOfflineSummary").textContent="Località da impostare";
      if (scMapState.active) renderSiteMap();
    };
    const applyComuneRow = (c, zoomOpt = 15) => {
      if (!c) return false;
      fillSiteFields({ comune: c[0], prov: c[1], cap: c[13].length===1?c[2]:"", belfiore: c[3], lat: c[4], lon: c[5], alt: c[6], zona: c[7], gg: c[8], tEst: c[9] }, zoomOpt);
      return true;
    };
    const populateComuniSelect = (filter = "", autoApply = false) => {
      const sel = document.getElementById("scSelectCap"); if (!sel) return;
      const lbl = document.getElementById("lblScSelectCap");
      const q = filter.trim();
      sel.textContent = "";
      if (!q) {
        _scSelectRows = SiteClimate.capitalRows;
        if (lbl) lbl.textContent = `Comuni italiani (${SiteClimate.COMUNI_COUNT} offline — scorciatoie provinciali; scrivi sopra per tutti)`;
      } else {
        const exact = SiteClimate.matchedComuni(q);
        _scSelectRows = exact.length ? exact : SiteClimate.searchComuni(q, 80);
        if (lbl) lbl.textContent = `Risultati tra ${SiteClimate.COMUNI_COUNT} Comuni offline: ${_scSelectRows.length}${_scSelectRows.length >= 80 ? "+" : ""}`;
      }
      _scSelectRows.forEach((c, idx) => {
        const o = document.createElement("option"); o.value = String(idx);
        o.textContent = `${c[0]} (${c[1]}) — Zona ${c[7]} • ${c[8]??"N/D"} GG • CAP ${c[2] || "—"}`;
        sel.appendChild(o);
      });
      sel.selectedIndex = -1;
      if (autoApply && q && _scSelectRows.length === 1) {
        sel.value = "0";
        applyComuneRow(_scSelectRows[0], 15);
      }
    };
    const openSiteClimateModal = () => {
      setSiteMapActive(false);
      const srch = document.getElementById("scSearchCap"); if (srch) srch.value = "";
      const s = ProjectStore.state.site || {};
      populateComuniSelect("", false);
      const idx = _scSelectRows.findIndex(c => c[0].toLowerCase() === String(s.comune || "").toLowerCase());
      if (idx >= 0) {
        document.getElementById("scSelectCap").value = String(idx);
      } else if (s.comune) {
        populateComuniSelect(s.comune, false);
        document.getElementById("scSelectCap").selectedIndex = _scSelectRows.findIndex(c=>c[1]===s.prov && c[0]===s.comune);
      }
      fillSiteFields(s, 16);
      openModal("modalSiteClimate");
    };
    UI.openSiteClimateModal = openSiteClimateModal;
    document.getElementById("btnSiteClimate").addEventListener("click", openSiteClimateModal);
    document.getElementById("scSearchCap").addEventListener("input", e => populateComuniSelect(e.target.value, true));
    document.getElementById("scSearchCap").addEventListener("change", e => populateComuniSelect(e.target.value, true));
    document.getElementById("scSelectCap").addEventListener("change", e => {
      const idx = parseInt(e.target.value, 10);
      if (idx >= 0 && _scSelectRows[idx]) applyComuneRow(_scSelectRows[idx], 15);
    });
    document.getElementById("scZona").addEventListener("change", e => {
      document.getElementById("scHeatingInfo").textContent = "🔥 Periodo riscaldamento (D.P.R. 74/2013): " + SiteClimate.getHeatingText(e.target.value);
    });
    document.getElementById("scLat").addEventListener("change", e => {
      const v = parseFloat(e.target.value); if (Number.isFinite(v)) { scMapState.lat = Utils.clamp(v, -85, 85); syncMapCoordsToInputs(); if (scMapState.active) renderSiteMap(); }
    });
    document.getElementById("scLon").addEventListener("change", e => {
      const v = parseFloat(e.target.value); if (Number.isFinite(v)) { scMapState.lon = Utils.clamp(v, -180, 180); syncMapCoordsToInputs(); if (scMapState.active) renderSiteMap(); }
    });

    // Zero-Library Map Controls & Pointer Interactions (Drag Pan + Tap to place Pin + Wheel Zoom)
    document.getElementById("btnScMapEnable")?.addEventListener("click", async () => {
      if (isPaMode()) {
        Utils.toast("🏛️ Modalità PA attiva: mappe online (OSM/Esri/Catasto AdE) disabilitate per evitare l'invio di coordinate e IP a server terzi. I 7.894 Comuni restano 100% offline.", 4600);
        return;
      }
      const okMap = await askConfirm(
        "🗺️ Attiva Mappe Esterne (Informativa Preventiva)",
        "Attivando la mappa il browser scaricherà tessere immagine da OpenStreetMap / Esri / Catasto AdE WMS, trasmettendo loro il tuo IP e il riquadro geografico visualizzato (il rilievo NON viene inviato). Continuare?",
        "Attiva Mappa"
      );
      if (!okMap || isPaMode()) return;
      if (location.protocol === "file:") Utils.toast("ℹ️ Su file locale la rete potrebbe essere limitata: 7.894 Comuni restano offline.", 3200);
      setSiteMapActive(true);
    });
    document.getElementById("btnScMapDisable")?.addEventListener("click", () => setSiteMapActive(false));
    document.getElementById("btnScLayerOsm")?.addEventListener("click", () => {
      scMapState.layer = "osm";
      document.getElementById("btnScLayerOsm").classList.add("active");
      document.getElementById("btnScLayerSat").classList.remove("active");
      renderSiteMap();
    });
    document.getElementById("btnScLayerSat")?.addEventListener("click", () => {
      scMapState.layer = "sat";
      document.getElementById("btnScLayerSat").classList.add("active");
      document.getElementById("btnScLayerOsm").classList.remove("active");
      renderSiteMap();
    });
    document.getElementById("chkScCatasto")?.addEventListener("change", e => {
      scMapState.catasto = !!e.target.checked;
      if (scMapState.catasto && scMapState.zoom < 17) scMapState.zoom = 17;
      renderSiteMap();
    });
    document.getElementById("btnScZoomIn")?.addEventListener("click", () => { scMapState.zoom = Utils.clamp(scMapState.zoom + 1, 5, 19); renderSiteMap(); });
    document.getElementById("btnScZoomOut")?.addEventListener("click", () => { scMapState.zoom = Utils.clamp(scMapState.zoom - 1, 5, 19); renderSiteMap(); });
    document.getElementById("btnScSnapPinComune")?.addEventListener("click", () => {
      const res = SiteClimate.nearestComune(scMapState.lat, scMapState.lon), c = res.comune;
      fillSiteFields({ comune: c[0], prov: c[1], cap: c[13].length===1?c[2]:"", belfiore: c[3], lat: scMapState.lat, lon: scMapState.lon, alt: c[6], zona: c[7], gg: c[8], tEst: c[9] });
      Utils.toast(`📍 Comune dal pin: ${c[0]} (${c[1]}) • Zona ${c[7]} • ${c[8]??"N/D"} GG`, 2800);
    });
    (() => {
      const vp = document.getElementById("scMapViewport");
      if (!vp) return;
      const shift=(x,y)=>{for(const id of ['scMapBase','scMapCatasto']){
        const el=document.getElementById(id);if(el)el.style.transform=(x||y)?'translate3d('+x+'px,'+y+'px,0)':'';
      }};
      let drag = null;
      vp.addEventListener("pointerdown", e => {
        if (e.target.closest("button")) return;
        vp.setPointerCapture?.(e.pointerId);
        drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, mx0: _mercX(scMapState.lon), my0: _mercY(scMapState.lat), moved: false };
      });
      vp.addEventListener("pointermove", e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        if(drag.moved)shift(dx,dy);
      });
      const endDrag=e=>{
        if(!drag||e.pointerId!==drag.id)return;
        shift(0,0);
        if(drag.moved){
          const world=2**scMapState.zoom*256;
          scMapState.lon=Utils.clamp(_unmercLon(drag.mx0-(e.clientX-drag.sx)/world),-180,180);
          scMapState.lat=Utils.clamp(_unmercLat(drag.my0-(e.clientY-drag.sy)/world),-85,85);
          syncMapCoordsToInputs();renderSiteMap();
        }
        if (!drag.moved) {
          const r = vp.getBoundingClientRect();
          const offX = (e.clientX - r.left) - r.width / 2, offY = (e.clientY - r.top) - r.height / 2;
          const worldPx = Math.pow(2, scMapState.zoom) * 256;
          scMapState.lon = Utils.clamp(_unmercLon(_mercX(scMapState.lon) + offX / worldPx), -180, 180);
          scMapState.lat = Utils.clamp(_unmercLat(_mercY(scMapState.lat) + offY / worldPx), -85, 85);
          syncMapCoordsToInputs();
          renderSiteMap();
        }
        drag = null;
      };
      vp.addEventListener("pointerup", endDrag);
      for(const type of ["pointercancel","lostpointercapture"]) vp.addEventListener(type,()=>{drag=null;shift(0,0)});
      vp.addEventListener("dblclick", e => {
        if (e.target.closest("button")) return;
        scMapState.zoom = Utils.clamp(scMapState.zoom + 1, 5, 19);
        renderSiteMap();
      });
      vp.addEventListener("wheel", e => {
        e.preventDefault();
        scMapState.zoom = Utils.clamp(scMapState.zoom + (e.deltaY < 0 ? 1 : -1), 5, 19);
        clearTimeout(mapTimer);mapTimer=setTimeout(renderSiteMap,250);
      }, { passive: false });
    })();

    document.getElementById("btnDetectGPS").addEventListener("click", () => {
      if (!window.isSecureContext || !navigator.geolocation) {
        Utils.toast("ℹ️ GPS disponibile solo da link HTTPS (bloccato su file locale): cerca il Comune qui sotto!", 3600);
        return;
      }
      Utils.toast("🛰️ Lettura GNSS/GPS in corso (localizzazione del dispositivo)...", 2400);
      navigator.geolocation.getCurrentPosition(pos => {
        const lat = pos.coords.latitude, lon = pos.coords.longitude;
        const alt = Number.isFinite(pos.coords.altitude) ? Math.round(pos.coords.altitude) : null;
        const res = SiteClimate.nearestComune(lat, lon), c = res.comune;
        fillSiteFields({ comune: c[0], prov: c[1], cap: c[13].length===1?c[2]:"", belfiore: c[3], lat, lon, alt: alt !== null ? alt : c[6], zona: c[7], gg: c[8], tEst: c[9] }, 18);
        populateComuniSelect(c[0], false);
        document.getElementById("scSelectCap").selectedIndex = _scSelectRows.findIndex(r=>r[3]===c[3]);
        Utils.toast(`📍 GPS OK → ${c[0]} (${c[1]}) • CAP ${c[2]} • Zona ${c[7]} (${c[8]??"N/D"} GG)`, 3600);
      }, () => {
        Utils.toast("⚠️ Permesso GPS negato o non disponibile: cerca uno dei 7.894 Comuni offline.", 3200);
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
    });
    document.getElementById("btnSaveSiteClimate").addEventListener("click", () => {
      const st = ProjectStore.state;
      const field = id => document.getElementById(id).value.trim();
      const needed = ["scComune","scProv","scZona","scGG","scTest","scLat","scLon","scAlt"];
      if (+field("scTest") < -30 || +field("scTest") > 15 || +field("scAlt")<0 || +field("scAlt")>4500 || needed.some(id => !field(id)) || !/^[A-Za-z]{2}$/.test(field("scProv")) ||
          !Number.isInteger(+field("scGG")) || +field("scGG")<=0 || +field("scGG")>6500 ||
          Math.abs(+field("scLat"))>90 || Math.abs(+field("scLon"))>180 ||
          SiteClimate.zoneFromGG(+field("scGG"))!==field("scZona")) {
        Utils.toast("Verifica comune, provincia, coordinate, zona e gradi giorno.",4000); return;
      }
      const matches = SiteClimate.matchedComuni(field("scComune"));
      if (matches.length && !matches.some(c=>c[1]===field("scProv").toUpperCase() && (!field("scBelfiore")||field("scBelfiore").toUpperCase()===c[3]))) {
        Utils.toast("Provincia o codice catastale non coerenti. Seleziona il comune dall’elenco.",4000); return;
      }
      const source=Security.safeStr(field("scSource"),160,"");
      const ref=matches.find(c=>c[3]===field("scBelfiore"));
      if(ref && (ref[8]==null || ref[9]==null || +field("scGG")!==ref[8] || +field("scTest")!==ref[9])&&!source){
        document.getElementById("scSource").closest("details").open=true;
        document.getElementById("scSource").focus();
        Utils.toast("Indica fonte e data dei valori climatici integrati.",4000);return;
      }
      ProjectStore.snapshot();
      const alt = Security.safeNum(document.getElementById("scAlt").value, 0, 4500, 122);
      const prov = Security.safeStr(document.getElementById("scProv").value, 6, "MI").toUpperCase();
      const cap = Security.safeStr(field("scCap"), 12, "");
      const belfiore = Security.safeStr(document.getElementById("scBelfiore")?.value || "", 8, "").toUpperCase();
      st.site = {
        indirizzo:st.practice?.address||st.site?.indirizzo||"",
        comune: Security.safeStr(document.getElementById("scComune").value, 64, "Milano"),
        prov, cap, belfiore, climateNote:source,
        zona: document.getElementById("scZona").value || "E",
        gg: Security.safeNum(document.getElementById("scGG").value, 0, 6500, 2404),
        tEst: Security.safeNum(document.getElementById("scTest").value, -30, 15, -5),
        alt, lat: Security.safeNum(document.getElementById("scLat").value, -90, 90, 45.464),
        lon: Security.safeNum(document.getElementById("scLon").value, -180, 180, 9.190)
      };
      if (alt >= 1000 && Schedules.getRaiRatio() === 8) {
        Utils.toast("Località salvata. Verifica la soglia RAI applicabile prima di modificarla.", 4200);

      } else {
        Utils.toast(`📍 Località salvata: ${st.site.comune} (${st.site.prov}) — Zona ${st.site.zona} • ${st.site.gg} GG`);
      }
      setSiteMapActive(false);
      ProjectStore.emit("site_update");
      closeModals();
    });
    document.getElementById("btnToggle3DLabels").addEventListener("click", e => {
      const on = WebGL3D.toggleOpeningLabels();
      e.target.classList.toggle("active", on);
      Utils.toast(on ? "Etichetta Finestre attiva" : "Etichetta Finestre nascosta");
    });
    document.getElementById("btn3DRoomLabels").addEventListener("click", e => {
      const on = WebGL3D.toggleRoomLabels();e.currentTarget.setAttribute("aria-pressed",String(on));
      e.target.classList.toggle("active", on);
      Utils.toast(on ? "Etichetta Vani attiva" : "Etichetta Vani nascosta");
    });
    document.getElementById("btn3DWallLabels").addEventListener("click", () => {
      const on = WebGL3D.toggleWallLabels();
      Utils.toast(on ? "Quote di tutte le pareti" : "Tocca un vano per misurarlo");
    });
    document.getElementById("btnFloor2D3D").addEventListener("click", () => {
      const on = WebGL3D.toggleFloor2DSheet();
      Utils.toast(on ? "📄 Foglio 2D a terra ATTIVO nel 3D (non selezionabile)" : "📄 Foglio 2D a terra nascosto");
    });
    document.getElementById("btnReviewOpenings3D").addEventListener("click", () => {
      if (OpeningReview.active) OpeningReview.acceptAll();
      else OpeningReview.start();
    });
    document.getElementById("selRoom360").addEventListener("change", async e => {
      Viewer360.resetPts();
      const rm = (ProjectStore.state.rooms || []).find(r => r.id === e.target.value);
      const tok = CV360.resetForContext();
      if (rm) {
        const pidSnap = ProjectStore.getActiveProjId(), fidSnap = ProjectStore.state.activeFloorId || "fl_0";
        const m = Utils.polygonMetrics(rm.poly);
        ProjectStore.state.station360 = { x: m.cx, y: m.cy, z: 1.50 };
        const dataUrl = await MediaStore.loadPhoto(rm.id, { projectId: pidSnap, floorId: fidSnap });
        if (CV360.getLoadToken() !== tok || ProjectStore.getActiveProjId() !== pidSnap) return;
        if (dataUrl) CV360.loadImageFromDataUrl(dataUrl, false, tok);
        else { CV360.generateSynthetic360(); Viewer360.render(); }
        Utils.toast(`📷 Stazione 360°: ${rm.code} (${rm.use})`);
      }
    });
    document.getElementById("btnResetCam3D").addEventListener("click", WebGL3D.resetCamera);
    document.getElementById("btnDeleteSelected").addEventListener("click", ProjectStore.deleteSelected);
    document.getElementById("btnCloseInspector").addEventListener("click", () => { ProjectStore.inspectorOpen = false; });
    document.getElementById("btnConfirmInspector").addEventListener("click", () => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      ProjectStore.emit("confirm_insp");
      ProjectStore.inspectorOpen = false;
      Utils.toast("✅ Modifiche confermate!");
    });
    document.getElementById("btnQoConfirm").addEventListener("click", () => {
      const obj = ProjectStore.getSelectedObj(); if (!obj) { closeModals(); return; }
      ProjectStore.snapshot();
      const elL = document.getElementById("qoL"), elP = document.getElementById("qoP"), elH = document.getElementById("qoH");
      if (elL && obj.kind!=="kitchen" && !isNaN(parseFloat(elL.value))) obj.L = obj.kind==="sink"?Utils.clamp(parseFloat(elL.value),.40,1.20):Utils.clamp(parseFloat(elL.value),.15,6);
      if (obj.kind === "table" && (obj.variant === "round_110" || obj.variant === "coffee_80" || obj.variant === "sq_90")) {
        obj.P = obj.L;
      } else if (elP && !isNaN(parseFloat(elP.value))) {
        obj.P = Utils.clamp(parseFloat(elP.value), 0.15, 6);
      }
      if (elH && !isNaN(parseFloat(elH.value))) obj.H = Utils.clamp(parseFloat(elH.value), 0.02, 5);
      const elCh = document.getElementById("qoChairs"), elTw = document.getElementById("qoTableware");
      if (elCh) { const n = parseInt(elCh.value, 10); obj.chairCount = n; obj.hasChairs = n > 0; }
      if (elTw) { obj.tableware = (elTw.value === "on"); }
      const sides=document.getElementById("bedSides12");if(obj.kind==="bed"&&sides)obj.nightstands=sides.value;
      ProjectStore.emit("obj_inline");
      closeModals();
      Utils.toast("✅ Oggetto aggiornato!");
    });
    document.getElementById("btnFirstTimeTour").addEventListener("click", () => GuidedTour.start());
    document.getElementById("btnGuideModal").addEventListener("click", () => openModal("modalGuide"));
    document.getElementById("btnScannerModal").addEventListener("click", () => openModal("modalScanner"));
    document.getElementById("btnNewSurvey").addEventListener("click", async () => { await ProjectStore.clearAllForNewSurvey(); if (!ProjectStore.state.walls.length && appMode === "basic") openModal("modalBasicStart"); });
    document.getElementById("lblPreviewMode").addEventListener("click", StartScreen.chooseDemo);
    document.getElementById("btnQuickRoom").addEventListener("click", () => {
      const current=ProjectStore.state;
      const attached=current.walls.length>0;
      const width=document.getElementById("qrL");
      width.disabled=attached;
      const sel=ProjectStore.selected,host=sel&&ProjectStore.getWallById(sel.id);
      if(attached)width.value=+(Utils.wallVec(host||current.walls.find(w=>w.wallType==="external")||current.walls[0]).len).toFixed(3);
      document.getElementById("qrLHelp").hidden=!attached;
      document.getElementById("btnConfirmQuickRoom").textContent=attached?"✓ Posiziona vano su parete":"✅ Genera Vano + 4 Muri";
      document.getElementById("qrCode").value=`VANO ${String(ProjectStore.nextRoomNumber?ProjectStore.nextRoomNumber():((current.rooms||[]).length+1)).padStart(2,"0")}`;
      openModal("modalQuickRoom");
    });
    document.getElementById("btnConfirmQuickRoom").addEventListener("click", () => {
      const parseMm=raw=>{const n=Number(String(raw||"").replace(",","."));return Number.isFinite(n)?+n.toFixed(3):NaN;};
      const attached=ProjectStore.state.walls.length>0;
      const L=parseMm(document.getElementById("qrL").value),P=parseMm(document.getElementById("qrP").value),H=parseMm(document.getElementById("qrH").value);
      if((!attached&&(!Number.isFinite(L)||L<.30||L>200))||!Number.isFinite(P)||!Number.isFinite(H)||P<.30||P>200||H<1.50||H>8){
        Utils.toast("⚠️ Misure non valide o impossibili (L/P: 0,30–200 m; H: 1,50–8,00 m)",3400);return;
      }
      const code = document.getElementById("qrCode").value.trim() || "VANO 01";
      const use = document.getElementById("qrUse").value.trim();
      if(!use){document.getElementById("qrUse").focus();return Utils.toast("Indica il nome del vano");}
      const mat = document.getElementById("qrMat").value || "parquet";
      const st = ProjectStore.state;
      closeModals();
      if (st.walls.length > 0) {
        if (Math.abs(H - (st.roomHeight || 2.70)) > 0.005) {
          Utils.toast(`⚠️ Altezza vano (${H.toFixed(3)} m) diversa dall'altezza piano (${(st.roomHeight||2.7).toFixed(3)} m)`, 3200);
        }
        if (activeTab !== "plan2d") switchTab("plan2d");
        Plan2D.startQuickRoomPreview({ L, P, H, code, use, mat });
        return;
      }
      ProjectStore.snapshot(); st.isDemo = false;
      st.roomHeight = H;
      const x0 = 0, y0 = 0, x1 = L, y1 = P, rNum = 1;
      const addWC = (ax, ay, bx, by, wc) => st.walls.push({
        id: Utils.uid("w"), wallCode: wc, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1: ax, y1: ay, x2: bx, y2: by, thickness: 0.30, height: H, wallType: "external",
        thermalBoundary: "exterior", thicknessKnown: false, thicknessSource: "assumed", dimSource: "observed",
        stratigraphy: "Muratura esterna 30 cm (spessore convenzionale)", innerSide: 1
      });
      addWC(x0,y0,x1,y0,`${rNum}.1`); addWC(x1,y0,x1,y1,`${rNum}.2`); addWC(x1,y1,x0,y1,`${rNum}.3`); addWC(x0,y1,x0,y0,`${rNum}.4`);
      st.rooms.push({
        id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
        code, use, isExternal: /balcon|terraz|loggi|patio|estern|portic/i.test(use+" "+code),
        floorMat: mat, floorManual:document.getElementById("qrMat").dataset.manual==="1", height: H, dimSource: "observed",
        poly: [{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}]
      });
      ProjectStore.emit("quick_room"); Plan2D.fitView();
      Utils.toast(`${code} (${L.toFixed(3)}×${P.toFixed(3)}×${H.toFixed(3)} m) generato • spessori muri convenzionali (da verificare)!`, 3200);
    });
    document.getElementById("btnQrFlip").addEventListener("click", Plan2D.flipQuickRoomPreview);
    document.getElementById("btnQrConfirm").addEventListener("click", Plan2D.confirmQuickRoomPreview);
    document.getElementById("btnQrCancel").addEventListener("click", Plan2D.cancelQuickRoomPreview);
    document.getElementById("btnScanStart").addEventListener("click", WalkScanner.start);
    document.getElementById("btnScanDetectStep").addEventListener("click", WalkScanner.detectStep);
    document.getElementById("btnScanReset").addEventListener("click", WalkScanner.reset);
    document.getElementById("btnScanImport").addEventListener("click", WalkScanner.importToProject);
    document.getElementById("btnVoiceBar").addEventListener("click", () => VoiceCmd.toggleBar());
    document.getElementById("btnMicToggle").addEventListener("click", VoiceCmd.toggleMic);
    document.getElementById("btnCmdExec").addEventListener("click", () => VoiceCmd.run());
    document.getElementById("btnCmdUndo").addEventListener("click", ProjectStore.undo);
    document.getElementById("btnCmdClose").addEventListener("click", () => VoiceCmd.toggleBar(false));
    document.getElementById("cmdInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); VoiceCmd.run(); } });

    if (window.ResizeObserver) new ResizeObserver(() => { Plan2D.resize(); Viewer360.resize(); WebGL3D.resize(); positionMiniMenu(); }).observe(document.getElementById("workspace"));
    if(window.ResizeObserver){
      const obs12=new ResizeObserver(()=>{if(activeTab==="plan2d")Plan2D.resize();if(activeTab==="view3d")WebGL3D.resize()});
      for(const id of ["pane-plan2d","pane-view3d"])obs12.observe(document.getElementById(id))
    }
    window.addEventListener("resize", () => { Plan2D.resize(); Viewer360.resize(); WebGL3D.resize(); positionMiniMenu(); });
    window.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        if (e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); ProjectStore.undo(); }
        else if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) { e.preventDefault(); ProjectStore.redo(); }
      }
    });
    // Long-press (320ms) Flyout Menu on Left Dock buttons!
    document.querySelectorAll(".left-dock [data-flyout]").forEach(btn => {
      let lpTimer = null, didLong = false;
      btn.addEventListener("pointerdown", () => {
        didLong = false;
        lpTimer = setTimeout(() => { didLong = true; openDockFlyout(btn.dataset.flyout, btn); }, 320);
      });
      const clearLP = () => { clearTimeout(lpTimer); };
      btn.addEventListener("pointerup", clearLP);
      btn.addEventListener("pointerleave", clearLP);
      btn.addEventListener("pointercancel", clearLP);
      btn.addEventListener("click", e => { if (didLong) { e.preventDefault(); e.stopImmediatePropagation(); didLong = false; } }, true);
    });
    document.getElementById("canvas2D").addEventListener("pointerdown", closeFlyout);
    document.getElementById("canvas3D").addEventListener("pointerdown", closeFlyout);
    ProjectStore.updateUndoButtons();
  }



  function updateDynamicBadges() {
    const d = Schedules.computeData(), st = ProjectStore.state;
    const b2 = document.getElementById("badge2DMetrics");
    if (b2) {
      const fmt9=n=>Number(n).toFixed(2).replace(".",",");
      const area=fmt9(d.totF),volume=fmt9(d.totV),ext=fmt9(d.totExt),height=fmt9(st.roomHeight);
      b2.innerHTML='<span>S=<b>'+area+'</b></span><span>Vol=<b>'+volume+'</b></span><span>S.est=<b>'+ext+'</b></span><span class="height9">H='+height+'</span>';
      const label="Planimetria · superficie "+area+" m² · volume "+volume+" m³ · superficie esterna "+ext+" m² · altezza "+height+" m · Modifica altezza";
      b2.parentElement.setAttribute("aria-label",label);b2.parentElement.title=label;
    }
    const b3 = document.getElementById("badge3DMetrics");
    const floorName=st.floors?.find(f=>f.id===st.activeFloorId)?.code||'PT'
    const head3d=document.querySelector('#badge3D .tb-head')
    if(head3d)head3d.textContent='Piano '+floorName

    const site = st.site || {};
    if (b3) b3.innerHTML = WebGL3D.thermalMode3D
      ? `Sup.Netta: <b>${d.totF.toFixed(2)} m²</b> • Vol. riscaldato <b>${d.rooms.reduce((v,r,i)=>v+(VillaTools.heated(st.rooms[i],st)?r.vol:0),0).toFixed(2)} m³</b><br>S/V: <b>${d.svRatio.toFixed(2)} m⁻¹</b> • ${Security.escHtml(site.comune||"")} Z.${Security.escHtml(site.zona||"ND")} • N:${Math.round(st.northDeg||0)}°`
      : `Int: <b>${d.totF.toFixed(2)} m²</b> • Vol. netto <b>${d.totV.toFixed(2)} m³</b><br>H=${st.roomHeight.toFixed(2)}m • Est: ${d.totExt.toFixed(2)} m²`;
    const scBtn = document.getElementById("btnSiteClimate");
    if (scBtn) scBtn.textContent = `📍 ${site.comune || "Comune"} (Z.${site.zona || "ND"})`;
    const qhBtn = document.getElementById("btnQuickHeight");
    if (qhBtn) qhBtn.textContent = `↕ H ${st.roomHeight.toFixed(2)}m`;
    const flSel = document.getElementById("selFloor2D");
    const flDel = document.getElementById("btnDelFloor2D");
    const allFl = ProjectStore.getAllFloorsData ? ProjectStore.getAllFloorsData() : [];
    if (flSel && allFl.length) {
      const sig = allFl.map(f => `${f.id}:${f.code}:${f.elevation}`).join("|") + "::" + st.activeFloorId;
      if (flSel.dataset.sig !== sig) {
        flSel.dataset.sig = sig;
        flSel.innerHTML = allFl.map(f => `<option value="${Security.escAttr(f.id)}" ${f.id === st.activeFloorId ? "selected" : ""}>${Security.escHtml(f.code)} (${f.elevation >= 0 ? "+" : ""}${(f.elevation||0).toFixed(2).replace(".",",")} m)</option>`).join("")+'<option value="__new20">+ Piano</option>';
      }
      if (flDel) flDel.style.display = allFl.length > 1 ? "inline-flex" : "none";
    }
    const wrap=document.getElementById("floorCtrlWrap");
    if(wrap)wrap.classList.toggle("singleFloor",allFl.length<2);
    const f3=document.getElementById("floor3d"); if(f3&&flSel){f3.innerHTML=flSel.innerHTML;f3.value=st.activeFloorId;f3.hidden=flSel.options.length<2}
    const bAllFl3D = document.getElementById("btnAllFloors3D");
    if(bAllFl3D){bAllFl3D.classList.toggle("active",!!WebGL3D.showAllFloors3D);bAllFl3D.setAttribute("aria-pressed",String(!!WebGL3D.showAllFloors3D));}
    const pm = document.getElementById("lblPreviewMode");
    if (pm) {  pm.classList.toggle("live", !st.isDemo); }
    const s360 = document.getElementById("selRoom360");
    if (s360) {
      const cur = s360.value;
      s360.innerHTML = (st.rooms || []).map(rm => `<option value="${Security.safeId(rm.id)}">${Security.escHtml(rm.code)} (${Security.escHtml(rm.use)})</option>`).join("") || `<option value="">Nessun vano</option>`;
      if (cur && (st.rooms || []).some(r => r.id === cur)) s360.value = cur;
    }
  }

  function _opDisplayTitle(op) {
    const kindLbl = op.doorType==="basculante"?"Basculante":op.kind === "door" ? "Porta" : (op.kind === "window" ? "Finestra" : (op.kind === "french_door" ? "Porta-Finestra" : "Apertura"));
    const ic = op.kind === "door" ? "🚪" : (op.kind === "aperture" ? "🏛️" : "🪟");
    return `${ic} ${op.code} — ${kindLbl}`;
  }

  async function editDimByMeta(meta) {
    if(ProjectStore.furnitureMode)return Utils.toast("Muri e infissi bloccati nella modalità Arredi.");
    if (!meta) return;
    const u = ProjectStore.state.unit;
    const sc = u === "cm" ? 0.01 : 1;
    if (meta.kind === "wall_total") {
      if(ProjectStore.wallsLocked)return Utils.toast("Pareti bloccate. Sbloccale per cambiare la lunghezza.");
      editWallLengthInline(meta.wallId);
      return;
    }
    const op = ProjectStore.state.openings.find(o => o.id === meta.opId);
    if (!op) return;
    const w = ProjectStore.getWallById(op.hostWallId);
    if (!w) return;
    const wLen = Utils.wallVec(w).len;
    ProjectStore.setSelected({ type: "opening", id: op.id }, false);
    const title = _opDisplayTitle(op);

    if(!["op_sx","op_dx","op_width"].includes(meta.kind))return;
    const cs=Utils.getWallClearSpan(w,ProjectStore.state.walls),lo=cs.startTrim,hi=wLen-cs.endTrim;
    const original=op.distanceFromStart,oldWidth=op.width;
    const kinds=["op_sx","op_width","op_dx"],initial=[original-lo,oldWidth,hi-original-oldWidth];
    const axis=Utils.wallVec(w);
    const horizontal=Math.abs(axis.ux)>=Math.abs(axis.uy);
    const names=horizontal?(axis.ux>0?["Sinistra","Destra"]:["Destra","Sinistra"]):(axis.uy>0?["Basso","Alto"]:["Alto","Basso"]);
    const labels=meta.edgeRef?["Bordo A","Larghezza","Bordo B"]:[names[0],"Larghezza",names[1]];
    const $=id=>document.getElementById(id);
    const dlg=$("opEdit5"),f=$("opForm5"),input=$("opVal5"),msg=$("opMsg5");
    if(dlg.open)return;
    const buttons=kinds.map(k=>$(k+"5"));
    let idx=kinds.indexOf(meta.kind);
    const fmt=n=>String(+(n/sc).toFixed(u==="cm"?1:3)).replace(".",",");
    const show=n=>u==="cm"?fmt(n):Math.abs(n*100-Math.round(n*100))<1e-6?n.toFixed(2).replace(".",","):fmt(n);
    function parse(){
      const t=input.value.trim().replace(",",".");
      if(!/^(?:\d+|\d*\.\d+)$/.test(t))return {error:"Inserisci una misura numerica."};
      const value=Number(t)*sc,width=idx===1?value:oldWidth;
      const start=idx===1?original:idx===0?lo+value:hi-width-value;
      if(!Number.isFinite(value)||idx===1&&width<.4-1e-6)return {error:"Larghezza minima 40 cm."};
      if(start<lo+.05-1e-6||start+width>hi-.05+1e-6)return {error:"Lascia almeno 5 cm dagli spigoli."};
      const z=op.zElevation||0;
      if(ProjectStore.state.openings.some(o=>o!==op&&o.hostWallId===w.id&&
        start+width>o.distanceFromStart+.0001&&start<o.distanceFromStart+o.width-.0001&&
        z+op.height>(o.zElevation||0)+.0001&&z<(o.zElevation||0)+o.height-.0001))
        return {error:"Questa quota sovrappone due aperture."};
      if(Utils.hasOpeningTWallClash({...op,width,distanceFromStart:start},w,ProjectStore.state.walls))
        return {error:"La posizione interferisce con una parete trasversale."};
      return {start,width,values:[start-lo,width,hi-start-width]};
    }
    function preview(){
      const p=parse();
      buttons.forEach((b,i)=>{b.querySelector("strong").textContent=show((p.values||initial)[i]);});
      msg.className=p.error?"bad":"";
      msg.textContent=p.error||(idx===1?"Resta fissa la distanza dal lato "+(meta.edgeRef?"A":labels[0].toLowerCase())+".":"Misura dallo spigolo allo stipite più vicino. La larghezza resta invariata.");
      return p;
    }
    function choose(i){
      idx=i;
      buttons.forEach((b,j)=>{b.firstChild.nodeValue=labels[j];b.setAttribute("aria-pressed",String(i===j));});
      $("opLabel5").textContent=(idx===1?"Larghezza":"Distanza · "+labels[idx])+" ("+u+")";
      input.value=show(initial[idx]);
      preview();input.focus();input.select();
    }
    $("opTitle5").textContent=title+" · "+u;
    input.oninput=preview;
    buttons.forEach((b,i)=>b.onclick=()=>choose(i));
    $("opCancel5").onclick=()=>dlg.close();
    f.onsubmit=e=>{
      e.preventDefault();
      if(!ProjectStore.state.openings.includes(op)||op.distanceFromStart!==original||op.width!==oldWidth||
        ProjectStore.getWallById(op.hostWallId)!==w||Utils.wallVec(w).len!==wLen||ProjectStore.state.unit!==u){
        dlg.close();Utils.toast("Parete modificata. Seleziona di nuovo la quota.");return;
      }
      const p=preview();
      if(p.error){input.focus();input.select();return;}
      dlg.close();
      if(Math.abs(p.values[idx]-initial[idx])<.0001)return;
      ProjectStore.snapshot();
      op.distanceFromStart=+p.start.toFixed(3);op.width=+p.width.toFixed(3);
      if(idx===1)ProjectStore.markOpeningDimensions(op,["width"]);
      ProjectStore.emit(["op_dim_sx","op_dim_w","op_dim_dx"][idx]);
      Utils.toast(op.code+" · "+labels[idx]+" "+show(p.values[idx])+" "+u);
    };
    dlg.showModal();choose(idx);
  }

  async function editWallLengthInline(wallId) {
    const w = ProjectStore.getWallById(wallId); if (!w) return;
    const cur = ProjectStore.clearWallLength(w), u = ProjectStore.state.unit;
    const wTitle = `${w.wallType === "parapet" ? "⊞ Parapetto" : "▮ Parete"} ${w.wallCode || ""}`.trim();
    const ans = await askInput(wTitle, `Lunghezza (${u})`, Utils.fmtDim(cur, u));
    if (ans === null) return;
    const num = parseFloat(ans.replace(",", "."));
    if (!isNaN(num) && num > 0) {
      const meters = u === "cm" ? num / 100 : num;
      if(!ProjectStore.setWallLengthTopology(wallId, meters))return;
      ProjectStore.emit("wall_inline");
    }
  }

  async function editOpeningDimsInline(opId) {
    if(ProjectStore.furnitureMode)return Utils.toast("Infissi bloccati nella modalità Arredi.");
    const op = ProjectStore.state.openings.find(o => o.id === opId); if (!op) return;
    ProjectStore.setSelected({ type: "opening", id: op.id }, false);
    const u = ProjectStore.state.unit;
    const ans = await askDualInput(_opDisplayTitle(op), `Larghezza L (${u})`, Utils.fmtDim(op.width, u), `Altezza H (${u})`, Utils.fmtDim(op.height, u));
    if (!Array.isArray(ans)) return;
    const nW = parseFloat(String(ans[0]).replace(",", ".")), nH = parseFloat(String(ans[1]).replace(",", "."));
    if (!isNaN(nW) && nW > 0 && !isNaN(nH) && nH > 0) {
      const sc = u === "cm" ? 0.01 : 1;
      ProjectStore.snapshot();
      op.width = Utils.clamp(nW * sc, 0.4, 4);
      op.height = Utils.clamp(nH * sc, 0.4, 3);
      if(Math.abs(op.width-nW*sc)<.00001&&Math.abs(op.height-nH*sc)<.00001)ProjectStore.markOpeningDimensions(op);
      ProjectStore.emit("op_inline");
    }
  }

  function editObjDimsInline() {
    const obj = ProjectStore.getSelectedObj(); if (!obj) return;
    const title = document.getElementById("qoTitle"), body = document.getElementById("qoBody");
    title.innerHTML = `${obj.kind === "table" ? "🪑" : "📦"} ${Security.escHtml(obj.label)} <button class="btn sm" data-or-click="closeModals">✕</button>`;
    if (obj.kind === "table") {
      const isRound = obj.variant === "round_110" || obj.variant === "coffee_80";
      const isSq = obj.variant === "sq_90";
      const curCh = obj.hasChairs ? Utils.clamp(obj.chairCount !== undefined ? obj.chairCount : 4, 0, 4) : 0;
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:${(isRound || isSq) ? "1fr" : "1fr 1fr"};gap:6px;">
          <div class="field"><label>${isRound ? "Diametro Ø (m)" : (isSq ? "Lato L (m)" : "Lunghezza L (m)")}</label><input type="number" id="qoL" step="0.05" min="0.40" max="3.50" value="${Number(obj.L).toFixed(2)}"></div>
          ${(isRound || isSq) ? "" : `<div class="field"><label>Profondità P (m)</label><input type="number" id="qoP" step="0.05" min="0.40" max="3.50" value="${Number(obj.P).toFixed(2)}"></div>`}
        </div>
        <div class="field">
          <label>1) Numero sedie (0 - 4)</label>
          <select id="qoChairs">
            <option value="0" ${curCh===0?"selected":""}>0 sedie</option>
            <option value="1" ${curCh===1?"selected":""}>1 sedia</option>
            <option value="2" ${curCh===2?"selected":""}>2 sedie</option>
            <option value="3" ${curCh===3?"selected":""}>3 sedie</option>
            <option value="4" ${curCh===4?"selected":""}>4 sedie</option>
          </select>
        </div>
        <div class="field">
          <label>2) Accessori tavola (piatti, posate, bicchieri + bottiglia)</label>
          <select id="qoTableware">
            <option value="off" ${!obj.tableware?"selected":""}>OFF</option>
            <option value="on" ${obj.tableware?"selected":""}>ON</option>
          </select>
        </div>`;
    } else {
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <div class="field"><label>L (m)</label><input type="number" id="qoL" step="0.05" value="${Number(obj.L).toFixed(2)}"></div>
          <div class="field"><label>P (m)</label><input type="number" id="qoP" step="0.05" value="${Number(obj.P).toFixed(2)}"></div>
          <div class="field"><label>H (m)</label><input type="number" id="qoH" step="0.05" value="${Number(obj.H).toFixed(2)}"></div>
        </div>`;
    }
    if(obj.kind==="bed"){
      const field=document.createElement("label");field.className="field";field.textContent="Comodini";
      const choice=document.createElement("select");choice.id="bedSides12";
      for(const [key,name] of [["none","Nessuno"],["sx","Sinistra"],["dx","Destra"],["both","Entrambi"]])choice.add(new Option(name,key));
      choice.value=obj.nightstands||"none";field.append(choice);body.append(field)
    }
    const width11=body.querySelector("#qoL");
    if(width11&&obj.kind==="sink"){width11.min=".40";width11.max="1.20";width11.step=".01"}
    if(width11&&obj.kind==="kitchen"){width11.readOnly=true;width11.parentElement.querySelector("label").textContent="Totale moduli (m)"}
    openModal("modalQuickObj");
  }

  let _raf3D = null;
  ProjectStore.subscribe((st, sel, reason) => {
    if(reason==="load_proj"&&Plan2D.bgPlan?.img)Plan2D.clearBgPlan(true);
    if(["reset","load_proj"].includes(reason)){ WebGL3D.setRoomLabels(true);WebGL3D.setWallLabels(true); }
    Plan2D.render(); Viewer360.render();
    if (!_raf3D) {
      _raf3D = requestAnimationFrame(() => { _raf3D = null; WebGL3D.rebuildScene(); });
    }
    if (activeTab === "schedules") Schedules.render();
    if (reason !== "live_input") renderInspector(st, sel);
    positionMiniMenu(); updateDynamicBadges(); if (typeof WebGL3D !== "undefined" && WebGL3D.syncFloor2DBtn) WebGL3D.syncFloor2DBtn();
  });

  let appMode = "expert";
  let mlPaRevealLocal = false;
  function formatLauncherDate(ts) {
    const d=new Date(ts);
    if(!ts||!Number.isFinite(d.getTime()))return "";
    return String(d.getDate()).padStart(2,"0")+" "+"gen feb mar apr mag giu lug ago sett ott nov dic".split(" ")[d.getMonth()]+". "+String(d.getFullYear()).slice(-2);
  }
  function getRealSavedProjects() {
    const raw = (ProjectStore.getProjectList ? ProjectStore.getProjectList() : []);
    return raw
      .filter(p => p && p.data && !p.data.isDemo && p.id !== "proj_demo" && p.id !== "proj_guided_ephemeral")
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  }
  function refreshModeLauncherStatus() {
    const lbl = document.getElementById("mlStatusText");
    const archBtn = document.getElementById("btnLauncherArchive");
    const rowsBox = document.getElementById("mlRecentRows");
    const revWrap = document.getElementById("mlPaRevealWrap");
    const revBtn = document.getElementById("btnMlPaReveal");
    const list = getRealSavedProjects();
    const n = list.length;
    const stInfo = ProjectStore.getStorageStatus ? ProjectStore.getStorageStatus() : { mode: "indexeddb", error: null, persistent: true };

    document.getElementById("btnLauncherResume").hidden=!n;
    if (archBtn) {
      archBtn.textContent = n === 1 ? "Archivio: 1 rilievo" : `Archivio: ${n} rilievi`;
    }
    if (lbl) {
      lbl.classList.toggle("err", !!stInfo.error);
      if (stInfo.error) {
        lbl.textContent = `⚠️ Errore archivio locale (${stInfo.error}) — modalità sola memoria temporanea`;
      } else if (n === 0) {
        lbl.textContent = stInfo.persistent
          ? "Nessun rilievo salvato sul dispositivo. Scegli Basic, Expert o Importa."
          : "Modalità sola memoria (archivio persistente non disponibile). Salva una copia portabile.";
      } else {
        lbl.textContent = stInfo.persistent
          ? "Sul dispositivo (archivio locale persistente) · Ultimi modificati"
          : "⚠️ Archivio in sola memoria: salva una copia .ZIP prima di chiudere.";
      }
    }
    if (revWrap) revWrap.style.display = (paModeActive && n > 0) ? "block" : "none";
    if (revBtn) revBtn.textContent = mlPaRevealLocal ? "🙈 Nascondi indirizzi (PA)" : "👁️ Mostra indirizzi localmente";

    if (rowsBox) {
      rowsBox.innerHTML = "";
      list.slice(0, 4).forEach((rec, idx) => {
        const d = rec.data || {};
        const prov = (d.site && d.site.prov && /^[A-Za-z]{2,4}$/.test(d.site.prov.trim())) ? d.site.prov.trim().toUpperCase() : "--";
        const rawAddr = (d.site && d.site.indirizzo && d.site.indirizzo.trim()) ? d.site.indirizzo.trim() : (d.name || "Rilievo senza titolo");
        const addrShown = (paModeActive && !mlPaRevealLocal) ? `[Riservato PA · ID ${String(rec.id || "").slice(-5)}]` : rawAddr;
        const dtStr = formatLauncherDate(rec.updatedAt || d.updatedAt);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ml-v3-row";
        btn.dataset.projId = rec.id;
        const sp = document.createElement("span");
        const town=String(d.site?.comune||"").trim();
        sp.textContent=paModeActive&&!mlPaRevealLocal?addrShown:[rawAddr,town&&town!==rawAddr?town:""].filter(Boolean).join(" – ")+(prov==="--"?"":" ("+prov+")");
        const date=document.createElement("small");date.textContent=dtStr;
        btn.append(sp,date);
        btn.addEventListener("click", async () => {
          await ProjectStore.loadProjectById(rec.id);
          setAppMode(appMode, { persist: false, notify: false });
          Plan2D.fitView();
        });
        rowsBox.appendChild(btn);
      });
    }
  }
  function setAppMode(mode, opts = {}) {
    appMode = mode === "basic" ? "basic" : "expert";
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.toggle("mode-basic", appMode === "basic");
      document.body.classList.toggle("mode-expert", appMode === "expert");
    }
    if (ProjectStore.state && ProjectStore.state.layers) {
      if (appMode === "basic") {
        ProjectStore.state.layers.ABACHI_2D = false;
      }
      const bAb = (typeof document !== "undefined") ? document.getElementById("btnAbaco2D") : null;
      if (bAb) bAb.classList.toggle("active", ProjectStore.isLayerOn("ABACHI_2D"));
    }
    const swBtn = document.getElementById("btnModeSwitch");
    if (swBtn) {
      swBtn.textContent = appMode === "basic" ? "⚡ Basic" : "⚙️ Expert";
      swBtn.title = appMode === "basic" ? "Modalità Basic attiva — Tocca per passare a Expert o scegliere modalità" : "Modalità Expert attiva — Tocca per passare a Basic";
    }
    if (opts.persist) {
      try {
        const chk = document.getElementById("chkRememberMode");
        if (chk && chk.checked) localStorage.setItem("openrilievo_app_mode_v1_48", appMode);
        else localStorage.removeItem("openrilievo_app_mode_v1_48");
      } catch (_) {}
    }
    const ml = document.getElementById("modeLauncher");
    if (ml && opts.closeLauncher !== false) ml.classList.remove("open");
    if (typeof Plan2D !== "undefined" && Plan2D.resize) {
      setTimeout(() => { Plan2D.resize(); Plan2D.fitView(); if (UI.syncBottomArrows) UI.syncBottomArrows(); }, 40);
    }
    if (opts.notify) {
      Utils.toast(appMode === "basic" ? "⚡ Modalità Basic attiva (comandi guidati)" : "⚙️ Modalità Expert attiva (tutti gli strumenti CAD/BIM)");
    }
    return appMode;
  }
  let paModeActive = false;
  function isPaMode() { return paModeActive; }
  function setPaMode(on, notify = true) {
    paModeActive = !!on;
    if(paModeActive)FeedbackHub.stopDictation();
    renderRecentFiles();
    try { localStorage.setItem("openrilievo_pa_mode_v1_06", paModeActive ? "1" : "0"); } catch (_) {}
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.toggle("mode-pa", paModeActive);
      const bPa = document.getElementById("btnPaModeToggle");
      if (bPa) {
        bPa.classList.toggle("active", paModeActive);
        bPa.setAttribute("aria-pressed", paModeActive ? "true" : "false");
        bPa.textContent = paModeActive ? "🏛️ Modalità PA: ON" : "🏛️ Modalità PA: OFF";
      }
      const chkPa = document.getElementById("chkLauncherPaMode");
      if (chkPa) chkPa.checked = paModeActive;
      const bMap = document.getElementById("btnScMapEnable");
      if (bMap) bMap.disabled = paModeActive;
      const bMail = document.getElementById("btnFbEmail");
      const bGh = document.getElementById("btnFbGitHub");
      const bDict = document.getElementById("btnFbDictate");
      if (bMail) bMail.disabled = paModeActive;
      if (bGh) bGh.disabled = paModeActive;
      if (bDict) bDict.disabled = paModeActive;
    }
    if (paModeActive) {
      if (typeof VoiceCmd !== "undefined" && VoiceCmd.disableCloudVoice) VoiceCmd.disableCloudVoice();
      if (typeof setSiteMapActive === "function") setSiteMapActive(false);
    }
    if (notify) {
      Utils.toast(paModeActive
        ? "🏛️ Modalità PA attiva: mappe online, voce cloud e invii esterni disattivati (100% locale)."
        : "🌐 Modalità standard: mappe on-demand e voce restano disattive finché non dai consenso esplicito.", 3800);
    }
    return paModeActive;
  }

  function openModeLauncher() {
    refreshModeLauncherStatus();
    const ml = document.getElementById("modeLauncher");
    if (ml) ml.classList.add("open");
  }
  function initDualModeControls() {
    const bBasic = document.getElementById("btnLaunchBasic");
    const bExpert = document.getElementById("btnLaunchExpert");
    const bSwitch = document.getElementById("btnModeSwitch");
    const bResume = document.getElementById("btnLauncherResume");
    const bImport = document.getElementById("btnLauncherImport");
    for(const [button,mode] of [[bBasic,"basic"],[bExpert,"expert"]]){
      button.addEventListener("click",()=>{
        if(!document.getElementById("modeLauncher").classList.contains("open"))return;
        setAppMode(mode,{persist:true,notify:false});
        document.querySelector('[data-tab="plan2d"]').click();
        Plan2D.fitView();
      });
    }
    if (bSwitch) bSwitch.addEventListener("click", () => setAppMode(appMode === "basic" ? "expert" : "basic", { persist: false, notify: true }));
    const openArchivePicker = async () => {
      await ProjectStore.refreshProjectList();
      refreshModeLauncherStatus();
      const list = getRealSavedProjects();
      if (!list.length) {
        Utils.toast("ℹ️ Nessun rilievo presente nell'archivio del dispositivo. Crea un Nuovo rilievo o Importa una copia.", 3600);
        return;
      }
      setAppMode(appMode, { persist: false, notify: false });
      await openProjectModal({ realOnly: true });
    };
    if (bResume) bResume.addEventListener("click",()=>document.querySelector("#mlRecentRows button")?.click());
    document.getElementById("btnLauncherArchive")?.addEventListener("click", openArchivePicker);
    document.getElementById("btnLauncherQuickTour")?.addEventListener("click", () => {
      GuidedTour.start({ useGuidedSandbox: true });
    });
    document.getElementById("btnMlPaReveal")?.addEventListener("click", () => {
      mlPaRevealLocal = !mlPaRevealLocal;
      refreshModeLauncherStatus();
    });
    if (bImport) bImport.addEventListener("click", () => {
      setAppMode(appMode, { persist: true, notify: false });
      const inp = document.getElementById("inputImportJSON");
      if (inp) inp.click();
    });
    const bbBar = document.getElementById("basicBottomBar");
    const bbLeft = document.getElementById("bbScrollLeft");
    const bbRight = document.getElementById("bbScrollRight");
    const syncBottomArrows = () => {
      if (!bbBar) return;
      const canL = bbBar.scrollLeft > 4;
      const canR = (bbBar.scrollLeft + bbBar.clientWidth) < (bbBar.scrollWidth - 4);
      if (bbLeft) bbLeft.classList.toggle("can-scroll", canL);
      if (bbRight) bbRight.classList.toggle("can-scroll", canR);
    };
    UI.syncBottomArrows = syncBottomArrows;
    if (bbBar) {
      bbBar.addEventListener("scroll", syncBottomArrows, { passive: true });
      window.addEventListener("resize", syncBottomArrows);
      setTimeout(syncBottomArrows, 120);
    }
    if (bbLeft && bbBar) bbLeft.addEventListener("click", () => { bbBar.scrollBy({ left: -170, behavior: "smooth" }); setTimeout(syncBottomArrows, 220); });
    if (bbRight && bbBar) bbRight.addEventListener("click", () => { bbBar.scrollBy({ left: 170, behavior: "smooth" }); setTimeout(syncBottomArrows, 220); });

    const setBbActive = (el) => {
      document.querySelectorAll("#basicBottomBar .bb-btn").forEach(b => b.classList.remove("active"));
      if (el) el.classList.add("active");
    };
    const bindBottomFlyout = (btnId, flyKey, fallbackFn) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setBbActive(btn);
        const fly = document.getElementById("dockFlyout");
        if (fly && fly.classList.contains("open") && fly.dataset.key === flyKey) {
          closeFlyout();
          if (fallbackFn) fallbackFn();
          return;
        }
        if (fly) fly.dataset.key = flyKey;
        openDockFlyout(flyKey, btn);
      });
    };
    const bbSel = document.getElementById("bbSelect");
    const bbRoom = document.getElementById("bbRoom");
    const bbMic = document.getElementById("bbMic");
    const bbCat = document.getElementById("bbCatasto");
    const bbTools = document.getElementById("bbTools");
    const bbOrtho = document.getElementById("bbOrtho");
    const bbSnap = document.getElementById("bbSnap");
    const bbCalc = document.getElementById("bbCalcCasa");
    const bbSave = document.getElementById("bbSave");
    if (bbSel) bbSel.addEventListener("click", () => { closeFlyout(); document.getElementById("btnToolSelect")?.click(); setBbActive(bbSel); });
    if (bbRoom) bbRoom.addEventListener("click", () => { closeFlyout(); setBbActive(bbRoom); document.getElementById("btnQuickRoom")?.click(); });
    bindBottomFlyout("bbWall", "muro", () => document.getElementById("btnToolWall")?.click());
    bindBottomFlyout("bbOpenings", "infissi", () => openCatalog("infissi"));
    bindBottomFlyout("bbFurniture", "arredi", () => openCatalog("arredi"));
    bindBottomFlyout("bbMep", "impianti", () => openCatalog("impianti"));
    bindBottomFlyout("bbFire", "antincendio", () => openCatalog("antincendio"));
    bindBottomFlyout("bbStruct", "strutture", () => openCatalog("strutture"));
    if (bbMic) bbMic.addEventListener("click", () => { closeFlyout(); VoiceCmd.toggleMic(); });
    if (bbCat) bbCat.addEventListener("click", () => { closeFlyout(); document.getElementById("btnBgPlanModal")?.click(); });
    if (bbTools) bbTools.addEventListener("click", (e) => { e.stopPropagation(); closeFlyout(); document.getElementById("btnToolsMenu")?.click(); });
    if (bbOrtho) bbOrtho.addEventListener("click", () => { document.getElementById("btnOrtho")?.click(); bbOrtho.classList.toggle("active", document.getElementById("btnOrtho")?.classList.contains("active")); });
    if (bbSnap) bbSnap.addEventListener("click", () => { document.getElementById("btnSnap")?.click(); bbSnap.classList.toggle("active", document.getElementById("btnSnap")?.classList.contains("active")); });
    if (bbCalc) bbCalc.addEventListener("click", () => { closeFlyout(); openMisuraCasa(); });
    if (bbSave) bbSave.addEventListener("click", () => { closeFlyout(); ProjectStore.saveNow(true); });

    document.getElementById("btnBsCreaVano")?.addEventListener("click", () => { closeModals(); document.getElementById("btnQuickRoom")?.click(); });
    document.getElementById("btnBsCatasto")?.addEventListener("click", () => { closeModals(); document.getElementById("btnBgPlanModal")?.click(); });
    document.getElementById("btnBsVoce")?.addEventListener("click", () => { closeModals(); VoiceCmd.toggleBar(true); VoiceCmd.toggleMic(); });
    document.getElementById("btnPaModeToggle")?.addEventListener("click", () => setPaMode(!paModeActive, true));
    document.getElementById("chkLauncherPaMode")?.addEventListener("change", (e) => setPaMode(!!e.target.checked, true));
    try { if (localStorage.getItem("openrilievo_pa_mode_v1_06") === "1") setPaMode(true, false); } catch (_) {}
    document.getElementById("btnBasicActOpening")?.addEventListener("click", () => openCatalog("infissi"));
  }

  function openMisuraCasa() {
    const d = Schedules.computeData(), st = ProjectStore.state, E = Security.escHtml;
    const netFloor = d.totF;
    const extFloor = d.totExt;
    const wallFootprint = (st.walls || []).filter(w => w.wallType !== "parapet").reduce((s, w) => s + Utils.wallVec(w).len * (w.thickness || 0.2), 0);
    const commercialArea = +(netFloor + wallFootprint * 0.85 + extFloor * 0.30).toFixed(2);
    const paintWallArea = +d.totNCME.toFixed(2);
    const paintLiters2Coats = Math.max(1, Math.ceil((paintWallArea * 2) / 10));
    const tileOrderArea = +(netFloor * 1.10).toFixed(2);
    const doorOpenW = (st.openings || []).filter(o => o.kind === "door" || o.kind === "french_door" || o.kind === "aperture").reduce((s, o) => s + (o.width || 0.8), 0);
    const totPerim = d.rooms.filter(r => !r.isExt).reduce((s, r) => s + r.perim, 0);
    const skirtingM = Math.max(0, +(totPerim - doorOpenW).toFixed(1));
    const sumBox = document.getElementById("mcSummaryBox");
    if (sumBox) {
      sumBox.innerHTML = `
        <div class="kpi-card"><div class="k-lbl">Superficie Calpestabile</div><div class="k-val">${netFloor.toFixed(2)} m²</div></div>
        <div class="kpi-card"><div class="k-lbl">Superficie Commerciale (stima)</div><div class="k-val" style="color:#a855f7;">${commercialArea.toFixed(2)} m²</div></div>
        <div class="kpi-card"><div class="k-lbl">Pittura Pareti (2 mani)</div><div class="k-val" style="color:#22c55e;">${paintWallArea.toFixed(1)} m² (~${paintLiters2Coats} L)</div></div>
        <div class="kpi-card"><div class="k-lbl">Pavimento (+10% sfrido) • Battiscopa</div><div class="k-val" style="color:#f59e0b;font-size:12px;">${tileOrderArea.toFixed(1)} m² • ${skirtingM.toFixed(1)} ml</div></div>`;
    }
    const tbl = document.getElementById("mcRoomsTbl");
    if (tbl) {
      tbl.innerHTML = `<thead><tr><th>Stanza</th><th>m² Netti</th><th>Pavim. (+10%)</th><th>Perimetro</th><th>Altezza</th></tr></thead><tbody>` +
        d.rooms.map(r => `<tr><td><b>${E(r.use || r.code)}</b>${r.isExt ? " (Est.)" : ""}</td><td>${r.floor.toFixed(2)} m²</td><td>${(r.floor * 1.10).toFixed(2)} m²</td><td>${r.perim.toFixed(2)} m</td><td>${r.isExt ? "—" : r.h.toFixed(2) + " m"}</td></tr>`).join("") +
        `</tbody>`;
    }
    openModal("modalMisuraCasa");
  }

  // Only named actions defined in the source are callable from controls.
  const controls24 = new Map([
    ["closeMorePopover", (el,values)=>{UI.closeMorePopover()}],
    ["closeMorePopover2", (el,values)=>{UI.closeMorePopover();UI.openMisuraCasa();}],
    ["closeMorePopover3", (el,values)=>{UI.closeMorePopover();GuidedTour.resetFeatureHints();}],
    ["start", (el,values)=>{SurveyFlow.start(true)}],
    ["openCatalog", (el,values)=>{UI.openCatalog('infissi')}],
    ["openCatalog2", (el,values)=>{UI.openCatalog('arredi')}],
    ["openCatalog3", (el,values)=>{UI.openCatalog('impianti')}],
    ["openCatalog4", (el,values)=>{UI.openCatalog('antincendio')}],
    ["openCatalog5", (el,values)=>{UI.openCatalog('strutture')}],
    ["control", (el,values)=>{document.getElementById('bbMic').click()}],
    ["control2", (el,values)=>{document.getElementById('bbCatasto').click()}],
    ["control3", (el,values)=>{document.getElementById('bbCalcCasa').click()}],
    ["control4", (el,values)=>{document.getElementById('bbSave').click()}],
    ["closeWallPopover", (el,values)=>{UI.closeWallPopover()}],
    ["closeToolsPopover", (el,values)=>{UI.closeToolsPopover()}],
    ["closeToolsPopover2", (el,values)=>{UI.closeToolsPopover();ControlManage.openSiteChecklist();}],
    ["commitWallByDir", (el,values)=>{Plan2D.commitWallByDir(0,1)}],
    ["commitWallByDir2", (el,values)=>{Plan2D.commitWallByDir(0,-1)}],
    ["commitWallByDir3", (el,values)=>{Plan2D.commitWallByDir(-1,0)}],
    ["commitWallByDir4", (el,values)=>{Plan2D.commitWallByDir(1,0)}],
    ["openMisuraCasa", (el,values)=>{UI.openMisuraCasa()}],
    ["printFascicoloPA", (el,values)=>{Exporters.printFascicoloPA()}],
    ["open", (el,values)=>{Workshop.open('qty')}],
    ["closeParapetMenu", (el,values)=>{UI.closeParapetMenu()}],
    ["applyParapetStyle", (el,values)=>{UI.applyParapetStyle('muratura')}],
    ["applyParapetStyle2", (el,values)=>{UI.applyParapetStyle('ringhiera')}],
    ["applyParapetStyle3", (el,values)=>{UI.applyParapetStyle('vetro')}],
    ["closeObjectStyleMenu", (el,values)=>{UI.closeObjectStyleMenu()}],
    ["prefill", (el,values)=>{const field=document.getElementById('cmdInput');field.value='Comune di ';field.focus()}],
    ["prefill2", (el,values)=>{const field=document.getElementById('cmdInput');field.value='Proprietà ';field.focus()}],
    ["prefill3", (el,values)=>{const field=document.getElementById('cmdInput');field.value='Inserisci porta di ingresso su 1.1';field.focus()}],
    ["run", (el,values)=>{VoiceCmd.run('Pavimento in cotto')}],
    ["run2", (el,values)=>{VoiceCmd.run('Disegna muro 4,50 est')}],
    ["run3", (el,values)=>{VoiceCmd.run('Disegna stanza 1 3x5,50')}],
    ["run4", (el,values)=>{VoiceCmd.run('Aggiungi porta battente 80x210 su parete 1.1')}],
    ["run5", (el,values)=>{VoiceCmd.run('Aggiungi finestra su parete 1.2 alta 150 larga 100 a 1 battente')}],
    ["run6", (el,values)=>{VoiceCmd.run('Aggiungi 2 interruttori su parete 1.3')}],
    ["run7", (el,values)=>{VoiceCmd.run('Aggiungi 2 punti luce distanti 50 cm a soffitto')}],
    ["run8", (el,values)=>{VoiceCmd.run('Altezza appartamento 3 metri')}],
    ["run9", (el,values)=>{VoiceCmd.run('Pavimento in parquet')}],
    ["run10", (el,values)=>{VoiceCmd.run('Pavimento in ceramica')}],
    ["run11", (el,values)=>{VoiceCmd.run('Pavimento in marmo')}],
    ["run12", (el,values)=>{VoiceCmd.run('Imposta comune Roma')}],
    ["run13", (el,values)=>{VoiceCmd.run('Inserisci divano 3 posti')}],
    ["run14", (el,values)=>{VoiceCmd.run('Aggiungi split 12000 btu caldo freddo su parete 1.2')}],
    ["run15", (el,values)=>{VoiceCmd.run('Aggiungi termosifone 10 elementi alluminio su parete 1.2')}],
    ["closeModals", (el,values)=>{UI.closeModals()}],
    ["renderControlManageModal", (el,values)=>{ControlManage.renderControlManageModal()}],
    ["printThreeOffersPDF", (el,values)=>{ControlManage.printThreeOffersPDF(ControlManage.computeQuantitySheet(ControlManage.getModalOpts()))}],
    ["downloadThreeOffersCSV", (el,values)=>{ControlManage.downloadThreeOffersCSV(ControlManage.getModalOpts())}],
    ["exportSiteChecklistJSON", (el,values)=>{ControlManage.exportSiteChecklistJSON()}],
    ["closeModals2", (el,values)=>{UI.closeModals();ControlManage.openControlManageModal();}],
    ["closeModals3", (el,values)=>{UI.closeModals();document.getElementById('btnQuickRoom')?.click();}],
    ["printPDFSheet", (el,values)=>{Exporters.printPDFSheet()}],
    ["open2", (el,values)=>{Workshop.open('cad')}],
    ["open3", (el,values)=>{Workshop.open('doc')}],
    ["downloadPNG", (el,values)=>{Exporters.downloadPNG()}],
    ["downloadOBJ", (el,values)=>{Exporters.downloadOBJ()}],
    ["closeModals4", (el,values)=>{UI.closeModals();document.getElementById('btnProjectModal').click()}],
    ["downloadIFC4X3", (el,values)=>{Exporters.downloadIFC4X3()}],
    ["downloadExtended", (el,values)=>{Exporters.downloadExtended()}],
    ["downloadIFC4Thermal", (el,values)=>{Exporters.downloadIFC4Thermal()}],
    ["downloadGbXML", (el,values)=>{Exporters.downloadGbXML()}],
    ["downloadGbXML2", (el,values)=>{Exporters.downloadGbXML('7.03')}],
    ["save", (el,values)=>{Archive20.save(false)}],
    ["save2", (el,values)=>{Archive20.save(true)}],
    ["saveNow", (el,values)=>{ProjectStore.saveNow(true)}],
    ["saveAsNewProject", (el,values)=>{ProjectStore.saveAsNewProject()}],
    ["downloadJSON", (el,values)=>{Exporters.downloadJSON()}],
    ["downloadEncryptedJSON", (el,values)=>{Exporters.downloadEncryptedJSON()}],
    ["downloadPortableBackupWithPhotos", (el,values)=>{Exporters.downloadPortableBackupWithPhotos()}],
    ["downloadSelfHTML", (el,values)=>{Exporters.downloadSelfHTML()}],
    ["saveProjectFolder", (el,values)=>{Exporters.saveProjectFolder(true)}],
    ["closeModals5", (el,values)=>{UI.closeModals();GuidedTour.start();}],
    ["printManualPDF", (el,values)=>{Exporters.printManualPDF()}],
    ["downloadProjectZIP", (el,values)=>{Exporters.downloadProjectZIP()}],
    ["closeModals6", (el,values)=>{UI.closeModals();document.getElementById('cmdInput').focus();}],
    ["control5", (el,values)=>{document.getElementById('inputQuickH').value='2.40'}],
    ["control6", (el,values)=>{document.getElementById('inputQuickH').value='2.70'}],
    ["control7", (el,values)=>{document.getElementById('inputQuickH').value='2.80'}],
    ["control8", (el,values)=>{document.getElementById('inputQuickH').value='3.00'}],
    ["control9", (el,values)=>{document.getElementById('inputQuickH').value='3.20'}],
    ["close", (el,values)=>{WallPhoto.close()}],
    ["close2", (el,values)=>{WalkScanner.close()}],
    ["startBgCalibrate", (el,values)=>{Plan2D.startBgCalibrate(true)}],
    ["closeRecentPopover", (el,values)=>{UI.closeRecentPopover()}],
    ["closeRecentPopover2", (el,values)=>{UI.closeRecentPopover();Exporters.saveProjectFolder(false);}],
    ["closeRecentPopover3", (el,values)=>{UI.closeRecentPopover();document.getElementById('btnProjectModal').click();}],
    ["startGuidedRoom4x3", (el,values)=>{ControlManage.startGuidedRoom4x3()}],
    ["setCatSlideMode", (el,values)=>{UI.setCatSlideMode(values[0],'battente')}],
    ["setCatSlideMode2", (el,values)=>{UI.setCatSlideMode(values[0],'scorrevole')}],
    ["insertCatalogVariant", (el,values)=>{UI.insertCatalogVariant(values[0],Number(values[1]),Number(values[2]))}],
    ["closeFlyout", (el,values)=>{UI.closeFlyout()}],
    ["control10", (el,values)=>{document.getElementById('btnPickWallSingle').click();UI.closeFlyout()}],
    ["control11", (el,values)=>{document.getElementById('btnPickWallChain').click();UI.closeFlyout()}],
    ["control12", (el,values)=>{document.getElementById('btnPickWallArc').click();UI.closeFlyout()}],
    ["control13", (el,values)=>{document.getElementById('btnPickRectRoom').click();UI.closeFlyout()}],
    ["insertCatalogVariant2", (el,values)=>{UI.insertCatalogVariant(values[0],Number(values[1]),0)}],
    ["openCatalog6", (el,values)=>{UI.openCatalog(values[0]);UI.closeFlyout()}],
    ["setLayerWeight", (el,values)=>{UI.setLayerWeight(values[0],el.value)}],
    ["toggleLayer", (el,values)=>{UI.toggleLayer(values[0])}],
    ["closeBalconyParapets", (el,values)=>{ProjectStore.closeBalconyParapets(values[0])}],
    ["straightenWall90", (el,values)=>{ProjectStore.straightenWall90(values[0])}],
    ["open4", (el,values)=>{WallPhoto.open(values[0])}],
    ["toggleMultiWallMode", (el,values)=>{ProjectStore.toggleMultiWallMode()}],
    ["detectWallMicroGaps", (el,values)=>{ProjectStore.detectWallMicroGaps(0.25,true)}],
    ["addWardrobeDoor", (el,values)=>{ProjectStore.addWardrobeDoor(values[0],'sx',0.60)}],
    ["addWardrobeDoor2", (el,values)=>{ProjectStore.addWardrobeDoor(values[0],'dx',0.60)}],
    ["removeWardrobeDoor", (el,values)=>{ProjectStore.removeWardrobeDoor(values[0],Number(values[1]))}],
    ["swapKitchenModules", (el,values)=>{ProjectStore.swapKitchenModules(values[0], Number(values[1]), Number(values[2]))}],
    ["snapDishwasherNextToSink", (el,values)=>{ProjectStore.snapDishwasherNextToSink(values[0])}],
    ["fitKitchenToNearestWall", (el,values)=>{ProjectStore.fitKitchenToNearestWall(values[0])}],
    ["applyObjectStyle", (el,values)=>{UI.applyObjectStyle(Number(values[0]))}],
  ]);
  function controlEvent(event) {
    const key='data-or-'+event.type;
    const el=event.target?.closest?.('['+key+']');
    if(!el||el.disabled||event.defaultPrevented)return;
    const action=controls24.get(el.getAttribute(key));
    if(!action)return;
    const values=[el.dataset.p0,el.dataset.p1,el.dataset.p2];
    action(el,values);
  }
  async function boot() {
    document.addEventListener("click",controlEvent);
    document.addEventListener("change",controlEvent);
    initEvents(); initDualModeControls(); CV360.generateSynthetic360(); WebGL3D.initGL();
    try { if (localStorage.getItem("openrilievo_theme_v1_59") === "light") document.body.classList.add("theme-light"); } catch (_) {}
    await ProjectStore.initDB(); ProjectStore.bindRoomVerticesToWalls(true); ProjectStore.syncRoomsFromWalls(); Plan2D.resize(); Plan2D.fitView();
    const bAb0 = document.getElementById("btnAbaco2D"); if (bAb0) bAb0.classList.toggle("active", ProjectStore.isLayerOn("ABACHI_2D"));
    if (typeof WebGL3D !== "undefined") { WebGL3D.setBgTheme3D("light"); WebGL3D.setWallLabels(true);WebGL3D.setRoomLabels(true); WebGL3D.syncFloor2DBtn(); }
    let savedMode = null;
    try { savedMode = localStorage.getItem("openrilievo_app_mode_v1_48"); } catch (_) {}
    let isGuidedParam = false;
    try { isGuidedParam = new URLSearchParams(window.location.search).get("guided") === "1"; } catch (_) {}
    if (isGuidedParam && typeof ControlManage !== "undefined" && ControlManage.startGuidedRoom4x3) {
      ControlManage.startGuidedRoom4x3();
    } else if (savedMode === "basic" || savedMode === "expert") {
      const chk = document.getElementById("chkRememberMode");
      if (chk) chk.checked = true;
      setAppMode(savedMode, { closeLauncher: true, notify: false });
    } else {
      setAppMode("expert", { closeLauncher: false, notify: false });
      openModeLauncher();
    }
    // A slow IndexedDB startup can exceed the first-use timer. The tutorial
    // must not open behind the startup launcher and be dismissed invisibly.
    bootReady=true;
    requestAnimationFrame(()=>SurveyToolbar.firstUse());
    let videoFrame=0;
    function tick(){
      videoFrame=0;
      if(!CV360.isVideo)return;
      Viewer360.render();
      if(activeTab==="view3d"){WebGL3D.update360Texture();WebGL3D.render()}
      videoFrame=requestAnimationFrame(tick);
    }
    window.addEventListener('or-video-start',()=>{if(!videoFrame)videoFrame=requestAnimationFrame(tick)});
    if(CV360.isVideo)videoFrame=requestAnimationFrame(tick);
  }
  function openCatalog(cat) { if(cat==="arredi")ProjectStore.setFurnitureMode(true);else if(ProjectStore.furnitureMode)ProjectStore.setFurnitureMode(false);renderCatalog(cat); openModal("modalAddObj"); }
  let _parapetMenuWallId = null;
  function openParapetMenu(wallId, sx, sy) {
    const w = ProjectStore.getWallById(wallId);
    if (!w || w.wallType !== "parapet") return;
    _parapetMenuWallId = wallId;
    const el = document.getElementById("parapetFigureMenu");
    if (!el) return;
    const ws = document.getElementById("workspace").getBoundingClientRect();
    el.style.left = Utils.clamp(sx, 125, Math.max(130, ws.width - 125)) + "px";
    el.style.top = Utils.clamp(sy, 110, Math.max(120, ws.height - 20)) + "px";
    const cur = w.railingType || "muratura";
    el.querySelectorAll(".pfm-card").forEach(btn => btn.classList.toggle("active", btn.dataset.ptype === cur));
    el.classList.add("open");
  }
  function closeParapetMenu() {
    const el = document.getElementById("parapetFigureMenu");
    if (el) el.classList.remove("open");
    _parapetMenuWallId = null;
  }
  function applyParapetStyle(styleKey) {
    const w = ProjectStore.getWallById(_parapetMenuWallId) || (ProjectStore.selected && ProjectStore.getWallById(ProjectStore.selected.id));
    if (!w || w.wallType !== "parapet") return closeParapetMenu();
    ProjectStore.snapshot();
    w.railingType = styleKey;
    w.thickness = (styleKey === "muratura" ? 0.12 : 0.05);
    const names = { muratura: "Muratura (12 cm)", ringhiera: "Ringhiera (5 cm)", vetro: "Vetro (5 cm)" };
    w.stratigraphy = `Parapetto ${names[styleKey] || styleKey} H=${(w.height || 1.0).toFixed(2)} m`;
    closeParapetMenu();
    ProjectStore.emit("parapet_style");
    Utils.toast(`⊞ Parapetto impostato: ${names[styleKey] || styleKey}`);
  }
  let _osmContext = null;
  function getObjectStyleOptions(sel, obj) {
    if (!sel || !obj) return null;
    if (sel.type === "furniture") {
      const k = obj.kind;
      if (k === "sofa") {
        const fam = BIM_CATALOG.arredi.find(x => x.family === "sofa");
        return {
          title: "🛋️ Stile Divano / Poltrona",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.variant === v.id,
            apply: (o) => { o.variant = v.id; o.label = v.id === "1p" ? "Poltrona" : `Divano ${v.label}`; o.L = v.L; o.P = v.P; o.H = v.H; }
          }))
        };
      }
      if (k === "table") {
        const fam = BIM_CATALOG.arredi.find(x => x.family === "table");
        return {
          title: "🪑 Forma Tavolo",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.variant === v.id,
            apply: (o) => { o.variant = v.id; o.label = `Tavolo ${v.label}`; o.L = v.L; o.P = v.P; o.H = v.H; if (v.chairCount !== undefined) o.chairCount = v.chairCount; }
          }))
        };
      }
      if (k === "bed") {
        const fam = BIM_CATALOG.arredi.find(x => x.family === "bed");
        return {
          title: "🛏️ Stile Letto",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.variant === v.id,
            apply: (o) => { o.variant = v.id; o.label = `Letto ${v.label}`; o.L = v.L; o.P = v.P; o.H = v.H; }
          }))
        };
      }
      if (k === "wardrobe") {
        const fam = BIM_CATALOG.arredi.find(x => x.family === "wardrobe");
        const mode = obj.doorType || "battente";
        return {
          title: "🚪 Stile Armadio",
          items: [
            ...fam.variants.map(v => ({
              id: v.id, label: v.label, svg: tileSVG(v.svg, mode), active: obj.variant === v.id,
              apply: (o) => { o.variant = v.id; o.label = `Armadio ${v.label}`; o.L = v.L; o.P = v.P; o.H = v.H; o.doors = v.doors; }
            })),
            {
              id: "toggle_slide", label: mode === "scorrevole" ? "→ Battente" : "→ Scorrev.",
              svg: tileSVG("ward_2", mode === "scorrevole" ? "battente" : "scorrevole"),
              active: mode === "scorrevole",
              apply: (o) => { o.doorType = (o.doorType === "scorrevole") ? "battente" : "scorrevole"; }
            }
          ]
        };
      }
      if (k === "kitchen") {
        const mods = ProjectStore.getKitchenModules(obj);
        const aIdx = Utils.clamp(typeof obj.activeModIdx === "number" ? obj.activeModIdx : 0, 0, Math.max(0, mods.length - 1));
        const curMod = mods[aIdx] || { index: 0, type: "base60", width: 0.60 };
        const items = [];
        mods.forEach((m, idx) => {
          const mIcon = m.type === "sink" ? "🚰" : (m.type === "hob" ? "🔥" : (m.type === "fridge" ? "🧊" : (m.type === "oven" ? "♨️" : (m.type === "dishwasher" ? "🍽️" : "🗄️"))));
          items.push({
            id: "pick_m_" + idx,
            label: `${mIcon} M${idx + 1} (${Math.round(m.width * 100)})`,
            svg: tileSVG("kitchen"),
            active: idx === aIdx,
            apply: (o) => { o.activeModIdx = idx; }
          });
        });
        items.push(
          ...(["hob","sink"].includes(curMod.type)?[]:[90,60,45,30]).map(cm=>({id:"wide"+cm,label:cm+" cm",svg:tileSVG("kitchen"),active:curMod.width===cm/100,apply:o=>ProjectStore.setKitchenModuleWidth(o.id,aIdx,cm/100)})),
          {id:"m_base60",label:"Base",svg:tileSVG("ward_1"),active:curMod.type.startsWith("base"),apply:o=>ProjectStore.setKitchenModuleType(o.id,aIdx,"base60")},
          { id: "m_sink", label: "🚰 Lavello", svg: tileSVG("sink_rc"), active: curMod.type === "sink", apply: (o) => { ProjectStore.setKitchenModuleType(o.id, aIdx, "sink"); } },
          { id: "m_hob", label: "Fuochi + cappa", svg: tileSVG("kitchen"), active: curMod.type === "hob", apply: (o) => { ProjectStore.setKitchenModuleType(o.id, aIdx, "hob"); } },
          { id: "m_dw", label: "🍽️ Lavastov.", svg: tileSVG("kitchen"), active: curMod.type === "dishwasher", apply: (o) => { ProjectStore.setKitchenModuleType(o.id, aIdx, "dishwasher"); } },
          { id: "m_fridge", label: "🧊 Col. Frigo", svg: tileSVG("ward_1"), active: curMod.type === "fridge", apply: (o) => { ProjectStore.setKitchenModuleType(o.id, aIdx, "fridge"); } },
          { id: "m_oven", label: "♨️ Col. Forno", svg: tileSVG("ward_1"), active: curMod.type === "oven", apply: (o) => { ProjectStore.setKitchenModuleType(o.id, aIdx, "oven"); } },
          { id: "m_snap_dw", label: "🧲 DW↔Lavello", svg: tileSVG("sink_rc"), active: false, apply: (o) => { ProjectStore.snapDishwasherNextToSink(o.id); } },
          { id: "m_swap_sx", label: "← Sposta SX", svg: tileSVG("kitchen"), active: false, apply: (o) => { const prv = (aIdx - 1 + mods.length) % mods.length; ProjectStore.swapKitchenModules(o.id, aIdx, prv); } },
          { id: "m_swap_dx", label: "→ Sposta DX", svg: tileSVG("kitchen"), active: false, apply: (o) => { const nxt = (aIdx + 1) % mods.length; ProjectStore.swapKitchenModules(o.id, aIdx, nxt); } },
          { id: "m_fit_wall", label: "↔ Adatta alla parete", svg: tileSVG("kitchen"), active: false, apply: (o) => { ProjectStore.fitKitchenToNearestWall(o.id); } }
        );
        return { title: `🍳 Cucina — Mod. ${aIdx + 1}/${mods.length} · fuochi e lavello a 90 cm`, items:items.filter(i=>!["m_hob","m_sink"].includes(i.id)||(curMod.width===.9&&!mods.some(m=>"m_"+m.type===i.id))) };
      }
      if (k === "wc" || k === "bidet" || k === "sink" || k === "shower") {
        const fam = BIM_CATALOG.arredi.find(x => x.family === k);
        if (!fam) return null;
        return {
          title: `${fam.icon} Stile ${fam.name}`,
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.variant === v.id,
            apply: (o) => {
              o.variant = v.id; o.label = (["desk","other_fu","shower","bath"].includes(fam.family)||v.id==="1p"?v.label:`${fam.name} ${v.label}`);
              o.L = v.L; o.P = v.P; o.H = v.H;
              if (v.wcType !== undefined) o.wcType = v.wcType;
              if (v.bidetType !== undefined) o.bidetType = v.bidetType;
              if (v.sinkShape !== undefined) o.sinkShape = v.sinkShape;
              if (v.sinkPedestal !== undefined) o.sinkPedestal = v.sinkPedestal;
              if (v.hasCabin !== undefined) o.hasCabin = v.hasCabin;
            }
          }))
        };
      }
      return null;
    }
    if (sel.type === "opening") {
      if(obj.doorType==="basculante")return null;
      if (obj.kind === "door") {
        return {
          title: "🚪 Stile Porta / Varco",
          items: [
            { id: "batt", label: "Battente", svg: tileSVG("dr_80", "battente"), active: (obj.doorType || "battente") === "battente" && !obj.isEntrance, apply: (o) => { o.kind = "door"; o.doorType = "battente"; o.isEntrance = false; } },
            { id: "scorr", label: "Scorrevole", svg: tileSVG("dr_80", "scorrevole"), active: obj.doorType === "scorrevole", apply: (o) => { o.kind = "door"; o.doorType = "scorrevole"; o.isEntrance = false; } },
            { id: "ingr", label: "Ingresso", svg: tileSVG("dr_90", "battente"), active: !!obj.isEntrance, apply: (o) => { o.kind = "door"; o.doorType = "battente"; o.isEntrance = true; if (o.width < 0.88) o.width = 0.90; } },
            { id: "varco", label: "Varco", svg: tileSVG("ap_rc"), active: false, apply: (o) => { o.kind = "aperture"; o.archStyle = "rect"; o.isEntrance = false; o.zElevation = 0; } }
          ]
        };
      }
      if (obj.kind === "window") {
        return {
          title: "🪟 Stile Finestra",
          items: [
            { id: "1a", label: "1 Anta", svg: tileSVG("win_1"), active: (obj.leaves || 2) === 1 && obj.openMode !== "vasistas", apply: (o) => { o.leaves = 1; o.openMode = "battente"; } },
            { id: "2a", label: "2 Ante", svg: tileSVG("win_2"), active: (obj.leaves || 2) === 2 && obj.openMode !== "vasistas", apply: (o) => { o.leaves = 2; o.openMode = "battente"; } },
            { id: "vas", label: "Vasistas", svg: tileSVG("win_vas"), active: obj.openMode === "vasistas", apply: (o) => { o.leaves = 1; o.openMode = "vasistas"; } }
          ]
        };
      }
      if (obj.kind === "french_door") {
        return {
          title: "🚪 Stile Porta-Finestra",
          items: [
            { id: "pf1", label: "1 Anta", svg: tileSVG("pf_1", "battente"), active: (obj.leaves || 2) === 1 && obj.doorType !== "scorrevole", apply: (o) => { o.leaves = 1; o.doorType = o.openMode = "battente"; o.isFixed=false; delete o.openableRatio; } },
            { id: "pf2", label: "2 Ante", svg: tileSVG("pf_2", "battente"), active: (obj.leaves || 2) === 2 && obj.doorType !== "scorrevole", apply: (o) => { o.leaves = 2; o.doorType = o.openMode = "battente"; o.isFixed=false; delete o.openableRatio; } },
            { id: "pf_s", label: "Scorrevole", svg: tileSVG("pf_2", "scorrevole"), active: obj.doorType === "scorrevole", apply: (o) => { o.leaves = 2; o.doorType = o.openMode = "scorrevole"; o.isFixed=false; delete o.openableRatio; } }
          ]
        };
      }
      if (obj.kind === "aperture") {
        return {
          title: "🏛️ Stile Varco / Porta",
          items: [
            { id: "rect", label: "Varco Rett.", svg: tileSVG("ap_rc"), active: (obj.archStyle || "rect") === "rect", apply: (o) => { o.kind = "aperture"; o.archStyle = "rect"; } },
            { id: "arch", label: "Varco Curvo", svg: tileSVG("ap_ar"), active: obj.archStyle === "arch", apply: (o) => { o.kind = "aperture"; o.archStyle = "arch"; } },
            { id: "to_batt", label: "→ Battente", svg: tileSVG("dr_80", "battente"), active: false, apply: (o) => { o.kind = "door"; o.doorType = "battente"; o.isEntrance = false; } },
            { id: "to_scorr", label: "→ Scorrev.", svg: tileSVG("dr_80", "scorrevole"), active: false, apply: (o) => { o.kind = "door"; o.doorType = "scorrevole"; o.isEntrance = false; } }
          ]
        };
      }
      return null;
    }
    if (sel.type === "column") {
      return {
        title: "⬛ Forma Pilastro / Colonna",
        items: [
          { id: "pillar", label: "Pilastro", svg: tileSVG("col_sq"), active: obj.kind !== "column_round", apply: (o) => { o.kind = "pillar"; o.label = "Pilastro"; } },
          { id: "column_round", label: "Colonna", svg: tileSVG("col_rd"), active: obj.kind === "column_round", apply: (o) => { o.kind = "column_round"; o.P = o.L; o.label = "Colonna"; } }
        ]
      };
    }
    if (sel.type === "stair" && obj.kind === "elevator") {
      const fam = BIM_CATALOG.altro.find(x => x.family === "elevator");
      return {
        title: "🛗 Modello Ascensore",
        items: fam.variants.map(v => ({
          id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.config === v.config,
          apply: (o) => { o.config = v.config; o.label = `Ascensore (${v.label})`; o.L = v.L; o.P = v.P; }
        }))
      };
    }
    if (sel.type === "stair") {
      const fam = BIM_CATALOG.altro.find(x => x.family === "stair");
      return {
        title: "🪜 Configurazione Scala",
        items: fam.variants.map(v => ({
          id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.config === v.config,
          apply: (o) => { o.config = v.config; o.label = `Vano Scala ${v.label}`; o.L = v.L; o.P = v.P; o.rampW = v.rampW; o.midLandingL = v.midLandingL; o.endLandingL = v.endLandingL; VillaTools.fit(o); }
        }))
      };
    }
    if (sel.type === "electrical") {
      if (obj.kind === "radiator") {
        const fam = BIM_CATALOG.impianti.find(x => x.family === "radiator");
        return {
          title: "♨️ Tipo Termosifone",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: (obj.mat || "").toLowerCase() === (v.mat || "").toLowerCase(),
            apply: (o) => { o.variant = v.id; o.mat = v.mat; o.label = v.mat === "Termoarredo" ? "termoarr." : `term.${v.mat.toLowerCase().slice(0,5)}.`; o.H = v.H; if (v.defaultZ) o.zElevation = v.defaultZ; if (v.mat === "Termoarredo") o.L = v.L; }
          }))
        };
      }
      if (obj.kind === "ac_split" || obj.kind === "fancoil") {
        const fam = BIM_CATALOG.impianti.find(x => x.family === "hvac");
        return {
          title: "❄️ Tipo Clima",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: obj.kind === v.id,
            apply: (o) => { o.kind = v.id; o.variant = v.id; o.label = v.label; o.L = v.L; o.H = v.H; o.zElevation = v.defaultZ; }
          }))
        };
      }
      if (obj.kind === "outlet") {
        const fam = BIM_CATALOG.impianti.find(x => x.family === "outlets");
        return {
          title: "🔌 Scatola Presa",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: (obj.boxType || "503") === v.boxType,
            apply: (o) => { o.variant = v.id; o.boxType = v.boxType; o.label = `Presa ${v.boxType}`; o.L = v.L; o.H = v.H; }
          }))
        };
      }
      if (obj.kind === "panel") {
        const fam = BIM_CATALOG.impianti.find(x => x.family === "panel");
        return {
          title: "🎛️ Moduli Quadro",
          items: fam.variants.map(v => ({
            id: v.id, label: v.label, svg: tileSVG(v.svg), active: Number(obj.modules) === v.modules,
            apply: (o) => { o.variant = v.id; o.modules = v.modules; o.label = `Q.E. ${v.modules}mod`; o.L = v.L; o.H = v.H; }
          }))
        };
      }
    }
    return null;
  }
  function openObjectStyleMenu(sel, obj, sx, sy) {
    const opts = getObjectStyleOptions(sel, obj);
    if (!opts || !opts.items.length) return;
    _osmContext = { sel, obj, opts };
    const el = document.getElementById("objStyleMenu");
    const ttl = document.getElementById("osmTitle");
    const grid = document.getElementById("osmGrid");
    if (!el || !grid) return;
    if (ttl) ttl.textContent = opts.title;
    grid.innerHTML = opts.items.map((it, idx) =>
      `<button class="pfm-card${it.active ? " active" : ""}" data-or-click="applyObjectStyle" data-p0="${Security.escAttr(String(idx))}">${it.svg}<span>${Security.escHtml(it.label)}</span></button>`
    ).join("");
    const ws = document.getElementById("workspace").getBoundingClientRect();
    el.style.left = Utils.clamp(sx, 145, Math.max(150, ws.width - 145)) + "px";
    el.style.top = Utils.clamp(sy, 115, Math.max(125, ws.height - 20)) + "px";
    el.classList.add("open");
  }
  function closeObjectStyleMenu() {
    const el = document.getElementById("objStyleMenu");
    if (el) el.classList.remove("open");
    _osmContext = null;
  }
  function applyObjectStyle(idx) {
    if (!_osmContext) return closeObjectStyleMenu();
    const { obj, opts } = _osmContext;
    const item = opts.items[idx];
    if (!obj || !item) return closeObjectStyleMenu();
    ProjectStore.snapshot();
    item.apply(obj);
    closeObjectStyleMenu();
    ProjectStore.emit("object_style");
    Utils.toast(`⊞ Stile applicato: ${item.label}`);
  }
  function closeRecentPopover() {
    const pop = document.getElementById("recentPopover");
    if (pop) pop.classList.remove("open");
  }
  function renderRecentFiles() {
    const list = ProjectStore.getProjectList().slice(0, 3);
    const curId = ProjectStore.getActiveProjId();
    for (const targetId of ["recentPopoverList", "recentProjectsBox"]) {
      const box = document.getElementById(targetId); if (!box) continue;
      box.textContent = "";
      if (!list.length) {
        const d = document.createElement("div"); d.style.cssText = "font-size:10px;color:var(--text-dim);padding:4px 2px;";
        d.textContent = "Nessun file recente salvato. Premi 💾 Salva nel browser.";
        box.appendChild(d); continue;
      }
      list.forEach((p, idx) => {
        const isCur = p.id === curId;
        const dt = p.updatedAt ? new Date(p.updatedAt).toLocaleString("it-IT", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" }) : "";
        const nR = (p.data && p.data.rooms || []).length, nW = (p.data && p.data.walls || []).length;
        const btn = document.createElement("button");
        btn.className = "rec-item" + (isCur ? " active" : "");
        const left = document.createElement("div");
        const b = document.createElement("b"); b.style.fontSize = "10.8px";
        b.textContent = isPaMode()?("Rilievo "+(idx+1)):`${String(idx + 1).padStart(2, "0")}_ ${(p.data && p.data.name) || "Rilievo"}`;
        const sub = document.createElement("div"); sub.style.cssText = "font-size:9px;color:var(--text-dim);";
        sub.textContent = `${nR} vani • ${nW} muri • ${dt}`;
        left.append(b, sub);
        const tag = document.createElement("span"); tag.style.cssText = "font-size:9.5px;font-weight:700;color:" + (isCur ? "#4ade80" : "#38bdf8") + ";white-space:nowrap;";
        tag.textContent = isCur ? "Attivo" : "Apri →";
        btn.append(left, tag);
        btn.addEventListener("click", () => {
          closeRecentPopover();
          if (!isCur) ProjectStore.loadProjectById(p.id);
          else Utils.toast("✓ Questo rilievo è già aperto!");
        });
        box.appendChild(btn);
      });
    }
  }
  function renderProjectsList(filterQuery = "", opts = {}) {
    renderRecentFiles();
    const box = document.getElementById("projectsList"); if (!box) return;
    const rawList = ProjectStore.getProjectList();
    const curId = ProjectStore.getActiveProjId();
    const q = String(filterQuery || "").trim().toLowerCase();
    const list = rawList.filter(p => {
      if (!p || !p.data) return false;
      if (p.data.isDemo || p.id === "proj_demo" || p.id === "proj_guided_ephemeral") return false;
      if (!q) return true;
      const hay = [
        p.data.name || "",
        (p.data.site && p.data.site.prov) || "",
        (p.data.site && p.data.site.comune) || "",
        (p.data.site && p.data.site.indirizzo) || "",
        p.id || ""
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
    box.textContent = "";
    if (!list.length) {
      const d = document.createElement("div"); d.style.cssText = "font-size:11px;color:var(--text-dim);";
      d.textContent = q
        ? `Nessun rilievo corrisponde a "${filterQuery}".`
        : 'Nessun rilievo personale salvato ancora. Premi "💾 Salva nel browser" o "📂 Apri progetto".';
      box.appendChild(d); return;
    }
    for (const p of list) {
      const isCur = p.id === curId;
      const dt = p.updatedAt ? new Date(p.updatedAt).toLocaleString("it-IT", { day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit" }) : "";
      const nR = (p.data && p.data.rooms || []).length, nW = (p.data && p.data.walls || []).length;
      const row = document.createElement("div"); row.className = "layer-row";
      row.dataset.projId = p.id;
      row.dataset.projName = (p.data && p.data.name) || "Senza nome";
      if (isCur) row.style.cssText = "border-color:var(--accent);background:rgba(14,165,233,0.14);";
      const info = document.createElement("div");
      const b = document.createElement("b"); b.textContent = (p.data && p.data.name) || "Senza nome"; info.appendChild(b);
      if (isCur) { const sp = document.createElement("span"); sp.style.cssText="color:#38bdf8;font-size:9.5px;margin-left:4px;"; sp.textContent="(Attivo)"; info.appendChild(sp); }
      const sub = document.createElement("div"); sub.style.cssText="font-size:9.5px;color:var(--text-dim);"; sub.textContent=`${nR} vani • ${nW} muri • ${dt}`; info.appendChild(sub);
      const acts = document.createElement("div"); acts.style.cssText="display:flex;gap:4px;";
      const bOpen = document.createElement("button");
      bOpen.type = "button";
      bOpen.className = "btn sm primary btn-open-proj";
      bOpen.dataset.projId = p.id;
      bOpen.textContent = "Apri";
      bOpen.addEventListener("click", async () => {
        await ProjectStore.loadProjectById(p.id);
        closeModals();
        Plan2D.fitView();
        refreshModeLauncherStatus();
      });
      acts.appendChild(bOpen);
      const bDel = document.createElement("button");
      bDel.type = "button";
      bDel.className = "btn sm danger";
      bDel.setAttribute("aria-label", `Elimina ${(p.data && p.data.name) || "rilievo"}`);
      bDel.textContent = "🗑";
      bDel.addEventListener("click", async () => {
        await ProjectStore.deleteProjectById(p.id);
        refreshModeLauncherStatus();
      });
      acts.appendChild(bDel);
      row.append(info, acts); box.appendChild(row);
    }
  }
  return { isPaMode, switchTab, boot, isBootReady:()=>bootReady, closeModals, openProjectModal, setAppMode, openModeLauncher, getAppMode: () => appMode, closeWallPopover, closeToolsPopover, closeMorePopover, openMisuraCasa, closeFlyout, openParapetMenu, closeParapetMenu, applyParapetStyle, openObjectStyleMenu, closeObjectStyleMenu, applyObjectStyle, closeRecentPopover, renderRecentFiles, openCatalog, setCatSlideMode, toggleLayer, setLayerWeight, renderProjectsList, positionMiniMenu, selectCatalogFamily, insertCatalogVariant, editDimByMeta, editWallLengthInline, editOpeningDimsInline, editObjDimsInline, askInput, askDualInput, askConfirm, getActiveTab: () => activeTab };
})();


/* ============================================================================
   MODULE 10: WALK-THROUGH AR / LiDAR SCANNER (Procedura Separata)
   - Rilevamento camminando: pareti, porte, finestre, arredi
   - Arrotondamento rigoroso a ,0 oppure ,5 cm (step 0.05 m)
   - Supporta WebXR / Fotocamera posteriore + Simulazione Live guidata su PC
   ============================================================================ */
