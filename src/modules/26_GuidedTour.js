const GuidedTour = (() => {
  const STEPS = [
    {
      sel: ".tabs",
      title: "1. Vista DEMO in 2D e 3D",
      body: "Benvenuto! Questa è la planimetria <b>DEMO</b> completa (Soggiorno, Studio, Camera, Cucina, Bagno e Balcone). Usa i tab in alto per passare tra <b>Plan 2D</b>, <b>🧊 3D</b>, <b>📷 +Foto 360</b> e <b>📊 Abachi</b>."
    },
    {
      sel: ".left-dock",
      title: "2. Disegna Muri, Infissi, Cucina e Impianti",
      body: "Dalla barra laterale puoi tracciare <b>Muri</b> (anche a polilinea chiusa) o inserire <b>Infissi</b>, <b>Arredi</b> (inclusa la Cucina), <b>Impianti</b> e <b>Sicurezza Antincendio</b>. Tocca qualsiasi oggetto sul disegno per ruotarlo o cambiarne lo <b>Stile</b>."
    },
    {
      sel: "#btnBgPlanModal",
      title: "3. Importa PDF Catastale o DXF",
      body: "Hai già una planimetria? Tocca <b>🗺️ PDF/Sfondo</b> (o <b>📐 +DXF</b>), calibra con <b>📏 Calibra 2Pt</b> e usa i pulsanti in sequenza: <b>🧱 Genera Muri</b> → <b>🚪 Genera Aperture</b> → <b>🏷️ Rileva Vani</b>."
    },
    {
      sel: "#btnNewSurvey",
      title: "4. Inizia un Rilievo da Zero",
      body: "Quando sei pronto per il tuo rilievo reale, premi <b>🆕 Nuovo</b> per azzerare il foglio oppure <b>⚡ Vano Rapido</b> per creare stanze inserendo larghezza, profondità e altezza."
    },
    {
      sel: "#btnExportModal",
      title: "5. Verifica RAI ed Esporta in OpenBIM",
      body: "Controlla superfici, volumi e <b>RAI 1/8</b> in <b>📊 Abachi</b>, poi premi <b>⬇ Esporta</b> per scaricare <b>IFC4X3</b>, <b>gbXML</b>, <b>DXF</b> o la <b>Tavola PDF</b> — tutto 100% offline."
    }
  ];
  let idx = 0, active = false;

  function renderStep() {
    const ov = document.getElementById("tourOverlay");
    const sp = document.getElementById("tourSpotlight");
    const cd = document.getElementById("tourCard");
    if (!active) {
      if (ov) ov.classList.remove("open");
      if (cd) cd.classList.remove("open");
      if (sp) sp.style.display = "none";
      return;
    }
    const step = STEPS[idx];
    if (ov) ov.classList.add("open");
    if (cd) cd.classList.add("open");
    document.getElementById("tourStepBadge").textContent = `Passo ${idx + 1} / ${STEPS.length}`;
    document.getElementById("tourTitle").textContent = step.title;
    document.getElementById("tourBody").innerHTML = step.body;
    document.getElementById("btnTourPrev").disabled = (idx === 0);
    document.getElementById("btnTourNext").textContent = (idx === STEPS.length - 1) ? "✅ Fine Tour" : "Avanti →";

    const target = document.querySelector(step.sel);
    if (target && sp) {
      const r = target.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        sp.style.display = "block";
        sp.style.left = Math.max(2, r.left - 4) + "px";
        sp.style.top = Math.max(2, r.top - 4) + "px";
        sp.style.width = (r.width + 8) + "px";
        sp.style.height = (r.height + 8) + "px";
      } else {
        sp.style.display = "none";
      }
    } else if (sp) {
      sp.style.display = "none";
    }
  }

  function start() {
    idx = 0; active = true;
    renderStep();
  }
  function close() {
    active = false;
    renderStep();
  }
  function init() {
    const bPrev = document.getElementById("btnTourPrev");
    const bNext = document.getElementById("btnTourNext");
    const bClose = document.getElementById("btnTourClose");
    const ov = document.getElementById("tourOverlay");
    if (bPrev) bPrev.addEventListener("click", () => { if (idx > 0) { idx--; renderStep(); } });
    if (bNext) bNext.addEventListener("click", () => { if (idx < STEPS.length - 1) { idx++; renderStep(); } else close(); });
    if (bClose) bClose.addEventListener("click", close);
    if (ov) ov.addEventListener("click", close);
    window.addEventListener("resize", () => { if (active) renderStep(); });
  }
  return { init, start, close };
})();

