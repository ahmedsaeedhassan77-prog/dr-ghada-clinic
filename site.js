/* عداد الزوار: بيسجل زيارة واحدة لكل جلسة، والرقم بيظهر في لوحة الحجوزات بس */
(function () {
  try {
    var cfg = window.CLINIC_CONFIG;
    if (!cfg || !cfg.supabaseUrl || !cfg.supabaseKey) return;
    if (/bot|crawl|spider|headless|preview|monitor|slurp|facebookexternalhit/i.test(navigator.userAgent || "")) return;
    var id = sessionStorage.getItem("ghadaVisitId");
    if (!id) {
      id = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      sessionStorage.setItem("ghadaVisitId", id);
    }
    if (sessionStorage.getItem("ghadaVisitLogged")) return;
    fetch(cfg.supabaseUrl + "/rest/v1/rpc/track_visit", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_id: id }),
      keepalive: true
    }).then(function (res) {
      if (res && res.ok) sessionStorage.setItem("ghadaVisitLogged", "1");
    }).catch(function () {});
  } catch (e) {}
})();

/* منع تضمين الموقع جوه iframe على موقع تاني.
   GitHub Pages مبيسمحش بإضافة هيدرز، فالمنع هنا بالجافاسكريبت. */
(function () {
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location.href;
      document.documentElement.style.display = "none";
    }
  } catch (e) {
    document.documentElement.style.display = "none";
  }
})();
