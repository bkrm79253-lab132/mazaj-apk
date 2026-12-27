/* ============================================================
   admin/js/core.js — نواة لوحة الإدارة المستقلة
   تعمل بدون أي كود من التطبيق القديم: سوبابيس + جلسة + حماية بالأدوار.
   ============================================================ */
(function () {
  "use strict";

  var SUPABASE_URL_ = window.SUPABASE_URL || (typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "");
  var SUPABASE_KEY_ = window.SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== "undefined" ? SUPABASE_ANON_KEY : "");

  var client = window.supabase.createClient(SUPABASE_URL_, SUPABASE_KEY_);
  window.sb = client;            // تستخدمه ملفات الأقسام
  window.me = null;              // {id,email}
  window.myRole = "user";        // owner | admin | user

  var $ = function (id) { return document.getElementById(id); };
  function say(id, text, bad) {
    var e = $(id); if (!e) return;
    e.textContent = text || "";
    e.classList.toggle("err", !!bad);
  }
  window.showView = function () { /* اللوحة صفحة واحدة؛ لا حاجة للتنقل بين شاشات التطبيق */ };

  function setTheme(light) {
    document.documentElement.classList.toggle("light", !!light);
    try { localStorage.setItem("admin_theme", light ? "light" : "dark"); } catch (e) {}
    var b = $("theme-btn"); if (b) b.textContent = light ? "داكن" : "فاتح";
  }

  function show(which) {
    ["boot", "login", "deny", "admin-main"].forEach(function (id) {
      var e = $(id); if (e) e.hidden = (id !== which);
    });
  }

  async function loadRole() {
    try {
      var r = await client.rpc("get_my_role");
      if (!r.error && r.data) return String(r.data);
    } catch (e) {}
    return "user";
  }

  function roleAr(r) {
    return r === "owner" ? "صاحب البرنامج" : r === "admin" ? "مشرف" : "عضو عادي";
  }

  async function enter() {
    var s = await client.auth.getSession();
    var session = s && s.data && s.data.session;
    if (!session) { show("login"); return; }
    window.me = { id: session.user.id, email: session.user.email };
    window.myRole = await loadRole();
    var who = $("who");
    if (who) who.textContent = (window.me.email || "") + " — " + roleAr(window.myRole);
    var out = $("logout-btn"); if (out) out.hidden = false;
    if (window.myRole === "admin" || window.myRole === "owner") {
      show("admin-main");
      /* الأقسام المتنقولة تتوقع showView("admin") لتشغيل تحميلها */
      try { if (typeof window.showView === "function") window.showView("admin"); } catch (e) {}
      document.dispatchEvent(new CustomEvent("admin:ready"));
    } else {
      var dw = $("deny-who"); if (dw) dw.textContent = window.me.email || "";
      show("deny");
    }
  }

  async function logout() {
    try { await client.auth.signOut(); } catch (e) {}
    window.me = null; window.myRole = "user";
    show("login");
  }

  document.addEventListener("DOMContentLoaded", function () {
    try { setTheme(localStorage.getItem("admin_theme") === "light"); } catch (e) { setTheme(false); }

    var tb = $("theme-btn");
    if (tb) tb.addEventListener("click", function () {
      setTheme(!document.documentElement.classList.contains("light"));
    });
    var lo = $("logout-btn"); if (lo) lo.addEventListener("click", logout);
    var dout = $("deny-out"); if (dout) dout.addEventListener("click", logout);

    var form = $("login-form");
    if (form) form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var email = ($("login-email").value || "").trim();
      var pass = $("login-pass").value || "";
      if (!email || !pass) { say("login-msg", "اكتب البريد وكلمة السر", true); return; }
      say("login-msg", "جارٍ الدخول…");
      var r = await client.auth.signInWithPassword({ email: email, password: pass });
      if (r.error) { say("login-msg", "تعذر الدخول: " + r.error.message, true); return; }
      say("login-msg", "");
      enter();
    });

    var g = $("login-google");
    if (g) g.addEventListener("click", async function () {
      say("login-msg", "جارٍ التحويل إلى جوجل…");
      await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } }
      });
    });

    /* روابط الأقسام: تقفز للعنوان المطابق داخل اللوحة */
    var map = {
      "sec-overview": "لوحة الإدارة",
      "sec-members": "ملف العضو",
      "sec-moderation": "الحظر والوكالات",
      "sec-agencies": "الوكالات",
      "sec-roles": "المشرفون",
      "sec-wallet": "المحفظة والكوينز",
      "sec-revenue": "نسب الأرباح",
      "sec-rooms": "الغرف",
      "sec-content": "الهدايا",
      "sec-messages": "المحادثات والرسائل",
      "sec-live": "مكالمات جارية",
      "sec-settings": "إعدادات البرنامج",
      "sec-log": "سجل إجراءات الإدارة"
    };
    Array.prototype.forEach.call(document.querySelectorAll(".nav-link[href^='#sec-']"), function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var want = map[a.getAttribute("href").slice(1)] || "";
        var heads = document.querySelectorAll("#admin-main h2, #admin-main h3, #admin-main h4");
        for (var i = 0; i < heads.length; i++) {
          if ((heads[i].textContent || "").indexOf(want) !== -1) { heads[i].scrollIntoView({ block: "start" }); return; }
        }
      });
    });

    client.auth.onAuthStateChange(function () { enter(); });
    enter();
  });
})();
