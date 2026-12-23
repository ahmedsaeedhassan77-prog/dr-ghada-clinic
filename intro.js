(function () {
  var KEY = "ghada-intro-seen";
  var o = document.getElementById("introOverlay");
  if (!o) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = false;
  try { seen = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  if (seen || reduce) {
    if (o.parentNode) o.parentNode.removeChild(o);
    return;
  }
  try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
  document.documentElement.classList.add("intro-lock");
  window.__introShown = true;
  setTimeout(function () {
    document.documentElement.classList.remove("intro-lock");
  }, 8000);
})();
