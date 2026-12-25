const FeedbackHub = (() => {
  const STORE_KEY = "openrilievo_feedback_log_v1_29";
  const CONTACT_EMAIL = "piergiorgiomarchione@gmail.com";
  let shotDataUrl = null;
  let fbRec = null;
  let fbListening = false;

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
    { re: /\b(pdf\s+catastale|sister|docfa)\b/i, label: "Import PDF catastale offline (già presente in 🗺️ PDF/Sfondo)" }
  ];

  function analyzeFeedback(rawText) {
    const text = Security.safeStr(rawText, 1200, "");
    if (text.length < 10) return { status: "warn", title: "Descrizione troppo breve", msg: "Scrivi o detta almeno 10 caratteri descrivendo il problema o il miglioramento." };
    for (const m of MALICIOUS_PATTERNS) {
      if (m.re.test(text)) return { status: "block", title: "⛔ Bloccato dal filtro sicurezza", msg: m.msg + ". Modifica il testo rimuovendo codice o istruzioni sospette." };
    }
    const dups = EXISTING_FEATURES.filter(f => f.re.test(text)).map(f => f.label);
    if (dups.length) {
      return { status: "warn", title: "ℹ️ Funzione già presente o simile", msg: "Potrebbe essere già implementata: " + dups.join(" • ") + ". Se vuoi comunque estenderla o segnalare un difetto, invia pure la segnalazione." };
    }
    return { status: "ok", title: "✅ Controllo locale superato", msg: "Pronto per l'invio via Email, GitHub o pacchetto locale (.JSON/.PNG). Ogni segnalazione viene verificata dall'autore con test automatici prima del rilascio." };
  }

  function renderAudit(res) {
    const box = document.getElementById("fbAuditBox");
    if (!box) return;
    box.className = "fb-audit " + res.status;
    box.textContent = `${res.title}: ${res.msg}`;
  }

  function stopDictation() {
    fbListening = false;
    if (fbRec) { try { fbRec.stop(); } catch (_) {} }
    const btn = document.getElementById("btnFbDictate");
    if (btn) { btn.classList.remove("listening"); btn.textContent = "🎤 Detta nota"; }
  }

  async function toggleDictation() {
    if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) { Utils.toast("🏛️ Modalità PA attiva: dettatura vocale cloud bloccata. Digita la nota localmente.", 3800); return; }
    if (fbListening) { stopDictation(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      Utils.toast("ℹ️ Dettatura browser non disponibile: usa il microfono della tastiera del telefono o scrivi nel riquadro.", 3400);
      const ta = document.getElementById("fbText"); if (ta) ta.focus();
      return;
    }
    try {
      if(!await UI.askConfirm('Dettatura','Il servizio vocale del dispositivo può inviare audio a terzi. Avviare la dettatura?','Avvia'))return;
      if(UI.isPaMode()||!document.getElementById('modalFeedback').classList.contains('open'))return;
      fbRec = new SR();
      fbRec.lang = AppLocale.speechLang();
      fbRec.continuous = false;
      fbRec.interimResults = false;
      fbRec.onstart = () => {
        fbListening = true;
        const btn = document.getElementById("btnFbDictate");
        if (btn) { btn.classList.add("listening"); btn.textContent = "⏹ Ferma dettatura"; }
        Utils.toast("🎤 In ascolto (IT): detta il problema o la proposta...", 2400);
      };
      fbRec.onresult = (ev) => {
        const chunk = Array.from(ev.results || []).map(r => (r[0] && r[0].transcript) || "").join(" ").trim();
        if (chunk) {
          const ta = document.getElementById("fbText");
          if (ta) {
            const cur = ta.value.trim();
            ta.value = (cur ? cur + " " + chunk : chunk).slice(0, 1200);
            renderAudit(analyzeFeedback(ta.value));
          }
          Utils.toast("✅ Nota vocale trascritta nel testo (controlla prima di inviare).");
        }
      };
      fbRec.onerror = () => {
        stopDictation();
        Utils.toast("⚠️ Microfono non autorizzato o offline: puoi sempre scrivere o usare la tastiera vocale.", 3000);
      };
      fbRec.onend = () => stopDictation();
      fbRec.start();
    } catch (_) {
      stopDictation();
      Utils.toast("⚠️ Impossibile avviare il microfono su questo browser.");
    }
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
      Utils.toast("📸 Schermata acquisita localmente (controlla che non contenga dati personali di terzi)!");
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
      appVersion: "v__OR_VERSION__",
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
    if(shotDataUrl)payload.screenshotDataUrlSha256=Security.sha256Hex(shotDataUrl);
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
      box.textContent = arr.length ? `Segnalazioni preparate localmente: ${arr.length} (ultima: ${arr[0].category} • #${arr[0].sha256})` : "Nessuna segnalazione preparata ancora.";
    } catch (_) { box.textContent = ""; }
  }

  function downloadScreenshotOnly() {
    if (!shotDataUrl) return;
    const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const b = document.createElement("a"); b.href = shotDataUrl; b.download = `OpenRilievo_Feedback_${ts}_screen.png`; b.click();
  }

  function downloadFeedbackPack() {
    const { payload, audit } = buildPayload();
    renderAudit(audit);
    if (audit.status === "block" || payload.message.length < 10) return;
    saveLocalHistory(payload);
    const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `OpenRilievo_Feedback_${ts}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    if (shotDataUrl) downloadScreenshotOnly();
    Utils.toast("💾 Pacchetto segnalazione firmato SHA-256 salvato in Download!");
  }

  function sendFeedbackEmail() {
    if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) { Utils.toast("🏛️ Modalità PA attiva: invio email esterno disattivato. Salva il pacchetto locale (.JSON/.PNG).", 4000); return; }
    const { payload, audit } = buildPayload();
    renderAudit(audit);
    if (audit.status === "block" || payload.message.length < 10) return;
    saveLocalHistory(payload);
    if (shotDataUrl) downloadScreenshotOnly();
    const subject = `[OpenRilievo v__OR_VERSION__ · ${payload.category.toUpperCase()}] ${payload.message.slice(0, 64)}`;
    const body = [
      "Segnalazione utente — OpenRilievo BIM v__OR_VERSION__",
      `Categoria: ${payload.category}`,
      `Vista attiva: ${payload.activeTab}`,
      `Contesto modello: ${payload.contextStats.rooms} vani, ${payload.contextStats.walls} muri, ${payload.contextStats.openings} aperture`,
      `Impronta SHA-256: ${payload.sha256}`,
      "",
      "Descrizione / proposta:",
      payload.message,
      "",
      shotDataUrl ? "NOTA: ho salvato lo screenshot PNG in Download — lo allego a questa email." : "(Nessuna schermata allegata)"
    ].join("\n");
    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
    Utils.toast(shotDataUrl ? "✉️ Email pronta! Allega il PNG appena salvato in Download." : "✉️ Email precompilata pronta nel tuo client di posta.");
  }

  function openGitHubPipelineIssue() {
    if (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode()) { Utils.toast("🏛️ Modalità PA attiva: apertura GitHub esterna disattivata. Salva il pacchetto locale (.JSON/.PNG).", 4000); return; }
    const { payload, audit } = buildPayload();
    renderAudit(audit);
    if (audit.status === "block" || payload.message.length < 10) return;
    saveLocalHistory(payload);
    if (shotDataUrl) downloadScreenshotOnly();
    const title = `[${payload.category.toUpperCase()}] ${payload.message.slice(0, 68)}`;
    const body = [
      "### Segnalazione Utente (OpenRilievo BIM v__OR_VERSION__)",
      `- **Categoria:** ${payload.category}`,
      `- **Vista attiva:** ${payload.activeTab}`,
      `- **Contesto modello:** ${payload.contextStats.rooms} vani, ${payload.contextStats.walls} muri, ${payload.contextStats.openings} aperture`,
      `- **Pre-verifica locale:** ${audit.status.toUpperCase()}`,
      `- **SHA-256:** \`${payload.sha256}\``,
      "",
      "### Problema riscontrato o funzione richiesta",
      payload.message,
      "",
      shotDataUrl ? "_(Schermata PNG salvata in Download: trascinala qui dentro prima di inviare la Issue)_" : "_(Nessuna schermata allegata)_"
    ].join("\n");
    const labels = encodeURIComponent(`feedback-utente,${payload.category}`);
    const url = `https://github.com/piergiorgiomarchione-spec/OpenRilievo-BIM/issues/new?labels=${labels}&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    Utils.toast("🚀 Scheda pronta su GitHub (verifica dell'autore + test automatici)!");
  }

  function open() {
    stopDictation();
    document.getElementById("fbAuditBox").className = "fb-audit";
    renderHistory();
    document.getElementById("modalFeedback").classList.add("open");
  }

  function init() {
    const qBtn = document.getElementById("btnFeedbackQuick");
    if (qBtn) qBtn.addEventListener("click", open);
    document.getElementById("btnFbCapture").addEventListener("click", captureActiveScreen);
    const dBtn = document.getElementById("btnFbDictate");
    if (dBtn) dBtn.addEventListener("click", toggleDictation);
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
    const eBtn = document.getElementById("btnFbEmail");
    if (eBtn) eBtn.addEventListener("click", sendFeedbackEmail);
    document.getElementById("btnFbGitHub").addEventListener("click", openGitHubPipelineIssue);
  }

  return { open, init, stopDictation, analyzeFeedback, toggleDictation, sendFeedbackEmail };
})();
