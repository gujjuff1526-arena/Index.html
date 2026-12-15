/* GUJJU FF TOURNAMENT - real contact details (Contact page + Home page buttons) */
(function () {
  var L = [
    ["WhatsApp", "+91 91042 17930", "https://wa.me/919104217930"],
    ["Instagram", "@gujju_tournament_aa_", "https://www.instagram.com/gujju_tournament_aa_/"],
    ["Email", "gujju.ff.1526@gmail.com", "mailto:gujju.ff.1526@gmail.com"]
  ];
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function link(a, x) { a.href = x[2]; if (x[2].indexOf("http") === 0) { a.target = "_blank"; a.rel = "noopener"; } return a; }

  var card = document.querySelector("#p-contact .card");
  if (card) {
    card.textContent = "";
    L.forEach(function (x) {
      var p = el("p"); p.appendChild(el("b", null, x[0] + ": "));
      var a = link(el("a", null, x[1]), x); a.style.color = "var(--or)"; a.style.wordBreak = "break-all";
      p.appendChild(a); card.appendChild(p);
    });
  }
  var n = document.querySelector("#p-contact .note"); if (n) n.remove();

  var home = document.getElementById("p-home");
  if (home) {
    var s = el("section"); s.appendChild(el("h2", null, "Contact us"));
    var r = el("div", "row");
    L.forEach(function (x, i) { r.appendChild(link(el("a", "btn" + (i ? " alt" : ""), x[0]), x)); });
    s.appendChild(r); home.appendChild(s);
  }
})();
