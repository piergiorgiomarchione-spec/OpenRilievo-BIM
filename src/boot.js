(function captureCleanDistributionTemplate() {
  try {
    if (typeof document !== "undefined" && document.documentElement) {
      const clone = document.documentElement.cloneNode(true);
      clone.querySelectorAll("script[src], link[href]").forEach(el => {
        const attr = el.getAttribute("src") || el.getAttribute("href") || "";
        if (/kaspersky|me\.kis\.v2\.scr|extension|chrome-extension|moz-extension/i.test(attr) || (el.tagName === "SCRIPT" && el.hasAttribute("src") && !attr.startsWith("./") && !attr.startsWith("blob:"))) {
          el.remove();
        }
      });
      window.__OPENRILIEVO_CLEAN_HTML__ = "<!DOCTYPE html>\n" + clone.outerHTML;
    }
  } catch (_) {}
})();
window.addEventListener("DOMContentLoaded", () => {
  UI.boot(); WallPhoto.init(); Triangulate.init(); DXFImporter.init(); OpeningReview.init(); FeedbackHub.init(); GuidedTour.init();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});

if (typeof window !== "undefined" && typeof URLSearchParams !== "undefined") {
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("guided") === "1" && typeof ControlManage !== "undefined") {
      setTimeout(() => ControlManage.startGuidedRoom4x3(), 180);
    }
  } catch (_) {}
}
