/* GUJJU FF TOURNAMENT - tournaments v2: stats, spots bar, seat picker, registration, payment */
(function () {
  var MODES = { "1v1": "1v1", squad: "Squad vs Squad", br: "Battle Royale" };
  var TEAMS = { 1: "Solo", 2: "Duo", 4: "Squad" };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function fmt(iso) { return iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "To be announced"; }
  function money(n) { return Number(n) > 0 ? "\u20B9" + Number(n) : "Free"; }
  function isOpen(t) { return t.status === "upcoming" && (!t.registration_deadline || new Date(t.registration_deadline) > new Date()); }
  function typeLabel(t) { return t.mode === "br" ? TEAMS[t.team_size] || "Solo" : MODES[t.mode]; }
  function seatLabel(t, n, s) { return t.team_size === 1 ? "Seat " + n : "Team " + n + " \u00B7 " + s; }
  function meta(a, b) { var d = el("div", "meta"); d.appendChild(el("span", null, a)); d.appendChild(el("b", null, b)); d.firstChild.style.fontWeight = "400"; d.lastChild.style.color = "var(--tx)"; return d; }
  function note(parent, text, err) { var m = el("div", "msg show" + (err ? " err" : ""), text); parent.appendChild(m); return m; }

  var st = document.createElement("style");
  st.textContent = ".st3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin:12px 0}.st small{display:block;color:var(--mu);font-size:.68rem;letter-spacing:.5px;text-transform:uppercase}.st b{display:block;font-size:1.1rem;color:var(--tx);word-break:break-word}.st3.money .st b{color:var(--or)}.bar{height:8px;background:#3a2a66;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#6d28d9,#a855f7)}.spinfo{display:flex;justify-content:space-between;color:var(--mu);font-size:.85rem;margin:6px 0 12px}.seats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.seat{background:var(--card2);border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center;font-weight:700}.seat.off{opacity:.45}.seat.on{border-color:var(--or)}.seat label{display:inline-flex;gap:6px;align-items:center;margin:6px 8px 0;font-weight:700}.seat input{width:auto;transform:scale(1.3)}";
  document.head.appendChild(st);

  var sb = null, list = [], takenMap = {}, cur = null;

  document.querySelectorAll(".cards-t").forEach(function (b) { b.textContent = "Loading tournaments..."; });
  var tn = document.querySelector("#p-tournaments .note");
  if (tn) { tn.removeAttribute("data-hi"); tn.textContent = "Open a tournament to see the details and register."; }

  function statGrid(items, money_) {
    var g = el("div", "st3" + (money_ ? " money" : ""));
    items.forEach(function (i) { var d = el("div", "st"); d.appendChild(el("small", null, i[0])); d.appendChild(el("b", null, i[1])); g.appendChild(d); });
    return g;
  }
  function stats(t, parent) {
    var br = t.mode === "br" && Number(t.per_kill_reward) > 0;
    parent.appendChild(statGrid([["Prize pool", "\u20B9" + Number(t.prize_pool)], br ? ["Per kill", "\u20B9" + Number(t.per_kill_reward)] : ["Players", String(t.max_players)], ["Entry fee", money(t.entry_fee)]], true));
    parent.appendChild(statGrid([["Type", typeLabel(t)], ["Version", t.version || "-"], ["Map", t.map_name || "-"]], false));
  }
  function bar(t, taken) {
    var w = el("div"), left = Math.max(t.max_players - taken, 0), track = el("div", "bar"), i = el("i");
    i.style.width = Math.min(100, Math.round(taken / t.max_players * 100)) + "%"; track.appendChild(i);
    var info = el("div", "spinfo"); info.appendChild(el("span", null, left > 0 ? "Only " + left + " spots left" : "Full")); info.appendChild(el("span", null, taken + "/" + t.max_players));
    w.appendChild(track); w.appendChild(info); return w;
  }

  function tcard(t) {
    var c = el("div", "card"), top = el("div");
    top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center";
    top.appendChild(el("h3", null, t.name)); top.firstChild.style.margin = "0";
    top.appendChild(el("span", "tag " + (isOpen(t) ? "g" : "o"), isOpen(t) ? "OPEN" : t.status === "live" ? "LIVE" : "CLOSED"));
    c.appendChild(top);
    c.appendChild(el("div", null, fmt(t.starts_at))); c.lastChild.style.cssText = "color:var(--mu);font-size:.85rem";
    stats(t, c);
    if (takenMap[t.id] !== undefined) c.appendChild(bar(t, takenMap[t.id]));
    var full = takenMap[t.id] !== undefined && takenMap[t.id] >= t.max_players;
    var a = el("a", "btn", isOpen(t) && !full ? "Join" : "Details"); a.href = "#details";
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
    Promise.all([
      Promise.resolve(sb.from("tournaments").select("*").eq("format", "standard").in("status", ["upcoming", "live"]).order("starts_at", { ascending: true, nullsFirst: false })),
      Promise.resolve(sb.rpc("tournament_taken"))
    ]).then(function (a) {
      if (a[0].error) { document.querySelectorAll(".cards-t").forEach(function (b) { b.textContent = "Could not load tournaments. Reload the page."; }); return; }
      takenMap = {};
      if (!a[1].error && a[1].data) a[1].data.forEach(function (x) { takenMap[x.tournament_id] = x.taken; });
      list = a[0].data; renderLists();
    });
  }

  // ----- details page -----
  function renderDetails() {
    var pg = $("p-details");
    if (!cur) { location.hash = "#tournaments"; return; }
    var t = cur; pg.textContent = "";
    pg.appendChild(el("h2", null, t.name));
    var c = el("div", "card");
    stats(t, c);
    var barBox = el("div"); c.appendChild(barBox);
    c.appendChild(meta("Registration deadline", fmt(t.registration_deadline)));
    c.appendChild(meta("Starts", fmt(t.starts_at)));
    if (t.mode === "br" && Number(t.per_kill_reward) > 0) {
      var k = el("p", null, "You earn \u20B9" + Number(t.per_kill_reward) + " for every kill. Kill rewards are paid by the organiser after the match."); k.style.color = "var(--mu)"; c.appendChild(k);
    }
    if (t.description) { var p = el("p", null, t.description); p.style.color = "var(--mu)"; c.appendChild(p); }
    pg.appendChild(c);
    var area = el("div"); pg.appendChild(area);
    var spp = Promise.resolve(sb.rpc("spots_left", { t: t.id }));
    spp.then(function (r) { if (!r.error && r.data !== null) barBox.appendChild(bar(t, t.max_players - Math.max(r.data, 0))); });
    renderReg(t, area, spp);
  }

  function renderReg(t, area, spotsPromise, notice) {
    area.textContent = "";
    if (notice) note(area, notice, 1);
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

  function seatPicker(t, taken, onPick) {
    var wrap = el("div", "seats"), sel = null, all = [];
    var teams = t.max_players / t.team_size, slots = "ABCD".slice(0, t.team_size).split("");
    function team(n) {
      var card = el("div", "seat"); card.appendChild(el("div", null, t.team_size === 1 ? "Seat " + n : "Team " + n));
      slots.forEach(function (s) {
        var lab = el("label"), cb = el("input"), off = !!taken[n + "|" + s];
        cb.type = "checkbox"; cb.checked = off; cb.disabled = off; cb.setAttribute("aria-label", seatLabel(t, n, s));
        lab.appendChild(cb); if (t.team_size > 1) lab.appendChild(document.createTextNode(s));
        if (off) card.classList.add("off");
        cb.onchange = function () {
          all.forEach(function (x) { if (x.cb !== cb && !x.off) { x.cb.checked = false; x.card.classList.remove("on"); } });
          if (cb.checked) { sel = { n: n, s: s }; card.classList.add("on"); } else { sel = null; card.classList.remove("on"); }
          onPick(sel);
        };
        all.push({ cb: cb, card: card, off: off }); card.appendChild(lab);
      });
      wrap.appendChild(card);
    }
    for (var n = 1; n <= teams; n++) team(n);
    return wrap;
  }

  function showRegister(t, user, box, area, spotsPromise) {
    box.appendChild(el("h3", null, "Register"));
    if (!isOpen(t)) { box.appendChild(el("p", null, "Registration is closed for this tournament.")); return; }
    spotsPromise.then(function (sr) {
      if (!sr.error && sr.data !== null && sr.data <= 0) { box.appendChild(el("p", null, "This tournament is full.")); return; }
      var paid = Number(t.entry_fee) > 0, picked = null, seats = t.seat_selection;
      box.appendChild(el("p", null, paid ? "Entry fee is \u20B9" + Number(t.entry_fee) + ". You will pay by UPI after registering." : "This tournament is free to join."));
      var b = el("button", "btn"); b.type = "button";
      var out = el("div");
      function label() { b.textContent = (paid ? "Register" : "Join free") + (seats ? " (" + (picked ? 1 : 0) + "/1 selected)" : ""); b.disabled = seats && !picked; }
      function go() {
        b.disabled = true; out.textContent = "";
        var row = { tournament_id: t.id, player_id: user.id, status: paid ? "pending" : "confirmed" };
        if (seats) { row.seat_team = picked.n; row.seat_slot = picked.s; }
        sb.from("registrations").insert(row).select().single().then(function (r) {
          if (r.error) {
            var m = r.error.message || "";
            if (/seat/i.test(m) && /duplicate|unique/i.test(m)) return renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })), "That seat was just taken. Pick another one.");
            label();
            if (/full/i.test(m)) return note(out, "This tournament is full.", 1);
            if (/duplicate|unique/i.test(m)) return renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })));
            return note(out, "Could not register. Registration may be closed or your account is not active.", 1);
          }
          renderReg(t, area, Promise.resolve(sb.rpc("spots_left", { t: t.id })));
        });
      }
      b.onclick = go;
      if (!seats) { label(); box.appendChild(b); box.appendChild(out); return; }
      box.appendChild(el("p", null, t.team_size === 1 ? "Choose your seat. Grey seats are taken." : "Choose your team and slot. Grey slots are taken. Pick the other slot of the same team to play with your partner."));
      Promise.resolve(sb.rpc("taken_seats", { tid: t.id })).then(function (ts) {
        var taken = {};
        if (!ts.error && ts.data) ts.data.forEach(function (x) { taken[x.seat_team + "|" + x.seat_slot] = 1; });
        box.appendChild(seatPicker(t, taken, function (s) { picked = s; label(); }));
        label(); box.appendChild(b); box.appendChild(out);
      });
    });
  }

  function showStatus(t, user, reg, box, area) {
    box.appendChild(el("h3", null, "Your registration"));
    var tag = el("span", "tag " + (reg.status === "confirmed" ? "g" : "o"), reg.status.toUpperCase()); box.appendChild(tag);
    if (reg.seat_team) box.appendChild(meta("Your seat", seatLabel(t, reg.seat_team, reg.seat_slot)));
    var paid = Number(t.entry_fee) > 0;
    if (reg.status === "confirmed") box.appendChild(el("p", null, "You are confirmed. Follow your progress in My Account."));
    if (reg.status === "rejected" || reg.status === "cancelled") box.appendChild(el("p", null, "This registration is " + reg.status + ". Contact the admin if this is a mistake."));
    if (!paid || reg.status !== "pending") return;
    var C = window.GUJJU_CFG || {}, UPI_ID = C.upi_id || "", UPI_NAME = C.upi_name || "";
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
      sb.from("registrations").select("id,status,seat_team,seat_slot,created_at,tournaments(name,starts_at,entry_fee,team_size)").order("created_at", { ascending: false }).then(function (r) {
        mineList.textContent = "";
        if (r.error) return mineList.appendChild(el("p", null, "Could not load your tournaments."));
        if (!r.data.length) return mineList.appendChild(el("p", null, "You have not registered for any tournament yet."));
        r.data.forEach(function (x) {
          var t = x.tournaments || {};
          var d = el("div", "meta"); d.appendChild(el("span", null, (t.name || "Tournament") + (x.seat_team ? " \u00B7 " + seatLabel(t, x.seat_team, x.seat_slot) : "")));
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
