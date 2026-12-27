/* admin/js/30-wallet.js — منقول كما هو؛ نصفه الإداري يعمل، ونصف محفظة العضو خامل (عناصر وهمية) */
/* ============================================================
   js/30-wallet.js — المحفظة: سحب الأعضاء + صفحة الشحن والسحب للإدارة
   كل الأرقام من app_settings / recharge_packages / withdraw_tiers
   ============================================================ */
(function () {
  var CFG = {}, TIERS = [], XR = 1;

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); });
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function money(v) { return Number(v || 0).toLocaleString("en-US"); }
  function unit() { return (typeof myGender !== "undefined" && myGender === "male") ? "كوينز" : "ماسات"; }
  function logged() { return typeof me !== "undefined" && me && me.id; }
  function isAdmin() { return typeof myRole !== "undefined" && (myRole === "admin" || myRole === "owner"); }
  function setMsg(id, msg, bad) { var e = $(id); if (!e) return; e.textContent = msg || ""; e.classList.toggle("err", !!bad); }
  function when(v) { if (!v) return ""; try { return new Date(v).toLocaleDateString("ar-EG", { year: "numeric", month: "numeric", day: "numeric" }); } catch (e) { return ""; } }
  var ST_AR = { pending: "قيد المراجعة", review: "محتاج مراجعة", approved: "تمت الموافقة", rejected: "مرفوض", paid: "مدفوع ومشحون", canceled: "ملغي" };
  function st(v) { return ST_AR[v] || v || ""; }
  function numInput(val, aria, step) { var i = el("input", { type: "number", inputmode: "numeric", "aria-label": aria }); if (step) i.setAttribute("step", step); i.value = (val === null || val === undefined) ? "" : val; return i; }
  function row2() { return el("div", { class: "fr-item", role: "listitem" }); }
  function meta() { return el("div", { class: "fr-meta" }); }
  function wrap(lbl, node) { var w = el("label", { class: "sub", style: "display:flex;flex-direction:column;gap:.2rem" }); w.appendChild(el("span", null, lbl)); w.appendChild(node); return w; }

  /* ---------------- العضو: المحفظة والسحب ---------------- */
  function openWallet() {
    var v = $("view-wallet"); if (!v) return;
    document.querySelectorAll("main > section").forEach(function (s) { s.hidden = true; });
    v.hidden = false; window.scrollTo(0, 0);
    var h = $("wl-title"); if (h) h.focus();
    loadWallet();
  }

  async function loadWallet() {
    if (!logged()) return;
    setMsg("wl-msg", "جارٍ التحميل...");
    var r1 = await sb.rpc("billing_public_settings");
    CFG = (r1 && !r1.error && r1.data) ? r1.data : {};
    var r2 = await sb.rpc("my_wallet_summary");
    var sum = (r2 && !r2.error && r2.data) ? r2.data : { balance: 0, pending: 0, withdrawable: 0, withdraw_egp: 0 };
    var bal = Number(sum.balance || 0);
    var b = $("wl-balance"); if (b) b.textContent = money(bal);
    var eg = $("wl-egp"); if (eg) eg.textContent = money(Number(sum.withdraw_egp || 0));
    XR = Number(sum.exchange_rate || 1) || 1;
    paintSwap();
    var wd = $("wl-withdrawable"); if (wd) wd.textContent = money(sum.withdrawable) + " " + unit();
    var pd = $("wl-pending"); if (pd) pd.textContent = money(sum.pending) + " " + unit();
    var ready = !!CFG.withdrawals_open && !!CFG.withdraw_ready;
    var note = $("wl-note");
    if (note) note.textContent = ready
      ? "اختار مبلغ السحب. الطلب بيتبعت للإدارة، وبيتخصم من رصيدك بعد الموافقة."
      : "السحب مقفول حاليًا لحد ما يتم اعتماد التطبيق وتحديد محفظة الاستلام.";
    var r3 = await sb.rpc("withdraw_tiers_list");
    TIERS = (r3 && !r3.error) ? (r3.data || []) : [];
    var box = $("wl-tiers");
    if (box) {
      box.innerHTML = "";
      if (!TIERS.length) box.appendChild(el("p", { class: "sub" }, "لا توجد مبالغ سحب متاحة حاليًا."));
      TIERS.forEach(function (t) {
        var coins = Number(t.coins || 0) || Math.ceil(Number(t.amount_egp || 0) * Number(CFG.coins_per_egp || 0));
        var row = el("div", { class: "wd-row", role: "listitem" });
        row.appendChild(el("span", { class: "wd-pill" }, money(coins) + " " + unit()));
        if (t.once_only) row.appendChild(el("span", { class: "wd-first" }, "متاح للمرة الأولى"));
        row.appendChild(el("span", { class: "wd-egp" }, money(t.amount_egp) + " جنيه"));
        var btn = el("button", { type: "button", class: "secondary", "aria-label": "طلب سحب " + money(t.amount_egp) + " جنيه مقابل " + money(coins) + " " + unit() }, ready ? "اطلب" : "مقفول");
        if (!ready) { btn.disabled = true; btn.setAttribute("aria-disabled", "true"); }
        btn.addEventListener("click", function () { requestWithdraw(t, btn); });
        row.appendChild(btn);
        box.appendChild(row);
      });
    }
    var r4 = await sb.rpc("my_withdrawals");
    var list = $("wl-requests");
    if (list) {
      list.innerHTML = "";
      var rows = (r4 && !r4.error) ? (r4.data || []) : [];
      if (!rows.length) list.appendChild(el("p", { class: "sub" }, "مفيش طلبات سحب."));
      rows.forEach(function (w) {
        var row = el("div", { class: "wd-row", role: "listitem" });
        row.appendChild(el("span", { class: "wd-pill" }, money(w.amount_egp || 0) + " جنيه"));
        row.appendChild(el("span", { class: "wd-egp" }, st(w.status) + (w.at ? (" — " + when(w.at)) : "")));
        list.appendChild(row);
      });
    }
    setMsg("wl-msg", "");
  }

  function paintSwap() {
    var r = $("wl-swap-rate");
    if (r) r.textContent = "الماسة الواحدة = " + money(XR) + " كوينز. الاستبدال بيحوّل ماساتك لكوينز تقدر تشتري بيها هدايا.";
    var i = $("wl-swap-amount"), eq = $("wl-swap-eq");
    if (eq) eq.textContent = (i && Number(i.value || 0) > 0) ? ("هتاخد " + money(Math.floor(Number(i.value || 0) * XR)) + " كوينز") : "";
  }

  async function doSwap() {
    var i = $("wl-swap-amount");
    var n = parseInt((i && i.value) || "0", 10);
    if (!n || n <= 0) { setMsg("wl-msg", "اكتب عدد ماسات أكبر من صفر.", true); return; }
    var b = $("wl-swap-go"); if (b) b.disabled = true;
    var r = await sb.rpc("exchange_diamonds", { p_diamonds: n });
    if (b) b.disabled = false;
    if (r.error) { setMsg("wl-msg", "تعذر الاستبدال: " + r.error.message, true); return; }
    var d = r.data || {};
    var msg = "تم استبدال " + money(n) + " ماسة بـ " + money(d.coins || 0) + " كوينز. باقي ماساتك " + money(d.diamonds_left || 0) + ".";
    if (i) i.value = "";
    await loadWallet();
    setMsg("wl-msg", msg);
  }

  async function requestWithdraw(t, btn) {
    var old = btn.textContent;
    btn.disabled = true; btn.textContent = "جارٍ الإرسال...";
    var r = await sb.rpc("request_withdraw", { p_amount_egp: Number(t.amount_egp) });
    btn.disabled = false; btn.textContent = old;
    if (r.error) { setMsg("wl-msg", "تعذر إرسال الطلب: " + r.error.message, true); return; }
    setMsg("wl-msg", r.data || "تم إرسال الطلب");
    loadWallet();
  }

  /* ---------------- الإدارة: صفحة الشحن والسحب ---------------- */
  var packsCache = [];      /* آخر باقات الشحن المحمّلة — للعرض المحسوب فقط */
  var rewardCache = null;   /* أسعار دقائق المكالمات — قراءة فقط */

  function fmtEgp(n) { return (Math.round(n * 100) / 100).toFixed(2); }

  async function loadRewardRates() {
    if (rewardCache) return rewardCache;
    try {
      var rr = await sb.rpc("admin_get_reward_settings");
      var vals = {};
      (rr.data || []).forEach(function (x) { vals[x.key] = x.value; });
      rewardCache = vals;
    } catch (e) { rewardCache = {}; }
    return rewardCache;
  }

  /* سطر محسوب تحت خانات الشحن: سعر دقيقة الصوت والفيديو وأقل باقة بالجنيه.
     عرض فقط — مش بيكتب أي حاجة في app_settings. */
  async function updateLivePrices() {
    var box = $("bill-live"); if (!box) return;
    var rate = Number((($("bill-rate") || {}).value) || 0);
    if (!(rate > 0)) {
      box.textContent = "اكتب عدد الكوينز في الجنيه الأول عشان يظهر السعر الحقيقي.";
      return;
    }
    var vals = await loadRewardRates();
    var voice = Number(vals["call_rate_voice_L0"] || 0);
    var video = Number(vals["call_rate_video_L0"] || 0);
    function perMin(coins) {
      if (!(coins > 0)) return "مجانًا";
      return fmtEgp(coins / rate) + " جنيه";
    }
    var parts = [];
    parts.push("دقيقة الصوت (مستوى 0) = " + perMin(voice));
    parts.push("دقيقة الفيديو (مستوى 0) = " + perMin(video));
    var cheapest = null;
    (packsCache || []).forEach(function (p) {
      var pr = Number(p.price || 0);
      if (!(pr > 0)) return;
      if (!cheapest || pr < Number(cheapest.price || 0)) cheapest = p;
    });
    if (cheapest) {
      parts.push("أقل باقة شحن: " + Number(cheapest.coins || 0) + " كوين بـ " + fmtEgp(Number(cheapest.price)) + " جنيه");
    }
    box.textContent = "بالأسعار الحالية: " + parts.join(" — ") + ".";
  }

  async function renderBilling() {
    if (!isAdmin()) return;
    var r1 = await sb.rpc("admin_billing_settings");
    if (r1 && !r1.error && r1.data) {
      var s = r1.data;
      if ($("bill-open")) $("bill-open").checked = !!s.checkout_open;
      if ($("bill-url")) $("bill-url").value = s.checkout_url || "";
      if ($("bill-wallet")) $("bill-wallet").value = s.withdraw_wallet || "";
      if ($("bill-wallet2")) $("bill-wallet2").value = s.withdraw_wallet2 || "";
      if ($("bill-wdopen")) $("bill-wdopen").checked = !!s.withdrawals_open;
      if ($("bill-min")) $("bill-min").value = s.recharge_min;
      if ($("bill-max")) $("bill-max").value = s.recharge_max;
      if ($("bill-rate")) $("bill-rate").value = s.coins_per_egp;
      if ($("bill-xrate")) $("bill-xrate").value = s.diamond_to_coin_rate;
      if ($("bill-auto")) $("bill-auto").checked = !!s.auto_credit;
      var autoState = $("bill-auto-state");
      if (autoState) autoState.textContent = (s.auto_credit
        ? "الشحن التلقائي مفتوح: بمجرد وصول تأكيد الدفع من المزود تُحوَّل الكوينز تلقائياً. كل عملية تُسجَّل برقمها ولا يمكن شحنها مرتين."
        : "الشحن التلقائي مغلق: كل دفعة تُحوَّل إلى المراجعة في «طلبات شحن» حتى تؤكدها بنفسك.")
        + (s.webhook_secret_set ? " مفتاح سر الويب هوك مضبوط." : " مفتاح سر الويب هوك غير مضبوط، فلن يقبل الويب هوك أي إشعار.");
      var state = $("bill-state");
      if (state) {
        var hasWallet = String(s.withdraw_wallet || "").trim() !== "";
        state.textContent = !hasWallet
          ? "الشحن مغلق لأن رقم المحفظة فارغ. اكتب الرقم أولاً ثم افتح الشحن."
          : (s.checkout_open
              ? (s.checkout_effective ? "الشحن مفتوح: أي مستخدم يختار باقة يُحوَّل إلى صفحة الدفع." : "المفتاح مفتوح لكن صفحة الدفع غير مضبوطة، فالشحن ما زال مغلقاً.")
              : "الشحن مغلق. الأسعار تظهر للعرض فقط.");
      }
    } else if (r1 && r1.error) {
      setMsg("bill-msg", "تعذر تحميل الإعدادات: " + r1.error.message, true);
    }
    renderPacksAdmin();
    renderOrders();
    renderEvents();
    renderTiers();
    updateLivePrices();
  }

  async function renderEvents() {
    var box = $("bill-events"); if (!box) return;
    var r = await sb.rpc("admin_recharge_events", { p_limit: 20 });
    box.innerHTML = "";
    if (r.error) { box.appendChild(el("p", { class: "sub" }, "تعذر تحميل الأحداث: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) { box.appendChild(el("p", { class: "sub" }, "مفيش أحداث دفع لحد الآن.")); return; }
    rows.forEach(function (e) {
      var item = row2(), m = meta();
      m.appendChild(el("div", { class: "fr-name" }, (e.provider || "test") + " — " + (e.txn_id || "بدون رقم")));
      m.appendChild(el("div", { class: "fr-line" }, (e.ok ? "✓ " : "⚠ ") + (e.result || "")));
      m.appendChild(el("div", { class: "fr-line fr-state" }, when(e.at)));
      item.appendChild(m); box.appendChild(item);
    });
  }

  async function renderPacksAdmin() {
    var box = $("bill-packs"); if (!box) return;
    var r = await sb.rpc("admin_recharge_packages");
    box.innerHTML = "";
    if (r.error) { box.appendChild(el("p", { class: "sub" }, "تعذر تحميل الباقات: " + r.error.message)); return; }
    var packs = r.data || [];
    packsCache = packs;
    updateLivePrices();
    if (!packs.length) box.appendChild(el("p", { class: "sub" }, "مفيش باقات معروضة."));
    packs.forEach(function (p) {
      var item = row2(), m = meta();
      m.appendChild(el("div", { class: "fr-name" }, p.label_ar || p.id));
      m.appendChild(el("div", { class: "fr-line" }, p.active ? "معروضة" : "مخفية"));
      item.appendChild(m);
      var box2 = el("div", { style: "display:flex;gap:.4rem;flex-wrap:wrap;align-items:flex-end" });
      var price = numInput(p.price, "سعر الباقة " + (p.label_ar || p.id) + " بالجنيه", "0.01");
      var coins = numInput(p.coins, "عدد الكوينز للولد في باقة " + (p.label_ar || p.id));
      var diamonds = numInput(p.diamonds, "عدد الماسات للبنت في باقة " + (p.label_ar || p.id));
      var act = el("input", { type: "checkbox", "aria-label": "الباقة معروضة " + (p.label_ar || p.id) }); act.checked = !!p.active;
      box2.appendChild(wrap("السعر (جنيه)", price));
      box2.appendChild(wrap("كوينز (ولد)", coins));
      box2.appendChild(wrap("ماسات (بنت)", diamonds));
      box2.appendChild(wrap("معروضة", act));
      var save = el("button", { type: "button", class: "secondary", "aria-label": "حفظ باقة " + (p.label_ar || p.id) }, "حفظ");
      save.addEventListener("click", async function () {
        save.disabled = true;
        var rr = await sb.rpc("admin_save_recharge_package", {
          p_id: p.id, p_coins: Number(coins.value || 0), p_diamonds: Number(diamonds.value || 0), p_price: Number(price.value || 0),
          p_currency: p.currency || "EGP", p_label: p.label_ar || "", p_note: p.note_ar || "",
          p_sort: Number(p.sort || 100), p_active: !!act.checked
        });
        save.disabled = false;
        setMsg("bill-msg", rr.error ? ("لم تُحفظ الباقة: " + rr.error.message) : "تم حفظ الباقة.", !!rr.error);
        if (!rr.error) renderPacksAdmin();
      });
      box2.appendChild(save);
      item.appendChild(box2);
      box.appendChild(item);
    });
  }

  async function renderOrders() {
    var box = $("bill-orders"); if (!box) return;
    var r = await sb.rpc("admin_recharge_orders");
    box.innerHTML = "";
    if (r.error) { box.appendChild(el("p", { class: "sub" }, "تعذر تحميل الطلبات: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) { box.appendChild(el("p", { class: "sub" }, "مفيش طلبات شحن لحد الآن.")); return; }
    rows.forEach(function (o) {
      var item = row2(), m = meta();
      m.appendChild(el("div", { class: "fr-name" }, (o.name || "عضو") + (o.user_code ? (" — رقم " + o.user_code) : "")));
      m.appendChild(el("div", { class: "fr-line" }, (o.package_label || "باقة") + " — " + money(o.coins) + " " + unit() + " — " + Number(o.price).toFixed(2) + " " + (o.currency || "EGP")));
      m.appendChild(el("div", { class: "fr-line fr-state" }, st(o.status) + (o.at ? (" — " + when(o.at)) : "") + (o.decided_by_name ? (" — نفّذها " + o.decided_by_name) : "")));
      if (o.review_reason) m.appendChild(el("div", { class: "fr-line" }, "سبب المراجعة: " + o.review_reason));
      if (o.provider_txn_id) m.appendChild(el("div", { class: "fr-line" }, "عملية الدفع: " + o.provider_txn_id + (o.credited_at ? (" — اتحولت " + when(o.credited_at)) : "")));
      item.appendChild(m);
      if (o.status === "pending" || o.status === "review") {
        var btns = el("div", { style: "display:flex;gap:.4rem;flex-wrap:wrap" });
        var ok = el("button", { type: "button", class: "secondary", "aria-label": "تأكيد دفع وشحن " + money(o.coins) + " لـ " + (o.name || "عضو") }, "تأكيد ودفع الكوينز");
        ok.addEventListener("click", async function () {
          ok.disabled = true;
          var rr = await sb.rpc("admin_recharge_confirm", { p_id: o.id, p_note: "تأكيد من اللوحة" });
          ok.disabled = false;
          setMsg("bill-orders-msg", rr.error ? ("تعذر التأكيد: " + rr.error.message) : (rr.data || "تم"), !!rr.error);
          if (!rr.error) renderOrders();
        });
        var no = el("button", { type: "button", class: "secondary", "aria-label": "إلغاء طلب الشحن لـ " + (o.name || "عضو") }, "إلغاء الطلب");
        no.addEventListener("click", async function () {
          no.disabled = true;
          var rr = await sb.rpc("admin_recharge_cancel", { p_id: o.id, p_reason: "إلغاء من اللوحة" });
          no.disabled = false;
          setMsg("bill-orders-msg", rr.error ? ("تعذر الإلغاء: " + rr.error.message) : (rr.data || "تم"), !!rr.error);
          if (!rr.error) renderOrders();
        });
        btns.appendChild(ok); btns.appendChild(no);
        item.appendChild(btns);
      }
      box.appendChild(item);
    });
  }

  async function renderTiers() {
    var box = $("tier-list"); if (!box) return;
    var r = await sb.rpc("admin_withdraw_tiers");
    box.innerHTML = "";
    if (r.error) { box.appendChild(el("p", { class: "sub" }, "تعذر تحميل الشرائح: " + r.error.message)); return; }
    var rows = r.data || [];
    if (!rows.length) box.appendChild(el("p", { class: "sub" }, "مفيش شرائح سحب."));
    rows.forEach(function (t) {
      var item = row2(), m = meta();
      m.appendChild(el("div", { class: "fr-name" }, money(t.amount_egp) + " جنيه" + (t.active ? "" : " (مخفية)")));
      m.appendChild(el("div", { class: "fr-line" }, "قيمتها " + money(t.coins) + " " + unit() + (t.once_only ? " — مرة واحدة" : "")));
      item.appendChild(m);
      var box2 = el("div", { style: "display:flex;gap:.4rem;flex-wrap:wrap;align-items:flex-end" });
      var amt = numInput(t.amount_egp, "مبلغ الشريحة بالجنيه", "0.01");
      var coins = numInput(t.coins, "قيمة الشريحة بالكوينز");
      var once = el("input", { type: "checkbox", "aria-label": "الشريحة مرة واحدة فقط " + money(t.amount_egp) }); once.checked = !!t.once_only;
      var act = el("input", { type: "checkbox", "aria-label": "الشريحة متاحة " + money(t.amount_egp) }); act.checked = !!t.active;
      box2.appendChild(wrap("جنيه", amt));
      box2.appendChild(wrap("كوينز/ماسات", coins));
      box2.appendChild(wrap("مرة واحدة", once));
      box2.appendChild(wrap("متاحة", act));
      var save = el("button", { type: "button", class: "secondary", "aria-label": "حفظ شريحة " + money(t.amount_egp) + " جنيه" }, "حفظ");
      save.addEventListener("click", async function () {
        save.disabled = true;
        var rr = await sb.rpc("admin_save_withdraw_tier", {
          p_id: t.id, p_amount_egp: Number(amt.value || 0), p_once_only: !!once.checked,
          p_active: !!act.checked, p_coins: Number(coins.value || 0)
        });
        save.disabled = false;
        setMsg("tier-msg", rr.error ? ("لم تُحفظ: " + rr.error.message) : "تم حفظ الشريحة.", !!rr.error);
        if (!rr.error) renderTiers();
      });
      var del = el("button", { type: "button", class: "secondary", "aria-label": "حذف شريحة " + money(t.amount_egp) + " جنيه" }, "حذف");
      del.addEventListener("click", async function () {
        del.disabled = true;
        var rr = await sb.rpc("admin_delete_withdraw_tier", { p_id: t.id });
        del.disabled = false;
        setMsg("tier-msg", rr.error ? ("لم يُحذف: " + rr.error.message) : "تم حذف الشريحة.", !!rr.error);
        if (!rr.error) renderTiers();
      });
      box2.appendChild(save); box2.appendChild(del);
      item.appendChild(box2);
      box.appendChild(item);
    });
  }

  async function saveBilling() {
    var btn = $("bill-save"); if (btn) btn.disabled = true;
    var r = await sb.rpc("admin_save_billing_settings", {
      p_checkout_open: !!($("bill-open") && $("bill-open").checked),
      p_checkout_url: ($("bill-url") || {}).value || "",
      p_recharge_min: Number((($("bill-min") || {}).value) || 0),
      p_recharge_max: Number((($("bill-max") || {}).value) || 0),
      p_coins_per_egp: Number((($("bill-rate") || {}).value) || 0),
      p_withdraw_wallet: ($("bill-wallet") || {}).value || "",
      p_withdraw_wallet2: ($("bill-wallet2") || {}).value || "",
      p_withdrawals_open: !!($("bill-wdopen") && $("bill-wdopen").checked),
      p_auto_credit: !!($("bill-auto") && $("bill-auto").checked)
    });
    if (btn) btn.disabled = false;
    if (r.error) { setMsg("bill-msg", "لم يُحفظ: " + r.error.message, true); return; }
    var xv = Number((($("bill-xrate") || {}).value) || 0);
    if (xv > 0) {
      var rx = await sb.rpc("admin_set_exchange_rate", { p_rate: xv });
      if (rx.error) { setMsg("bill-msg", "الإعدادات اتحفظت بس سعر الصرف لم يُحفظ: " + rx.error.message, true); return; }
    }
    setMsg("bill-msg", "تم حفظ الإعدادات.");
    renderBilling();
  }

  async function addTier() {
    var amount = Number((($("tier-amount") || {}).value) || 0);
    var coins = Number((($("tier-coins") || {}).value) || 0);
    if (!amount) { setMsg("tier-msg", "اكتب مبلغ الشريحة بالجنيه.", true); return; }
    var r = await sb.rpc("admin_save_withdraw_tier", {
      p_id: null, p_amount_egp: amount, p_once_only: !!($("tier-once") && $("tier-once").checked),
      p_active: true, p_coins: coins || null
    });
    setMsg("tier-msg", r.error ? ("لم تُضف: " + r.error.message) : "تمت إضافة الشريحة.", !!r.error);
    if (!r.error) { if ($("tier-amount")) $("tier-amount").value = ""; if ($("tier-coins")) $("tier-coins").value = ""; if ($("tier-once")) $("tier-once").checked = false; renderTiers(); }
  }

  function wire() {
    var open = $("wl-open"), back = $("wl-back");
    if (!open || !back) return false;
    open.addEventListener("click", openWallet);
    back.addEventListener("click", function () { showView("account"); open.focus(); });
    var sb2 = $("bill-save"); if (sb2) sb2.addEventListener("click", saveBilling);
    ["bill-rate", "bill-min", "bill-max"].forEach(function (id) {
      var e = $(id); if (e) e.addEventListener("input", updateLivePrices);
    });
    var packsBox = $("bill-packs");
    if (packsBox) packsBox.addEventListener("input", updateLivePrices);
    var t1 = $("wd-tab-cash"), t2 = $("wd-tab-swap");
    function tabOn(btn) {
      [t1, t2].forEach(function (b) { if (!b) return; b.classList.toggle("is-on", b === btn); b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
    }
    function showTab(which) {
      var cash = $("wl-cash"), swap = $("wl-swap");
      if (cash) cash.hidden = which !== "cash";
      if (swap) swap.hidden = which !== "swap";
    }
    if (t1) t1.addEventListener("click", function () { tabOn(t1); showTab("cash"); setMsg("wl-msg", ""); });
    if (t2) t2.addEventListener("click", function () { tabOn(t2); showTab("swap"); setMsg("wl-msg", ""); paintSwap(); });
    var sg = $("wl-swap-go"); if (sg) sg.addEventListener("click", doSwap);
    var sa = $("wl-swap-amount"); if (sa) sa.addEventListener("input", paintSwap);
    var ta = $("tier-add"); if (ta) ta.addEventListener("click", addTier);
    var prev = window.showView;
    window.showView = function (nm) {
      var v = $("view-wallet"); if (v) v.hidden = true;
      var out = prev.apply(this, arguments);
      try { if (nm === "admin" && isAdmin()) setTimeout(renderBilling, 100); } catch (e) {}
      return out;
    };
    try {
      var h = String(location.hash || "").toLowerCase();
      if (h.indexOf("wallet") >= 0) {
        [500, 1500, 3000].forEach(function (ms) { setTimeout(openWallet, ms); });
      } else if (h.indexOf("admin") >= 0) {
        [700, 1600, 3200, 5000, 7000].forEach(function (ms) {
          setTimeout(function () {
            if (!isAdmin()) return;
            var v = document.getElementById("view-admin");
            if (v && v.hidden) showView("admin");
          }, ms);
        });
      }
    } catch (e) {}
    try { if (isAdmin()) setTimeout(renderBilling, 200); } catch (e) {}
    return true;
  }

  var t = setInterval(function () {
    if (!logged()) return;
    if (!wire()) return;
    clearInterval(t);
  }, 700);
})();
