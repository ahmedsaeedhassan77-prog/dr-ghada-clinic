(function () {
  "use strict";

  /* 1) قائمة الموبايل */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");

  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });

    nav.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") {
        nav.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* 2) هيدر بيتقلّب لما تنزل بالصفحة */
  var header = document.getElementById("header");
  if (header) {
    var onScroll = function () {
      if (window.scrollY > 12) {
        header.classList.add("is-scrolled");
      } else {
        header.classList.remove("is-scrolled");
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* 3) ظهور ناعم للأقسام وانت بتنزل */
  var reveals = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || !("IntersectionObserver" in window)) {
    for (var r = 0; r < reveals.length; r++) {
      reveals[r].classList.add("is-visible");
    }
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var el = entry.target;
          var siblings = el.parentElement ? el.parentElement.children : [];
          var idx = Array.prototype.indexOf.call(siblings, el);
          var delay = Math.min(idx, 5) * 70;
          el.style.transitionDelay = delay + "ms";
          el.classList.add("is-visible");
          io.unobserve(el);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -40px 0px" });

    for (var k = 0; k < reveals.length; k++) {
      io.observe(reveals[k]);
    }

    /* شبكة أمان: لو أي حاجة ما ظهرتش لأي سبب، تظهر لوحدها بعد شوية */
    window.setTimeout(function () {
      for (var m = 0; m < reveals.length; m++) {
        reveals[m].classList.add("is-visible");
      }
    }, 2600);
  }

  /* 4) الخريطة التفاعلية (Leaflet + OpenStreetMap، من غير أي مفتاح) */
  var mapEl = document.getElementById("clinicMap");
  if (mapEl && window.L) {
    var CLINIC = [28.9200432, 30.9819576];
    var isTouch = window.matchMedia("(hover: none)").matches;
    var hint = document.getElementById("mapHint");
    var mapCard = mapEl.closest(".map-card");

    var map = L.map(mapEl, {
      center: CLINIC,
      zoom: 16,
      minZoom: 11,
      maxZoom: 19,
      scrollWheelZoom: false,
      zoomControl: true,
      dragging: !isTouch,
      tap: true,
      attributionControl: false
    });

    L.control.attribution({ position: "bottomleft", prefix: false }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);

    var pin = L.divIcon({
      className: "clinic-pin",
      iconSize: [46, 52],
      iconAnchor: [23, 50],
      html: '<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 25s9.5-7.6 9.5-14A9.5 9.5 0 0 0 2.5 11c0 6.4 9.5 14 9.5 14Z" fill="#0e7a68" stroke="#ffffff" stroke-width="1.7"/><circle cx="12" cy="10.6" r="3.4" fill="#ffffff"/></svg>'
    });

    L.marker(CLINIC, { icon: pin, keyboard: false, title: "عيادة د. غادة سيد صلاح — مركز ببا" }).addTo(map);

    function activate() {
      if (mapCard) { mapCard.classList.add("is-active"); }
    }

    if (hint) {
      hint.textContent = isTouch
        ? "المس الخريطة للتحكم"
        : "اضغط عشان تزوم";
    }

    /* على الموبايل: السحب يتفعّل بعد أول لمسة، عشان الصفحة تتسكرول عادي */
    if (isTouch) {
      map.once("click", function () {
        map.dragging.enable();
        activate();
      });
    }

    /* على الديسكتوب: زوم بعجلة الماوس بعد ما تدوس على الخريطة بس */
    map.on("click", function () {
      map.scrollWheelZoom.enable();
      activate();
    });
    map.on("zoomstart movestart", activate);
    mapEl.addEventListener("mouseleave", function () {
      map.scrollWheelZoom.disable();
    });

    /* ضبط الحجم بعد ما الكارت يظهر */
    map.whenReady(function () { map.invalidateSize(); });
    window.addEventListener("load", function () { map.invalidateSize(); });
    window.addEventListener("resize", function () { map.invalidateSize(); });
    if (mapCard) {
      mapCard.addEventListener("transitionend", function () { map.invalidateSize(); });
      window.setTimeout(function () { map.invalidateSize(); }, 900);
    }
  }

  /* 5) السنة في الفوتر */
  var year = document.getElementById("year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
})();
