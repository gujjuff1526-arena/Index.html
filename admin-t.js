/* GUJJU FF ADMIN - tournament management v2: per-kill reward, map, type, seats, roster */
(function () {
  var st = document.createElement("style");
  st.textContent = "select,textarea{width:100%;background:#0f0a1d;color:var(--tx);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:1rem;font-family:inherit}select:focus,textarea:focus{outline:2px solid var(--or)}.chk{display:flex;align-items:center;gap:10px}.chk input{width:auto}.tag.g{background:#3a1f00;color:var(--or)}.tabs{flex-wrap:wrap}.tabs button{flex:1 1 40%}";
  document.head.appendChild(st);

  var MODES = { "1v1": "1v1", squad: "Squad vs Squad", br: "Battle Royale" };
  var TEAMS = { 1: "Solo", 2: "Duo", 4: "Squad" };
  var MAPS = ["Bermuda", "Purgatory", "Kalahari", "Alpine", "NeXTerra", "Solara"];
  var editId = null;

  var bt = el("button", "btn alt", "Tournaments"); bt.id = "tT"; bt.type = "button";
  document.querySelector(".tabs").appendChild(bt);

  var sec = el("div", "hide"); sec.id = "sT";
  sec.innerHTML =
    '<div class="card"><h3 id="tTitle">New tournament</h3><form id="tf" novalidate>' +
    '<label for="t_name">Tournament name</label><input id="t_name" maxlength="100">' +
    '<label for="t_mode">Game mode</label><select id="t_mode"><option value="1v1">1v1</option><option value="squad">Squad vs Squad</option><option value="br">Battle Royale (BR)</option></select>' +
    '<div id="brOnly" class="hide">' +
    '<label for="t_team">Type</label><select id="t_team"><option value="1">Solo</option><option value="2">Duo</option><option value="4">Squad</option></select>' +
    '<label for="t_kill">Reward per kill in \u20B9 (0 = none)</label><input id="t_kill" type="number" inputmode="decimal" min="0" step="0.01" value="0">' +
    '<label class="chk"><input type="checkbox" id="t_seat"> Players choose their seat (team and slot)</label>' +
    '<p style="color:var(--mu);font-size:.85rem;margin:4px 0 0">Do not change type, seats or max players after players have registered.</p></div>' +
    '<label for="t_map">Map</label><input id="t_map" list="maps" maxlength="40" placeholder="Bermuda"><datalist id="maps">' + MAPS.map(function (m) { return '<option value="' + m + '">'; }).join("") + '</datalist>' +
    '<label for="t_ver">Version</label><select id="t_ver"><option value="">Not set</option><option value="TPP">TPP</option><option value="FPP">FPP</option></select>' +
    '<label for="t_fee">Entry fee in \u20B9 (0 = free)</label><input id="t_fee" type="number" inputmode="decimal" min="0" step="0.01" value="0">' +
    '<label for="t_prize">Prize pool in \u20B9</label><input id="t_prize" type="number" inputmode="decimal" min="0" step="0.01" value="0">' +
    '<label for="t_max">Maximum players</label><input id="t_max" type="number" inputmode="numeric" min="2" step="1">' +
    '<label for="t_dl">Registration deadline</label><input id="t_dl" type="datetime-local">' +
    '<label for="t_start">Tournament date and time</label><input id="t_start" type="datetime-local">' +
    '<label for="t_status">Status</label><select id="t_status"><option value="upcoming">Upcoming</option><option value="live">Live</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>' +
    '<label for="t_desc">Description / rules</label><textarea id="t_desc" rows="3" maxlength="1000"></textarea>' +
    '<label class="chk"><input type="checkbox" id="t_pub"> Published (visible to players)</label>' +
    '<div class="row"><button class="btn" id="t_save" type="submit">Create tournament</button><button class="btn alt hide" id="t_cancel" type="button">Cancel edit</button></div>' +
    '<div class="msg" id="tm" role="status"></div></form></div>' +
    '<h3>All tournaments</h3><div id="tl"></div>';
  document.getElementById("sP").after(sec);

  var oldTab = tab;
  tab = function (t) {
    oldTab(t);
    $("sT").classList.toggle("hide", t !== "T");
    $("tT").classList.toggle("alt", t !== "T");
  };
  bt.onclick = function () { tab("T"); loadT(); };

  function syncMode() { $("brOnly").classList.toggle("hide", $("t_mode").value !== "br"); }
  $("t_mode").onchange = syncMode;

  function toLocal(iso) {
    if (!iso) return "";
    var d = new Date(iso), p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function toIso(v) { return v ? new Date(v).toISOString() : null; }

  function clearForm() {
    editId = null; $("tf").reset(); syncMode();
    $("tTitle").textContent = "New tournament"; $("t_save").textContent = "Create tournament";
    $("t_cancel").classList.add("hide");
  }
  $("t_cancel").onclick = function () { clearForm(); $("tm").className = "msg"; };

  function fill(t) {
    editId = t.id;
    $("t_name").value = t.name; $("t_mode").value = t.mode; $("t_fee").value = t.entry_fee; $("t_prize").value = t.prize_pool;
    $("t_max").value = t.max_players; $("t_dl").value = toLocal(t.registration_deadline); $("t_start").value = toLocal(t.starts_at);
    $("t_status").value = t.status; $("t_desc").value = t.description; $("t_pub").checked = t.is_published;
    $("t_team").value = String(t.team_size || 1); $("t_kill").value = t.per_kill_reward || 0; $("t_seat").checked = !!t.seat_selection;
    $("t_map").value = t.map_name || ""; $("t_ver").value = t.version || "";
    syncMode();
    $("tTitle").textContent = "Edit tournament"; $("t_save").textContent = "Save changes";
    $("t_cancel").classList.remove("hide");
    $("tf").scrollIntoView();
  }

  $("tf").onsubmit = function (ev) {
    ev.preventDefault();
    var name = $("t_name").value.trim(), fee = Number($("t_fee").value), prize = Number($("t_prize").value), max = Number($("t_max").value);
    var dl = $("t_dl").value, start = $("t_start").value, mode = $("t_mode").value, br = mode === "br";
    var team = br ? Number($("t_team").value) : 1, kill = br ? Number($("t_kill").value) : 0;
    if (name.length < 3) return msg("tm", "Name must be at least 3 letters.", 1);
    if (!(fee >= 0) || $("t_fee").value === "") return msg("tm", "Enter the entry fee (0 for free).", 1);
    if (!(prize >= 0) || $("t_prize").value === "") return msg("tm", "Enter the prize pool.", 1);
    if (!(kill >= 0) || (br && $("t_kill").value === "")) return msg("tm", "Enter the reward per kill (0 for none).", 1);
    if (!Number.isInteger(max) || max < 2) return msg("tm", "Maximum players must be a whole number, at least 2.", 1);
    if (max % team !== 0) return msg("tm", "For " + TEAMS[team] + ", maximum players must be a multiple of " + team + ".", 1);
    if (dl && start && new Date(dl) > new Date(start)) return msg("tm", "Registration deadline must be before the tournament start.", 1);
    var row = {
      name: name, mode: mode, entry_fee: fee, prize_pool: prize, max_players: max,
      registration_deadline: toIso(dl), starts_at: toIso(start), status: $("t_status").value,
      description: $("t_desc").value.trim(), is_published: $("t_pub").checked,
      team_size: team, per_kill_reward: kill, seat_selection: br && $("t_seat").checked,
      map_name: $("t_map").value.trim(), version: $("t_ver").value
    };
    var b = $("t_save"); b.disabled = true;
    var q = editId ? sb.from("tournaments").update(row).eq("id", editId) : sb.from("tournaments").insert(row);
    q.select().single().then(function (r) {
      b.disabled = false;
      if (r.error) return msg("tm", r.error.message, 1);
      msg("tm", editId ? "Tournament updated." : "Tournament created.");
      clearForm(); loadT();
    });
  };

  function typeLabel(t) { return t.mode === "br" ? TEAMS[t.team_size] || "Solo" : MODES[t.mode]; }
  function seatLabel(t, team, slot) { return t.team_size === 1 ? "Seat " + team : "Team " + team + " \u00B7 " + slot; }

  function roster(t, box) {
    box.textContent = "Loading...";
    sb.from("registrations").select("id,status,seat_team,seat_slot,created_at,player_profiles(player_id,full_name,ff_uid)")
      .eq("tournament_id", t.id).order("seat_team", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true }).then(function (r) {
        box.textContent = "";
        if (r.error) return msg("tm", r.error.message, 1);
        var live = r.data.filter(function (x) { return x.status === "pending" || x.status === "confirmed"; }).length;
        box.appendChild(el("p", null, live + " of " + t.max_players + " places taken"));
        if (!r.data.length) return box.appendChild(el("p", null, "No registrations yet."));
        r.data.forEach(function (x) {
          var pl = x.player_profiles || {}, c = el("div", "card"); c.style.background = "var(--card2)";
          var top = el("div"); top.style.cssText = "display:flex;justify-content:space-between;gap:8px";
          top.appendChild(el("b", null, (pl.player_id || "?") + " \u00B7 " + (pl.full_name || "")));
          top.appendChild(el("span", "tag" + (x.status === "confirmed" ? "" : " g"), x.status)); c.appendChild(top);
          c.appendChild(row("Free Fire UID", pl.ff_uid));
          if (x.seat_team) c.appendChild(row("Seat", seatLabel(t, x.seat_team, x.seat_slot)));
          if (x.status === "pending" || x.status === "confirmed") {
            var rm = el("button", "btn red", "Remove player"); rm.type = "button"; rm.style.marginTop = "8px";
            rm.onclick = function () {
              if (!confirm("Remove " + (pl.player_id || "this player") + " from " + t.name + "? Their seat and place are freed. Refund them yourself if they paid.")) return;
              rm.disabled = true;
              sb.from("registrations").update({ status: "cancelled" }).eq("id", x.id).then(function (u) {
                if (u.error) { rm.disabled = false; return msg("tm", u.error.message, 1); }
                msg("tm", (pl.player_id || "Player") + " removed."); roster(t, box);
              });
            };
            c.appendChild(rm);
          }
          box.appendChild(c);
        });
      });
  }

  function tcard(t) {
    var c = el("div", "card"), top = el("div", "top");
    top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center";
    top.appendChild(el("b", null, t.name));
    top.appendChild(el("span", "tag" + (t.is_published ? "" : " g"), t.is_published ? "published" : "draft"));
    c.appendChild(top);
    c.appendChild(row("Type", typeLabel(t)));
    c.appendChild(row("Status", t.status));
    if (t.map_name) c.appendChild(row("Map", t.map_name));
    if (t.version) c.appendChild(row("Version", t.version));
    c.appendChild(row("Entry fee", t.entry_fee > 0 ? "\u20B9" + t.entry_fee : "Free"));
    c.appendChild(row("Prize pool", "\u20B9" + t.prize_pool));
    if (t.per_kill_reward > 0) c.appendChild(row("Per kill", "\u20B9" + t.per_kill_reward));
    if (t.seat_selection) c.appendChild(row("Seat selection", "On"));
    c.appendChild(row("Max players", String(t.max_players)));
    c.appendChild(row("Registration deadline", t.registration_deadline ? new Date(t.registration_deadline).toLocaleString() : "-"));
    c.appendChild(row("Starts", t.starts_at ? new Date(t.starts_at).toLocaleString() : "-"));
    var r = el("div", "row");
    var eb = el("button", "btn alt", "Edit"); eb.type = "button"; eb.onclick = function () { fill(t); };
    var pb = el("button", "btn" + (t.is_published ? " red" : ""), t.is_published ? "Unpublish" : "Publish"); pb.type = "button";
    pb.onclick = function () {
      pb.disabled = true;
      sb.from("tournaments").update({ is_published: !t.is_published }).eq("id", t.id).select().single().then(function (x) {
        if (x.error) { pb.disabled = false; return msg("tm", x.error.message, 1); }
        msg("tm", x.data.name + (x.data.is_published ? " is now published." : " is now hidden.")); c.replaceWith(tcard(x.data));
      });
    };
    var rb = el("button", "btn alt", "Roster"); rb.type = "button";
    var rbox = el("div"); rbox.style.marginTop = "10px";
    rb.onclick = function () { if (rbox.firstChild) { rbox.textContent = ""; return; } roster(t, rbox); };
    r.appendChild(eb); r.appendChild(pb); r.appendChild(rb); c.appendChild(r); c.appendChild(rbox);
    return c;
  }

  function loadT() {
    var l = $("tl"); l.textContent = "Loading...";
    sb.from("tournaments").select("*").order("created_at", { ascending: false }).then(function (r) {
      l.textContent = "";
      if (r.error) return msg("tm", r.error.message, 1);
      if (!r.data.length) return l.appendChild(el("p", null, "No tournaments yet. Create your first one above."));
      r.data.forEach(function (t) { l.appendChild(tcard(t)); });
    });
  }
})();
