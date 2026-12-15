/* GUJJU FF TOURNAMENT - Phase 4b: live tournaments, registration, payment submission */
(function () {
  // ===== EDIT THESE TWO LINES: your UPI ID and the name on that account =====
  var UPI_ID = "9104217930.wallet@phonepe";
  var UPI_NAME = "Panchal Kathan";
  // ==========================================================================

  var MODES = { "1v1": "1v1", squad: "Squad vs Squad", br: "Battle Royale" };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function fmt(iso) { return iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "To be announced"; }
  function money(n) { return Number(n) > 0 ? "\u20B9" + Number(n) : "Free"; }
  function isOpen(t) { return t.status === "upcoming" && (!t.registration_deadline || new Date(t.registration_deadline) > new Date()); }
  function meta(a, b) { var d = el("div", "meta"); d.appendChild(el("span", null, a)); d.appendChild(el("b", null, b)); d.firstChild.style.fontWeight = "400"; d.lastChild.style.color = "var(--tx)"; return d; }
  function note(parent, text, err) { var m = el("div", "msg show" + (err ? " err" : ""), text); parent.appendChild(m); return m; }

  var sb = null, list = [], cur = null;

  document.querySelectorAll(".cards-t").forEach(function (b) { b.textContent = "Loading tournaments..."; });
  var tn = document.querySelector("#p-tournaments .note");
  if (tn) { tn.removeAttribute("data-hi"); tn.textContent = "Open a tournament to see the details and register."; }

  function tcard(t) {
    var c = el("div", "card"), tags = el("div");
    tags.appendChild(el("span", "tag", MODES[t.mode]));
    tags.appendChild(el("span", "tag " + (isOpen(t) ? "g" : "o"), isOpen(t) ? "OPEN" : t.status === "live" ? "LIVE" : "CLOSED"));
    c.appendChild(tags);
    var h = el("h3", null, t.name); h.style.marginTop = "8px"; c.appendChild(h);
    var m = el("div", "meta");
    m.appendChild(el("span", null, "Entry " + money(t.entry_fee)));
    m.appendChild(el("span", null, "Prize \u20B9" + Number(t.prize_pool)));
    m.appendChild(el("span", null, fmt(t.starts_at)));
    c.appendChild(m);
    var a = el("a", "btn", "Details"); a.href = "#details";
    a.onclick = function () { cur = t; };
    c.appendChild(a);
    return c;
  }

  function renderLists() {
    document.querySelectorAll(".cards-t").forEach(function (box) {
      box.textContent = "";
      var items = box.closest("#p-home") ? list.slice(0, 3) : list;
      if (!items.length) box.appendChild(el("div", "card", "No tournaments published yet. Check back soon."));
      items.forEach(function (t) { box.appendChild(tcard(t)); });
    });
  }

  function loadList() {
    sb.from("tournaments").select("*").in("status", ["upcoming", "live"])
      .order("starts_at", { ascending: true, nullsFirst: false }).then(function (r) {
        if (r.error) { document.querySelectorAll(".cards-t").forEach(function (b) { b.textContent = "Could not load tournaments. Reload the page."; }); return; }
        list = r.data; renderLists();
      });
  }

  // ----- details page -----
  function renderDetails() {
    var pg = $("p-details");
    if (!cur) { location.hash = "#tournaments"; return; }
    var t = cur; pg.textContent = "";
    pg.appendChild(el("h2", null, t.name));
    var c = el("div", "card");
    c.appendChild(meta("Game mode", MODES[t.mode]));
    c.appendChild(meta("Entry fee", money(t.entry_fee)));
    c.appendChild(meta("Prize pool", "\u20B9" + Number(t.prize_pool)));
    c.appendChild(meta("Max players", String(t.max_players)));
    var sp = meta("Spots left", "..."); c.appendChild(sp);
    c.appendChild(meta("Registration deadline", fmt(t.registration_deadline)));
    c.appendChild(meta("Starts", fmt(t.starts_at)));
    if (t.description) { var p = el("p", null, t.description); p.style.color = "var(--mu)"; c.appendChild(p); }
    pg.appendChild(c);
    var area = el("div"); pg.appendChild(area);
    var spp = Promise.resolve(sb.rpc("spots_left", { t: t.id }));
    spp.then(function (r) { sp.lastChild.textContent = r.error || r.data === null ? "-" : String(Math.max(r.data, 0)); });
    renderReg(t, area, spp);
  }

  function renderReg(t, area, spotsPromise) {
    area.textContent = "";
    var box = el("div", "card"); area.appendChild(box);
    box.appendChild(el("p", null, "Loading..."));
    sb.auth.getSession().then(function (s) {
      var user = s.data && s.data.session ? s.data.session.user : null;
      box.textContent = "";
      if (!user) {
        box.appendChild(el("h3", null, "Register"));
        box.appendChild(el("p", null, "Log in or create a player account to register."));
        var r = el("div", "row");
        var l = el("a", "btn", "Login"); l.href = "#login"; var g = el("a", "btn alt", "Create account"); g.href = "#register";
        r.appendChild(l); r.appendChild(g); box.appendChild(r); return;
      }
      sb.from("registrations").select("*").eq("tournament_id", t.id).eq("player_id", user.id).maybeSingle().then(function (q) {
        if (q.error) { box.appendChild(el("p", null, "Could not load your registration. Reload the page.")); return; }
        if (!q.data) return showRegister(t, user, box, area, spotsPromise);
        showStatus(t, user, q.data, box, area);
      });
    });
  }

  function showRegister(t, user, box, area, spotsPromise) {
    box.appendChild(el("h3", null, "Register"));
    if (!isOpen(t)) { box.appendChild(el("p", null, "Registration is closed for this tournament.")); return; }
    spotsPromise.then(function (sr) {
      if (!sr.error && sr.data !== null && sr.data <= 0) { box.appendChild(el("p", null, "This tournament is full.")); return; }
      var paid = Number(t.entry_fee) > 0;
      box.appendChild(el("p", null, paid ? "Entry fee is \u20B9" + Number(t.entry_fee) + ". You will pay by UPI after registering." : "This tournament is free to join."));
      var b = el("button", "btn", paid ? "Register" : "Join free"); b.type = "button";
      var out = el("div");
      b.onclick = function () {
        b.disabled = true; out.textContent = "";
        sb.from("registrations").insert({ tournament_id: t.id, player_id: user.id, status: paid ? "pending" : "confirmed" }).select().single().then(function (r) {
          if (r.error) {
            b.disabled = false;
            var m = r.error.message || "";
            if (/full/i.test(m)) return note(out, "This tournament is full.", 1);
            if (/duplicate|unique/i.test(m)) return renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })));
            return note(out, "Could not register. Registration may be closed or your account is not active.", 1);
          }
          renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })));
        });
      };
      box.appendChild(b); box.appendChild(out);
    });
  }

  function showStatus(t, user, reg, box, area) {
    box.appendChild(el("h3", null, "Your registration"));
    var tag = el("span", "tag " + (reg.status === "confirmed" ? "g" : "o"), reg.status.toUpperCase()); box.appendChild(tag);
    var paid = Number(t.entry_fee) > 0;
    if (reg.status === "confirmed") box.appendChild(el("p", null, "You are confirmed. Follow your progress in My Account."));
    if (reg.status === "rejected" || reg.status === "cancelled") box.appendChild(el("p", null, "This registration is " + reg.status + ". Contact the admin if this is a mistake."));
    if (!paid || reg.status !== "pending") return;
    sb.from("payments").select("*").eq("registration_id", reg.id).order("created_at", { ascending: false }).then(function (q) {
      if (q.error) { box.appendChild(el("p", null, "Could not load payment status.")); return; }
      var pays = q.data, active = pays.some(function (p) { return p.status !== "rejected"; });
      pays.forEach(function (p) {
        var row = el("div", "meta");
        row.appendChild(el("span", null, "Payment " + p.transaction_ref)); row.appendChild(el("b", null, p.status));
        box.appendChild(row);
      });
      if (active) { box.appendChild(el("p", null, "Payment sent. The admin will verify it, then you will be confirmed.")); return; }
      if (pays.length) box.appendChild(el("p", null, "Your last payment was rejected. Check the reference and submit again."));
      box.appendChild(el("h3", null, "Pay entry fee"));
      if (UPI_ID) {
        var d = el("div", "card"); d.style.background = "var(--card2)";
        d.appendChild(meta("Pay to (UPI ID)", UPI_ID));
        if (UPI_NAME) d.appendChild(meta("Name", UPI_NAME));
        d.appendChild(meta("Amount", "\u20B9" + Number(t.entry_fee)));
        var a = el("a", "btn", "Open UPI app");
        a.href = "upi://pay?pa=" + encodeURIComponent(UPI_ID) + "&pn=" + encodeURIComponent(UPI_NAME || "GUJJU FF") + "&am=" + Number(t.entry_fee) + "&cu=INR&tn=" + encodeURIComponent(t.name);
        d.appendChild(a); box.appendChild(d);
      } else box.appendChild(el("p", null, "Payment details will be shared by the admin. Contact the organiser."));
      box.appendChild(el("p", null, "After paying, enter the transaction reference (UTR) from your UPI app."));
      var f = el("form"); f.noValidate = true;
      var lab = el("label", null, "Transaction reference"); lab.setAttribute("for", "utr");
      var inp = el("input"); inp.id = "utr"; inp.maxLength = 30; inp.autocomplete = "off";
      var sub = el("button", "btn", "Submit payment"); sub.type = "submit";
      var row2 = el("div", "row"); row2.appendChild(sub);
      var out = el("div");
      f.appendChild(lab); f.appendChild(inp); f.appendChild(row2); f.appendChild(out);
      f.onsubmit = function (ev) {
        ev.preventDefault(); out.textContent = "";
        var ref = inp.value.trim();
        if (!/^[A-Za-z0-9]{8,30}$/.test(ref)) return note(out, "Enter the 8 to 30 letter/number reference from your UPI app.", 1);
        sub.disabled = true;
        sb.from("payments").insert({ registration_id: reg.id, player_id: user.id, amount: t.entry_fee, transaction_ref: ref }).select().single().then(function (r) {
          sub.disabled = false;
          if (r.error) return note(out, /duplicate|unique/i.test(r.error.message) ? "This reference was already submitted." : "Could not submit. Try again.", 1);
          renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })));
        });
      };
      box.appendChild(f);
    });
  }

  // ----- My tournaments (inside My Account) -----
  var mine = el("div", "card"); mine.id = "myRegs";
  mine.appendChild(el("h3", null, "My tournaments")); var mineList = el("div"); mine.appendChild(mineList);
  var acInfo = $("acInfo"); if (acInfo) acInfo.after(mine);

  function loadMine() {
    if (!sb || !acInfo) return;
    sb.auth.getSession().then(function (s) {
      if (!s.data || !s.data.session) return;
      mineList.textContent = "Loading...";
      sb.from("registrations").select("id,status,created_at,tournaments(name,starts_at,entry_fee)").order("created_at", { ascending: false }).then(function (r) {
        mineList.textContent = "";
        if (r.error) return mineList.appendChild(el("p", null, "Could not load your tournaments."));
        if (!r.data.length) return mineList.appendChild(el("p", null, "You have not registered for any tournament yet."));
        r.data.forEach(function (x) {
          var d = el("div", "meta"); d.appendChild(el("span", null, x.tournaments ? x.tournaments.name : "Tournament"));
          d.appendChild(el("b", null, x.status)); mineList.appendChild(d);
        });
      });
    });
  }

  function onRoute() {
    if (!sb) return;
    var h = location.hash;
    if (h === "#details") renderDetails();
    if (h === "#account") loadMine();
  }
  window.addEventListener("hashchange", onRoute);

  var tries = 0, timer = setInterval(function () {
    if (window.GUJJU_SB) { clearInterval(timer); sb = window.GUJJU_SB; loadList(); onRoute(); }
    else if (++tries > 100) { clearInterval(timer); document.querySelectorAll(".cards-t").forEach(function (b) { b.textContent = "Could not connect. Check your internet and reload."; }); }
  }, 100);
})();
