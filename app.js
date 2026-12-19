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
  var timeSelect = document.getElementById("time");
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

  /* ---------- time slots: 1 م – 7 م ---------- */
  var slots = [];
  for (var h = 13; h <= 18; h++) {
    slots.push(pad(h) + ":00");
    if (h < 19) slots.push(pad(h) + ":30");
  }
  slots.forEach(function (value) {
    var opt = document.createElement("option");
    opt.value = value;
    opt.textContent = formatTime(value);
    timeSelect.appendChild(opt);
  });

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
    if (slots.indexOf(data.time) === -1) return "الوقت ده خارج مواعيد العيادة (1 م – 7 م).";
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
      time: timeSelect.value,
      reason: document.getElementById("reason").value.trim()
    };

    var problem = validate(data);
    if (problem) { showError(problem); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = "بيتم إرسال الحجز...";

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
      if (!res.ok) throw new Error("HTTP " + res.status);
      showSuccess(data);
    }).catch(function () {
      showError("معلش، الحجز أونلاين مش شغال دلوقتي. كلمي العيادة على " +
        cfg.phone + " وهنحجزلك.");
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
      ["الموبايل", data.phone]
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
    form.hidden = true;
    successPanel.hidden = false;
    successPanel.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  againBtn.addEventListener("click", function () {
    form.reset();
    clearError();
    successPanel.hidden = true;
    form.hidden = false;
    dateInput.value = isoDate(today);
  });
})();
