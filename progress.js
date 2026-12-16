/* GUJJU FF TOURNAMENT - Phase 5b: player progress (shows only published results) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function line(a, b) { var d = el("div", "meta"); d.appendChild(el("span", null, a)); d.appendChild(el("b", null, b)); d.lastChild.style.color = "var(--tx)"; return d; }

  var anchor = $("myRegs") || $("acInfo");
  if (!anchor) return;
  var card = el("div", "card"); card.id = "myProg";
  card.appendChild(el("h3", null, "My progress"));
  var body = el("div"); card.appendChild(body);
  anchor.after(card);

  var sb = null;

  function load() {
    if (!sb) return;
    sb.auth.getSession().then(function (s) {
      if (!s.data || !s.data.session) return;
      body.textContent = "Loading...";
      sb.from("registrations").select("tournament_id,tournaments(name,status,per_kill_reward)").eq("status", "confirmed").then(function (rg) {
        if (rg.error) { body.textContent = "Could not load your progress."; return; }
        if (!rg.data.length) { body.textContent = "Once you are confirmed in a tournament, your progress shows here."; return; }
        var ids = rg.data.map(function (x) { return x.tournament_id; });
        Promise.all([
          sb.from("tournament_waves").select("tournament_id,wave_number,status").in("tournament_id", ids).order("wave_number"),
          sb.from("match_results").select("result,kills,matches(match_number,tournament_id,tournament_waves(wave_number))").eq("verified", true)
        ]).then(function (a) {
          if (a[0].error || a[1].error) { body.textContent = "Could not load your progress."; return; }
          body.textContent = "";
          rg.data.forEach(function (reg) {
            var c = el("div", "card"); c.style.background = "var(--card2)";
            var t = reg.tournaments || {};
            c.appendChild(el("b", null, t.name || "Tournament"));
            var waves = a[0].data.filter(function (w) { return w.tournament_id === reg.tournament_id; });
            var res = a[1].data.filter(function (r) { return r.matches && r.matches.tournament_id === reg.tournament_id; });
            if (!waves.length) { c.appendChild(el("p", null, "Waves have not started yet.")); body.appendChild(c); return; }
            var chips = waves.map(function (w) { return "W" + w.wave_number + " " + (w.status === "completed" ? "\u2713" : w.status === "current" ? "\u25CF" : "\u25CB"); }).join("   ");
            c.appendChild(line("Waves", chips));
            var cur = waves.filter(function (w) { return w.status === "current"; })[0];
            c.appendChild(line("Completed waves", String(waves.filter(function (w) { return w.status === "completed"; }).length) + " of " + waves.length));
            c.appendChild(line("Current wave", cur ? "Wave " + cur.wave_number : "None right now"));
            var out = res.some(function (r) { return r.result === "loss" || r.result === "eliminated"; });
            var status = out ? "Eliminated" : res.length ? (t.status === "completed" ? "Finished" : "Still in the tournament") : "Waiting for your first match";
            c.appendChild(line("Your status", status));
            var rate = Number(t.per_kill_reward) || 0;
            if (rate > 0) {
              var kills = res.reduce(function (sum, r) { return sum + (Number(r.kills) || 0); }, 0);
              c.appendChild(line("Kill earnings", "\u20B9" + kills * rate + " (" + kills + " kills x \u20B9" + rate + ")"));
              var nt = el("p", null, "Kill earnings are paid by the organiser after the tournament."); nt.style.cssText = "color:var(--mu);font-size:.8rem;margin:4px 0"; c.appendChild(nt);
            }
            res.sort(function (x, y) {
              var wx = x.matches.tournament_waves ? x.matches.tournament_waves.wave_number : 0, wy = y.matches.tournament_waves ? y.matches.tournament_waves.wave_number : 0;
              return wx - wy;
            }).forEach(function (r) {
              var wn = r.matches.tournament_waves ? r.matches.tournament_waves.wave_number : "?";
              c.appendChild(line("Wave " + wn + " \u00B7 Match " + r.matches.match_number, r.result.toUpperCase() + " \u00B7 " + r.kills + " kills"));
            });
            body.appendChild(c);
          });
        });
      });
    });
  }

  window.addEventListener("hashchange", function () { if (location.hash === "#account") load(); });
  var tries = 0, timer = setInterval(function () {
    if (window.GUJJU_SB) { clearInterval(timer); sb = window.GUJJU_SB; if (location.hash === "#account") load(); }
    else if (++tries > 100) clearInterval(timer);
  }, 100);
})();
