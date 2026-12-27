/* admin/js/31-members.js — منقول من النسخة القديمة (js/31-members.js) كما هو، بلا اعتماد على كود التطبيق */
/* ============================================================
   js/31-members.js — ملف العضو + إعدادات البرنامج + شرح الأقسام
   كل الصلاحيات محكومة من السيرفر (admin_member_* / admin_program_*)
   ============================================================ */
(function () {
  var CUR = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function msg(id, text, bad) {
    var e = $(id);
    if (!e) return;
    e.textContent = text || "";
    e.classList.toggle("err", !!bad);
  }
  function money(v) { return Number(v || 0).toLocaleString("en-US"); }
  function when(v) {
    if (!v) return "—";
    try { return new Date(v).toLocaleString("ar-EG", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "—"; }
  }
  function roleAr(r) {
    if (r === "owner") return "مدير البرنامج";
    if (r === "superadmin") return "سوبر أدمن";
    if (r === "admin") return "مشرف";
    return "عضو عادي";
  }
  function actAr(a) {
    var m = {
      "تعديل الملف": "تعديل بيانات الملف",
      ban: "إيقاف الحساب", unban: "رفع الإيقاف",
      freeze_rewards: "تجميد المكافآت", unfreeze_rewards: "فك تجميد المكافآت",
      role_user: "رجوع لعضو عادي", role_admin: "تعيين مشرف", role_superadmin: "تعيين سوبر أدمن",
      balance_add: "إضافة رصيد", balance_sub: "خصم رصيد", balance_zero: "تصفير الرصيد",
      agency_set: "نقل لوكالة"
    };
    return m[a] || a;
  }
  function field(label, node) {
    var w = el("label", "sub");
    w.style.display = "flex";
    w.style.flexDirection = "column";
    w.style.gap = ".2rem";
    w.appendChild(el("span", null, label));
    w.appendChild(node);
    return w;
  }
  function btn(label, aria, fn, cls) {
    var b = el("button", cls || "secondary", label);
    b.type = "button";
    b.setAttribute("aria-label", aria || label);
    b.addEventListener("click", fn);
    return b;
  }

  /* ---------------- ملف العضو ---------------- */
  async function searchMembers() {
    var box = $("mf-results");
    var q = (($("mf-search") || {}).value || "").trim();
    if (!box) return;
    box.innerHTML = "";
    msg("mf-msg", "جارٍ البحث...");
    var r = await sb.rpc("admin_list_users", { p_search: q, p_limit: 20 });
    if (r.error) { msg("mf-msg", "تعذر البحث: " + r.error.message, true); return; }
    var rows = r.data || [];
    msg("mf-msg", rows.length ? "" : "لا توجد نتائج. جرّب الاسم أو البريد الإلكتروني أو رقم العضوية.");
    rows.forEach(function (u) {
      var row = el("div", "wd-row");
      row.setAttribute("role", "listitem");
      row.appendChild(el("span", "wd-pill", (u.display_name || "عضو") + " — رقم " + (u.user_code || "-")));
      row.appendChild(el("span", "wd-egp", roleAr(u.role) + (u.suspended ? " — موقوف" : "")));
      row.appendChild(btn("افتح الملف", "افتح ملف " + (u.display_name || "العضو"), function () { openMember(u.id); }));
      box.appendChild(row);
    });
  }

  async function openMember(id) {
    var box = $("mf-file");
    if (!box) return;
    box.innerHTML = "";
    msg("mf-msg", "جارٍ تحميل الملف...");
    var r = await sb.rpc("admin_member_file", { p_user: id });
    if (r.error) { msg("mf-msg", "تعذر تحميل الملف: " + r.error.message, true); return; }
    CUR = r.data || {};
    msg("mf-msg", "");

    var head = el("div", "wd-row");
    head.appendChild(el("span", "wd-pill", (CUR.name || "عضو") + " — رقم " + (CUR.code || "-")));
    head.appendChild(el("span", "wd-egp", roleAr(CUR.role) + " — " + (CUR.gender === "female" ? "أنثى" : CUR.gender === "male" ? "ذكر" : "غير محدد")));
    box.appendChild(head);

    var facts = [
      "البريد الإلكتروني: " + (CUR.email || "بدون"),
      "انضم بتاريخ: " + when(CUR.joined),
      "الكوينز: " + money(CUR.coins) + " — الماسات: " + money(CUR.diamonds),
      "الوكالة: " + (CUR.agency_name || "بدون وكالة"),
      "الحالة: " + (CUR.suspended ? ("موقوف" + (CUR.suspend_reason ? " — " + CUR.suspend_reason : "")) : "نشط") +
        (CUR.rewards_frozen ? " — المكافآت متجمدة" : ""),
      "الصورة: " + (CUR.avatar ? "موجودة" : "بدون صورة")
    ];
    facts.forEach(function (t) {
      var p = el("p", "sub", t);
      box.appendChild(p);
    });

    /* الوكالة: عضوية ومسؤولية */
    try {
      var ag = await sb.rpc("admin_member_agencies", { p_user: CUR.id });
      var agd = (ag && ag.data) || {};
      box.appendChild(el("p", "sub", agd.member_of
        ? ("عضو في وكالة: " + agd.member_of.name + (agd.member_of.kind === "charging" ? " (شحن)" : " (استضافة)"))
        : "ليس عضواً في وكالة"));
      if (agd.agent_of) {
        var a2 = agd.agent_of;
        var line2 = "مسؤول وكالة: " + a2.name + (a2.kind === "charging" ? " (شحن)" : " (استضافة)");
        if (a2.kind === "charging") {
          line2 += " — التخصيص " + money(a2.allocated) + " كوينز — المبيَع " + money(a2.sold) + " — المتبقي " + money(a2.remaining) + " — العمولة " + a2.commission_pct + "%" + (a2.suspended ? " — موقوفة" : "");
        }
        box.appendChild(el("p", "sub", line2));
      }
    } catch (e) {}

    /* تعديل البيانات */
    var edit = el("div");
    edit.style.display = "flex";
    edit.style.flexWrap = "wrap";
    edit.style.gap = ".4rem";
    edit.style.alignItems = "flex-end";
    var nm = el("input"); nm.value = CUR.name || ""; nm.setAttribute("aria-label", "اسم العضو");
    var av = el("input"); av.value = CUR.avatar || ""; av.setAttribute("aria-label", "رابط صورة العضو");
    var gd = el("select"); gd.setAttribute("aria-label", "نوع العضو");
    [["male", "ذكر"], ["female", "أنثى"]].forEach(function (o) {
      var op = el("option", null, o[1]); op.value = o[0]; if (CUR.gender === o[0]) op.selected = true; gd.appendChild(op);
    });
    edit.appendChild(field("الاسم", nm));
    edit.appendChild(field("رابط الصورة", av));
    edit.appendChild(field("النوع", gd));
    edit.appendChild(btn("حفظ البيانات", "حفظ بيانات العضو", async function () {
      var rr = await sb.rpc("admin_member_update", { p_user: CUR.id, p_name: nm.value, p_avatar: av.value, p_gender: gd.value });
      msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
      if (!rr.error) openMember(CUR.id);
    }));
    box.appendChild(edit);

    /* إجراءات */
    var acts = el("div");
    acts.style.display = "flex";
    acts.style.flexWrap = "wrap";
    acts.style.gap = ".4rem";
    acts.style.marginTop = ".6rem";
    function act(label, aria, action, text, num) {
      return btn(label, aria, async function () {
        var rr = await sb.rpc("admin_member_action", { p_user: CUR.id, p_action: action, p_text: text === undefined ? null : text, p_int: num === undefined ? null : num });
        msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
        if (!rr.error) openMember(CUR.id);
      });
    }
    acts.appendChild(CUR.suspended
      ? act("رفع الإيقاف", "رفع إيقاف العضو", "unban")
      : act("إيقاف الحساب", "إيقاف العضو", "ban", "إيقاف من لوحة الإدارة"));
    acts.appendChild(CUR.rewards_frozen
      ? act("فك تجميد المكافآت", "فك تجميد مكافآت العضو", "unfreeze_rewards")
      : act("تجميد المكافآت", "تجميد مكافآت العضو", "freeze_rewards"));
    if (typeof myRole !== "undefined" && myRole === "owner") {
      acts.appendChild(act("رجوع لعضو عادي", "إرجاع العضو لدور عضو عادي", "role_user"));
      acts.appendChild(act("تعيين مشرف", "تعيين العضو مشرف", "role_admin"));
      acts.appendChild(act("تعيين سوبر أدمن", "تعيين العضو سوبر أدمن", "role_superadmin"));
    }
    box.appendChild(acts);

    /* الرصيد */
    var bal = el("div");
    bal.style.display = "flex";
    bal.style.flexWrap = "wrap";
    bal.style.gap = ".4rem";
    bal.style.alignItems = "flex-end";
    bal.style.marginTop = ".6rem";
    var bnum = el("input"); bnum.type = "number"; bnum.setAttribute("aria-label", "عدد الوحدات"); bnum.value = "100";
    var bunit = el("select"); bunit.setAttribute("aria-label", "نوع الرصيد");
    [["coins", "كوينز"], ["diamonds", "ماسات"]].forEach(function (o) {
      var op = el("option", null, o[1]); op.value = o[0]; bunit.appendChild(op);
    });
    bal.appendChild(field("عدد", bnum));
    bal.appendChild(field("نوع الرصيد", bunit));
    bal.appendChild(btn("أضف", "أضف رصيد للعضو", async function () {
      var rr = await sb.rpc("admin_member_action", { p_user: CUR.id, p_action: "balance_add", p_text: bunit.value, p_int: parseInt(bnum.value || "0", 10) });
      msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
      if (!rr.error) openMember(CUR.id);
    }));
    bal.appendChild(btn("اخصم", "اخصم رصيد من العضو", async function () {
      var rr = await sb.rpc("admin_member_action", { p_user: CUR.id, p_action: "balance_sub", p_text: bunit.value, p_int: parseInt(bnum.value || "0", 10) });
      msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
      if (!rr.error) openMember(CUR.id);
    }));
    bal.appendChild(btn("صفّر الرصيد", "تصفير رصيد العضو", async function () {
      var rr = await sb.rpc("admin_member_action", { p_user: CUR.id, p_action: "balance_zero", p_text: bunit.value, p_int: 0 });
      msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
      if (!rr.error) openMember(CUR.id);
    }));
    box.appendChild(bal);

    /* الوكالة */
    var ag = el("div");
    ag.style.display = "flex";
    ag.style.flexWrap = "wrap";
    ag.style.gap = ".4rem";
    ag.style.alignItems = "flex-end";
    ag.style.marginTop = ".6rem";
    var ags = await sb.rpc("admin_list_agencies2");
    var sel = el("select"); sel.setAttribute("aria-label", "وكالة العضو");
    var o0 = el("option", null, "بدون وكالة"); o0.value = ""; sel.appendChild(o0);
    ((ags && ags.data) || []).filter(function (a) { return a.kind !== "charging"; }).forEach(function (a) {
      var o = el("option", null, a.name); o.value = a.id; if (CUR.agency_id === a.id) o.selected = true; sel.appendChild(o);
    });
    ag.appendChild(field("الوكالة", sel));
    ag.appendChild(btn("نقل للوكالة", "نقل العضو للوكالة المختارة", async function () {
      var rr = await sb.rpc("admin_member_action", { p_user: CUR.id, p_action: "agency_set", p_text: sel.value || "", p_int: null });
      msg("mf-file-msg", rr.error ? rr.error.message : (rr.data || "تم"), !!rr.error);
      if (!rr.error) openMember(CUR.id);
    }));
    box.appendChild(ag);

    box.appendChild(el("div", "status", "")).id = "mf-file-msg";
    box.appendChild(el("h4", "set-h", "سجل الإجراءات على العضو"));

    var hr = await sb.rpc("admin_member_history", { p_user: CUR.id });
    var hbox = el("div");
    hbox.setAttribute("role", "list");
    var hrows = (!hr.error && hr.data) ? hr.data : [];
    if (!hrows.length) hbox.appendChild(el("p", "sub", "لا توجد إجراءات مسجلة على هذا العضو."));
    hrows.forEach(function (a) {
      var row = el("div", "wd-row");
      row.setAttribute("role", "listitem");
      row.appendChild(el("span", "wd-pill", actAr(a.action)));
      var d = a.details || {};
      var extra = [];
      if (d.text && a.action === "agency_set") extra.push(d.text === "" ? "بدون وكالة" : "وكالة محددة");
      if (d.int !== null && d.int !== undefined && a.action.indexOf("balance") === 0) extra.push(money(d.int) + " " + (d.text === "diamonds" ? "ماسة" : "كوينز"));
      if (d.name) extra.push("اسم: " + d.name);
      if (d.gender) extra.push(d.gender === "female" ? "أنثى" : "ذكر");
      row.appendChild(el("span", "wd-egp", when(a.at) + " — " + (a.by_name || "إدارة") + (a.by_code ? (" (رقم " + a.by_code + ")") : "") + (extra.length ? (" — " + extra.join(" / ")) : "")));
      hbox.appendChild(row);
    });
    box.appendChild(hbox);
  }

  window.__openMemberFile = openMember;

  /* ---------------- إعدادات البرنامج ---------------- */
  async function renderProgram() {
    if (!$("pg-name")) return;
    var r = await sb.rpc("admin_program_settings");
    if (r.error) { msg("pg-msg", "تعذر تحميل الإعدادات: " + r.error.message, true); return; }
    var s = r.data || {};
    $("pg-name").value = s.app_name || "";
    $("pg-logo").value = s.logo_url || "";
    $("pg-maint").checked = !!s.maintenance_mode;
    $("pg-minver").value = s.min_version || "";
    $("pg-privacy").value = s.privacy_url || "";
    $("pg-terms").value = s.terms_url || "";
    if ($("pg-terms-text")) $("pg-terms-text").value = s.terms_text || "";
    if ($("pg-privacy-text")) $("pg-privacy-text").value = s.privacy_text || "";
  }

  async function saveProgram() {
    var b = $("pg-save");
    if (b) b.disabled = true;
    var r = await sb.rpc("admin_save_program_settings", {
      p_app_name: ($("pg-name") || {}).value || "",
      p_logo_url: ($("pg-logo") || {}).value || "",
      p_maintenance: !!($("pg-maint") && $("pg-maint").checked),
      p_min_version: ($("pg-minver") || {}).value || "",
      p_privacy_url: ($("pg-privacy") || {}).value || "",
      p_terms_url: ($("pg-terms") || {}).value || "",
      p_terms_text: ($("pg-terms-text") || {}).value || "",
      p_privacy_text: ($("pg-privacy-text") || {}).value || ""
    });
    if (b) b.disabled = false;
    msg("pg-msg", r.error ? ("لم يُحفظ: " + r.error.message) : "تم حفظ إعدادات البرنامج.", !!r.error);
  }

  /* ---------------- شرح الأقسام ---------------- */
  var DESCR = {
    "تنبيهات الدعوات": "تنبيهات عن دعوات أو أكواد تحتاج إلى مراجعة.",
    "بلاغات المستخدمين": "البلاغات المرسلة من المستخدمين، مع إمكانية تحديد حالة كل بلاغ.",
    "رسائل مرفوضة بالفلترة": "رسائل رفضها الفلتر تلقائيًا ولم تُنشر.",
    "إعلان عام": "نص إعلان يظهر لجميع المستخدمين في الصفحة الرئيسية.",
    "الميزات": "مفتاح تشغيل وإيقاف لكل ميزة في التطبيق، والتغيير يسري فورًا.",
    "المستخدمين": "بحث سريع بين الأعضاء للوصول إلى ملف أي عضو.",
    "ملف العضو": "بيانات العضو ورصيده ودوره، مع كل الإجراءات المتاحة عليه وسجلها.",
    "المشرفون": "تعيين المشرفين والسوبر أدمن وإلغاء تعيينهم، وتحويل دور مدير البرنامج.",
    "الوكالات": "إنشاء الوكالات ومتابعة أعضائها وأرباحها.",
    "الحظر والوكالات": "إيقاف وكالة أو حساب مرتبط بها، وعرض المحظورين.",
    "المحفظة والكوينز": "شحن رصيد الأعضاء أو خصمه، ومراجعة طلبات السحب وسجل الحركة.",
    "نسب الأرباح": "نسب توزيع الدخل بين التطبيق والمضيفة والوكالة، مع تقرير شهري.",
    "الشحن والسحب": "باقات الشحن وحدوده وسعر الصرف ومحافظ الاستلام.",
    "الغرف": "إنشاء الغرف الصوتية وتعديل أسعار الدخول وإيقافها.",
    "الهدايا": "قائمة الهدايا وأسعارها ونقاطها.",
    "تحيات جاهزة": "الرسائل الجاهزة التي تظهر للمستخدمين.",
    "قفل الميزات بالمستوى": "أقل مستوى يفتح كل ميزة.",
    "المستويات (الداعمين والمضيفين)": "لكل مستوى: الاسم والشارة والمقياس والحد المطلوب للوصول (وهو سعر المستوى بالنقاط) والمزايا التي يفتحها، وكلها قابلة للتعديل.",
    "مكالمات جارية": "المكالمات الجارية الآن مع إمكانية إنهائها.",
    "المكافآت والمهام اليومية": "المهام اليومية ونقاطها وقواعد المكافآت.",
    "الإطارات — الأسعار والمدد والمستويات": "إطارات الملف الشخصي وأسعارها ومددها.",
    "SVIP — المستويات والمزايا": "مستويات SVIP والمزايا المرتبطة بها.",
    "باقات الشحن (أسعار فقط — الدفع مقفول)": "باقات الشحن وقيمتها بالكوينز والماسات.",
    "المحادثات والرسائل": "استعراض المحادثات وقراءة الرسائل والبحث فيها، وحذف رسالة مع حفظ نصها في سجل الإدارة.",
    "سجل إجراءات الإدارة": "كل إجراء نفّذه مشرف أو مدير: مَن نفّذه، وعلى مَن، ومتى."
  };

  function addDescriptions() {
    var v = $("view-admin");
    if (!v) return;
    v.querySelectorAll("h3.set-h").forEach(function (h) {
      var t = (h.textContent || "").trim();
      var d = DESCR[t];
      if (!d) return;
      var next = h.nextElementSibling;
      var body = (next && next.classList && next.classList.contains("acc-body")) ? next : null;
      if (body) {
        if (body.querySelector("p.sec-desc")) return;
      } else if (next && next.classList && next.classList.contains("sec-desc")) { return; }
      var p = el("p", "sub sec-desc", d);
      if (body) body.insertBefore(p, body.firstChild);
      else h.parentNode.insertBefore(p, h.nextSibling);
    });
  }

  function wire() {
    var t = setInterval(function () {
      var s = $("mf-search");
      if (!s || !$("view-admin")) return;
      clearInterval(t);
      var b = $("mf-go");
      if (b) b.addEventListener("click", searchMembers);
      if (s) s.addEventListener("keydown", function (e) { if (e.key === "Enter") searchMembers(); });
      var ps = $("pg-save");
      if (ps) ps.addEventListener("click", saveProgram);
      var prev = window.showView;
      window.showView = function (nm) {
        var out = prev.apply(this, arguments);
        try {
          if (nm === "admin") setTimeout(function () { addDescriptions(); renderProgram(); }, 400);
        } catch (e) {}
        return out;
      };
      addDescriptions();
      renderProgram();
    }, 700);
  }
  wire();
})();
