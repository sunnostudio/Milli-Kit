// Milli Kit — Service Worker registration (shared by home and tool pages)
(function () {
  if (!("serviceWorker" in navigator)) return;
  var host = location.hostname;
  if (location.protocol !== "https:" && host !== "localhost" && host !== "127.0.0.1") return;

  // Resolve /sw.js from this script's location so it works from /profile/ too.
  var script = document.currentScript;
  var src = script && script.src ? script.src : location.href;
  var swUrl = new URL("sw.js", src).href;

  navigator.serviceWorker.register(swUrl).catch(function () {});
})();
