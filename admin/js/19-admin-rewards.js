/* admin/js/19-admin-rewards.js — منقول من النسخة القديمة (js/19-admin-rewards.js) كما هو، بلا اعتماد على كود التطبيق */
/* ============================================================
   js/19-admin-rewards.js - تعديل المكافآت والمهام اليومية من لوحة الإدارة (موديول مستقل، للأدمن بس)
   يقرأ ويكتب في: reward_settings (admin_set_reward_setting) و task_defs (admin_task_save / admin_task_delete).
   الصلاحية والحدود بتتأكد في قاعدة البيانات، مش في الواجهة بس.
   ============================================================ */
(function () {
  var KINDS = [["room_minutes", "دقائق في الغرف"], ["follow_girls", "متابعة فتيات"], ["message_girls", "رسائل لفتيات"], ["call_girls", "مكالمات مع فتيات"], ["gift_girls", "هدايا لفتيات"], ["recv_gift_value", "هدايا مستلمة بقيمة"]];
  var AUD = [["all", "الكل"], ["male", "للأولاد"], ["female", "للفتيات"]];
  var SET = [["cards_daily_cap", "أقصى بطاقات دردشة في اليوم من كل المصادر"], ["cards_max_balance", "أقصى رصيد بطاقات دردشة للشخص"], ["invite_reward", "مكافأة الدعوة بالكوينز لكل طرف"], ["invite_max", "أقصى عدد دعوات للرمز"], ["call_rate_voice", "سعر الدقيقة في المكالمة الصوتية (كوينز)"], ["call_rate_video", "سعر الدقيقة في مكالمة الفيديو (كوينز)"], ["starting_balance", "الرصيد الابتدائي للحسابات الجديدة (كوينز)"], ["dm_cost", "تكلفة الرسالة الخاصة المدفوعة بين غير المتابِعين (كوينز)"], ["support_max", "الحد الأقصى للدعم في المرة الواحدة (كوينز)"]];
  var built = false, body = null;
  function el(tag, attrs, text) { var e = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text) e.textContent = text; return e; }
  function field(label, input) { var w = el("label", { style: "display:block;margin:.3rem 0" }); w.appendChild(el("span", { class: "sub" }, label)); w.appendChild(input); return w; }
  function num(v, min, max) { var i = el("input", { type: "number", inputmode: "numeric", min: min, max: max }); i.value = v; return i; }
  function build() {
    if (built) return; var card = document.querySelector("#view-admin .card"); if (!card) return; built = true;
    card.appendChild(el("h3", { class: "set-h" }, "المكافآت والمهام اليومية"));
    body = el("div", { id: "ar-body" }); card.appendChild(body); load();
  }
  function seqEditor(key, label, raw) {
    var wrap = el("div", { style: "margin:.6rem 0" });
    wrap.appendChild(el("div", { class: "sub" }, label));
    var list = el("div");
    var days = String(raw || "").split(",").map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
    if (!days.length) days = ["0"];
    function renumber() { Array.prototype.forEach.call(list.children, function (r, idx2) { var sp = r.querySelector("span"); if (sp) sp.textContent = "اليوم " + (idx2 + 1); }); }
    function addRow(v) {
      var row = el("div", { style: "display:flex;gap:.4rem;align-items:center;margin:.25rem 0" });
      row.appendChild(el("span", { class: "sub", style: "white-space:nowrap" }, "اليوم " + (list.children.length + 1)));
      row.appendChild(num(v, 0, 100000));
      var rm = el("button", { type: "button", class: "secondary", style: "white-space:nowrap" }, "حذف");
      rm.setAttribute("aria-label", "حذف اليوم " + (list.children.length + 1));
      rm.addEventListener("click", function () { if (list.children.length > 1) { row.remove(); renumber(); } });
      row.appendChild(rm); list.appendChild(row);
    }
    days.forEach(addRow);
    wrap.appendChild(list);
    var add = el("button", { type: "button", class: "secondary" }, "أضف يوم");
    add.addEventListener("click", function () { addRow(0); });
    var save = el("button", { type: "button" }, "حفظ السلسلة"), m = el("div", { class: "status", role: "status" });
    save.addEventListener("click", async function () {
      var parts = Array.prototype.map.call(list.children, function (r) { var i2 = r.querySelector("input"); var n = parseInt(i2.value, 10); return isNaN(n) || n < 0 ? 0 : n; });
      var r2 = await sb.rpc("admin_set_reward_setting", { p_key: key, p_value: parts.join(",") });
      m.textContent = r2.error ? r2.error.message : "تم الحفظ";
    });
    var acts = el("div", { style: "display:flex;gap:.4rem;margin:.3rem 0" }); acts.appendChild(add); acts.appendChild(save);
    wrap.appendChild(acts); wrap.appendChild(m); body.appendChild(wrap);
  }
  async function load() {
    body.textContent = "";
    var rs = await sb.rpc("admin_get_reward_settings");
    var vals = {}; (rs.data || []).forEach(function (x) { vals[x.key] = x.value; });
    body.appendChild(el("h4", null, "الأرقام العامة"));
    SET.forEach(function (s) {
      var i = el("input", { type: "text", "aria-label": s[1] }); i.value = vals[s[0]] || "";
      var b = el("button", { type: "button" }, "حفظ"); b.setAttribute("aria-label", "حفظ: " + s[1]);
      var m = el("div", { class: "status", role: "status" });
      b.addEventListener("click", async function () { var r = await sb.rpc("admin_set_reward_setting", { p_key: s[0], p_value: i.value }); m.textContent = r.error ? r.error.message : "تم الحفظ"; });
      var row = field(s[1], i); row.appendChild(b); row.appendChild(m); body.appendChild(row);
    });
    body.appendChild(el("h4", null, "أسعار دقائق المكالمات حسب مستوى المضيف"));
    body.appendChild(el("p", { class: "sub" }, "السعر هنا هو ما يُخصم من الطرف الآخر في كل دقيقة، ويُحدَّد بمستوى المضيف المستقبِل للمكالمة. المستوى 0 هو مستوى البداية لكل مضيف. القيم بالكوينز، من 0 إلى 10000."));
    [0, 1, 2, 3, 4, 5, 6].forEach(function (lv) {
      var vv = el("input", { type: "number", inputmode: "numeric", min: "0", max: "10000", "aria-label": "سعر الدقيقة الصوتية للمستوى " + lv });
      var vd = el("input", { type: "number", inputmode: "numeric", min: "0", max: "10000", "aria-label": "سعر دقيقة الفيديو للمستوى " + lv });
      vv.value = vals["call_rate_voice_L" + lv] || ""; vd.value = vals["call_rate_video_L" + lv] || "";
      var sv = el("button", { type: "button" }, "حفظ أسعار هذا المستوى");
      var m = el("div", { class: "status", role: "status" });
      sv.addEventListener("click", async function () {
        var r1 = await sb.rpc("admin_set_reward_setting", { p_key: "call_rate_voice_L" + lv, p_value: String(vv.value) });
        if (r1.error) { m.textContent = "لم يتم الحفظ: " + r1.error.message; return; }
        var r2 = await sb.rpc("admin_set_reward_setting", { p_key: "call_rate_video_L" + lv, p_value: String(vd.value) });
        m.textContent = r2.error ? ("لم يتم الحفظ: " + r2.error.message) : "تم الحفظ";
      });
      var card = el("div", { class: "card", style: "margin:.4rem 0" });
      card.appendChild(el("b", null, lv === 0 ? "المستوى 0 (مستوى البداية)" : "المستوى " + lv));
      card.appendChild(field("سعر الدقيقة الصوتية (كوينز)", vv));
      card.appendChild(field("سعر دقيقة الفيديو (كوينز)", vd));
      card.appendChild(sv); card.appendChild(m);
      body.appendChild(card);
    });
    body.appendChild(el("h4", null, "أسعار الكوينز والسحب ونسبة المضيف"));
    body.appendChild(el("p", { class: "sub" }, "قيم مرجعية تُحفظ هنا. لا يوجد شراء أو سحب داخل التطبيق في الوقت الحالي، وتُستخدم هذه القيم عند إضافة المسار."));
    [["coin_price_egp", "سعر الكوين الواحد عند الشراء بالجنيه"], ["withdraw_coins_per_egp", "عدد الكوينز مقابل جنيه واحد عند السحب"], ["host_share_pct", "نسبة المضيف من قيمة الهدية (من 0 إلى 100)"]].forEach(function (s) {
      var i = el("input", { type: "text", "aria-label": s[1] }); i.value = vals[s[0]] || "";
      var b = el("button", { type: "button" }, "حفظ"); b.setAttribute("aria-label", "حفظ: " + s[1]);
      var m = el("div", { class: "status", role: "status" });
      b.addEventListener("click", async function () { var r = await sb.rpc("admin_set_reward_setting", { p_key: s[0], p_value: i.value }); m.textContent = r.error ? r.error.message : "تم الحفظ"; });
      var row = field(s[1], i); row.appendChild(b); row.appendChild(m); body.appendChild(row);
    });
    body.appendChild(el("h4", null, "سلسلة مكافأة الحضور"));
    var rtSel = el("select", { "aria-label": "نوع مكافأة الحضور" });
    [["cards", "بطاقات دردشة"], ["coins", "كوينز"]].forEach(function (k) { var o = el("option", { value: k[0] }, k[1]); if ((vals["checkin_reward_type"] || "cards") === k[0]) o.selected = true; rtSel.appendChild(o); });
    var rtB = el("button", { type: "button" }, "حفظ النوع"), rtM = el("div", { class: "status", role: "status" });
    rtB.addEventListener("click", async function () { var r3 = await sb.rpc("admin_set_reward_setting", { p_key: "checkin_reward_type", p_value: rtSel.value }); rtM.textContent = r3.error ? r3.error.message : "تم الحفظ"; });
    var rtRow = field("نوع مكافأة الحضور", rtSel); rtRow.appendChild(rtB); rtRow.appendChild(rtM); body.appendChild(rtRow);
    seqEditor("checkin_cards", "بطاقات الدردشة لكل يوم", vals["checkin_cards"]);
    seqEditor("checkin_coins", "كوينز الحضور لكل يوم", vals["checkin_coins"]);
    body.appendChild(el("h4", null, "المهام"));
    var t = await sb.from("task_defs").select("*").order("sort");
    (t.data || []).forEach(function (d) { body.appendChild(taskForm(d)); });
    var add = el("button", { type: "button", class: "full secondary" }, "إضافة مهمة جديدة");
    add.addEventListener("click", function () { var f = taskForm({ id: null, title: "", kind: "follow_girls", target: 1, min_seconds: 0, reward_type: "cards", reward_amount: 1, enabled: true, sort: 99, audience: "all" }); body.insertBefore(f, add); var i = f.querySelector("input"); if (i) i.focus(); });
    body.appendChild(add);
  }
  function taskForm(d) {
    var f = el("div", { class: "card", style: "margin:.5rem 0" });
    var title = el("input", { type: "text", maxlength: "80" }); title.value = d.title;
    var kind = el("select"); KINDS.forEach(function (k) { var o = el("option", { value: k[0] }, k[1]); if (k[0] === d.kind) o.selected = true; kind.appendChild(o); });
    var target = num(d.target, 1, 1000), mins = num(d.min_seconds, 0, 3600), rtype = el("select");
    [["cards", "بطاقات الدردشة"], ["coins", "كوينز (ماسات للفتيات)"]].forEach(function (k) { var o = el("option", { value: k[0] }, k[1]); if (k[0] === d.reward_type) o.selected = true; rtype.appendChild(o); });
    var amt = num(d.reward_amount, 1, 1000), sort = num(d.sort, 0, 999);
    var aud = el("select"); AUD.forEach(function (k) { var o = el("option", { value: k[0] }, k[1]); if (k[0] === (d.audience || "all")) o.selected = true; aud.appendChild(o); });
    var en = el("input", { type: "checkbox" }); en.checked = !!d.enabled;
    var enl = el("label", { style: "display:flex;gap:.5rem;align-items:center;margin:.3rem 0" }); enl.appendChild(en); enl.appendChild(el("span", null, "المهمة مفعّلة"));
    var save = el("button", { type: "button" }, "حفظ المهمة"), del = el("button", { type: "button", class: "danger" }, "حذف المهمة"), msg = el("div", { class: "status", role: "status" });
    f.appendChild(field("اسم المهمة", title)); f.appendChild(field("نوع المهمة", kind)); f.appendChild(field("العدد المطلوب (دقائق أو عدد أشخاص مختلفين)", target));
    f.appendChild(field("أقل مدة للمكالمة بالثواني (للمكالمات فقط)", mins)); f.appendChild(field("من يرى المهمة", aud)); f.appendChild(field("نوع المكافأة", rtype)); f.appendChild(field("قيمة المكافأة", amt)); f.appendChild(field("الترتيب", sort));
    f.appendChild(enl); f.appendChild(save); f.appendChild(del); f.appendChild(msg);
    save.addEventListener("click", async function () {
      var r = await sb.rpc("admin_task_save", { p_id: d.id, p_title: title.value, p_kind: kind.value, p_target: parseInt(target.value, 10), p_min_seconds: parseInt(mins.value, 10) || 0, p_reward_type: rtype.value, p_reward_amount: parseInt(amt.value, 10), p_enabled: en.checked, p_sort: parseInt(sort.value, 10) || 0, p_audience: aud.value });
      if (r.error) { msg.textContent = "متم الحفظش: " + (r.error.message || ""); return; } d.id = r.data; msg.textContent = "تم الحفظ";
    });
    var armed = false;
    del.addEventListener("click", async function () {
      if (!d.id) { f.remove(); return; }
      if (!armed) { armed = true; del.textContent = "النقر مرة أخرى يؤكد الحذف"; return; }
      var r = await sb.rpc("admin_task_delete", { p_id: d.id }); if (r.error) { msg.textContent = r.error.message; return; } f.remove();
    });
    return f;
  }
  var t = setInterval(function () { if (me && typeof myRole !== "undefined" && (myRole === "admin" || myRole === "owner")) { clearInterval(t); build(); } }, 1000);
})();
