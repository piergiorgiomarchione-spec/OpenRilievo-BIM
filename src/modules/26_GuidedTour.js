const GuidedTour = (() => {
  const HINTS_KEY = "openrilievo_seen_hints_v108";
  const STEPS = [
    { sel: "#btnBasicActRoom, #btnQuickRoom, #bbRoom", title: "1. Crea il vano (stanza 4 × 3 m)", body: "Parti dalla stanza temporanea <b>4,00 × 3,00 m</b> (H = 2,70 m). Il tour usa una prova temporanea: nessun rilievo personale viene modificato." },
    { sel: "#canvas2D", title: "2. Misura una parete", body: "Tocca una parete o la sua quota in 2D per leggere e regolare la lunghezza reale (<b>4,00 m</b> / <b>3,00 m</b>)." },
    { sel: "#cmdBar, #btnVoiceBar, #btnBasicActOpening", title: "3. Aggiungi una finestra (120 × 150 cm)", body: "Esegui il comando già predisposto per aggiungere una finestra <b>120 × 150 cm</b> sulla parete <b>1.2</b>. Nessun microfono viene attivato automaticamente." },
    { sel: "#btnBasicActQty, [data-tab='schedules']", title: "4. Leggi le quantità", body: "Il pavimento resta di <b>12,00 m²</b>, il foro finestra misura <b>1,80 m²</b> e le pareti nette scendono a <b>36,00 m²</b>." },
    { sel: "#btnPassa3D, [data-tab='view3d']", title: "5. Controlla in 3D", body: "Passa alla vista 3D per verificare volumi, aperture e quote, poi torna alla pianta 2D." },
    { sel: "#btnProjectModal, #btnExportModal", title: "6. Salva e ritrova una copia", body: "Usa <b>💾 Progetti</b> → <b>Salva una copia… (.ZIP)</b> per conservare dati e foto in un file portabile riapribile sul dispositivo o in una cartella scelta da te." }
  ];
  let idx = 0, active = false, lastFocused = null;
  function renderStep() {
    const ov = document.getElementById("tourOverlay"), sp = document.getElementById("tourSpotlight"), cd = document.getElementById("tourCard");
    if (!active) {
      if (ov) ov.classList.remove("open");
      if (cd) cd.classList.remove("open");
      if (sp) sp.style.display = "none";
      if (lastFocused && typeof lastFocused.focus === "function" && document.contains(lastFocused)) { try { lastFocused.focus(); } catch (_) {} }
      lastFocused = null; return;
    }
    const step = STEPS[idx];
    if (ov) ov.classList.add("open");
    if (cd) cd.classList.add("open");
    const bdg = document.getElementById("tourStepBadge"); if (bdg) bdg.textContent = `Guida rapida · ${idx + 1} / ${STEPS.length}`;
    const ttl = document.getElementById("tourTitle"); if (ttl) ttl.textContent = step.title;
    const bdy = document.getElementById("tourBody"); if (bdy) bdy.innerHTML = step.body;
    const bPrev = document.getElementById("btnTourPrev"), bNext = document.getElementById("btnTourNext"), bReal = document.getElementById("btnTourStartReal");
    if (bPrev) bPrev.disabled = (idx === 0);
    if (bNext) bNext.textContent = (idx === STEPS.length - 1) ? "Resta nella prova" : "Avanti →";
    if (bReal) bReal.style.display = (idx === STEPS.length - 1) ? "inline-flex" : "none";
    let target = null;
    for (const s of String(step.sel || "").split(",").map(x => x.trim())) {
      const el = document.querySelector(s);
      if (el) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) { target = el; break; } }
    }
    if (target && sp) {
      const r = target.getBoundingClientRect();
      sp.style.display = "block"; sp.style.left = Math.max(2, r.left - 4) + "px"; sp.style.top = Math.max(2, r.top - 4) + "px";
      sp.style.width = (r.width + 8) + "px"; sp.style.height = (r.height + 8) + "px";
    } else if (sp) sp.style.display = "none";
  }
  function start(opts = {}) {
    lastFocused = document.activeElement;
    if (opts.useGuidedSandbox !== false && typeof ControlManage !== "undefined" && ControlManage.startGuidedRoom4x3) ControlManage.startGuidedRoom4x3();
    idx = 0; active = true; renderStep();
  }
  function close() { active = false; renderStep(); }
  function finishAndStartOwnSurvey() {
    close();
    if (typeof ProjectStore !== "undefined" && ProjectStore.resetEmptyImmediate) {
      ProjectStore.resetEmptyImmediate({ roomHeight: 2.70, northDeg: 0 });
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      Utils.toast("✨ Foglio vuoto pronto per il tuo rilievo.", 3200);
    }
  }
  function getSeenHints() { try { return JSON.parse(localStorage.getItem(HINTS_KEY) || "{}"); } catch (_) { return {}; } }
  function showFeatureHint(featureKey, message) {
    if (!featureKey || !message) return false;
    const seen = getSeenHints();
    if (seen[featureKey]) return false;
    seen[featureKey] = Date.now();
    try { localStorage.setItem(HINTS_KEY, JSON.stringify(seen)); } catch (_) {}
    Utils.toast(`💡 ${message}`, 4200);
    return true;
  }
  function resetFeatureHints() {
    try { localStorage.removeItem(HINTS_KEY); } catch (_) {}
    Utils.toast("💡 Suggerimenti contestuali riattivati per ogni funzione.", 3400);
  }
  function init() {
    const bPrev = document.getElementById("btnTourPrev"), bNext = document.getElementById("btnTourNext"), bClose = document.getElementById("btnTourClose"), bReal = document.getElementById("btnTourStartReal"), ov = document.getElementById("tourOverlay");
    if (bPrev) bPrev.addEventListener("click", () => { if (idx > 0) { idx--; renderStep(); } });
    if (bNext) bNext.addEventListener("click", () => { if (idx < STEPS.length - 1) { idx++; renderStep(); } else close(); });
    if (bClose) bClose.addEventListener("click", close);
    if (bReal) bReal.addEventListener("click", finishAndStartOwnSurvey);
    if (ov) ov.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (!active) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" && idx < STEPS.length - 1) { idx++; renderStep(); }
      else if (e.key === "ArrowLeft" && idx > 0) { idx--; renderStep(); }
    });
    window.addEventListener("resize", () => { if (active) renderStep(); });
  }
  return { init, start, close, finishAndStartOwnSurvey, showFeatureHint, resetFeatureHints, getStepCount: () => STEPS.length };
})();
