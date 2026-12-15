/* GUJJU FF TOURNAMENT - Phase 2: real registration, login and player account */
(function () {
  var SB_URL = "https://kxcfcdbekjkixrdqemey.supabase.co";
  var SB_KEY = "sb_publishable_LADYHWy2NW-_aA1FmXNOQA_rZ0OjI6C";
  var $ = function (id) { return document.getElementById(id); };
  var sb = null, user = null, profile = null;

  function msg(id, t, err) { var m = $(id); m.textContent = t; m.className = "msg show" + (err ? " err" : ""); }
  function busy(form, on) { var b = form.querySelector("button[type=submit]"); b.disabled = on; b.style.opacity = on ? 0.6 : 1; }
  function friendly(e) {
    var t = (e && e.message) || "Something went wrong. Try again.";
    if (/already registered/i.test(t)) return "This email is already registered. Please log in.";
    if (/database error/i.test(t) || /duplicate|unique|23505/i.test(t + (e.code || ""))) return "That mobile number or Free Fire UID is already registered.";
    if (/invalid login/i.test(t)) return "Wrong email or password.";
    if (/rate limit/i.test(t)) return "Too many attempts. Please wait a few minutes.";
    return t;
  }
  function validate(n, m, u) {
    if (n.length < 2) return "Enter your full name.";
    if (!/^[6-9]\d{9}$/.test(m)) return "Enter a valid 10-digit mobile number.";
    if (!/^\d{6,15}$/.test(u)) return "Free Fire UID should be 6 to 15 digits.";
    return "";
  }

  // Update texts on the existing pages
  var lm = $("lm"), lab = lm.previousElementSibling;
  lab.removeAttribute("data-hi"); lab.textContent = "Email";
  lm.type = "email"; lm.setAttribute("autocomplete", "email");
  ["#p-register .note", "#p-login .note"].forEach(function (s) {
    var n = document.querySelector(s); n.removeAttribute("data-hi");
    n.textContent = "Log in with your email and password. Your Player ID is created automatically.";
  });

  // Account page
  var pg = document.createElement("div"); pg.className = "page"; pg.id = "p-account";
  pg.innerHTML = '<h2>My Account</h2><div class="card" id="acInfo"></div>' +
    '<div class="card"><h3>Edit details</h3><form id="acForm" novalidate>' +
    '<label for="an">Full name</label><input id="an">' +
    '<label for="am">Mobile number</label><input id="am" inputmode="numeric" maxlength="10">' +
    '<label for="au">Free Fire UID</label><input id="au" inputmode="numeric">' +
    '<div class="row"><button class="btn" type="submit">Save</button></div><div class="msg" id="acMsg" role="status"></div></form></div>' +
    '<div class="card"><h3>Change password</h3><form id="pwForm" novalidate>' +
    '<label for="np">New password</label><input id="np" type="password" autocomplete="new-password">' +
    '<div class="row"><button class="btn" type="submit">Change password</button></div><div class="msg" id="pwMsg" role="status"></div></form></div>' +
    '<div class="row"><button class="btn alt" id="logout" type="button">Logout</button></div>';
  document.querySelector("footer").before(pg);
  names.push("account");

  function showProfile(p) {
    profile = p;
    var info = $("acInfo"); info.textContent = "";
    [["Player ID", p.player_id], ["Name", p.full_name], ["Mobile", p.mobile], ["Email", p.email], ["Free Fire UID", p.ff_uid], ["Status", p.status]].forEach(function (r) {
      var d = document.createElement("div"); d.className = "meta";
      var a = document.createElement("span"); a.textContent = r[0];
      var b = document.createElement("b"); b.textContent = r[1];
      d.appendChild(a); d.appendChild(b); info.appendChild(d);
    });
    $("an").value = p.full_name; $("am").value = p.mobile; $("au").value = p.ff_uid;
  }

  function loadProfile() {
    if (!user) return;
    sb.from("player_profiles").select("*").eq("id", user.id).single().then(function (r) {
      if (r.error || !r.data) { $("acInfo").textContent = "Could not load your profile. Reload the page."; return; }
      if (r.data.status === "suspended") {
        sb.auth.signOut().then(function () { location.hash = "#login"; msg("logMsg", "Your account is suspended. Contact the admin.", 1); });
        return;
      }
      showProfile(r.data);
    });
  }

  function guard() {
    var h = location.hash;
    if (h === "#account" && !user) location.hash = "#login";
    else if (user && (h === "#login" || h === "#register")) location.hash = "#account";
    route();
  }

  function setUser(u) {
    user = u;
    var a = document.querySelector('#tabs a[href="#login"], #tabs a[href="#account"]');
    var sp = a.querySelector("span");
    if (u) { a.setAttribute("href", "#account"); sp.textContent = "Account"; loadProfile(); }
    else { a.setAttribute("href", "#login"); sp.textContent = "Login"; profile = null; }
    guard();
  }

  window.addEventListener("hashchange", guard);

  function notReady(id) { msg(id, "Still connecting. Wait a moment and try again.", 1); }

  $("regForm").onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target, n = $("n").value.trim(), m = $("m").value.trim(), e = $("e").value.trim().toLowerCase(), u = $("u").value.trim(), p = $("pw").value;
    var bad = validate(n, m, u);
    if (bad) return msg("regMsg", bad, 1);
    if (!/^\S+@\S+\.\S+$/.test(e)) return msg("regMsg", "Enter a valid email.", 1);
    if (p.length < 8) return msg("regMsg", "Password must be at least 8 characters.", 1);
    if (!sb) return notReady("regMsg");
    busy(f, true); msg("regMsg", "Creating your account...");
    sb.auth.signUp({ email: e, password: p, options: { data: { full_name: n, mobile: m, ff_uid: u } } }).then(function (r) {
      busy(f, false);
      if (r.error) return msg("regMsg", friendly(r.error), 1);
      if (!r.data.session) return msg("regMsg", "Account created. Check your email to confirm, then log in.");
      f.reset();
    });
  };

  $("logForm").onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target, e = $("lm").value.trim().toLowerCase(), p = $("lp").value;
    if (!e || !p) return msg("logMsg", "Fill in both fields.", 1);
    if (!sb) return notReady("logMsg");
    busy(f, true); msg("logMsg", "Logging in...");
    sb.auth.signInWithPassword({ email: e, password: p }).then(function (r) {
      busy(f, false);
      if (r.error) return msg("logMsg", friendly(r.error), 1);
      f.reset(); $("logMsg").className = "msg";
    });
  };

  $("acForm").onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target, n = $("an").value.trim(), m = $("am").value.trim(), u = $("au").value.trim();
    var bad = validate(n, m, u);
    if (bad) return msg("acMsg", bad, 1);
    busy(f, true);
    sb.from("player_profiles").update({ full_name: n, mobile: m, ff_uid: u }).eq("id", user.id).select().single().then(function (r) {
      busy(f, false);
      if (r.error) return msg("acMsg", friendly(r.error), 1);
      showProfile(r.data); msg("acMsg", "Saved.");
    });
  };

  $("pwForm").onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target, p = $("np").value;
    if (p.length < 8) return msg("pwMsg", "Password must be at least 8 characters.", 1);
    busy(f, true);
    sb.auth.updateUser({ password: p }).then(function (r) {
      busy(f, false);
      if (r.error) return msg("pwMsg", friendly(r.error), 1);
      f.reset(); msg("pwMsg", "Password changed.");
    });
  };

  $("logout").onclick = function () {
    sb.auth.signOut().then(function () { location.hash = "#home"; });
  };

  var s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  s.onerror = function () { msg("logMsg", "Could not connect. Check your internet and reload.", 1); };
  s.onload = function () {
    sb = window.GUJJU_SB = window.supabase.createClient(SB_URL, SB_KEY);
    sb.auth.onAuthStateChange(function (event, session) {
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "SIGNED_OUT") {
        var u = session ? session.user : null;
        if ((u && user && u.id === user.id)) return;
        setTimeout(function () { setUser(u); }, 0);
      }
    });
  };
  document.head.appendChild(s);
})();
