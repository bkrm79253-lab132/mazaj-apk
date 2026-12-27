/* ============================================================
   admin/js/10-gifts.js — الهدايا (إضافة/تعديل) + التحيات الجاهزة + أقفال الميزات
   منقول من js/10-gifts-media-chat.js (الجزء الإداري فقط).
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function say(id, text, bad) { var e = $(id); if (!e) return; e.textContent = text || ""; e.classList.toggle("err", !!bad); }
  var giftCat = [], greetCache = null;   // بدائل لمتغيرات التطبيق

const GIFT_ICONS = {
  heart:'<path d="M12 21s-8-5-8-11a4.500 4.500 0 0 1 8-2.600A4.500 4.500 0 0 1 20 10c0 6-8 11-8 11z"/>',
  kiss:'<path d="M3 12c3-4 6-4 9-2 3-2 6-2 9 2-3 5-6 6-9 6s-6-1-9-6z"/><path d="M3 12h18"/>',
  rose:'<circle cx="12" cy="8" r="4"/><path d="M12 12v9"/><path d="M12 17c2-3 4-3 5-3"/>',
  coffee:'<path d="M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z"/><path d="M16 11h2a2 2 0 0 1 0 4h-2"/><path d="M8 4v2M12 4v2"/>',
  cake:'<path d="M4 20h16v-6H4z"/><path d="M6 14v-3h12v3"/><path d="M12 11V7"/><path d="M12 5v.5"/>',
  teddy:'<circle cx="12" cy="13" r="6"/><circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="7" r="2.500"/><path d="M10 12v.5M14 12v.5"/>',
  ring:'<circle cx="12" cy="15" r="5"/><path d="M9 6l3-3 3 3-3 3z"/>',
  crown:'<path d="M3 18l2-10 5 5 2-7 2 7 5-5 2 10z"/>',
  car:'<path d="M3 15l2-5h14l2 5v3H3z"/><path d="M7 18v2M17 18v2"/>',
  diamond:'<path d="M6 4h12l4 6-10 11L2 10z"/><path d="M2 10h20"/>',
  rocket:'<path d="M12 2c4 3 5 8 3 14H9C7 10 8 5 12 2z"/><path d="M9 16l-3 4M15 16l3 4"/><path d="M12 8v.5"/>',
  castle:'<path d="M3 21V9h3V6h3v3h6V6h3v3h3v12z"/><path d="M10 21v-5h4v5"/>',
  star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  giftbox:'<path d="M4 10h16v10H4z"/><path d="M3 7h18v3H3z"/><path d="M12 7v13"/><path d="M12 7c-2 0-3.5-.8-3.5-2S10 2 12 7c2-5 3.5-4 3.5-2S14 7 12 7z"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5v2a3 3 0 0 0 3 3"/><path d="M16 6h3v2a3 3 0 0 1-3 3"/><path d="M12 13v4"/><path d="M8 21h8"/>',
  medal:'<circle cx="12" cy="15" r="4"/><path d="M9 11L7 3h10l-2 8"/>',
  balloon:'<path d="M12 3a5 5 0 0 1 5 5c0 3-2 5-5 8-3-3-5-5-5-8a5 5 0 0 1 5-5z"/><path d="M12 16v5"/>',
  moon:'<path d="M15 3a9 9 0 1 0 6 14A7 7 0 0 1 15 3z"/>',
  fireworks:'<circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><path d="M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
  plane:'<path d="M2 13l20-9-9 20-2-8z"/>',
  perfume:'<rect x="8" y="9" width="8" height="11" rx="2"/><path d="M10 9V6h4v3"/><path d="M12 3v3"/>',
  chocolate:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 12a7 7 0 0 0 14 0"/><path d="M12 19v3"/>',
  guitar:'<circle cx="8" cy="16" r="4"/><path d="M11 13l9-9"/><path d="M17 4l3 3"/>'
};
function giftSvg(icon) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (GIFT_ICONS[icon] || GIFT_ICONS.heart) + '</svg>'; }
const GIFT_ICON_NAMES = { heart:'قلب', kiss:'قبلة', rose:'وردة', coffee:'قهوة', cake:'كعكة', teddy:'دب', ring:'خاتم', crown:'تاج', car:'سيارة', diamond:'ألماسة', rocket:'صاروخ', castle:'قصر', star:'نجمة', giftbox:'صندوق هدايا', trophy:'كأس', medal:'ميدالية', balloon:'بالون', moon:'هلال', fireworks:'ألعاب نارية', plane:'طائرة', perfume:'عطر', chocolate:'شوكولاتة', mic:'ميكروفون', guitar:'جيتار' };

function giftAdminForm(g, isNew) {
  const card = document.createElement("div");
  card.className = "gift-adm";
  card.style.cssText = "display:block; margin:.5rem 0; padding:.55rem; border:1px solid var(--card-border); border-radius:12px";
  const head = document.createElement("b"); head.textContent = isNew ? "هدية جديدة" : "الهدية: " + g.name_ar; card.appendChild(head);
  const prev = document.createElement("span"); prev.className = "ic"; prev.setAttribute("aria-hidden", "true"); prev.innerHTML = giftSvg(g.icon); card.appendChild(prev);
  const mk = (label, input) => { const w = document.createElement("label"); w.style.display = "block"; w.style.margin = ".3rem 0"; const s = document.createElement("span"); s.className = "sub"; s.textContent = label; w.appendChild(s); w.appendChild(input); return w; };
  const nm = document.createElement("input"); nm.type = "text"; nm.maxLength = 30; nm.value = g.name_ar || ""; nm.setAttribute("aria-label", "اسم الهدية");
  const pr = document.createElement("input"); pr.type = "number"; pr.min = "1"; pr.max = "10000"; pr.inputMode = "numeric"; pr.value = g.price || 10; pr.setAttribute("aria-label", "سعر الهدية بالكوينز");
  const pt = document.createElement("input"); pt.type = "number"; pt.min = "0"; pt.max = "10000"; pt.inputMode = "numeric"; pt.value = (g.points === 0 || g.points) ? g.points : (g.price || 10); pt.setAttribute("aria-label", "نقاط المضيف عند استلام الهدية");
  const ic = document.createElement("select"); ic.setAttribute("aria-label", "أيقونة الهدية");
  Object.keys(GIFT_ICONS).forEach((k) => { const o = document.createElement("option"); o.value = k; o.textContent = GIFT_ICON_NAMES[k] || k; ic.appendChild(o); });
  ic.value = GIFT_ICONS[g.icon] ? g.icon : "heart";
  ic.addEventListener("change", () => { prev.innerHTML = giftSvg(ic.value); });
  const so = document.createElement("input"); so.type = "number"; so.min = "0"; so.max = "9999"; so.inputMode = "numeric"; so.value = g.sort || 100; so.setAttribute("aria-label", "ترتيب ظهور الهدية في القائمة");
  const ck = document.createElement("input"); ck.type = "checkbox"; ck.checked = g.active !== false; ck.setAttribute("aria-label", "الهدية مفعّلة");
  const ckl = document.createElement("label"); ckl.className = "check-row"; ckl.appendChild(ck); const cks = document.createElement("span"); cks.textContent = "مفعّلة وتظهر في قائمة الهدايا"; ckl.appendChild(cks);
  const save = document.createElement("button"); save.className = "secondary full"; save.textContent = isNew ? "إضافة الهدية" : "حفظ التعديل"; save.setAttribute("aria-label", isNew ? "إضافة الهدية إلى القائمة" : "حفظ تعديل الهدية");
  const msg = document.createElement("div"); msg.className = "status"; msg.setAttribute("role", "status");
  card.appendChild(mk("الاسم", nm)); card.appendChild(mk("السعر بالكوينز", pr)); card.appendChild(mk("نقاط المضيف عند الاستلام", pt));
  card.appendChild(mk("الأيقونة", ic)); card.appendChild(mk("الترتيب في القائمة", so)); card.appendChild(ckl); card.appendChild(save); card.appendChild(msg);
  save.addEventListener("click", async () => {
    const id = isNew ? (g.id || ("g" + Date.now().toString(36))) : g.id;
    const { error } = await sb.rpc("admin_upsert_gift", { p_id: id, p_name: nm.value.trim(), p_icon: ic.value, p_price: parseInt(pr.value, 10), p_points: parseInt(pt.value, 10) || 0, p_sort: parseInt(so.value, 10) || 100, p_active: ck.checked });
    if (error) { msg.textContent = "لم يتم الحفظ: " + error.message; return; }
    giftCat = []; g.id = id; g.name_ar = nm.value.trim();
    head.textContent = "الهدية: " + g.name_ar;
    msg.textContent = "تم الحفظ";
  });
  return card;
}
async function renderAdminExtras() {
  const box = $("admin-gifts-list"); box.innerHTML = "";
  const { data } = await sb.from("gift_catalog").select("*").order("sort");
  (data || []).forEach((g) => { box.appendChild(giftAdminForm(g, false)); });
  const addGift = document.createElement("button");
  addGift.className = "full secondary"; addGift.textContent = "إضافة هدية جديدة";
  addGift.setAttribute("aria-label", "إضافة هدية جديدة إلى القائمة");
  addGift.addEventListener("click", () => {
    const f = giftAdminForm({ id: "", name_ar: "", price: 10, points: 10, icon: "heart", sort: 100, active: true }, true);
    box.insertBefore(f, addGift);
    const i = f.querySelector("input"); if (i) i.focus();
  });
  box.appendChild(addGift);
  const { data: gr } = await sb.from("greetings").select("text_ar,gender").order("sort");
  $("admin-greetings-m").value = (gr || []).filter((x) => (x.gender || "m") === "m").map((x) => x.text_ar).join("\n"); $("admin-greetings-f").value = (gr || []).filter((x) => x.gender === "f").map((x) => x.text_ar).join("\n");
  const { data: st } = await sb.from("app_settings").select("key,value").like("key", "gate_%");
  const gv = {}; (st || []).forEach((r) => { gv[r.key] = r.value; });
  const names = { gate_voice_call: "مكالمة صوت", gate_video_call: "مكالمة فيديو", gate_voice_msg: "رسالة صوتية", gate_photo: "إرسال صور" };
  const gb = $("admin-gates"); gb.innerHTML = "";
  Object.keys(names).forEach((k) => {
    const d = document.createElement("div"); d.className = "gift-adm";
    d.innerHTML = '<label style="flex:1"></label><input type="number" min="0" max="50" style="max-width:6rem" />';
    d.querySelector("label").textContent = names[k]; const inp = d.querySelector("input"); inp.id = "gate-" + k; inp.value = gv[k] || "0"; inp.setAttribute("aria-label", "أقل مستوى مطلوب لـ " + names[k]);
    gb.appendChild(d);
  });
}
$("admin-greetings-save").addEventListener("click", async () => {
  const linesM = $("admin-greetings-m").value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 30); const linesF = $("admin-greetings-f").value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 30);
  const r1 = await sb.rpc("admin_set_greetings", { p_lines: linesM, p_gender: "m" }); const r2 = await sb.rpc("admin_set_greetings", { p_lines: linesF, p_gender: "f" }); const error = r1.error || r2.error;
  say("admin-greetings-msg", error ? "ماتحفظش: " + error.message : "اتحفظت"); greetCache = null;
});
$("admin-gates-save").addEventListener("click", async () => {
  for (const k of ["gate_voice_call", "gate_video_call", "gate_voice_msg", "gate_photo"]) {
    const v = Math.max(0, Math.min(50, parseInt($("gate-" + k).value, 10) || 0));
    const { error } = await sb.rpc("admin_set_setting", { p_key: k, p_value: String(v) });
    if (error) { say("admin-gates-msg", "ماتحفظش: " + error.message); return; }
  }
  say("admin-gates-msg", "اتحفظت");
});

  document.addEventListener("admin:ready", function () {
    try { renderAdminExtras(); } catch (e) { console.warn(e); }
  });
  window.renderAdminExtras = renderAdminExtras;
})();
