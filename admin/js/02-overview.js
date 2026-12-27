/* ============================================================
   admin/js/02-overview.js — نظرة عامة، البلاغات، التنبيهات، الأعضاء،
   الميزات، الوكالات (قائمة)، الإعلان، المكالمات الجارية.
   منقول من js/02-shell-and-lists.js مع حراسة العناصر الناقصة.
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function isPanelAdmin() { return window.myRole === "admin" || window.myRole === "owner"; }
  function uiAsk(q) { return Promise.resolve(window.prompt(q) || ""); }
  function uiConfirm(q) { return Promise.resolve(window.confirm(q)); }
  function person() { var d = document.createElement("div"); d.className = "person wd-row"; return d; }
  var centerBack = "admin";

  function ready(fn) { document.addEventListener("admin:ready", fn); if (window.myRole && isPanelAdmin()) fn(); }

  async function refreshAdminBadge() {
    if (!isPanelAdmin()) return;
    var r = await sb.rpc("admin_pending_reports_count");
    var b = $("admin-badge"); if (!b) return;
    var n = r.data;
    b.hidden = !(n > 0); if (n > 0) b.textContent = n;
  }

  async function renderAdminStats() {
    if (!isPanelAdmin()) return;
    var r = await sb.rpc("admin_stats");
    var s = (r.data && r.data[0]) || {};
    var el = $("admin-stats");
    if (el) el.textContent = "المستخدمين: " + (s.users_count ?? 0) + " — مكالمات اليوم: " + (s.calls_today ?? 0) + " — دقائق اليوم: " + (s.minutes_today ?? 0) + " — بلاغات مستنية: " + (s.pending_reports ?? 0);
    var full = await sb.rpc("admin_stats_full");
    var box = $("ctl-stats");
    if (box && !full.error && full.data) {
      var d = full.data;
      var cards = [["إجمالي الأعضاء", d.users_count], ["أعضاء جدد اليوم", d.new_today], ["نشِطون اليوم", d.active_today],
                   ["مكالمات جارية", d.live_calls], ["هدايا اليوم (عدد)", d.gifts_today], ["قيمة هدايا اليوم (كوينز)", d.gift_value_today],
                   ["شحن اليوم (جنيه)", d.recharge_today], ["طلبات سحب معلّقة", d.pending_withdrawals], ["بلاغات معلّقة", d.pending_reports]];
      box.innerHTML = "";
      cards.forEach(function (c) {
        if (c[1] === undefined || c[1] === null) return;
        var t = document.createElement("div"); t.className = "wd-row";
        t.appendChild(Object.assign(document.createElement("span"), { className: "wd-egp", textContent: c[0] }));
        t.appendChild(Object.assign(document.createElement("span"), { className: "wd-pill", textContent: String(c[1]) }));
        box.appendChild(t);
      });
    }
  }

  async function renderReports() {
    if (!isPanelAdmin()) return;
    var box = $("reports-list"); if (!box) return;
    var r = await sb.rpc("admin_get_reports2", { p_limit: 50 });
    var reps = r.data || [];
    if (!reps.length) { box.innerHTML = '<p class="sub">لا توجد بلاغات.</p>'; refreshAdminBadge(); return; }
    box.innerHTML = "";
    var kinds = { post: "منشور", comment: "تعليق", photo: "صورة", user: "مستخدم" };
    reps.forEach(function (r2) {
      var row = person();
      var nm = document.createElement("span"); nm.className = "wd-pill"; nm.style.flex = "1 1 100%";
      nm.textContent = (r2.reporter_name || "مستخدم") + " بلّغ عن " + (r2.reported_name || "مستخدم") +
        (r2.content_type ? " (" + (kinds[r2.content_type] || r2.content_type) + ")" : "") +
        (r2.reason ? ": " + r2.reason : "") + " — " + new Date(r2.created_at).toLocaleString("ar-EG") +
        (r2.status === "reviewed" ? " (تمت المراجعة)" : r2.status === "dismissed" ? " (تم التجاهل)" : "") +
        (r2.reported_suspended ? " (موقوف)" : "");
      row.appendChild(nm);
      var acts = document.createElement("div"); acts.className = "composer";
      if (r2.content_type && r2.content_id) {
        var bh = document.createElement("button"); bh.className = "secondary"; bh.textContent = "إخفاء المحتوى";
        bh.addEventListener("click", async function () {
          var h = await sb.rpc("admin_hide_content", { p_type: r2.content_type, p_id: r2.content_id });
          if (h.error) { alert(h.error.message); return; } renderReports();
        });
        acts.appendChild(bh);
      }
      var bs = document.createElement("button"); bs.className = "secondary";
      bs.textContent = r2.reported_suspended ? "إلغاء إيقاف الحساب" : "إيقاف الحساب";
      bs.addEventListener("click", async function () {
        var on = !r2.reported_suspended, reason = "";
        if (on) { reason = (await uiAsk("سبب حظر " + (r2.reported_name || "المستخدم") + "؟")).trim(); if (!reason) return; }
        var b = await sb.rpc("admin_ban_user", { p_target: r2.reported, p_kind: "member", p_reason: reason, p_on: on });
        if (b.error) { alert(b.error.message); return; }
        renderReports(); renderAdminUsers(); refreshAdminBadge();
      });
      acts.appendChild(bs);
      if (r2.status === "pending") {
        var bd = document.createElement("button"); bd.className = "secondary"; bd.textContent = "تمت المراجعة";
        bd.addEventListener("click", async function () { await sb.rpc("admin_mark_report", { p_id: r2.id, p_status: "reviewed" }); renderReports(); refreshAdminBadge(); });
        acts.appendChild(bd);
        var bx = document.createElement("button"); bx.className = "secondary"; bx.textContent = "تجاهل البلاغ";
        bx.addEventListener("click", async function () { await sb.rpc("admin_mark_report", { p_id: r2.id, p_status: "dismissed" }); renderReports(); refreshAdminBadge(); });
        acts.appendChild(bx);
      }
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  async function renderFiltered() {
    if (!isPanelAdmin()) return;
    var box = $("filtered-list"); if (!box) return;
    var r = await sb.rpc("admin_get_filtered", { p_limit: 50 });
    var rows = r.data || [];
    if (!rows.length) { box.innerHTML = '<p class="sub">لا توجد رسائل مرفوضة.</p>'; return; }
    box.innerHTML = "";
    rows.forEach(function (x) {
      var row = person();
      row.appendChild(Object.assign(document.createElement("span"), { className: "wd-pill", textContent: (x.display_name || "مستخدم") + " — " + new Date(x.created_at).toLocaleString("ar-EG") }));
      row.appendChild(Object.assign(document.createElement("span"), { className: "wd-egp", textContent: (x.text_masked || x.text || "") }));
      box.appendChild(row);
    });
  }

  async function renderAdminAlerts() {
    if (!isPanelAdmin()) return;
    var box = $("admin-alerts"); if (!box) return;
    var r = await sb.rpc("admin_get_alerts", { p_limit: 50 });
    var alerts = r.data || [];
    if (!alerts.length) { box.innerHTML = '<p class="sub">لا توجد تنبيهات.</p>'; return; }
    box.innerHTML = "";
    var kinds = { invite_fast: "دعوات سريعة", device_shared: "نفس الجهاز لأكثر من حساب", multi_device: "أجهزة كتير لنفس الحساب" };
    alerts.forEach(function (a) {
      var d = a.detail || {};
      var row = person();
      var nm = document.createElement("span"); nm.className = "wd-pill"; nm.style.flex = "1 1 100%";
      nm.textContent = "⚠️ " + (kinds[a.kind] || a.kind) + ": " + (a.display_name || "مستخدم") + " #" + (a.user_code || "") +
        (d.count ? " — " + d.count + " مكافأة في 24 ساعة (الحد " + (d.cap ?? 0) + ")" : "") +
        (d.other_accounts ? " — " + d.other_accounts + " حساب آخر على نفس الجهاز" : "") +
        (d.devices_24h ? " — " + d.devices_24h + " أجهزة في 24 ساعة" : "");
      row.appendChild(nm);
      var acts = document.createElement("div"); acts.className = "composer";
      var bf = document.createElement("button"); bf.className = "secondary"; bf.textContent = "فك التجميد";
      bf.addEventListener("click", async function () {
        await sb.rpc("admin_set_frozen", { p_user: a.user_id, p_frozen: false });
        await sb.rpc("admin_suspend_user", { p_target: a.user_id, p_suspend: false });
        renderAdminAlerts();
      });
      acts.appendChild(bf);
      var bx = document.createElement("button"); bx.className = "secondary"; bx.textContent = "تمت المراجعة";
      bx.addEventListener("click", async function () { await sb.rpc("admin_clear_alert", { p_id: a.id }); renderAdminAlerts(); });
      acts.appendChild(bx);
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  async function renderAdminUsers() {
    if (!isPanelAdmin()) return;
    var box = $("admin-users-list"); if (!box) return;
    var q = ($("admin-user-search") && $("admin-user-search").value || "").trim();
    var r = await sb.rpc("admin_list_users", { p_search: q, p_limit: 50 });
    var users = r.data || [];
    if (!users.length) { box.innerHTML = '<p class="sub">لا يوجد مستخدمون.</p>'; return; }
    var ags = (await sb.rpc("admin_list_agencies2")).data || [];
    var agencies = ags.filter(function (a) { return a.kind !== "charging"; });
    box.innerHTML = "";
    users.forEach(function (u) {
      var row = person();
      var nm = document.createElement("span"); nm.className = "wd-pill"; nm.style.flex = "1";
      nm.textContent = (u.display_name || "مستخدم") + " #" + (u.user_code || "") +
        (u.gender === "female" ? " (أنثى)" : u.gender === "male" ? " (ذكر)" : "") +
        (u.role === "admin" ? " (مشرف)" : u.role === "owner" ? " (صاحب البرنامج)" : "") + (u.suspended ? " — موقوف" : "");
      row.appendChild(nm);
      var bdet = document.createElement("button"); bdet.className = "secondary"; bdet.textContent = "تفاصيل";
      bdet.addEventListener("click", async function () {
        var d = await sb.rpc("admin_user_detail", { p_user: u.id });
        var x = (d.data && d.data[0]) || {};
        var out = $("admin-user-detail"); if (!out) return;
        out.textContent = (x.display_name || "") + " — " + (x.gender === "female" ? "أنثى" : x.gender === "male" ? "ذكر" : "-") +
          " — المنطقة: " + (x.region || "-") + " — الوكالة: " + (x.agency_name || "بدون") +
          " — المكالمات: " + (x.calls_count ?? 0) + " (" + (x.minutes_total ?? 0) + " د) — بلاغات ضده: " + (x.reports_against ?? 0) +
          " — انضم: " + new Date(x.created_at).toLocaleDateString("ar-EG") + (x.suspended ? " — موقوف" : "");
        var dup = await sb.rpc("admin_user_duplicates", { p_user: u.id });
        if (dup.data) {
          var parts = [];
          (dup.data.same_device || []).forEach(function (rr) { parts.push("نسخة محتملة (نفس الجهاز): " + (rr.display_name || "مستخدم") + " #" + (rr.user_code || "")); });
          (dup.data.invited || []).forEach(function (rr) { parts.push("دعاه هذا الحساب: " + (rr.display_name || "مستخدم")); });
          if (dup.data.invited_by) parts.push("هذا الحساب انضم بكود دعوة");
          if (parts.length) {
            var p = document.createElement("p"); p.className = "sub"; p.textContent = "حسابات محتملة مرتبطة — " + parts.join(" | ");
            out.appendChild(p);
          }
        }
      });
      row.appendChild(bdet);
      if (u.id !== (window.me && window.me.id) && u.role !== "admin" && u.role !== "owner") {
        var sel = document.createElement("select");
        var o0 = document.createElement("option"); o0.value = ""; o0.textContent = "بدون وكالة"; sel.appendChild(o0);
        agencies.forEach(function (a) { var o = document.createElement("option"); o.value = a.id; o.textContent = a.name; if (u.agency_id === a.id) o.selected = true; sel.appendChild(o); });
        sel.addEventListener("change", async function () { await sb.rpc("admin_assign_agency", { p_user: u.id, p_agency: sel.value || null }); renderAgencies(); });
        row.appendChild(sel);
        var bs = document.createElement("button"); bs.className = "secondary";
        bs.textContent = u.suspended ? "إلغاء إيقاف الحساب" : "إيقاف الحساب";
        bs.addEventListener("click", async function () {
          var on = !u.suspended, reason = "";
          if (on) { reason = (await uiAsk("سبب حظر " + (u.display_name || "المستخدم") + "؟")).trim(); if (!reason) return; }
          var b = await sb.rpc("admin_ban_user", { p_target: u.id, p_kind: "member", p_reason: reason, p_on: on });
          if (b.error) { alert(b.error.message); return; }
          renderAdminUsers(); renderReports(); refreshAdminBadge();
        });
        row.appendChild(bs);
      }
      box.appendChild(row);
    });
  }

  async function renderAgencies() {
    if (!isPanelAdmin()) return;
    var box = $("agencies-list"); if (!box) return;
    var r = await sb.rpc("admin_list_agencies2");
    var ags = r.data || [];
    if (!ags.length) { box.innerHTML = '<p class="sub">لا توجد وكالات حتى الآن.</p>'; return; }
    var asel = $("assign-agency-sel");
    if (asel) {
      asel.innerHTML = "";
      ags.filter(function (x) { return x.kind === "hosting"; }).forEach(function (a) {
        var o = document.createElement("option"); o.value = a.id; o.textContent = a.name; asel.appendChild(o);
      });
    }
    box.innerHTML = "";
    ags.forEach(function (a) {
      var row = person();
      var nm = document.createElement("span"); nm.className = "wd-pill"; nm.style.flex = "1 1 100%"; nm.style.whiteSpace = "normal";
      var members = (a.members || []).map(function (m) { return (m.display_name || "مستخدم") + " (" + (m.user_code || "-") + ")"; }).join("، ");
      nm.textContent = a.name + (a.kind === "charging" ? " (شحن)" : " (استضافة)") + (a.suspended ? " — موقوفة" : "") +
        (a.code ? " — رمز الانضمام: " + a.code : "") +
        (a.agent_name ? " — الوكيل: " + a.agent_name + (a.agent_code ? " (رقم " + a.agent_code + ")" : "") : " — لا يوجد وكيل") +
        (a.kind === "charging" ? "" : (members ? " — المضيفون: " + members : " — لا يوجد مضيفون"));
      row.appendChild(nm);
      var acts = document.createElement("div"); acts.className = "composer";
      var ba = document.createElement("button"); ba.className = "secondary"; ba.textContent = "تعيين وكيل";
      ba.addEventListener("click", function () {
        if (typeof window.openAgencyAgentPanel === "function") window.openAgencyAgentPanel(a);
        else alert("قسم تعيين الوكيل مش متاح في النسخة دي بعد.");
      });
      acts.appendChild(ba);
      var be = document.createElement("button"); be.className = "secondary"; be.textContent = "تعديل الاسم";
      be.addEventListener("click", async function () {
        var nmv = (window.prompt("اسم الوكالة", a.name) || "").trim(); if (!nmv) return;
        var det = window.prompt("تفاصيل الوكالة", a.details || "") || "";
        var up = await sb.rpc("admin_update_agency", { p_agency: a.id, p_name: nmv, p_details: det });
        if (up.error) { alert(up.error.message); return; }
        renderAgencies();
      });
      acts.appendChild(be);
      var bs = document.createElement("button"); bs.className = "secondary";
      bs.textContent = a.suspended ? "فك الحظر" : "حظر";
      bs.addEventListener("click", async function () {
        var on = !a.suspended, reason = "";
        if (on) { reason = (await uiAsk("سبب حظر وكالة " + a.name + "؟")).trim(); if (!reason) return; }
        var b = await sb.rpc("admin_ban_agency", { p_agency: a.id, p_reason: reason, p_on: on });
        if (b.error) { alert(b.error.message); return; }
        renderAgencies(); renderAdminUsers();
      });
      acts.appendChild(bs);
      var bd = document.createElement("button"); bd.className = "secondary"; bd.textContent = "حذف";
      bd.addEventListener("click", async function () {
        if (!(await uiConfirm("هل تحذف وكالة " + a.name + "؟ سيُزال المضيفون منها لكن حساباتهم ستبقى."))) return;
        var del = await sb.rpc("admin_delete_agency", { p_agency: a.id });
        if (del.error) { alert(del.error.message); return; }
        renderAgencies(); renderAdminUsers();
      });
      acts.appendChild(bd);
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  async function renderFeatureFlags() {
    if (!isPanelAdmin()) return;
    var box = $("feature-flags"); if (!box) return;
    var keys = ["calls_enabled", "dm_enabled", "follows_enabled", "posts_enabled", "rooms_enabled", "rooms_paid_enabled", "rooms_user_create", "checkout_open", "withdrawals_open", "agencies_open"];
    var r = await sb.from("app_settings").select("key, value").in("key", keys);
    var rows = r.data || [];
    var get = function (k) { var x = rows.filter(function (y) { return y.key === k; })[0]; return !x || x.value === "true"; };
    var flags = [["calls_enabled", "المكالمات"], ["dm_enabled", "الرسائل الخاصة"], ["follows_enabled", "المتابعة"], ["posts_enabled", "المنشورات"], ["rooms_enabled", "الغرف الصوتية"], ["rooms_paid_enabled", "أسعار دخول الغرف"], ["rooms_user_create", "إنشاء غرف لكل المستخدمين"], ["checkout_open", "الشحن بالفلوس"], ["withdrawals_open", "السحب للفلوس"], ["agencies_open", "فتح الوكالات"]];
    box.innerHTML = "";
    flags.forEach(function (f) {
      var on = get(f[0]);
      var b = document.createElement("button"); b.className = "secondary"; b.style.marginInlineEnd = ".4rem";
      b.textContent = f[1] + ": " + (on ? "مفعّلة" : "متوقفة");
      b.addEventListener("click", async function () {
        var w = await sb.rpc("admin_set_setting", { p_key: f[0], p_value: on ? "false" : "true" });
        if (w.error) { alert(w.error.message); return; }
        renderFeatureFlags();
      });
      box.appendChild(b);
    });
  }

  async function renderActiveCalls() {
    if (!isPanelAdmin()) return;
    var box = $("active-calls-list"); if (!box) return;
    var r = await sb.rpc("admin_active_calls");
    var cutoff = Date.now() - 3600000;
    var calls = (r.data || []).filter(function (c) { return c && c.started_at && new Date(c.started_at).getTime() >= cutoff; });
    if (!calls.length) { box.innerHTML = '<p class="sub">لا توجد مكالمات جارية حاليًا.</p>'; return; }
    box.innerHTML = "";
    calls.forEach(function (c) {
      var row = person();
      row.appendChild(Object.assign(document.createElement("span"), { className: "wd-pill", textContent: (c.mode === "video" ? "فيديو: " : "صوت: ") + (c.caller_name || "") + " ↔ " + (c.callee_name || "") + " — بدأت " + new Date(c.started_at).toLocaleTimeString("ar-EG") }));
      var be = document.createElement("button"); be.className = "secondary"; be.textContent = "إنهاء";
      be.addEventListener("click", async function () { await sb.rpc("admin_end_call", { p_call: c.id }); renderActiveCalls(); });
      row.appendChild(be);
      box.appendChild(row);
    });
  }

  async function loadAnnouncement() {
    var t = $("announce-text"); if (!t) return;
    var r = await sb.from("app_settings").select("value").eq("key", "announcement").maybeSingle();
    t.value = (r.data && r.data.value) || "";
  }

  function wire() {
    var ac = $("agency-create");
    if (ac) ac.addEventListener("click", async function () {
      var nm = ($("agency-name").value || "").trim();
      if (nm.length < 2) { alert("اكتب اسم الوكالة"); return; }
      var kind = $("agency-kind").value;
      var owner = ($("agency-owner") ? ($("agency-owner").value || "").trim() : "");
      var det = ($("agency-details").value || "").trim();
      if (!owner) { alert("اكتب رقم عضوية صاحب الوكالة"); return; }
      var r = await sb.rpc("admin_create_agency_full", { p_name: nm, p_member: owner, p_kind: kind, p_details: det });
      if (r.error) { alert("مشكلة: " + r.error.message); return; }
      if (r.data) alert("تم إنشاء " + (kind === "charging" ? "وكالة الشحن " : "وكالة الاستضافة ") + r.data.name + " لـ " + r.data.owner + " رقم " + r.data.code + (r.data.join_code ? " — رمز الانضمام " + r.data.join_code : ""));
      $("agency-name").value = ""; $("agency-details").value = ""; if ($("agency-owner")) $("agency-owner").value = "";
      renderAgencies(); renderAdminUsers();
      if (typeof window.renderRechargeAgencies === "function") { window.renderRechargeAgencies(); }
    });
    var asv = $("announce-save");
    if (asv) asv.addEventListener("click", async function () {
      var r = await sb.rpc("admin_set_setting", { p_key: "announcement", p_value: ($("announce-text").value || "").trim() });
      alert(r.error ? r.error.message : "تم حفظ الإعلان");
    });
    var us = $("admin-user-search");
    if (us) us.addEventListener("input", renderAdminUsers);
  }

  function loadAll() {
    renderAdminStats(); renderReports(); renderFiltered(); renderAdminAlerts();
    renderAdminUsers(); renderAgencies(); renderFeatureFlags(); renderActiveCalls(); loadAnnouncement();
  }
  ready(function () { wire(); loadAll(); });
  window.adminReloadOverview = loadAll;
  window.renderAgencies = renderAgencies;
  window.renderAdminUsers = renderAdminUsers;
})();
