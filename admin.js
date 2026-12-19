(function () {
  "use strict";

  var cfg = window.CLINIC_CONFIG || {};
  var STORAGE_KEY = "ghadaClinicAdminPw";
  var password = "";

  var gateCard = document.getElementById("gateCard");
  var gateForm = document.getElementById("gateForm");
  var gateError = document.getElementById("gateError");
  var gateBtn = document.getElementById("gateBtn");
  var passwordInput = document.getElementById("password");
  var listCard = document.getElementById("listCard");
  var listEl = document.getElementById("list");
  var newCountEl = document.getElementById("newCount");
  var totalCountEl = document.getElementById("totalCount");
  var depositCountEl = document.getElementById("depositCount");
  var refreshBtn = document.getElementById("refreshBtn");
  var visitTotalEl = document.getElementById("visitTotal");
  var visitTodayEl = document.getElementById("visitToday");
  var visitWeekEl = document.getElementById("visitWeek");
  var logoutBtn = document.getElementById("logoutBtn");

  /* عارض صورة التحويل بالحجم الكامل */
  var shotLightbox = document.getElementById("shotLightbox");
  var shotFull = document.getElementById("shotFull");
  var shotClose = document.getElementById("shotClose");

  function openShot(src, name) {
    if (!shotLightbox || !shotFull || !src) return;
    shotFull.src = src;
    shotFull.alt = "صورة تحويل العربون — " + (name || "");
    shotLightbox.hidden = false;
    document.body.classList.add("shot-open");
  }

  function closeShot() {
    if (!shotLightbox || !shotFull) return;
    shotLightbox.hidden = true;
    shotFull.removeAttribute("src");
    document.body.classList.remove("shot-open");
  }

  if (shotClose) shotClose.addEventListener("click", closeShot);
  if (shotLightbox) {
    shotLightbox.addEventListener("click", function (event) {
      if (event.target === shotLightbox) closeShot();
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeShot();
  });

  /* ---------- helpers ---------- */
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  /* أرقام لاتينية زي باقي الموقع (٢٠ → 20) */
  var DATE_LOCALE = "ar-EG-u-nu-latn";

  function formatDate(value) {
    var parts = String(value).split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    try {
      return new Intl.DateTimeFormat(DATE_LOCALE, {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
      }).format(d);
    } catch (e) {
      return value;
    }
  }

  function formatTime(value) {
    var bits = String(value).split(":");
    var h = Number(bits[0]);
    var m = bits[1] || "00";
    return (h % 12 === 0 ? 12 : h % 12) + ":" + m + " " + (h >= 12 ? "م" : "ص");
  }

  function relativeTime(iso) {
    var then = new Date(iso).getTime();
    var diff = Math.round((Date.now() - then) / 60000);
    if (diff < 1) return "دلوقتي";
    if (diff < 60) return "من " + diff + " دقيقة";
    if (diff < 60 * 24) return "من " + Math.round(diff / 60) + " ساعة";
    if (diff < 60 * 48) return "امبارح";
    return "من " + Math.round(diff / (60 * 24)) + " يوم";
  }

  function isToday(value) {
    var now = new Date();
    var parts = String(value).split("-");
    return Number(parts[0]) === now.getFullYear() &&
      Number(parts[1]) === now.getMonth() + 1 &&
      Number(parts[2]) === now.getDate();
  }

  function api(path, body) {
    return fetch(cfg.supabaseUrl + "/rest/v1/" + path, {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (res.status === 401 || res.status === 403) {
        var err = new Error("unauthorized");
        err.unauthorized = true;
        throw err;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function showGateError(message) {
    gateError.textContent = message;
    gateError.classList.add("show");
  }

  function clearGateError() {
    gateError.textContent = "";
    gateError.classList.remove("show");
  }

  /* ---------- gate ---------- */
  function openList() {
    gateCard.hidden = true;
    listCard.hidden = false;
    logoutBtn.hidden = false;
    load();
    loadVisits();
  }

  /* عدّاد زوار الموقع — الرقم بيظهر هنا بس، بعد الباسورد */
  function loadVisits() {
    if (!visitTotalEl) return;
    api("rpc/admin_visits", { p_password: password }).then(function (data) {
      var v = data || {};
      visitTotalEl.textContent = "زوار الموقع: " + (v.total != null ? v.total : "—");
      if (visitTodayEl) visitTodayEl.textContent = "زوار النهاردة: " + (v.today != null ? v.today : "—");
      if (visitWeekEl) visitWeekEl.textContent = "زوار آخر 7 أيام: " + (v.last7 != null ? v.last7 : "—");
    }).catch(function () {
      visitTotalEl.textContent = "زوار الموقع: —";
      if (visitTodayEl) visitTodayEl.textContent = "زوار النهاردة: —";
      if (visitWeekEl) visitWeekEl.textContent = "زوار آخر 7 أيام: —";
    });
  }

  function lock() {
    password = "";
    sessionStorage.removeItem(STORAGE_KEY);
    gateCard.hidden = false;
    listCard.hidden = true;
    logoutBtn.hidden = true;
    passwordInput.value = "";
    listEl.textContent = "";
  }

  gateForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearGateError();
    var value = passwordInput.value;
    if (!value) { showGateError("اكتبي الباسورد الأول."); return; }

    gateBtn.disabled = true;
    gateBtn.textContent = "بيتم الدخول...";

    api("rpc/admin_bookings", { p_password: value }).then(function () {
      password = value;
      sessionStorage.setItem(STORAGE_KEY, value);
      openList();
    }).catch(function (err) {
      if (err.unauthorized) showGateError("الباسورد غلط. جربي تاني.");
      else showGateError("مش قادر أوصل للحجوزات دلوقتي. جربي تاني بعد شوية.");
    }).then(function () {
      gateBtn.disabled = false;
      gateBtn.textContent = "دخول";
    });
  });

  logoutBtn.addEventListener("click", lock);

  /* ---------- list ---------- */
  function load() {
    listEl.textContent = "";
    var loading = document.createElement("div");
    loading.className = "skeleton";
    loading.textContent = "بيتم تحميل الحجوزات...";
    listEl.appendChild(loading);

    api("rpc/admin_bookings", { p_password: password }).then(function (rows) {
      return loadShots(rows || []);
    }).catch(function (err) {
      if (err.unauthorized) {
        lock();
        showGateError("الباسورد مش صحيح. اكتبيه تاني.");
        return;
      }
      listEl.textContent = "";
      var box = document.createElement("div");
      box.className = "empty";
      box.textContent = "مش قادر أجيب الحجوزات دلوقتي. جربي زرار تحديث.";
      listEl.appendChild(box);
    });
  }

  /* صور التحويل بتيجي من دالة تانية محمية بنفس الباسورد،
     عشان الصورة متبقاش مكشوفة لأي حد بره اللوحة */
  function loadShots(rows) {
    return api("rpc/admin_deposit_shots", { p_password: password }).then(function (shots) {
      var map = {};
      (shots || []).forEach(function (shot) {
        if (shot && shot.id != null && shot.deposit_image) {
          map[String(shot.id)] = shot.deposit_image;
        }
      });
      render(rows, map);
    }).catch(function (err) {
      if (err && err.unauthorized) {
        lock();
        showGateError("الباسورد مش صحيح. اكتبيه تاني.");
        return;
      }
      /* لو الصور وحدها فشلت، الحجوزات تفضل ظاهرة */
      render(rows, {});
    });
  }

  function render(rows, shots) {
    var shotMap = shots || {};
    listEl.textContent = "";
    var newCount = 0;
    var pendingDeposit = 0;
    rows.forEach(function (row) {
      if (row.status !== "seen") newCount++;
      if (row.deposit_state !== "paid") pendingDeposit++;
    });

    newCountEl.textContent = "جديد: " + newCount;
    totalCountEl.textContent = "الإجمالي: " + rows.length;
    if (depositCountEl) depositCountEl.textContent = "عربون مستني: " + pendingDeposit;

    if (!rows.length) {
      var empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "مفيش حجوزات لسه. أول ما حد يحجز هيظهر هنا.";
      listEl.appendChild(empty);
      return;
    }

    rows.forEach(function (row) {
      listEl.appendChild(bookingCard(row, shotMap));
    });
  }

  function bookingCard(row, shotMap) {
    var shotSrc = (shotMap && shotMap[String(row.id)]) || row.deposit_image || "";
    var card = document.createElement("article");
    card.className = "booking-item" + (row.status === "seen" ? " seen" : "");

    var top = document.createElement("div");
    top.className = "booking-top";

    var name = document.createElement("span");
    name.className = "name";
    name.textContent = row.name;
    top.appendChild(name);

    if (row.status !== "seen") {
      var badge = document.createElement("span");
      badge.className = "pill new";
      badge.textContent = "جديد";
      top.appendChild(badge);
    }

    var deposit = document.createElement("span");
    deposit.className = "pill " + (row.deposit_state === "paid" ? "paid" : "pending");
    deposit.textContent = row.deposit_state === "paid" ? "العربون مدفوع" : "بانتظار العربون";
    top.appendChild(deposit);

    var when = document.createElement("span");
    when.className = "when";
    when.textContent = formatDate(row.preferred_date) + " — " + formatTime(row.preferred_time);
    top.appendChild(when);

    card.appendChild(top);

    var meta = document.createElement("div");
    meta.className = "booking-meta";
    var phoneLink = document.createElement("a");
    phoneLink.href = "tel:" + String(row.phone).replace(/\s/g, "");
    phoneLink.textContent = row.phone;
    phoneLink.style.fontWeight = "700";
    meta.appendChild(document.createTextNode("موبايل: "));
    meta.appendChild(phoneLink);
    meta.appendChild(document.createTextNode(" · الطلب " + relativeTime(row.created_at)));
    if (isToday(row.preferred_date)) {
      var todayPill = document.createElement("b");
      todayPill.textContent = " · النهاردة";
      meta.appendChild(todayPill);
    }
    card.appendChild(meta);

    if (row.reason) {
      var reason = document.createElement("div");
      reason.className = "booking-reason";
      reason.textContent = row.reason;
      card.appendChild(reason);
    }

    /* صورة تحويل العربون — دوسي عليها تتكبّر */
    var shot = document.createElement("div");
    if (shotSrc) {
      shot.className = "booking-shot";
      var thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "shot-thumb";
      thumb.setAttribute("aria-label", "تكبير صورة تحويل العربون");
      var shotImg = document.createElement("img");
      shotImg.src = shotSrc;
      shotImg.alt = "صورة تحويل العربون — " + row.name;
      shotImg.loading = "lazy";
      thumb.appendChild(shotImg);
      thumb.addEventListener("click", function () {
        openShot(shotSrc, row.name);
      });
      shot.appendChild(thumb);

      var shotCap = document.createElement("div");
      shotCap.className = "shot-cap";
      shotCap.textContent = "صورة تحويل العربون";
      var shotHint = document.createElement("span");
      shotHint.textContent = "دوسي على الصورة تشوفيها كبيرة";
      shotCap.appendChild(shotHint);
      shot.appendChild(shotCap);
    } else {
      shot.className = "booking-shot missing";
      var missing = document.createElement("div");
      missing.className = "shot-cap";
      missing.textContent = "مفيش صورة تحويل مع الحجز ده";
      var missingHint = document.createElement("span");
      missingHint.textContent = "الحجز ده اتعمل قبل ما نطلب صورة التحويل.";
      missing.appendChild(missingHint);
      shot.appendChild(missing);
    }
    card.appendChild(shot);

    var actions = document.createElement("div");
    actions.className = "booking-actions";

    var toggle = document.createElement("button");
    toggle.type = "button";
    if (row.status === "seen") {
      toggle.textContent = "رجّع كجديد";
    } else {
      toggle.textContent = "تم الاطلاع";
      toggle.className = "primary";
    }
    toggle.addEventListener("click", function () {
      var seen = row.status !== "seen";
      toggle.disabled = true;
      api("rpc/admin_mark_seen", {
        p_password: password, p_id: row.id, p_seen: seen
      }).then(function () {
        load();
      }).catch(function () {
        toggle.disabled = false;
        toggle.textContent = "مش نافع، جربي تاني";
      });
    });
    actions.appendChild(toggle);

    var call = document.createElement("a");
    call.href = "tel:" + String(row.phone).replace(/\s/g, "");
    call.textContent = "اتصال";
    actions.appendChild(call);

    /* تأكيد العربون (فودافون كاش) */
    var paid = row.deposit_state === "paid";
    var depositBtn = document.createElement("button");
    depositBtn.type = "button";
    depositBtn.className = paid ? "" : "primary";
    depositBtn.textContent = paid ? "إلغاء تأكيد العربون" : "تأكيد العربون";
    var depositArmed = false;
    var depositTimer = null;
    depositBtn.addEventListener("click", function () {
      if (!paid && !depositArmed) {
        depositArmed = true;
        depositBtn.textContent = "متأكدة؟ اضغطي تاني";
        depositTimer = setTimeout(function () {
          depositArmed = false;
          depositBtn.textContent = "تأكيد العربون";
        }, 5000);
        return;
      }
      clearTimeout(depositTimer);
      depositBtn.disabled = true;
      depositBtn.textContent = "بيتم الحفظ...";
      api("rpc/admin_set_deposit", {
        p_password: password, p_id: row.id, p_paid: !paid
      }).then(function () {
        load();
      }).catch(function (err) {
        if (err.unauthorized) {
          lock();
          showGateError("الباسورد مش صحيح. اكتبيه تاني.");
          return;
        }
        depositBtn.disabled = false;
        depositBtn.textContent = "مش نافع، جربي تاني";
      });
    });
    actions.appendChild(depositBtn);

    /* إلغاء الحجز بيفضي الميعاد تاني لباقي الحجوزات */
    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "danger";
    cancel.textContent = "إلغاء الحجز";
    var cancelArmed = false;
    var cancelTimer = null;
    cancel.addEventListener("click", function () {
      if (!cancelArmed) {
        cancelArmed = true;
        cancel.textContent = "متأكدة؟ الميعاد هيفضى";
        cancelTimer = setTimeout(function () {
          cancelArmed = false;
          cancel.textContent = "إلغاء الحجز";
        }, 5000);
        return;
      }
      clearTimeout(cancelTimer);
      cancel.disabled = true;
      cancel.textContent = "بيتم الإلغاء...";
      api("rpc/admin_delete_booking", {
        p_password: password, p_id: row.id
      }).then(function () {
        load();
      }).catch(function (err) {
        if (err.unauthorized) {
          lock();
          showGateError("الباسورد مش صحيح. اكتبيه تاني.");
          return;
        }
        cancel.disabled = false;
        cancel.textContent = "مش نافع، جربي تاني";
      });
    });
    actions.appendChild(cancel);

    card.appendChild(actions);
    return card;
  }

  refreshBtn.addEventListener("click", function () {
    load();
    loadVisits();
  });

  /* ---------- boot ---------- */
  var saved = sessionStorage.getItem(STORAGE_KEY);
  if (saved) {
    password = saved;
    openList();
  } else {
    passwordInput.focus();
  }
})();

