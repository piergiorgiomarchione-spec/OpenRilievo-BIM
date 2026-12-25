"use strict";

/* ============================================================================
   MODULE 0: SECURITY, ANTI-XSS, SCHEMA VALIDATION, MEDIA MAGIC BYTES & SHA-256
   ============================================================================ */

// Explicit international mode. Do not infer cadastral jurisdiction from device locale.
const AppLocale = (() => {
  const key = "or.appLanguage";
  let lang = "it";
  try {
    const mode = new URLSearchParams(location.search).get("lang");
    const remembered = localStorage.getItem(key);
    lang = mode === "en" || mode === "it" ? mode : remembered === "en" ? "en" : "it";
    if (mode === "en" || mode === "it") localStorage.setItem(key, lang);
  } catch (_) {}
  const originals = new WeakMap();
  const isEnglish = () => lang === "en";
  const choose = (it, en) => isEnglish() ? en : it;
  const speechLang = () => choose("it-IT", "en-GB");
  // Translate only declared UI chrome; project values and BIM identifiers remain untouched.
  const labels = {
    "#btnVoiceBar":"🎤 Commands", "#btnExportModal span":"Export", "#btnMoreMenu span":"More", "#btnFeedbackQuick":"💬 Feedback",
    "#morePopover .mp-head span":"Tools & options", "#btnGuideModal":"❓ Guide", "#btnFirstTimeTour":"👋 8-step guide",
    "#btnRecentFiles":"🕒 Recent", "#btnResetHints":"💡 Reset hints", "#btnMisuraCasaTop":"🏠 Home measurements",
    "[data-tab=schedules] span":"Schedules", "[data-tab=photo360] span":"360 photos", "#data20 span":"Project data",
    "#dockbbMic > span:last-child":"Voice", "#bbMic > span:last-child":"Voice",
    "#modeLauncher .ml-v3-head em":"Welcome", "#btnLaunchBasic b":"BASIC survey", "#btnLaunchBasic h2":"Measure your home",
    "#btnLaunchBasic p":"Rooms, areas and quantities", "#btnLaunchExpert b":"EXPERT survey", "#btnLaunchExpert p":"Layers, DXF and IFC models",
    "#modeLauncher .mlStart":"Start →", "#btnLauncherResume":"Resume last", "#btnLauncherImport":"Import", "#btnLauncherGuided4x3":"Guided room",
    "#modalExport h3":"Export", "#cad19 strong":"Configure DXF", "#cad19 span":"Layers and dimensions · 1:100",
    "#ifc20 strong":"IFC model", "#ifc20 span":"Choose from 3 formats ›", "#gb20 span":"6.01 or 7.03 ›",
    "#pdf20 strong":"PDF sheet", "#pdf20 span":"Floor plan and schedules", "#png20 strong":"HD image", "#png20 span":"Current view",
    "#obj20 strong":"3D model", "#obj20 span":"Geometry", "#pack20 strong":"Save project", "#pack20 span":"Simple or complete",
    "#ifcSet20 h4":"Export IFC", "#gbSet20 h4":"Export gbXML", "#modalExport .back20":"← All formats",
    "#modalVoiceConsent h3":"🔒 Offline / public-sector mode — Voice recognition",
    "#modalVoiceConsent [data-or-click=closeModals6]":"⌨️ Use offline text only", "#btnEnableCloudVoice":"🎤 Enable Web Speech (session)", "#btnWhisperOffline":"🎙 Whisper offline (optional)",
    "#fbModalTitle":"💬 Report a problem or suggest a feature", "#btnFbCapture":"📸 Screenshot", "#btnFbDictate":"🎤 Dictate note",
    "#btnFbClearShot":"🗑 Remove image", "label[for=fbText]":"Write or dictate a problem or request (max. 1,200 characters)",
    "#btnFbVerify":"🔍 Check", "#btnFbEmail":"✉️ Send email", "#btnFbDownload":"💾 .JSON/.PNG",
    "#fbCategory option[value=bug]":"🐛 Problem / Bug", "#fbCategory option[value=feature]":"✨ Feature / Idea", "#fbCategory option[value=ui]":"🎨 Interface improvement", "#fbCategory option[value=catalog]":"🛋️ New catalogue object"
  };
  const aria = {
    "#btnVoiceBar":"Open CAD commands (type offline; browser dictation may use an external service)",
    "#btnMicToggle":"Start or stop microphone (English Web Speech)", "#cmdInput":"Type or dictate a CAD command", "#btnCmdExec":"Run command",
    "#btnCmdUndo":"Undo command", "#btnCmdClose":"Close command bar", "#btnFbDictate":"Dictate an English feedback note",
    "#modalExport":"BIM, CAD and render export", "#modalVoiceConsent":"Consent to voice dictation"
  };
  function apply() {
    if (typeof document === "undefined" || !document.documentElement?.dataset) return;
    document.documentElement.dataset.orLang = lang;
    const doc = document.getElementById("doc20");
    if (doc) { doc.hidden = isEnglish(); doc.disabled = isEnglish(); if (isEnglish()) doc.setAttribute("aria-hidden", "true"); else doc.removeAttribute("aria-hidden"); }
    for (const [selector,en] of Object.entries(labels)) {
      for (const el of document.querySelectorAll(selector)) {
        // Replace text nodes only; preserve icons, close buttons and handlers.
        if (!originals.has(el)) originals.set(el, [...el.childNodes].filter(n => n.nodeType === 3).map(n => [n,n.textContent]));
        const ns = originals.get(el);
        if (!ns.length) continue;
        ns.forEach(([n,it],i) => { n.textContent = isEnglish() ? i === 0 ? en : "" : it; });
        el.lang = lang;
      }
    }
    for (const [selector,en] of Object.entries(aria)) for (const el of document.querySelectorAll(selector)) {
      for (const attr of ["aria-label","title"]) {
        const saved="orOriginal"+(attr==="title"?"Title":"Aria");
        if (!Object.hasOwn(el.dataset,saved)) el.dataset[saved]=el.getAttribute(attr)??"";
        const value=isEnglish()?en:el.dataset[saved]; if(value)el.setAttribute(attr,value);else el.removeAttribute(attr);
      }
    }
    const chipText={start:"Project data",prefill:"Italian municipality …",prefill2:"Owner …",prefill3:"Front door on 1.1",run2:"🧱 Wall 4.50 m",run3:"📐 Room 1 3×5.50",run4:"🚪 Door 80×210 on 1.1",run5:"🪟 Window 100×150 on 1.2",run6:"⏻ 2 switches on 1.3",run7:"💡 2 ceiling lights 50cm",run8:"↕ Height 3m",run9:"Parquet flooring",run10:"Ceramic flooring",run11:"Marble flooring",run12:"📍 Municipality Rome (IT)",run13:"🛋️ Sofa 3 seats",run14:"❄️ Split 12k BTU",run15:"♨️ Radiator 10 sections on 1.2"};
    for(const chip of document.querySelectorAll("#cmdChips .cmd-chip[data-or-click]")){
      if(!Object.hasOwn(chip.dataset,"orItalian"))chip.dataset.orItalian=chip.textContent;
      const en=chipText[chip.dataset.orClick]||"Terracotta flooring";
      chip.textContent=choose(chip.dataset.orItalian,en);
      // The Italian municipalities database is not an international address lookup.
      if(["prefill","run12"].includes(chip.dataset.orClick))chip.hidden=isEnglish();
    }
    const input=document.getElementById("cmdInput");
    if(input)input.placeholder=choose("Es: Disegna stanza 1 4x3 | Aggiungi finestra 140x160 su parete 1.1", "E.g. Create room 4 by 3 metres | Add window 140x160 on wall 1.1");
    const note=document.getElementById("orVoiceNotice");
    if(note)note.textContent=choose("La dettatura del browser può usare servizi esterni. Testo e Whisper opzionale sono locali.","English CAD commands. Metric units. Typing and optional Whisper are local; browser dictation may use external services.");
    const consent=document.getElementById("orVoiceConsentText");
    if(consent) {
      if(!originals.has(consent))originals.set(consent,consent.innerHTML);
      consent.innerHTML=choose(originals.get(consent),"For your privacy, the Web Speech microphone is <b>off by default</b>. Browsers may send audio to external cloud services. <br><br>Use the <b>100% offline text command bar</b>, the optional local Whisper add-on, or enable Web Speech for this session only. Uncertain speech stays editable; no geometry is changed.");
    }
    const feedback=document.getElementById("orFeedbackPrivacy");
    if(feedback) {
      if(!originals.has(feedback)) originals.set(feedback,feedback.innerHTML);
      feedback.innerHTML=choose(originals.get(feedback),"<b>Local processing, no automatic sending:</b> the app does not send anything by itself. Take a screenshot, type or dictate a note (dictation may use browser/device services), then choose whether to send it by email, GitHub or save it locally.");
    }
    const textarea=document.getElementById("fbText");
    if(textarea)textarea.placeholder=choose("Es: Nel 3D vorrei poter... oppure: Su questa parete la quota...","E.g. In the 3D view I would like to… or This wall dimension…");
    for (const sel of document.querySelectorAll("[data-or-language]")) sel.value=lang;
  }
  function set(value) {
    if(value!=="en"&&value!=="it")return;
    if(value===lang)return;
    // Stop any dictation started under the previous locale; require fresh consent.
    if(typeof VoiceCmd!=="undefined")VoiceCmd.disableCloudVoice();
    for(const d of document.querySelectorAll("dialog[data-docfa][open]"))d.close();
    lang=value; try{localStorage.setItem(key,lang);}catch(_){}
    try {const u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(null,"",u.href);}catch(_){}
    apply();
    if(typeof SurveyFlow!=="undefined"&&document.getElementById("cmdBar")?.classList.contains("open"))SurveyFlow.chips();
  }
  function init() {
    apply();
    for(const sel of document.querySelectorAll("[data-or-language]"))sel.addEventListener("change",()=>set(sel.value));
  }
  return {isEnglish,choose,speechLang,apply,set,init};
})();
