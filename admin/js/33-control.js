/* admin/js/33-control.js — منقول من النسخة القديمة (js/33-control.js) كما هو، بلا اعتماد على كود التطبيق */
/* ============================================================
   js/33-control.js — لوحة الأرقام + المحادثات والرسائل + سجل إجراءات الإدارة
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
  function when(v) {
    if (!v) return "—";
    try { return new Date(v).toLocaleString("ar-EG", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "—"; }
  }
  function num(v) { return Number(v || 0).toLocaleString("en-US"); }
  function canUse() { return typeof myRole !== "undefined" && (myRole === "admin" || myRole === "owner"); }

  async function renderStats() {
    var box = $("ctl-stats");
    if (!box || !canUse()) return;
    var r = await sb.rpc("admin_stats_full");
    if (r.error) { box.textContent = "تعذر تحميل الأرقام: " + r.error.message; return; }
    var s = r.data || {};
    var items = [
      ["إجمالي الأعضاء", num(s.members_total)],
      ["أعضاء جدد اليوم", num(s.members_new_today)],
      ["نشِطون اليوم", num(s.active_today)],
      ["مكالمات جارية", num(s.live_calls)],
      ["هدايا اليوم (عدد)", num(s.gifts_count_today)],
      ["قيمة هدايا اليوم (كوينز)", num(s.gifts_coins_today)],
      ["شحن اليوم (جنيه)", num(s.recharge_total_today)],
      ["طلبات سحب معلّقة", num(s.withdrawals_pending)],
      ["بلاغات معلّقة", num(s.pending_reports)]
    ];
    box.innerHTML = "";
    box.style.cssText = "display:flex;flex-wrap:wrap;gap:.4rem;margin:.4rem 0";
    items.forEach(function (it) {
      var c = el("div", "wd-row");
      c.style.cssText = "flex:1 1 8rem;display:block;padding:.5rem;border:1px solid rgba(0,0,0,.08);border-radius:.6rem";
      c.appendChild(el("div", "sub", it[0]));
      var v = el("div", null, it[1]);
      v.style.cssText = "font-weight:700;font-size:1.1rem";
      c.appendChild(v);
      box.appendChild(c);
    });
  }

  async function loadRooms() {
    var box = $("msg-rooms");
    if (!box || !canUse()) return;
    var q = (($("msg-q") || {}).value || "").trim();
    box.innerHTML = "";
    msg("msg-msg", "جارٍ التحميل...");
    var r = await sb.rpc("admin_msg_rooms", { p_search: q || null, p_limit: 30 });
    if (r.error) { msg("msg-msg", "تعذر التحميل: " + r.error.message, true); return; }
    var rows = r.data || [];
    msg("msg-msg", rows.length ? "" : "لا توجد محادثات مطابقة.");
    rows.forEach(function (c) {
      var row = el("div", "wd-row");
      var who = c.kind === "dm"
        ? ((c.people || []).map(function (p) { return p.name || "عضو"; }).join(" مع ") || "محادثة خاصة")
        : (c.kind === "lobby" ? "اللوبي العام" : "غرفة " + c.room);
      row.appendChild(el("span", "wd-pill", who));
      row.appendChild(el("span", "wd-egp", (c.count || 0) + " رسالة — " + when(c.last_at)));
      row.appendChild(btn("افتح المحادثة", "افتح محادثة " + who, function () { loadThread(c.room, who); }));
      box.appendChild(row);
      if (c.last_body) {
        var p = el("p", "sub", "آخر رسالة: " + c.last_body);
        p.style.paddingInlineStart = "1rem";
        box.appendChild(p);
      }
    });
  }

  async function loadThread(room, who) {
    var box = $("msg-thread");
    if (!box) return;
    box.innerHTML = "";
    var r = await sb.rpc("admin_msg_thread", { p_room: room, p_limit: 200 });
    if (r.error) { box.appendChild(el("p", "sub", "تعذر تحميل الرسائل: " + r.error.message)); return; }
    var rows = r.data || [];
    box.appendChild(el("h4", "set-h", "رسائل: " + who + " (" + rows.length + ")"));
    rows.forEach(function (m) {
      var row = el("div", "wd-row");
      row.style.flexWrap = "wrap";
      row.appendChild(el("span", "wd-pill", (m.sender_name || "عضو") + " — " + when(m.at)));
      var body = el("span", null, m.body || "");
      body.style.flex = "1 1 100%";
      body.style.whiteSpace = "pre-wrap";
      row.appendChild(body);
      row.appendChild(btn("ملف العضو", "افتح ملف " + (m.sender_name || "العضو"), function () {
        if (typeof window.__openMemberFile === "function") window.__openMemberFile(m.sender);
        var s = $("mf-search"); if (s) { s.scrollIntoView({ block: "center" }); s.focus(); }
      }));
      row.appendChild(btn("احذف الرسالة", "حذف رسالة من " + (m.sender_name || "عضو"), async function () {
        var ok = true;
        if (typeof uiConfirm === "function") ok = await uiConfirm("حذف هذه الرسالة نهائيًا؟ يُحفظ نصها في سجل الإدارة.", { ok: "حذف", danger: true });
        if (!ok) return;
        var rr = await sb.rpc("admin_msg_delete", { p_id: m.id });
        msg("msg-msg", rr.error ? ("تعذر الحذف: " + rr.error.message) : "تم حذف الرسالة.", !!rr.error);
        if (!rr.error) { loadThread(room, who); renderLog(); }
      }));
      box.appendChild(row);
    });
  }

  async function renderLog() {
    var box = $("act-log");
    if (!box || !canUse()) return;
    box.innerHTML = "";
    var r = await sb.rpc("admin_action_log", { p_limit: 100 });
    if (r.error) { box.appendChild(el("p", "sub", "تعذر تحميل السجل: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) { box.appendChild(el("p", "sub", "لا توجد إجراءات مسجلة بعد.")); return; }
    rows.forEach(function (a) {
      var row = el("div", "wd-row");
      row.style.flexWrap = "wrap";
      row.appendChild(el("span", "wd-pill", a.action || "إجراء"));
      row.appendChild(el("span", "wd-egp", when(a.at) + " — " + (a.actor_name || (a.actor ? "إدارة" : "النظام")) + (a.actor_code ? " (رقم " + a.actor_code + ")" : "")));
      if (a.target_name) {
        row.appendChild(btn("على: " + a.target_name, "افتح ملف " + a.target_name, function () {
          if (typeof window.__openMemberFile === "function" && a.target) window.__openMemberFile(a.target);
        }));
      }
      var d = a.details || {};
      var bits = [];
      if (d.unit) bits.push(num(d.amount) + " " + (d.unit === "diamonds" ? "ماسة" : "كوينز") + (d.result !== undefined ? " → الرصيد " + num(d.result) : ""));
      if (d.role) bits.push("الدور: " + (d.role[0] || "-") + " ← " + (d.role[1] || "-"));
      if (d.suspended !== undefined) bits.push(d.suspended ? "إيقاف الحساب" : "رفع الإيقاف");
      if (d.reason) bits.push("السبب: " + d.reason);
      if (d.kind) bits.push("النوع: " + ({ device_shared: "نفس الجهاز لأكثر من حساب", multi_device: "أجهزة متعددة في اليوم" }[d.kind] || d.kind));
      if (d.rewards_frozen !== undefined) bits.push(d.rewards_frozen ? "تجميد المكافآت" : "فك تجميد المكافآت");
      if (d.name) bits.push("الاسم: " + d.name);
      if (d.gender) bits.push("النوع: " + (d.gender === "female" ? "أنثى" : "ذكر"));
      if (d.agency_id) bits.push("نُقل إلى وكالة");
      if (d.body) bits.push("نص الرسالة المحذوفة: " + String(d.body).slice(0, 120));
      if (bits.length) {
        var p = el("p", "sub", bits.join(" — "));
        p.style.flex = "1 1 100%";
        row.appendChild(p);
      }
      box.appendChild(row);
    });
  }

  function wire() {
    var t = setInterval(function () {
      if (!$("ctl-stats") || !$("view-admin")) return;
      clearInterval(t);
      var g = $("msg-go");
      if (g) g.addEventListener("click", loadRooms);
      var q = $("msg-q");
      if (q) q.addEventListener("keydown", function (e) { if (e.key === "Enter") loadRooms(); });
      var prev = window.showView;
      window.showView = function (nm) {
        var out = prev.apply(this, arguments);
        try {
          if (nm === "admin") setTimeout(function () { renderStats(); loadRooms(); renderLog(); }, 600);
        } catch (e) {}
        return out;
      };
      renderStats(); loadRooms(); renderLog();
    }, 700);
  }
  wire();
})();
