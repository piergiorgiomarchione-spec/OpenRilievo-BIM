const CV360 = (() => {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  let savedDataUrl = null, videoEl = null, isVideo = false, loadToken = 0, activeContextKey = "";

  function currentContextKey() {
    const pid = (typeof ProjectStore !== "undefined" && ProjectStore.getActiveProjId) ? ProjectStore.getActiveProjId() : "proj";
    const fid = (typeof ProjectStore !== "undefined" && ProjectStore.state && ProjectStore.state.activeFloorId) ? ProjectStore.state.activeFloorId : "fl_0";
    const s360 = (typeof document !== "undefined") ? document.getElementById("selRoom360") : null;
    const rid = (s360 && s360.value) ? s360.value : "";
    return `${pid}__${fid}__${rid}`;
  }

  let videoUrl=null;
  function releaseVideo(){
    if(videoEl){
      videoEl.onloadeddata=videoEl.onerror=null;
      try{videoEl.pause();videoEl.removeAttribute("src");videoEl.load()}catch{}
      videoEl=null;
    }
    if(videoUrl)URL.revokeObjectURL(videoUrl);
    videoUrl=null;isVideo=false;
  }
  function generateSynthetic360() {
    isVideo = false; savedDataUrl = null;
    releaseVideo();
    const g1 = ctx.createLinearGradient(0,0,0,180); g1.addColorStop(0,"#ece9e2"); g1.addColorStop(1,"#d6d0c4"); ctx.fillStyle=g1; ctx.fillRect(0,0,1024,180);
    const g2 = ctx.createLinearGradient(0,180,0,350); g2.addColorStop(0,"#e2dcd2"); g2.addColorStop(1,"#cbc3b6"); ctx.fillStyle=g2; ctx.fillRect(0,180,1024,170);
    const g3 = ctx.createLinearGradient(0,350,0,512); g3.addColorStop(0,"#7a5e44"); g3.addColorStop(1,"#513c2a"); ctx.fillStyle=g3; ctx.fillRect(0,350,1024,162);
    ctx.strokeStyle = "rgba(80,70,60,0.35)"; ctx.lineWidth = 2;
    for (const x of [128, 384, 640, 896]) { ctx.beginPath(); ctx.moveTo(x, 150); ctx.lineTo(x, 365); ctx.stroke(); }
    ctx.fillStyle="#b8dcff"; ctx.fillRect(205,200,140,95); ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.strokeRect(205,200,140,95);
    if (typeof WebGL3D !== "undefined" && WebGL3D.update360Texture) { try { WebGL3D.update360Texture(); } catch (_) {} }
  }

  function resetForContext() {
    loadToken++;
    activeContextKey = currentContextKey();
    generateSynthetic360();
    if (typeof Viewer360 !== "undefined" && Viewer360.render) { try { Viewer360.render(); } catch (_) {} }
    return loadToken;
  }

  async function loadMediaFile(file) {
    if (!file) return;
    const myTok = ++loadToken;
    const chk = await Security.validateMagicBytes(file, true);
    if (myTok !== loadToken) return;
    if (!chk.ok) { Utils.toast("⚠️ " + chk.reason, 3200); return; }
    if (chk.kind === "video") {
      releaseVideo();savedDataUrl=null;
      const v=videoEl=document.createElement("video");
      v.loop=true;v.muted=true;v.playsInline=true;
      v.onerror=()=>{if(videoEl===v){releaseVideo();Utils.toast("Video non leggibile.")}};
      v.onloadeddata=async()=>{if(myTok!==loadToken||videoEl!==v)return;
        try{await v.play();if(v!==videoEl)return;isVideo=true;window.dispatchEvent(new Event("or-video-start"));Utils.toast("Video locale caricato")}
        catch{if(v===videoEl){releaseVideo();Utils.toast("Riproduzione video non disponibile.")}}
      };
      v.src=videoUrl=URL.createObjectURL(file);
      return;
    }
    const r = new FileReader();
    r.onerror=()=>{if(myTok===loadToken)Utils.toast("Impossibile leggere la foto.")};
    r.onload = e => { if (myTok === loadToken) loadImageFromDataUrl(e.target.result, true, myTok); };
    r.readAsDataURL(file);
  }

  function loadImageFromDataUrl(url, notify = true, explicitToken = null) {
    const myTok = explicitToken !== null ? explicitToken : (++loadToken);
    const snapProjId = (typeof ProjectStore !== "undefined" && ProjectStore.getActiveProjId) ? ProjectStore.getActiveProjId() : "proj";
    const snapFloorId = (typeof ProjectStore !== "undefined" && ProjectStore.state && ProjectStore.state.activeFloorId) ? ProjectStore.state.activeFloorId : "fl_0";
    const s360AtStart = (typeof document !== "undefined") ? document.getElementById("selRoom360") : null;
    const snapRoomId = (s360AtStart && s360AtStart.value) ? s360AtStart.value : "";

    const img = new Image();
    img.onerror=()=>{if(myTok===loadToken)Utils.toast("Immagine non leggibile. Seleziona JPG o PNG.")};
    img.onload = async () => {
      if (myTok !== loadToken) return;
      if (typeof ProjectStore !== "undefined" && ProjectStore.getActiveProjId && ProjectStore.getActiveProjId() !== snapProjId) return;
      let cleanUrl = null;
      try { cleanUrl = notify ? Security.stripExifToDataUrl(img, 2048) : url; } catch (err) { Utils.toast("⚠️ " + err.message, 3200); return; }
      if (myTok !== loadToken) return;
      releaseVideo();
      savedDataUrl = cleanUrl;
      activeContextKey = `${snapProjId}__${snapFloorId}__${snapRoomId}`;
      ctx.drawImage(img, 0, 0, 1024, 512);
      if (typeof WebGL3D !== "undefined" && WebGL3D.update360Texture) { try { WebGL3D.update360Texture(); } catch (_) {} }
      if (notify && snapRoomId) {
        const rm = (ProjectStore.state.rooms || []).find(r => r.id === snapRoomId);
        if (rm) {
          const saveRes = await MediaStore.savePhoto(rm.id, cleanUrl, { projectId: snapProjId, floorId: snapFloorId });
          if (myTok !== loadToken) return;
          if (!saveRes || !saveRes.ok) {
            rm.hasPhoto360 = false;
            Utils.toast("⚠️ Errore salvataggio foto 360°: " + ((saveRes && saveRes.error) || "archivio non scrivibile"), 3600);
            return;
          }
          rm.hasPhoto360 = true;
        }
      }
      if (notify) {
        ProjectStore.emit("media");
        Utils.toast("📷 Foto 360° ricodificata (senza EXIF) e verificata! Usa Rileva o verifica gli arredi.");
      }
      if (typeof Viewer360 !== "undefined" && Viewer360.render) Viewer360.render();
    };
    img.src = url;
  }
  function drawVideoFrame() { if (isVideo && videoEl && videoEl.readyState >= 2) ctx.drawImage(videoEl,0,0,1024,512); }
  return {
    get canvas(){return c;}, get isVideo(){return isVideo;},
    getSavedDataUrl:()=>savedDataUrl,
    getLoadToken:()=>loadToken,
    getActiveContextKey:()=>activeContextKey,
    resetForContext, generateSynthetic360, loadMediaFile, loadImageFromDataUrl, drawVideoFrame
  };
})();
