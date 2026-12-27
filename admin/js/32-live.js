/* admin/js/32-live.js — منقول من النسخة القديمة (js/32-live.js) كما هو، بلا اعتماد على كود التطبيق */
/* ============================================================
   js/32-live.js — المكالمات الجارية والغرف: عرض مباشر + استماع + إنهاء + إدارة الأعضاء
   يعتمد على Agora الموجود أصلًا في التطبيق. كل الصلاحيات من السيرفر.
   ============================================================ */
(function () {
  var listenClient = null, listenChannel = null, listenLabel = "";

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function msg(t, bad) {
    var e = $("live-msg");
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
  function canUse() {
    return typeof myRole !== "undefined" && (myRole === "admin" || myRole === "owner");
  }

  async function token(channelKey) {
    var r = await fetch(SUPABASE_URL + "/functions/v1/agora-token-v2", {
      method: "POST",
      headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ call_id: channelKey, listen: true })
    });
    if (!r.ok) throw new Error("تعذر الحصول على إذن الاستماع (" + r.status + ")");
    var j = await r.json();
    return { appId: AGORA_APP_ID, channel: j.channel, token: j.token, uid: j.uid };
  }

  async function stopListening() {
    try {
      if (listenClient) {
        await listenClient.leave();
        listenClient.removeAllListeners();
      }
    } catch (e) {}
    listenClient = null; listenChannel = null; listenLabel = "";
    var vv = document.getElementById("live-video");
    if (vv) { vv.hidden = true; }
    msg("");
    render();
  }

  async function listen(channelKey, label) {
    if (listenClient) await stopListening();
    msg("جارٍ الاتصال بالبث...");
    try {
      var t = await token(channelKey);
      listenClient = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      listenClient.on("user-published", async function (u, mt) {
        try {
          await listenClient.subscribe(u, mt);
          if (mt === "audio") u.audioTrack.play();
          if (mt === "video") {
            var v = document.getElementById("live-video");
            if (v) { v.hidden = false; u.videoTrack.play(v); }
          }
        } catch (e) {}
      });
      await listenClient.join(t.appId, t.channel, t.token, t.uid);
      try { await listenClient.setClientRole("audience"); } catch (e) {}
      listenChannel = t.channel;
      listenLabel = label;
      msg("تستمع الآن إلى " + label + " — استماع فقط، بدون مشاركة صوت أو صورة.");
    } catch (e) {
      msg("تعذر الاستماع: " + (e && e.message ? e.message : "خطأ غير معروف"), true);
      if (listenClient) { try { await listenClient.leave(); } catch (x) {} }
      listenClient = null;
    }
    render();
  }

  async function endCall(id, who) {
    if (typeof uiConfirm === "function") {
      var ok = await uiConfirm("إنهاء مكالمة " + who + "؟", { ok: "إنهاء", danger: true });
      if (!ok) return;
    }
    var r = await sb.rpc("admin_end_call", { p_call: id });
    msg(r.error ? ("تعذر الإنهاء: " + r.error.message) : ("تم إنهاء مكالمة " + who + "."), !!r.error);
    render();
  }

  async function roomAction(fn, roomId, userId, who, extra) {
    var args = { p_room: roomId, p_user: userId };
    if (extra) args = Object.assign(args, extra);
    var r = await sb.rpc(fn, args);
    msg(r.error ? ("تعذر التنفيذ: " + r.error.message) : ("تم: " + who), !!r.error);
    render();
  }

  async function render() {
    var box = $("live-box");
    if (!box) return;
    if (!canUse()) { box.innerHTML = ""; return; }
    box.innerHTML = "";

    if (listenClient) {
      var now = el("div", "wd-row");
      now.appendChild(el("span", "wd-pill", "تستمع الآن: " + listenLabel));
      now.appendChild(btn("إيقاف الاستماع", "إيقاف الاستماع إلى البث الحالي", function () { stopListening(); }));
      box.appendChild(now);
    }

    var r = await sb.rpc("admin_live_calls");
    if (r.error) { box.appendChild(el("p", "sub", "تعذر تحميل القائمة: " + r.error.message)); return; }
    var d = r.data || {};
    var calls = d.calls || [], rooms = d.rooms || [];

    box.appendChild(el("h4", "set-h", "المكالمات الفردية الجارية"));
    if (!calls.length) box.appendChild(el("p", "sub", "لا توجد مكالمات فردية جارية الآن."));
    calls.forEach(function (c) {
      var row = el("div", "wd-row");
      var label = (c.caller_name || "عضو") + " مع " + (c.callee_name || "عضو");
      row.appendChild(el("span", "wd-pill", label));
      row.appendChild(el("span", "wd-egp", (c.mode === "video" ? "فيديو" : "صوت") + " — " + (c.minutes || 0) + " دقيقة"));
      row.appendChild(btn("استمع", "استمع إلى مكالمة " + label, function () { listen(c.id, label); }));
      row.appendChild(btn("أنهِ المكالمة", "أنهِ مكالمة " + label, function () { endCall(c.id, label); }));
      box.appendChild(row);
    });

    box.appendChild(el("h4", "set-h", "الغرف الجارية"));
    if (!rooms.length) box.appendChild(el("p", "sub", "لا توجد غرف فيها أعضاء الآن."));
    rooms.forEach(function (rm) {
      var row = el("div", "wd-row");
      row.appendChild(el("span", "wd-pill", rm.name || "غرفة"));
      row.appendChild(el("span", "wd-egp", (rm.seats || 0) + " عضو"));
      row.appendChild(btn("استمع للغرفة", "استمع إلى غرفة " + (rm.name || ""), function () { listen("room-" + rm.id, rm.name || "الغرفة"); }));
      row.appendChild(btn("أغلق الغرفة", "إغلاق غرفة " + (rm.name || ""), async function () {
        var ok = true;
        if (typeof uiConfirm === "function") ok = await uiConfirm("إغلاق غرفة " + (rm.name || "") + "؟ سيخرج كل من فيها.", { ok: "إغلاق", danger: true });
        if (!ok) return;
        var rr = await sb.rpc("admin_close_room", { p_room: rm.id });
        msg(rr.error ? ("تعذر الإغلاق: " + rr.error.message) : "تم إغلاق الغرفة.", !!rr.error);
        render();
      }));
      box.appendChild(row);
      (rm.people || []).forEach(function (p) {
        var prow = el("div", "wd-row");
        prow.style.paddingInlineStart = "1rem";
        prow.appendChild(el("span", "sub", (p.name || "عضو") + " — مقعد " + (p.seat || "-") + (p.muted ? " — مكتوم" : "")));
        prow.appendChild(btn(p.muted ? "فك الكتم" : "اكتم", (p.muted ? "فك كتم " : "اكتم ") + (p.name || "عضو"), function () {
          roomAction("mod_set_muted", rm.id, p.id, (p.muted ? "فك كتم " : "كتم ") + (p.name || "عضو"), { p_muted: !p.muted });
        }));
        prow.appendChild(btn("أخرجه من المقعد", "أخرج " + (p.name || "عضو") + " من المقعد", function () {
          roomAction("mod_kick_seat", rm.id, p.id, "إخراج " + (p.name || "عضو") + " من المقعد");
        }));
        prow.appendChild(btn("احظره من الغرفة", "احظر " + (p.name || "عضو") + " من الغرفة", function () {
          roomAction("mod_kick_room", rm.id, p.id, "حظر " + (p.name || "عضو") + " من الغرفة");
        }));
        box.appendChild(prow);
      });
    });
  }

  function wire() {
    var t = setInterval(function () {
      if (!$("live-box") || !$("view-admin")) return;
      clearInterval(t);
      var prev = window.showView;
      window.showView = function (nm) {
        var out = prev.apply(this, arguments);
        try { if (nm === "admin") setTimeout(render, 500); } catch (e) {}
        return out;
      };
      render();
    }, 700);
  }
  wire();
})();
