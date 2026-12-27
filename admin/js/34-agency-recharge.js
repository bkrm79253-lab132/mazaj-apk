/* admin/js/34-agency-recharge.js — منقول من النسخة القديمة (js/34-agency-recharge.js) كما هو، بلا اعتماد على كود التطبيق */
/* ============================================================
   js/34-agency-recharge.js — وكالات الشحن: التخصيص والبيع والشحن للأعضاء
   ============================================================ */
(function () {
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function msg(id, t, bad) {
    var e = $(id);
    if (!e) return;
    e.textContent = t || "";
    e.classList.toggle("err", !!bad);
  }
  function btn(label, aria, fn, cls) {
    var b = el("button", cls || "secondary", label);
    b.type = "button";
    b.setAttribute("aria-label", aria || label);
    b.addEventListener("click", fn);
    return b;
  }
  function inp(aria, ph, type) {
    var i = el("input");
    i.type = type || "text";
    i.placeholder = ph || "";
    i.setAttribute("aria-label", aria);
    return i;
  }
  function num(v) { return Number(v || 0).toLocaleString("en-US"); }
  function when(v) {
    if (!v) return "—";
    try { return new Date(v).toLocaleString("ar-EG", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "—"; }
  }
  function unitAr(u) { return u === "diamonds" ? "ماسات" : "كوينز"; }
  function isPanelAdmin() { return typeof myRole !== "undefined" && (myRole === "admin" || myRole === "owner"); }
  /* ---------------- لوحة الإدارة: وكالات الشحن ---------------- */
  async function renderRechargeAgencies() {
    var box = $("rc-agencies");
    if (!box || !isPanelAdmin()) return;
    var r = await sb.rpc("admin_agency_recharge_list");
    box.innerHTML = "";
    if (r.error) { box.appendChild(el("p", "sub", "تعذر تحميل وكالات الشحن: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) {
      box.appendChild(el("p", "sub", "لا توجد وكالات شحن بعد. اكتب اسم الوكالة ورقم عضوية المسؤول فوق، واختار النوع «وكالة شحن»، وبعدها اضغط إنشاء."));
      return;
    }
    rows.forEach(function (a) {
      var card = el("div", "person");
      card.setAttribute("role", "listitem");
      card.style.display = "block";
      var h = el("span", "nm");
      h.style.cssText = "display:block;white-space:normal;overflow:visible;min-width:100%";
      h.textContent = a.name + " — " + a.status + " — المسؤول: " + (a.owner_name || "بدون") + " — رقم العضوية: " + (a.owner_code || "-");
      card.appendChild(h);
      var f = el("p", "sub");
      f.textContent = "التخصيص (كوينز): " + num(a.allocated) + " — المبيَع (كوينز): " + num(a.sold) + " — المتبقي (كوينز): " + num(a.remaining) +
        " — العمولة: " + num(a.commission_pct) + "% — المستحق (كوينز): " + num(a.owed) + " — بيع اليوم (كوينز): " + num(a.today_sold) +
        " — آخر عملية: " + when(a.last_at);
      card.appendChild(f);
      if (typeof myRole === "undefined" || myRole !== "owner") {
        var note = el("p", "sub", "التخصيص والعمولة والإيقاف بيتحكموا من مدير البرنامج.");
        card.appendChild(note);
        box.appendChild(card);
        return;
      }
      var line = el("div");
      line.style.cssText = "display:flex;flex-wrap:wrap;gap:.4rem;align-items:flex-end;margin-top:.35rem";
      var amt = inp("عدد الكوينز لزيادة أو تخفيض التخصيص لوكالة " + a.name, "عدد الكوينز", "number");
      amt.style.minWidth = "7rem";
      amt.value = "1000";
      line.appendChild(amt);
      line.appendChild(btn("زيادة التخصيص", "زيادة تخصيص كوينز لوكالة " + a.name, async function () {
        var n = parseInt(amt.value || "0", 10);
        var rr = await sb.rpc("admin_agency_alloc", { p_agency: a.id, p_delta: n, p_note: null });
        msg("rc-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) { renderRechargeAgencies(); renderRechargeSales(null); }
      }));
      line.appendChild(btn("تخفيض التخصيص", "تخفيض تخصيص كوينز لوكالة " + a.name, async function () {
        var n = Math.abs(parseInt(amt.value || "0", 10));
        var rr = await sb.rpc("admin_agency_alloc", { p_agency: a.id, p_delta: -n, p_note: null });
        msg("rc-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) renderRechargeAgencies();
      }));
      var pct = inp("نسبة عمولة وكالة " + a.name + " من المبيعات", "نسبة %", "number");
      pct.style.minWidth = "5rem";
      pct.value = String(a.commission_pct || 0);
      line.appendChild(pct);
      line.appendChild(btn("حفظ العمولة", "حفظ نسبة عمولة وكالة " + a.name, async function () {
        var rr = await sb.rpc("admin_agency_set_commission", { p_agency: a.id, p_pct: parseFloat(pct.value || "0") });
        msg("rc-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) renderRechargeAgencies();
      }));
      line.appendChild(btn(a.suspended ? "تشغيل الوكالة" : "إيقاف الوكالة", (a.suspended ? "تشغيل وكالة " : "إيقاف وكالة ") + a.name, async function () {
        var rr = await sb.rpc("admin_agency_stop", { p_agency: a.id, p_stop: !a.suspended });
        msg("rc-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) renderRechargeAgencies();
      }));
      line.appendChild(btn("عملياتها", "عرض عمليات شحن وكالة " + a.name, function () { renderRechargeSales(a.id); }));
      card.appendChild(line);
      box.appendChild(card);
    });
  }

  async function renderRechargeSales(agencyId) {
    var box = $("rc-sales");
    if (!box || !isPanelAdmin()) return;
    box.innerHTML = "";
    var r = await sb.rpc("admin_agency_sales", { p_agency: agencyId || null, p_limit: 40 });
    if (r.error) { box.appendChild(el("p", "sub", "تعذر تحميل العمليات: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) { box.appendChild(el("p", "sub", "لا توجد عمليات شحن بعد.")); return; }
    rows.forEach(function (t) {
      var row = el("div", "wd-row");
      row.setAttribute("role", "listitem");
      row.appendChild(el("span", "wd-pill", t.agency + " ← " + (t.member || "عضو") + " رقم " + (t.member_code || "-")));
      row.appendChild(el("span", "wd-egp", num(t.amount) + " " + unitAr(t.unit) + " — " + when(t.at)));
      box.appendChild(row);
    });
  }

  /* ---------------- مركز وكالة الشحن (للوكالة نفسها أو للمشرف) ---------------- */
  async function renderRechargePanelInto(box, agencyId, canTopUp) {
    if (!box) return false;
    var st = null;
    if (!agencyId) {
      var r = await sb.rpc("agency_recharge_stats");
      if (r.error) return false;
      st = r.data || {};
    } else {
      var l = await sb.rpc("admin_agency_recharge_list");
      if (l.error) { box.innerHTML = ""; box.appendChild(el("p", "sub", "تعذر التحميل: " + l.error.message)); return true; }
      st = (l.data || []).filter(function (x) { return x.id === agencyId; })[0];
      if (!st) { box.innerHTML = ""; box.appendChild(el("p", "sub", "الوكالة غير موجودة.")); return true; }
    }
    box.innerHTML = "";
    var head = el("p", "sub");
    head.textContent = st.name + " — " + (st.suspended ? "موقوفة" : "نشطة") + " — المسؤول: " + (st.owner_name || st.owner || "-") +
      " — رقم العضوية: " + (st.owner_code || "-");
    box.appendChild(head);

    ["التخصيص (كوينز): " + num(st.allocated),
     "المبيَع (كوينز): " + num(st.sold),
     "المتبقي (كوينز): " + num(st.remaining),
     "العمولة: " + num(st.commission_pct) + "% — المستحق (كوينز): " + num(st.owed),
     "بيع اليوم (كوينز): " + num(st.today_sold)].forEach(function (t) {
      box.appendChild(el("p", "sub", t));
    });

    if (canTopUp) {
      if (st.suspended) {
        var w = el("p", "sub", "الوكالة موقوفة، فالشحن متوقف. تواصل مع إدارة البرنامج.");
        w.setAttribute("role", "status");
        box.appendChild(w);
      } else {
        var t = el("h3", "set-h", "شحن عضو");
        box.appendChild(t);
        var p = el("p", "sub", "اكتب رقم عضوية العضو أو بريده، وعدد الكوينز. البنت بتاخد ماسات والشب بياخد كوينز، والخصم بيتحسب من تخصيص الوكالة.");
        box.appendChild(p);
        var member = inp("رقم عضوية العضو أو بريده الإلكتروني", "رقم العضوية أو البريد");
        box.appendChild(member);
        var amount = inp("عدد الكوينز المطلوب شحنه للعضو", "عدد الكوينز", "number");
        amount.style.marginTop = ".35rem";
        box.appendChild(amount);
        var note = inp("ملاحظة على عملية الشحن، اختياري", "ملاحظة (اختياري)");
        note.style.marginTop = ".35rem";
        box.appendChild(note);
        var out = el("div", "status");
        out.setAttribute("role", "status");
        out.setAttribute("aria-live", "polite");
        var go = btn("شحن", "تنفيذ شحن الكوينز للعضو", async function () {
          out.classList.remove("err");
          out.textContent = "جارٍ الشحن...";
          var rr = await sb.rpc("agency_topup", {
            p_member: (member.value || "").trim(),
            p_amount: parseInt(amount.value || "0", 10),
            p_note: (note.value || "").trim() || null
          });
          if (rr.error) { out.classList.add("err"); out.textContent = rr.error.message; return; }
          var d = rr.data || {};
          out.textContent = "تم شحن " + (d.member || "العضو") + " رقم " + (d.code || "-") + ": " + num(d.amount) + " من وحدة " + unitAr(d.unit) +
            ". رصيده الآن " + num(d.balance) + "، ومتبقي الوكالة (كوينز) " + num(d.remaining) + ".";
          var okMsg = out.textContent;
          member.value = ""; amount.value = ""; note.value = "";
          await renderRechargePanelInto(box, null, true);
          var keep = document.createElement("p");
          keep.className = "status";
          keep.setAttribute("role", "status");
          keep.setAttribute("aria-live", "assertive");
          keep.textContent = okMsg;
          box.insertBefore(keep, box.firstChild);
        }, "full secondary");
        go.style.marginTop = ".5rem";
        box.appendChild(go);
        box.appendChild(out);
      }
    }

    var h2 = el("h3", "set-h", "آخر عمليات الوكالة");
    box.appendChild(h2);
    var sales = st.sales || [];
    if (!sales.length) { box.appendChild(el("p", "sub", "لا توجد عمليات شحن بعد.")); return true; }
    sales.forEach(function (s) {
      var row = el("div", "wd-row");
      row.appendChild(el("span", "wd-pill", (s.member || "عضو") + " رقم " + (s.member_code || "-")));
      row.appendChild(el("span", "wd-egp", num(s.amount) + " " + unitAr(s.unit) + " — " + when(s.at)));
      box.appendChild(row);
    });
    return true;
  }

  window.renderRechargePanelInto = renderRechargePanelInto;

  window.openRechargeCenter = async function () {
    var box = $("agency-center-body");
    if (!box) return false;
    var ok = false;
    try { ok = await renderRechargePanelInto(box, null, true); } catch (e) { ok = false; }
    if (!ok) return false;
    var t = $("agency-title");
    if (t) t.textContent = "مركز وكالة الشحن";
    if (typeof showView === "function") showView("agency");
    return true;
  };

  /* تشغيل تلقائي عند فتح لوحة الإدارة */
  function hookShowView() {
    if (typeof window.showView !== "function" || window.__rcHooked) return;
    window.__rcHooked = true;
    var orig = window.showView;
    window.showView = function (n) {
      var r = orig.apply(this, arguments);
      try {
        if (n === "admin") { renderRechargeAgencies(); renderRechargeSales(null); }
      } catch (e) {}
      return r;
    };
  }
  hookShowView();
  setTimeout(hookShowView, 0);
})();
