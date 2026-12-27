/* ============================================================
   admin/js/07-rooms-agency-panels.js — الغرف + لوحة وكيل الوكالة وتعديلها
   منقول من js/07-permissions-agencies-admin.js (الجزء الإداري فقط).
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function isPanelAdmin() { return window.myRole === "admin" || window.myRole === "owner"; }
  function uiConfirm(q) { return Promise.resolve(window.confirm(q)); }
  function hostNotice(t) { alert(t); }
  function seatWord(n) { return n === 2 ? "مقعدين" : (n >= 3 && n <= 10 ? "مقاعد" : "مقعد"); }
  var agencyAgentTarget = null, agencyEditTarget = null;
  function ready(fn) { document.addEventListener("admin:ready", fn); if (window.myRole && isPanelAdmin()) fn(); }

function openAgencyAgentPanel(a) {
  agencyAgentTarget = a;
  $("agency-agent-title").textContent = "تعيين وكيل: " + a.name;
  $("agency-agent-current").textContent = a.agent_name ? "الوكيل الحالي: " + a.agent_name : "لا يوجد وكيل معيّن.";
  $("agency-agent-remove").hidden = !a.agent_id;
  $("agency-agent-results").innerHTML = ""; $("agency-agent-q").value = "";
  $("agency-agent-panel").hidden = false;
  $("agency-agent-q").focus();
}
$("agency-agent-close").addEventListener("click", () => { $("agency-agent-panel").hidden = true; agencyAgentTarget = null; });
$("agency-agent-go").addEventListener("click", async () => {
  const q = $("agency-agent-q").value.trim(); const box = $("agency-agent-results"); box.innerHTML = "";
  if (!q || !agencyAgentTarget) return;
  const { data } = await sb.rpc("search_users", { p_q: q });
  if (!data || !data.length) { box.innerHTML = '<p class="sub">لا يوجد أحد بهذا الاسم.</p>'; return; }
  for (const p of data) {
    const b = document.createElement("button"); b.className = "secondary full";
    b.textContent = (p.display_name || "مستخدم") + (p.region ? " - " + p.region : "");
    b.setAttribute("aria-label", "عيّن " + (p.display_name || "المستخدم") + " وكيل لوكالة " + agencyAgentTarget.name);
    b.addEventListener("click", async () => {
      const { error } = await sb.rpc("admin_set_agency_agent", { p_agency: agencyAgentTarget.id, p_user: p.id });
      if (error) { alert(error.message); return; }
      $("agency-agent-panel").hidden = true; agencyAgentTarget = null;
      renderAgencies();
    });
    box.appendChild(b);
  }
});
$("agency-agent-remove").addEventListener("click", async () => {
  if (!agencyAgentTarget) return;
  const { error } = await sb.rpc("admin_set_agency_agent", { p_agency: agencyAgentTarget.id, p_user: null });
  if (error) { alert(error.message); return; }
  $("agency-agent-panel").hidden = true; agencyAgentTarget = null;
  renderAgencies();
});
/* agencyEditTarget معرّف في الترويسة */
function openAgencyEditPanel(a) {
  agencyEditTarget = a;
  $("agency-edit-title").textContent = "تعديل: " + a.name;
  $("agency-edit-name").value = a.name || "";
  $("agency-edit-details").value = a.details || "";
  $("agency-edit-panel").hidden = false;
  $("agency-edit-name").focus();
}
$("agency-edit-close").addEventListener("click", () => { $("agency-edit-panel").hidden = true; agencyEditTarget = null; });
$("agency-edit-save").addEventListener("click", async () => {
  if (!agencyEditTarget) return;
  const nm = $("agency-edit-name").value.trim();
  if (nm.length < 2) { alert("يلزم إدخال اسم الوكالة"); return; }
  const { error } = await sb.rpc("admin_update_agency", { p_agency: agencyEditTarget.id, p_name: nm, p_details: $("agency-edit-details").value.trim() });
  if (error) { alert(error.message); return; }
  $("agency-edit-panel").hidden = true; agencyEditTarget = null;
  renderAgencies();
});

// ---------- admin rooms ----------
async function renderAdminRooms() {
  if (!isPanelAdmin()) return;
  const box = $("admin-rooms-list");
  const { data: rooms } = await sb.from("rooms").select("id, name, seats, info, entry_price, enabled, has_password").order("created_at");
  if (!rooms || !rooms.length) { box.innerHTML = '<p class="sub">لا توجد غرف بعد.</p>'; return; }
  box.innerHTML = "";
  for (const r of rooms) {
    const row = document.createElement("div"); row.className = "person";
    const nm = document.createElement("span"); nm.className = "nm"; nm.style.flex = "1";
    nm.textContent = r.name + (r.has_password ? " (بكلمة سر)" : "") + (r.entry_price > 0 ? " (" + r.entry_price + ")" : "") + " — " + r.seats + " " + seatWord(r.seats) + (r.enabled ? "" : " — متوقفة");
    row.appendChild(nm);
    const bt = document.createElement("button"); bt.className = "secondary";
    bt.textContent = r.enabled ? "إيقاف" : "تفعيل";
    bt.setAttribute("aria-label", (r.enabled ? "إيقاف " : "تفعيل ") + r.name);
    bt.addEventListener("click", async () => { await sb.rpc("admin_toggle_room", { p_id: r.id, p_enabled: !r.enabled }); renderAdminRooms(); });
    row.appendChild(bt);
    const bd = document.createElement("button"); bd.innerHTML = '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg></span> حذف'; bd.className = "secondary"; bd.setAttribute("aria-label", "حذف");
    bd.setAttribute("aria-label", "حذف غرفة " + r.name);
    bd.addEventListener("click", async () => {
      if (!(await uiConfirm("تمسح غرفة " + r.name + "؟", { ok: "حذف", danger: true }))) return;
      await sb.rpc("admin_delete_room", { p_id: r.id });
      renderAdminRooms();
    });
    row.appendChild(bd);
    box.appendChild(row);
  }
}
$("room-create").addEventListener("click", async () => {
  const nm = ($("room-name").value || "").trim();
  if (nm.length < 2) { alert("يلزم إدخال اسم الغرفة"); return; }
  const seats = parseInt($("room-seats").value, 10) || 8;
  const price = parseInt($("room-price").value, 10) || 0;
  const { error } = await sb.rpc("admin_create_room", { p_name: nm, p_seats: seats, p_info: ($("room-info-input").value || "").trim(), p_password: $("room-password").value || "", p_price: price });
  if (error) { hostNotice("تعذر التنفيذ: " + error.message); return; }
  $("room-name").value = ""; $("room-seats").value = ""; $("room-info-input").value = ""; $("room-password").value = ""; $("room-price").value = "";
  renderAdminRooms();
});

  ready(function () {
    if (!isPanelAdmin()) return;
    try { renderAdminRooms(); } catch (e) {}
  });
  window.renderAdminRooms = renderAdminRooms;
  window.openAgencyAgentPanel = openAgencyAgentPanel;
  window.openAgencyEditPanel = openAgencyEditPanel;
})();
