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
  if (depositNumberEl) {
    depositNumberEl.textContent = depositNumberPretty(DEPOSIT_NUMBER);
    depositNumberEl.href = "tel:" + String(DEPOSIT_NUMBER).replace(/\s/g, "");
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

    submitBtn.disabled = true;
    submitBtn.textContent = "بيتم إرسال الحجز...";

    /* خطوة العربون (50 جنيه) هتتحط هنا قبل الإرسال لما يتحدد شكلها */
    fetch(cfg.supabaseUrl + "/rest/v1/bookings", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        name: data.name,
        phone: data.phone.replace(/[\s\-()]/g, ""),
        preferred_date: data.date,
        preferred_time: data.time,
        reason: data.reason || null
      })
    }).then(function (res) {
      if (res.status === 409) {
        var err = new Error("slot taken");
        err.slotTaken = true;
        throw err;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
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
      ["العربون", DEPOSIT_AMOUNT + " جنيه — بانتظار التحويل"]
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
