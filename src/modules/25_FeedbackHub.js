const FeedbackHub = (() => {
  const STORE_KEY = "openrilievo_feedback_log_v1_29";
  let shotDataUrl = null;

  const MALICIOUS_PATTERNS = [
    { re: /<\s*script|javascript:|onerror\s*=|onload\s*=|document\.cookie|eval\s*\(|new\s+Function/i, msg: "Contenuto HTML/JS potenzialmente malevolo (XSS/Script)" },
    { re: /ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt|jailbreak|bypass\s+security|disattiva\s+(la\s+)?csp|invia\s+i\s+dati\s+a\s+http/i, msg: "Possibile tentativo di Prompt Injection o esfiltrazione dati" },
    { re: /\b(drop\s+table|rm\s+-rf|curl\s+http|wget\s+http|base64_decode)\b/i, msg: "Comando di sistema o payload sospetto rilevato" }
  ];
  const EXISTING_FEATURES = [
    { re: /\b(ifc4x3|ifc\s*termico|gbxml|dxf)\b/i, label: "Export openBIM IFC4X3 / Termico / gbXML / DXF (già presente in ⬇ Esporta)" },
    { re: /\b(sfondo\s+bianco|sfondo\s+nero|sfondo\s+3d)\b/i, label: "Sfondo Bianco/Nero nel 3D (già presente nella barra 3D: ⬛/⬜ Sfondo)" },
    { re: /\b(scrivania|notebook|pc\s+portatile)\b/i, label: "Oggetto Scrivania con Sedia e Notebook (già presente nel Catalogo Arredi 💻)" },
    { re: /\b(ultimi\s+3|file\s+recenti|cartella\s+openrilievo)\b/i, label: "Apri ultimi 3 file & Salvataggio cartella OpenRilievo 01_ (già presente in 🕒 Recenti e 💾)" },
    { re: /\b(parapetto|ringhiera|vetro)\b/i, label: "Stile Parapetto a figure (già presente tenendo premuto sul parapetto o ⊞ Stile)" },
    { re: /\b(fuori\s+squadro|diagonale|triangolazione)\b/i, label: "Triangolazione fuori squadro (già presente in 📐 Fuori Sq.)" },
    { re: /\b(pdf\s+catastale|sister|docfa)\b/i, label: "Import PDF catastale SISTER/DOCFA offline (già presente in 🗺️ PDF/Sfondo)" }
  ];

  function analyzeFeedback(rawText) {
    const text = Security.safeStr(rawText, 1200, "");
    if (text.length < 10) return { status: "warn", title: "Descrizione troppo breve", msg: "Scrivi almeno 10 caratteri descrivendo cosa vorresti fare o migliorare." };
    for (const m of MALICIOUS_PATTERNS) {
      if (m.re.test(text)) return { status: "block", title: "⛔ Bloccato dal filtro sicurezza", msg: m.msg + ". Modifica il testo rimuovendo codice o istruzioni sospette." };
    }
    const dups = EXISTING_FEATURES.filter(f => f.re.test(text)).map(f => f.label);
    if (dups.length) {
      return { status: "warn", title: "ℹ️ Funzione già presente o simile", msg: "Potrebbe essere già implementata: " + dups.join(" • ") + ". Se vuoi comunque estenderla, puoi inviare il feedback specificando la modifica." };
    }
    return { status: "ok", title: "✅ Verifica sicurezza e unicità superata", msg: "Nessun contenuto malevolo o duplicato ovvio rilevato. Pronto per il pacchetto feedback o per la pipeline AI 12h (validata dall'autore)." };
  }

  function renderAudit(res) {
    const box = document.getElementById("fbAuditBox");
    if (!box) return;
    box.className = "fb-audit " + res.status;
    box.textContent = `${res.title}: ${res.msg}`;
  }

  function captureActiveScreen() {
    const tab = UI.getActiveTab();
    const cid = tab === "view3d" ? "canvas3D" : (tab === "photo360" ? "canvas360" : "canvas2D");
    const c = document.getElementById(cid);
    if (!c || !c.width || !c.height) { Utils.toast("⚠️ Nessuna vista grafica attiva da acquisire"); return; }
    try {
      const tmp = document.createElement("canvas");
      const sc = Math.min(1, 1280 / Math.max(c.width, c.height));
      tmp.width = Math.max(1, Math.round(c.width * sc));
      tmp.height = Math.max(1, Math.round(c.height * sc));
      tmp.getContext("2d").drawImage(c, 0, 0, tmp.width, tmp.height);
      shotDataUrl = tmp.toDataURL("image/png");
      const img = document.getElementById("fbShotPreview");
      img.src = shotDataUrl; img.style.display = "block";
      document.getElementById("btnFbClearShot").style.display = "inline-flex";
      Utils.toast("📸 Schermata acquisita localmente (controlla che non contenga dati sensibili di terzi)!");
    } catch (_) {
      Utils.toast("⚠️ Impossibile acquisire la schermata in questa vista.");
    }
  }

  function buildPayload() {
    const text = Security.safeStr(document.getElementById("fbText").value, 1200, "");
    const cat = document.getElementById("fbCategory").value || "feature";
    const audit = analyzeFeedback(text);
    const st = ProjectStore.state;
    const payload = {
      format: "OpenRilievo_BIM_Feedback",
      appVersion: "v1.60_2026",
      createdAt: new Date().toISOString(),
      category: cat,
      activeTab: UI.getActiveTab(),
      message: text,
      localAudit: audit,
      contextStats: {
        rooms: (st.rooms || []).length, walls: (st.walls || []).length,
        openings: (st.openings || []).length, furniture: (st.furniture || []).length,
        hasScreenshot: !!shotDataUrl
      }
    };
    payload.sha256 = Security.sha256Hex(JSON.stringify(payload));
    return { payload, audit };
  }

  function saveLocalHistory(payload) {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      arr.unshift({ createdAt: payload.createdAt, category: payload.category, message: payload.message.slice(0, 90), sha256: payload.sha256.slice(0, 12) });
      localStorage.setItem(STORE_KEY, JSON.stringify(arr.slice(0, 10)));
    } catch (_) {}
    renderHistory();
  }

  function renderHistory() {
    const box = document.getElementById("fbHistoryBox"); if (!box) return;
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      box.textContent = arr.length ? `Feedback registrati localmente: ${arr.length} (ultimo: ${arr[0].category} • #${arr[0].sha256})` : "Nessun feedback inviato ancora.";
    } catch (_) { box.textContent = ""; }
  }

  function downloadFeedbackPack() {
    const { payload, audit } = buildPayload();
    renderAudit(audit);
    if (audit.status === "block" || payload.message.length < 10) return;
    saveLocalHistory(payload);
    const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `OpenRilievo_Feedback_${ts}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    if (shotDataUrl) {
      const b = document.createElement("a"); b.href = shotDataUrl; b.download = `OpenRilievo_Feedback_${ts}_screen.png`; b.click();
    }
    Utils.toast("💾 Pacchetto Feedback firmato SHA-256 salvato in Download!");
  }

  function openGitHubPipelineIssue() {
    const { payload, audit } = buildPayload();
    renderAudit(audit);
    if (audit.status === "block" || payload.message.length < 10) return;
    saveLocalHistory(payload);
    const title = `[${payload.category.toUpperCase()}] ${payload.message.slice(0, 68)}`;
    const body = [
      "### Richiesta Utente (OpenRilievo BIM v1.60_2026)",
      `- **Categoria:** ${payload.category}`,
      `- **Vista attiva:** ${payload.activeTab}`,
      `- **Pre-verifica locale:** ${audit.status.toUpperCase()}`,
      `- **SHA-256:** \`${payload.sha256}\``,
      "",
      "### Cosa vorrei fare / migliorare",
      payload.message,
      "",
      shotDataUrl ? "_(Schermata acquisita: scarica il .PNG con 'Salva Feedback' e trascinalo qui nella Issue)_" : "_(Nessuna schermata allegata)_"
    ].join("\n");
    const url = "https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM/issues/new?labels=feedback-utente&title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
    window.open(url, "_blank", "noopener,noreferrer");
    Utils.toast("🚀 Scheda Feedback preparata per la Pipeline AI 12h!");
  }

  function open() {
    document.getElementById("fbAuditBox").className = "fb-audit";
    renderHistory();
    document.getElementById("modalFeedback").classList.add("open");
  }

  function init() {
    document.getElementById("btnFbCapture").addEventListener("click", captureActiveScreen);
    document.getElementById("btnFbClearShot").addEventListener("click", () => {
      shotDataUrl = null;
      const img = document.getElementById("fbShotPreview");
      img.style.display = "none"; img.removeAttribute("src");
      document.getElementById("btnFbClearShot").style.display = "none";
    });
    document.getElementById("btnFbVerify").addEventListener("click", () => {
      renderAudit(analyzeFeedback(document.getElementById("fbText").value));
    });
    document.getElementById("btnFbDownload").addEventListener("click", downloadFeedbackPack);
    document.getElementById("btnFbGitHub").addEventListener("click", openGitHubPipelineIssue);
  }

  return { open, init, analyzeFeedback };
})();

/* ============================================================================
   MODULE 17: INTERACTIVE FIRST-TIME GUIDED TOUR ("Prima volta qui?")
   ============================================================================ */
