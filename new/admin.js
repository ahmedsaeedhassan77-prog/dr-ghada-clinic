(function () {
  "use strict";

  var cfg = window.CLINIC_CONFIG || {};
  var SESSION_KEY = "ghadaClinicSession";
  var session = null;
  var recovered = false;

  /* منع تضمين الصفحة جوه iframe على موقع تاني (GitHub Pages مبيسمحش بهيدرز) */
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location.href;
      document.documentElement.style.display = "none";
    }
  } catch (e) {
    document.documentElement.style.display = "none";
  }

  function el(id) { return document.getElementById(id); }

  var gateCard = el("gateCard");
  var gateForm = el("gateForm");
  var gateError = el("gateError");
  var gateBtn = el("gateBtn");
  var emailInput = el("email");
  var passwordInput = el("password");
  var magicBtn = el("magicBtn");
  var gateNote = el("gateNote");
  var listCard = el("listCard");
  var listEl = el("list");
  var newCountEl = el("newCount");
  var totalCountEl = el("totalCount");
  var depositCountEl = el("depositCount");
  var refreshBtn = el("refreshBtn");
  var visitTotalEl = el("visitTotal");
  var visitTodayEl = el("visitToday");
  var visitWeekEl = el("visitWeek");
  var logoutBtn = el("logoutBtn");
  var pwBtn = el("pwBtn");
  var pwCard = el("pwCard");
  var pwForm = el("pwForm");
  var pwError = el("pwError");
  var pwNote = el("pwNote");
  var pwSave = el("pwSave");
  var newPass = el("newPass");
  var newPass2 = el("newPass2");

  /* عارض صورة التحويل بالحجم الكامل */
  var shotLightbox = el("shotLightbox");
  var shotFull = el("shotFull");
  var shotClose = el("shotClose");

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

  /* ---------- تسجيل الدخول (Supabase Auth) ---------- */
  function authUrl(path) { return cfg.supabaseUrl + "/auth/v1" + path; }

  function saveSession(data) {
    session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (Number(data.expires_in) > 0 ? Number(data.expires_in) : 3600) * 1000,
      email: (data.user && data.user.email) || (session && session.email) || ""
    };
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* الوضع الخاص */ }
  }

  function loadSession() {
    try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch (e) { session = null; }
  }

  function clearSession() {
    session = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }

  function tokenRequest(path, body) {
    return fetch(authUrl(path), {
      method: "POST",
      headers: { "apikey": cfg.supabaseKey, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error_description || data.msg || data.error || ("HTTP " + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function signIn(email, password) {
    return tokenRequest("/token?grant_type=password", { email: email, password: password })
      .then(function (data) { saveSession(data); return data; });
  }

  function refreshSession() {
    if (!session || !session.refresh_token) return Promise.reject(new Error("no_session"));
    return tokenRequest("/token?grant_type=refresh_token", { refresh_token: session.refresh_token })
      .then(function (data) { saveSession(data); return data; });
  }

  function ensureFresh() {
    if (!session) return Promise.reject(new Error("no_session"));
    if (session.expires_at - 60000 > Date.now()) return Promise.resolve(session);
    return refreshSession();
  }

  /* كل قراءة/تعديل بيمشي بتوكن المستخدم — RLS على السيرفر هي اللي بتسمح أو ترفض */
  function api(path, options) {
    options = options || {};
    return ensureFresh().then(function (s) {
      var headers = { "apikey": cfg.supabaseKey, "Authorization": "Bearer " + s.access_token };
      if (options.body) headers["Content-Type"] = "application/json";
      var init = { method: options.method || "GET", headers: headers };
      if (options.body) init.body = JSON.stringify(options.body);
      return fetch(cfg.supabaseUrl + "/rest/v1/" + path, init).then(function (res) {
        if (res.status === 401 || res.status === 403) {
          var err = new Error("unauthorized");
          err.unauthorized = true;
          throw err;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text().then(function (t) { return t ? JSON.parse(t) : null; });
      });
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

  function showNote(message) {
    if (!gateNote) return;
    gateNote.textContent = message;
  }

  /* ---------- gate ---------- */
  function openList() {
    gateCard.hidden = true;
    listCard.hidden = false;
    logoutBtn.hidden = false;
    if (pwBtn) pwBtn.hidden = false;
    if (recovered && pwCard) {
      pwCard.hidden = false;
      if (pwNote) pwNote.textContent = "دخولك بالرابط نجح. حطي باسورد جديد عشان تقدري تدخلي بيه بعد كده.";
    }
    clearGateError();
    load();
    loadVisits();
  }

  function lock() {
    clearSession();
    gateCard.hidden = false;
    listCard.hidden = true;
    logoutBtn.hidden = true;
    if (pwBtn) pwBtn.hidden = true;
    if (pwCard) pwCard.hidden = true;
    if (passwordInput) passwordInput.value = "";
    listEl.textContent = "";
  }

  function handleAuthLoss() {
    lock();
    showGateError("انتهت الجلسة. سجّلي الدخول تاني.");
  }

  gateForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearGateError();
    showNote("");
    var email = (emailInput.value || "").trim();
    var password = passwordInput.value || "";
    if (!email) { showGateError("اكتبي إيميل العيادة."); return; }
    if (!password) { showGateError("اكتبي الباسورد، أو اطلبي رابط دخول على الإيميل."); return; }

    gateBtn.disabled = true;
    gateBtn.textContent = "بيتم الدخول...";

    signIn(email, password).then(function () {
      passwordInput.value = "";
      openList();
    }).catch(function (err) {
      if (err && (err.status === 400 || err.status === 401)) {
        showGateError("الإيميل أو الباسورد غلط. جربي تاني أو اطلبي رابط دخول.");
      } else {
        showGateError("مش قادرين نسجّل الدخول دلوقتي. جربي تاني بعد شوية.");
      }
    }).then(function () {
      gateBtn.disabled = false;
      gateBtn.textContent = "دخول";
    });
  });

  if (magicBtn) {
    magicBtn.addEventListener("click", function () {
      clearGateError();
      var email = (emailInput.value || "").trim();
      if (!email) { showGateError("اكتبي إيميل العيادة الأول."); return; }
      magicBtn.disabled = true;
      showNote("بيتم إرسال رابط الدخول...");
      var redirect = window.location.origin + window.location.pathname;
      fetch(authUrl("/otp?redirect_to=" + encodeURIComponent(redirect)), {
        method: "POST",
        headers: { "apikey": cfg.supabaseKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, create_user: false })
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        showNote("بعتنالك رابط دخول على " + email + ". افتحي الإيميل واضغطي على الرابط.");
      }).catch(function () {
        showNote("مش قادرين نبعت الرابط دلوقتي. جربي تاني بعد شوية.");
      }).then(function () {
        magicBtn.disabled = false;
      });
    });
  }

  /* تعيين باسورد للدخول السريع — الباسورد بيتبعت لـ Supabase مباشرة، مش بيعدي على أي سيرفر تاني */
  function showPwError(message) {
    pwError.textContent = message;
    pwError.classList.add("show");
  }

  if (pwBtn) {
    pwBtn.addEventListener("click", function () {
      pwCard.hidden = !pwCard.hidden;
      pwError.classList.remove("show");
      if (pwNote) pwNote.textContent = "";
      if (!pwCard.hidden && newPass) newPass.focus();
    });
  }

  if (pwForm) {
    pwForm.addEventListener("submit", function (event) {
      event.preventDefault();
      pwError.classList.remove("show");
      if (pwNote) pwNote.textContent = "";
      var p1 = newPass.value || "";
      var p2 = newPass2.value || "";
      if (p1.length < 8) { showPwError("الباسورد لازم 8 حروف أو أرقام على الأقل."); return; }
      if (p1 !== p2) { showPwError("الباسوردين مش زي بعض."); return; }
      pwSave.disabled = true;
      pwSave.textContent = "بيتم الحفظ...";
      ensureFresh().then(function (s) {
        return fetch(authUrl("/user"), {
          method: "PUT",
          headers: {
            "apikey": cfg.supabaseKey,
            "Authorization": "Bearer " + s.access_token,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ password: p1 })
        }).then(function (res) {
          if (!res.ok) {
            return res.json().catch(function () { return {}; }).then(function (body) {
              var err = new Error(body.msg || body.error_description || ("HTTP " + res.status));
              err.status = res.status;
              throw err;
            });
          }
          newPass.value = "";
          newPass2.value = "";
          if (pwNote) pwNote.textContent = "تم حفظ الباسورد. تقدرى تدخلي بيه من غير رابط إيميل.";
        });
      }).catch(function (err) {
        if (err && err.status === 422) showPwError("الباسورد ضعيف أو مش مقبول. جربي باسورد أقوى.");
        else showPwError("مش قادرين نحفظ الباسورد دلوقتي. جربي تاني.");
      }).then(function () {
        pwSave.disabled = false;
        pwSave.textContent = "حفظ الباسورد";
      });
    });
  }

  logoutBtn.addEventListener("click", function () {
    var token = session && session.access_token;
    if (token) {
      fetch(authUrl("/logout"), {
        method: "POST",
        headers: { "apikey": cfg.supabaseKey, "Authorization": "Bearer " + token }
      }).catch(function () { /* الخروج محليًا أهم */ });
    }
    lock();
  });

  /* ---------- توكِن جاي من رابط الإيميل (ماجيك لينك / استعادة) ---------- */
  function cleanUrl() {
    try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
  }

  function takeTokensFromUrl() {
    var hash = window.location.hash || "";
    if (hash.length < 2) return false;
    var params = {};
    hash.replace(/^#/, "").split("&").forEach(function (pair) {
      var i = pair.indexOf("=");
      if (i > 0) params[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1));
    });
    if (params.error) {
      cleanUrl();
      showGateError("الرابط مش صالح أو انتهت صلاحيته. اطلبي رابط جديد.");
      return false;
    }
    if (params.access_token && params.refresh_token) {
      recovered = params.type === "recovery";
      saveSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
        expires_in: params.expires_in
      });
      cleanUrl();
      return true;
    }
    return false;
  }

  /* عدّاد زوار الموقع — الرقم بيظهر هنا بس، بعد تسجيل الدخول */
  function loadVisits() {
    if (!visitTotalEl) return;
    api("rpc/admin_visits", { method: "POST", body: {} }).then(function (v) {
      v = v || {};
      visitTotalEl.textContent = "زوار الموقع: " + (v.total != null ? v.total : "—");
      if (visitTodayEl) visitTodayEl.textContent = "زوار النهاردة: " + (v.today != null ? v.today : "—");
      if (visitWeekEl) visitWeekEl.textContent = "زوار آخر 7 أيام: " + (v.last7 != null ? v.last7 : "—");
    }).catch(function () {
      visitTotalEl.textContent = "زوار الموقع: —";
      if (visitTodayEl) visitTodayEl.textContent = "زوار النهاردة: —";
      if (visitWeekEl) visitWeekEl.textContent = "زوار آخر 7 أيام: —";
    });
  }

  /* ---------- list ---------- */
  var ROW_FIELDS = "id,name,phone,preferred_date,preferred_time,reason,status,deposit_state,deposit_paid_at,created_at";

  function load() {
    listEl.textContent = "";
    var loading = document.createElement("div");
    loading.className = "skeleton";
    loading.textContent = "بيتم تحميل الحجوزات...";
    listEl.appendChild(loading);

    api("bookings?select=" + ROW_FIELDS + "&order=created_at.desc").then(function (rows) {
      return loadShots(rows || []);
    }).catch(function (err) {
      if (err && err.unauthorized) { handleAuthLoss(); return; }
      listEl.textContent = "";
      var box = document.createElement("div");
      box.className = "empty";
      box.textContent = "مش قادرين نجيب الحجوزات دلوقتي. جربي زرار تحديث.";
      listEl.appendChild(box);
    });
  }

  /* صور التحويل بتتجاب لوحدها عشان الصفحة متتقلش، وRLS بيمنع أي حد غير الأدمن */
  function loadShots(rows) {
    return api("bookings?select=id,deposit_image&deposit_image=not.is.null").then(function (shots) {
      var map = {};
      (shots || []).forEach(function (shot) {
        if (shot && shot.id != null && shot.deposit_image) {
          map[String(shot.id)] = shot.deposit_image;
        }
      });
      render(rows, map);
    }).catch(function (err) {
      if (err && err.unauthorized) { handleAuthLoss(); return; }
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
    var shotSrc = (shotMap && shotMap[String(row.id)]) || "";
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
      api("bookings?id=eq." + row.id, {
        method: "PATCH",
        body: { status: seen ? "seen" : "new" }
      }).then(function () {
        load();
      }).catch(function (err) {
        if (err && err.unauthorized) { handleAuthLoss(); return; }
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
      api("bookings?id=eq." + row.id, {
        method: "PATCH",
        body: paid
          ? { deposit_state: "pending", deposit_paid_at: null }
          : { deposit_state: "paid", deposit_paid_at: new Date().toISOString() }
      }).then(function () {
        load();
      }).catch(function (err) {
        if (err && err.unauthorized) { handleAuthLoss(); return; }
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
      api("bookings?id=eq." + row.id, { method: "DELETE" }).then(function () {
        load();
      }).catch(function (err) {
        if (err && err.unauthorized) { handleAuthLoss(); return; }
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
  loadSession();
  if (takeTokensFromUrl()) {
    openList();
  } else if (session) {
    ensureFresh().then(function () {
      openList();
    }).catch(function () {
      clearSession();
      if (passwordInput) passwordInput.focus();
    });
  } else if (passwordInput) {
    passwordInput.focus();
  }
})();
