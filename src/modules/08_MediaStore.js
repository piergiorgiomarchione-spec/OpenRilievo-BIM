const MediaStore = (() => {
  const mem = new Map();
  const MAX_PORTABLE_BYTES = 25 * 1024 * 1024;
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
      const sr = await savePhoto(rid, r.dataUrl, { projectId: dstProjId, floorId: fid });
      if (sr.ok) copied++;
    }
    return { ok: true, copied };
  }

  async function exportProjectMediaBundle(projId, maxBytes = MAX_PORTABLE_BYTES) {
    const rows = await listProjectMediaRecords(projId);
    const items = [];
    let totalBytes = 0, omitted = 0;
    for (const r of rows) {
      if (!r || typeof r.dataUrl !== "string") continue;
      const sz = r.dataUrl.length;
      if (totalBytes + sz > maxBytes) { omitted++; continue; }
      totalBytes += sz;
      items.push({
        floorId: r.floorId || "fl_0",
        roomId: r.roomId || "default",
        legacy: String(r.key || "").split("__").length === 2,
        bytes: sz,
        sha256: r.sha256 || Security.sha256Hex(r.dataUrl),
        dataUrl: r.dataUrl
      });
    }
    return { format: "OpenRilievo_MediaBundle_v1", projectId: projId, maxBytes, totalBytes, omitted, count: items.length, items };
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
      const sr = await savePhoto(Security.safeId(it.roomId, "rm"), it.dataUrl, {
        projectId: targetProjId,
        floorId: Security.safeId(it.floorId, "fl_0")
      });
      if (sr.ok) restored++; else failed++;
    }
    return { ok: failed === 0, restored, failed };
  }

  function clearMemoryCache() { mem.clear(); }

  return { savePhoto, loadPhoto, deleteProjectMedia, listProjectMediaRecords, duplicateProjectMedia, exportProjectMediaBundle, importProjectMediaBundle, clearMemoryCache, keyFor, MAX_PORTABLE_BYTES };
})();
