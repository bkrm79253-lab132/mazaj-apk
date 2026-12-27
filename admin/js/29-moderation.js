/* admin/js/29-moderation.js — منقول من النسخة القديمة (js/29-moderation.js) كما هو، بلا اعتماد على كود التطبيق */
// ---------- الحظر والوكالات (لوحة الإدارة) ----------
const $ = (id) => document.getElementById(id);
function isPanelAdmin() { return window.myRole === "admin" || window.myRole === "owner"; }
function modDate(iso) {
  if (!iso) return "بدون تاريخ";
  try { return new Date(iso).toLocaleDateString("ar-EG"); } catch (e) { return "بدون تاريخ"; }
}

function modRow(text, btnText, btnAria, onClick) {
  const row = document.createElement("div");
  row.className = "person";
  row.style.display = "block";
  const nm = document.createElement("span");
  nm.className = "nm";
  nm.style.cssText = "flex:1 1 100%;min-width:100%;white-space:normal;overflow:visible";
  nm.textContent = text;
  row.appendChild(nm);
  const acts = document.createElement("div");
  acts.style.cssText = "display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.4rem";
  const b = document.createElement("button");
  b.className = "secondary";
  b.textContent = btnText;
  b.setAttribute("aria-label", btnAria);
  b.addEventListener("click", onClick);
  acts.appendChild(b);
  row.appendChild(acts);
  return row;
}

function modMsg(text) {
  const el = $("ban-msg");
  if (el) el.textContent = text;
}

async function modBanAgency(a) {
  let reason = "";
  if (!a.suspended) {
    reason = ((await uiAsk("سبب حظر وكالة " + a.name + "؟ الحظر بيمنع الانضمام الجديد وأرباح الوكالة، لكن بناتها بيفضلوا يستخدموا التطبيق عادي.", { title: "حظر وكالة", ok: "حظر" })) || "").trim();
    if (!reason) { modMsg("لازم تكتب سبب الحظر."); return; }
  }
  const { data, error } = await sb.rpc("admin_ban_agency", { p_agency: a.id, p_reason: reason, p_on: !a.suspended });
  if (error) { modMsg(error.message); return; }
  modMsg(data || "تم");
  await renderModeration();
}

async function modSetCommission(a) {
  const asked = await uiAsk("نسبة عمولة " + a.name + " في المية؟ (0 إلى 100) — لو الوكالة محظورة النسبة بتتحسب صفر لحد ما يتفك الحظر.", { title: "عمولة الوكالة", ok: "حفظ" });
  const pct = parseInt((asked || "").trim(), 10);
  if (isNaN(pct)) { modMsg("اكتب رقم من 0 إلى 100."); return; }
  const { data, error } = await sb.rpc("admin_set_agency_commission", { p_agency: a.id, p_percent: pct });
  if (error) { modMsg(error.message); return; }
  modMsg(data || "تم");
  await renderModeration();
}

async function modUnbanUser(u, kind) {
  const { data, error } = await sb.rpc("admin_ban_user", { p_target: u.id, p_kind: kind, p_reason: "", p_on: false });
  if (error) { modMsg(error.message); return; }
  modMsg(data || "تم فك الحظر");
  await renderModeration();
}

async function renderBans() {
  const box = $("bans-list");
  if (!box) return;
  const { data, error } = await sb.rpc("admin_bans_list");
  box.innerHTML = "";
  if (error) {
    const p = document.createElement("p"); p.className = "sub";
    p.textContent = "تعذر تحميل قائمة المحظورين: " + error.message;
    box.appendChild(p); return;
  }
  const users = (data && data.users) || [];
  const agencies = (data && data.agencies) || [];
  if (!users.length && !agencies.length) {
    const p = document.createElement("p"); p.className = "sub";
    p.textContent = "لا يوجد محظورون حاليًا.";
    box.appendChild(p); return;
  }
  for (const ag of agencies) {
    box.appendChild(modRow(
      "الوكالة: " + ag.name + " — محظورة: لا انضمام جديد ولا أرباح للوكالة — السبب: " + (ag.reason || "بدون سبب") + " — بتاريخ " + modDate(ag.at) + " — المضيفات: " + (ag.hosts || 0),
      "فك حظر الوكالة", "فك حظر " + ag.name,
      () => modBanAgency({ id: ag.id, name: ag.name, suspended: true })
    ));
  }
  for (const u of users) {
    const who = (u.name || "مستخدم") + " — رقم " + (u.user_code || "-") + (u.agency ? " — وكالة " + u.agency : "");
    if (u.member) {
      box.appendChild(modRow(
        who + " — محظورة من التطبيق — السبب: " + (u.member_reason || "بدون سبب") + " — بتاريخ " + modDate(u.member_at),
        "فك حظر العضوة", "فك حظر العضوة " + (u.name || "المستخدمة") + " رقم " + (u.user_code || ""),
        () => modUnbanUser(u, "member")
      ));
    }
    if (u.supporter) {
      box.appendChild(modRow(
        who + " — الدعم موقوف — السبب: " + (u.supporter_reason || "بدون سبب") + " — بتاريخ " + modDate(u.supporter_at),
        "إرجاع الدعم", "إرجاع الدعم لـ " + (u.name || "المستخدم") + " رقم " + (u.user_code || ""),
        () => modUnbanUser(u, "supporter")
      ));
    }
  }
}

async function renderModeration() {
  if (typeof isPanelAdmin !== "function" || !isPanelAdmin()) return;
  const st = $("ag-open-state");
  const tb = $("ag-open-toggle");
  if (!st || !tb) return;
  const { data, error } = await sb.rpc("admin_mod_state");
  if (error) { st.textContent = "تعذر تحميل حالة الوكالات: " + error.message; return; }
  const open = !!(data && data.agencies_open);
  st.textContent = open ? "الانضمام إلى الوكالات مفتوح الآن." : "الانضمام إلى الوكالات مغلق الآن.";
  tb.textContent = open ? "قفل الانضمام للوكالات" : "فتح الانضمام للوكالات";
  tb.setAttribute("aria-label", open ? "قفل الانضمام للوكالات" : "فتح الانضمام للوكالات");
  tb.dataset.open = open ? "1" : "0";
  const box = $("mod-agencies");
  box.innerHTML = "";
  const ags = (data && data.agencies) || [];
  if (!ags.length) {
    const p = document.createElement("p"); p.className = "sub";
    p.textContent = "لا توجد وكالات استضافة.";
    box.appendChild(p);
  }
  for (const a of ags) {
    const row = document.createElement("div");
    row.className = "person";
    row.style.display = "block";
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.style.cssText = "flex:1 1 100%;min-width:100%;white-space:normal;overflow:visible";
    nm.textContent = a.name + (a.code ? " — الكود: " + a.code : "") + " — المضيفات: " + (a.hosts || 0) +
      " — عمولة الوكالة: " + (a.commission ?? 0) + "%" +
      (a.suspended ? " — محظورة: لا انضمام جديد ولا أرباح للوكالة — السبب: " + (a.reason || "بدون سبب") + " — بتاريخ " + modDate(a.at) : "");
    row.appendChild(nm);
    const acts = document.createElement("div");
    acts.style.cssText = "display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.4rem";
    const bb = document.createElement("button");
    bb.className = "secondary";
    bb.textContent = a.suspended ? "فك حظر الوكالة" : "حظر الوكالة";
    bb.setAttribute("aria-label", (a.suspended ? "فك حظر " : "حظر ") + a.name);
    bb.addEventListener("click", () => modBanAgency(a));
    const bc = document.createElement("button");
    bc.className = "secondary";
    bc.textContent = "تعديل العمولة";
    bc.setAttribute("aria-label", "تعديل نسبة عمولة " + a.name + "، حالياً " + (a.commission ?? 0) + " في المية");
    bc.addEventListener("click", () => modSetCommission(a));
    acts.appendChild(bb); acts.appendChild(bc); row.appendChild(acts); box.appendChild(row);
  }
  await renderBans();
}

async function modBanUser(kind) {
  const code = parseInt((($("ban-user-code") || {}).value || "").trim(), 10);
  const reason = ((($("ban-reason") || {}).value) || "").trim();
  if (!code) { modMsg("اكتب رقم العضوية أولًا."); return; }
  if (!reason) { modMsg("اكتب سبب الحظر."); return; }
  const { data: u, error: e1 } = await sb.rpc("admin_find_user", { p_code: code });
  if (e1) { modMsg(e1.message); return; }
  if (!u) { modMsg("لا يوجد عضو بالرقم " + code + "."); return; }
  const { data, error } = await sb.rpc("admin_ban_user", { p_target: u.id, p_kind: kind, p_reason: reason, p_on: true });
  if (error) { modMsg(error.message); return; }
  modMsg((data || "تم") + " — السبب: " + reason);
  $("ban-user-code").value = "";
  $("ban-reason").value = "";
  await renderModeration();
}

$("ag-open-toggle").addEventListener("click", async () => {
  const cur = $("ag-open-toggle").dataset.open === "1";
  const { error } = await sb.rpc("admin_set_agencies_open", { p_open: !cur });
  if (error) { modMsg(error.message); return; }
  modMsg(!cur ? "تم فتح الانضمام للوكالات." : "تم قفل الانضمام للوكالات.");
  await renderModeration();
});
$("ban-member").addEventListener("click", () => modBanUser("member"));
$("ban-supporter").addEventListener("click", () => modBanUser("supporter"));

// يُحدَّث عند فتح لوحة الإدارة
if (typeof window.showView === "function") {
  const modShowView = window.showView;
  window.showView = function (v) {
    const res = modShowView.apply(this, arguments);
    if (v === "admin") setTimeout(() => { renderModeration(); renderWallet(); renderRevenue(); }, 350);
    return res;
  };
}

// ---------- المحفظة والكوينز ----------
function walMsg(text) {
  const el = $("wal-msg");
  if (el) el.textContent = text;
}

function walKindAr(kind) {
  const m = { credit: "شحن", debit: "خصم", withdraw_approved: "سحب تمت الموافقة عليه", withdraw_rejected: "طلب سحب مرفوض" };
  return m[kind] || kind;
}

function walLine(text) {
  const row = document.createElement("div");
  row.className = "person";
  row.style.display = "block";
  const nm = document.createElement("span");
  nm.className = "nm";
  nm.style.cssText = "flex:1 1 100%;min-width:100%;white-space:normal;overflow:visible";
  nm.textContent = text;
  row.appendChild(nm);
  return row;
}

async function walDecide(r, approve) {
  let reason = "";
  if (!approve) {
    reason = ((await uiAsk("سبب رفض طلب السحب؟", { title: "رفض سحب", ok: "رفض" })) || "").trim();
    if (!reason) { walMsg("لازم تكتب سبب الرفض."); return; }
  }
  const { data, error } = await sb.rpc("admin_withdraw_decide", { p_id: r.id, p_approve: approve, p_reason: reason });
  if (error) { walMsg(error.message); return; }
  walMsg(data || "تم");
  await renderWallet();
}

async function renderWallet() {
  if (typeof isPanelAdmin !== "function" || !isPanelAdmin()) return;
  const wl = $("withdraw-list");
  const lg = $("wallet-log");
  if (!wl || !lg) return;
  const { data: reqs, error: e1 } = await sb.rpc("admin_withdraw_list");
  wl.innerHTML = "";
  if (e1) {
    wl.appendChild(walLine("تعذر تحميل طلبات السحب: " + e1.message));
  } else if (!reqs || !reqs.length) {
    wl.appendChild(walLine("لا توجد طلبات سحب."));
  } else {
    for (const r of reqs) {
      const stAr = r.status === "pending" ? "منتظر قرارك" : r.status === "approved" ? "تمت الموافقة" : "مرفوض";
      const text = (r.name || "مستخدم") + " — رقم " + (r.user_code || "-") + " — " + r.amount + " كوين — " + stAr +
        " — بتاريخ " + modDate(r.at) + (r.decided_at ? " — القرار بتاريخ " + modDate(r.decided_at) : "") +
        (r.decision_reason ? " — ملاحظة: " + r.decision_reason : "") + " — رصيدها الحالي: " + (r.balance ?? 0) + " ماسة";
      if (r.status !== "pending") { wl.appendChild(walLine(text)); continue; }
      const row = document.createElement("div");
      row.className = "person";
      row.style.display = "block";
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.style.cssText = "flex:1 1 100%;min-width:100%;white-space:normal;overflow:visible";
      nm.textContent = text;
      row.appendChild(nm);
      const acts = document.createElement("div");
      acts.style.cssText = "display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.4rem";
      const ok = document.createElement("button");
      ok.className = "secondary"; ok.textContent = "موافقة";
      ok.setAttribute("aria-label", "موافقة على طلب سحب " + r.amount + " من " + (r.name || "المستخدم"));
      ok.addEventListener("click", () => walDecide(r, true));
      const no = document.createElement("button");
      no.className = "secondary"; no.textContent = "رفض";
      no.setAttribute("aria-label", "رفض طلب سحب " + r.amount + " من " + (r.name || "المستخدم"));
      no.addEventListener("click", () => walDecide(r, false));
      acts.appendChild(ok); acts.appendChild(no); row.appendChild(acts); wl.appendChild(row);
    }
  }
  const { data: logs, error: e2 } = await sb.rpc("admin_wallet_log", { p_limit: 50 });
  lg.innerHTML = "";
  if (e2) {
    lg.appendChild(walLine("تعذر تحميل السجل: " + e2.message));
  } else if (!logs || !logs.length) {
    lg.appendChild(walLine("لا توجد عمليات بعد."));
  } else {
    for (const l of logs) {
      const amt = l.delta === 0 ? "" : " " + (l.delta > 0 ? "+" : "") + l.delta;
      const rs = (l.reason || "بدون سبب").replace(/:\s*$/, "");
      lg.appendChild(walLine(
        (l.name || "مستخدم") + " — رقم " + (l.user_code || "-") + " — " + walKindAr(l.kind) + amt +
        " — السبب: " + rs + " — بتاريخ " + modDate(l.at) + " — الرصيد بعدها: " + (l.balance_after ?? "-")));
    }
  }
}

async function walAdjust(credit) {
  const code = parseInt((($("wal-code") || {}).value || "").trim(), 10);
  const amount = parseInt((($("wal-amount") || {}).value || "").trim(), 10);
  const reason = ((($("wal-reason") || {}).value) || "").trim();
  if (!code) { walMsg("اكتب رقم العضوية أولًا."); return; }
  if (!amount || amount <= 0) { walMsg("اكتب مبلغ أكبر من صفر."); return; }
  if (!reason) { walMsg("اكتب سبب العملية."); return; }
  const { data: u, error: e1 } = await sb.rpc("admin_find_user", { p_code: code });
  if (e1) { walMsg(e1.message); return; }
  if (!u) { walMsg("لا يوجد عضو بالرقم " + code + "."); return; }
  const unitSel = (($("wal-unit") || {}).value) || "coins";
  const un = unitSel === "diamonds" ? "ماسة" : "كوينز";
  const { data, error } = await sb.rpc("admin_wallet_adjust", { p_user: u.id, p_amount: amount, p_reason: reason, p_credit: credit, p_unit: unitSel });
  if (error) { walMsg(error.message); return; }
  walMsg((credit ? "تم شحن " : "تم خصم ") + amount + " " + un + " لـ " + (data.name || u.name) + " — الرصيد بقى " + data.balance + " — السبب: " + reason);
  $("wal-code").value = ""; $("wal-amount").value = ""; $("wal-reason").value = "";
  await renderWallet();
}

$("wal-credit").addEventListener("click", () => walAdjust(true));
$("wal-debit").addEventListener("click", () => walAdjust(false));

// ---------- نسب الأرباح ----------
const REV_SOURCES = [["gift", "الهدايا"], ["call", "المكالمات"], ["room", "الغرف"]];

async function saveRevenue(src, ar, p, a, h) {
  const el = $("rev-msg");
  const pi = parseInt(p, 10), ai = parseInt(a, 10), hi = parseInt(h, 10);
  if (isNaN(pi) || isNaN(ai) || isNaN(hi)) { el.textContent = "اكتب الثلاث نسب أرقام."; return; }
  if (pi < 0 || ai < 0 || hi < 0) { el.textContent = "النسب ما ينفعش تكون سالبة."; return; }
  if (pi + ai + hi !== 100) { el.textContent = "المجموع " + (pi + ai + hi) + "٪ ولازم يكون ١٠٠٪ بالظبط."; return; }
  const { data, error } = await sb.rpc("admin_save_revenue_split", { p_source: src, p_platform: pi, p_agency: ai, p_hostess: hi });
  if (error) { el.textContent = error.message; return; }
  el.textContent = data || "تم";
  await renderRevenue();
}

async function renderRevenueReport() {
  const box = $("rev-hostesses");
  const abox = $("rev-agencies");
  const tot = $("rev-total");
  if (!box || !abox || !tot) return;
  const { data, error } = await sb.rpc("admin_revenue_report", {});
  if (error) { tot.textContent = "تعذر تحميل التقرير: " + error.message; return; }
  const srcAr = { gift: "هدايا", call: "مكالمات", room: "غرف" };
  const parts = (data.by_source || []).map((x) => srcAr[x.source] + ": إجمالي " + x.gross + " (المنصة " + x.platform + "، الوكالات " + x.agency + "، المضيفات " + x.hostess + ")");
  tot.textContent = "من " + data.from + " إلى " + data.to + " — إجمالي " + (data.gross_total || 0) +
    " — نصيب المنصة " + (data.platform_total || 0) + (parts.length ? " — " + parts.join(" / ") : " — لا توجد أرباح مسجلة بعد");
  box.innerHTML = "";
  abox.innerHTML = "";
  if (!(data.hostesses || []).length) box.appendChild(walLine("لا توجد أرباح مضيفات هذا الشهر."));
  for (const h of (data.hostesses || [])) {
    box.appendChild(walLine((h.name || "مستخدمة") + " — رقم " + (h.user_code || "-") +
      (h.agency ? " — وكالة " + h.agency : " — بدون وكالة") +
      " — نصيبها " + h.share + " من إجمالي " + h.gross + " — عدد العمليات: " + h.count +
      " — هدايا " + h.gifts + "، مكالمات " + h.calls + "، غرف " + h.rooms));
  }
  if (!(data.agencies || []).length) abox.appendChild(walLine("لا توجد أرباح وكالات هذا الشهر."));
  for (const a of (data.agencies || [])) {
    abox.appendChild(walLine("الوكالة: " + a.name + " — نصيبها " + a.share + " من إجمالي " + a.gross + " — عدد العمليات: " + a.count));
  }
}

async function renderRevenue() {
  if (typeof isPanelAdmin !== "function" || !isPanelAdmin()) return;
  const box = $("rev-splits");
  if (!box) return;
  const { data, error } = await sb.rpc("admin_revenue_splits");
  box.innerHTML = "";
  if (error) { box.appendChild(walLine("تعذر تحميل النسب: " + error.message)); return; }
  const bySrc = {};
  for (const s of (data || [])) bySrc[s.source] = s;
  for (const pair of REV_SOURCES) {
    const src = pair[0], ar = pair[1];
    const s = bySrc[src] || { platform: 0, agency: 0, hostess: 0 };
    const row = document.createElement("div");
    row.className = "person";
    row.style.display = "block";
    const t = document.createElement("span");
    t.className = "nm";
    t.style.cssText = "flex:1 1 100%;min-width:100%;white-space:normal;overflow:visible";
    t.textContent = ar + " — المنصة " + s.platform + "٪، الوكالة " + s.agency + "٪، المضيفة " + s.hostess + "٪";
    row.appendChild(t);
    const form = document.createElement("div");
    form.style.cssText = "display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.4rem;align-items:center";
    const mk = (label, val, id) => {
      const i = document.createElement("input");
      i.type = "number"; i.min = "0"; i.max = "100"; i.value = val; i.id = id;
      i.style.maxWidth = "5.5rem";
      i.setAttribute("aria-label", label + " لنسب " + ar);
      return i;
    };
    const ip = mk("نسبة المنصة", s.platform, "rev-" + src + "-p");
    const ia = mk("نسبة الوكالة", s.agency, "rev-" + src + "-a");
    const ih = mk("نسبة المضيفة", s.hostess, "rev-" + src + "-h");
    const b = document.createElement("button");
    b.className = "secondary";
    b.textContent = "حفظ";
    b.setAttribute("aria-label", "حفظ نسب " + ar);
    b.addEventListener("click", () => saveRevenue(src, ar, ip.value, ia.value, ih.value));
    form.appendChild(ip); form.appendChild(ia); form.appendChild(ih); form.appendChild(b);
    row.appendChild(form);
    box.appendChild(row);
  }
  await renderRevenueReport();
}

// ---------- المشرفون والسوبر أدمن ----------
function supMsg(text, bad) {
  var e = document.getElementById("sup-msg");
  if (!e) return;
  e.textContent = text || "";
  e.classList.toggle("err", !!bad);
}

function supRoleAr(r) {
  if (r === "owner") return "مدير البرنامج";
  return r === "superadmin" ? "سوبر أدمن" : (r === "admin" ? "مشرف" : "عضو عادي");
}

async function renderSupervisors() {
  var box = document.getElementById("sup-list");
  if (!box || typeof sb === "undefined") return;
  var r = await sb.rpc("admin_list_supervisors");
  box.innerHTML = "";
  if (r.error) {
    var pe = document.createElement("p");
    pe.className = "sub";
    pe.textContent = "تعذر تحميل المشرفين: " + r.error.message;
    box.appendChild(pe);
    return;
  }
  var rows = r.data || [];
  if (!rows.length) {
    var p0 = document.createElement("p");
    p0.className = "sub";
    p0.textContent = "لا يوجد مشرفون حتى الآن.";
    box.appendChild(p0);
  }
  var iAmSuper = (typeof myRole !== "undefined" && myRole === "superadmin");
  rows.forEach(function (s) {
    var row = document.createElement("div");
    row.className = "wd-row";
    row.setAttribute("role", "listitem");
    var nm = document.createElement("span");
    nm.className = "wd-pill";
    nm.textContent = (s.name || "عضو") + " — " + supRoleAr(s.role);
    row.appendChild(nm);
    var meta = document.createElement("span");
    meta.className = "wd-egp";
    meta.textContent = (s.email || "بدون إيميل") + " — رقم " + (s.code || "-") +
      (s.appointed_at ? (" — اتعيّن " + modDate(s.appointed_at)) : "");
    row.appendChild(meta);
    if (s.is_me) {
      var tag = document.createElement("span");
      tag.className = "wd-first";
      tag.textContent = "حسابك";
      row.appendChild(tag);
    } else if (iAmSuper) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "secondary";
      b.textContent = "إلغاء الدور";
      b.setAttribute("aria-label", "إلغاء دور " + supRoleAr(s.role) + " عن " + (s.name || "عضو"));
      b.addEventListener("click", async function () {
        b.disabled = true;
        var rr = await sb.rpc("admin_set_role", { p_email: s.email, p_code: null, p_role: "user" });
        b.disabled = false;
        supMsg(rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) renderSupervisors();
      });
      row.appendChild(b);
    }
    box.appendChild(row);
  });
}

async function grantRole(role) {
  var inp = document.getElementById("sup-input");
  var v = ((inp && inp.value) || "").trim();
  if (!v) { supMsg("اكتب إيميل العضو أو رقم عضويته.", true); return; }
  var btn = document.getElementById(role === "superadmin" ? "sup-grant-super" : "sup-grant");
  if (btn) btn.disabled = true;
  var args = v.indexOf("@") >= 0
    ? { p_email: v, p_code: null, p_role: role }
    : { p_email: null, p_code: parseInt(v, 10), p_role: role };
  var r = await sb.rpc("admin_set_role", args);
  if (btn) btn.disabled = false;
  supMsg(r.error ? r.error.message : (r.data || "تم"), !!r.error);
  if (!r.error) { if (inp) inp.value = ""; renderSupervisors(); }
}

(function wireSupervisors() {
  var t = setInterval(function () {
    var g = document.getElementById("sup-grant");
    if (!g) return;
    clearInterval(t);
    g.addEventListener("click", function () { grantRole("admin"); });
    var gs = document.getElementById("sup-grant-super");
    if (gs) gs.addEventListener("click", function () { grantRole("superadmin"); });
    var prev = window.showView;
    window.showView = function (nm) {
      var out = prev.apply(this, arguments);
      try { if (nm === "admin") setTimeout(renderSupervisors, 300); } catch (e) {}
      return out;
    };
    try { if (typeof currentView !== "undefined" && currentView === "admin") renderSupervisors(); } catch (e) {}
  }, 700);
})();

// ---------- تحويل مدير البرنامج ----------
var ownerPending = null;

function ownerStart() {
  var inp = document.getElementById("owner-input");
  var v = ((inp && inp.value) || "").trim();
  var msg = document.getElementById("owner-msg");
  if (!v) {
    if (msg) { msg.textContent = "اكتب إيميل الحساب أو رقم عضويته."; msg.classList.add("err"); }
    return;
  }
  var prev = ((document.getElementById("owner-prev") || {}).value) || "admin";
  ownerPending = { v: v, prev: prev };
  var box = document.getElementById("owner-confirm");
  var txt = document.getElementById("owner-confirm-text");
  if (txt) txt.textContent = "هتحوّل دور مدير البرنامج للحساب: " + v +
    " — ودورك بعد التحويل: " + (prev === "admin" ? "مشرف" : "عضو عادي") +
    ". اكتب كلمة «تحويل» في الخانة اللي تحت، وبعدين اضغط تأكيد التحويل.";
  if (box) box.hidden = false;
  if (msg) { msg.textContent = ""; msg.classList.remove("err"); }
  var w = document.getElementById("owner-confirm-word");
  if (w) { w.value = ""; try { w.focus(); } catch (e) {} }
}

async function ownerConfirm() {
  var msg = document.getElementById("owner-msg");
  if (!ownerPending) {
    if (msg) { msg.textContent = "ابدأ من الأول: اكتب الحساب واضغط «تحويل مدير البرنامج»."; msg.classList.add("err"); }
    return;
  }
  var w = ((document.getElementById("owner-confirm-word") || {}).value || "").trim();
  if (w !== "تحويل") {
    if (msg) { msg.textContent = "لازم تكتب كلمة تحويل بالظبط عشان التأكيد."; msg.classList.add("err"); }
    return;
  }
  var b = document.getElementById("owner-confirm-go");
  if (b) b.disabled = true;
  var args = ownerPending.v.indexOf("@") >= 0
    ? { p_email: ownerPending.v, p_code: null, p_prev_role: ownerPending.prev }
    : { p_email: null, p_code: parseInt(ownerPending.v, 10), p_prev_role: ownerPending.prev };
  var r = await sb.rpc("admin_transfer_owner", args);
  if (b) b.disabled = false;
  if (msg) {
    msg.textContent = r.error ? r.error.message : (r.data || "تم");
    msg.classList.toggle("err", !!r.error);
  }
  if (!r.error) {
    ownerPending = null;
    var box = document.getElementById("owner-confirm");
    if (box) box.hidden = true;
    var inp = document.getElementById("owner-input");
    if (inp) inp.value = "";
    renderSupervisors();
    renderOwnerLog();
  }
}

async function renderOwnerLog() {
  var box = document.getElementById("owner-log");
  if (!box || typeof sb === "undefined") return;
  var r = await sb.rpc("admin_role_transfers", { p_limit: 10 });
  box.innerHTML = "";
  if (r.error) return;
  var rows = r.data || [];
  if (!rows.length) {
    var p = document.createElement("p");
    p.className = "sub";
    p.textContent = "لا توجد تحويلات حتى الآن.";
    box.appendChild(p);
    return;
  }
  rows.forEach(function (t) {
    var row = document.createElement("div");
    row.className = "wd-row";
    row.setAttribute("role", "listitem");
    var a = document.createElement("span");
    a.className = "wd-pill";
    a.textContent = "من " + (t.from_name || "—") + " إلى " + (t.to_name || "—");
    row.appendChild(a);
    var m = document.createElement("span");
    m.className = "wd-egp";
    m.textContent = "بتاريخ " + modDate(t.at) + " — دور السابق: " + supRoleAr(t.prev_role);
    row.appendChild(m);
    box.appendChild(row);
  });
}

(function wireOwnerTransfer() {
  var t = setInterval(function () {
    var btn = document.getElementById("owner-transfer");
    if (!btn) return;
    clearInterval(t);
    btn.addEventListener("click", ownerStart);
    var go = document.getElementById("owner-confirm-go");
    if (go) go.addEventListener("click", ownerConfirm);
    try {
      if (typeof myRole !== "undefined" && myRole !== "owner") {
        var wrapEl = btn.parentNode;
        if (wrapEl) wrapEl.style.display = "none";
        var h = document.getElementById("owner-confirm");
        if (h) h.hidden = true;
      }
    } catch (e) {}
    var prevSV = window.showView;
    window.showView = function (nm) {
      var out = prevSV.apply(this, arguments);
      try { if (nm === "admin") setTimeout(renderOwnerLog, 400); } catch (e) {}
      return out;
    };
    try { if (typeof currentView !== "undefined" && currentView === "admin") renderOwnerLog(); } catch (e) {}
  }, 800);
})();
