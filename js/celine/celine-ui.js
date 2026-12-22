/* ===== Celine Speech Bubble Face-Avoidance Layout ===== */
/* v31 · CELINE's speech bubble never covers her face, on any screen size.
   Measures her canvas and the bubble in the guide's own coordinates (so opening
   animations and transforms don't fool it) and lifts the bubble above her head
   whenever they would overlap; if the screen is too short, the bubble scrolls instead. */
(function () {
  var g = document.getElementById("olh-guide"),
    b = document.getElementById("olh-bubble"),
    cv = document.getElementById("olh-canvas"),
    r = document.getElementById("olh-root");
  if (!g || !b || !cv || !r) return;
  /* head box inside the 760x960 canvas: figure at x142,y52 (476x900), head ~x231-361, y80-200 */
  var HEAD = { l: 0.29, r: 0.48, t: 0.08, b: 0.21 };
  var raf = 0;
  function fit() {
    raf = 0;
    b.style.bottom = "";
    b.style.maxHeight = "";
    b.style.overflowY = "";
    var cw = cv.offsetWidth,
      ch = cv.offsetHeight;
    if (!cw || !ch || !b.offsetWidth) return;
    var cx = cv.offsetLeft,
      cy = cv.offsetTop;
    var hl = cx + cw * HEAD.l,
      hr = cx + cw * HEAD.r,
      ht = cy + ch * HEAD.t,
      gap = Math.max(10, ch * 0.06);
    var bl = b.offsetLeft,
      br = bl + b.offsetWidth,
      bt = b.offsetTop,
      bb = bt + b.offsetHeight;
    if (!(bl < hr && br > hl) || bb <= ht - gap) return; /* already clear of her face */
    var shift = bb - (ht - gap),
      cur = parseFloat(getComputedStyle(b).bottom) || 0;
    b.style.bottom = cur + shift + "px";
    var top = g.getBoundingClientRect().top + bt - shift,
      minTop = 8;
    if (top < minTop) {
      b.style.maxHeight = Math.max(80, b.offsetHeight - (minTop - top)) + "px";
      b.style.overflowY = "auto";
    }
  }
  function sched() {
    if (!raf) raf = requestAnimationFrame(fit);
  }
  new MutationObserver(sched).observe(b, {
    attributes: true,
    attributeFilter: ["class"],
    childList: true,
    subtree: true,
    characterData: true,
  });
  new MutationObserver(sched).observe(r, { attributes: true, attributeFilter: ["class", "dir"] });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(sched);
    ro.observe(cv);
    ro.observe(g);
  }
  window.addEventListener("resize", sched);
  window.addEventListener("orientationchange", function () {
    setTimeout(sched, 250);
  });
  if (window.visualViewport) visualViewport.addEventListener("resize", sched);
  sched();
})();

/* ===== Responsive Scroll & Drawer Helpers ===== */
(function () {
  var r = document.getElementById("olh-root"),
    t = 0;
  var es = document.getElementById("essence");
  if (r && es && window.IntersectionObserver) {
    new IntersectionObserver(
      function (en) {
        en.forEach(function (e) {
          var vh = window.innerHeight || 800;
          r.classList.toggle("olh-ess", e.isIntersecting && e.intersectionRect.height / vh > 0.6);
        });
      },
      { threshold: [0, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
    ).observe(es);
  }
  if (r) {
    window.addEventListener(
      "scroll",
      function () {
        r.classList.add("olh-scroll");
        clearTimeout(t);
        t = setTimeout(function () {
          r.classList.remove("olh-scroll");
        }, 900);
      },
      { passive: true },
    );
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("#toCheckout,#backBtn");
    if (!b) return;
    setTimeout(function () {
      var d = document.querySelector(".drawer"),
        db = document.getElementById("drawerBody");
      if (d) d.scrollTop = 0;
      if (db) db.scrollTop = 0;
    }, 40);
  });
})();
