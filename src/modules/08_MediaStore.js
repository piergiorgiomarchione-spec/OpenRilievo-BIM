const MediaStore = (() => {
  const mem = new Map();
  const keyFor = (roomId, projId = null, floorId = null) => {
    const pid = projId || (ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj";
    const fid = floorId || (ProjectStore.state && ProjectStore.state.activeFloorId) || "fl_0";
    return `${pid}__${fid}__${roomId || "default"}`;
  };
  const legacyKeyFor = (roomId) => `${(ProjectStore.getActiveProjId && ProjectStore.getActiveProjId()) || "proj"}__${roomId || "default"}`;
  function savePhoto(roomId, dataUrl) {
    const k = keyFor(roomId);
    mem.set(k, dataUrl);
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve({ ok: true, mode: "memory" });
    return new Promise((res) => {
      try {
        const tx = db.transaction("media360", "readwrite");
        tx.objectStore("media360").put({ key: k, projectId: ProjectStore.getActiveProjId(), floorId: ProjectStore.state.activeFloorId || "fl_0", roomId, dataUrl, updatedAt: Date.now() });
        tx.oncomplete = () => res({ ok: true, mode: "indexeddb" });
        tx.onerror = () => res({ ok: false, error: tx.error ? tx.error.message : "Errore scrittura media" });
        tx.onabort = () => res({ ok: false, error: "Transazione media annullata" });
      } catch (err) { res({ ok: false, error: String(err && err.message || err) }); }
    });
  }
  function loadPhoto(roomId) {
    const k = keyFor(roomId), lk = legacyKeyFor(roomId);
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
          req2.onsuccess = () => { const v = req2.result ? req2.result.dataUrl : null; if (v) mem.set(k, v); res(v); };
          req2.onerror = () => res(null);
        };
        req.onerror = () => res(null);
      } catch (_) { res(null); }
    });
  }
  function deleteProjectMedia(projId) {
    if (!projId) return Promise.resolve(0);
    const prefix = `${projId}__`;
    let removed = 0;
    for (const k of [...mem.keys()]) { if (k.startsWith(prefix)) { mem.delete(k); removed++; } }
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve(removed);
    return new Promise((res) => {
      try {
        const tx = db.transaction("media360", "readwrite");
        const st = tx.objectStore("media360");
        const req = st.getAllKeys();
        req.onsuccess = () => {
          for (const key of (req.result || [])) {
            if (typeof key === "string" && key.startsWith(prefix)) { st.delete(key); removed++; }
          }
        };
        tx.oncomplete = () => res(removed);
        tx.onerror = () => res(removed);
        tx.onabort = () => res(removed);
      } catch (_) { res(removed); }
    });
  }
  return { savePhoto, loadPhoto, deleteProjectMedia, keyFor };
})();
