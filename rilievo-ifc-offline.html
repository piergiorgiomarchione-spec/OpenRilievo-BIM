const MediaStore = (() => {
  const mem = new Map();
  const MAX_PORTABLE_BYTES = 40 * 1024 * 1024;
  const keyFor = (roomId, projId = null, floorId = null) => {
    const pid = projId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const fid = floorId || (ProjectStore.state && ProjectStore.state.activeFloorId) || "fl_0";
    return `${pid}__${fid}__${roomId || "default"}`;
  };
  const legacyKeyFor = (roomId, projId = null) => `${projId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj"}__${roomId || "default"}`;

  function savePhoto(roomId, dataUrl, opts = {}) {
    if (!roomId || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
      return Promise.resolve({ ok: false, error: "Payload immagine non valido" });
    }
    const pid = opts.projectId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const fid = opts.floorId || (ProjectStore.state && ProjectStore.state.activeFloorId) || "fl_0";
    const k = keyFor(roomId, pid, fid);
    const sha256 = Security.sha256Hex(dataUrl);
    mem.set(k, dataUrl);
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve({ ok: true, mode: "memory", key: k, sha256 });
    return new Promise((res) => {
      try {
        const tx = db.transaction("media360", "readwrite");
        tx.objectStore("media360").put({
          key: k, projectId: pid, floorId: fid, roomId,
          dataUrl, sha256, bytes: dataUrl.length, updatedAt: Date.now()
        });
        tx.oncomplete = () => {
          try {
            const rtx = db.transaction("media360", "readonly");
            const req = rtx.objectStore("media360").get(k);
            req.onsuccess = () => {
              const stored = req.result;
              if (!stored || stored.sha256 !== sha256 || stored.dataUrl !== dataUrl) {
                mem.delete(k);
                return res({ ok: false, error: "Verifica rilettura media360 fallita" });
              }
              res({ ok: true, mode: "indexeddb", key: k, sha256 });
            };
            req.onerror = () => res({ ok: false, error: "Errore rilettura media360" });
          } catch (rerr) { res({ ok: false, error: String(rerr && rerr.message || rerr) }); }
        };
        tx.onerror = () => { mem.delete(k); res({ ok: false, error: tx.error ? tx.error.message : "Errore scrittura media" }); };
        tx.onabort = () => { mem.delete(k); res({ ok: false, error: "Transazione media annullata" }); };
      } catch (err) { mem.delete(k); res({ ok: false, error: String(err && err.message || err) }); }
    });
  }

  function loadPhoto(roomId, opts = {}) {
    const pid = opts.projectId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const fid = opts.floorId || (ProjectStore.state && ProjectStore.state.activeFloorId) || "fl_0";
    const k = keyFor(roomId, pid, fid), lk = legacyKeyFor(roomId, pid);
    if (mem.has(k)) return Promise.resolve(mem.get(k));
    if (mem.has(lk)) return Promise.resolve(mem.get(lk));
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve(null);
    return new Promise(res => {
      try {
        const store = db.transaction("media360", "readonly").objectStore("media360");
        const req = store.get(k);
        req.onsuccess = () => {
          if (req.result && req.result.dataUrl) { mem.set(k, req.result.dataUrl); return res(req.result.dataUrl); }
          const req2 = store.get(lk);
          req2.onsuccess = () => { const v = req2.result ? req2.result.dataUrl : null; if (v) mem.set(lk, v); res(v); };
          req2.onerror = () => res(null);
        };
        req.onerror = () => res(null);
      } catch (_) { res(null); }
    });
  }

  function listProjectMediaRecords(projId) {
    if (!projId) return Promise.resolve([]);
    const prefix = `${projId}__`;
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) {
      const out = [];
      for (const [k, v] of mem.entries()) {
        if (k.startsWith(prefix)) {
          const parts = k.split("__");
          out.push({ key: k, projectId: projId, floorId: parts.length >= 3 ? parts[1] : "fl_0", roomId: parts[parts.length - 1], dataUrl: v, sha256: Security.sha256Hex(v) });
        }
      }
      for (const r of wallMem.values()) if (r.projectId === projId) out.push(r);
      return Promise.resolve(out);
    }
    return new Promise(res => {
      try {
        const req = db.transaction("media360", "readonly").objectStore("media360").getAll();
        req.onsuccess = () => {
          const rows = (req.result || []).filter(r => r && (r.projectId === projId || (typeof r.key === "string" && r.key.startsWith(prefix))));
          res(rows);
        };
        req.onerror = () => res([]);
      } catch (_) { res([]); }
    });
  }

  function deleteProjectMedia(projId, opts = {}) {
    if (!projId) return Promise.resolve({ ok: true, removed: 0, remaining: 0 });
    const prefix = `${projId}__`;
    const keepLegacy = !!opts.keepLegacy;
    let removed = 0;
    for (const [k,v] of wallMem) if (v.projectId === projId) wallMem.delete(k);
    for (const k of [...mem.keys()]) {
      if (k.startsWith(prefix)) {
        const isLegacy = k.split("__").length === 2;
        if (keepLegacy && isLegacy) continue;
        mem.delete(k); removed++;
      }
    }
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve({ ok: true, removed, remaining: 0 });
    return new Promise((res) => {
      try {
        const tx = db.transaction("media360", "readwrite");
        const st = tx.objectStore("media360");
        const req = st.getAllKeys();
        req.onsuccess = () => {
          for (const key of (req.result || [])) {
            if (typeof key === "string" && key.startsWith(prefix)) {
              const isLegacy = key.split("__").length === 2;
              if (keepLegacy && isLegacy) continue;
              st.delete(key); removed++;
            }
          }
        };
        tx.oncomplete = async () => {
          const left = await listProjectMediaRecords(projId);
          const rem = keepLegacy ? left.filter(r => r.key.split("__").length >= 3).length : left.length;
          res({ ok: rem === 0, removed, remaining: rem });
        };
        tx.onerror = () => res({ ok: false, removed, error: tx.error ? tx.error.message : "Errore eliminazione media" });
        tx.onabort = () => res({ ok: false, removed, error: "Transazione eliminazione media annullata" });
      } catch (err) { res({ ok: false, removed, error: String(err && err.message || err) }); }
    });
  }

  async function duplicateProjectMedia(srcProjId, dstProjId) {
    if (!srcProjId || !dstProjId || srcProjId === dstProjId) return { ok: true, copied: 0 };
    const rows = await listProjectMediaRecords(srcProjId);
    let copied = 0;
    for (const r of rows) {
      if (!r || !r.dataUrl) continue;
      const parts = String(r.key || "").split("__");
      const fid = r.floorId || (parts.length >= 3 ? parts[1] : "fl_0");
      const rid = r.roomId || parts[parts.length - 1];
      const sr = r.kind === "wall_photo" ? await saveWallPhoto({
        ...r, projectId:dstProjId, cleanDataUrl:r.dataUrl, includeOriginal:!!r.originalDataUrl
      }) : await savePhoto(rid, r.dataUrl, { projectId: dstProjId, floorId: fid });
      if (!sr.ok) throw new Error(sr.error || "Copia della foto non riuscita");
      if (sr.ok) copied++;
    }
    return { ok: true, copied };
  }

  const wallMem = new Map();
  const wallKeyFor = (projId, floorId, wallId, photoId) => `${projId}__wp__${floorId || "fl_0"}__${wallId || "w"}__${photoId || Utils.uid("wp")}`;

  async function saveWallPhoto(opts = {}) {
    const pid = opts.projectId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const fid = opts.floorId || (ProjectStore.state && ProjectStore.state.activeFloorId) || "fl_0";
    const wid = Security.safeId(opts.wallId, "w");
    const photoId = Security.safeId(opts.photoId || Utils.uid("wp"), "wp");
    const cleanDataUrl = opts.cleanDataUrl;
    if (typeof cleanDataUrl !== "string" || !cleanDataUrl.startsWith("data:image/")) {
      return { ok: false, error: "Immagine raddrizzata non valida" };
    }
    const sha256 = Security.sha256Hex(cleanDataUrl);
    const origUrl = (opts.includeOriginal && typeof opts.originalDataUrl === "string" && opts.originalDataUrl.startsWith("data:image/")) ? opts.originalDataUrl : null;
    const rec = {
      key: wallKeyFor(pid, fid, wid, photoId),
      kind: "wall_photo",
      projectId: pid, floorId: fid, wallId: wid, photoId,
      linked360RoomId: opts.linked360RoomId ? Security.safeId(opts.linked360RoomId, "rm") : null,
      revision: Number(opts.revision || (ProjectStore.state && ProjectStore.state.revision) || 1),
      label: Security.safeStr(opts.label || "Prospetto parete", 64),
      dataUrl: cleanDataUrl, sha256, bytes: cleanDataUrl.length,
      annotations: Array.isArray(opts.annotations) ? JSON.parse(JSON.stringify(opts.annotations)) : [],
      originalDataUrl: origUrl,
      originalSha256: origUrl ? Security.sha256Hex(origUrl) : null,
      updatedAt: Date.now()
    };
    wallMem.set(rec.key, rec);
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return { ok: true, mode: "memory", photoId, key: rec.key, sha256 };
    return new Promise((res) => {
      try {
        const tx = db.transaction("media360", "readwrite");
        tx.objectStore("media360").put(rec);
        tx.oncomplete = () => res({ ok: true, mode: "indexeddb", photoId, key: rec.key, sha256 });
        tx.onerror = () => { wallMem.delete(rec.key); res({ ok: false, error: tx.error ? tx.error.message : "Errore scrittura foto parete" }); };
      } catch (err) { wallMem.delete(rec.key); res({ ok: false, error: String(err && err.message || err) }); }
    });
  }

  async function listWallPhotos(projId, wallId = null) {
    const pid = projId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const rows = await listProjectMediaRecords(pid);
    const dbWall = rows.filter(r => r && (r.kind === "wall_photo" || String(r.key || "").includes("__wp__")));
    const byKey = new Map(dbWall.map(r => [r.key, r]));
    for (const [k, v] of wallMem.entries()) if (v.projectId === pid) byKey.set(k, v);
    const all = [...byKey.values()];
    return wallId ? all.filter(r => r.wallId === wallId) : all;
  }

  async function exportProjectMediaBundle(projId, maxBytes = MAX_PORTABLE_BYTES) {
    const rows = await listProjectMediaRecords(projId);
    const allWithWall = new Map(rows.map(r => [r.key, r]));
    for (const [k, v] of wallMem.entries()) if (v.projectId === projId) allWithWall.set(k, v);
    const validRows = [...allWithWall.values()].filter(r => r && typeof r.dataUrl === "string" && r.dataUrl.startsWith("data:image/"));
    const items = [];
    let totalBytes = 0, omitted = 0;
    for (const r of validRows) {
      const sz = r.dataUrl.length + (r.originalDataUrl ? r.originalDataUrl.length : 0);
      if (maxBytes > 0 && totalBytes + sz > maxBytes) { omitted++; continue; }
      totalBytes += sz;
      const isWall = r.kind === "wall_photo" || String(r.key || "").includes("__wp__");
      items.push({
        kind: isWall ? "wall_photo" : "photo360",
        floorId: r.floorId || "fl_0",
        roomId: r.roomId || "default",
        wallId: r.wallId || null,
        photoId: r.photoId || null,
        linked360RoomId: r.linked360RoomId || null,
        label: r.label || "",
        annotations: Array.isArray(r.annotations) ? r.annotations : undefined,
        legacy: !isWall && String(r.key || "").split("__").length === 2,
        bytes: sz,
        sha256: r.sha256 || Security.sha256Hex(r.dataUrl),
        dataUrl: r.dataUrl,
        originalDataUrl: r.originalDataUrl || undefined,
        originalSha256: r.originalSha256 || undefined
      });
    }
    return {
      format: "OpenRilievo_MediaBundle_v2",
      projectId: projId, maxBytes, totalBytes,
      expectedCount: validRows.length,
      includedCount: items.length,
      excludedCount: omitted,
      omitted, isPartial: omitted > 0, count: items.length, items
    };
  }

  // Validate all attachments before starting the project + media transaction.
  function prepareAttachments(bundle, projectId) {
    const seen = new Set();
    let size = 0;
    if (!Array.isArray(bundle.items) || (bundle.includedCount != null && bundle.includedCount !== bundle.items.length))
      throw new Error("Numero di allegati incoerente");
    return bundle.items.map(it => {
      const wall = it.kind === "wall_photo";
      const floorId = Security.safeId(it.floorId || "fl_0");
      const roomId = Security.safeId(it.roomId || "default");
      const wallId = Security.safeId(it.wallId || "w");
      const photoId = Security.safeId(it.photoId || Utils.uid("wp"));
      const key = wall ? wallKeyFor(projectId, floorId, wallId, photoId) : keyFor(roomId, projectId, floorId);
      if (seen.has(key)) throw new Error("Allegato duplicato");
      seen.add(key);
      const dataUrl = it.dataUrl, originalDataUrl = it.originalDataUrl || null;
      for (const url of [dataUrl, ...(originalDataUrl ? [originalDataUrl] : [])]) {
        if (typeof url !== "string" || !/^data:image\/(jpeg|png|webp);base64,/i.test(url))
          throw new Error("Formato foto non supportato");
        size += url.length;
        if (size > MAX_PORTABLE_BYTES) throw new Error("Foto oltre il limite di 40 MiB");
      }
      const sha256 = Security.sha256Hex(dataUrl);
      const originalSha256 = originalDataUrl ? Security.sha256Hex(originalDataUrl) : null;
      if ((it.sha256 && it.sha256 !== sha256) || (it.originalSha256 && it.originalSha256 !== originalSha256))
        throw new Error("Verifica integrità foto fallita");
      const common = { key, projectId, floorId, dataUrl, sha256, bytes:dataUrl.length, updatedAt:Date.now() };
      return wall ? { ...common, kind:"wall_photo", wallId, photoId, originalDataUrl, originalSha256,
        label:Security.safeStr(it.label,"Prospetto parete",64), annotations:Array.isArray(it.annotations) ? it.annotations : [],
        linked360RoomId:it.linked360RoomId ? Security.safeId(it.linked360RoomId) : null
      } : { ...common, roomId };
    });
  }
  function invalidateAttachments(rows) {
    for (const row of rows) { mem.delete(row.key); wallMem.delete(row.key); }
  }
  async function importProjectMediaBundle(bundle, targetProjId) {
    if (!bundle || !Array.isArray(bundle.items) || !targetProjId) return { ok: true, restored: 0, failed: 0 };
    let restored = 0, failed = 0, totalBytes = 0;
    for (const it of bundle.items) {
      if (!it || typeof it.dataUrl !== "string" || !it.dataUrl.startsWith("data:image/")) { failed++; continue; }
      totalBytes += it.dataUrl.length;
      if (totalBytes > MAX_PORTABLE_BYTES) { failed++; continue; }
      const calc = Security.sha256Hex(it.dataUrl);
      if (it.sha256 && it.sha256 !== calc) { failed++; continue; }
      const sr = (it.kind === "wall_photo")
        ? await saveWallPhoto({
            projectId: targetProjId, floorId: Security.safeId(it.floorId, "fl_0"),
            wallId: Security.safeId(it.wallId, "w"), photoId: it.photoId,
            linked360RoomId: it.linked360RoomId, label: it.label,
            cleanDataUrl: it.dataUrl, annotations: it.annotations,
            includeOriginal: !!it.originalDataUrl, originalDataUrl: it.originalDataUrl
          })
        : await savePhoto(Security.safeId(it.roomId, "rm"), it.dataUrl, {
            projectId: targetProjId,
            floorId: Security.safeId(it.floorId, "fl_0")
          });
      if (sr.ok) restored++; else failed++;
    }
    return { ok: failed === 0, restored, failed };
  }

  function clearMemoryCache() { mem.clear(); wallMem.clear(); }

  return { prepareAttachments, invalidateAttachments, savePhoto, loadPhoto, saveWallPhoto, listWallPhotos, deleteProjectMedia, listProjectMediaRecords, duplicateProjectMedia, exportProjectMediaBundle, importProjectMediaBundle, clearMemoryCache, keyFor, MAX_PORTABLE_BYTES };
})();
