/* GUJJU FF ADMIN - Phase 5b: waves, matches and results (needs admin.html globals) */
(function () {
  var st = document.createElement("style");
  st.textContent = "select{width:100%;background:#0f0a1d;color:var(--tx);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:1rem;font-family:inherit}.tabs{flex-wrap:wrap}.tabs button{flex:1 1 40%}.chk{display:flex;align-items:center;gap:10px}.chk input{width:auto}.wb{display:flex;gap:6px;margin:10px 0}.wb button{flex:1;padding:10px 2px}.sm{width:80px!important}.rr{border-top:1px solid var(--line);padding:8px 0}";
  document.head.appendChild(st);

  var bt = el("button", "btn alt", "Matches"); bt.id = "tM"; bt.type = "button";
  document.querySelector(".tabs").appendChild(bt);
  var sec = el("div", "hide"); sec.id = "sM";
  sec.innerHTML = '<div class="card"><label for="mt">Tournament</label><select id="mt"></select></div><div class="msg" id="mm" role="status"></div><div id="mb"></div>';
  document.getElementById("sP").after(sec);

  var oldTab = tab;
  tab = function (t) {
    oldTab(t);
    $("sM").classList.toggle("hide", t !== "M");
    $("tM").classList.toggle("alt", t !== "M");
  };
  bt.onclick = function () { tab("M"); loadTours(); };

  var S = { tid: "", modes: {}, players: [], waves: [], matches: [], sel: 1 };
  var RES = ["pending", "win", "loss", "eliminated"];

  function loadTours() {
    sb.from("tournaments").select("id,name,mode,status").order("created_at", { ascending: false }).then(function (r) {
      var s = $("mt"); s.textContent = "";
      var o0 = el("option", null, "Select a tournament"); o0.value = ""; s.appendChild(o0);
      if (r.error) return msg("mm", r.error.message, 1);
      r.data.forEach(function (t) { S.modes[t.id] = t.mode; var o = el("option", null, t.name + " (" + t.mode + ", " + t.status + ")"); o.value = t.id; s.appendChild(o); });
      s.value = S.tid;
    });
  }
  $("mt").onchange = function () { S.tid = this.value; S.sel = 1; $("mm").className = "msg"; if (!S.tid) { $("mb").textContent = ""; return; } loadAll(); };

  function loadAll() {
    $("mb").textContent = "Loading...";
    Promise.all([
      sb.from("registrations").select("player_id,player_profiles(player_id,full_name)").eq("tournament_id", S.tid).eq("status", "confirmed"),
      sb.from("tournament_waves").select("*").eq("tournament_id", S.tid).order("wave_number"),
      sb.from("matches").select("*,match_results(*,player_profiles(player_id,full_name))").eq("tournament_id", S.tid).order("match_number")
    ]).then(function (a) {
      var bad = a.find(function (x) { return x.error; });
      if (bad) { $("mb").textContent = ""; return msg("mm", bad.error.message, 1); }
      S.players = a[0].data; S.waves = a[1].data; S.matches = a[2].data; render();
    });
  }

  function waveMatches(w) { return S.matches.filter(function (m) { return m.wave_id === w.id; }); }
  function sym(s) { return s === "completed" ? "\u2713" : s === "current" ? "\u25CF" : "\u25CB"; }
  function done(then) { return function (r) { if (r.error) return msg("mm", r.error.message, 1); then && then(r); }; }

  function render() {
    var b = $("mb"); b.textContent = "";
    b.appendChild(el("p", null, S.players.length + " confirmed player(s)"));
    if (!S.waves.length) {
      var c = el("div", "card"); c.appendChild(el("p", null, "No waves yet for this tournament."));
      var cb = el("button", "btn", "Create 5 waves"); cb.type = "button";
      cb.onclick = function () {
        cb.disabled = true;
        sb.from("tournament_waves").insert([1, 2, 3, 4, 5].map(function (n) { return { tournament_id: S.tid, wave_number: n }; })).then(function (r) {
          if (r.error) { cb.disabled = false; return msg("mm", r.error.message, 1); }
          msg("mm", "5 waves created."); loadAll();
        });
      };
      c.appendChild(cb); b.appendChild(c); return;
    }
    var bar = el("div", "wb");
    S.waves.forEach(function (w) {
      var x = el("button", "btn" + (w.wave_number === S.sel ? "" : " alt"), "W" + w.wave_number + " " + sym(w.status)); x.type = "button";
      x.onclick = function () { S.sel = w.wave_number; render(); };
      bar.appendChild(x);
    });
    b.appendChild(bar);
    var w = S.waves.filter(function (x) { return x.wave_number === S.sel; })[0];
    var p = el("div", "card"); p.appendChild(el("h3", null, "Wave " + w.wave_number));
    p.appendChild(row("Status", w.status));
    var r = el("div", "row");
    [["Set current", "current"], ["Mark completed", "completed"], ["Set pending", "pending"]].forEach(function (x) {
      if (x[1] === w.status) return;
      var bb = el("button", "btn alt", x[0]); bb.type = "button"; bb.onclick = function () { setWave(w, x[1]); }; r.appendChild(bb);
    });
    p.appendChild(r); b.appendChild(p);
    waveMatches(w).forEach(function (m) { b.appendChild(mcard(m)); });
    b.appendChild(addPanel(w));
  }

  function setWave(w, status) {
    if (status === "current" && w.wave_number > 1) {
      var prev = S.waves.filter(function (x) { return x.wave_number === w.wave_number - 1; })[0];
      if (!prev || prev.status !== "completed") return msg("mm", "Complete wave " + (w.wave_number - 1) + " first.", 1);
    }
    if (status === "completed") {
      var ms = waveMatches(w);
      if (!ms.length) return msg("mm", "Add at least one match first.", 1);
      if (ms.some(function (m) { return m.match_results.some(function (r) { return r.result === "pending"; }); })) return msg("mm", "Some results are still pending.", 1);
    }
    sb.from("tournament_waves").update({ status: status }).eq("id", w.id).then(done(function () { msg("mm", "Wave " + w.wave_number + " is now " + status + "."); loadAll(); }));
  }

  function mcard(m) {
    var c = el("div", "card"); c.appendChild(el("b", null, "Match " + m.match_number + " \u00B7 " + m.status));
    var items = [];
    m.match_results.forEach(function (r) {
      var pl = r.player_profiles || {}, box = el("div", "rr");
      box.appendChild(el("div", null, (pl.player_id || "") + " \u00B7 " + (pl.full_name || "")));
      var line = el("div"); line.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px";
      var sel = el("select"); sel.style.width = "auto";
      RES.forEach(function (v) { var o = el("option", null, v); o.value = v; sel.appendChild(o); }); sel.value = r.result;
      var k = el("input", "sm"); k.type = "number"; k.min = 0; k.value = r.kills; k.setAttribute("aria-label", "Kills");
      var lab = el("label", "chk"); var cbx = el("input"); cbx.type = "checkbox"; cbx.checked = r.verified; lab.appendChild(cbx); lab.appendChild(document.createTextNode("Publish"));
      line.appendChild(sel); line.appendChild(document.createTextNode("kills")); line.appendChild(k); line.appendChild(lab);
      box.appendChild(line); c.appendChild(box); items.push({ r: r, sel: sel, k: k, cb: cbx });
    });
    var row2 = el("div", "row");
    var sv = el("button", "btn", "Save results"); sv.type = "button";
    sv.onclick = function () {
      var wins = items.filter(function (x) { return x.sel.value === "win"; }).length;
      if (S.modes[S.tid] === "1v1" && wins > 1) return msg("mm", "A 1v1 match can have only one winner.", 1);
      if (items.some(function (x) { return x.cb.checked && x.sel.value === "pending"; })) return msg("mm", "You cannot publish a pending result.", 1);
      var rows = items.map(function (x) { return { id: x.r.id, match_id: m.id, player_id: x.r.player_id, result: x.sel.value, kills: Math.max(0, parseInt(x.k.value, 10) || 0), verified: x.cb.checked }; });
      var finished = rows.every(function (x) { return x.result !== "pending"; });
      sv.disabled = true;
      sb.from("match_results").upsert(rows, { onConflict: "id" }).then(function (r) {
        if (r.error) { sv.disabled = false; return msg("mm", r.error.message, 1); }
        sb.from("matches").update({ status: finished ? "completed" : "scheduled" }).eq("id", m.id).then(done(function () { msg("mm", "Match " + m.match_number + " saved."); loadAll(); }));
      });
    };
    var dl = el("button", "btn red", "Delete match"); dl.type = "button";
    dl.onclick = function () {
      if (!confirm("Delete match " + m.match_number + " and its results?")) return;
      sb.from("matches").delete().eq("id", m.id).then(done(function () { msg("mm", "Match deleted."); loadAll(); }));
    };
    row2.appendChild(sv); row2.appendChild(dl); c.appendChild(row2);
    return c;
  }

  function addPanel(w) {
    var c = el("div", "card"); c.appendChild(el("h3", null, "Add match"));
    var assigned = {}; waveMatches(w).forEach(function (m) { m.match_results.forEach(function (r) { assigned[r.player_id] = 1; }); });
    var pool = [];
    if (w.wave_number === 1) S.players.forEach(function (p) { pool.push({ id: p.player_id, pl: p.player_profiles || {} }); });
    else {
      var prev = S.waves.filter(function (x) { return x.wave_number === w.wave_number - 1; })[0];
      if (prev) waveMatches(prev).forEach(function (m) { m.match_results.forEach(function (r) { if (r.result === "win") pool.push({ id: r.player_id, pl: r.player_profiles || {} }); }); });
    }
    pool = pool.filter(function (p) { return !assigned[p.id]; });
    if (!pool.length) { c.appendChild(el("p", null, w.wave_number === 1 ? "No confirmed players left to assign." : "No winners from wave " + (w.wave_number - 1) + " left to assign.")); return c; }
    var boxes = [];
    pool.forEach(function (p) {
      var lab = el("label", "chk"); var cb = el("input"); cb.type = "checkbox"; lab.appendChild(cb);
      lab.appendChild(document.createTextNode((p.pl.player_id || "") + " \u00B7 " + (p.pl.full_name || ""))); c.appendChild(lab); boxes.push({ id: p.id, cb: cb });
    });
    var go = el("button", "btn", "Create match"); go.type = "button"; var r = el("div", "row"); r.appendChild(go); c.appendChild(r);
    go.onclick = function () {
      var picked = boxes.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.id; });
      var is1 = S.modes[S.tid] === "1v1";
      if (!picked.length) return msg("mm", "Pick at least one player.", 1);
      if (is1 && picked.length > 2) return msg("mm", "A 1v1 match has 2 players (pick 1 only for a bye).", 1);
      if (!is1 && picked.length < 2) return msg("mm", "Pick at least 2 players.", 1);
      go.disabled = true;
      sb.from("matches").insert({ tournament_id: S.tid, wave_id: w.id, match_number: waveMatches(w).length + 1 }).select().single().then(function (m) {
        if (m.error) { go.disabled = false; return msg("mm", m.error.message, 1); }
        sb.from("match_results").insert(picked.map(function (id) { return { match_id: m.data.id, player_id: id }; })).then(function (x) {
          if (x.error) { sb.from("matches").delete().eq("id", m.data.id).then(function () { go.disabled = false; msg("mm", x.error.message, 1); }); return; }
          msg("mm", "Match created."); loadAll();
        });
      });
    };
    return c;
  }
})();
