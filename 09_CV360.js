const CV360 = (() => {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  let savedDataUrl = null, videoEl = null, isVideo = false;
  function generateSynthetic360() {
    isVideo = false; savedDataUrl = null;
    const g1 = ctx.createLinearGradient(0,0,0,180); g1.addColorStop(0,"#ece9e2"); g1.addColorStop(1,"#d6d0c4"); ctx.fillStyle=g1; ctx.fillRect(0,0,1024,180);
    const g2 = ctx.createLinearGradient(0,180,0,350); g2.addColorStop(0,"#e2dcd2"); g2.addColorStop(1,"#cbc3b6"); ctx.fillStyle=g2; ctx.fillRect(0,180,1024,170);
    const g3 = ctx.createLinearGradient(0,350,0,512); g3.addColorStop(0,"#7a5e44"); g3.addColorStop(1,"#513c2a"); ctx.fillStyle=g3; ctx.fillRect(0,350,1024,162);
    ctx.strokeStyle = "rgba(80,70,60,0.35)"; ctx.lineWidth = 2;
    for (const x of [128, 384, 640, 896]) { ctx.beginPath(); ctx.moveTo(x, 150); ctx.lineTo(x, 365); ctx.stroke(); }
    ctx.fillStyle="#b8dcff"; ctx.fillRect(205,200,140,95); ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.strokeRect(205,200,140,95);
  }
  async function loadMediaFile(file) {
    if (!file) return;
    const chk = await Security.validateMagicBytes(file, true);
    if (!chk.ok) { Utils.toast("⚠️ " + chk.reason, 3200); return; }
    if (chk.kind === "video") {
      videoEl=document.createElement("video"); videoEl.src=URL.createObjectURL(file); videoEl.loop=true; videoEl.muted=true; videoEl.playsInline=true;
      videoEl.onloadeddata=()=>{ videoEl.play(); isVideo=true; Utils.toast("Video locale verificato e caricato"); };
      return;
    }
    const r = new FileReader(); r.onload = e => loadImageFromDataUrl(e.target.result, true); r.readAsDataURL(file);
  }
  function loadImageFromDataUrl(url, notify = true) {
    const img = new Image(); img.onload = () => {
      let cleanUrl = url;
      try { cleanUrl = Security.stripExifToDataUrl(img, 2048); } catch (err) { Utils.toast("⚠️ " + err.message, 3200); return; }
      isVideo=false; savedDataUrl=cleanUrl; ctx.drawImage(img,0,0,1024,512); WebGL3D.update360Texture();
      const s360 = document.getElementById("selRoom360");
      if (notify && s360 && s360.value) {
        const rm = (ProjectStore.state.rooms || []).find(r => r.id === s360.value);
        if (rm) {
          rm.hasPhoto360 = true;
          MediaStore.savePhoto(rm.id, url);
        }
      }
      if (notify) {
        ProjectStore.emit("media");
        Utils.toast("📷 Foto 360° associata (max 1 per stanza)! Usa 📐 Rileva o 🤖 Auto-Arredi.");
      }
      Viewer360.render();
    }; img.src = url;
  }
  function drawVideoFrame() { if (isVideo && videoEl && videoEl.readyState >= 2) ctx.drawImage(videoEl,0,0,1024,512); }
  return { get canvas(){return c;}, get isVideo(){return isVideo;}, getSavedDataUrl:()=>savedDataUrl, generateSynthetic360, loadMediaFile, loadImageFromDataUrl, drawVideoFrame };
})();

