/* ============================================================
   admin/js/06-levels.js — المستويات: إضافة/تعديل/حذف + تعيين مستوى لمستخدم
   منقول من js/06-profile-levels.js (الجزء الإداري فقط) مع بدائل للدوال المشتركة.
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function isPanelAdmin() { return window.myRole === "admin" || window.myRole === "owner"; }
  function uiConfirm(q) { return Promise.resolve(window.confirm(q)); }
  var levelCache = new Map();           // بديل: التخزين المؤقت في التطبيق
  var LVL_METRIC_AR = {
    call_minutes: "دقائق المكالمات", room_minutes: "دقائق الغرف", followers: "المتابعون",
    support_given: "قيمة الهدايا المُهداة", support_received: "الدعم المستلم",
    activity: "نشاط الغرف والمتابعون", host_score: "نقاط الهدايا والنشاط"
  };
  function ready(fn) { document.addEventListener("admin:ready", fn); if (window.myRole && isPanelAdmin()) fn(); }


function syncPerkStates() {
  var f = $("lvl-frame"), h = $("lvl-hl"), fs = $("lvl-frame-state"), hs = $("lvl-hl-state");
  if (fs && f) fs.textContent = f.checked ? "مفعّل" : "غير مفعّل";
  if (hs && h) hs.textContent = h.checked ? "مفعّل" : "غير مفعّل";
}
let adminLevels = [], editingLevel = null, assignUser = null;
function resetLevelForm() {
  editingLevel = null;
  $("lvl-form-title").textContent = "مستوى جديد";
  $("lvl-name").value = ""; $("lvl-badge").value = ""; $("lvl-color").value = ""; $("lvl-rank").value = ""; $("lvl-threshold").value = "";
  $("lvl-metric").value = ""; $("lvl-kind").value = "supporter"; $("lvl-frame").checked = false; $("lvl-hl").checked = false;
  syncPerkStates();
  $("lvl-cancel").hidden = true;
}
async function renderAdminLevels() {
  if (!isPanelAdmin()) return;
  const { data } = await sb.from("levels").select("*").order("kind").order("rank");
  adminLevels = data || [];
  const box = $("levels-list"); box.innerHTML = "";
  const mname = LVL_METRIC_AR; let lastKind = null;
  for (const l of adminLevels) {
    if (l.kind !== lastKind) { lastKind = l.kind; const hh = document.createElement("h4"); hh.className = "set-h"; hh.textContent = l.kind === "host" ? "مستويات المضيفين (حسب نقاط الهدايا والنشاط)" : "مستويات الداعمين (حسب قيمة الهدايا المُهداة)"; box.appendChild(hh); }
    const row = document.createElement("div"); row.className = "person";
    const nm = document.createElement("span"); nm.className = "nm"; nm.style.flex = "1";
    nm.style.display = "flex"; nm.style.alignItems = "center"; nm.style.gap = ".4rem";
    const rk = document.createElement("span"); rk.className = "sub"; rk.style.cssText = "min-width:1.7rem;text-align:center;font-weight:700;opacity:.8";
    rk.textContent = String(l.rank); nm.appendChild(rk);
    const nmt = document.createElement("span"); nmt.textContent = l.badge + " " + l.name + (l.metric ? " — من " + l.threshold + " نقطة" : " — بالإدارة"); nm.appendChild(nmt);
    nm.setAttribute("aria-label", l.badge + " " + l.name + " — مستوى " + l.rank + (l.metric ? " — " + mname[l.metric] + " — من " + l.threshold : ""));
    const be = document.createElement("button"); be.className = "secondary"; be.textContent = "تعديل";
    be.setAttribute("aria-label", "تعديل مستوى " + l.name);
    be.addEventListener("click", () => {
      editingLevel = l.id; $("lvl-form-title").textContent = "تعديل: " + l.name;
      $("lvl-kind").value = l.kind; $("lvl-name").value = l.name; $("lvl-badge").value = l.badge; $("lvl-color").value = l.color;
      $("lvl-rank").value = l.rank; $("lvl-metric").value = l.metric || ""; $("lvl-threshold").value = l.threshold;
      $("lvl-frame").checked = l.perk_frame; $("lvl-hl").checked = l.perk_highlight; $("lvl-cancel").hidden = false;
      syncPerkStates();
      $("lvl-name").focus();
    });
    const bd = document.createElement("button"); bd.className = "secondary"; bd.innerHTML = '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg></span> حذف'; bd.setAttribute("aria-label", "حذف");
    bd.setAttribute("aria-label", "حذف مستوى " + l.name);
    bd.addEventListener("click", async () => {
      if (!(await uiConfirm("تمسح مستوى " + l.name + "؟", { ok: "حذف", danger: true }))) return;
      const { error } = await sb.rpc("admin_delete_level", { p_id: l.id });
      if (error) alert(error.message);
      levelCache.clear(); renderAdminLevels();
    });
    row.append(nm, be, bd); box.appendChild(row);
  }
  if (!adminLevels.length) box.innerHTML = '<p class="sub">لا توجد مستويات حتى الآن.</p>';
}
$("lvl-cancel").addEventListener("click", resetLevelForm);
$("lvl-frame").addEventListener("change", syncPerkStates);
$("lvl-hl").addEventListener("change", syncPerkStates);
$("lvl-save").addEventListener("click", async () => {
  const { error } = await sb.rpc("admin_upsert_level", {
    p_id: editingLevel, p_kind: $("lvl-kind").value, p_name: $("lvl-name").value, p_badge: $("lvl-badge").value.trim(),
    p_color: $("lvl-color").value.trim(), p_rank: parseInt($("lvl-rank").value, 10) || 1,
    p_metric: $("lvl-metric").value || null, p_threshold: parseInt($("lvl-threshold").value, 10) || 0,
    p_frame: $("lvl-frame").checked, p_highlight: $("lvl-hl").checked,
  });
  if (error) { alert(error.message); return; }
  levelCache.clear(); resetLevelForm(); renderAdminLevels();
});
function fillLevelSelect(sel, kind, current, blocked) {
  sel.innerHTML = "";
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = "تلقائي (حسب النشاط)"; sel.appendChild(o0);
  const o1 = document.createElement("option"); o1.value = "none"; o1.textContent = "بدون مستوى (إلغاء)"; sel.appendChild(o1);
  for (const l of adminLevels.filter((x) => x.kind === kind)) {
    const o = document.createElement("option"); o.value = l.id; o.textContent = l.badge + " " + l.name; sel.appendChild(o);
  }
  sel.value = blocked ? "none" : (current || "");
}
$("lvl-user-go").addEventListener("click", async () => {
  const q = $("lvl-user-q").value.trim(); const box = $("lvl-user-results"); box.innerHTML = "";
  if (!q) return;
  const { data } = await sb.rpc("search_users", { p_q: q });
  if (!data || !data.length) { box.innerHTML = '<p class="sub">لا يوجد أحد بهذا الاسم.</p>'; return; }
  for (const p of data) {
    const b = document.createElement("button"); b.className = "secondary full"; b.textContent = (p.display_name || "مستخدم") + (p.region ? " - " + p.region : "");
    b.addEventListener("click", async () => {
      assignUser = p;
      const { data: info } = await sb.rpc("admin_user_level_info", { p_user: p.id });
      const i = (info && info[0]) || {};
      $("lvl-assign-info").textContent = (p.display_name || "مستخدم") + " — دقائق المكالمات: " + (i.call_minutes ?? 0) + " — دقائق الغرف: " + (i.room_minutes ?? 0) + " — متابعين: " + (i.followers ?? 0);
      fillLevelSelect($("lvl-sup-sel"), "supporter", i.sup_level, i.sup_blocked);
      fillLevelSelect($("lvl-host-sel"), "host", i.host_level, i.host_blocked);
      $("lvl-assign").hidden = false; box.innerHTML = "";
    });
    box.appendChild(b);
  }
});
$("lvl-assign-save").addEventListener("click", async () => {
  if (!assignUser) return;
  for (const [kind, sel] of [["supporter", $("lvl-sup-sel")], ["host", $("lvl-host-sel")]]) {
    const v = sel.value;
    const { error } = await sb.rpc("admin_set_user_level", { p_user: assignUser.id, p_kind: kind, p_level: (v && v !== "none") ? v : null, p_blocked: v === "none" });
    if (error) { alert(error.message); return; }
  }
  levelCache.delete(assignUser.id);
  alert("اتحفظ التعيين");
});

  ready(function () {
    if (!isPanelAdmin()) return;
    try { resetLevelForm(); } catch (e) {}
    renderAdminLevels();
  });
  window.renderAdminLevels = renderAdminLevels;
})();
