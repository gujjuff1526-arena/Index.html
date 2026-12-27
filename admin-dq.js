/* GUJJU FF ADMIN - Diamond Quest (squad knockout): create, squads, payments, draw, results, rewards */
(function () {
  var st = document.createElement("style");
  st.textContent = "select,textarea{width:100%;background:#0f0a1d;color:var(--tx);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:1rem;font-family:inherit}.chk{display:flex;align-items:center;gap:10px}.chk input{width:auto}.tabs{flex-wrap:wrap}.tabs button{flex:1 1 40%}.tag.pend{background:#3a1f00;color:var(--or)}.sub{background:var(--card2)}.rm{display:grid;grid-template-columns:1fr 1fr;gap:8px}";
  document.head.appendChild(st);

  var bt = el("button", "btn alt", "Quest"); bt.id = "tQ"; bt.type = "button";
  document.querySelector(".tabs").appendChild(bt);
  var sec = el("div", "hide"); sec.id = "sQ";
  sec.innerHTML =
    '<div class="card"><h3>New Diamond Quest</h3><form id="qf" novalidate>' +
    '<label for="q_name">Name</label><input id="q_name" maxlength="100" value="Diamond Quest">' +
    '<label for="q_n">Number of squads</label><select id="q_n"><option value="4">4 squads (2 waves)</option><option value="8" selected>8 squads (3 waves)</option><option value="16">16 squads (4 waves)</option></select>' +
    '<label for="q_sz">Players per squad</label><select id="q_sz"><option value="2">2 (duo)</option><option value="4" selected>4 (squad)</option></select>' +
    '<label for="q_fee">Entry fee per squad in \u20B9 (0 = free)</label><input id="q_fee" type="number" inputmode="decimal" min="0" step="0.01" value="20">' +
    '<label for="q_rw">Winning reward per player</label><input id="q_rw" type="number" inputmode="decimal" min="0" step="1" value="100">' +
    '<label for="q_ru">Reward type</label><select id="q_ru"><option value="diamonds" selected>Diamonds</option><option value="inr">Rupees (\u20B9)</option></select>' +
    '<label for="q_dl">Registration deadline</label><input id="q_dl" type="datetime-local">' +
    '<label for="q_start">Start date and time</label><input id="q_start" type="datetime-local">' +
    '<label for="q_desc">Description / rules</label><textarea id="q_desc" rows="3" maxlength="1000"></textarea>' +
    '<label class="chk"><input type="checkbox" id="q_pub"> Published (visible to players)</label>' +
    '<div class="row"><button class="btn" id="q_save" type="submit">Create quest</button></div>' +
    '<div class="msg" id="qm" role="status"></div></form></div>' +
    '<div class="card"><label for="qs">Manage a quest</label><select id="qs"></select></div>' +
    '<div class="msg" id="qm2" role="status"></div><div id="qb"></div>';
  document.getElementById("sP").after(sec);

  var oldTab = tab;
  tab = function (t) {
    oldTab(t);
    $("sQ").classList.toggle("hide", t !== "Q");
    $("tQ").classList.toggle("alt", t !== "Q");
  };
  bt.onclick = function () { tab("Q"); loadQuests(); };

  var Q = { id: "", t: null, quests: {} };
  function toIso(v) { return v ? new Date(v).toISOString() : null; }
  function unitLabel(t) { return t.reward_unit === "diamonds" ? "\uD83D\uDC8E" : "\u20B9"; }

  $("qf").onsubmit = function (ev) {
    ev.preventDefault();
    var name = $("q_name").value.trim(), n = Number($("q_n").value), sz = Number($("q_sz").value);
    var fee = Number($("q_fee").value), rw = Number($("q_rw").value), dl = $("q_dl").value, start = $("q_start").value;
    if (name.length < 3) return msg("qm", "Name must be at least 3 letters.", 1);
    if (!(fee >= 0) || $("q_fee").value === "") return msg("qm", "Enter the entry fee (0 for free).", 1);
    if (!(rw >= 0) || $("q_rw").value === "") return msg("qm", "Enter the reward per player (0 for none).", 1);
    if (dl && start && new Date(dl) > new Date(start)) return msg("qm", "Registration deadline must be before the start.", 1);
    var b = $("q_save"); b.disabled = true;
    sb.from("tournaments").insert({
      name: name, mode: "squad", format: "knockout", team_size: sz, max_players: n * sz, entry_fee: fee, prize_pool: 0,
      reward_per_player: rw, reward_unit: $("q_ru").value, registration_deadline: toIso(dl), starts_at: toIso(start),
      description: $("q_desc").value.trim(), is_published: $("q_pub").checked, status: "upcoming"
    }).select().single().then(function (r) {
      b.disabled = false;
      if (r.error) return msg("qm", r.error.message, 1);
      msg("qm", "Quest created. Pick it below to manage it."); $("qf").reset(); loadQuests(r.data.id);
    });
  };

  function loadQuests(pick) {
    sb.from("tournaments").select("*").eq("format", "knockout").order("created_at", { ascending: false }).then(function (r) {
      var s = $("qs"); s.textContent = "";
      var o0 = el("option", null, "Select a quest"); o0.value = ""; s.appendChild(o0);
      if (r.error) return msg("qm2", r.error.message, 1);
      Q.quests = {};
      r.data.forEach(function (t) { Q.quests[t.id] = t; var o = el("option", null, t.name + " (" + t.status + ")"); o.value = t.id; s.appendChild(o); });
      if (pick) Q.id = pick;
      s.value = Q.id; if (Q.id && Q.quests[Q.id]) load();
    });
  }
  $("qs").onchange = function () { Q.id = this.value; $("qm2").className = "msg"; if (!Q.id) { $("qb").textContent = ""; return; } load(); };

  function fail(r) { if (r.error) { msg("qm2", r.error.message, 1); return true; } return false; }

  function load() {
    $("qb").textContent = "Loading...";
    Promise.all([
      sb.from("tournaments").select("*").eq("id", Q.id).single(),
      sb.rpc("admin_quest_squads", { tid: Q.id }),
      sb.rpc("admin_quest_matches", { tid: Q.id }),
      sb.from("rewards").select("id,amount,unit,status,player_profiles(player_id,full_name,ff_uid)").eq("tournament_id", Q.id)
    ]).then(function (a) {
      var bad = a.find(function (x) { return x.error; });
      $("qb").textContent = "";
      if (bad) return msg("qm2", bad.error.message, 1);
      Q.t = a[0].data; render(a[1].data || [], a[2].data || [], a[3].data || []);
    });
  }

  function act(rpc, args, ok, ask) {
    return function () {
      if (ask && !confirm(ask)) return;
      sb.rpc(rpc, args).then(function (r) { if (fail(r)) return; msg("qm2", ok); load(); });
    };
  }
  function btn(text, cls, fn) { var b = el("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; b.onclick = fn; return b; }

  function render(squads, matches, rewards) {
    var b = $("qb"), t = Q.t, total = t.max_players / t.team_size;
    var confirmed = squads.filter(function (s) { return s.status === "confirmed"; }).length;
    var head = el("div", "card");
    head.appendChild(el("h3", null, t.name));
    head.appendChild(row("Status", t.status));
    head.appendChild(row("Confirmed squads", confirmed + " of " + total));
    head.appendChild(row("Entry per squad", t.entry_fee > 0 ? "\u20B9" + t.entry_fee : "Free"));
    head.appendChild(row("Reward", t.reward_per_player + " " + unitLabel(t) + " per player (" + t.reward_per_player * t.team_size + " per squad)"));
    head.appendChild(row("Published", t.is_published ? "Yes" : "No (draft)"));
    var hr = el("div", "row");
    hr.appendChild(btn(t.is_published ? "Unpublish" : "Publish", t.is_published ? "red" : "", function () {
      sb.from("tournaments").update({ is_published: !t.is_published }).eq("id", t.id).select().single().then(function (r) { if (fail(r)) return; load(); loadQuests(); });
    }));
    head.appendChild(hr); b.appendChild(head);

    // ----- bracket -----
    var bc = el("div", "card"); bc.appendChild(el("h3", null, "Bracket"));
    if (!matches.length) {
      bc.appendChild(el("p", null, confirmed === total ? "All squads are confirmed. Draw the bracket to start. Pairings are random and cannot be undone once a result is saved." : "You need " + total + " confirmed squads to draw (" + confirmed + " now)."));
      var d = btn("Draw bracket", "", act("admin_quest_draw", { tid: Q.id }, "Bracket drawn. The quest is now live.", "Draw the bracket now? Registration closes."));
      d.disabled = confirmed !== total; bc.appendChild(d);
    } else {
      var rounds = matches.reduce(function (m, x) { return Math.max(m, x.round); }, 0), num = 0, cur = 0;
      matches.forEach(function (m) {
        num++;
        if (m.round !== cur) { cur = m.round; bc.appendChild(el("h3", null, cur === rounds ? "Final" : "Wave " + cur)); }
        var mc = el("div", "card sub");
        mc.appendChild(el("b", null, "Match " + num + ": " + (m.name_a || "TBD") + " vs " + (m.name_b || "TBD")));
        if (m.winner) mc.appendChild(row("Winner", m.winner === m.squad_a ? m.name_a : m.name_b));
        if (m.squad_a && m.squad_b) {
          var wr = el("div", "row");
          [[m.squad_a, m.name_a], [m.squad_b, m.name_b]].forEach(function (x) {
            if (m.winner === x[0]) return;
            wr.appendChild(btn((m.winner ? "Change winner to " : "") + x[1] + (m.winner ? "" : " wins"), m.winner ? "alt" : "",
              act("admin_quest_winner", { mid: m.id, sid: x[0] }, x[1] + " is the winner.", "Set " + x[1] + " as the winner of match " + num + "?")));
          });
          mc.appendChild(wr);
          if (!m.winner) {
            var rid = el("input"); rid.placeholder = "Room ID"; rid.value = m.room_id; rid.setAttribute("aria-label", "Room ID");
            var rp = el("input"); rp.placeholder = "Room password"; rp.value = m.room_pass; rp.setAttribute("aria-label", "Room password");
            var g = el("div", "rm"); g.style.marginTop = "8px"; g.appendChild(rid); g.appendChild(rp); mc.appendChild(g);
            var rr = el("div", "row");
            rr.appendChild(btn(m.room_open ? "Update room (visible)" : "Release room", "", function () {
              sb.rpc("admin_quest_room", { mid: m.id, rid: rid.value, rpass: rp.value, opn: true }).then(function (r) { if (fail(r)) return; msg("qm2", "Room released to both squads."); load(); });
            }));
            if (m.room_open) rr.appendChild(btn("Hide room", "alt", function () {
              sb.rpc("admin_quest_room", { mid: m.id, rid: rid.value, rpass: rp.value, opn: false }).then(function (r) { if (fail(r)) return; msg("qm2", "Room hidden."); load(); });
            }));
            mc.appendChild(rr);
          }
        }
        bc.appendChild(mc);
      });
      if (!matches.some(function (m) { return m.winner; }))
        bc.appendChild(btn("Reset draw", "red", act("admin_quest_reset", { tid: Q.id }, "Draw reset.", "Delete the bracket and draw again?")));
    }
    b.appendChild(bc);

    // ----- rewards -----
    if (rewards.length) {
      var rc = el("div", "card"); rc.appendChild(el("h3", null, "Rewards to deliver"));
      rewards.forEach(function (w) {
        var pl = w.player_profiles || {}, x = el("div", "card sub");
        x.appendChild(el("b", null, (pl.player_id || "?") + " \u00B7 " + (pl.full_name || "")));
        x.appendChild(row("Free Fire UID", pl.ff_uid));
        x.appendChild(row("Reward", Number(w.amount) + " " + (w.unit === "diamonds" ? "\uD83D\uDC8E" : "\u20B9")));
        x.appendChild(row("Status", w.status === "paid" ? "delivered" : "pending"));
        if (w.status !== "paid") {
          var rb = el("div", "row");
          rb.appendChild(btn("Mark delivered", "", function () {
            if (!confirm("Mark " + (pl.player_id || "player") + "'s reward as delivered?")) return;
            sb.from("rewards").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", w.id).then(function (r) { if (fail(r)) return; msg("qm2", "Marked delivered."); load(); });
          }));
          x.appendChild(rb);
        }
        rc.appendChild(x);
      });
      b.appendChild(rc);
    }

    // ----- squads -----
    var sc = el("div"); sc.appendChild(el("h3", null, "Squads (" + squads.length + ")"));
    if (!squads.length) sc.appendChild(el("p", null, "No squads yet."));
    squads.forEach(function (s) {
      var c = el("div", "card"), top = el("div");
      top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center";
      top.appendChild(el("b", null, s.name + (s.seed ? " \u00B7 seed " + s.seed : "")));
      top.appendChild(el("span", "tag" + (s.status === "confirmed" ? "" : s.status === "pending" ? " pend" : " s"), s.eliminated ? "eliminated" : s.status));
      c.appendChild(top);
      c.appendChild(row("Captain", s.captain));
      s.members.forEach(function (m) { c.appendChild(row(m.code + " \u00B7 " + m.name, "UID " + m.uid)); });
      if (s.payment) {
        var p = s.payment;
        c.appendChild(row("Payment", "\u20B9" + Number(p.amount) + " \u00B7 " + p.ref + " \u00B7 " + p.status));
        if (p.status === "pending") {
          var pr = el("div", "row");
          pr.appendChild(btn("Verify payment", "", act("admin_quest_verify", { pid: p.id }, s.name + " is confirmed.", "Verify \u20B9" + Number(p.amount) + " (UTR " + p.ref + ") for " + s.name + "? Only do this after you see the money in your UPI app.")));
          pr.appendChild(btn("Reject", "red", act("admin_quest_reject", { pid: p.id }, "Payment rejected.", "Reject this payment? The captain can submit again.")));
          c.appendChild(pr);
        }
      } else if (s.status === "pending") c.appendChild(row("Payment", "not submitted yet"));
      if (!matches.length) {
        var rr2 = el("div", "row");
        rr2.appendChild(btn("Remove squad", "red", act("admin_quest_remove", { sid: s.id }, s.name + " removed. Refund them yourself if they paid.", "Remove " + s.name + "? Refund them yourself if they paid.")));
        c.appendChild(rr2);
      }
      sc.appendChild(c);
    });
    b.appendChild(sc);
  }
})();
