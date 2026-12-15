/* GUJJU FF ADMIN - Phase 5a: payment verification (needs admin.html globals) */
(function () {
  var st = document.createElement("style");
  st.textContent = "select{width:100%;background:#0f0a1d;color:var(--tx);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:1rem;font-family:inherit}.tabs{flex-wrap:wrap}.tabs button{flex:1 1 40%}.tag.pend{background:#3a1f00;color:var(--or)}";
  document.head.appendChild(st);

  var bt = el("button", "btn alt", "Payments"); bt.id = "tY"; bt.type = "button";
  document.querySelector(".tabs").appendChild(bt);

  var sec = el("div", "hide"); sec.id = "sY";
  sec.innerHTML = '<div class="card"><label for="yf">Show</label><select id="yf"><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="all">All</option></select></div><div class="msg" id="ym" role="status"></div><div id="yl"></div>';
  document.getElementById("sP").after(sec);

  var oldTab = tab;
  tab = function (t) {
    oldTab(t);
    $("sY").classList.toggle("hide", t !== "Y");
    $("tY").classList.toggle("alt", t !== "Y");
  };
  bt.onclick = function () { tab("Y"); loadY(); };
  $("yf").onchange = loadY;

  function pcard(p) {
    var pl = p.player_profiles || {}, tr = (p.registrations && p.registrations.tournaments) || {};
    var c = el("div", "card"), top = el("div");
    top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center";
    top.appendChild(el("b", null, (pl.player_id || "?") + " \u00B7 " + (pl.full_name || "")));
    top.appendChild(el("span", "tag" + (p.status === "pending" ? " pend" : p.status === "rejected" ? " s" : ""), p.status));
    c.appendChild(top);
    c.appendChild(row("Tournament", tr.name));
    c.appendChild(row("Amount paid", "\u20B9" + Number(p.amount)));
    var fee = row("Entry fee", "\u20B9" + Number(tr.entry_fee || 0));
    if (Number(tr.entry_fee) !== Number(p.amount)) { fee.lastChild.style.color = "var(--bad)"; fee.lastChild.textContent += " (does not match!)"; }
    c.appendChild(fee);
    c.appendChild(row("Reference (UTR)", p.transaction_ref));
    c.appendChild(row("Submitted", new Date(p.created_at).toLocaleString()));
    if (p.status === "pending") {
      var r = el("div", "row");
      var v = el("button", "btn", "Verify"); v.type = "button";
      var x = el("button", "btn red", "Reject"); x.type = "button";
      function act(name, rpc, ask) {
        if (!confirm(ask + "\n\n" + (pl.player_id || "") + " \u00B7 \u20B9" + Number(p.amount) + "\nUTR " + p.transaction_ref)) return;
        v.disabled = x.disabled = true;
        sb.rpc(rpc, { pid: p.id }).then(function (res) {
          if (res.error) { v.disabled = x.disabled = false; return msg("ym", res.error.message, 1); }
          msg("ym", name + " done for " + (pl.player_id || "player") + "."); loadY();
        });
      }
      v.onclick = function () { act("Verification", "admin_verify_payment", "Verify this payment? Only do this after you see the money in your UPI app."); };
      x.onclick = function () { act("Rejection", "admin_reject_payment", "Reject this payment? The player can submit again."); };
      r.appendChild(v); r.appendChild(x); c.appendChild(r);
    }
    return c;
  }

  function loadY() {
    var l = $("yl"); l.textContent = "Loading...";
    var q = sb.from("payments").select("id,amount,transaction_ref,status,created_at,player_profiles(player_id,full_name),registrations(tournaments(name,entry_fee))")
      .order("created_at", { ascending: false }).limit(50);
    var f = $("yf").value; if (f !== "all") q = q.eq("status", f);
    q.then(function (r) {
      l.textContent = "";
      if (r.error) return msg("ym", r.error.message, 1);
      if (!r.data.length) return l.appendChild(el("p", null, "No " + (f === "all" ? "" : f + " ") + "payments."));
      r.data.forEach(function (p) { l.appendChild(pcard(p)); });
    });
  }
})();
