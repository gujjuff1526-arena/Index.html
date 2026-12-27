/* GUJJU FF TOURNAMENT - Diamond Quest (player side): squads, payment, bracket, room, rewards */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function fmt(iso) { return iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "To be announced"; }
  function money(n) { return Number(n) > 0 ? "\u20B9" + Number(n) : "Free"; }
  function rw(t, n) { return Number(n) + (t.reward_unit === "diamonds" ? " \uD83D\uDC8E" : " \u20B9"); }
  function isOpen(t) { return t.status === "upcoming" && (!t.registration_deadline || new Date(t.registration_deadline) > new Date()); }
  function meta(a, b) { var d = el("div", "meta"); d.appendChild(el("span", null, a)); d.appendChild(el("b", null, b)); d.firstChild.style.fontWeight = "400"; d.lastChild.style.color = "var(--tx)"; return d; }
  function note(parent, text, err) { var m = el("div", "msg show" + (err ? " err" : ""), text); parent.appendChild(m); return m; }
  function btn(text, cls, fn) { var b = el("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; b.onclick = fn; return b; }
  function link(text, cls, href) { var a = el("a", "btn" + (cls ? " " + cls : ""), text); a.href = href; return a; }
  function rounds(t) { return Math.round(Math.log(t.max_players / t.team_size) / Math.LN2); }
  function waveName(t, r) { return r === rounds(t) ? "Final" : "Wave " + r; }
  function copy(text, b) {
    var done = function () { var o = b.textContent; b.textContent = "Copied"; setTimeout(function () { b.textContent = o; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else { var ta = el("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove(); done(); }
  }

  var st = document.createElement("style");
  st.textContent = ".st3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin:12px 0}.st small{display:block;color:var(--mu);font-size:.68rem;letter-spacing:.5px;text-transform:uppercase}.st b{display:block;font-size:1.05rem;color:var(--or);word-break:break-word}.bar{height:8px;background:#3a2a66;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#6d28d9,#a855f7)}.spinfo{display:flex;justify-content:space-between;color:var(--mu);font-size:.85rem;margin:6px 0 12px}.qcode{font-family:monospace;font-size:1.8rem;letter-spacing:4px;text-align:center;background:#0f0a1d;border:1px dashed var(--or);border-radius:10px;padding:12px;margin:10px 0}.qbr{display:flex;gap:12px;overflow-x:auto;padding-bottom:6px}.qcol{min-width:150px;flex:1}.qcol h4{margin:0 0 6px;color:var(--mu);text-transform:uppercase;font-size:.75rem;font-family:inherit}.qm{background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px;font-size:.85rem}.qm div{padding:2px 0}.qm .w{color:var(--or);font-weight:800}.qm .l{opacity:.45}.qchips span{display:inline-block;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:3px 10px;margin:3px;font-size:.85rem}.qhero{background:linear-gradient(135deg,#2a1260,#1a1130);border:1px solid var(--pur)}";
  document.head.appendChild(st);

  var sb = null, curQ = null, cacheList = [];

  // page + entry points
  var pg = el("div", "page"); pg.id = "p-quest";
  document.querySelector("footer").before(pg);
  names.push("quest");

  var home = $("p-home"), hbox = el("div");
  if (home) {
    var hs = el("section"); hs.appendChild(el("h2", null, "\uD83D\uDC8E Diamond Quest")); hs.appendChild(hbox);
    var first = home.querySelector("section"); if (first) first.after(hs); else home.appendChild(hs);
  }
  var evp = $("p-tournaments"), ebox = el("div");
  if (evp) { var h2 = evp.querySelector("h2"); var wrap = el("div"); wrap.appendChild(el("h3", null, "\uD83D\uDC8E Diamond Quest")); wrap.appendChild(ebox); if (h2) h2.before(wrap); else evp.appendChild(wrap); }
  hbox.textContent = ebox.textContent = "Loading...";

  function statGrid(t) {
    var g = el("div", "st3");
    [["Entry / squad", money(t.entry_fee)], ["Reward", rw(t, t.reward_per_player * t.team_size) + " / squad"], ["Squads", String(t.max_players / t.team_size)]].forEach(function (i) {
      var d = el("div", "st"); d.appendChild(el("small", null, i[0])); d.appendChild(el("b", null, i[1])); g.appendChild(d);
    });
    return g;
  }
  function bar(taken, total) {
    var w = el("div"), left = Math.max(total - taken, 0), tr = el("div", "bar"), i = el("i");
    i.style.width = Math.min(100, Math.round(taken / total * 100)) + "%"; tr.appendChild(i);
    var inf = el("div", "spinfo"); inf.appendChild(el("span", null, left > 0 ? "Only " + left + " squad spots left" : "Full")); inf.appendChild(el("span", null, taken + "/" + total));
    w.appendChild(tr); w.appendChild(inf); return w;
  }

  function qcard(t) {
    var c = el("div", "card qhero"), top = el("div");
    top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center";
    top.appendChild(el("h3", null, t.name)); top.firstChild.style.margin = "0";
    top.appendChild(el("span", "tag " + (isOpen(t) ? "g" : "o"), isOpen(t) ? "OPEN" : t.status === "live" ? "LIVE" : t.status === "completed" ? "FINISHED" : "CLOSED"));
    c.appendChild(top);
    c.appendChild(el("div", null, fmt(t.starts_at))); c.lastChild.style.cssText = "color:var(--mu);font-size:.85rem";
    c.appendChild(statGrid(t));
    var bx = el("div"); c.appendChild(bx);
    Promise.resolve(sb.rpc("quest_info", { tid: t.id })).then(function (r) { if (!r.error && r.data) bx.appendChild(bar(r.data.taken, r.data.total)); });
    c.appendChild(btn(isOpen(t) ? "Join" : "Open", "", function () { curQ = t; if (location.hash === "#quest") renderQuest(); else location.hash = "#quest"; }));
    return c;
  }

  function loadList() {
    Promise.resolve(sb.from("tournaments").select("*").eq("format", "knockout").in("status", ["upcoming", "live", "completed"]).order("created_at", { ascending: false })).then(function (r) {
      hbox.textContent = ebox.textContent = "";
      if (r.error) { hbox.textContent = ebox.textContent = ""; return; }
      cacheList = r.data;
      var home2 = r.data.filter(function (t) { return t.status !== "completed"; }).slice(0, 2);
      if (!home2.length) { if (home && hbox.parentNode) hbox.parentNode.style.display = "none"; }
      home2.forEach(function (t) { hbox.appendChild(qcard(t)); });
      r.data.slice(0, 2).forEach(function (t) { ebox.appendChild(qcard(t)); });
      if (!r.data.length && ebox.parentNode) ebox.parentNode.style.display = "none";
      if (location.hash === "#quest") renderQuest();
    });
  }

  function renderQuest() {
    pg.textContent = "";
    if (curQ) return renderDetail(curQ);
    pg.appendChild(el("h2", null, "\uD83D\uDC8E Diamond Quest"));
    if (!cacheList.length) { pg.appendChild(el("div", "card", "No Diamond Quest is open right now. Check back soon.")); return; }
    cacheList.forEach(function (t) { pg.appendChild(qcard(t)); });
  }

  function bracketView(t, info, rows) {
    var c = el("div", "card"); c.appendChild(el("h3", null, "Bracket"));
    if (!rows.length) {
      c.appendChild(el("p", null, "The bracket is drawn at random once all " + info.total + " squads are confirmed."));
      c.appendChild(el("div", null, "Confirmed squads (" + info.names.length + "/" + info.total + ")"));
      var ch = el("div", "qchips"); info.names.forEach(function (n) { ch.appendChild(el("span", null, n)); }); c.appendChild(ch);
      return c;
    }
    var R = rounds(t), wrap = el("div", "qbr"), num = 0;
    for (var r = 1; r <= R; r++) {
      var col = el("div", "qcol"); col.appendChild(el("h4", null, waveName(t, r)));
      rows.filter(function (m) { return m.round === r; }).forEach(function (m) {
        num++;
        var card = el("div", "qm"); card.appendChild(el("div", null, "Match " + num)); card.firstChild.style.cssText = "color:var(--mu);font-size:.7rem";
        [[m.squad_a, m.name_a], [m.squad_b, m.name_b]].forEach(function (x) {
          var won = !!m.winner && m.winner === x[0];
          var d = el("div", m.winner ? (won ? "w" : "l") : null, (won ? "\u2713 " : "") + (x[1] || "TBD")); card.appendChild(d);
        });
        col.appendChild(card);
      });
      wrap.appendChild(col);
    }
    c.appendChild(wrap); return c;
  }

  function renderDetail(t) {
    pg.textContent = "";
    pg.appendChild(btn("\u2190 All quests", "alt", function () { curQ = null; renderQuest(); }));
    var h = el("h2", null, t.name); h.style.marginTop = "12px"; pg.appendChild(h);
    var top = el("div", "card qhero");
    top.appendChild(statGrid(t));
    var bx = el("div"); top.appendChild(bx);
    top.appendChild(meta("Registration deadline", fmt(t.registration_deadline)));
    top.appendChild(meta("Starts", fmt(t.starts_at)));
    var R = rounds(t), n = t.max_players / t.team_size, parts = [];
    for (var r = 1; r <= R; r++) parts.push(waveName(t, r));
    var how = el("p", null, n + " squads of " + t.team_size + " play a knockout: " + parts.join(" \u2192 ") + ". Each wave is one custom-room match, and winners move on. The winning squad gets " + rw(t, t.reward_per_player * t.team_size) + " (" + rw(t, t.reward_per_player) + " per player).");
    how.style.color = "var(--mu)"; top.appendChild(how);
    if (t.description) { var d = el("p", null, t.description); d.style.color = "var(--mu)"; top.appendChild(d); }
    pg.appendChild(top);
    var bArea = el("div"), mArea = el("div"); pg.appendChild(bArea); pg.appendChild(mArea);
    Promise.all([Promise.resolve(sb.rpc("quest_info", { tid: t.id })), Promise.resolve(sb.rpc("quest_bracket", { tid: t.id }))]).then(function (a) {
      if (a[0].error || !a[0].data) { bArea.appendChild(el("p", null, "Could not load the quest. Reload the page.")); return; }
      bx.appendChild(bar(a[0].data.taken, a[0].data.total));
      bArea.appendChild(bracketView(t, a[0].data, a[1].data || []));
      renderMine(t, mArea, a[0].data);
    });
  }

  function reload(t) { Promise.resolve(sb.from("tournaments").select("*").eq("id", t.id).single()).then(function (r) { curQ = (!r.error && r.data) ? r.data : t; renderDetail(curQ); }); }

  function renderMine(t, area, info) {
    area.textContent = "";
    var box = el("div", "card"); area.appendChild(box);
    box.appendChild(el("h3", null, "Your squad"));
    sb.auth.getSession().then(function (s) {
      var user = s.data && s.data.session ? s.data.session.user : null;
      if (!user) {
        box.appendChild(el("p", null, "Log in or create a player account to build your squad."));
        var r = el("div", "row"); r.appendChild(link("Login", "", "#login")); r.appendChild(link("Create account", "alt", "#register")); box.appendChild(r); return;
      }
      box.appendChild(el("p", null, "Loading..."));
      Promise.resolve(sb.rpc("my_quest", { tid: t.id })).then(function (q) {
        box.textContent = ""; box.appendChild(el("h3", null, "Your squad"));
        if (q.error) { box.appendChild(el("p", null, "Could not load your squad. Reload the page.")); return; }
        if (!q.data) return noSquad(t, box, info);
        mySquad(t, box, q.data, user);
      });
    });
  }

  function noSquad(t, box, info) {
    if (!isOpen(t)) { box.appendChild(el("p", null, "Registration is closed for this quest.")); return; }
    if (info.taken >= info.total) { box.appendChild(el("p", null, "All squad spots are taken.")); }
    var out = el("div");
    box.appendChild(el("p", null, "Create a squad and share its code with your " + (t.team_size - 1) + " teammate" + (t.team_size > 2 ? "s" : "") + ", or join a squad with a code."));
    var l1 = el("label", null, "Squad name"); l1.setAttribute("for", "qname");
    var i1 = el("input"); i1.id = "qname"; i1.maxLength = 30; i1.autocomplete = "off";
    var b1 = btn("Create squad", "", function () {
      var nm = i1.value.trim(); out.textContent = "";
      if (nm.length < 2) return note(out, "Squad name must be at least 2 characters.", 1);
      b1.disabled = true;
      sb.rpc("quest_squad_create", { tid: t.id, sname: nm }).then(function (r) { if (r.error) { b1.disabled = false; return note(out, r.error.message, 1); } reload(t); });
    });
    var r1 = el("div", "row"); r1.appendChild(b1);
    box.appendChild(l1); box.appendChild(i1); box.appendChild(r1);
    var hr = el("hr"); hr.style.cssText = "border:0;border-top:1px solid var(--line);margin:16px 0"; box.appendChild(hr);
    var l2 = el("label", null, "Squad code"); l2.setAttribute("for", "qcodein");
    var i2 = el("input"); i2.id = "qcodein"; i2.maxLength = 6; i2.autocomplete = "off"; i2.style.textTransform = "uppercase";
    var b2 = btn("Join squad", "alt", function () {
      var cd = i2.value.trim(); out.textContent = "";
      if (!/^[A-Za-z0-9]{6}$/.test(cd)) return note(out, "Enter the 6-character squad code.", 1);
      b2.disabled = true;
      sb.rpc("quest_squad_join", { code: cd }).then(function (r) { if (r.error) { b2.disabled = false; return note(out, r.error.message, 1); } reload(t); });
    });
    var r2 = el("div", "row"); r2.appendChild(b2);
    box.appendChild(l2); box.appendChild(i2); box.appendChild(r2); box.appendChild(out);
  }

  function members(q, t) {
    var w = el("div"); w.appendChild(el("div", null, "Members (" + q.members.length + "/" + t.team_size + ")")); w.firstChild.style.cssText = "margin:10px 0 4px;color:var(--mu)";
    q.members.forEach(function (m) { w.appendChild(meta(m.code + " \u00B7 " + m.name, m.captain ? "Captain" : "Player")); });
    return w;
  }

  function mySquad(t, box, q, user) {
    var tag = el("span", "tag " + (q.status === "confirmed" ? "g" : "o"), q.status === "forming" ? "BUILDING" : q.status.toUpperCase());
    var title = el("div"); title.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px";
    title.appendChild(el("b", null, q.name)); title.appendChild(tag); box.appendChild(title);
    box.appendChild(members(q, t));
    var out = el("div"), full = q.members.length === t.team_size;

    if (q.status === "forming") {
      box.appendChild(el("p", null, "Squad code (share it with your teammates):"));
      box.appendChild(el("div", "qcode", q.join_code));
      var sr = el("div", "row");
      sr.appendChild(btn("Copy code", "alt", function () { copy(q.join_code, this); }));
      var share = el("a", "btn alt", "Share on WhatsApp");
      share.href = "https://wa.me/?text=" + encodeURIComponent("Join my squad \"" + q.name + "\" in " + t.name + " on GUJJU FF TOURNAMENT.\nSquad code: " + q.join_code + "\n" + location.href.split("#")[0] + "#quest");
      share.target = "_blank"; share.rel = "noopener"; sr.appendChild(share); box.appendChild(sr);
      if (q.is_captain) {
        if (full && isOpen(t)) {
          box.appendChild(el("p", null, "Your squad is full. Submitting locks the squad" + (Number(t.entry_fee) > 0 ? " and opens the entry payment." : " and confirms your place.")));
          var sb2 = btn("Submit squad", "", function () {
            if (!confirm("Submit " + q.name + "? You cannot change the squad after this.")) return;
            sb2.disabled = true;
            sb.rpc("quest_squad_submit", { sid: q.id }).then(function (r) { if (r.error) { sb2.disabled = false; return note(out, r.error.message, 1); } reload(t); });
          });
          var rr = el("div", "row"); rr.appendChild(sb2); box.appendChild(rr);
        } else if (!full) box.appendChild(el("p", null, "Waiting for " + (t.team_size - q.members.length) + " more player(s)."));
      } else box.appendChild(el("p", null, "Waiting for the captain to submit the squad."));
      var lv = btn(q.is_captain ? "Disband squad" : "Leave squad", "red", function () {
        if (!confirm(q.is_captain ? "Disband this squad? Your teammates will be removed." : "Leave this squad?")) return;
        sb.rpc("quest_squad_leave", { sid: q.id }).then(function (r) { if (r.error) return note(out, r.error.message, 1); reload(t); });
      });
      var lr = el("div", "row"); lr.appendChild(lv); box.appendChild(lr); box.appendChild(out); return;
    }

    if (q.status === "pending") {
      if (!q.is_captain) { box.appendChild(el("p", null, "Your captain pays the entry fee. You will be confirmed once the admin verifies it.")); return; }
      var pay = q.payment, active = pay && pay.status !== "rejected";
      if (active) { box.appendChild(meta("Payment", pay.ref + " \u00B7 " + pay.status)); box.appendChild(el("p", null, "Payment sent. The admin will verify it, then your squad is confirmed.")); return; }
      if (pay) box.appendChild(el("p", null, "Your last payment was rejected. Check the reference and submit again."));
      var C = window.GUJJU_CFG || {}, UPI_ID = C.upi_id || "", UPI_NAME = C.upi_name || "";
      box.appendChild(el("h3", null, "Pay entry fee"));
      if (UPI_ID) {
        var d = el("div", "card"); d.style.background = "var(--card2)";
        d.appendChild(meta("Pay to (UPI ID)", UPI_ID)); if (UPI_NAME) d.appendChild(meta("Name", UPI_NAME)); d.appendChild(meta("Amount", "\u20B9" + Number(t.entry_fee)));
        var a = el("a", "btn", "Open UPI app");
        a.href = "upi://pay?pa=" + encodeURIComponent(UPI_ID) + "&pn=" + encodeURIComponent(UPI_NAME || "GUJJU FF") + "&am=" + Number(t.entry_fee) + "&cu=INR&tn=" + encodeURIComponent(t.name + " " + q.name);
        d.appendChild(a); box.appendChild(d);
      } else box.appendChild(el("p", null, "Payment details will be shared by the admin. Contact the organiser."));
      box.appendChild(el("p", null, "After paying, enter the transaction reference (UTR) from your UPI app."));
      var f = el("form"); f.noValidate = true;
      var lab = el("label", null, "Transaction reference"); lab.setAttribute("for", "qutr");
      var inp = el("input"); inp.id = "qutr"; inp.maxLength = 30; inp.autocomplete = "off";
      var sub = el("button", "btn", "Submit payment"); sub.type = "submit";
      var r3 = el("div", "row"); r3.appendChild(sub); f.appendChild(lab); f.appendChild(inp); f.appendChild(r3);
      f.onsubmit = function (ev) {
        ev.preventDefault(); out.textContent = "";
        var ref = inp.value.trim();
        if (!/^[A-Za-z0-9]{8,30}$/.test(ref)) return note(out, "Enter the 8 to 30 letter/number reference from your UPI app.", 1);
        sub.disabled = true;
        sb.rpc("quest_pay", { sid: q.id, ref: ref }).then(function (r) { if (r.error) { sub.disabled = false; return note(out, r.error.message, 1); } reload(t); });
      };
      box.appendChild(f); box.appendChild(out); return;
    }

    // confirmed
    var R = rounds(t), m = q.match;
    if (!m) { box.appendChild(el("p", null, "\u2705 Your squad is confirmed. The bracket is drawn when all squads are in.")); }
    else if (m.round === R && m.winner === q.id) box.appendChild(el("p", null, "\uD83C\uDFC6 Your squad won " + t.name + "! Congratulations."));
    else if (q.eliminated) box.appendChild(el("p", null, "Your squad was knocked out in " + waveName(t, m.round) + ". Thanks for playing!"));
    else {
      box.appendChild(meta("Your match", waveName(t, m.round)));
      box.appendChild(meta("Opponent", m.opponent || "Waiting for the previous match"));
      if (m.room) {
        var rc = el("div", "card"); rc.style.background = "var(--card2)"; rc.appendChild(el("b", null, "Custom room"));
        rc.appendChild(meta("Room ID", m.room.id)); rc.appendChild(meta("Password", m.room.pass));
        var cr = el("div", "row"); cr.appendChild(btn("Copy room ID", "alt", function () { copy(m.room.id, this); })); cr.appendChild(btn("Copy password", "alt", function () { copy(m.room.pass, this); }));
        rc.appendChild(cr); box.appendChild(rc);
        box.appendChild(el(
