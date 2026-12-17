const WallPhoto = (() => {
  const canvas = document.getElementById("wallPhotoCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let wallId = null, wallL = 4.0, wallH = 2.70;
  const cm=x=>Math.round(x*100)/100;
  let detector=null,seeking=false;
  let srcImg = null, rectCanvas = null, stage = "empty";
  let photoSavedToStore = false, origDataUrl = null, loadSeq = 0;
  function resetPhoto() {
    loadSeq++; photoSavedToStore = false; origDataUrl = null;
    srcImg = null; rectCanvas = null; detector=null; seeking=false; stage = "empty"; items = [];
    document.getElementById("chkWpKeepOrig").checked = false;
    document.getElementById("wpSavedCount").textContent = "";
  }
  let corners = [{x:0.12,y:0.12},{x:0.88,y:0.12},{x:0.88,y:0.88},{x:0.12,y:0.88}];
  let dragCornerIdx = -1, boxStart = null, boxCur = null, dragItem = null, aspectWarnMsg = "";
  let items = [];
  let viewRect = { x: 0, y: 0, w: 300, h: 200 };

  // COMPLETE REGISTRY OF ALL CENSUSED BIM ELEMENTS IN OpenRilievo_BIM (Grouped by Category)
  // Anything NOT in this censused registry (e.g. coat racks, decorative frames, clutter) is ignored/discarded!
  const WP_GROUPS = [
    { group: "🚪 Infissi & Aperture", items: [
      { id: "door",           lbl: "Porta Interna",        mode: "box", col: "#f59e0b", fill: "rgba(245,158,11,0.26)", defW: 0.80, defH: 2.10, defZ: 0.00, cat: "opening" },
      { id: "door_entrance",  lbl: "Porta Ingresso",       mode: "box", col: "#d97706", fill: "rgba(217,119,6,0.28)",  defW: 0.90, defH: 2.10, defZ: 0.00, cat: "opening" },
      { id: "door_slide",     lbl: "Porta Scorrevole",     mode: "box", col: "#f59e0b", fill: "rgba(245,158,11,0.24)", defW: 0.80, defH: 2.10, defZ: 0.00, cat: "opening" },
      { id: "window",         lbl: "Finestra",             mode: "box", col: "#38bdf8", fill: "rgba(56,189,248,0.28)", defW: 1.20, defH: 1.40, defZ: 1.00, cat: "opening" },
      { id: "window_vas",     lbl: "Finestra Vasistas",    mode: "box", col: "#38bdf8", fill: "rgba(56,189,248,0.26)", defW: 0.80, defH: 0.70, defZ: 1.60, cat: "opening" },
      { id: "french_door",    lbl: "Porta-Finestra (PF)",  mode: "box", col: "#0ea5e9", fill: "rgba(14,165,233,0.28)", defW: 1.20, defH: 2.20, defZ: 0.00, cat: "opening" },
      { id: "aperture",       lbl: "Apertura Libera",      mode: "box", col: "#a855f7", fill: "rgba(168,85,247,0.26)", defW: 1.20, defH: 2.20, defZ: 0.00, cat: "opening" },
      { id: "aperture_arch",  lbl: "Apertura ad Arco",     mode: "box", col: "#c084fc", fill: "rgba(192,132,252,0.26)",defW: 1.20, defH: 2.20, defZ: 0.00, cat: "opening" }
    ]},
    { group: "💡 Elettrico, Punto Luce & Punto Presa", items: [
      { id: "wall_sconce",    lbl: "Punto Luce Parete",    mode: "pt",  col: "#facc15", fill: "rgba(250,204,21,0.32)", defW: 0.14, defH: 0.20, defZ: 2.10, cat: "mep" },
      { id: "switch",         lbl: "Interruttore / Placca",mode: "pt",  col: "#eab308", fill: "rgba(234,179,8,0.32)",  defW: 0.12, defH: 0.08, defZ: 1.10, cat: "mep" },
      { id: "outlet_503",     lbl: "Punto Presa 503",      mode: "pt",  col: "#f97316", fill: "rgba(249,115,22,0.32)", defW: 0.12, defH: 0.08, defZ: 0.30, cat: "mep" },
      { id: "outlet_504",     lbl: "Punto Presa 504",      mode: "pt",  col: "#fb923c", fill: "rgba(251,146,60,0.32)", defW: 0.15, defH: 0.08, defZ: 0.30, cat: "mep" },
      { id: "outlet_505",     lbl: "Punto Presa 505",      mode: "pt",  col: "#ea580c", fill: "rgba(234,88,12,0.32)",  defW: 0.18, defH: 0.08, defZ: 0.30, cat: "mep" },
      { id: "outlet_circ",    lbl: "Punto Presa Circol.",  mode: "pt",  col: "#fdba74", fill: "rgba(253,186,116,0.32)",defW: 0.08, defH: 0.08, defZ: 0.30, cat: "mep" },
      { id: "panel",          lbl: "Quadro Elettrico",     mode: "box", col: "#ea580c", fill: "rgba(234,88,12,0.28)",  defW: 0.28, defH: 0.18, defZ: 1.50, cat: "mep" }
    ]},
    { group: "♨️ Termico, Clima, Idraulico & Gas", items: [
      { id: "fancoil",        lbl: "Fancoil",              mode: "box", col: "#3b82f6", fill: "rgba(59,130,246,0.28)", defW: 0.90, defH: 0.55, defZ: 0.10, cat: "mep" },
      { id: "ac_split",       lbl: "Clima Split",          mode: "box", col: "#38bdf8", fill: "rgba(56,189,248,0.28)", defW: 0.85, defH: 0.28, defZ: 2.20, cat: "mep" },
      { id: "radiator",       lbl: "Termosifone Allum.",   mode: "box", col: "#60a5fa", fill: "rgba(96,165,250,0.28)", defW: 0.80, defH: 0.60, defZ: 0.15, cat: "mep" },
      { id: "rad_ghisa",      lbl: "Termosifone Ghisa",    mode: "box", col: "#93c5fd", fill: "rgba(147,197,253,0.28)",defW: 0.80, defH: 0.68, defZ: 0.15, cat: "mep" },
      { id: "rad_termoarredo",lbl: "Termoarredo Bagno",    mode: "box", col: "#2563eb", fill: "rgba(37,99,235,0.28)",  defW: 0.50, defH: 1.20, defZ: 0.90, cat: "mep" },
      { id: "caldaia",        lbl: "Caldaia (Int/Est)",    mode: "box", col: "#ca8a04", fill: "rgba(202,138,4,0.28)",  defW: 0.44, defH: 0.74, defZ: 1.30, cat: "mep" },
      { id: "scaldabagno_el", lbl: "Scaldabagno El.",      mode: "box", col: "#0284c7", fill: "rgba(2,132,199,0.28)",  defW: 0.45, defH: 0.75, defZ: 1.40, cat: "mep" },
      { id: "scaldaacqua_pdc",lbl: "Scaldaacqua PdC",      mode: "box", col: "#0369a1", fill: "rgba(3,105,161,0.28)",  defW: 0.54, defH: 1.45, defZ: 0.60, cat: "mep" },
      { id: "gas",            lbl: "Valvola / Attacco Gas",mode: "pt",  col: "#facc15", fill: "rgba(250,204,21,0.32)", defW: 0.14, defH: 0.14, defZ: 0.90, cat: "mep" }
    ]},
    { group: "🧯 Sicurezza Antincendio", items: [
      { id: "ext_polv",       lbl: "Estintore",            mode: "pt",  col: "#ef4444", fill: "rgba(239,68,68,0.30)",  defW: 0.22, defH: 0.58, defZ: 0.90, cat: "mep" },
      { id: "idrante_45",     lbl: "Idrante UNI 45",       mode: "box", col: "#dc2626", fill: "rgba(220,38,38,0.28)",  defW: 0.55, defH: 0.65, defZ: 0.80, cat: "mep" },
      { id: "naspo",          lbl: "Naspo Antincendio",    mode: "box", col: "#b91c1c", fill: "rgba(185,28,28,0.28)",  defW: 0.60, defH: 0.60, defZ: 0.85, cat: "mep" },
      { id: "pulsante_em",    lbl: "Pulsante Emergenza",   mode: "pt",  col: "#ef4444", fill: "rgba(239,68,68,0.32)",  defW: 0.14, defH: 0.14, defZ: 1.25, cat: "mep" },
      { id: "sirena",         lbl: "Sirena Allarme",       mode: "pt",  col: "#f97316", fill: "rgba(249,115,22,0.32)", defW: 0.22, defH: 0.16, defZ: 2.35, cat: "mep" },
      { id: "ril_gas",        lbl: "Rilevatore Gas",       mode: "pt",  col: "#eab308", fill: "rgba(234,179,8,0.32)",  defW: 0.14, defH: 0.12, defZ: 2.30, cat: "mep" },
      { id: "luce_em",        lbl: "Luce Emergenza/Uscita",mode: "pt",  col: "#22c55e", fill: "rgba(34,197,94,0.32)",  defW: 0.32, defH: 0.14, defZ: 2.30, cat: "mep" },
      { id: "cassetta_ps",    lbl: "Cassetta Pronto S.",   mode: "pt",  col: "#16a34a", fill: "rgba(22,163,74,0.32)",  defW: 0.36, defH: 0.28, defZ: 1.50, cat: "mep" }
    ]},
    { group: "🛋️ Arredi & Sanitari a Parete", items: [
      { id: "wardrobe",       lbl: "Armadio",              mode: "box", col: "#22c55e", fill: "rgba(34,197,94,0.24)",  defW: 1.10, defH: 2.20, defZ: 0.00, cat: "furniture", P: 0.60 },
      { id: "kitchen",        lbl: "Cucina Lineare",       mode: "box", col: "#10b981", fill: "rgba(16,185,129,0.24)", defW: 1.80, defH: 0.90, defZ: 0.00, cat: "furniture", P: 0.60 },
      { id: "tv_unit",        lbl: "Mobile TV",            mode: "box", col: "#14b8a6", fill: "rgba(20,184,166,0.24)", defW: 1.60, defH: 1.25, defZ: 0.00, cat: "furniture", P: 0.45 },
      { id: "bed",            lbl: "Letto",                mode: "box", col: "#34d399", fill: "rgba(52,211,153,0.24)", defW: 1.70, defH: 0.55, defZ: 0.00, cat: "furniture", P: 2.05 },
      { id: "table",          lbl: "Tavolo a Parete",      mode: "box", col: "#86efac", fill: "rgba(134,239,172,0.24)",defW: 1.40, defH: 0.75, defZ: 0.00, cat: "furniture", P: 0.90 },
      { id: "wc",             lbl: "W.C.",                 mode: "box", col: "#06b6d4", fill: "rgba(6,182,212,0.26)",  defW: 0.38, defH: 0.45, defZ: 0.00, cat: "furniture", P: 0.54 },
      { id: "bidet",          lbl: "Bidet",                mode: "box", col: "#22d3ee", fill: "rgba(34,211,238,0.26)", defW: 0.37, defH: 0.42, defZ: 0.00, cat: "furniture", P: 0.54 },
      { id: "sink",           lbl: "Lavabo",               mode: "box", col: "#67e8f9", fill: "rgba(103,232,249,0.26)",defW: 0.65, defH: 0.85, defZ: 0.00, cat: "furniture", P: 0.48 },
      { id: "shower",         lbl: "Doccia (Box)",         mode: "box", col: "#0ea5e9", fill: "rgba(14,165,233,0.24)", defW: 0.90, defH: 2.05, defZ: 0.00, cat: "furniture", P: 0.90 },
      { id: "plant",          lbl: "Pianta",               mode: "box", col: "#16a34a", fill: "rgba(22,163,74,0.24)",  defW: 0.48, defH: 1.38, defZ: 0.00, cat: "furniture", P: 0.48 }
    ]},
    { group: "⬛ Strutture", items: [
      { id: "pillar",         lbl: "Pilastro",             mode: "box", col: "#94a3b8", fill: "rgba(148,163,184,0.32)",defW: 0.30, defH: 2.70, defZ: 0.00, cat: "column", P: 0.30 },
      { id: "column_round",   lbl: "Colonna",              mode: "box", col: "#cbd5e1", fill: "rgba(203,213,225,0.32)",defW: 0.30, defH: 2.70, defZ: 0.00, cat: "column", P: 0.30 }
    ]}
  ];
  const KIND_META = {};
  for (const g of WP_GROUPS) for (const it of g.items) KIND_META[it.id] = it;

  function buildKindSelect(selEl, selectedId) {
    selEl.textContent = "";
    for (const g of WP_GROUPS) {
      const og = document.createElement("optgroup"); og.label = g.group;
      for (const it of g.items) {
        const o = document.createElement("option"); o.value = it.id;
        o.textContent = it.lbl + (it.mode === "box" ? " (box)" : " (tap)");
        if (it.id === selectedId) o.selected = true;
        og.appendChild(o);
      }
      selEl.appendChild(og);
    }
  }

  function open(wid) {
    const w = ProjectStore.getWallById(wid);
    if (!w) return Utils.toast("Seleziona prima una parete!");
    resetPhoto(); wallId = w.id; renderSavedWallPhotosBadge();
    wallL = +Utils.wallVec(w).len.toFixed(2);
    wallH = +(w.height || ProjectStore.state.roomHeight).toFixed(2);
    syncControls();
    document.getElementById("wpModalTitle").innerHTML = `📷 Foto Parete ${Security.escHtml(w.wallCode || "")} (${wallL.toFixed(2)} × ${wallH.toFixed(2)} m) <button class="btn sm" onclick="WallPhoto.close()">✕</button>`;
    document.getElementById("modalWallPhoto").classList.add("open");
    requestAnimationFrame(() => { resize(); render(); });
  }
  async function close(force = false) {
    if (!force && rectCanvas && !photoSavedToStore && typeof UI !== "undefined" && UI.askConfirm) {
      const wantSave = await UI.askConfirm(
        "📷 Foto raddrizzata non salvata",
        "Vuoi conservare la foto raddrizzata nell'archivio locale prima di chiudere? (Gli oggetti BIM confermati restano nel modello anche se scarti la foto.)",
        "Salva e chiudi",
        false, "Scarta foto"
      );
      if (wantSave == null || (wantSave && !(await saveRectifiedToArchive())?.ok)) return;
    }
    resetPhoto(); wallId = null; document.getElementById("modalWallPhoto").classList.remove("open");
  }
  async function saveRectifiedToArchive() {
    if (!rectCanvas || !wallId) return Utils.toast("⚠️ Raddrizza prima la parete!");
    const cleanUrl = rectCanvas.toDataURL("image/jpeg", 0.90);
    const incOrig = !!(document.getElementById("chkWpKeepOrig") && document.getElementById("chkWpKeepOrig").checked);
    const w = ProjectStore.getWallById(wallId);
    const lbl = w && w.wallCode ? `Prospetto Parete ${w.wallCode}` : "Prospetto Parete";
    const res = await MediaStore.saveWallPhoto({
      wallId: wallId, label: lbl, cleanDataUrl: cleanUrl,
      annotations: items.map(it => ({ kind: it.kind, dist: it.dist, z: it.z, width: it.width, height: it.height })),
      includeOriginal: incOrig, originalDataUrl: incOrig ? origDataUrl : null
    });
    if (res && res.ok) {
      photoSavedToStore = true;
      Utils.toast(res.mode === "memory" ? "Solo in memoria temporanea. Esporta la copia con foto prima di chiudere." : `💾 ${lbl} conservata (immagine di supporto, non misura certificata).`, 4000);
      renderSavedWallPhotosBadge();
    } else {
      Utils.toast("⚠️ Impossibile salvare la foto raddrizzata: " + (res && res.error || "spazio insufficiente"), 4000);
    }
    return res;
  }
  function exportRectifiedJPG() {
    if (!rectCanvas) return Utils.toast("⚠️ Raddrizza prima la parete!");
    const w = ProjectStore.getWallById(wallId);
    const tag = Security.sanitizeFileName((w && w.wallCode) ? `Parete_${w.wallCode}` : "Parete");
    const a = document.createElement("a");
    a.href = rectCanvas.toDataURL("image/jpeg", 0.92);
    a.download = `OpenRilievo_${tag}_raddrizzata.jpg`;
    document.body.appendChild(a); a.click(); a.remove();
    Utils.toast("⬇ Foto raddrizzata JPG scaricata (immagine di supporto, verifica sempre le misure).", 3600);
  }
  async function renderSavedWallPhotosBadge() {
    const el = document.getElementById("wpSavedCount");
    if (!el || !wallId || typeof MediaStore === "undefined" || !MediaStore.listWallPhotos) return;
    const requested = wallId;
    const list = await MediaStore.listWallPhotos(ProjectStore.getActiveProjId(), requested);
    if (wallId !== requested) return;
    el.textContent = list.length ? `📎 ${list.length} prospett${list.length === 1 ? "o" : "i"} salvat${list.length === 1 ? "o" : "i"} su questa parete` : "";
  }
  function resize() {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1, r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function solveLinear8(A, b) {
    const n = 8, M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      [M[col], M[piv]] = [M[piv], M[col]];
      const div = M[col][col] || 1e-12;
      for (let c = col; c <= n; c++) M[col][c] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const fac = M[r][col];
        for (let c = col; c <= n; c++) M[r][c] -= fac * M[col][c];
      }
    }
    return M.map(row => row[n]);
  }
  function computeHomography(dstPts, srcPts) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = dstPts[i], [x, y] = srcPts[i];
      A.push([u, v, 1, 0, 0, 0, -u*x, -v*x]); b.push(x);
      A.push([0, 0, 0, u, v, 1, -u*y, -v*y]); b.push(y);
    }
    const h = solveLinear8(A, b);
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }
  function rectifyWall() {
    if (!srcImg) return;
    if(!corners.every((a,i)=>{
      const b=corners[(i+1)%4],c=corners[(i+2)%4];
      return (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>.003;
    })||corners[0].x>=corners[1].x||corners[0].y>=corners[3].y)
      return Utils.toast('Controlla gli spigoli. Parti in alto a sinistra e segui il senso orario.');
    const outW = 640, outH = Utils.clamp(Math.round(outW * (wallH / Math.max(0.5, wallL))), 200, 520);
    const tmp = document.createElement("canvas"); tmp.width = srcImg.naturalWidth || srcImg.width; tmp.height = srcImg.naturalHeight || srcImg.height;
    const tctx = tmp.getContext("2d"); tctx.drawImage(srcImg, 0, 0, tmp.width, tmp.height);
    const srcData = tctx.getImageData(0, 0, tmp.width, tmp.height), sd = srcData.data, sw = tmp.width, sh = tmp.height;
    const H = computeHomography([[0,0],[1,0],[1,1],[0,1]], corners.map(c => [c.x * sw, c.y * sh]));
    photoSavedToStore = false;
    rectCanvas = document.createElement("canvas"); rectCanvas.width = outW; rectCanvas.height = outH;
    const rctx = rectCanvas.getContext("2d"), dstData = rctx.createImageData(outW, outH), dd = dstData.data;
    for (let y = 0; y < outH; y++) {
      const v = y / (outH - 1);
      for (let x = 0; x < outW; x++) {
        const u = x / (outW - 1);
        const den = H[6]*u + H[7]*v + H[8];
        const sx = Math.round((H[0]*u + H[1]*v + H[2]) / den);
        const sy = Math.round((H[3]*u + H[4]*v + H[5]) / den);
        const di = (y * outW + x) * 4;
        if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) {
          const si = (sy * sw + sx) * 4;
          dd[di] = sd[si]; dd[di+1] = sd[si+1]; dd[di+2] = sd[si+2]; dd[di+3] = 255;
        } else { dd[di] = 15; dd[di+1] = 23; dd[di+2] = 42; dd[di+3] = 255; }
      }
    }
    rctx.putImageData(dstData, 0, 0);
    detector=rectCanvas;
    const scale=Math.min(2048/Math.max(wallL,wallH),Math.max(640,sw)/wallL);
    const nx=Math.max(2,Math.round(wallL*scale)),ny=Math.max(2,Math.round(wallH*scale));
    rectCanvas=document.createElement('canvas');rectCanvas.width=nx;rectCanvas.height=ny;
    const hd=rectCanvas.getContext('2d'),buf=hd.createImageData(nx,ny),pix=buf.data;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const u=i/(nx-1),v=j/(ny-1),q=H[6]*u+H[7]*v+H[8];
      const x=Utils.clamp((H[0]*u+H[1]*v+H[2])/q,0,sw-1.001),y=Utils.clamp((H[3]*u+H[4]*v+H[5])/q,0,sh-1.001);
      const a=x%1,b=y%1,k=4*((y|0)*sw+(x|0)),l=k+4*sw,t=4*(j*nx+i);
      for(let c=0;c<3;c++)pix[t+c]=(1-b)*((1-a)*sd[k+c]+a*sd[k+c+4])+b*((1-a)*sd[l+c]+a*sd[l+c+4]);
      pix[t+3]=255;
    }
    hd.putImageData(buf,0,0);
    const topW = Math.hypot((corners[1].x - corners[0].x) * sw, (corners[1].y - corners[0].y) * sh);
    const botW = Math.hypot((corners[2].x - corners[3].x) * sw, (corners[2].y - corners[3].y) * sh);
    const lftH = Math.hypot((corners[3].x - corners[0].x) * sw, (corners[3].y - corners[0].y) * sh);
    const rgtH = Math.hypot((corners[2].x - corners[1].x) * sw, (corners[2].y - corners[1].y) * sh);
    const photoRatio = ((topW + botW) * 0.5) / Math.max(1, (lftH + rgtH) * 0.5);
    const wallRatio = wallL / Math.max(0.5, wallH);
    const ratioDiff = Math.abs(photoRatio - wallRatio) / Math.max(0.2, wallRatio);
    aspectWarnMsg = ratioDiff > 0.32
      ? `⚠️ La foto sembra più stretta/parziale rispetto alla parete (${wallL.toFixed(2)}×${wallH.toFixed(2)} m): se vedi l'immagine stirata, riposiziona i 4 angoli o riscatta frontalmente col grandangolo 0,5×.`
      : "";
    stage = "rectified";
    syncControls(); render();
    Utils.toast(aspectWarnMsg ? "⚠️ Parete raddrizzata: foto parziale rilevata (vedi avviso)" : "✨ Parete raddrizzata! Premi 🔍 Rileva Censiti o adatta i box con gli angoli.", 3400);
  }

  // 5-CHANNEL OFFLINE WALL COMPUTER VISION DETECTOR (STRICTLY CENSUSED BIM ELEMENTS ONLY!)
  //  CH1: Bright / Framed Openings (Porta, Finestra, Porta-Finestra)
  //  CH2: Fire Safety (Estintore, Idrante, Pulsante Emergenza, Luce Emergenza)
  //  CH3: Floor-Standing Solid Furniture (Armadio, Cucina, Mobile TV — scarta appendiabiti/clutter non censito!)
  //  CH4: Low Wall HVAC/Heating via Top-Ledge (Fancoil vs Termosifone)
  //  CH5: High-Res Small Wall Devices on clean plaster (Punto Presa 503, Interruttore, Quadro, Punto Luce, Clima Split)
  //  Non-censused objects (frames, coat racks, crosses, misc clutter) are explicitly ignored & discarded!
  function autoDetectOpenings() {
    seeking=false;
    if (stage !== "rectified") return;
    const input=detector||rectCanvas,W=input.width,H=input.height;
    const imgData = input.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const N = W * H;
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), L = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = imgData[i*4], g = imgData[i*4+1], b = imgData[i*4+2];
      R[i] = r; G[i] = g; B[i] = b; L[i] = 0.299*r + 0.587*g + 0.114*b;
    }
    const med = arr => { if (!arr.length) return 0; const s = [...arr].sort((a,b) => a - b); return s[s.length >> 1]; };

    // 1. Robust plaster baseline: brightest low-chroma pixels in upper 28% (never fooled by wood kitchen cabinets!)
    const uAll = [];
    for (let y = Math.floor(H * 0.02); y < Math.floor(H * 0.28); y += 2) {
      for (let x = Math.floor(W * 0.05); x < Math.floor(W * 0.95); x += 2) {
        const p = y * W + x, r = R[p], g = G[p], b = B[p], l = L[p];
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        uAll.push({ r, g, b, l, sat });
      }
    }
    uAll.sort((a, b) => a.l - b.l);
    const p60L = uAll.length ? uAll[Math.floor(uAll.length * 0.60)].l : 180;
    let plasterPts = uAll.filter(u => u.sat < 46 && u.l >= p60L);
    if (plasterPts.length < 40) plasterPts = uAll.slice(Math.floor(uAll.length * 0.65));
    const Rw = med(plasterPts.map(u => u.r)), Gw = med(plasterPts.map(u => u.g)), Bw = med(plasterPts.map(u => u.b));
    const Lw = 0.299 * Rw + 0.587 * Gw + 0.114 * Bw;

    // 2. Coarse 48x32 analysis grid
    const gx = 48, gy = 32, cw = W / gx, ch = H / gy;
    const mR = new Float32Array(gx * gy), mG = new Float32Array(gx * gy), mB = new Float32Array(gx * gy), mL = new Float32Array(gx * gy);
    const dL = new Float32Array(gx * gy), dLLoc = new Float32Array(gx * gy), cDist = new Float32Array(gx * gy);
    const warm = new Float32Array(gx * gy), redS = new Float32Array(gx * gy), greenS = new Float32Array(gx * gy);
    const edgeH = new Float32Array(gx * gy), edgeV = new Float32Array(gx * gy);
    for (let j = 0; j < gy; j++) {
      const y0 = Math.floor(j * ch), y1 = Math.max(y0 + 1, Math.floor((j + 1) * ch));
      for (let i = 0; i < gx; i++) {
        const x0 = Math.floor(i * cw), x1 = Math.max(x0 + 1, Math.floor((i + 1) * cw));
        let sr = 0, sg = 0, sb = 0, sl = 0, eh = 0, ev = 0, cnt = 0, ec = 0;
        for (let py = y0; py < y1; py++) {
          for (let px = x0; px < x1; px++) {
            const p = py * W + px;
            sr += R[p]; sg += G[p]; sb += B[p]; sl += L[p]; cnt++;
            if (py >= 1 && py < H - 1 && px >= 1 && px < W - 1) {
              eh += Math.abs(L[(py+1)*W+px] - L[(py-1)*W+px]);
              ev += Math.abs(L[py*W+(px+1)] - L[py*W+(px-1)]);
              ec++;
            }
          }
        }
        const k = j * gx + i, mr = sr / cnt, mg = sg / cnt, mb = sb / cnt, ml = sl / cnt;
        mR[k] = mr; mG[k] = mg; mB[k] = mb; mL[k] = ml;
        dL[k] = ml - Lw;
        cDist[k] = Math.hypot(mr - Rw, mg - Gw, mb - Bw);
        warm[k] = mr - mb;
        redS[k] = mr - Math.max(mg, mb);
        greenS[k] = mg - Math.max(mr, mb);
        edgeH[k] = ec ? (eh / ec) : 0;
        edgeV[k] = ec ? (ev / ec) : 0;
      }
    }

    const rowLw = new Float32Array(gy);
    for (let j = 0; j < gy; j++) {
      const neut = [];
      for (let i = 0; i < gx; i++) {
        const k = j * gx + i;
        if (Math.abs(mR[k] - mB[k]) < 34 && mL[k] > Lw - 30 && mL[k] < Lw + 42) neut.push(mL[k]);
      }
      rowLw[j] = neut.length >= 6 ? med(neut) : (j > 0 ? rowLw[j - 1] : Lw);
      for (let i = 0; i < gx; i++) dLLoc[j * gx + i] = mL[j * gx + i] - rowLw[j];
    }

    const connectedBoxes = (mask, wG, hG, minJ = 1) => {
      const vis = new Uint8Array(wG * hG), out = [];
      for (let j = minJ; j < hG; j++) {
        for (let i = 0; i < wG; i++) {
          const k0 = j * wG + i;
          if (!mask[k0] || vis[k0]) continue;
          const q = [k0]; vis[k0] = 1;
          let mnI = i, mxI = i, mnJ = j, mxJ = j, cells = 0;
          while (q.length) {
            const k = q.pop(), cj = Math.floor(k / wG), ci = k % wG;
            cells++;
            if (ci < mnI) mnI = ci; if (ci > mxI) mxI = ci;
            if (cj < mnJ) mnJ = cj; if (cj > mxJ) mxJ = cj;
            for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const ni = ci + di, nj = cj + dj;
              if (ni >= 0 && ni < wG && nj >= minJ && nj < hG) {
                const nk = nj * wG + ni;
                if (mask[nk] && !vis[nk]) { vis[nk] = 1; q.push(nk); }
              }
            }
          }
          out.push({ mnI, mxI, mnJ, mxJ, cells });
        }
      }
      return out;
    };

    const occupied = new Uint8Array(gx * gy);
    const markOcc = (j0, j1, i0, i1) => {
      for (let j = Math.max(0, j0); j <= Math.min(gy - 1, j1); j++)
        for (let i = Math.max(0, i0); i <= Math.min(gx - 1, i1); i++) occupied[j * gx + i] = 1;
    };

    items = items.filter(it => !it.isAuto);
    const foundList = [];
    const foundDoors = [];
    let hasKitchenWall = false;

    // CH0: FULL KITCHEN RUN OR LOW SOFA/FURNITURE BAND (z = 0..0.95m across >= 42% width)
    const jC0 = Math.max(1, Math.floor((1 - 1.08 / wallH) * gy));
    const jC1 = Math.min(gy - 3, Math.floor((1 - 0.72 / wallH) * gy));
    let bestCounter = null;
    for (let j = jC0; j <= jC1; j++) {
      let i = 0;
      while (i < gx) {
        if (edgeH[j * gx + i] > 6.5) {
          const sI = i;
          while (i < gx && (edgeH[j * gx + i] > 4.5 || (i + 1 < gx && edgeH[j * gx + i + 1] > 6.5))) i++;
          const eI = i - 1, spanFrac = (eI - sI + 1) / gx;
          if (spanFrac >= 0.42) {
            let lowC = 0, lowN = 0;
            for (let y = j + 1; y < gy - 1; y++) for (let x = sI; x <= eI; x++) { lowC += cDist[y * gx + x]; lowN++; }
            if (lowN && (lowC / lowN) > 28 && (!bestCounter || spanFrac > bestCounter.spanFrac)) {
              bestCounter = { j, sI, eI, spanFrac };
            }
          }
        } else i++;
      }
    }
    if (bestCounter) {
      const { j: cj, sI, eI } = bestCounter;
      // Distinguish Kitchen (has upper wall cabinets or strong dark oven/hood contrast) vs Sofa (soft cushions, no upper wall cabinets)
      const jU0 = Math.max(1, Math.floor((1 - 2.35 / wallH) * gy));
      const jU1 = Math.min(cj - 2, Math.floor((1 - 1.38 / wallH) * gy));
      let upperCabCols = 0;
      if (jU1 > jU0) {
        for (let i = sI; i <= eI; i++) {
          let cs = 0, cn = 0;
          for (let y = jU0; y <= jU1; y++) { cs += cDist[y * gx + i]; cn++; }
          if (cn && (cs / cn) > 36) upperCabCols++;
        }
      }
      const isRealKitchen = upperCabCols >= Math.floor((eI - sI + 1) * 0.45);
      const u0 = sI / gx, u1 = (eI + 1) / gx;
      const wM = cm(Utils.clamp((u1 - u0) * wallL, 1.20, wallL));
      const distM = cm(Utils.clamp(u0 * wallL, 0, Math.max(0, wallL - wM)));
      if (isRealKitchen) {
        hasKitchenWall = true;
        foundList.push({ kind: "kitchen", label: "Cucina Lineare (Auto)", dist: distM, z: 0, width: wM, height: 0.90, isAuto: true });
        markOcc(cj, gy - 1, sI, eI);
        if (jU1 > jU0) {
          for (let i = sI; i <= eI; i++) {
            let cs = 0, cn = 0;
            for (let y = jU0; y <= jU1; y++) { cs += cDist[y * gx + i]; cn++; }
            if (cn && (cs / cn) > 35) markOcc(jU0, jU1, i, i);
          }
        }
      }
    }

    // CH1: GLAZED OPENINGS (Finestra & Porta-Finestra: daylight, outdoor greenery foliage OR blue sky!)
    // Opposing jambs, lintel and glass cues, independent of wood colour.
    if(!hasKitchenWall && wallH>1.82){
      const px=W/wallL,py=H/wallH,edges=[],dx=Math.max(2,Math.round(px*.018));
      for(let x=dx;x<W-dx;x++){
        let votes=0,upper=0;
        for(let t=0;t<27;t++){
          const k=Math.floor(H-(.13+t*.061)*py)*W+x;
          if(Math.abs(L[k-dx]-L[k+dx])>20){votes++;if(t>=9)upper++}
        }
        if(votes>=21||upper>=16){
          const last=edges.at(-1);
          if(last && x-last.end<px*.05){last.end=x;if(votes>last.v){last.x=x;last.v=votes}}
          else edges.push({x,end:x,v:votes});
        }
      }
      for(const {x:a,v:va} of edges.slice(0,60)) for(const {x:b,v:vb} of edges.slice(0,60)){
        const width=(b-a)/px;
        if(width<.48||width>1.55||foundDoors.some(o=>o.dist<b/px&&o.dist+o.width>a/px))continue;
        let top=0,score=0,glass=0,handle=0,divider=0;
        for(let j=Math.max(dx,Math.floor(H-2.42*py));j<H-1.8*py;j+=2){
          let n=0;
          for(let t=2;t<29;t++){
            let k=j*W+Math.round(a+(b-a)*t/30);
            n+=Math.abs(L[k-dx*W]-L[k+dx*W])>23;
          }
          if(n>score){top=j;score=n}
        }
        const typical=width>=.60&&width<=1,partial=Math.min(va,vb)<21;
        if(score<(typical?17:19))continue;
        for(let j=2;j<29;j++)for(let i=3;i<27;i++){
          let k=Math.round(top+(H-top)*j/30)*W+Math.round(a+(b-a)*i/30);
          glass+=B[k]-R[k]>12||G[k]-Math.max(R[k],B[k])>8;
          if((i<=8||i>=22)&&j>=12&&j<=18&&L[k]<95&&L[k+Math.round(.075*py)*W]>L[k]+30)handle++;
        }
        for(let x=Math.round(a+.43*(b-a));x<a+.57*(b-a);x++){
          let hits=0;
          for(let t=2;t<18;t++){
            const k=Math.round(top+(H-top)*t/20)*W+x,side=dx*5;
            if(Math.abs(L[k+side]-L[k])>24&&Math.abs(L[k-side]-L[k])>24)hits++;
          }
          divider=Math.max(divider,hits);
        }
        if(glass>62)continue;
        const kind=divider>=13&&!handle?'french_door':'door';
        if(kind==='door'&&!handle&&(partial||width>1.19||width<.54))continue;
        const door={kind,partial,label:KIND_META[kind].lbl+' (Auto)',dist:cm(a/px),width:cm(width),height:cm((H-top)/py),z:0,isAuto:true};
        foundList.push(door);foundDoors.push(door);
        markOcc(Math.floor(top/ch),gy-1,Math.floor(a/cw),Math.floor(b/cw));
      }
    }
    const outMask = new Uint8Array(gx * gy);
    for (let j = 1; j < gy; j++) {
      for (let i = 0; i < gx; i++) {
        const k = j * gx + i;
        if (occupied[k]) continue;
        const isBright = dLLoc[k] > 28 && dL[k] > 22;
        const isFoliage = greenS[k] > 6.5 && mL[k] > 65;
        const isSky = (mB[k] - mR[k] > Math.max(8,Bw-Rw+5)) && mL[k] > 115;
        if (isBright || isFoliage || isSky) outMask[k] = 1;
      }
    }
    const outClosed = new Uint8Array(outMask);
    for (let j = 1; j < gy - 1; j++) {
      for (let i = 1; i < gx - 1; i++) {
        const k = j * gx + i;
        if (!outMask[k]) {
          if ((outMask[k-1] && outMask[k+1]) || (outMask[k-gx] && outMask[k+gx])) outClosed[k] = 1;
          else if (i >= 2 && i < gx - 2 && outMask[k-2] && outMask[k+2] && mL[k] > Lw - 10) outClosed[k] = 1;
        }
      }
    }
    for (const b of connectedBoxes(outClosed, gx, gy, 1)) {
      if (b.cells < 12) continue;
      const u0 = b.mnI / gx, u1 = (b.mxI + 1) / gx, v0 = b.mnJ / gy, v1 = (b.mxJ + 1) / gy;
      const rawW = cm((u1 - u0) * wallL);
      const topH = cm((1 - v0) * wallH);
      const botZ = cm(Math.max(0, (1 - v1) * wallH));
      const rawH = cm(topH - botZ);
      let maxG = -99, maxB = -99, maxDL = -99;
      for (let j = b.mnJ; j <= b.mxJ; j++) for (let i = b.mnI; i <= b.mxI; i++) {
        const k = j * gx + i;
        if (greenS[k] > maxG) maxG = greenS[k];
        if (mB[k] - mR[k] > maxB) maxB = mB[k] - mR[k];
        if (dLLoc[k] > maxDL) maxDL = dLLoc[k];
      }
      if (!(maxG > 9 || maxB > 12 || maxDL > 42)) continue;
      if (rawW < 0.45 || rawH < 0.55) continue;
      const wM = cm(Utils.clamp(rawW, 0.50, Math.min(2.60, wallL - 0.10)));
      const dist = cm(Utils.clamp(u0 * wallL, 0.05, Math.max(0.05, wallL - wM - 0.05)));
      if (botZ <= 0.30 && rawH >= 1.65) {
        const itPf = { kind: "french_door", label: KIND_META.french_door.lbl + " (Auto)", dist, z: 0, width: wM, height: cm(Utils.clamp(topH, 1.95, wallH - 0.05)), isAuto: true };
        foundList.push(itPf); foundDoors.push(itPf);
        markOcc(b.mnJ - 1, gy - 1, b.mnI - 1, b.mxI + 1);
      } else if (botZ >= 0.45 && rawH >= 0.55) {
        foundList.push({ kind: "window", label: KIND_META.window.lbl + " (Auto)", dist, z: botZ, width: wM, height: rawH, isAuto: true });
        markOcc(b.mnJ - 1, b.mxJ + 1, b.mnI - 1, b.mxI + 1);
      }
    }

    // CH2: FIRE SAFETY (STRICT v1.0.2 — richiede rosso antincendio RAL 3000 saturo, ignora legno/scrivanie/oggetti caldi!)
    const redMask = new Uint8Array(gx * gy);
    for (let k = gx; k < gx * gy; k++) {
      if (!occupied[k] && mR[k] > 142 && redS[k] > 64 && mG[k] < 95 && mB[k] < 95 && (mR[k] / Math.max(1, mG[k])) > 1.75) {
        redMask[k] = 1;
      }
    }
    for (const b of connectedBoxes(redMask, gx, gy, 1)) {
      const fill = b.cells / Math.max(1, (b.mxI - b.mnI + 1) * (b.mxJ - b.mnJ + 1));
      if (fill < 0.48) continue;
      const u0 = b.mnI / gx, u1 = (b.mxI + 1) / gx, v0 = b.mnJ / gy, v1 = (b.mxJ + 1) / gy;
      const wM = cm((u1 - u0) * wallL), hM = cm((v1 - v0) * wallH), zM = cm(Math.max(0, (1 - v1) * wallH));
      const cxM = cm((u0 + u1) / 2 * wallL), czM = cm(zM + hM / 2);
      if (b.cells >= 2 && wM >= 0.08 && wM <= 0.24 && hM >= 0.08 && hM <= 0.24 && zM >= 0.95 && zM <= 1.55) {
        foundList.push({ kind: "pulsante_em", label: "Pulsante Emergenza (Auto)", dist: cxM, z: czM, width: 0.14, height: 0.14, isAuto: true });
        markOcc(b.mnJ, b.mxJ, b.mnI, b.mxI);
      } else if (b.cells >= 5 && wM >= 0.14 && wM <= 0.38 && hM >= 0.38 && hM <= 0.78 && zM >= 0.05 && zM <= 1.25) {
        foundList.push({ kind: "ext_polv", label: "Estintore (Auto)", dist: cxM, z: czM, width: 0.22, height: 0.58, isAuto: true });
        markOcc(b.mnJ, b.mxJ, b.mnI, b.mxI);
      } else if (b.cells >= 10 && wM >= 0.42 && wM <= 0.78 && hM >= 0.42 && hM <= 0.80 && zM >= 0.55 && zM <= 1.50) {
        foundList.push({ kind: "idrante_45", label: "Idrante UNI 45 (Auto)", dist: cm(u0 * wallL), z: zM, width: wM, height: hM, isAuto: true });
        markOcc(b.mnJ, b.mxJ, b.mnI, b.mxI);
      }
    }

    // CH3: CLOSED WOOD DOORS (0.62..1.25m x 1.75..2.45m) & SOLID FLOOR-STANDING WARDROBES (> 1.25m)
    const darkMask = new Uint8Array(gx * gy);
    for (let k = gx; k < gx * gy; k++) if (!occupied[k] && dL[k] < -22 && warm[k] > 24 && cDist[k] > 32) darkMask[k] = 1;
    for (const b of connectedBoxes(darkMask, gx, gy, 1)) {
      if (b.cells < 14) continue;
      const u0 = b.mnI / gx, u1 = (b.mxI + 1) / gx, v0 = b.mnJ / gy, v1 = (b.mxJ + 1) / gy;
      const distM = cm(u0 * wallL), endM = cm(u1 * wallL);
      const wM = cm(endM - distM);
      const topH = cm((1 - v0) * wallH), zM = cm(Math.max(0, (1 - v1) * wallH));
      const fill = b.cells / Math.max(1, (b.mxI - b.mnI + 1) * (b.mxJ - b.mnJ + 1));
      if (zM <= 0.25 && fill >= 0.55) {
        if (wM >= 0.62 && wM <= 1.25 && topH >= 1.75 && topH <= 2.45) {
          const itDr = { kind: "door", label: KIND_META.door.lbl + " (Auto)", dist: Utils.clamp(distM, 0.05, Math.max(0.05, wallL - wM - 0.05)), z: 0, width: wM, height: cm(Utils.clamp(topH, 1.95, wallH - 0.05)), isAuto: true };
          foundList.push(itDr); foundDoors.push(itDr);
          markOcc(b.mnJ - 1, gy - 1, b.mnI - 1, b.mxI + 1);
        } else if (wM > 1.25 && topH >= 1.45 && b.mnJ>1 && b.mnI>0 && b.mxI<gx-1 && wM<.85*wallL) {
          foundList.push({ kind: "wardrobe", label: "Armadio (Auto)", dist: Utils.clamp(distM, 0, Math.max(0, wallL - wM)), z: 0, width: wM, height: cm(Utils.clamp(topH, 1.50, wallH - 0.05)), isAuto: true });
          markOcc(b.mnJ - 1, gy - 1, b.mnI, b.mxI);
        }
      }
    }

    // CH3b: OPEN DOORWAYS (v1.0.1: varchi porta aperti che scendono a pavimento con stipiti verticali e luce/ombra interna!)
    if (!hasKitchenWall) {
      const openMask = new Uint8Array(gx * gy);
      const jDoorTop = Math.max(1, Math.floor((1 - 2.38 / wallH) * gy));
      for (let j = jDoorTop; j < gy; j++) {
        for (let i = 1; i < gx - 1; i++) {
          const k = j * gx + i;
          if (!occupied[k] && (dLLoc[k] < -26 || (dL[k] < -32 && cDist[k] > 28))) openMask[k] = 1;
        }
      }
      for (const b of connectedBoxes(openMask, gx, gy, 1)) {
        if (b.cells < 24) continue;
        const u0 = b.mnI / gx, u1 = (b.mxI + 1) / gx, v0 = b.mnJ / gy, v1 = (b.mxJ + 1) / gy;
        const distM = cm(u0 * wallL), wM = cm((u1 - u0) * wallL);
        const topH = cm((1 - v0) * wallH), zM = cm(Math.max(0, (1 - v1) * wallH));
        const fill = b.cells / Math.max(1, (b.mxI - b.mnI + 1) * (b.mxJ - b.mnJ + 1));
        if (zM <= 0.18 && wM >= 0.65 && wM <= 1.22 && topH >= 1.82 && topH <= 2.40 && fill >= 0.50) {
          const itOp = { kind: "door", label: KIND_META.door.lbl + " (Auto)", dist: Utils.clamp(distM, 0.05, Math.max(0.05, wallL - wM - 0.05)), z: 0, width: wM, height: cm(Utils.clamp(topH, 1.95, wallH - 0.05)), isAuto: true };
          foundList.push(itOp); foundDoors.push(itOp);
          markOcc(b.mnJ - 1, gy - 1, b.mnI - 1, b.mxI + 1);
        }
      }
    }

    // CH4: LOW WALL-MOUNTED HVAC (STRICT v1.0.1 — richiede lamelle verticali nette e tinta chiara/neutra; ignora letti, divani, sedie e pavimenti!)
    if (!hasKitchenWall) {
      const jL0 = Math.max(1, Math.floor((1 - 0.98 / wallH) * gy));
      const jL1 = Math.min(gy - 2, Math.floor((1 - 0.42 / wallH) * gy));
      let bestHvac = null;
      for (let j = jL0; j <= jL1; j++) {
        let i = 1;
        while (i < gx - 1) {
          const k = j * gx + i;
          if (!occupied[k] && (edgeV[k] > 14.5 || (edgeH[k] > 11.0 && dL[k] > -18))) {
            const sI = i;
            while (i < gx - 1 && !occupied[j * gx + i] && (edgeV[j * gx + i] > 11.5 || edgeH[j * gx + i] > 9.0)) i++;
            const eI = i - 1, runW = ((eI - sI + 1) / gx) * wallL;
            if (runW >= 0.45 && runW <= 1.55) {
              let evSum = 0, ehSum = 0, dlSum = 0, satSum = 0, cnt = 0;
              for (let x = sI; x <= eI; x++) ehSum += edgeH[j * gx + x];
              const yEnd = Math.min(gy - 2, j + Math.max(3, Math.floor((0.68 / wallH) * gy)));
              for (let y = j; y <= yEnd; y++) {
                for (let x = sI; x <= eI; x++) {
                  const kk = y * gx + x;
                  evSum += edgeV[kk]; dlSum += dL[kk];
                  satSum += Math.max(mR[kk], mG[kk], mB[kk]) - Math.min(mR[kk], mG[kk], mB[kk]);
                  cnt++;
                }
              }
              const bev = cnt ? (evSum / cnt) : 0, beh = ehSum / Math.max(1, eI - sI + 1);
              const bdl = cnt ? (dlSum / cnt) : -99, bsat = cnt ? (satSum / cnt) : 99;
              let ribRows=0;
              for(let row=1;row<=5;row++){
                const y=Math.min(H-1,Math.floor(j*ch+row*.085*H/wallH));
                let peaks=0,last=-W;
                const dx=Math.max(1,Math.round(.022*W/wallL));
                for(let x=Math.max(dx,Math.floor(sI*cw));x<Math.min(W-dx,(eI+1)*cw);x++){
                  const k=y*W+x;
                  if(x-last>.043*W/wallL && Math.min(L[k-dx],L[k+dx])-L[k]>13){peaks++;last=x}
                }
                if(peaks>=4)ribRows++;
              }
              const isRad = (ribRows>=3 || (bev > 14.8 && bev > beh * 1.40)) && bdl > -36 && bsat < 30;
              const isFc  = beh > 11.8 && bev > 7.0 && bdl > -16 && bsat < 22 && runW >= 0.65 && runW <= 1.35;
              if (isRad || isFc) {
                const score = (bev * 1.3 + beh) * (eI - sI + 1);
                if (!bestHvac || score > bestHvac.score) bestHvac = { score, j, sI, eI, kind: isRad ? "radiator" : "fancoil" };
              }
            }
          } else i++;
        }
      }
      if(!bestHvac){
        for(let j=jL0;j<=jL1 && !bestHvac;j++){
          let first=-1;
          for(let i=0;i<gx;i++){
            const k=j*gx+i, below=k+Math.round(.28/ch*H/wallH)*gx;
            if(!occupied[k] && edgeH[k]>18 && mL[below]>140 && Math.abs(mR[below]-mB[below])<30 && mL[below]-mL[k]>34){
              if(first<0)first=i;
            }else if(first>=0){
              const span=(i-first)*wallL/gx;
              if(span>=.62 && span<=1.50){bestHvac={j,sI:first,eI:i-1,kind:'fancoil'};break}
              first=-1;
            }
          }
        }
      }
      if (bestHvac) {
        const u0 = bestHvac.sI / gx, u1 = (bestHvac.eI + 1) / gx;
        const wM = cm(Utils.clamp((u1 - u0) * wallL, 0.45, Math.min(1.55, wallL - 0.10)));
        const hM = cm(Utils.clamp((1 - bestHvac.j / gy) * wallH, 0.45, 0.85));
        const dist = cm(Utils.clamp(u0 * wallL, 0.05, Math.max(0.05, wallL - wM - 0.05)));
        foundList.push({ kind: bestHvac.kind, label: KIND_META[bestHvac.kind].lbl + " (Auto)", dist, z: 0.12, width: wM, height: hM, isAuto: true });
        markOcc(bestHvac.j - 1, gy - 1, bestHvac.sI, bestHvac.eI);
      }
    }

    // CH5: HIGH-RES WALL DEVICES (STRICT v1.0.1 — controlla anello di intonaco pulito attorno al dispositivo per ignorare quadri, specchi e oggetti su mobili!)
    const fx = 96, fy = 64, fcw = W / fx, fch = H / fy;
    const fDL = new Float32Array(fx * fy), fEdge = new Float32Array(fx * fy), fSat = new Float32Array(fx * fy), devMask = new Uint8Array(fx * fy);
    for (let j = 0; j < fy; j++) {
      const y0 = Math.floor(j * fch), y1 = Math.max(y0 + 1, Math.floor((j + 1) * fch));
      const rLw = rowLw[Math.min(gy - 1, j >> 1)];
      for (let i = 0; i < fx; i++) {
        const x0 = Math.floor(i * fcw), x1 = Math.max(x0 + 1, Math.floor((i + 1) * fcw));
        let sl = 0, se = 0, sr = 0, sg = 0, sb = 0, cnt = 0, ec = 0;
        for (let py = y0; py < y1; py++) {
          for (let px = x0; px < x1; px++) {
            const p = py * W + px; sl += L[p]; sr += R[p]; sg += G[p]; sb += B[p]; cnt++;
            if (py >= 1 && py < H - 1 && px >= 1 && px < W - 1) {
              se += Math.abs(L[(py+1)*W+px] - L[(py-1)*W+px]) + Math.abs(L[py*W+(px+1)] - L[py*W+(px-1)]);
              ec++;
            }
          }
        }
        const k = j * fx + i;
        const mr = sr / cnt, mg = sg / cnt, mb = sb / cnt;
        fDL[k] = (sl / cnt) - rLw;
        fEdge[k] = ec ? (se / ec) : 0;
        fSat[k] = Math.max(mr, mg, mb) - Math.min(mr, mg, mb);
        const isOcc = occupied[Math.min(gy - 1, j >> 1) * gx + Math.min(gx - 1, i >> 1)];
        if (!isOcc && j >= 3 && j < fy - 3 && i >= 3 && i < fx - 3 && (fDL[k] < -30 || (Math.abs(fDL[k]) > 28 && fEdge[k] > 24))) devMask[k] = 1;
      }
    }
    for (const b of connectedBoxes(devMask, fx, fy, 2)) {
      const bwC = b.mxI - b.mnI + 1, bhC = b.mxJ - b.mnJ + 1;
      const fill = b.cells / Math.max(1, bwC * bhC);
      if (fill < 0.56) continue;
      const u0 = b.mnI / fx, u1 = (b.mxI + 1) / fx, v0 = b.mnJ / fy, v1 = (b.mxJ + 1) / fy;
      const wM = (u1 - u0) * wallL, hM = (v1 - v0) * wallH;
      const ar = wM / Math.max(0.01, hM);
      if (ar < 0.50 || ar > 3.6) continue;
      const cxM = cm((u0 + u1) / 2 * wallL);
      const czM = cm((1 - (v0 + v1) / 2) * wallH);
      let sumDL = 0, sumSat = 0, nC = 0, haloMax = -999, ringAbsDL = 0, ringEdge = 0, ringCnt = 0;
      for (let jj = b.mnJ; jj <= b.mxJ; jj++) for (let ii = b.mnI; ii <= b.mxI; ii++) { const kk = jj * fx + ii; sumDL += fDL[kk]; sumSat += fSat[kk]; nC++; }
      const meanDL = sumDL / Math.max(1, nC), meanSat = sumSat / Math.max(1, nC);
      for (let jj = Math.max(1, b.mnJ - 2); jj <= Math.min(fy - 2, b.mxJ + 2); jj++) {
        for (let ii = Math.max(1, b.mnI - 2); ii <= Math.min(fx - 2, b.mxI + 2); ii++) {
          const kk = jj * fx + ii;
          if (fDL[kk] > haloMax) haloMax = fDL[kk];
          if (jj < b.mnJ - 1 || jj > b.mxJ + 1 || ii < b.mnI - 1 || ii > b.mxI + 1) {
            ringAbsDL += Math.abs(fDL[kk]); ringEdge += fEdge[kk]; ringCnt++;
          }
        }
      }
      const cleanPlasterRing = ringCnt > 0 && (ringAbsDL / ringCnt) < 16 && (ringEdge / ringCnt) < 12;
      const lampShape = !hasKitchenWall && czM>=1.68 && czM<=2.38 && wM>=.12 && wM<=.42 && hM>=.06 && hM<=.24 && ar>=1.15 && meanDL< -49 && meanSat<52 && fill>.62 && ringEdge/Math.max(1,ringCnt)<18;
      if (!cleanPlasterRing && !lampShape) continue;
      if (wM >= 0.65 && wM <= 1.20 && hM >= 0.20 && hM <= 0.38 && czM >= 2.00 && meanDL > -14 && meanSat < 22) {
        foundList.push({ kind: "ac_split", label: "Clima Split (Auto)", dist: cm(u0 * wallL), z: cm((1 - v1) * wallH), width: cm(wM), height: cm(hM), isAuto: true });
      } else if (lampShape || !hasKitchenWall && wM >= 0.08 && wM <= 0.30 && hM >= 0.06 && hM <= 0.26 && czM >= 1.72 && czM <= 2.30 && haloMax > 15 && meanDL > -28) {
        foundList.push({ kind: "wall_sconce", label: "Punto Luce Parete (Auto)", dist: cxM, z: czM, width: 0.16, height: 0.16, isAuto: true });
      } else if (wM >= 0.05 && wM <= 0.18 && hM >= 0.04 && hM <= 0.13 && czM >= 0.18 && czM <= 0.50 && meanSat < 26 && ar >= 0.80 && ar <= 2.30) {
        foundList.push({ kind: "outlet_503", label: "Punto Presa 503 (Auto)", dist: cxM, z: czM, width: 0.12, height: 0.08, isAuto: true });
      } else if (wM >= 0.05 && wM <= 0.16 && hM >= 0.04 && hM <= 0.12 && czM >= 0.96 && czM <= 1.28 && meanSat < 24 && ar >= 0.80 && ar <= 2.20) {
        foundList.push({ kind: hasKitchenWall ? "outlet_503" : "switch", label: hasKitchenWall ? "Punto Presa 503 (Auto)" : "Interruttore (Auto)", dist: cxM, z: czM, width: 0.12, height: 0.08, isAuto: true });
      } else if (wM >= 0.20 && wM <= 0.42 && hM >= 0.16 && hM <= 0.34 && czM >= 1.40 && czM <= 1.80 && Math.abs(meanDL) < 38 && meanSat < 20) {
        foundList.push({ kind: "panel", label: "Quadro Elettrico (Auto)", dist: cm(u0 * wallL), z: cm((1 - v1) * wallH), width: cm(wM), height: cm(hM), isAuto: true });
      }
    }

    if(!hasKitchenWall){
      const fw=W/wallL,fh=H/wallH,local=new Uint8Array(fx*fy);
      for(let j=4;j<fy-4;j++)for(let i=4;i<fx-4;i++){
        const k=j*fx+i,delta=fDL[k]-(fDL[k-4]+fDL[k+4])/2;
        if(!occupied[(j>>1)*gx+(i>>1)] && Math.abs(delta)>17)local[k]=1;
      }
      for(const b of connectedBoxes(local,fx,fy,3)){
        const w=(b.mxI-b.mnI+1)*wallL/fx,h=(b.mxJ-b.mnJ+1)*wallH/fy;
        const x=(b.mxI+b.mnI+1)*wallL/(2*fx),z=wallH*(1-(b.mxJ+b.mnJ+1)/(2*fy));
        if(w<.075||w>.22||h<.13||h>.37||w/h>1.04||z<1.65||z>2.42||b.cells<6)continue;
        if(foundList.some(it=>it.kind==='wall_sconce'&&Math.abs(it.dist-x)<.25))continue;
        const k=Math.round((b.mnJ+b.mxJ)/2)*fx+Math.round((b.mnI+b.mxI)/2);
        if(Math.min(Math.abs(fDL[k]-fDL[k-4]),Math.abs(fDL[k]-fDL[k+4]))<21)continue;
        foundList.push({kind:'wall_sconce',label:'Applique (Auto)',dist:cm(x),z:cm(z),width:.16,height:.2,isAuto:true});
      }
      if(!foundList.some(it=>['radiator','fancoil'].includes(it.kind))){
        const dx=Math.max(2,Math.round(.022*fw)),ribs=[];
        for(let x=dx;x<W-dx;x++){
          let votes=0;
          for(let t=0;t<10;t++){
            let k=Math.floor(H-(.16+t*.043)*fh)*W+x;
            if(Math.min(L[k-dx],L[k+dx])-L[k]>6)votes++;
          }
          if(votes>=6 && (!ribs.length||x-ribs.at(-1)>.038*fw))ribs.push(x);
        }
        let run=[];
        for(const x of [...ribs,Infinity]){
          if(run.length&&x-run.at(-1)>.16*fw){
            const width=(run.at(-1)-run[0])/fw;
            if(width>.44&&width<1.65&&run.length>=6){
              const d=run[0]/fw;
              if(!foundList.some(it=>['door','french_door'].includes(it.kind)&&it.dist<d+width&&it.dist+it.width>d)){
                foundList.push({kind:'radiator',label:'Radiatore (Auto)',dist:cm(d),width:cm(width),height:.55,z:.12,isAuto:true});break
              }
            }
            run=[];
          }
          run.push(x);
        }
      }
    }
    // Additional evidence from continuous edge pairs, evaluated in wall coordinates.
    if(!hasKitchenWall && W>=200 && H>=160){
      const sx=W/wallL, sy=H/wallH;
      if(!foundList.some(o=>['door','window','french_door'].includes(o.kind))){
        const lines=[];
        for(let x=4;x<W-4;x++){
          let hits=0;
          for(let y=Math.floor(.26*H);y<.52*H;y+=2)
            if(Math.abs(L[y*W+x-4]-L[y*W+x+4])>14) hits++;
          if(hits<.108*H)continue;
          const prev=lines.at(-1);
          if(prev&&x-prev.end<.045*sx){prev.end=x;if(hits>prev.hits)Object.assign(prev,{hits,x})}
          else lines.push({x,end:x,hits});
        }
        const cross=(a,b,y)=>{
          let n=0;
          for(let t=1;t<21;t++){
            let k=y*W+Math.round(a+(b-a)*t/21);
            if(Math.abs(L[k-W*4]-L[k+W*4])>13)n++;
          }
          return n;
        };
        const candidates=[];
        if(lines.length<30)for(const {x:a} of lines)for(const {x:b} of lines){
          const width=(b-a)/sx;
          if(width<.55||width>2.5)continue;
          let middle=false;
          for(let x=Math.round(a+.44*(b-a));x<a+.56*(b-a);x++){
            let n=0,offset=Math.round(.15*(b-a));
            for(let i=0;i<16;i++){
              const k=Math.floor((.28+i*.014)*H)*W+x;
              if(Math.min(Math.abs(L[k]-L[k-offset]),Math.abs(L[k]-L[k+offset]))>12)n++;
            }
            if(n>=14){middle=true;break}
          }
          if(!middle)continue;
          let top=0,base=0;
          for(let y=5;y<.26*H;y++)if(cross(a,b,y)>=16)top=y;
          for(let y=Math.floor(.52*H);y<.87*H;y++)if(cross(a,b,y)>=16){base=y;break}
          if(!top)continue;
          if(!base){
            let hits=0;
            for(let j=0;j<16;j++)for(let x of [a,b]){
              const k=Math.floor((.68+j*.018)*H)*W+x;
              if(Math.abs(L[k-4]-L[k+4])>12)hits++;
            }
            if(hits<25)continue;
            base=H;
          }
          const kind=base===H?'french_door':'window';
          candidates.push({kind,dist:cm(a/sx),width:cm(width),height:cm((base-top)/sy),z:cm((H-base)/sy),label:KIND_META[kind].lbl,isAuto:true,weak:true});
        }
        if(candidates.length)foundList.push(candidates.sort((a,b)=>b.width-a.width)[0]);
      }
      // Light directed above and below a short dark wall fixture.
      // Compact vertical fixture against a locally smooth background.
      if(!foundList.some(o=>o.kind==='wall_sconce')){
        const mask=new Uint8Array(fx*fy);
        for(let y=4;y<fy-4;y++)for(let x=5;x<fx-5;x++){
          const k=y*fx+x,dl=fDL[k]-fDL[k-4],dr=fDL[k]-fDL[k+4];
          if(dl*dr>0&&Math.min(Math.abs(dl),Math.abs(dr))>8&&Math.abs(dl-dr)<17)mask[k]=1;
        }
        for(const b of connectedBoxes(mask,fx,fy,3)){
          const w=b.mxI-b.mnI+1,h=b.mxJ-b.mnJ+1,x=(b.mxI+b.mnI)>>1,y=(b.mxJ+b.mnJ)>>1;
          const dist=(x+.5)*wallL/fx,z=wallH*(1-(y+.5)/fy);
          if(z<1.64||z>2.44||w*wallL/fx<.06||w*wallL/fx>.21||h*wallH/fy<.13||h*wallH/fy>.38||h<w*1.28||b.cells<w*h*.65||foundList.some(o=>dist>o.dist-.08&&dist<o.dist+o.width+.08&&z<o.z+o.height+.08))continue;
          const sides=[fDL[y*fx+x-5],fDL[y*fx+x+5],fDL[(b.mnJ-2)*fx+x],fDL[(b.mxJ+2)*fx+x]];
          if(Math.max(...sides)-Math.min(...sides)>18||Math.abs(fDL[y*fx+x]-med(sides))<12)continue;
          foundList.push({kind:'wall_sconce',label:'Applique',dist:cm(dist),z:cm(z),width:.14,height:.2,isAuto:true,weak:true});break
        }
      }
      if(!foundList.some(o=>o.kind==='wall_sconce')){
        const lum=(x,y)=>L[Math.round(y)*W+Math.round(x)];
        outer:for(let y=Math.max(10,Math.round(.22*sy));y<Math.min(.5*H,H-1.55*sy);y+=2)
        for(let x=Math.ceil(.23*sx);x<W-.23*sx;x+=2){
          if(lum(x,y)>92||foundList.some(o=>o.width&&x/sx>o.dist-.05&&x/sx<o.dist+o.width+.05&&wallH-y/sy<o.z+o.height))continue;
          let n=0;
          for(let t=-4;t<=4;t++){
            const xx=x+t*.022*sx;
            if(lum(xx,y)<110&&lum(xx,y-.14*sy)>153&&lum(xx,y+.14*sy)>153)n++;
          }
          if(n>=7&&Math.min(lum(x-.2*sx,y),lum(x+.2*sx,y))>135){
            foundList.push({kind:'wall_sconce',label:'Applique',dist:cm(x/sx),z:cm(wallH-y/sy),width:.18,height:.12,isAuto:true,weak:true});break outer
          }
        }
      }
      if(!foundList.some(o=>['radiator','fancoil'].includes(o.kind))){
        // Paired horizontal grilles with a light front panel.
        let best=null;
        for(let y=Math.max(5,Math.floor(H-.85*sy));y<H-.32*sy;y+=2){
          for(let z=Math.ceil(Math.max(y+.43*sy,H-.20*sy));z<H-2;z+=3){
            let start=0;
            for(let x=1;x<W;x+=2){
              const mid=L[Math.floor((y+z)/2)*W+x];
              if(mid>132&&mid-Math.max(L[y*W+x],L[z*W+x])>52){
                if(!start)start=x;
                if(x-start>.49*sx&&x-start<1.65*sx&&(!best||x-start>best.span))best={start,y,z,span:x-start};
              }else start=0;
            }
          }
        }
        if(best&&!foundList.some(o=>['door','french_door'].includes(o.kind)&&o.dist<(best.start+best.span)/sx&&o.dist+o.width>best.start/sx))
          foundList.push({kind:'fancoil',label:'Ventilconvettore',dist:cm(best.start/sx),z:cm((H-best.z)/sy),height:cm((best.z-best.y)/sy),width:cm(best.span/sx),isAuto:true,weak:true});
      }
    }
    for(const it of foundList.filter(o=>['window','french_door'].includes(o.kind))){
      let best=0;
      const dx=Math.max(2,Math.round(.085*W/wallL));
      for(let x=Math.floor((it.dist+it.width*.36)*W/wallL);x<(it.dist+it.width*.64)*W/wallL;x++){
        if(x<dx||x+dx>=W)continue;
        let votes=0;
        for(let n=2;n<19;n++){
          const y=Math.floor(H*(1-(it.z+it.height*n/20)/wallH)),k=y*W+x;
          const contrast=p=>Math.max(Math.abs(R[p]-R[k]),Math.abs(B[p]-B[k]),Math.abs(G[p]-G[k]));
          if(contrast(k-dx)>19 && contrast(k+dx)>19)votes++;
        }
        best=Math.max(votes,best);
      }
      it.leaves=best>=11?2:1;
    }
    for(const it of foundList)OpeningSizes.propose(it,wallL,wallH);
    foundList.sort((a, b) => a.dist - b.dist);
    items.push(...foundList.filter(o=>!items.some(m=>m.kind===o.kind&&Math.abs(m.dist-o.dist)<Math.max(.16,o.width*.55)&&Math.abs(m.z-o.z)<.38)));
    syncControls(); render();
    Utils.toast(foundList.length
      ? `🔍 Rilevati ${foundList.length} elementi censiti (non censiti ignorati). Verifica e premi ✓ Inserisci.`
      : `Nessun elemento censito netto rilevato: scegli una tipologia e tocca/trascina sulla foto!`, 3600);
  }

  const MAX_REAL_H = {
    fancoil: 0.85, radiator: 0.95, rad_ghisa: 0.95, ac_split: 0.45, panel: 0.65,
    caldaia: 1.05, scaldabagno_el: 1.15, idrante_45: 0.85, naspo: 0.85,
    rad_termoarredo: 1.95, scaldaacqua_pdc: 1.85, kitchen: 1.10, sofa: 1.15, bed: 1.10, table: 0.95,
    wc: 0.85, bidet: 0.55, sink: 1.00
  };
  function clampPhysicalBox(kind, wM, hM, zM) {
    const meta = KIND_META[kind] || KIND_META.door;
    const maxH = MAX_REAL_H[kind] || wallH;
    let outW = Number(wM) || meta.defW;
    let outH = Number(hM) || meta.defH;
    let outZ = Number(zM);
    if (!Number.isFinite(outZ)) outZ = meta.defZ;
    if (outH > maxH) {
      outH = meta.defH;
      outW = Math.min(outW, Math.max(meta.defW * 1.4, 1.35));
      outZ = meta.defZ;
    }
    if (kind === "fancoil") {
      outW = Utils.clamp(outW, 0.55, 1.50);
      outH = Utils.clamp(outH, 0.38, 0.80);
      outZ = Utils.clamp(outZ, 0.00, 0.45);
    } else if (kind === "ac_split") {
      outW = Utils.clamp(outW, 0.65, 1.30);
      outH = Utils.clamp(outH, 0.22, 0.42);
      outZ = Utils.clamp(outZ, 1.80, Math.max(1.80, wallH - outH - 0.05));
    }
    return {
      width: cm(outW),
      height: cm(outH),
      z: cm(Utils.clamp(outZ, 0, Math.max(0, wallH - outH)))
    };
  }
  function changeItemKind(idx, newKind) {
    const it = items[idx], meta = KIND_META[newKind];
    if (!it || !meta) return;
    const oldMeta = KIND_META[it.kind] || KIND_META.door;
    it.isAuto=false;it.kind = newKind; delete it.leaves;
    it.label = meta.lbl;
    if (meta.mode === "pt") {
      it.width = meta.defW; it.height = meta.defH;
      if (it.z < 0.15) it.z = meta.defZ;
    } else if (oldMeta.cat !== meta.cat || (MAX_REAL_H[newKind] && it.height > MAX_REAL_H[newKind])) {
      // Switching category (e.g. Door 0.80x2.10 -> Fancoil) resets to realistic physical default dimensions!
      it.width = meta.defW;
      it.height = meta.defH;
      it.z = meta.defZ;
    } else {
      const clamped = clampPhysicalBox(newKind, it.width, it.height, it.z);
      it.width = clamped.width; it.height = clamped.height; it.z = clamped.z;
      if (meta.defZ === 0 && it.z < 0.35) it.z = 0;
    }
    if(oldMeta.cat!==meta.cat||!OpeningSizes.options(it)){delete it.rawSize;delete it.standard;delete it.ties;it.edited=false}
    OpeningSizes.propose(it,wallL,wallH);
    syncControls(); render();
  }

  function assistAt(pt){
    const kind=document.getElementById('wpObjKind').value,m=KIND_META[kind];
    const u=(pt.x-viewRect.x)/viewRect.w,v=(pt.y-viewRect.y)/viewRect.h;
    if(!m||u<0||v<0||u>1||v>1)return;
    const W=rectCanvas.width,H=rectCanvas.height,sx=W/wallL,sy=H/wallH;
    const pixels=rectCanvas.getContext('2d').getImageData(0,0,W,H).data;
    function edge(axis,dir){
      const len=axis?H:W,scale=axis?sy:sx,origin=Math.round(axis?v*H:u*W),center=Math.round(axis?u*W:v*H);
      const delta=Math.max(2,Math.round(.014*scale)),span=Math.max(2,Math.round((axis?sx:sy)*Math.min(.14,(axis?m.defW:m.defH)*.24)));
      let best=0,pos=null;
      for(let r=delta;r<scale*(axis?m.defH:m.defW)*1.65;r++){
        const t=origin+r*dir;if(t<delta||t>=len-delta)break;
        let value=0,n=0;
        for(let j=-6;j<=6;j++){
          const p=center+Math.round(span*j/6);
          if(p<0||p>=(axis?W:H))continue;
          const k=4*(axis?t*W+p:p*W+t),step=delta*4*(axis?W:1);
          let contrast=0;
          for(let c=0;c<3;c++)contrast+=Math.abs(pixels[k-step+c]-pixels[k+step+c])/3;
          value+=Math.min(70,contrast);n+=contrast>12;
        }
        const score=value/(1+r/scale);
        if(n>=9&&score>best){best=score;pos=t/scale}
      }
      return pos;
    }
    const floor=['door','door_slide','door_entrance','aperture','aperture_arch','french_door'].includes(kind);
    const a=edge(0,-1),b=edge(0,1),t=edge(1,-1),d=floor?wallH:edge(1,1);
    if([a,b,t,d].includes(null)||b-a<.035||d-t<.035||floor&&(wallH-t<1.5||b-a<.36))
      return Utils.toast('Bordi incerti. Tocca al centro o disegna a mano.');
    const box=m.mode==='box';
    const it={kind,label:m.lbl,isAuto:false,weak:true,dist:cm(box?a:(a+b)/2),z:cm(wallH-(box?d:(t+d)/2)),width:box?cm(b-a):m.defW,height:box?cm(d-t):m.defH};
    OpeningSizes.propose(it,wallL,wallH);
    const idx=items.findIndex(o=>o.kind===kind&&Math.abs(o.dist-it.dist)<Math.max(.1,it.width*.5)&&Math.abs(o.z-it.z)<.25);
    if(idx<0)items.push(it);
    else if(items[idx].isAuto)items[idx]=it;
    else return Utils.toast('Elemento già presente. Usa il pulsante Quote.');
    syncControls();render();
  }
  function editDims(it){
    const box=KIND_META[it.kind].mode==='box',dlg=document.createElement('dialog');
    dlg.style.cssText='color:#f8fafc;background:#13233a;border:1px solid #527ca1;border-radius:16px;padding:18px;max-width:92vw';
    const form=document.createElement('form');dlg.append(form);
    form.textContent=KIND_META[it.kind].lbl+' · Quote in metri';
    if(OpeningSizes.options(it)){
      dlg.style.width='375px';dlg.style.maxHeight='85dvh';dlg.style.overflowY='auto';
      const tip=document.createElement('p');tip.style.fontSize='13px';
      tip.textContent='Scegli uno standard in cm o scrivi il valore esatto in metri.';
      form.append(tip);
    }
    const fields={dist:'Distanza da sinistra',z:'Quota da pavimento'};
    if(box)Object.assign(fields,{width:'Larghezza',height:'Altezza'});
    if(['door','door_entrance','door_slide','french_door','aperture','aperture_arch'].includes(it.kind))delete fields.z;
    for(const [key,text] of Object.entries(fields)){
      const label=document.createElement('label'),input=document.createElement('input');
      label.textContent=text;label.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0';
      input.name=key;input.value=it[key].toFixed(2);input.inputMode='decimal';input.required=true;
      input.style.cssText='width:85px;padding:8px;background:white;color:#12243e;font-size:16px';
      label.append(input);form.append(label);
      if(key==='width'||key==='height'){
        const buttons=OpeningSizes.choices(it,key,input,key==='width'?wallL-.1:wallH);
        if(buttons)form.append(buttons);
      }
    }
    const cancel=document.createElement('button'),ok=document.createElement('button'),err=document.createElement('p');
    cancel.textContent='Annulla';cancel.type='button';cancel.onclick=()=>dlg.close();
    ok.textContent='Applica';ok.type='submit';ok.className=cancel.className='btn';
    form.append(err,cancel,ok);dlg.onclose=()=>dlg.remove();
    form.onsubmit=e=>{
      e.preventDefault();const val={...it};
      for(const [key,raw] of new FormData(form)){
        const value=raw.trim().replace(',','.');
        if(!/^\d+(\.\d{1,2})?$/.test(value)){err.textContent='Usa metri con massimo due decimali.';return}
        val[key]=Number(value);
      }
      if(!fields.z)val.z=0;
      if(val.dist+(box?val.width:0)>wallL+.00001||val.z+(box?val.height:0)>wallH+.00001||box&&(val.width<=0||val.height<=0)){
        err.textContent='Verifica le quote e i limiti della parete.';return
      }
      Object.assign(it,val,{isAuto:false,weak:false,partial:false,edited:true});dlg.close();syncControls();render();
    };
    document.body.append(dlg);dlg.showModal();
  }

  function syncControls() {
    const seek=document.getElementById('btnWpSeek');
    if(stage!=='rectified')seeking=false;
    seek.hidden=stage!=='rectified';seek.style.display=seek.hidden?'none':'inline-flex';
    seek.textContent=seeking?'Annulla ricerca':'Tocca e cerca';seek.setAttribute('aria-pressed',String(seeking));

    document.getElementById("btnWpSaveRect").disabled = !rectCanvas || stage !== "rectified";
    document.getElementById("btnWpExportJpg").disabled = !rectCanvas || stage !== "rectified";
    document.getElementById("chkWpKeepOrig").disabled = !origDataUrl;
    document.getElementById("btnWpRectify").disabled = !srcImg;
    document.getElementById("btnWpEditCorners").style.display = stage === "rectified" ? "inline-flex" : "none";
    document.getElementById("btnWpAutoDetect").style.display = stage === "rectified" ? "inline-flex" : "none";
    document.getElementById("wpObjKind").style.display = stage === "rectified" ? "inline-block" : "none";
    document.getElementById("btnWpClearItems").style.display = items.length ? "inline-flex" : "none";
    document.getElementById("btnWpCommit").disabled = items.length === 0;
    const hint = document.getElementById("wpHint");
    if (stage === "corners") hint.innerHTML = "📸 <b>Posizionati frontalmente</b> e <b>cerca di inquadrare tutta la parete</b> (da angolo ad angolo, usa anche il <b>grandangolo 0,5×</b>). Trascina i <b>4 angoli</b> sugli spigoli reali della parete, poi premi <b>✨ 1. Raddrizza Parete</b>.";
    else if (stage === "rectified") hint.innerHTML = (aspectWarnMsg ? `<div style="color:#fde68a;margin-bottom:4px;"><b>${aspectWarnMsg}</b></div>` : "") + `Prospetto interno in scala <b>${wallL.toFixed(2)}×${wallH.toFixed(2)} m</b>: premi <b>🔍 Rileva Censiti</b>, oppure tocca/trascina per disegnare. Puoi <b>trascinare i 4 angoli di ogni riquadro</b> per adattarlo con precisione!`;
    if(stage==='rectified')hint.textContent=seeking?'Scegli il tipo e tocca il centro dell’oggetto.':(aspectWarnMsg+' Parete '+wallL.toFixed(2)+' × '+wallH.toFixed(2)+' m · Infissi standard. Rileva, tocca o trascina. Modifica con Quote prima di inserire.');
    const list = document.getElementById("wpDetectedList");
    list.textContent = "";
    items.forEach((it, idx) => {
      const chip = document.createElement("span");
      chip.className = "wp-chip";
      const meta = KIND_META[it.kind] || KIND_META.door;
      chip.style.borderColor = meta.col;
      const sel = document.createElement("select");
      sel.style.cssText = "background:var(--bg-input);color:#f8fafc;border:1px solid var(--border);border-radius:4px;font-size:9.5px;font-weight:700;padding:1px 3px;max-width:130px;";
      buildKindSelect(sel, it.kind);
      sel.addEventListener("change", e => changeItemKind(idx, e.target.value));
      const info = document.createElement("i");
      info.style.cssText = "color:#94a3b8;font-style:normal;font-size:9.2px;";
      info.textContent = meta.mode === "box"
        ? `${(it.width||0).toFixed(2)}×${(it.height||0).toFixed(2)} (SX:${it.dist.toFixed(2)})`
        : `SX:${it.dist.toFixed(2)} H:${it.z.toFixed(2)}`;
      const del = document.createElement("button");
      del.style.cssText = "background:none;border:none;color:#f87171;cursor:pointer;font-weight:700;padding:0 2px;";
      del.textContent = "✕";
      del.addEventListener("click", () => removeItem(idx));
      if(it.leaves && ['window','french_door'].includes(it.kind)){
        info.textContent+=' · '+it.leaves+(it.leaves===1?' anta':' ante');
        const flip=document.createElement('button');flip.textContent='1↔2';flip.type='button';flip.title='Cambia numero di ante';
        flip.onclick=()=>{it.isAuto=false;it.leaves=3-it.leaves;OpeningSizes.propose(it,wallL,wallH);syncControls();render()};
        chip.append(sel,info,flip,del);
      }else chip.append(sel, info, del);
      const badge=document.createElement('span'),edit=document.createElement('button');
      badge.textContent=it.edited?'Modificato':it.partial?'Parziale':it.kind==='door'&&(it.width<.6||it.width>1)?'Larghezza atipica':it.weak?'Da verificare':'Stima';
      if(!it.edited&&it.standard){
        const tie=it.ties.width.length>1||it.ties.height.length>1;
        badge.textContent=tie?'Standard · scegli in Quote':it.partial?'Standard · parziale':it.weak?'Standard · verifica':'Standard';
      }
      badge.style.color=it.edited?'#86efac':'#fde68a';
      edit.textContent='Quote';edit.type='button';edit.onclick=()=>editDims(it);
      if(!it.edited&&it.standard){
        for(const key of ['width','height'])if(it.ties[key].length>1){
          for(const n of it.ties[key]){
            const pick=document.createElement('button');pick.type='button';pick.textContent=(key==='width'?'L ':'H ')+n;
            pick.onclick=()=>{it[key]=n/100;it.isAuto=false;it.ties[key]=[n];
              if(key==='width')it.dist=cm(Utils.clamp(it.rawSize.dist+(it.rawSize.width-it.width)/2,.05,wallL-it.width-.05));
              syncControls();render()};
            chip.insertBefore(pick,del);
          }
        }
      }
      chip.insertBefore(badge,del);chip.insertBefore(edit,del);
      list.appendChild(chip);
    });
  }

  function render() {
    if (!ctx || !canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
    if (!W || !H) return;
    const tw = Math.round(W * dpr), th = Math.round(H * dpr);
    if (canvas.width !== tw || canvas.height !== th) { canvas.width = tw; canvas.height = th; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#05080f"; ctx.fillRect(0, 0, W, H);
    const img = stage === "rectified" ? rectCanvas : srcImg;
    if (!img) {
      ctx.fillStyle = "#94a3b8"; ctx.font = "600 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("📸 Tocca qui (o usa Galleria / Archivio) per caricare la foto", W/2, H/2);
      return;
    }
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = Math.min((W - 16) / iw, (H - 16) / ih);
    const dw = iw * sc, dh = ih * sc, dx = (W - dw) / 2, dy = (H - dh) / 2;
    viewRect = { x: dx, y: dy, w: dw, h: dh };
    ctx.drawImage(img, dx, dy, dw, dh);

    if (stage === "corners") {
      ctx.save();
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath();
      corners.forEach((c, i) => { const px = dx + c.x * dw, py = dy + c.y * dh; if (i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py); });
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
      const lbls = ["AS", "AD", "BD", "BS"];
      corners.forEach((c, i) => {
        const px = dx + c.x * dw, py = dy + c.y * dh;
        ctx.fillStyle = i === dragCornerIdx ? "#facc15" : "#22c55e";
        ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.font = "800 8px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbls[i], px, py + 0.5);
      });
      if(dragCornerIdx>=0){
        const c=corners[dragCornerIdx],xx=c.x>.5?10:W-100,yy=10;
        ctx.fillStyle='#0f172a';ctx.fillRect(xx,yy,90,90);
        ctx.drawImage(img,c.x*iw-15/sc,c.y*ih-15/sc,30/sc,30/sc,xx,yy,90,90);
        ctx.fillStyle='#22d3ee';ctx.fillRect(xx+44,yy,2,90);ctx.fillRect(xx,yy+44,90,2);
      }
      ctx.restore();
    } else if (stage === "rectified") {
      ctx.save(); ctx.strokeStyle = "rgba(56,189,248,0.28)"; ctx.lineWidth = 0.8;
      for (let xm = 0.5; xm < wallL; xm += 0.5) { const px = dx + (xm/wallL)*dw; ctx.beginPath(); ctx.moveTo(px, dy); ctx.lineTo(px, dy+dh); ctx.stroke(); }
      for (let zm = 0.5; zm < wallH; zm += 0.5) { const py = dy + (1 - zm/wallH)*dh; ctx.beginPath(); ctx.moveTo(dx, py); ctx.lineTo(dx+dw, py); ctx.stroke(); }
      ctx.fillStyle = "rgba(15,23,42,0.78)"; ctx.fillRect(dx + 4, dy + 4, 24, 14); ctx.fillRect(dx + dw - 28, dy + 4, 24, 14);
      ctx.fillStyle = "#7dd3fc"; ctx.font = "800 8.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SX", dx + 16, dy + 11.5); ctx.fillText("DX", dx + dw - 16, dy + 11.5);
      for (const it of items) {
        const meta = KIND_META[it.kind] || KIND_META.door;
        if (meta.mode === "box") {
          const x0 = dx + (it.dist / wallL) * dw, rw = ((it.width || meta.defW) / wallL) * dw;
          const y1 = dy + (1 - (it.z || 0) / wallH) * dh, rh = ((it.height || meta.defH) / wallH) * dh;
          ctx.fillStyle = meta.fill;
          ctx.strokeStyle = meta.col; ctx.lineWidth = 2.2;
          ctx.fillRect(x0, y1 - rh, rw, rh); ctx.strokeRect(x0, y1 - rh, rw, rh);
          [[x0, y1 - rh], [x0 + rw, y1 - rh], [x0 + rw, y1], [x0, y1]].forEach(([hx, hy]) => {
            ctx.fillStyle = "#ffffff"; ctx.strokeStyle = meta.col; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(hx, hy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
          const tagTxt = `${meta.lbl} ${(it.width||0).toFixed(2)}×${(it.height||0).toFixed(2)}`;
          ctx.font = "700 8.8px ui-monospace, monospace";
          const tw = ctx.measureText(tagTxt).width + 8;
          const tx = Utils.clamp(x0 + rw/2, dx + tw/2 + 2, dx + dw - tw/2 - 2);
          const ty = Utils.clamp(y1 - rh/2, dy + 10, dy + dh - 10);
          ctx.fillStyle = "rgba(15,23,42,0.86)";
          ctx.fillRect(tx - tw/2, ty - 7.5, tw, 15);
          ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(tagTxt, tx, ty + 0.5);
        } else {
          const px = dx + (it.dist / wallL) * dw, py = dy + (1 - it.z / wallH) * dh;
          ctx.fillStyle = meta.col; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI*2); ctx.fill(); ctx.stroke();
          ctx.font = "700 8.5px ui-monospace, monospace";
          const tw = ctx.measureText(meta.lbl).width + 8;
          const tx = Utils.clamp(px, dx + tw/2 + 2, dx + dw - tw/2 - 2);
          ctx.fillStyle = "rgba(15,23,42,0.86)";
          ctx.fillRect(tx - tw/2, py - 21, tw, 13);
          ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(meta.lbl, tx, py - 14.5);
        }
      }
      if (boxStart && boxCur) {
        ctx.strokeStyle = "#22c55e"; ctx.fillStyle = "rgba(34,197,94,0.25)"; ctx.lineWidth = 2;
        const bx = Math.min(boxStart.x, boxCur.x), by = Math.min(boxStart.y, boxCur.y), bw = Math.abs(boxCur.x - boxStart.x), bh = Math.abs(boxCur.y - boxStart.y);
        ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      }
      ctx.restore();
    }
  }

  function commitItems() {
    const w = ProjectStore.getWallById(wallId), st = ProjectStore.state;
    if (!w || !items.length) return;
    ProjectStore.snapshot();
    const v = Utils.wallVec(w);
    // SOLO FOTO INTERNE (osservatore dentro il vano che guarda la faccia interna della parete):
    // Se innerSide = +1 (muri CCW standard), guardando la parete dall'interno la propria DESTRA è -u -> flipLR = true!
    // Se innerSide = -1, guardando la parete dall'interno la propria DESTRA è +u -> flipLR = false!
    const side = w.innerSide || 1;
    const flipLR = side > 0;
    const mapBoxStart = (photoDist, itemW) => flipLR ? (v.len - (photoDist + itemW)) : photoDist;
    const mapPointS   = (photoDist) => flipLR ? (v.len - photoDist) : photoDist;
    let cOp = 0, cFu = 0, cMep = 0, cCol = 0;

    for (const it of items) {
      const meta = KIND_META[it.kind];
      if (!meta) continue; // Scarta qualsiasi elemento non censito

      if (meta.cat === "opening") {
        const isDoor = it.kind === "door" || it.kind === "door_entrance" || it.kind === "door_slide";
        const isAp = it.kind === "aperture" || it.kind === "aperture_arch";
        const isPF = it.kind === "french_door";
        const baseKind = isDoor ? "door" : (isAp ? "aperture" : (isPF ? "french_door" : "window"));
        const pref = baseKind === "door" ? "P" : (baseKind === "aperture" ? "A" : (baseKind === "french_door" ? "PF" : "F"));
        const code = pref + (st.openings.filter(o => o.kind === baseKind).length + 1);
        const opW = it.width || meta.defW, opH = it.height || meta.defH;
        const wallStart = mapBoxStart(it.dist, opW);
        st.openings.push({
          id: Utils.uid("op"), globalId: Utils.ifcGuid(),
          ifcClass: baseKind === "door" ? "IfcDoor" : "IfcWindow",
          kind: baseKind, code, origin:"photo", verifiedState:"to_verify", isEntrance: it.kind === "door_entrance", hostWallId: w.id,
          distanceFromStart: +Utils.clamp(wallStart, 0.05, Math.max(0.05, v.len - opW - 0.05)).toFixed(3),
          width: +opW.toFixed(2), height: +opH.toFixed(2),
          zElevation: baseKind === "window" ? +(it.z ?? meta.defZ).toFixed(2) : 0, side: 1,
          doorType: it.kind === "door_slide" ? "scorrevole" : "battente",
          openMode: it.kind === "window_vas" ? "vasistas" : "battente",
          archStyle: it.kind === "aperture_arch" ? "arch" : "rect",
          hasShutterBox: false, swingDir: "SX", swingSense: "spingere",
          leaves: it.leaves || (opW >= 1.15 ? 2 : 1)
        });
        cOp++;
      } else if (meta.cat === "furniture") {
        const L = +Utils.clamp(it.width || meta.defW, 0.30, v.len).toFixed(2);
        const P = meta.P || 0.60;
        const H = +Utils.clamp(it.height || meta.defH, 0.30, w.height).toFixed(2);
        const sStart = mapBoxStart(it.dist, L);
        const midS = Utils.clamp(sStart + L / 2, L / 2, Math.max(L / 2, v.len - L / 2));
        const targetDist = P / 2 + 0.02;
        const fx = +(w.x1 + v.ux * midS + v.nx * side * targetDist).toFixed(3);
        const fy = +(w.y1 + v.uy * midS + v.ny * side * targetDist).toFixed(3);
        const deg = (Math.atan2(-v.ny * side, -v.nx * side) * 180 / Math.PI) - 90;
        const rotDeg = Math.round(((deg % 360) + 360) % 360);
        const fuBase = {
          id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement",
          family: it.kind, variant: it.kind, kind: it.kind, label: meta.lbl,
          x: fx, y: fy, z: 0, L, P, H, rotDeg
        };
        if (it.kind === "wardrobe") {
          const doors = Math.max(1, Math.round(L / 0.55));
          Object.assign(fuBase, { variant: doors >= 3 ? "4a" : (doors === 2 ? "2a" : "1a"), doors, doorType: "battente", label: `Armadio ${doors} Ante` });
        } else if (it.kind === "kitchen") {
          Object.assign(fuBase, { family: "kitchen_fam", variant: "kitchen_poly_60", modStep: 0.60, label: `Cucina ${L.toFixed(2)}m` });
        } else if (it.kind === "sofa") {
          Object.assign(fuBase, { variant: L < 1.25 ? "1p" : (L < 1.85 ? "2p" : "3p"), label: L < 1.25 ? "Poltrona" : (L < 1.85 ? "Divano 2P" : "Divano 3P") });
        } else if (it.kind === "bed") {
          Object.assign(fuBase, { variant: L < 1.25 ? "single" : "double", label: L < 1.25 ? "Letto Sing." : "Letto Doppio" });
        } else if (it.kind === "table") {
          Object.assign(fuBase, { variant: "rect_160", hasChairs: true, chairCount: 4 });
        } else if (it.kind === "wc") {
          Object.assign(fuBase, { ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", variant: "wc_filo", wcType: "filo_muro" });
        } else if (it.kind === "bidet") {
          Object.assign(fuBase, { ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", variant: "bidet_filo", bidetType: "filo_muro" });
        } else if (it.kind === "sink") {
          Object.assign(fuBase, { ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", variant: "sink_rect", sinkShape: "rect", sinkPedestal: "semicolonna" });
        } else if (it.kind === "shower") {
          Object.assign(fuBase, { ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", variant: "shower_box", hasCabin: true });
        } else if (it.kind === "tv_unit" || it.kind === "plant") {
          fuBase.family = "other_fu";
        }
        st.furniture.push(fuBase);
        cFu++;
      } else if (meta.cat === "column") {
        const L = +Utils.clamp(it.width || 0.30, 0.15, 1.50).toFixed(2);
        const P = L;
        const sStart = mapBoxStart(it.dist, L);
        const midS = Utils.clamp(sStart + L / 2, L / 2, Math.max(L / 2, v.len - L / 2));
        const cx = +(w.x1 + v.ux * midS + v.nx * side * (P / 2)).toFixed(3);
        const cy = +(w.y1 + v.uy * midS + v.ny * side * (P / 2)).toFixed(3);
        st.columns.push({
          id: Utils.uid("col"), globalId: Utils.ifcGuid(), ifcClass: "IfcColumn",
          kind: it.kind, label: `${meta.lbl} ${(st.columns||[]).length+1}`,
          x: cx, y: cy, z: 0, L, P, H: w.height, rotDeg: Math.round(((v.angle * 180 / Math.PI) % 360 + 360) % 360)
        });
        cCol++;
      } else if (meta.cat === "mep") {
        const isBox = meta.mode === "box";
        const physM = isBox ? clampPhysicalBox(it.kind, it.width || meta.defW, it.height || meta.defH, it.z) : { width: meta.defW, height: meta.defH, z: it.z };
        const boxW = +physM.width.toFixed(2);
        const boxH = +physM.height.toFixed(2);
        const centerDist = isBox
          ? +(mapBoxStart(it.dist, boxW) + boxW / 2).toFixed(3)
          : +mapPointS(it.dist).toFixed(3);
        const centerZ = isBox
          ? +Utils.clamp((it.z || 0) + boxH / 2, 0.25, w.height - 0.15).toFixed(2)
          : +Utils.clamp(it.z || meta.defZ, 0.15, w.height - 0.12).toFixed(2);
        const radEl = Utils.clamp(Math.round(boxW / 0.10), 2, 30);
        const panelMod = Utils.clamp(Math.round(boxW / 0.03), 3, 36);
        const mepMap = {
          wall_sconce:     { kind: "wall_sconce",     ifcClass: "IfcLightFixture",             predefinedType: "POINTSOURCE",       family: "elec_base",    variant: "wall_sconce",     layer: "IMPIANTI_LUCE",         L: 0.14, H: 0.20, kw: "0.015", side: 1, label: "Punto Luce Parete" },
          switch:          { kind: "switch",          ifcClass: "IfcSwitchingDevice",          predefinedType: "TOGGLESWITCH",      family: "elec_base",    variant: "switch",          layer: "IMPIANTI_LUCE",         L: 0.12, H: 0.08, side: 1, label: "Interruttore" },
          outlet_503:      { kind: "outlet",          ifcClass: "IfcOutlet",                   predefinedType: "POWEROUTLET",       family: "outlets",      variant: "outlet_503",      layer: "IMPIANTI_FM",           L: 0.12, H: 0.08, boxType: "503",       side: 1, label: "Presa 503" },
          outlet_504:      { kind: "outlet",          ifcClass: "IfcOutlet",                   predefinedType: "POWEROUTLET",       family: "outlets",      variant: "outlet_504",      layer: "IMPIANTI_FM",           L: 0.15, H: 0.08, boxType: "504",       side: 1, label: "Presa 504" },
          outlet_505:      { kind: "outlet",          ifcClass: "IfcOutlet",                   predefinedType: "POWEROUTLET",       family: "outlets",      variant: "outlet_505",      layer: "IMPIANTI_FM",           L: 0.18, H: 0.08, boxType: "505",       side: 1, label: "Presa 505" },
          outlet_circ:     { kind: "outlet",          ifcClass: "IfcOutlet",                   predefinedType: "POWEROUTLET",       family: "outlets",      variant: "outlet_circ",     layer: "IMPIANTI_FM",           L: 0.08, H: 0.08, boxType: "Circolare", side: 1, label: "Presa Circ." },
          panel:           { kind: "panel",           ifcClass: "IfcElectricDistributionBoard",predefinedType: "DISTRIBUTIONBOARD", family: "panel",        variant: "q_9",             layer: "IMPIANTI_FM",           L: boxW, H: boxH, modules: panelMod, side: 1, label: `Quadro ${panelMod}M` },
          fancoil:         { kind: "fancoil",         ifcClass: "IfcUnitaryEquipment",         predefinedType: "FANCOIL",           family: "hvac",         variant: "fancoil",         layer: "IMPIANTI_IDRAULICI",    L: boxW, H: boxH, kw: "2.5", side: 1, label: "Fancoil" },
          ac_split:        { kind: "ac_split",        ifcClass: "IfcUnitaryEquipment",         predefinedType: "SPLITSYSTEM",       family: "hvac",         variant: "ac_split",        layer: "IMPIANTI_IDRAULICI",    L: boxW, H: boxH, kw: "3.5", side: 1, label: "Clima Split" },
          radiator:        { kind: "radiator",        ifcClass: "IfcSpaceHeater",              predefinedType: "RADIATOR",          family: "radiator",     variant: "alluminio",       layer: "IMPIANTI_IDRAULICI",    L: +(radEl*0.10).toFixed(2), H: boxH, mat: "Alluminio",   elements: radEl, side: 1, label: "term.allum." },
          rad_ghisa:       { kind: "radiator",        ifcClass: "IfcSpaceHeater",              predefinedType: "RADIATOR",          family: "radiator",     variant: "ghisa",           layer: "IMPIANTI_IDRAULICI",    L: +(radEl*0.10).toFixed(2), H: boxH, mat: "Ghisa",       elements: radEl, side: 1, label: "term.ghisa" },
          rad_termoarredo: { kind: "radiator",        ifcClass: "IfcSpaceHeater",              predefinedType: "RADIATOR",          family: "radiator",     variant: "termoarredo",     layer: "IMPIANTI_IDRAULICI",    L: boxW, H: boxH, mat: "Termoarredo", elements: 12, side: 1, label: "termoarr." },
          caldaia:         { kind: "caldaia",         ifcClass: "IfcBoiler",                   predefinedType: "WATER",             family: "boiler",       variant: "caldaia",         layer: "IMPIANTI_GAS",          L: boxW, H: boxH, install: "Interna", kw: "24", side: 1, label: "Caldaia" },
          scaldabagno_el:  { kind: "scaldabagno_el",  ifcClass: "IfcBoiler",                   predefinedType: "WATER",             family: "boiler",       variant: "scaldabagno_el",  layer: "IMPIANTI_IDRAULICI",    L: boxW, H: boxH, liters: 80,  kw: "1.5", side: 1, label: "Scaldab. El." },
          scaldaacqua_pdc: { kind: "scaldaacqua_pdc", ifcClass: "IfcBoiler",                   predefinedType: "WATER",             family: "boiler",       variant: "scaldaacqua_pdc", layer: "IMPIANTI_IDRAULICI",    L: boxW, H: boxH, liters: 150, kw: "1.8", side: 1, label: "Scald. PdC" },
          gas:             { kind: "gas",             ifcClass: "IfcBoiler",                   predefinedType: "WATER",             family: "boiler",       variant: "gas",             layer: "IMPIANTI_GAS",          L: 0.14, H: 0.14, side: 1, label: "Valvola Gas" },
          ext_polv:        { kind: "ext_polv",        ifcClass: "IfcFireSuppressionTerminal",  predefinedType: "USERDEFINED",       family: "fire_ext",     variant: "ext_polv",        layer: "SICUREZZA_ANTINCENDIO", L: 0.22, H: 0.58, extType: "Polvere", kg: 6, radius: 15, side: 1, label: "Estintore Polvere 6 kg" },
          idrante_45:      { kind: "idrante_45",      ifcClass: "IfcFireSuppressionTerminal",  predefinedType: "FIREHYDRANT",       family: "fire_hydrant", variant: "idrante_45",      layer: "SICUREZZA_ANTINCENDIO", L: boxW, H: boxH, radius: 20, side: 1, label: "Idrante UNI 45" },
          naspo:           { kind: "naspo",           ifcClass: "IfcFireSuppressionTerminal",  predefinedType: "HOSEREEL",          family: "fire_hydrant", variant: "naspo",           layer: "SICUREZZA_ANTINCENDIO", L: boxW, H: boxH, radius: 20, side: 1, label: "Naspo" },
          pulsante_em:     { kind: "pulsante_em",     ifcClass: "IfcAlarm",                    predefinedType: "BREAKGLASSBUTTON",  family: "fire_alarm",   variant: "pulsante_em",     layer: "SICUREZZA_ANTINCENDIO", L: 0.14, H: 0.14, side: 1, label: "Pulsante Emergenza" },
          sirena:          { kind: "sirena",          ifcClass: "IfcAlarm",                    predefinedType: "SIREN",             family: "fire_alarm",   variant: "sirena",          layer: "SICUREZZA_ANTINCENDIO", L: 0.22, H: 0.16, side: 1, label: "Sirena" },
          ril_gas:         { kind: "ril_gas",         ifcClass: "IfcSensor",                   predefinedType: "GASSENSOR",         family: "fire_sensor",  variant: "ril_gas",         layer: "SICUREZZA_ANTINCENDIO", L: 0.14, H: 0.12, side: 1, label: "Ril. Gas" },
          luce_em:         { kind: "luce_em",         ifcClass: "IfcLightFixture",             predefinedType: "SECURITYLIGHTING",  family: "fire_sign",    variant: "luce_em",         layer: "SICUREZZA_ANTINCENDIO", L: 0.32, H: 0.14, side: 1, label: "Luce Uscita" },
          cassetta_ps:     { kind: "cassetta_ps",     ifcClass: "IfcFurnishingElement",        predefinedType: "USERDEFINED",       family: "fire_sign",    variant: "cassetta_ps",     layer: "SICUREZZA_ANTINCENDIO", L: 0.36, H: 0.28, side: 1, label: "Pronto Soccorso" }
        };
        const m = mepMap[it.kind];
        if (m) {
          st.electrical.push({
            id: Utils.uid("el"), globalId: Utils.ifcGuid(), ...m,
            hostWallId: w.id, distanceFromStart: centerDist, zElevation: centerZ
          });
          cMep++;
        }
      }
    }
    const n = items.length; items = [];
    ProjectStore.emit("wall_photo_commit");
    close();
    const parts = [cOp ? `${cOp} infissi` : null, cFu ? `${cFu} arredi` : null, cMep ? `${cMep} impianti` : null, cCol ? `${cCol} strutture` : null].filter(Boolean).join(", ");
    Utils.toast(`✅ Inseriti su faccia interna Parete ${w.wallCode || ""}: ${parts || (n + " elementi")} (SX/DX allineati)!`, 3500);
  }

  function init() {
    if (!canvas) return;
    const selMain = document.getElementById("wpObjKind");
    if (selMain) buildKindSelect(selMain, "door");

    async function handleSelectedPhoto(inputEl) {
      const f = inputEl && inputEl.files && inputEl.files[0];
      if (!f) return;
      Utils.toast("⏳ Caricamento foto in corso...", 1500);
      const seq = ++loadSeq;
      const applyDecodedImg = (im, revokeUrl) => {
        try {
          const cleanUrl = Security.stripExifToDataUrl(im, 2048);
          const cleanIm = new Image();
          cleanIm.onload = () => {
            if (revokeUrl) try { URL.revokeObjectURL(revokeUrl); } catch (_) {}
            if (seq !== loadSeq) return;
            origDataUrl = cleanUrl; rectCanvas = null; detector=null; seeking=false; photoSavedToStore = false;
            srcImg = cleanIm; stage = "corners"; items = [];
            corners = [{x:0.12,y:0.12},{x:0.88,y:0.12},{x:0.88,y:0.88},{x:0.12,y:0.88}];
            syncControls(); resize(); render(); requestAnimationFrame(() => { resize(); render(); });
            Utils.toast("📷 Foto caricata! Posiziona i 4 pallini sugli angoli della parete.", 2400);
          };
          cleanIm.onerror = () => { if (revokeUrl) try { URL.revokeObjectURL(revokeUrl); } catch (_) {} Utils.toast("⚠️ Errore decodifica immagine", 3000); };
          cleanIm.src = cleanUrl;
        } catch (err) {
          if (revokeUrl) try { URL.revokeObjectURL(revokeUrl); } catch (_) {}
          Utils.toast("⚠️ " + (err && err.message ? err.message : "Errore immagine"), 3200);
        } finally {
          try { inputEl.value = ""; } catch (_) {}
        }
      };
      try {
        const chk = await Security.validateMagicBytes(f, false);
        if (!chk.ok) { try { inputEl.value = ""; } catch (_) {} Utils.toast("⚠️ " + chk.reason, 3200); return; }
        const objUrl = URL.createObjectURL(f);
        const im = new Image();
        im.onload = () => applyDecodedImg(im, objUrl);
        im.onerror = () => {
          try { URL.revokeObjectURL(objUrl); } catch (_) {}
          // Fallback to FileReader if Blob URL fails on restricted WebView
          const rd = new FileReader();
          rd.onload = ev => {
            const im2 = new Image();
            im2.onload = () => applyDecodedImg(im2, null);
            im2.onerror = () => { try { inputEl.value = ""; } catch (_) {} Utils.toast("⚠️ Formato foto non supportato dal browser (usa JPG/PNG)", 3400); };
            im2.src = ev.target.result;
          };
          rd.onerror = () => { try { inputEl.value = ""; } catch (_) {} Utils.toast("⚠️ Impossibile leggere il file selezionato", 3200); };
          rd.readAsDataURL(f);
        };
        im.src = objUrl;
      } catch (err) {
        try { inputEl.value = ""; } catch (_) {}
        Utils.toast("⚠️ Errore caricamento foto: " + (err && err.message ? err.message : ""), 3200);
      }
    }
    ["inputWallPhotoFile", "inputWallPhotoAny", "inputWallPhotoCam"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => handleSelectedPhoto(el));
    });
    document.getElementById("btnWpSaveRect").addEventListener("click", saveRectifiedToArchive);
    document.getElementById("btnWpExportJpg").addEventListener("click", exportRectifiedJPG);
    document.getElementById("btnWpRectify").addEventListener("click", rectifyWall);
    document.getElementById("btnWpEditCorners").addEventListener("click", () => { stage = "corners"; syncControls(); render(); });
    document.getElementById('btnWpSeek').onclick=()=>{seeking=!seeking;syncControls()};
    document.getElementById("btnWpAutoDetect").addEventListener("click", autoDetectOpenings);
    document.getElementById("btnWpClearItems").addEventListener("click", () => { items = []; syncControls(); render(); });
    document.getElementById("btnWpCommit").addEventListener("click", commitItems);

    const getP = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener("pointerdown", e => {
      if (stage === "empty") {
        const inp = document.getElementById("inputWallPhotoAny") || document.getElementById("inputWallPhotoFile");
        if (inp) inp.click();
        return;
      }
      canvas.setPointerCapture(e.pointerId); const pt = getP(e);
      if (stage === "corners") {
        dragCornerIdx = -1;
        corners.forEach((c, i) => {
          const px = viewRect.x + c.x * viewRect.w, py = viewRect.y + c.y * viewRect.h;
          if (Math.hypot(pt.x - px, pt.y - py) < 22) dragCornerIdx = i;
        });
      } else if (stage === "rectified") {
        if(seeking){seeking=false;boxStart=boxCur=null;syncControls();assistAt(pt);return}
        dragItem = null;
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i], meta = KIND_META[it.kind] || KIND_META.door;
          if (meta.mode !== "box") continue;
          const bx = viewRect.x + (it.dist / wallL) * viewRect.w;
          const bw = (it.width / wallL) * viewRect.w;
          const by = viewRect.y + (1 - (it.z + it.height) / wallH) * viewRect.h;
          const bh = (it.height / wallH) * viewRect.h;
          const hPts = [[bx, by, "tl"], [bx + bw, by, "tr"], [bx + bw, by + bh, "br"], [bx, by + bh, "bl"]];
          for (const [hx, hy, role] of hPts) {
            if (Math.hypot(pt.x - hx, pt.y - hy) < 18) {
              dragItem = { idx: i, role, x0: it.dist, x1: it.dist + it.width, z0: it.z, z1: it.z + it.height };
              break;
            }
          }
          if (dragItem) break;
        }
        if (!dragItem) { boxStart = pt; boxCur = pt; }
      }
    });
    canvas.addEventListener("pointermove", e => {
      const pt = getP(e);
      if (stage === "corners" && dragCornerIdx >= 0) {
        corners[dragCornerIdx] = { x: Utils.clamp((pt.x - viewRect.x) / viewRect.w, 0.01, 0.99), y: Utils.clamp((pt.y - viewRect.y) / viewRect.h, 0.01, 0.99) };
        render();
      } else if (stage === "rectified" && dragItem) {
        const it = items[dragItem.idx];it.isAuto=false;it.edited=true;delete it.ties;delete it.rawSize;
        const xm = cm(Utils.clamp(((pt.x - viewRect.x) / viewRect.w) * wallL, 0, wallL));
        const zm = cm(Utils.clamp((1 - (pt.y - viewRect.y) / viewRect.h) * wallH, 0, wallH));
        let x0 = dragItem.x0, x1 = dragItem.x1, z0 = dragItem.z0, z1 = dragItem.z1;
        if (dragItem.role === "tl" || dragItem.role === "bl") x0 = Math.min(xm, x1 - 0.25);
        if (dragItem.role === "tr" || dragItem.role === "br") x1 = Math.max(xm, x0 + 0.25);
        if (dragItem.role === "tl" || dragItem.role === "tr") z1 = Math.max(zm, z0 + 0.25);
        if (dragItem.role === "bl" || dragItem.role === "br") z0 = Math.min(zm, z1 - 0.25);
        it.dist = +x0.toFixed(2); it.width = +(x1 - x0).toFixed(2);
        it.z = +z0.toFixed(2); it.height = +(z1 - z0).toFixed(2);
        syncControls(); render();
      } else if (stage === "rectified" && boxStart) {
        boxCur = pt; render();
      }
    });
    canvas.addEventListener("pointerup", () => {
      if (stage === "corners") { dragCornerIdx = -1; render(); return; }
      if (stage === "rectified" && dragItem) { dragItem = null; syncControls(); render(); return; }
      if (stage === "rectified" && boxStart && boxCur) {
        const kind = document.getElementById("wpObjKind").value;
        const meta = KIND_META[kind] || KIND_META.door;
        const x0 = Utils.clamp((Math.min(boxStart.x, boxCur.x) - viewRect.x) / viewRect.w, 0, 1);
        const x1 = Utils.clamp((Math.max(boxStart.x, boxCur.x) - viewRect.x) / viewRect.w, 0, 1);
        const y0 = Utils.clamp((Math.min(boxStart.y, boxCur.y) - viewRect.y) / viewRect.h, 0, 1);
        const y1 = Utils.clamp((Math.max(boxStart.y, boxCur.y) - viewRect.y) / viewRect.h, 0, 1);
        const dragPx = Math.hypot(boxCur.x - boxStart.x, boxCur.y - boxStart.y);
        if (meta.mode === "box") {
          const minW = Math.min(0.25, meta.defW * 0.6), minH = Math.min(0.20, meta.defH * 0.6);
          const wM = dragPx > 14 ? cm(Utils.clamp((x1 - x0) * wallL, minW, wallL - 0.05)) : meta.defW;
          const hM = dragPx > 14 ? cm(Utils.clamp((y1 - y0) * wallH, minH, wallH - 0.05)) : meta.defH;
          const dM = cm(Utils.clamp((dragPx > 14 ? x0 : Math.max(0, x0 - (wM / wallL) / 2)) * wallL, 0.0, Math.max(0.0, wallL - wM)));
          const zRaw = cm(Utils.clamp((1 - y1) * wallH, 0, Math.max(0, wallH - hM)));
          const floorPinned = (meta.cat === "furniture" || meta.cat === "column" || kind === "door" || kind === "door_entrance" || kind === "door_slide" || kind === "french_door" || kind === "aperture" || kind === "aperture_arch");
          const zM = floorPinned ? 0 : (dragPx > 14 ? zRaw : meta.defZ);
          const physB = clampPhysicalBox(kind, wM, hM, zM);
          items.push(OpeningSizes.propose({ kind, label: meta.lbl, dist: dM, z: physB.z, width: physB.width, height: physB.height, isAuto: false },wallL,wallH));
        } else {
          const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
          const dM = cm(Utils.clamp(cx * wallL, 0.06, wallL - 0.06));
          const zM = cm(Utils.clamp((1 - cy) * wallH, 0.15, wallH - 0.12));
          items.push({ kind, label: meta.lbl, dist: dM, z: zM, width: meta.defW, height: meta.defH, isAuto: false });
        }
        boxStart = null; boxCur = null;
        syncControls(); render();
      }
    });
  }
  function openWithRectifiedCanvas(wid, preRectCanvas, customNote = "") {
    const w = ProjectStore.getWallById(wid);
    if (!w || !preRectCanvas) return Utils.toast("Parete non trovata!");
    resetPhoto(); wallId = w.id; renderSavedWallPhotosBadge();
    wallL = +Utils.wallVec(w).len.toFixed(2);
    wallH = +(w.height || ProjectStore.state.roomHeight).toFixed(2);
    items = [];
    srcImg = preRectCanvas;
    rectCanvas = preRectCanvas; detector=null;seeking=false;
    stage = "rectified";
    document.getElementById("wpModalTitle").innerHTML = `📷 Parete ${Security.escHtml(w.wallCode || "")} da 360° (${wallL.toFixed(2)} × ${wallH.toFixed(2)} m) <button class="btn sm" onclick="WallPhoto.close()">✕</button>`;
    document.getElementById("modalWallPhoto").classList.add("open");
    syncControls();
    if (customNote) { const h = document.getElementById("wpHint"); if (h) h.innerHTML = `✨ <b>${Security.escHtml(customNote)}</b> — Premi <b>🔍 Rileva Censiti</b> oppure traccia un riquadro/punto!`; }
    requestAnimationFrame(() => { resize(); render(); });
  }
  function removeItem(idx) { items.splice(idx, 1); syncControls(); render(); }
  return { init, open, openWithRectifiedCanvas, close, removeItem, changeItemKind, saveRectifiedToArchive, exportRectifiedJPG };
})();

/* ============================================================================
   MODULE 13: OFF-SQUARE TRIANGULATION SOLVER (4 Sides + Diagonal / 2 Sides + Diagonal)
   ============================================================================ */
