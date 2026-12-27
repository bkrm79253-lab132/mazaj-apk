/* admin/js/28-svip.js — إدارة SVIP: المستويات (الحد الشهري/اللون/التشغيل) والمزايا
   مستقل عن كود التطبيق: بيستخدم admin_svip_levels / admin_save_svip_level
   و admin_svip_benefits / admin_save_svip_benefit / admin_delete_svip_benefit. */
(function () {
  "use strict";

  var wired = false;

  function $(id) { return document.getElementById(id); }
  function isAdmin() { return window.myRole === "admin" || window.myRole === "owner"; }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); });
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function field(label, input) {
    var w = el("label", { style: "display:block;margin:.3rem 0" });
    w.appendChild(el("span", { class: "sub" }, label));
    w.appendChild(input);
    return w;
  }
  function num(v, min, max, aria) {
    var i = el("input", { type: "number", inputmode: "numeric", min: min, max: max, "aria-label": aria });
    i.value = v;
    return i;
  }
  function txt(v, aria) {
    var i = el("input", { type: "text", "aria-label": aria });
    i.value = v;
    return i;
  }
  function chk(v, aria, label) {
    var w = el("label", { style: "display:flex;gap:.5rem;align-items:center;margin:.4rem 0" });
    var c = el("input", { type: "checkbox", "aria-label": aria });
    c.checked = !!v;
    w.appendChild(c);
    w.appendChild(el("span", null, label));
    w._input = c;
    return w;
  }
  function say(text, bad) {
    var e = $("sv-admin-status");
    if (!e) return;
    e.textContent = text || "";
    e.classList.toggle("err", !!bad);
  }
  function box(style) {
    return el("fieldset", { class: "fr-adm", style: style || "border:1px solid var(--card-border);border-radius:12px;padding:.6rem;margin:.5rem 0" });
  }

  async function loadLevels() {
    var body = $("sv-levels");
    if (!body) return;
    body.innerHTML = "";
    var r = await sb.rpc("admin_svip_levels");
    if (r.error) {
      body.appendChild(el("p", { class: "sub" }, "تعذر تحميل المستويات: " + r.error.message));
      return;
    }
    (r.data || []).forEach(function (l) { levelRow(body, l); });
    if (!(r.data || []).length) body.appendChild(el("p", { class: "sub" }, "لا توجد مستويات SVIP معرّفة."));
  }

  function levelRow(body, l) {
    var fs = box();
    fs.appendChild(el("legend", null, "المستوى " + l.level));
    var name = txt(l.name_ar || "", "اسم المستوى " + l.level);
    fs.appendChild(field("الاسم", name));
    var thr = num(l.threshold, 0, 100000000, "حد الإنفاق الشهري للمستوى " + l.level);
    fs.appendChild(field("الحد الشهري", thr));
    var col = el("input", { type: "color", "aria-label": "لون شارة المستوى " + l.level });
    col.value = l.color || "#F59E0B";
    fs.appendChild(field("اللون", col));
    var act = chk(l.active, "المستوى " + l.level + " مفعّل", "مفعّل");
    fs.appendChild(act);
    var save = el("button", { type: "button", class: "secondary", "aria-label": "حفظ المستوى " + l.level }, "حفظ");
    save.addEventListener("click", async function () {
      save.disabled = true;
      var r = await sb.rpc("admin_save_svip_level", {
        p_level: l.level,
        p_name: name.value,
        p_threshold: Number(thr.value || 0),
        p_color: col.value,
        p_active: !!act._input.checked
      });
      save.disabled = false;
      if (r.error) { say("لم يُحفظ: " + r.error.message, true); return; }
      say("تم حفظ المستوى " + l.level + ".");
      await loadLevels();
    });
    fs.appendChild(save);
    body.appendChild(fs);
  }

  async function loadBenefits() {
    var body = $("sv-benefits");
    if (!body) return;
    body.innerHTML = "";
    var r = await sb.rpc("admin_svip_benefits");
    if (r.error) {
      body.appendChild(el("p", { class: "sub" }, "تعذر تحميل المزايا: " + r.error.message));
      return;
    }
    (r.data || []).forEach(function (b) { benefitRow(body, b); });
    if (!(r.data || []).length) body.appendChild(el("p", { class: "sub" }, "لا توجد مزايا مسجّلة."));
  }

  function benefitRow(body, b) {
    var fs = box();
    fs.appendChild(el("legend", null, (b.name_ar || b.code) + " (" + b.code + ")"));
    var name = txt(b.name_ar || "", "اسم الميزة");
    fs.appendChild(field("الاسم", name));
    var desc = txt(b.desc_ar || "", "وصف الميزة");
    fs.appendChild(field("الوصف", desc));
    var lvl = num(b.min_level, 0, 20, "أقل مستوى يفتح الميزة");
    fs.appendChild(field("يُفتح عند المستوى (٠ = للجميع)", lvl));
    var sort = num(b.sort, 0, 9999, "ترتيب ظهور الميزة");
    fs.appendChild(field("الترتيب", sort));
    var act = chk(b.active, "الميزة مفعّلة", "مفعّلة");
    fs.appendChild(act);

    var rowBtns = el("div", { style: "display:flex;gap:.5rem;flex-wrap:wrap" });
    var save = el("button", { type: "button", class: "secondary", "aria-label": "حفظ الميزة " + (b.name_ar || b.code) }, "حفظ");
    save.addEventListener("click", async function () {
      save.disabled = true;
      var r = await sb.rpc("admin_save_svip_benefit", {
        p_code: b.code,
        p_name: name.value,
        p_desc: desc.value,
        p_min_level: Number(lvl.value || 0),
        p_sort: Number(sort.value || 0),
        p_active: !!act._input.checked
      });
      save.disabled = false;
      if (r.error) { say("لم يُحفظ: " + r.error.message, true); return; }
      say("تم حفظ الميزة.");
      await loadBenefits();
    });
    rowBtns.appendChild(save);

    var del = el("button", { type: "button", class: "secondary", "aria-label": "حذف الميزة " + (b.name_ar || b.code) }, "حذف");
    del.addEventListener("click", async function () {
      if (!window.confirm("تحذف ميزة «" + (b.name_ar || b.code) + "»؟")) return;
      del.disabled = true;
      var r = await sb.rpc("admin_delete_svip_benefit", { p_code: b.code });
      del.disabled = false;
      if (r.error) { say("لم يُحذف: " + r.error.message, true); return; }
      say("تم الحذف.");
      await loadBenefits();
    });
    rowBtns.appendChild(del);
    fs.appendChild(rowBtns);
    body.appendChild(fs);
  }

  function wireNewBenefit() {
    var save = $("sv-new-save");
    if (!save) return;
    save.addEventListener("click", async function () {
      var code = ($("sv-new-code") || {}).value || "";
      var name = ($("sv-new-name") || {}).value || "";
      if (!code.trim()) { say("اكتب كود الميزة الأول (إنجليزي، بدون مسافات).", true); return; }
      if (!name.trim()) { say("اكتب اسم الميزة.", true); return; }
      save.disabled = true;
      var r = await sb.rpc("admin_save_svip_benefit", {
        p_code: code.trim(),
        p_name: name.trim(),
        p_desc: (($("sv-new-desc") || {}).value || "").trim(),
        p_min_level: Number((($("sv-new-level") || {}).value) || 0),
        p_sort: Number((($("sv-new-sort") || {}).value) || 100),
        p_active: !!((($("sv-new-active") || {}).checked))
      });
      save.disabled = false;
      if (r.error) { say("لم تُضف: " + r.error.message, true); return; }
      say("تمت إضافة الميزة " + code.trim() + ".");
      ["sv-new-code", "sv-new-name", "sv-new-desc"].forEach(function (id) {
        var e = $(id); if (e) e.value = "";
      });
      await loadBenefits();
    });
  }

  function wire() {
    if (wired) return;
    if (!$("sv-levels") && !$("sv-benefits")) return;
    wired = true;
    wireNewBenefit();
  }

  function start() {
    wire();
    if (!isAdmin()) return;
    loadLevels();
    loadBenefits();
  }

  document.addEventListener("admin:ready", start);
  if (window.myRole && isAdmin()) start();
})();
