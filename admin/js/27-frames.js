/* admin/js/27-frames.js — إدارة الإطارات (الفخامة): إضافة/تعديل/حذف
   مستقل تمامًا عن كود التطبيق: بيقرأ ويكتب في frame_catalog عن طريق
   admin_frames / admin_save_frame / admin_delete_frame بس. */
(function () {
  "use strict";

  var STYLES = [["ring", "حلقة واحدة"], ["double", "حلقتان"], ["dashed", "متقطع"], ["glow", "توهج"], ["royal", "ملكي"]];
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
  function say(text, bad) {
    var e = $("fr-admin-status");
    if (!e) return;
    e.textContent = text || "";
    e.classList.toggle("err", !!bad);
  }

  async function load() {
    var body = $("fr-admin-body");
    if (!body) return;
    body.innerHTML = "";
    var r = await sb.rpc("admin_frames");
    if (r.error) {
      body.appendChild(el("p", { class: "sub" }, "تعذر تحميل الإطارات: " + r.error.message));
      return;
    }
    var rows = r.data || [];
    if (!rows.length) body.appendChild(el("p", { class: "sub" }, "لا توجد إطارات بعد. اضغط «إضافة إطار جديد»."));
    rows.forEach(function (f) { row(f); });
  }

  function row(f) {
    var body = $("fr-admin-body");
    if (!body) return;
    var isNew = !f;
    f = f || { id: "", name_ar: "", duration_days: 1, price: 0, min_rank: 0, c1: "#8B5CF6", c2: "#EC4899", style: "ring", glow: 60, sort: 100, active: true };

    var fs = el("fieldset", { class: "fr-adm", style: "border:1px solid var(--card-border);border-radius:12px;padding:.6rem;margin:.5rem 0" });
    fs.appendChild(el("legend", null, isNew ? "إطار جديد" : f.name_ar + (f.id ? " (" + f.id + ")" : "")));

    var name = el("input", { type: "text", "aria-label": "اسم الإطار" });
    name.value = f.name_ar || "";
    fs.appendChild(field("الاسم", name));

    var days = num(f.duration_days, 0, 3650, "المدة بالأيام، صفر يعني دائم");
    fs.appendChild(field("المدة بالأيام (٠ = دائم)", days));

    var price = num(f.price, 0, 10000000, "السعر بالكوينز، صفر يعني مجاني بالمستوى");
    fs.appendChild(field("السعر (٠ = مجاني بالمستوى)", price));

    var minr = num(f.min_rank, 0, 20, "أقل مستوى يفتح الإطار، صفر يعني متاح للجميع");
    fs.appendChild(field("أقل مستوى يفتحه (٠ = بدون شرط)", minr));

    var sel = el("select", { "aria-label": "شكل الإطار" });
    STYLES.forEach(function (s) {
      var o = el("option", { value: s[0] }, s[1]);
      if (s[0] === f.style) o.selected = true;
      sel.appendChild(o);
    });
    fs.appendChild(field("الشكل", sel));

    var c1 = el("input", { type: "color", "aria-label": "اللون الأول للإطار" });
    c1.value = f.c1 || "#8B5CF6";
    fs.appendChild(field("اللون الأول", c1));

    var c2 = el("input", { type: "color", "aria-label": "اللون الثاني للإطار" });
    c2.value = f.c2 || "#EC4899";
    fs.appendChild(field("اللون الثاني", c2));

    var glow = num(f.glow, 0, 100, "قوة التوهج من صفر إلى مئة");
    fs.appendChild(field("التوهج (٠-١٠٠)", glow));

    var sort = num(f.sort, 0, 9999, "ترتيب الظهور في المتجر");
    fs.appendChild(field("الترتيب", sort));

    var act = el("input", { type: "checkbox", "aria-label": "الإطار معروض في المتجر" });
    act.checked = !!f.active;
    var actW = el("label", { style: "display:flex;gap:.5rem;align-items:center;margin:.4rem 0" });
    actW.appendChild(act);
    actW.appendChild(el("span", null, "معروض في المتجر"));
    fs.appendChild(actW);

    var rowBtns = el("div", { style: "display:flex;gap:.5rem;flex-wrap:wrap" });
    var save = el("button", { type: "button", class: "secondary", "aria-label": isNew ? "حفظ الإطار الجديد" : "حفظ تعديلات إطار " + f.name_ar }, "حفظ");
    save.addEventListener("click", async function () {
      save.disabled = true;
      var r = await sb.rpc("admin_save_frame", {
        p_id: isNew ? "" : f.id,
        p_name: name.value,
        p_days: Number(days.value || 0),
        p_price: Number(price.value || 0),
        p_min_rank: Number(minr.value || 0),
        p_c1: c1.value,
        p_c2: c2.value,
        p_style: sel.value,
        p_glow: Number(glow.value || 0),
        p_sort: Number(sort.value || 0),
        p_active: !!act.checked
      });
      save.disabled = false;
      if (r.error) { say("لم يُحفظ: " + r.error.message, true); return; }
      say("تم الحفظ. التطبيق بيقرأ الأرقام دي فورًا.");
      await load();
    });
    rowBtns.appendChild(save);

    if (!isNew) {
      var del = el("button", { type: "button", class: "secondary", "aria-label": "حذف إطار " + f.name_ar }, "حذف");
      del.addEventListener("click", async function () {
        if (!window.confirm("تحذف إطار «" + f.name_ar + "»؟")) return;
        del.disabled = true;
        var r = await sb.rpc("admin_delete_frame", { p_id: f.id });
        del.disabled = false;
        if (r.error) { say("لم يُحذف: " + r.error.message, true); return; }
        say("تم الحذف.");
        await load();
      });
      rowBtns.appendChild(del);
    }
    fs.appendChild(rowBtns);
    body.appendChild(fs);
  }

  function wire() {
    if (wired) return;
    var add = $("fr-add");
    if (!add) return;
    wired = true;
    add.addEventListener("click", function () { row(null); });
  }

  function start() {
    wire();
    if (!isAdmin()) return;
    load();
  }

  document.addEventListener("admin:ready", start);
  if (window.myRole && isAdmin()) start();
})();
