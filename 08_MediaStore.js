const MediaStore = (() => {
  const mem = new Map();
  const keyFor = (roomId) => `${ProjectStore.getActiveProjId() || "proj"}__${roomId || "default"}`;
  function savePhoto(roomId, dataUrl) {
    const k = keyFor(roomId);
    mem.set(k, dataUrl);
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (db && db.objectStoreNames.contains("media360")) {
      try { db.transaction("media360", "readwrite").objectStore("media360").put({ key: k, dataUrl, updatedAt: Date.now() }); } catch (_) {}
    }
  }
  function loadPhoto(roomId) {
    const k = keyFor(roomId);
    if (mem.has(k)) return Promise.resolve(mem.get(k));
    const db = ProjectStore.getDB && ProjectStore.getDB();
    if (!db || !db.objectStoreNames.contains("media360")) return Promise.resolve(null);
    return new Promise(res => {
      try {
        const req = db.transaction("media360", "readonly").objectStore("media360").get(k);
        req.onsuccess = () => { const v = req.result ? req.result.dataUrl : null; if (v) mem.set(k, v); res(v); };
        req.onerror = () => res(null);
      } catch (_) { res(null); }
    });
  }
  return { savePhoto, loadPhoto };
})();

