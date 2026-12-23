(function () {
  "use strict";

  var cfg = window.CLINIC_CONFIG || {};
  var form = document.getElementById("bookingForm");
  if (!form) return;

  var errorBox = document.getElementById("formError");
  var successPanel = document.getElementById("successPanel");
  var successSummary = document.getElementById("successSummary");
  var submitBtn = document.getElementById("submitBtn");
  var againBtn = document.getElementById("againBtn");
  var dateInput = document.getElementById("date");
  var dateText = document.getElementById("dateText");
  var timeInput = document.getElementById("time");
  var slotGrid = document.getElementById("slotGrid");
  var depositBox = document.getElementById("depositBox");
  var depositAmountEl = document.getElementById("depositAmount");
  var depositNumberEl = document.getElementById("depositNumber");
  var successDeposit = document.getElementById("successDeposit");
  var yearEl = document.getElementById("year");

  /* صورة تحويل العربون */
  var depositShot = document.getElementById("depositShot");
  var depositAmount2 = document.getElementById("depositAmount2");
  var uploadDrop = document.getElementById("uploadDrop");
  var uploadPreview = document.getElementById("uploadPreview");
  var uploadPreviewImg = document.getElementById("uploadPreviewImg");
  var uploadFileName = document.getElementById("uploadFileName");
  var uploadFileMeta = document.getElementById("uploadFileMeta");
  var uploadClear = document.getElementById("uploadClear");
  var uploadError = document.getElementById("uploadError");

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- helpers ---------- */
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function isoDate(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseIso(value) {
    var parts = String(value).split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function formatTime(value) {
    var bits = String(value).split(":");
    var h = Number(bits[0]);
    var m = bits[1] || "00";
    var suffix = h >= 12 ? "م" : "ص";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + m + " " + suffix;
  }

  /* أرقام لاتينية زي باقي الموقع (٢٠ → 20) */
  var DATE_LOCALE = "ar-EG-u-nu-latn";

  function formatDate(value) {
    try {
      return new Intl.DateTimeFormat(DATE_LOCALE, {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
      }).format(parseIso(value));
    } catch (e) {
      return value;
    }
  }

  /* التاريخ بيتعرض يوم/شهر/سنة (20/12/2026) بدل ترتيب المتصفح */
  function prettyDate(value) {
    if (!value) return "اختاري التاريخ";
    var parts = String(value).split("-");
    if (parts.length !== 3) return value;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function syncDateText() {
    if (dateText) dateText.textContent = prettyDate(dateInput.value);
  }

  /* خانة التاريخ: الـinput الأصلي (type=date) بيغطي الخانة كلها،
     فأي دوسة عليها بتوصل للـinput والكاليندر بيفتح طبيعي على الموبايل.
     على الديسكتوب بنطلب showPicker لو المتصفح بيدعمها. */
  if (dateInput) {
    dateInput.addEventListener("click", function () {
      if (typeof dateInput.showPicker === "function") {
        try { dateInput.showPicker(); } catch (e) { /* المتصفح فاتحه بنفسه */ }
      }
    });
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add("show");
    errorBox.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.remove("show");
  }

  /* ---------- date limits ---------- */
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + 90);
  dateInput.min = isoDate(today);
  dateInput.max = isoDate(maxDate);

  /* ---------- time slots ----------
     كل الإعدادات في config.js: openHour / closeHour / slotMinutes.
     الميعاد بيتحجز لشخص واحد بس — القاعدة متفرضة في الداتا (unique index). */
  var SLOT_MINUTES = Number(cfg.slotMinutes) || 30;
  var OPEN_HOUR = Number(cfg.openHour) || 13;
  var CLOSE_HOUR = Number(cfg.closeHour) || 19;

  var SLOTS = (function () {
    var list = [];
    for (var t = OPEN_HOUR * 60; t < CLOSE_HOUR * 60; t += SLOT_MINUTES) {
      list.push(pad(Math.floor(t / 60)) + ":" + pad(t % 60));
    }
    return list;
  })();

  /* ---------- العربون (فودافون كاش) ---------- */
  var DEPOSIT_AMOUNT = Number(cfg.depositAmount) || 50;
  var DEPOSIT_NUMBER = cfg.depositVodafone || cfg.phone || "";

  function depositNumberPretty(value) {
    var d = String(value).replace(/\s/g, "");
    return d.length === 11 ? d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7) : d;
  }

  if (depositAmountEl) depositAmountEl.textContent = String(DEPOSIT_AMOUNT);
  if (depositAmount2) depositAmount2.textContent = String(DEPOSIT_AMOUNT);
  if (depositNumberEl) {
    depositNumberEl.textContent = depositNumberPretty(DEPOSIT_NUMBER);
    depositNumberEl.href = "tel:" + String(DEPOSIT_NUMBER).replace(/\s/g, "");
  }


  /* ---------- صورة تحويل العربون ----------
     الصورة بتتصغّر في المتصفح قبل الإرسال: السكرين شوت من الموبايل بيبقى
     تقيل (2-5 ميجا)، فبنحوّله JPEG بأطول ضلع 1100 بكسل ونبعته مع الحجز. */
  var SHOT_MAX_CHARS = 470000;   /* أقصى طول لنص الصورة بعد التصغير */

  var shotDataUrl = "";
  var shotBusy = false;

  function showUploadError(message) {
    if (!uploadError) return;
    uploadError.textContent = message;
    uploadError.classList.add("show");
    uploadError.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function clearUploadError() {
    if (!uploadError) return;
    uploadError.textContent = "";
    uploadError.classList.remove("show");
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("read")); };
      reader.readAsDataURL(file);
    });
  }

  function decodeImage(dataUrl) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("decode")); };
      img.src = dataUrl;
    });
  }

  function encodeJpeg(img, maxEdge, quality) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error("empty");
    var scale = Math.min(1, maxEdge / Math.max(w, h));
    var canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    var ctx = canvas.getContext("2d");
    /* خلفية بيضا: لو الصورة PNG بشفافية تطلع بيضا مش سودا */
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  }

  function shrinkShot(img) {
    var attempts = [[1100, 0.78], [900, 0.66], [720, 0.55]];
    var out = "";
    for (var i = 0; i < attempts.length; i++) {
      out = encodeJpeg(img, attempts[i][0], attempts[i][1]);
      if (out.length <= SHOT_MAX_CHARS) return out;
    }
    return out;
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    if (bytes < 1024) return bytes + " بايت";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " كيلو";
    return (bytes / (1024 * 1024)).toFixed(1) + " ميجا";
  }

  function resetShot() {
    shotDataUrl = "";
    if (depositShot) depositShot.value = "";
    if (uploadPreview) uploadPreview.hidden = true;
    if (uploadPreviewImg) uploadPreviewImg.removeAttribute("src");
    if (uploadDrop) uploadDrop.hidden = false;
    if (uploadFileName) uploadFileName.textContent = "";
    if (uploadFileMeta) uploadFileMeta.textContent = "";
  }

  function takeShot(file) {
    clearUploadError();
    if (!file) { resetShot(); return; }
    if (!/^image\//.test(String(file.type || ""))) {
      resetShot();
      showUploadError("الملف ده مش صورة. ارفعي صورة التحويل من معرض الصور، أو صوّري الشاشة تاني — JPG أو PNG.");
      return;
    }
    shotBusy = true;
    submitBtn.disabled = true;
    var label = submitBtn.textContent;
    submitBtn.textContent = "بيتم تجهيز الصورة...";

    readAsDataUrl(file)
      .then(decodeImage)
      .then(function (img) {
        var dataUrl = shrinkShot(img);
        if (!dataUrl || dataUrl.indexOf("data:image/") !== 0) throw new Error("encode");
        shotDataUrl = dataUrl;
        if (uploadPreviewImg) uploadPreviewImg.src = dataUrl;
        if (uploadFileName) uploadFileName.textContent = file.name || "صورة التحويل";
        if (uploadFileMeta) {
          uploadFileMeta.textContent = formatBytes(file.size) + " — جاهزة تتبعت مع الحجز";
        }
        if (uploadPreview) uploadPreview.hidden = false;
        if (uploadDrop) uploadDrop.hidden = true;
      })
      .catch(function () {
        resetShot();
        showUploadError("مش عارفين نقرا الصورة دي. جربي صورة تانية من معرض الموبايل (JPG أو PNG).");
      })
      .then(function () {
        shotBusy = false;
        submitBtn.disabled = false;
        submitBtn.textContent = label;
      });
  }

  if (depositShot) {
    depositShot.addEventListener("change", function () {
      takeShot(depositShot.files && depositShot.files[0]);
    });
  }
  if (uploadClear) {
    uploadClear.addEventListener("click", function () {
      resetShot();
      clearUploadError();
      if (depositShot) depositShot.click();
    });
  }
  var uploadZoom = document.getElementById("uploadZoom");
  if (uploadZoom) {
    uploadZoom.addEventListener("click", function () {
      if (!shotDataUrl) return;
      var w = window.open("", "_blank");
      if (!w) return;
      var img = w.document.createElement("img");
      img.src = shotDataUrl;
      img.style.cssText = "max-width:100%;height:auto;display:block;margin:0 auto";
      w.document.body.style.cssText = "margin:0;background:#0b1f1d";
      w.document.body.appendChild(img);
    });
  }

  var selectedTime = "";
  var takenByDate = {};   /* "2026-12-20": { "13:00": true } */
  var loadingDate = "";
  var currentDate = "";
  var availabilityDown = false;

  function isPastSlot(dateStr, timeStr) {
    var d = parseIso(dateStr);
    var bits = String(timeStr).split(":");
    d.setHours(Number(bits[0]), Number(bits[1] || 0), 0, 0);
    return d.getTime() <= Date.now();
  }

  function note(text) {
    var p = document.createElement("p");
    p.className = "slot-note";
    p.textContent = text;
    slotGrid.appendChild(p);
  }

  function renderSlots() {
    var date = dateInput.value;
    slotGrid.textContent = "";
    timeInput.value = "";
    availabilityDown = false;
    syncDepositBox();

    if (!date) {
      note("اختاري التاريخ الأول عشان تظهر المواعيد المتاحة.");
      return;
    }
    var day = parseIso(date);
    if (isNaN(day.getTime())) {
      note("التاريخ مش صحيح.");
      return;
    }
    if (day.getDay() === 5) {
      note("الجمعة إجازة. اختاري يوم من السبت للخميس.");
      return;
    }
    if (loadingDate === date) {
      note("بيتم التحقق من المواعيد المتاحة...");
      return;
    }

    var taken = takenByDate[date] || {};
    var freeCount = 0;

    SLOTS.forEach(function (time) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot";

      var label = document.createElement("span");
      label.className = "slot-time";
      label.textContent = formatTime(time);
      btn.appendChild(label);

      var isTaken = !!taken[time];
      var isPast = isPastSlot(date, time);

      if (isTaken || isPast) {
        btn.disabled = true;
        btn.className += " is-taken";
        var tag = document.createElement("span");
        tag.className = "slot-tag";
        tag.textContent = isTaken ? "محجوز" : "عدّى";
        btn.appendChild(tag);
      } else {
        freeCount++;
        if (time === selectedTime) {
          btn.className += " is-selected";
          btn.setAttribute("aria-pressed", "true");
          timeInput.value = time;
        } else {
          btn.setAttribute("aria-pressed", "false");
        }
        btn.addEventListener("click", function () {
          selectedTime = time;
          clearError();
          renderSlots();
        });
      }
      slotGrid.appendChild(btn);
    });

    if (!freeCount) {
      note("كل مواعيد اليوم ده محجوزة. اختاري يوم تاني أو كلمي العيادة.");
    }
  }

  function syncDepositBox() {
    if (!depositBox) return;
    depositBox.hidden = !selectedTime;
  }

  /* ---------- المواعيد المحجوزة من الباك-إند ---------- */
  function fetchTaken(date, force) {
    if (!force && takenByDate[date]) return Promise.resolve(takenByDate[date]);

    loadingDate = date;
    renderSlots();

    return fetch(cfg.supabaseUrl + "/rest/v1/rpc/taken_slots", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_from: date, p_to: date })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (rows) {
      var map = {};
      (rows || []).forEach(function (row) {
        map[String(row.preferred_time).slice(0, 5)] = true;
      });
      takenByDate[date] = map;
      return map;
    }).catch(function () {
      /* لو القراءة فشلت، الحجز نفسه لسه محمي في الداتا */
      takenByDate[date] = takenByDate[date] || {};
      if (dateInput.value === date) availabilityDown = true;
      return takenByDate[date];
    }).then(function (map) {
      if (loadingDate === date) loadingDate = "";
      if (dateInput.value === date) {
        var down = availabilityDown;
        renderSlots();
        if (down) {
          availabilityDown = true;
          note("مش قادرين نتأكد من المواعيد دلوقتي — لو الميعاد محجوز الحجز هيترفض وهنقولك.");
        }
      }
      return map;
    });
  }

  function onDateChange() {
    syncDateText();
    if (dateInput.value === currentDate) return;
    currentDate = dateInput.value;
    selectedTime = "";
    clearError();
    if (!currentDate) { renderSlots(); return; }
    fetchTaken(currentDate, true);
  }

  dateInput.addEventListener("change", onDateChange);
  dateInput.addEventListener("input", onDateChange);

  /* ---------- validation ---------- */
  function validate(data) {
    if (!data.name || data.name.trim().length < 3) {
      return "اكتبي الاسم بالكامل (3 حروف على الأقل).";
    }
    var digits = data.phone.replace(/[\s\-()]/g, "");
    if (!/^01\d{9}$/.test(digits)) {
      return "رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم.";
    }
    if (!data.date) return "اختاري تاريخ الزيارة.";
    var chosen = parseIso(data.date);
    if (isNaN(chosen.getTime())) return "التاريخ مش صحيح.";
    if (chosen < today) return "التاريخ ده عدّى، اختاري يوم جاي.";
    if (chosen > maxDate) return "ممكن تحجزي لحد 3 شهور قدام.";
    if (chosen.getDay() === 5) return "الجمعة إجازة، اختاري يوم من السبت للخميس.";
    if (!data.time) return "اختاري الوقت.";
    if (SLOTS.indexOf(data.time) === -1) return "الوقت ده خارج مواعيد العيادة.";
    if (isPastSlot(data.date, data.time)) return "الميعاد ده عدّى، اختاري وقت تاني.";
    return null;
  }

  /* رسائل أخطاء السيرفر — نفس التحقق موجود في قاعدة البيانات */
  var SERVER_MESSAGES = {
    bad_name: "الاسم مش مقبول. اكتبي الاسم بالكامل من غير رموز.",
    bad_phone: "رقم الموبايل مش صحيح. لازم يبدأ بـ 01 ويكون 11 رقم.",
    bad_date: "التاريخ ده مش متاح للحجز. اختاري يوم من الأيام الجاية.",
    closed_day: "الجمعة إجازة. اختاري يوم من السبت للخميس.",
    bad_time: "الميعاد ده مش متاح. اختاري ميعاد تاني من المتاح.",
    bad_reason: "سبب الزيارة طويل أو فيه رموز مش مسموحة.",
    bad_deposit: "صورة التحويل كبيرة أوي أو مش صورة. جربي صورة تانية.",
    too_many: "فيه حجوزات كتير بنفس الرقم. كلمي العيادة على " + (cfg.phone || "") + " وهنحجزلك."
  };

  /* ---------- submit ---------- */
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();

    var data = {
      name: document.getElementById("name").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      date: dateInput.value,
      time: timeInput.value,
      reason: document.getElementById("reason").value.trim()
    };

    var problem = validate(data);
    if (problem) { showError(problem); return; }

    if (shotBusy) {
      showError("استني لحظة، بنجهز صورة التحويل.");
      return;
    }
    if (!shotDataUrl) {
      showError("ناقصة صورة التحويل. حوّلي " + DEPOSIT_AMOUNT + " جنيه فودافون كاش على " +
        depositNumberPretty(DEPOSIT_NUMBER) + "، وبعدها ارفعي سكرين شوت التحويل — من غيرها الحجز مش بيتم.");
      showUploadError("ارفعي صورة التحويل الأول — الحجز من غير صورة التحويل مش بيتبعت.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "بيتم إرسال الحجز...";

    /* الحجز بيتسجل من خلال دالة على السيرفر (create_booking) —
       التحقق من الاسم والتليفون والملاحظات والمواعيد بيتم هناك كمان،
       والزائر معندوش صلاحية يقرا أو يعدّل أي حجز. */
    fetch(cfg.supabaseUrl + "/rest/v1/rpc/create_booking", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_name: data.name,
        p_phone: data.phone.replace(/[\s\-()]/g, ""),
        p_date: data.date,
        p_time: data.time,
        p_reason: data.reason || null,
        p_deposit_image: shotDataUrl
      })
    }).then(function (res) {
      if (res.status === 409) {
        var taken = new Error("slot taken");
        taken.slotTaken = true;
        throw taken;
      }
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          var err = new Error((body && body.message) || ("HTTP " + res.status));
          err.serverCode = body && body.message;
          throw err;
        });
      }
      takenByDate[data.date] = takenByDate[data.date] || {};
      takenByDate[data.date][data.time] = true;
      showSuccess(data);
    }).catch(function (err) {
      if (err && err.slotTaken) {
        takenByDate[data.date] = takenByDate[data.date] || {};
        takenByDate[data.date][data.time] = true;
        selectedTime = "";
        renderSlots();
        fetchTaken(data.date, true);
        showError("الوقت ده اتحجز من حد تاني قبل ما تأكدي. اختاري وقت تاني من المتاح.");
      } else if (err && SERVER_MESSAGES[err.serverCode]) {
        showError(SERVER_MESSAGES[err.serverCode]);
        if (err.serverCode === "bad_date" || err.serverCode === "bad_time" || err.serverCode === "closed_day") {
          fetchTaken(data.date, true);
        }
      } else {
        showError("معلش، الحجز أونلاين مش شغال دلوقتي. كلمي العيادة على " +
          cfg.phone + " وهنحجزلك.");
      }
    }).then(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "تأكيد الحجز";
    });
  });

  function showSuccess(data) {
    successSummary.textContent = "";
    var rows = [
      ["الاسم", data.name],
      ["التاريخ", formatDate(data.date)],
      ["الوقت", formatTime(data.time)],
      ["الموبايل", data.phone],
      ["العربون", DEPOSIT_AMOUNT + " جنيه — اتبعتت صورة التحويل"]
    ];
    rows.forEach(function (row) {
      var div = document.createElement("div");
      var label = document.createElement("span");
      var value = document.createElement("b");
      label.textContent = row[0];
      value.textContent = row[1];
      div.appendChild(label);
      div.appendChild(value);
      successSummary.appendChild(div);
    });
    if (successDeposit) {
      successDeposit.textContent = "حوّلي العربون " + DEPOSIT_AMOUNT + " جنيه فودافون كاش على " +
        depositNumberPretty(DEPOSIT_NUMBER) + " — الحجز يبقى مؤكد بعد ما العيادة تأكد التحويل.";
    }
    form.hidden = true;
    successPanel.hidden = false;
    successPanel.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  againBtn.addEventListener("click", function () {
    form.reset();
    clearError();
    resetShot();
    clearUploadError();
    selectedTime = "";
    currentDate = "";
    successPanel.hidden = true;
    form.hidden = false;
    dateInput.value = isoDate(today);
    onDateChange();
    syncDateText();
    renderSlots();
  });

  /* ---------- boot ---------- */
  syncDateText();
  renderSlots();
})();
