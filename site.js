(function () {
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-stuck", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  var items = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (!items.length) return;

  function show(el) { el.classList.add("in"); }

  function revealVisible() {
    var vh = window.innerHeight || 800;
    items.forEach(function (el) {
      if (el.classList.contains("in")) return;
      var box = el.getBoundingClientRect();
      if (box.top < vh * 0.95 && box.bottom > 0) show(el);
    });
  }

  if (!("IntersectionObserver" in window)) {
    items.forEach(show);
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  items.forEach(function (el) { io.observe(el); });
  window.addEventListener("load", revealVisible);
  setTimeout(revealVisible, 900);
})();

(function () {
  var o = document.getElementById("introOverlay");
  if (!o || !window.__introShown) {
    document.documentElement.classList.remove("intro-lock");
    return;
  }
  var closed = false;
  function finish() {
    if (closed) return;
    closed = true;
    document.documentElement.classList.remove("intro-lock");
    o.classList.add("intro-out");
    setTimeout(function () {
      if (o.parentNode) o.parentNode.removeChild(o);
    }, 500);
  }
  var timer = setTimeout(finish, 5150);
  var skip = o.querySelector(".intro-skip");
  if (skip) {
    skip.addEventListener("click", function () {
      clearTimeout(timer);
      finish();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      clearTimeout(timer);
      finish();
    }
  });
})();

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
